import crypto from "node:crypto";
import fs from "node:fs/promises";
import type { ManagedApp, TrafficRecord } from "../shared/types";
import { appAccessLogFile } from "./paths";

export interface TrafficQuery {
  appId?: string;
  domain?: string;
  statusGroup?: "4xx" | "5xx";
  limit?: number;
}

interface NginxJsonLog {
  time?: string;
  request_id?: string;
  remote_addr?: string;
  host?: string;
  method?: string;
  uri?: string;
  status?: number;
  bytes_sent?: number;
  request_time?: number;
  upstream_addr?: string;
  upstream_status?: string;
  upstream_response_time?: string;
  referer?: string;
  user_agent?: string;
  content_type?: string;
  request_body_preview?: string;
}

export async function readTraffic(apps: ManagedApp[], query: TrafficQuery): Promise<TrafficRecord[]> {
  const limit = Math.min(Math.max(query.limit || 100, 1), 1000);
  const selectedApps = query.appId ? apps.filter((app) => app.id === query.appId) : apps;
  const records: TrafficRecord[] = [];

  for (const app of selectedApps) {
    const rawLines = await readLastLines(appAccessLogFile(app), limit * 2);
    for (const line of rawLines) {
      const parsed = parseLine(line);
      if (!parsed) {
        continue;
      }

      records.push({
        id: parsed.request_id || crypto.createHash("sha1").update(`${app.id}:${line}`).digest("hex"),
        appId: app.id,
        appName: app.name,
        domain: parsed.host || app.domain,
        time: parsed.time || "",
        remoteAddr: parsed.remote_addr || "",
        method: parsed.method || "",
        uri: parsed.uri || "",
        status: parsed.status ?? null,
        bytesSent: parsed.bytes_sent ?? null,
        requestTime: parsed.request_time ?? null,
        upstreamAddr: parsed.upstream_addr || "",
        upstreamStatus: parsed.upstream_status || "",
        upstreamResponseTime: parsed.upstream_response_time || "",
        userAgent: parsed.user_agent || "",
        referer: parsed.referer || "",
        contentType: parsed.content_type || "",
        localTarget: `${app.localIP}:${app.localPort}`,
        requestId: parsed.request_id || "",
        requestBodyPreview: parsed.request_body_preview
      });
    }
  }

  return records
    .filter((record) => filterRecord(record, query))
    .sort((a, b) => b.time.localeCompare(a.time))
    .slice(0, limit);
}

async function readLastLines(filePath: string, maxLines: number): Promise<string[]> {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return raw.split("\n").filter(Boolean).slice(-maxLines);
  } catch {
    return [];
  }
}

function parseLine(line: string): NginxJsonLog | null {
  try {
    return JSON.parse(line) as NginxJsonLog;
  } catch {
    return null;
  }
}

function filterRecord(record: TrafficRecord, query: TrafficQuery): boolean {
  if (query.domain && !record.domain.includes(query.domain)) {
    return false;
  }

  if (query.statusGroup === "4xx") {
    return !!record.status && record.status >= 400 && record.status < 500;
  }

  if (query.statusGroup === "5xx") {
    return !!record.status && record.status >= 500 && record.status < 600;
  }

  return true;
}
