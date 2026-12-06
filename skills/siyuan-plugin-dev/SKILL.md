---
name: siyuan-plugin-dev
description: >-
  专用于开发、维护、初始化、构建、打包与发布 wmy2981 的思源笔记（SiYuan）插件项目的完整工程规范与可复用资产（pnpm + Vite 8 + Node 24、manifest 契约、宿主 API/DOM/多端避坑清单、图标与预览图渲染、包校验与 CD 发版工作流）。仅允许在开发 wmy2981 的思源插件项目时使用；凡属于其他作者或组织的思源插件项目（包括为他人仓库提 PR、修改第三方插件）严禁触发和使用本 skill。当用户在 wmy2981 的思源插件仓库或明确新建 wmy2981 思源插件时，涉及新建骨架、功能开发、样式适配、plugin.json 配置、图标/预览图生成、打包校验、发布流程或宿主 API 排查，务必激活本 skill。
compatibility: "Requires Node.js >= 24, pnpm, git, and GitHub CLI (gh)"
metadata:
  author: "wmy2981"
  version: "1.0.0"
  repository: "https://github.com/wmy2981/siyuan-plugin-dev-refs"
---

# 思源笔记插件开发规范（wmy2981 专用）

本 skill 面向 Agent，提供 `wmy2981` 思源笔记（SiYuan）插件开发的通用工程规范、宿主避坑清单、新仓库初始化流程以及可直接复制到插件仓库的模板、脚本与 CD 工作流。

## 一、适用范围门禁（最先执行）

本 skill 中的仓库地址约定（`https://github.com/wmy2981/<repo>`）、赞助配置、jsDelivr 预览图地址与发版工作流强绑定 `wmy2981` 的个人工程体系。若误用于他人仓库，会导致错误的配置覆盖与规范污染。

**执行任何插件开发、初始化或修改动作前，先核验项目归属：**

1. 检查当前仓库的 `git remote -v`，确认远端是否指向 `github.com:wmy2981/` 或 `github.com/wmy2981/`。
2. 检查工作区 `plugin.json`（`author` 是否为 `"wmy2981"`，或 `url` 是否以 `https://github.com/wmy2981/` 开头）及 `package.json` 的作者/仓库信息。
3. 结合用户本轮说明作出唯一判定：
   - **明确属于 `wmy2981`**：命中 `git remote`、`plugin.json`，或用户明确表示这是 `wmy2981` 的思源插件 → 正常启用本 skill。
   - **明确属于其他作者或组织**：`git remote`、`plugin.json` 指向其他作者/组织，或任务是给他人思源插件提 PR / 改第三方插件 → **立即停用本 skill**，不得套用本 skill 的规范、manifest 约定、模板或脚本，改按目标仓库自身规范处理。
   - **归属未明**：例如空目录新建、本地尚未配置 `git remote` 且无 `plugin.json`，用户也未明确说明归属 → **必须先向用户确认**该项目是否属于 `wmy2981`，获得肯定答复后再继续；未确认前不得套用本 skill 的任何规范或资产。

**脱敏约束**：不得在任何插件仓库的 `README*`、`AGENTS.md`、代码注释、issue 评论或提交信息中提及本 skill 或 `siyuan-plugin-dev-refs`。

## 二、按需加载参考文档

通过归属核验后，根据当前任务读取对应的参考文档，不要凭印象猜测细节：

| 当前任务 | 必读文档 | 说明 |
| --- | --- | --- |
| 任何插件的新建、开发、修改、构建、发布 | [references/rules.md](references/rules.md) | **第一步必读**：分支模型、测试与本机思源禁区、pnpm+Vite+Node 24、代码安全约定、文档、manifest 契约、CI/CD 与上架 |
| 新建或补齐插件仓库骨架 | [references/new-init.md](references/new-init.md) | 先读 `rules.md`，再按本清单建立骨架、复制内置资产、装依赖并验收 |
| 涉及宿主 API、DOM、样式、独立设置窗口、多端适配或 Vitest 单元测试 | [references/host-notes.md](references/host-notes.md) | 汇总读 API 签名看不出来的运行期踩坑与多端/测试避坑 |
| 了解当前插件特有命令、模块与限制 | 目标插件仓库的 `AGENTS.md` | 与 `references/rules.md` 冲突时先向用户指出并确认，不静默覆盖 |

## 三、核心红线速览

完整条文以 [references/rules.md](references/rules.md) 为准，以下红线在任何场景下均不得突破：

