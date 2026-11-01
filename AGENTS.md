# SiYuan 插件开发参考目录

本目录（别名 `dev-refs/`）存放 SiYuan 插件开发的本地参考资料。

## 开发新插件前，必须先读 RULES.md

**任何 SiYuan 插件的新建、开发、修改、构建、发布，第一步都是完整读一遍 [RULES.md](./RULES.md)。**

- `RULES.md` 是所有插件项目都必须遵守的通用规则：分支模型、测试边界、仓库结构与构建产物、
  代码风格、文档、manifest 契约、CI/CD、发布流程。它的优先级高于任何既有习惯做法。
- 新建或修改移动端窗口、抽屉、菜单和设置面板时，还必须完整读一遍
  [MOBILE_FLICKER.md](./MOBILE_FLICKER.md)，按清单实现图层预热、禁止自动聚焦和入场约束。
- 本文件只管这个参考目录里有什么、怎么更新；「某个插件项目具体怎么实现」看各插件仓库自己的
  `CLAUDE.md`。
- 未读 `RULES.md` 就动手写代码，视为流程违规。

## 目录内容

三个仓库都是完整 clone（非 shallow），`git log` / `git blame` 可用。

- `./RULES.md` — 插件开发通用规则（**必读**）：动手前先读完。
- `./MOBILE_FLICKER.md` — 移动端窗口、抽屉、菜单和设置面板的闪烁与自动弹键盘规则，涉及这些 UI 时必读。
- `./NEW_INIT.md` — 新开插件仓库的初始化清单（复制哪些工作流与脚本、补哪些依赖），新开项目时照做。
- `./siyuan` — `siyuan-note/siyuan`（`dev` 分支），思源本体源码。查「思源实际怎么实现」来这儿：
    - `docs/` — 官方项目文档，中英双语，`README.zh-CN.md` 是索引；插件相关重点看
      `API.zh-CN.md`、`API-CONTRACTS.zh-CN.md`、`PLUGIN-PUBLISH.zh-CN.md`
    - `app/src/plugin/` — 插件宿主实现：`API.ts`、`EventBus.ts`、`loader.ts`、`lifecycle.ts`、
      `Setting.ts`、`customBlockRender.ts`、`uninstall.ts`。插件 API 的真实行为以这里为准
    - `app/src/assets/scss/` — 思源自己的样式写法与 `--b3-*` 变量的实际用法
    - `kernel/bazaar/` — 集市索引与 manifest 校验（`package.go` 的 `ParsePackageJSON`、`plugin.go`、`stage.go`）
    - `kernel/plugin/` — 内核侧插件管理（`manager.go`、`api_storage.go`、`rpc.go`）
- `./plugin-sample` — `siyuan-note/plugin-sample`（`main` 分支），官方示例插件，可当最小可运行骨架：
    - `README.zh-CN.md` — `plugin.json` 字段语义与 `frontends` / `backends` / `kernels` 取值枚举
    - `src/` — `index.ts` 插件入口、`kernel.ts` 内核插件入口、`index.scss`、`i18n/`
    - `webpack.config.js`、`webpack.kernel.config.js`、`eslint.config.mjs`、`dprint.json` — 官方构建与 lint 配置
    - 注意：示例自己用 **pnpm**（`pnpm-lock.yaml`、Node ≥ 24），自有项目按 `RULES.md` 用 **npm**
- `./petal` — `siyuan-note/petal`（`main` 分支），即 npm 包 `siyuan` 的类型定义：`siyuan.d.ts`、
  `kernel.d.ts`、`types/{api,block,layout,mobile,util}`。查 API 签名看这里；构建里必须 external 的
  `siyuan` 指的就是它

## 新插件仓库初始化

新开插件仓库时，必须读完 [NEW_INIT.md](./NEW_INIT.md) 并照着做：本目录的 `workflows/*.yml` 复制到
插件仓库的 `.github/workflows/`，`scripts/*.mjs` 复制到插件仓库的 `scripts/`。
复制清单、依赖与执行顺序都在那个文件里，本文件不重复。

## 更新参考资料

新机器上 clone 本仓库后跑一次 `RunMe.ps1`：缺失的参考仓库按 `git clone -b <分支> --tags` 拉下来，
已有的带 tag `git pull` 更新，所以重复运行安全。`siyuan` 跟踪 `dev`，`plugin-sample`、`petal` 跟踪
`main`。默认走 SSH，失败自动回退 HTTPS，也可 `-Protocol https` 强制走 HTTPS。

成功时每个仓库只输出一行 `<仓库> Complete`，失败时输出 `<仓库> Failed` 并附上 git 原始输出，
整体以非零码退出。

## 约束

- 本仓库只跟踪规则与可复用资产（`AGENTS.md`、`CLAUDE.md`、`RULES.md`、`MOBILE_FLICKER.md`、`NEW_INIT.md`、
  `README.md`、`RunMe.ps1`、`workflows/`、`scripts/`）；三个参考仓库全部 gitignore，不纳入版本管理、不上传。
- 不得在其他项目的 README、AGENTS.md、CLAUDE.md 等任何文档中引用或提及本目录及其内容。
