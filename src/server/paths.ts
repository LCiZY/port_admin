import os from "node:os";
import path from "node:path";
import type { ManagedApp } from "../shared/types";

export const dataRoot = process.env.PORT_ADMIN_HOME || path.join(os.homedir(), ".port-admin");

export const paths = {
  dataRoot,
  configRoot: path.join(dataRoot, "config"),
  generatedRoot: path.join(dataRoot, "generated"),
  generatedFrpRoot: path.join(dataRoot, "generated", "frp"),
  generatedNginxRoot: path.join(dataRoot, "generated", "nginx"),
  generatedNginxServersRoot: path.join(dataRoot, "generated", "nginx", "servers"),
  backupsRoot: path.join(dataRoot, "backups"),
  logsRoot: path.join(dataRoot, "logs"),
  operationsLog: path.join(dataRoot, "logs", "operations.log"),
  nginxAppLogsRoot: path.join(dataRoot, "logs", "nginx", "apps"),
  dataDir: path.join(dataRoot, "data"),
  settingsFile: path.join(dataRoot, "config", "settings.json"),
  appsFile: path.join(dataRoot, "config", "apps.json"),
  frpcConfigFile: path.join(dataRoot, "generated", "frp", "frpc.port-admin.toml"),
  nginxHttpConfigFile: path.join(dataRoot, "generated", "nginx", "port-admin-http.conf")
};

export function slugify(input: string): string {
  const normalized = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9.-]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return normalized || "app";
}

export function appConfigFile(app: ManagedApp): string {
  return path.join(paths.generatedNginxServersRoot, `${slugify(app.name || app.domain)}.conf`);
}

export function appAccessLogFile(app: ManagedApp): string {
  return path.join(paths.nginxAppLogsRoot, `${slugify(app.name || app.domain)}.access.jsonl`);
}

export function appErrorLogFile(app: ManagedApp): string {
  return path.join(paths.nginxAppLogsRoot, `${slugify(app.name || app.domain)}.error.log`);
}
