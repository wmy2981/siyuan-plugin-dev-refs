# SiYuan 插件开发参考目录

本仓库存放 SiYuan 插件开发的本地参考资料、通用工程规范与可复用构建/发布资产。

## 开发插件前，必须先读 RULES.md

**任何 SiYuan 插件的新建、开发、修改、构建、发布，第一步都是完整读一遍 [RULES.md](./RULES.md)。**

- `RULES.md` 是所有插件项目必须遵守的通用工程规范：分支模型、测试边界、仓库结构与构建产物、
  代码与安全约定、文档、manifest 契约、CI/CD、发布流程。优先级高于任何既有习惯做法。
- 涉及思源宿主 API、DOM、样式、独立设置窗口、多端适配或 Vitest 单元测试细节时，同时阅读
  [HOST_NOTES.md](./HOST_NOTES.md)。
- 本文件只管这个参考仓库里有什么、怎么更新；某个插件项目的具体实现、命令和限制看各插件仓库自己的
  `AGENTS.md`。
- 未读 `RULES.md` 就动手写代码，视为流程违规。

## 目录内容

三个上游参考仓库都是完整 clone（非 shallow），`git log` / `git blame` 可用。

- `./RULES.md` — 插件开发通用工程规范（**必读**）：动手前先读完。
- `./HOST_NOTES.md` — 思源宿主 API、DOM、样式、多端适配与单元测试避坑清单。
- `./NEW_INIT.md` — 新开插件仓库的初始化清单（复制哪些模板、脚本与工作流、安装哪些依赖），新开项目时照做。
- `./templates/` — 可直接复制到新插件仓库的配置模板（`vite.config.ts`）。
- `./scripts/` — 可复用工具脚本（`verify-package.mjs`、`release-notes.mjs`、`render-icon.mjs`、`render-preview.mjs`）。
- `./workflows/` — 可复用发布工作流（`cd.yml`）。
- `./siyuan` — `siyuan-note/siyuan`（`dev` 分支），思源本体源码。查「思源实际怎么实现」来这儿：
    - `docs/` — 官方项目文档，中英双语，`README.zh-CN.md` 是索引；插件相关重点看
      `API.zh-CN.md`、`API-CONTRACTS.zh-CN.md`、`PLUGIN-PUBLISH.zh-CN.md`
    - `app/src/plugin/` — 插件宿主实现：`API.ts`、`EventBus.ts`、`loader.ts`、`lifecycle.ts`、
      `Setting.ts`、`customBlockRender.ts`、`uninstall.ts`。插件 API 的真实行为以这里为准
    - `app/src/assets/scss/` — 思源自己的样式写法与 `--b3-*` 变量的实际用法
    - `kernel/bazaar/` — 集市索引与 manifest 校验（`package.go` 的 `ParsePackageJSON`、`plugin.go`、`stage.go`）
    - `kernel/plugin/` — 内核侧插件管理（`manager.go`、`api_storage.go`、`rpc.go`）
- `./plugin-sample` — `siyuan-note/plugin-sample`（`main` 分支），官方示例插件，用于核对 manifest 与入口契约：
    - `README.zh-CN.md` — `plugin.json` 字段语义与 `frontends` / `backends` / `kernels` 取值枚举
    - `src/` — `index.ts` 插件入口、`kernel.ts` 内核插件入口、`index.scss`、`i18n/`
    - 注意：自有项目按 `RULES.md` 统一使用 **pnpm + Vite + Node ≥ 24**，不沿用示例的 Webpack 配置
- `./petal` — `siyuan-note/petal`（`main` 分支），即 npm 包 `siyuan` 的类型定义：`siyuan.d.ts`、
  `kernel.d.ts`、`types/{api,block,layout,mobile,util}`。查 API 签名看这里；构建里必须 external 的
  `siyuan` 指的就是它

## 新插件仓库初始化

新开插件仓库时，必须读完 [NEW_INIT.md](./NEW_INIT.md) 并照着做：直接从本参考仓库的本地路径复制
`templates/vite.config.ts`、`workflows/cd.yml` 和 `scripts/*.mjs` 到新插件仓库，不再在插件仓库内
创建符号链接。复制清单、依赖与执行顺序见 `NEW_INIT.md`，本文件不重复。

## 更新参考资料

新机器上 clone 本仓库后运行一次更新脚本（Windows 执行 `pwsh -File RunMe.ps1`，Linux/macOS/容器执行
`bash RunMe.sh`）：缺失的上游参考仓库按 `git clone -b <分支> --tags` 拉取，已有的带 tag `git pull`
更新，可重复运行。`siyuan` 跟踪 `dev`，`plugin-sample`、`petal` 跟踪 `main`。默认走 SSH，失败自动回退
HTTPS，也支持显式指定 HTTPS（`RunMe.ps1 -Protocol https` / `RunMe.sh --protocol https`）。

成功时每个仓库只输出一行 `<仓库> Complete`，失败时输出 `<仓库> Failed` 并附上 git 原始输出，
整体以非零码退出。

## 约束

- 本仓库只跟踪规范文档与可复用资产（`AGENTS.md`、`RULES.md`、`HOST_NOTES.md`、`NEW_INIT.md`、
  `README.md`、`RunMe.ps1`、`RunMe.sh`、`templates/`、`workflows/`、`scripts/`）；三个上游参考仓库全部
  gitignore，不纳入版本管理、不上传。
- 不得在其他项目的 README、AGENTS.md、代码注释或提交信息中引用或提及本参考仓库及其内容。