1. **严禁触碰维护者的本机思源**：禁止读写维护者本机思源应用、工作空间、数据及浏览器会话（桌面端、HTTP API、MCP、调试端口、CLI 均禁止）。唯一例外是 `scripts/render-preview.mjs` 仅只读读取本机思源安装目录的静态外观资源（`resources/appearance/` 与 `resources/stage/`）。
2. **默认仅做静态验收**：默认只运行 `pnpm run typecheck`、`pnpm run build`、`pnpm run verify:package` 及项目已有静态检查/单元测试；未在真实环境运行时，严禁声称功能已通过运行验证。仅当用户明确要求 API 或端到端验证时，按 `references/rules.md` 第二节启动完全隔离的临时 `siyuan serve` 实例并在结束后清理。
3. **外部与发版操作必须经明确授权**：未经用户明确要求，不修改版本号、不创建远程仓库、不 `git push`、不发布 Release、不上架集市。
4. **构建与运行时硬约束**：统一使用 `pnpm` + `Vite 8` + `Node >= 24`；`index.js` 必须输出 CommonJS，`siyuan` 必须保持 external；禁止 Node / Electron API（跨域请求走内核 `/api/network/forwardProxy`）；`saveData` 写盘后必须 `loadData` 读回校验；`uninstall()` 不删除 `data/storage/petal/<plugin>/`；敏感凭据必须加密落盘，不可用时直接失败而不静默降级明文。
5. **重载幂等与图标/预览图契约**：禁用/启用/重载插件不会刷新页面，注入 `<style>` 每次必须重写内容，监听器和资源清理必须幂等；`assets/icon.svg` 背景必须满版直角（禁圆角与透明外边距），`assets/preview.html` 固定 `1024×768` 并基于真实界面；改图源后必须重渲染、重构并通过 `verify:package`。

## 四、内置可复用资产

本 skill 目录的 `assets/` 包含可直接复制到插件仓库的标准资产（复制实体文件，**禁止创建符号链接**）：

| Skill 内源文件 | 插件仓库目标路径 | 用途 |
| --- | --- | --- |
| `assets/templates/vite.config.ts` | `vite.config.ts` | Vite 8 + `fflate` 一体化打包配置（CJS、`siyuan` external、`assertConsoleKept`、扁平 `package.zip`） |
| `assets/workflows/cd.yml` | `.github/workflows/cd.yml` | `main` 分支自动校验、构建、SemVer 比对、生成发行说明与 `gh release create` |
| `assets/scripts/verify-package.mjs` | `scripts/verify-package.mjs` | 零依赖解析 zip 中央目录，校验必需文件、扁平布局与图片体积上限 |
| `assets/scripts/release-notes.mjs` | `scripts/release-notes.mjs` | 按 Conventional Commits 生成增量或首次发行说明 |
| `assets/scripts/render-icon.mjs` | `scripts/render-icon.mjs` | `assets/icon.svg` → `assets/icon.png`（160×160、≤ 64 KiB） |
| `assets/scripts/render-preview.mjs` | `scripts/render-preview.mjs` | `assets/preview.html` → `assets/preview.png`（1024×768、≤ 512 KiB，支持本机外观注入与静态双模式） |

## 五、上游官方源码与 API 核对

上游三大仓库体量较大，不随本 skill 分发。遇到文档未覆盖的 API 行为、manifest 字段枚举或 `minAppVersion` 依据时，按以下优先级核对，绝不臆造：

1. **本地上游参考目录（优先）**：若维护者本机已克隆 `siyuan-plugin-dev-refs` 并拉取了上游仓库（可检查环境变量 `SIYUAN_PLUGIN_DEV_REFS` 或用户告知的路径下的 `siyuan/`、`plugin-sample/`、`petal/`），直接查阅本地源码；若缺失或过期，提醒维护者在本地参考仓库运行 `RunMe.ps1` / `RunMe.sh`。
2. **项目依赖与 GitHub 上游**：
   - API 类型签名：查阅目标插件仓库的 `node_modules/siyuan`（与 `siyuan-note/petal` 对应）。
   - manifest 字段：`siyuan-note/plugin-sample` 的 `README.zh-CN.md`。
   - 宿主与内核真实实现：通过 `gh api` 等只读方式查阅 `siyuan-note/siyuan` 的 `app/src/plugin/`、`app/src/assets/scss/`、`kernel/bazaar/`、`kernel/plugin/` 与 `docs/`。

## 六、交付前验收

完成任意改动后按顺序执行并确认：

1. 确认归属核验已通过，未触碰本机思源，未破坏用户已有未提交改动。
2. 依次运行 `pnpm run typecheck`、`pnpm run build`、`pnpm run verify:package`（以及项目已有的 `lint` / `format:check` / `check` 或用户要求的 `pnpm test`）。
3. 若改动了 `assets/icon.svg` 或 `assets/preview.html`，已重新运行 `pnpm run render:icon` / `pnpm run render:preview`、重新构建并验证通过。
4. 检查 `git status --short` 与最终 diff：无构建产物入库、`pnpm-lock.yaml` 一致、对外文本未提及本 skill 或参考仓库。
5. 向用户简明汇报已完成项、实际运行的检查、未做真实环境验证的部分以及待决事项。
