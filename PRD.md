# Port Admin PRD v0.1

## 1. 产品概述

`Port Admin` 是一个运行在 Mac mini 本地的 Web 管理后台，用于可视化管理 `frpc + nginx` 配置，让个人内网服务可以通过公网域名访问，并支持配置校验、备份、回滚和流量访问记录查看。

## 2. 一期架构

```text
公网用户
  -> VPS:80 / 443
  -> frps
  -> frpc
  -> Mac mini nginx:8080 / 8443
  -> 本地应用 127.0.0.1:xxxx
```

`frp` 只负责公网流量转发，`nginx` 负责域名分流、HTTPS 终止和反向代理。

## 3. 一期范围

### 做

- 管理 Mac mini 本地 `frpc + nginx`
- 提供 VPS `frps.toml` 示例说明
- 支持 HTTP/HTTPS 域名转发
- 使用独立托管配置目录
- 表单式新增、编辑、删除应用
- 自动生成 nginx 配置
- 自动生成 frpc 配置
- 配置 diff 预览
- `nginx -t` 校验
- `frpc verify` 校验
- 应用配置前自动备份
- reload nginx
- restart/reload frpc
- 一键回滚
- 操作日志
- 流量访问记录查看

### 不做

- 登录功能
- 多用户权限
- VPS 远程管理
- TCP 服务转发
- 证书申请、续期、监控
- 完整 nginx 配置编辑器
- 完整 frp 配置编辑器
- DNS 检查
- 通知告警

## 4. 核心页面

### 4.1 仪表盘

显示：

- nginx 运行状态
- frpc 运行状态
- 当前应用数量
- 当前启用域名数量
- 最近一次配置应用时间
- 最近错误
- 最近访问记录摘要

### 4.2 frpc 设置

字段：

- VPS 地址
- frps 连接端口，默认 `7000`
- token，可选
- 本地 HTTP 入口端口，默认 `8080`
- 远程 HTTP 端口，默认 `80`
- 本地 HTTPS 入口端口，默认 `8443`
- 远程 HTTPS 端口，默认 `443`

生成示例：

```toml
serverAddr = "your-vps-ip"
serverPort = 7000

[[proxies]]
name = "http-entry"
type = "tcp"
localIP = "127.0.0.1"
localPort = 8080
remotePort = 80

[[proxies]]
name = "https-entry"
type = "tcp"
localIP = "127.0.0.1"
localPort = 8443
remotePort = 443
```

### 4.3 应用管理

列表字段：

- 应用名称
- 域名
- 本地目标地址
- HTTP/HTTPS
- WebSocket
- 启用状态
- 最近访问时间
- 操作：编辑、停用、删除、查看流量

### 4.4 新增/编辑应用

字段：

- 应用名称
- 域名
- 本地 IP，默认 `127.0.0.1`
- 本地端口
- 是否启用 HTTPS
- SSL 证书路径
- SSL 私钥路径
- 是否支持 WebSocket
- 备注
- 是否启用访问日志
- 是否启用请求体调试记录，默认关闭

HTTPS 只引用已有证书文件，不负责申请和续期。

### 4.5 配置应用

功能：

- 查看即将生成的 nginx 配置
- 查看即将生成的 frpc 配置
- 查看 diff
- 执行配置校验
- 应用配置
- 查看执行结果
- 失败时提示原因，不覆盖旧可用配置

### 4.6 备份与回滚

功能：

- 查看配置快照
- 查看快照内容
- 回滚到指定快照
- 查看操作日志
- 查看 reload/restart 输出

### 4.7 流量记录

列表字段：

- 时间
- 应用
- 域名
- 方法
- 路径
- 状态码
- 来源 IP
- 本地目标端口
- 响应耗时
- 响应大小
- User-Agent

筛选能力：

- 按应用
- 按域名
- 按本地端口
- 按状态码
- 按时间范围
- 只看 4xx/5xx
- 最新 100 条

单条详情：

- 完整 URL
- query 参数
- 请求头摘要
- upstream 地址
- upstream 状态码
- upstream 响应时间
- nginx request id
- 请求体预览，可选，仅调试模式开启时记录

默认不记录：

- Cookie
- Authorization
- 完整 token
- 响应 body

请求体调试限制：

- 默认关闭
- 只能按应用临时开启
- 只记录文本/JSON/form 类型
- 最大记录长度默认 4KB
- 自动脱敏 `password`、`token`、`secret`、`authorization`、`cookie`
- 默认保留 1 小时或 24 小时

## 5. 托管目录

建议使用：

```text
~/.port-admin/
  config/
    settings.json
    apps.json
  generated/
    frp/
      frpc.port-admin.toml
    nginx/
      port-admin-http.conf
      servers/
        app-name.conf
  backups/
    2026-05-16-153000/
  logs/
    operations.log
    nginx/
      apps/
        app-name.access.jsonl
        app-name.error.log
  data/
    port-admin.sqlite
```

## 6. nginx 集成方式

在 nginx 主配置的 `http` 块中只需要手动加一次 include：

```nginx
include /Users/lc/.port-admin/generated/nginx/port-admin-http.conf;
```

之后后台只管理 `~/.port-admin/generated/nginx` 下的配置文件。

## 7. frps 说明页

后台提供只读说明，示例：

```toml
bindPort = 7000

auth.method = "token"
auth.token = "your-strong-token"
```

说明内容包括：

- VPS 需要运行 `frps`
- VPS 需要放行 `7000`、`80`、`443`
- `80/443` 完全交给 Mac mini
- 后台不直接修改 VPS 配置

## 8. 验收标准

一期完成后，应满足：

1. 可以在后台配置 frpc 的 VPS 地址和端口。
2. 可以新增 HTTP 应用，并通过公网域名访问。
3. 可以新增 HTTPS 应用，使用已有证书路径。
4. 可以编辑应用端口并重新应用配置。
5. 配置应用前可以看到 diff。
6. 错误配置不会覆盖旧可用配置。
7. 可以从备份回滚。
8. 可以查看每个应用/端口的最新访问记录。
9. 可以查看单条请求详情。
10. 可以临时开启请求体调试记录。

## 9. 后续版本

二期可考虑：

- TCP 端口转发
- 健康检查
- DNS 检查
- 证书到期提醒
- 自动证书申请
- 日志导出
- 移动端适配
- 简单密码登录

## 10. 参考文档

- [frp 配置文件说明](https://gofrp.org/zh-cn/docs/features/common/configure/)
- [frp 部署说明](https://gofrp.org/en/docs/setup/)
