# Port Admin

Mac mini 本地的 `frpc + nginx` 可视化配置管理后台。

## 运行

```bash
npm install
npm run dev
```

打开：

```text
http://127.0.0.1:5173/
```

API 服务监听：

```text
http://127.0.0.1:5174/
```

## 托管数据目录

默认写入：

```text
~/.port-admin/
```

主要文件：

```text
~/.port-admin/config/settings.json
~/.port-admin/config/apps.json
~/.port-admin/generated/frp/frpc.port-admin.toml
~/.port-admin/generated/nginx/port-admin-http.conf
~/.port-admin/generated/nginx/servers/*.conf
~/.port-admin/logs/operations.log
~/.port-admin/logs/nginx/apps/*.access.jsonl
```

如需改目录：

```bash
PORT_ADMIN_HOME=/path/to/data npm run dev
```

## nginx 集成

在 nginx 主配置的 `http` 块里加一次：

```nginx
include /Users/lc/.port-admin/generated/nginx/port-admin-http.conf;
```

后台之后只管理 `~/.port-admin/generated/nginx` 下的托管配置。

## 命令依赖

应用配置时会通过白名单命令执行：

```bash
frpc verify -c ~/.port-admin/generated/frp/frpc.port-admin.toml
nginx -t
nginx -s reload
```

如果命令不在 PATH，可以用环境变量指定：

```bash
PORT_ADMIN_NGINX_BIN=/opt/homebrew/bin/nginx \
PORT_ADMIN_FRPC_BIN=/opt/homebrew/bin/frpc \
npm run dev
```
