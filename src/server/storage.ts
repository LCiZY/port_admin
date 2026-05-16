import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import type { BackupInfo, ManagedApp, OperationRecord, PortAdminSettings } from "../shared/types";
import { paths } from "./paths";

export const defaultSettings: PortAdminSettings = {
  serverAddr: "",
  serverPort: 7000,
  token: "",
  localHttpPort: 8080,
  remoteHttpPort: 80,
  localHttpsPort: 8443,
  remoteHttpsPort: 443,
  trafficRetentionDays: 7
};

export async function ensureDataLayout(): Promise<void> {
  await Promise.all([
    fs.mkdir(paths.configRoot, { recursive: true }),
    fs.mkdir(paths.generatedFrpRoot, { recursive: true }),
    fs.mkdir(paths.generatedNginxServersRoot, { recursive: true }),
    fs.mkdir(paths.backupsRoot, { recursive: true }),
    fs.mkdir(paths.logsRoot, { recursive: true }),
    fs.mkdir(paths.nginxAppLogsRoot, { recursive: true }),
    fs.mkdir(paths.dataDir, { recursive: true })
  ]);

  await ensureJson(paths.settingsFile, defaultSettings);
  await ensureJson(paths.appsFile, []);
  await fs.appendFile(paths.operationsLog, "").catch(async () => {
    await fs.mkdir(path.dirname(paths.operationsLog), { recursive: true });
    await fs.writeFile(paths.operationsLog, "");
  });
}

async function ensureJson<T>(filePath: string, fallback: T): Promise<void> {
  try {
    await fs.access(filePath);
  } catch {
    await writeJson(filePath, fallback);
  }
}

export async function readJson<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function writeJson(filePath: string, value: unknown): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmpPath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  await fs.rename(tmpPath, filePath);
}

export async function readSettings(): Promise<PortAdminSettings> {
  return { ...defaultSettings, ...(await readJson<Partial<PortAdminSettings>>(paths.settingsFile, {})) };
}

export async function writeSettings(settings: PortAdminSettings): Promise<void> {
  await writeJson(paths.settingsFile, settings);
}

export async function readApps(): Promise<ManagedApp[]> {
  return readJson<ManagedApp[]>(paths.appsFile, []);
}

export async function writeApps(apps: ManagedApp[]): Promise<void> {
  await writeJson(paths.appsFile, apps);
}

export async function appendOperation(record: Omit<OperationRecord, "id" | "time">): Promise<OperationRecord> {
  const fullRecord: OperationRecord = {
    id: crypto.randomUUID(),
    time: new Date().toISOString(),
    ...record
  };
  await fs.appendFile(paths.operationsLog, `${JSON.stringify(fullRecord)}\n`, "utf8");
  return fullRecord;
}

export async function readOperations(limit = 80): Promise<OperationRecord[]> {
  try {
    const raw = await fs.readFile(paths.operationsLog, "utf8");
    return raw
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line) as OperationRecord)
      .slice(-limit)
      .reverse();
  } catch {
    return [];
  }
}

export function backupIdFromDate(date = new Date()): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

export async function createBackup(): Promise<BackupInfo> {
  const id = backupIdFromDate();
  const backupRoot = path.join(paths.backupsRoot, id);
  await fs.mkdir(backupRoot, { recursive: true });

  await copyIfExists(paths.configRoot, path.join(backupRoot, "config"));
  await copyIfExists(paths.generatedRoot, path.join(backupRoot, "generated"));

  return {
    id,
    createdAt: new Date().toISOString(),
    path: backupRoot
  };
}

export async function listBackups(): Promise<BackupInfo[]> {
  try {
    const entries = await fs.readdir(paths.backupsRoot, { withFileTypes: true });
    const backups = entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => ({
        id: entry.name,
        createdAt: parseBackupId(entry.name),
        path: path.join(paths.backupsRoot, entry.name)
      }))
      .sort((a, b) => b.id.localeCompare(a.id));
    return backups;
  } catch {
    return [];
  }
}

export async function restoreBackup(id: string): Promise<void> {
  if (!/^\d{8}T\d{6}Z$/.test(id)) {
    throw new Error("Invalid backup id");
  }

  const backupRoot = path.join(paths.backupsRoot, id);
  await fs.access(backupRoot);

  await fs.rm(paths.configRoot, { recursive: true, force: true });
  await fs.rm(paths.generatedRoot, { recursive: true, force: true });

  await copyIfExists(path.join(backupRoot, "config"), paths.configRoot);
  await copyIfExists(path.join(backupRoot, "generated"), paths.generatedRoot);
  await ensureDataLayout();
}

async function copyIfExists(source: string, destination: string): Promise<void> {
  try {
    await fs.access(source);
    await fs.cp(source, destination, { recursive: true });
  } catch {
    // Missing directories are valid for a first-run backup.
  }
}

function parseBackupId(id: string): string {
  const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(id);
  if (!match) {
    return new Date(0).toISOString();
  }
  const [, year, month, day, hour, minute, second] = match;
  return new Date(`${year}-${month}-${day}T${hour}:${minute}:${second}.000Z`).toISOString();
}
