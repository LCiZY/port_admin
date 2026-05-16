import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import cors from "cors";
import express from "express";
import type { ManagedApp } from "../shared/types";
import { reloadNginx, testNginx, verifyFrpc } from "./commands";
import { generatePreview, writeManagedFiles } from "./generators";
import { paths } from "./paths";
import {
  appendOperation,
  createBackup,
  ensureDataLayout,
  listBackups,
  readApps,
  readOperations,
  readSettings,
  restoreBackup,
  writeApps,
  writeSettings
} from "./storage";
import { readTraffic } from "./traffic";
import { parseApp, parseSettings, validateApps } from "./validation";

const app = express();
const port = Number(process.env.PORT_ADMIN_PORT || 5174);
const isProduction = process.env.NODE_ENV === "production";

app.use(cors({ origin: "http://127.0.0.1:5173" }));
app.use(express.json({ limit: "1mb" }));

await ensureDataLayout();

app.get("/api/state", async (_req, res, next) => {
  try {
    const [settings, apps, backups, operations] = await Promise.all([
      readSettings(),
      readApps(),
      listBackups(),
      readOperations()
    ]);

    res.json({
      settings,
      apps,
      backups,
      operations,
      dataRoot: paths.dataRoot
    });
  } catch (error) {
    next(error);
  }
});

app.put("/api/settings", async (req, res, next) => {
  try {
    const settings = parseSettings(req.body);
    await writeSettings(settings);
    await appendOperation({
      action: "update_settings",
      summary: "更新 frpc 全局设置",
      ok: true,
      details: { serverAddr: settings.serverAddr, serverPort: settings.serverPort }
    });
    res.json(settings);
  } catch (error) {
    next(error);
  }
});

app.post("/api/apps", async (req, res, next) => {
  try {
    const now = new Date().toISOString();
    const candidate = parseApp({
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
      ...req.body
    });
    const apps = await readApps();
    const nextApps = [...apps, candidate];
    const errors = validateApps(nextApps);
    if (errors.length) {
      res.status(400).json({ errors });
      return;
    }

    await writeApps(nextApps);
    await appendOperation({ action: "create_app", summary: `新增应用 ${candidate.name}`, ok: true });
    res.status(201).json(candidate);
  } catch (error) {
    next(error);
  }
});

app.put("/api/apps/:id", async (req, res, next) => {
  try {
    const apps = await readApps();
    const index = apps.findIndex((item) => item.id === req.params.id);
    if (index === -1) {
      res.status(404).json({ error: "应用不存在" });
      return;
    }

    const candidate = parseApp({
      ...apps[index],
      ...req.body,
      id: apps[index].id,
      createdAt: apps[index].createdAt,
      updatedAt: new Date().toISOString()
    });
    const nextApps = [...apps];
    nextApps[index] = candidate;
    const errors = validateApps(nextApps);
    if (errors.length) {
      res.status(400).json({ errors });
      return;
    }

    await writeApps(nextApps);
    await appendOperation({ action: "update_app", summary: `更新应用 ${candidate.name}`, ok: true });
    res.json(candidate);
  } catch (error) {
    next(error);
  }
});

app.delete("/api/apps/:id", async (req, res, next) => {
  try {
    const apps = await readApps();
    const target = apps.find((item) => item.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: "应用不存在" });
      return;
    }

    await writeApps(apps.filter((item) => item.id !== req.params.id));
    await appendOperation({ action: "delete_app", summary: `删除应用 ${target.name}`, ok: true });
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.post("/api/config/preview", async (_req, res, next) => {
  try {
    const [settings, apps] = await Promise.all([readSettings(), readApps()]);
    res.json(await generatePreview(settings, apps));
  } catch (error) {
    next(error);
  }
});

app.post("/api/config/apply", async (_req, res, next) => {
  try {
    const [settings, apps] = await Promise.all([readSettings(), readApps()]);
    const errors = validateApps(apps);
    if (errors.length) {
      res.status(400).json({ errors });
      return;
    }

    const backup = await createBackup();
    await writeManagedFiles(settings, apps);

    const frpcVerify = await verifyFrpc();
    const nginxTest = await testNginx();

    if (!frpcVerify.ok || !nginxTest.ok) {
      await restoreBackup(backup.id);
      await appendOperation({
        action: "apply_config",
        summary: "配置校验失败，已恢复旧文件",
        ok: false,
        details: { backupId: backup.id, frpcVerify, nginxTest }
      });
      res.status(400).json({ ok: false, backupId: backup.id, frpcVerify, nginxTest });
      return;
    }

    const nginxReload = await reloadNginx();
    await appendOperation({
      action: "apply_config",
      summary: nginxReload.ok ? "应用配置并 reload nginx" : "配置已写入，但 nginx reload 失败",
      ok: nginxReload.ok,
      details: { backupId: backup.id, frpcVerify, nginxTest, nginxReload }
    });

    res.json({ ok: nginxReload.ok, backupId: backup.id, frpcVerify, nginxTest, nginxReload });
  } catch (error) {
    next(error);
  }
});

app.get("/api/backups", async (_req, res, next) => {
  try {
    res.json(await listBackups());
  } catch (error) {
    next(error);
  }
});

app.post("/api/backups/:id/restore", async (req, res, next) => {
  try {
    await restoreBackup(req.params.id);
    await appendOperation({ action: "restore_backup", summary: `回滚到快照 ${req.params.id}`, ok: true });
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

app.get("/api/traffic", async (req, res, next) => {
  try {
    const apps = await readApps();
    const records = await readTraffic(apps, {
      appId: asString(req.query.appId),
      domain: asString(req.query.domain),
      statusGroup: parseStatusGroup(asString(req.query.statusGroup)),
      limit: Number(req.query.limit || 100)
    });
    res.json(records);
  } catch (error) {
    next(error);
  }
});

app.get("/api/frps-guide", async (_req, res, next) => {
  try {
    const settings = await readSettings();
    res.type("text/plain").send((await generatePreview(settings, [])).frpsExample);
  } catch (error) {
    next(error);
  }
});

if (isProduction) {
  const clientDist = path.resolve("dist/client");
  app.use(express.static(clientDist));
  app.use(async (_req, res) => {
    res.sendFile(path.join(clientDist, "index.html"));
  });
}

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const message = error instanceof Error ? error.message : "未知错误";
  res.status(500).json({ error: message });
});

app.listen(port, "127.0.0.1", () => {
  console.log(`Port Admin API listening on http://127.0.0.1:${port}`);
});

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function parseStatusGroup(value?: string): "4xx" | "5xx" | undefined {
  return value === "4xx" || value === "5xx" ? value : undefined;
}
