[**English**](README.md) | **中文**

# dsh-wps

> DeepSeek Harness（DSH）WPS / 金山文档云文档能力集成插件。
> 装上后，你可以在 DSH 对话里用自然语言操作 **WPS 云文档**：列目录、搜索、读取、创建、上传/下载云文档，以及文字/表格/智能文档（otl）/多维表/PDF/表单的内容读写。
>
> Fork 自 [zhengjy01/dsh-wps](https://github.com/zhengjy01/dsh-wps)（MIT），由
> [victorwwd/dsh-wps](https://github.com/victorwwd/dsh-wps) 维护。本 fork 面向
> **DSH 0.4.1-alpha.1** 及以上版本，适配说明见 CHANGELOG。

## 它做什么

- 连接**金山文档官方 SkillHub MCP**（`https://mcp-center.wps.cn/skill_hub/mcp`）。
- 通过**自定义浏览器授权**（auth-guide + exchange 轮询拿 token，非标准 OAuth）登录你的 WPS 个人账号。
- 授权后把官方 MCP 的工具**动态注册**为 `mcp__wps__<名称>`（云盘 / otl / sheet / dbsheet / pdf / form / kwiki / auto_sheet / aippt 等）。实际工具集取决于账号与授权范围，以 `wps_test` 报告的注册数量为准（本机个人账号约 242 个）。
- 提供 4 个帮助工具 `wps_status` / `wps_oauth_start` / `wps_test` / `wps_clear`，并带 Web 设置面板「WPS」。

## 安装（Git 或本地路径）

```bash
dsh plugin --profile web add github.com/victorwwd/dsh-wps
# 本地开发（link）：
dsh plugin --profile desktop add link:D:/Github/dsh-plugins/dsh-wps
```

也可以在 **Plugins** 页面安装本地目录，或用 `plugin_manager` 工具（`install_bundle`）安装。

重启后触发授权：浏览器会打开 WPS 登录页，用**个人 WPS 账号**登录授权（企业账号会被拒绝）。之后即可直接说「列一下我的 WPS 云文档根目录」。

> **Windows 说明：** 本 fork 用 `cmd /c start <url>` 打开授权页。上游的 `rundll32 url.dll,FileProtocolHandler` 在部分机器上会被静默忽略，导致授权 5 分钟超时。

## 使用（示例）

| 你说的话 | 调用 |
| --- | --- |
| 「看看我最近的 WPS 文件」 | `mcp__wps__list_latest_items` |
| 「列我的云文档根目录」 | `mcp__wps__list_my_files` |
| 「搜含『周报』的文件」 | `mcp__wps__search_files` |
| 「读这个文档/表/演示」 | `mcp__wps__read_file`（自动识别格式） |
| 「读表格某个区域」 | `mcp__wps__sheet_get_range_data` |
| 「新建一个 docx，内容是……」 | `mcp__wps__create_file_with_content` |
| 「往智能文档里写入内容」 | `mcp__wps__otl_insert_content` |

全部工具名以 `wps_test` 实际列出为准。注册的工具集取决于账号：本机个人账号注册约 242 个（云盘、otl、sheet、dbsheet、pdf、form、kwiki、auto_sheet、aippt）；该集合中没有 `wps.*` 或 `wpp.*` 命名空间。

## 授权（实现要点）

`mcp-center.wps.cn/.well-known/oauth-authorization-server` 返回 404，说明 WPS 不用标准 MCP OAuth 发现，而是**自定义**流程：生成 `auth_code` → 打开 `https://mcp-center.wps.cn/kdocs-auth/auth-guide?auth_code=<uuid>` → 用户登录 → 每秒轮询 `POST https://api.wps.cn/office/v5/ai/skill_hub/wps_auth/exchange`（body `{code}`）直到 `{code:200, token}`。403=企业账号被拒（用个人号）、409=已取消。token 作为每次 JSON-RPC 调用到 SkillHub MCP 的 Bearer 凭据。

若 token 是在 DSH 运行期间由外部脚本写入的，插件进程仍缓存着「未授权」状态：把 bundle 关闭再打开（或重启 DSH）即可重新读取 token 并自动连接。

## 目录结构

```
dsh-wps/
├── src/
│   ├── index.ts     # cordis 插件入口（apply + 帮助工具 + 公告）
│   ├── store.ts     # token 存储（~/.dsh/dsh-wps.json，0600）
│   ├── auth.ts      # 浏览器授权（auth-guide + exchange 轮询）
│   ├── mcp.ts       # JSON-RPC-over-HTTP MCP 客户端 + 动态注册 mcp__wps__*
│   ├── routes.ts    # /api/dsh-wps/*（设置面板）
│   └── client/      # Web 设置面板「WPS」
├── test/            # smoke + apply + DSH 0.4.1 兼容性测试
├── cordis.patch.yml # bundle patch（insert wps 行）
├── tsdown.config.ts # host + client bundle 构建
└── package.json     # dsh.bundle.patch 声明
```

## 开发

```bash
pnpm install
pnpm run typecheck
pnpm run build
pnpm test
```

## License

MIT
