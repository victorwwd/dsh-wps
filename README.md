> **English** | [**中文**](README.zh.md)

# dsh-wps

WPS / 金山文档 (WPS Cloud Docs) integration for DeepSeek Harness (DSH).

> Forked from [zhengjy01/dsh-wps](https://github.com/zhengjy01/dsh-wps) (MIT), maintained at
> [victorwwd/dsh-wps](https://github.com/victorwwd/dsh-wps). This fork targets
> **DSH 0.4.1-alpha.1** and above; see CHANGELOG for the adaptation notes.

Talk to your **WPS cloud drive** in the DSH conversation: list / search / read / create /
upload-download cloud documents, and read / write their text, spreadsheet, smart-document
(otl), database, PDF and form content. It connects to the **official Kingsoft SkillHub MCP**
(`https://mcp-center.wps.cn/skill_hub/mcp`) and registers its tools as `mcp__wps__*`.

- Custom browser authorization (auth-guide + exchange-poll token), no standard OAuth.
- Access token stored at `~/.dsh/dsh-wps.json` (mode 0600).
- **200+ tools** discovered dynamically from the official SkillHub (drive / otl / sheet /
  dbsheet / pdf / form / kwiki / auto_sheet / aippt). The exact set depends on the
  account and its authorization; `wps_test` reports what this runtime actually registered.
- Auto-registers `mcp__wps__<name>` tools + 4 helper tools (`wps_status` /
  `wps_oauth_start` / `wps_test` / `wps_clear`) + a web settings panel "WPS".

## Install (from Git or a local path)

```bash
dsh plugin --profile web add github.com/victorwwd/dsh-wps
# local development (link):
dsh plugin --profile desktop add link:D:/Github/dsh-plugins/dsh-wps
```

You can also install a local directory from the **Plugins** page or with the
`plugin_manager` tool (`install_bundle`).

Restart, then trigger authorization (browser opens the WPS login page, use a
**personal** WPS account — enterprise accounts are rejected). After that you can just
say things like "列一下我的 WPS 云文档根目录".

> **Windows note:** this fork opens the authorization page with `cmd /c start <url>`.
> The upstream `rundll32 url.dll,FileProtocolHandler` call is silently ignored on some
> machines, which made authorization time out after 5 minutes.

## Usage (examples)

| You say | Tool |
| --- | --- |
| "看看我最近的 WPS 文件" | `mcp__wps__list_latest_items` |
| "列我的云文档根目录" | `mcp__wps__list_my_files` |
| "搜含『周报』的文件" | `mcp__wps__search_files` |
| "读这个文档/表/演示" | `mcp__wps__read_file` (auto-detects format) |
| "读表格某个区域" | `mcp__wps__sheet_get_range_data` |
| "新建一个 docx，内容是……" | `mcp__wps__create_file_with_content` |
| "往智能文档里写入内容" | `mcp__wps__otl_insert_content` |

Full tool list = whatever `wps_test` reports. The registered set depends on the account:
a personal account in this environment registers ~242 tools (drive, otl, sheet, dbsheet,
pdf, form, kwiki, auto_sheet, aippt); namespaces such as `wps.*` or `wpp.*` are not
present in that set.

## Auth (implementation note)

`mcp-center.wps.cn/.well-known/oauth-authorization-server` returns 404, so WPS uses a
**custom** flow, not MCP OAuth discovery: generate `auth_code` → open
`https://mcp-center.wps.cn/kdocs-auth/auth-guide?auth_code=<uuid>` → user logs in →
poll `POST https://api.wps.cn/office/v5/ai/skill_hub/wps_auth/exchange` (body `{code}`)
every second until `{code:200, token}`. 403 = enterprise account rejected, 409 = cancelled.
The token is then the Bearer credential on every JSON-RPC call to the SkillHub MCP.

If the token was written by a standalone script while DSH was running, the plugin process
still holds its earlier "unauthorized" cache: toggle the bundle off/on (or restart DSH) to
make it re-read the token and auto-connect.

## Directory

```
dsh-wps/
├── src/
│   ├── index.ts     # cordis plugin entry (apply + helper tools + announcement)
│   ├── store.ts     # token store (~/.dsh/dsh-wps.json, 0600)
│   ├── auth.ts      # browser authorization (auth-guide + exchange poll)
│   ├── mcp.ts       # JSON-RPC-over-HTTP MCP client + dynamic mcp__wps__* registration
│   ├── routes.ts    # /api/dsh-wps/* (settings panel)
│   └── client/      # web settings panel "WPS"
├── test/            # smoke + apply + DSH 0.4.1 compatibility tests
├── cordis.patch.yml # bundle patch (insert wps row)
├── tsdown.config.ts # host + client bundle build
└── package.json     # dsh.bundle.patch declaration
```

## Development

```bash
pnpm install
pnpm run typecheck
pnpm run build
pnpm test
```

## License

MIT
