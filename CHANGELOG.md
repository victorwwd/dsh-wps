# Changelog

本项目的所有重要变更都记录在这里。
格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)；版本号遵循[语义化版本](https://semver.org/lang/zh-CN/)。

## [Unreleased]

## [0.2.0] - 2026-12-30

### 修复

- Windows 下改用 `cmd /c start` 打开授权页；上游的 `rundll32 url.dll,FileProtocolHandler` 在部分机器上会被静默忽略，导致授权超时。
- 更新系统提示公告中的工具示例（移除实际不存在的 `wps.read_text` / `wpp.read_slide`），并注明工具集以 `wps_test` 为准。
- 更新 README / package 描述 / cordis patch 注释中的过期信息。

### 适配

- 适配 **DSH 0.4.1-alpha.1**（个人 fork 维护）：
  - `package.json` 新增 `engines.dsh: ^0.4.1-alpha.1`，并升级 `peerDependencies` / `devDependencies` 到当前 DSH 的包版本（`@deepseek-ai/dsh-*` 0.4.1-alpha.1、`@deepseek-ai/cordis` 4.3.1-alpha.1）。
  - `dsh.client.inject` 移除 0.4.1 中已不存在的 `@deepseek-ai/dsh-client-runtime` 与 `@deepseek-ai/dsh-client-connection`，仅保留 `@deepseek-ai/dsh-client-ui-settings`。
  - 重新构建 `lib/` 产物（host `lib/index.js`、client `lib/client.js`、类型声明）。
- 仓库地址改为 `github.com/victorwwd/dsh-wps`，上游远程保留为 `upstream`。

## [0.1.2] - 2026-09-29

### 兼容性

- 声明兼容 **DSH 0.2.0-rc.2**：`peerDependencies` 中官方 DSH 包的版本范围追加 `^0.2.0-rc.2`。功能与行为无变化，仅解除新版 DSH 下的兼容告警。
