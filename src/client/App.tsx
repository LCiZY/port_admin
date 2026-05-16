import {
  Activity,
  ArchiveRestore,
  CheckCircle2,
  FileCode2,
  Gauge,
  Globe2,
  ListRestart,
  Network,
  Plus,
  RefreshCcw,
  Save,
  Server,
  Settings,
  Trash2,
  XCircle
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import type {
  AppState,
  ApplyResult,
  ManagedApp,
  PortAdminSettings,
  PreviewResponse,
  TrafficRecord
} from "../shared/types";

type Tab = "dashboard" | "settings" | "apps" | "config" | "traffic" | "backups" | "frps";

const defaultAppForm: Omit<ManagedApp, "id" | "createdAt" | "updatedAt"> = {
  name: "",
  domain: "",
  localIP: "127.0.0.1",
  localPort: 3000,
  enableHttp: true,
  enableHttps: false,
  sslCertificatePath: "",
  sslCertificateKeyPath: "",
  websocket: true,
  enabled: true,
  accessLog: true,
  bodyDebug: false,
  notes: ""
};

const tabs: Array<{ id: Tab; label: string; icon: typeof Gauge }> = [
  { id: "dashboard", label: "仪表盘", icon: Gauge },
  { id: "settings", label: "frpc 设置", icon: Settings },
  { id: "apps", label: "应用管理", icon: Globe2 },
  { id: "config", label: "配置应用", icon: FileCode2 },
  { id: "traffic", label: "流量记录", icon: Activity },
  { id: "backups", label: "备份回滚", icon: ArchiveRestore },
  { id: "frps", label: "frps 说明", icon: Server }
];

export function App() {
  const [activeTab, setActiveTab] = useState<Tab>("dashboard");
  const [state, setState] = useState<AppState | null>(null);
  const [settingsDraft, setSettingsDraft] = useState<PortAdminSettings | null>(null);
  const [editingApp, setEditingApp] = useState<ManagedApp | null>(null);
  const [appDraft, setAppDraft] = useState(defaultAppForm);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [applyResult, setApplyResult] = useState<ApplyResult | null>(null);
  const [traffic, setTraffic] = useState<TrafficRecord[]>([]);
  const [selectedTraffic, setSelectedTraffic] = useState<TrafficRecord | null>(null);
  const [frpsGuide, setFrpsGuide] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const enabledApps = useMemo(() => state?.apps.filter((app) => app.enabled) || [], [state?.apps]);
  const lastOperation = state?.operations[0];

  useEffect(() => {
    void loadState();
  }, []);

  useEffect(() => {
    if (state) {
      setSettingsDraft(state.settings);
    }
  }, [state]);

  async function loadState() {
    const nextState = await api<AppState>("/api/state");
    setState(nextState);
  }

  async function saveSettings(event: FormEvent) {
    event.preventDefault();
    if (!settingsDraft) {
      return;
    }
    setBusy(true);
    try {
      await api("/api/settings", { method: "PUT", body: settingsDraft });
      await loadState();
      setNotice("frpc 设置已保存");
    } finally {
      setBusy(false);
    }
  }

  async function saveApp(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      if (editingApp) {
        await api(`/api/apps/${editingApp.id}`, { method: "PUT", body: appDraft });
        setNotice("应用已更新");
      } else {
        await api("/api/apps", { method: "POST", body: appDraft });
        setNotice("应用已新增");
      }
      setEditingApp(null);
      setAppDraft(defaultAppForm);
      await loadState();
    } finally {
      setBusy(false);
    }
  }

  async function deleteApp(app: ManagedApp) {
    if (!confirm(`删除应用 ${app.name}？`)) {
      return;
    }
    setBusy(true);
    try {
      await api(`/api/apps/${app.id}`, { method: "DELETE" });
      await loadState();
      setNotice("应用已删除");
    } finally {
      setBusy(false);
    }
  }

  async function loadPreview() {
    setBusy(true);
    try {
      const nextPreview = await api<PreviewResponse>("/api/config/preview", { method: "POST" });
      setPreview(nextPreview);
      setNotice("配置预览已更新");
    } finally {
      setBusy(false);
    }
  }

  async function applyConfig() {
    if (!confirm("应用配置会写入托管目录并 reload nginx，继续？")) {
      return;
    }
    setBusy(true);
    setApplyResult(null);
    try {
      const result = await api<ApplyResult>("/api/config/apply", { method: "POST" });
      setApplyResult(result);
      await loadState();
      setNotice(result.ok ? "配置已应用" : "配置写入后 reload 失败");
    } finally {
      setBusy(false);
    }
  }

  async function loadTraffic(appId?: string, statusGroup?: "4xx" | "5xx") {
    const search = new URLSearchParams({ limit: "100" });
    if (appId) search.set("appId", appId);
    if (statusGroup) search.set("statusGroup", statusGroup);
    setTraffic(await api<TrafficRecord[]>(`/api/traffic?${search.toString()}`));
  }

  async function restoreBackup(id: string) {
    if (!confirm(`回滚到快照 ${id}？`)) {
      return;
    }
    setBusy(true);
    try {
      await api(`/api/backups/${id}/restore`, { method: "POST" });
      await loadState();
      setNotice("已回滚到指定快照");
    } finally {
      setBusy(false);
    }
  }

  async function loadFrpsGuide() {
    const response = await fetch("/api/frps-guide");
    setFrpsGuide(await response.text());
  }

  function startEdit(app: ManagedApp) {
    setEditingApp(app);
    setAppDraft(app);
    setActiveTab("apps");
  }

  function resetAppForm() {
    setEditingApp(null);
    setAppDraft(defaultAppForm);
  }

  if (!state || !settingsDraft) {
    return <div className="loading">Port Admin 正在启动...</div>;
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <Network aria-hidden />
          <div>
            <strong>Port Admin</strong>
            <span>{state.dataRoot}</span>
          </div>
        </div>
        <nav>
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                className={activeTab === tab.id ? "active" : ""}
                onClick={() => {
                  setActiveTab(tab.id);
                  if (tab.id === "traffic") void loadTraffic();
                  if (tab.id === "frps") void loadFrpsGuide();
                }}
              >
                <Icon aria-hidden />
                {tab.label}
              </button>
            );
          })}
        </nav>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <h1>{tabs.find((tab) => tab.id === activeTab)?.label}</h1>
            <p>{notice || "本地监听，托管 frpc 与 nginx 配置"}</p>
          </div>
          <button className="icon-button" title="刷新" onClick={() => void loadState()}>
            <RefreshCcw aria-hidden />
          </button>
        </header>

        {activeTab === "dashboard" && (
          <section className="grid two">
            <Metric title="应用数量" value={String(state.apps.length)} detail={`启用 ${enabledApps.length} 个`} />
            <Metric title="frpc 入口" value={`${settingsDraft.remoteHttpPort}/${settingsDraft.remoteHttpsPort}`} detail={settingsDraft.serverAddr || "未配置 VPS"} />
            <Metric title="nginx 本地入口" value={`${settingsDraft.localHttpPort}/${settingsDraft.localHttpsPort}`} detail="HTTP / HTTPS" />
            <Metric title="最近操作" value={lastOperation?.ok ? "成功" : lastOperation ? "失败" : "暂无"} detail={lastOperation?.summary || "等待首次操作"} />
            <section className="panel span-two">
              <h2>最近操作</h2>
              <OperationList operations={state.operations.slice(0, 8)} />
            </section>
          </section>
        )}

        {activeTab === "settings" && (
          <section className="panel">
            <form className="form-grid" onSubmit={(event) => void saveSettings(event)}>
              <TextField label="VPS 地址" value={settingsDraft.serverAddr} onChange={(serverAddr) => setSettingsDraft({ ...settingsDraft, serverAddr })} />
              <NumberField label="frps 连接端口" value={settingsDraft.serverPort} onChange={(serverPort) => setSettingsDraft({ ...settingsDraft, serverPort })} />
              <TextField label="Token" value={settingsDraft.token} onChange={(token) => setSettingsDraft({ ...settingsDraft, token })} />
              <NumberField label="本地 HTTP 入口" value={settingsDraft.localHttpPort} onChange={(localHttpPort) => setSettingsDraft({ ...settingsDraft, localHttpPort })} />
              <NumberField label="远程 HTTP 端口" value={settingsDraft.remoteHttpPort} onChange={(remoteHttpPort) => setSettingsDraft({ ...settingsDraft, remoteHttpPort })} />
              <NumberField label="本地 HTTPS 入口" value={settingsDraft.localHttpsPort} onChange={(localHttpsPort) => setSettingsDraft({ ...settingsDraft, localHttpsPort })} />
              <NumberField label="远程 HTTPS 端口" value={settingsDraft.remoteHttpsPort} onChange={(remoteHttpsPort) => setSettingsDraft({ ...settingsDraft, remoteHttpsPort })} />
              <NumberField label="日志保留天数" value={settingsDraft.trafficRetentionDays} onChange={(trafficRetentionDays) => setSettingsDraft({ ...settingsDraft, trafficRetentionDays })} />
              <div className="form-actions">
                <button type="submit" disabled={busy}>
                  <Save aria-hidden />
                  保存设置
                </button>
              </div>
            </form>
          </section>
        )}

        {activeTab === "apps" && (
          <section className="split">
            <div className="panel">
              <div className="section-title">
                <h2>应用列表</h2>
                <button type="button" onClick={resetAppForm}>
                  <Plus aria-hidden />
                  新增
                </button>
              </div>
              <div className="table">
                <div className="row head">
                  <span>应用</span>
                  <span>目标</span>
                  <span>协议</span>
                  <span>状态</span>
                  <span>操作</span>
                </div>
                {state.apps.map((item) => (
                  <div className="row" key={item.id}>
                    <span>
                      <strong>{item.name}</strong>
                      <small>{item.domain}</small>
                    </span>
                    <span>{item.localIP}:{item.localPort}</span>
                    <span>{[item.enableHttp && "HTTP", item.enableHttps && "HTTPS"].filter(Boolean).join(" / ")}</span>
                    <span>{item.enabled ? "启用" : "停用"}</span>
                    <span className="row-actions">
                      <button className="ghost" onClick={() => startEdit(item)}>编辑</button>
                      <button className="ghost danger" onClick={() => void deleteApp(item)} title="删除">
                        <Trash2 aria-hidden />
                      </button>
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="panel">
              <h2>{editingApp ? "编辑应用" : "新增应用"}</h2>
              <form className="form-grid compact" onSubmit={(event) => void saveApp(event)}>
                <TextField label="应用名称" value={appDraft.name} onChange={(name) => setAppDraft({ ...appDraft, name })} />
                <TextField label="域名" value={appDraft.domain} onChange={(domain) => setAppDraft({ ...appDraft, domain })} />
                <TextField label="本地 IP" value={appDraft.localIP} onChange={(localIP) => setAppDraft({ ...appDraft, localIP })} />
                <NumberField label="本地端口" value={appDraft.localPort} onChange={(localPort) => setAppDraft({ ...appDraft, localPort })} />
                <CheckField label="启用 HTTP" checked={appDraft.enableHttp} onChange={(enableHttp) => setAppDraft({ ...appDraft, enableHttp })} />
                <CheckField label="启用 HTTPS" checked={appDraft.enableHttps} onChange={(enableHttps) => setAppDraft({ ...appDraft, enableHttps })} />
                <TextField label="SSL 证书路径" value={appDraft.sslCertificatePath} onChange={(sslCertificatePath) => setAppDraft({ ...appDraft, sslCertificatePath })} />
                <TextField label="SSL 私钥路径" value={appDraft.sslCertificateKeyPath} onChange={(sslCertificateKeyPath) => setAppDraft({ ...appDraft, sslCertificateKeyPath })} />
                <CheckField label="WebSocket" checked={appDraft.websocket} onChange={(websocket) => setAppDraft({ ...appDraft, websocket })} />
                <CheckField label="启用应用" checked={appDraft.enabled} onChange={(enabled) => setAppDraft({ ...appDraft, enabled })} />
                <CheckField label="访问日志" checked={appDraft.accessLog} onChange={(accessLog) => setAppDraft({ ...appDraft, accessLog })} />
                <CheckField label="请求体调试" checked={appDraft.bodyDebug} onChange={(bodyDebug) => setAppDraft({ ...appDraft, bodyDebug })} />
                <label className="field wide">
                  <span>备注</span>
                  <textarea value={appDraft.notes} onChange={(event) => setAppDraft({ ...appDraft, notes: event.target.value })} />
                </label>
                <div className="form-actions">
                  <button type="submit" disabled={busy}>
                    <Save aria-hidden />
                    {editingApp ? "保存应用" : "创建应用"}
                  </button>
                </div>
              </form>
            </div>
          </section>
        )}

        {activeTab === "config" && (
          <section className="panel">
            <div className="section-title">
              <h2>配置预览与应用</h2>
              <div className="toolbar">
                <button onClick={() => void loadPreview()} disabled={busy}>
                  <FileCode2 aria-hidden />
                  生成预览
                </button>
                <button onClick={() => void applyConfig()} disabled={busy}>
                  <ListRestart aria-hidden />
                  应用配置
                </button>
              </div>
            </div>
            {preview ? (
              <div className="code-grid">
                {(preview.diffs || []).map((file) => (
                  <CodeBlock key={`diff-${file.path}`} title={`Diff ${file.path}`} code={file.content} />
                ))}
                {preview.files.map((file) => (
                  <CodeBlock key={file.path} title={file.path} code={file.content} />
                ))}
                <CodeBlock title="nginx include" code={preview.nginxIncludeSnippet} />
              </div>
            ) : (
              <p className="empty">点击生成预览查看即将写入的配置文件。</p>
            )}
            {applyResult && <ApplyStatus result={applyResult} />}
          </section>
        )}

        {activeTab === "traffic" && (
          <section className="panel">
            <div className="section-title">
              <h2>最新访问</h2>
              <div className="toolbar">
                <select onChange={(event) => void loadTraffic(event.target.value || undefined)}>
                  <option value="">全部应用</option>
                  {state.apps.map((item) => (
                    <option key={item.id} value={item.id}>{item.name}</option>
                  ))}
                </select>
                <button className="ghost" onClick={() => void loadTraffic(undefined, "4xx")}>4xx</button>
                <button className="ghost" onClick={() => void loadTraffic(undefined, "5xx")}>5xx</button>
                <button onClick={() => void loadTraffic()}>
                  <RefreshCcw aria-hidden />
                  刷新
                </button>
              </div>
            </div>
            <div className="table traffic-table">
              <div className="row head">
                <span>时间</span>
                <span>应用</span>
                <span>请求</span>
                <span>状态</span>
                <span>来源</span>
                <span>耗时</span>
              </div>
              {traffic.map((item) => (
                <button className="row row-button" key={item.id} onClick={() => setSelectedTraffic(item)}>
                  <span>{formatTime(item.time)}</span>
                  <span>{item.appName}</span>
                  <span>{item.method} {item.uri}</span>
                  <span>{item.status ?? "-"}</span>
                  <span>{item.remoteAddr}</span>
                  <span>{item.requestTime ?? "-"}s</span>
                </button>
              ))}
            </div>
            {selectedTraffic && (
              <div className="detail">
                <h3>请求详情</h3>
                <dl>
                  <dt>域名</dt><dd>{selectedTraffic.domain}</dd>
                  <dt>目标</dt><dd>{selectedTraffic.localTarget}</dd>
                  <dt>URL</dt><dd>{selectedTraffic.uri}</dd>
                  <dt>User-Agent</dt><dd>{selectedTraffic.userAgent || "-"}</dd>
                  <dt>Referer</dt><dd>{selectedTraffic.referer || "-"}</dd>
                  <dt>Upstream</dt><dd>{selectedTraffic.upstreamAddr || "-"}</dd>
                  <dt>Request ID</dt><dd>{selectedTraffic.requestId || "-"}</dd>
                </dl>
              </div>
            )}
          </section>
        )}

        {activeTab === "backups" && (
          <section className="grid two">
            <div className="panel">
              <h2>配置快照</h2>
              <div className="list">
                {state.backups.map((backup) => (
                  <div className="list-item" key={backup.id}>
                    <div>
                      <strong>{backup.id}</strong>
                      <small>{formatTime(backup.createdAt)}</small>
                    </div>
                    <button className="ghost" onClick={() => void restoreBackup(backup.id)}>
                      <ArchiveRestore aria-hidden />
                      回滚
                    </button>
                  </div>
                ))}
              </div>
            </div>
            <div className="panel">
              <h2>操作日志</h2>
              <OperationList operations={state.operations} />
            </div>
          </section>
        )}

        {activeTab === "frps" && (
          <section className="panel">
            <h2>VPS frps.toml</h2>
            <CodeBlock title="frps 配置示例" code={frpsGuide || "加载中..."} />
            <div className="checklist">
              <span>VPS 放行 7000、80、443</span>
              <span>80/443 完全交给 Mac mini</span>
              <span>本后台不直接修改 VPS 配置</span>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

function Metric({ title, value, detail }: { title: string; value: string; detail: string }) {
  return (
    <section className="metric">
      <span>{title}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </section>
  );
}

function TextField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input type="number" min={1} max={65535} value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  );
}

function CheckField({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="check-field">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

function CodeBlock({ title, code }: { title: string; code: string }) {
  return (
    <div className="code-block">
      <div>{title}</div>
      <pre>{code}</pre>
    </div>
  );
}

function OperationList({ operations }: { operations: AppState["operations"] }) {
  if (!operations.length) {
    return <p className="empty">暂无操作记录。</p>;
  }

  return (
    <div className="list">
      {operations.map((operation) => (
        <div className="list-item" key={operation.id}>
          <div>
            <strong>{operation.summary}</strong>
            <small>{formatTime(operation.time)}</small>
          </div>
          {operation.ok ? <CheckCircle2 className="ok" aria-hidden /> : <XCircle className="bad" aria-hidden />}
        </div>
      ))}
    </div>
  );
}

function ApplyStatus({ result }: { result: ApplyResult }) {
  return (
    <div className="apply-status">
      <h3>执行结果</h3>
      <CommandLine label="frpc verify" ok={result.frpcVerify.ok} text={result.frpcVerify.stderr || result.frpcVerify.stdout} />
      <CommandLine label="nginx -t" ok={result.nginxTest.ok} text={result.nginxTest.stderr || result.nginxTest.stdout} />
      {result.nginxReload && <CommandLine label="nginx reload" ok={result.nginxReload.ok} text={result.nginxReload.stderr || result.nginxReload.stdout} />}
    </div>
  );
}

function CommandLine({ label, ok, text }: { label: string; ok: boolean; text: string }) {
  return (
    <div className={ok ? "command ok-line" : "command bad-line"}>
      <strong>{label}</strong>
      <pre>{text || (ok ? "OK" : "失败")}</pre>
    </div>
  );
}

async function api<T>(url: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const response = await fetch(url, {
    method: options.method || "GET",
    headers: options.body ? { "Content-Type": "application/json" } : undefined,
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    const message = Array.isArray(payload.errors) ? payload.errors.join("\n") : payload.error || response.statusText;
    throw new Error(message);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

function formatTime(value?: string) {
  if (!value) {
    return "-";
  }
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  }).format(new Date(value));
}
