export interface PortAdminSettings {
  serverAddr: string;
  serverPort: number;
  token: string;
  localHttpPort: number;
  remoteHttpPort: number;
  localHttpsPort: number;
  remoteHttpsPort: number;
  trafficRetentionDays: number;
}

export interface ManagedApp {
  id: string;
  name: string;
  domain: string;
  localIP: string;
  localPort: number;
  enableHttp: boolean;
  enableHttps: boolean;
  sslCertificatePath: string;
  sslCertificateKeyPath: string;
  websocket: boolean;
  enabled: boolean;
  accessLog: boolean;
  bodyDebug: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface GeneratedFile {
  path: string;
  content: string;
}

export interface GeneratedDiff {
  path: string;
  content: string;
}

export interface PreviewResponse {
  files: GeneratedFile[];
  diffs: GeneratedDiff[];
  frpsExample: string;
  nginxIncludeSnippet: string;
}

export interface OperationRecord {
  id: string;
  time: string;
  action: string;
  summary: string;
  ok: boolean;
  details?: unknown;
}

export interface BackupInfo {
  id: string;
  createdAt: string;
  path: string;
}

export interface TrafficRecord {
  id: string;
  appId: string;
  appName: string;
  domain: string;
  time: string;
  remoteAddr: string;
  method: string;
  uri: string;
  status: number | null;
  bytesSent: number | null;
  requestTime: number | null;
  upstreamAddr: string;
  upstreamStatus: string;
  upstreamResponseTime: string;
  userAgent: string;
  referer: string;
  contentType: string;
  localTarget: string;
  requestId: string;
  requestBodyPreview?: string;
}

export interface AppState {
  settings: PortAdminSettings;
  apps: ManagedApp[];
  backups: BackupInfo[];
  operations: OperationRecord[];
  dataRoot: string;
}

export interface CommandResult {
  ok: boolean;
  command: string;
  stdout: string;
  stderr: string;
  code: number | null;
}

export interface ApplyResult {
  ok: boolean;
  backupId: string;
  frpcVerify: CommandResult;
  nginxTest: CommandResult;
  nginxReload?: CommandResult;
}
