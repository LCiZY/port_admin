import fs from "node:fs";
import { z } from "zod";
import type { ManagedApp, PortAdminSettings } from "../shared/types";

const portSchema = z.number().int().min(1).max(65535);

export const settingsSchema = z.object({
  serverAddr: z.string().trim(),
  serverPort: portSchema,
  token: z.string(),
  localHttpPort: portSchema,
  remoteHttpPort: portSchema,
  localHttpsPort: portSchema,
  remoteHttpsPort: portSchema,
  trafficRetentionDays: z.number().int().min(1).max(365)
});

export const appSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1, "应用名称不能为空").max(80),
  domain: z
    .string()
    .trim()
    .min(1, "域名不能为空")
    .regex(/^(?:\*\.)?(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}$/, "域名格式不正确"),
  localIP: z.string().trim().min(1),
  localPort: portSchema,
  enableHttp: z.boolean(),
  enableHttps: z.boolean(),
  sslCertificatePath: z.string(),
  sslCertificateKeyPath: z.string(),
  websocket: z.boolean(),
  enabled: z.boolean(),
  accessLog: z.boolean(),
  bodyDebug: z.boolean(),
  notes: z.string(),
  createdAt: z.string(),
  updatedAt: z.string()
});

export function parseSettings(input: unknown): PortAdminSettings {
  return settingsSchema.parse(input);
}

export function parseApp(input: unknown): ManagedApp {
  return appSchema.parse(input);
}

export function validateApps(apps: ManagedApp[]): string[] {
  const errors: string[] = [];
  const domains = new Map<string, string>();

  for (const app of apps) {
    const parsed = appSchema.safeParse(app);
    if (!parsed.success) {
      errors.push(`${app.name || app.domain || "未命名应用"}: ${parsed.error.issues[0]?.message || "配置无效"}`);
      continue;
    }

    const normalizedDomain = app.domain.toLowerCase();
    const previous = domains.get(normalizedDomain);
    if (previous) {
      errors.push(`${app.domain}: 域名已被 ${previous} 使用`);
    }
    domains.set(normalizedDomain, app.name);

    if (!app.enableHttp && !app.enableHttps) {
      errors.push(`${app.name}: 至少启用 HTTP 或 HTTPS`);
    }

    if (app.enableHttps) {
      if (!app.sslCertificatePath || !app.sslCertificateKeyPath) {
        errors.push(`${app.name}: HTTPS 需要填写证书和私钥路径`);
      } else {
        if (!fs.existsSync(app.sslCertificatePath)) {
          errors.push(`${app.name}: 证书文件不存在`);
        }
        if (!fs.existsSync(app.sslCertificateKeyPath)) {
          errors.push(`${app.name}: 私钥文件不存在`);
        }
      }
    }
  }

  return errors;
}
