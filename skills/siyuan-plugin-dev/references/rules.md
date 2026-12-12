# 思源笔记插件开发通用规则

本文件约束所有插件项目的硬性工程规范。各仓库的 `AGENTS.md` 只记录该项目的实现、命令和限制；冲突时先指出并确认，不要静默覆盖本文件。思源宿主 API、DOM、样式、多端适配与单元测试避坑细节见 [host-notes.md](./host-notes.md)。

## 一、Git 与分支

- 新仓库建立 `dev` 和 `main`。日常开发在 `dev`，`main` 只接收可发布代码；CD 仅由 `main` 触发。
- 一个独立小改动对应一个 commit。提交信息优先遵循仓库现有格式和用户要求，否则使用英文祈使句的 Conventional Commits，描述首字母小写。
- 属于 issue 的每个 commit 都引用 issue；解决时用 `Closes #123` 或 `Fixes #123`。完成后发布一条不含个人信息的简短项目评论，再关闭 issue。
- GitHub 操作使用 `gh`。改动前检查 HEAD 和工作树差异，保留用户已有改动。
- 未经用户明确要求，不修改版本号、创建远程仓库、push、发布 Release 或上架集市。

## 二、测试与数据边界

- 默认只做静态验证：`pnpm run typecheck`、`pnpm run build`、`pnpm run verify:package`，以及项目已有的 `lint` / `format:check` / `check`。没有运行真实环境时，不得声称功能已通过运行验证。
- 默认不写测试。纯函数、解析、加密、存储或协议逻辑较复杂时，使用 Vitest（`pnpm test`）添加单元测试；测试不得依赖思源实例（`siyuan` npm 包仅含类型声明，通过 Vite `resolve.alias` 指向本地 mock）。若检查脚本包含测试，须告知维护者。
- **禁止读写维护者的本机思源、工作空间、数据及浏览器会话**，包括桌面端、HTTP API、MCP、浏览器调试和 CLI。不得以“只读”“调试”或“用户已登录”为由绕过。
  - **例外**：`scripts/render-preview.mjs` 仅以只读方式读取本机思源安装目录的静态外观资源（`resources/appearance/` 与 `resources/stage/`），不接触维护者的工作空间、数据目录或运行中实例。
- **仅在用户明确要求 API 测试或浏览器端到端验证时**，才可用 `siyuan` CLI 启动一次性测试实例。不得启动桌面客户端，也不得连接已有实例。
- 启动测试实例前按顺序确认：先确定本机有没有思源内核 CLI（`siyuan`），有则直接使用；没有再拉取一份临时内核（解压到临时目录，不写入系统路径、不要求维护者全局安装），然后才启动实例。
- 测试实例必须满足：
  1. 新建独立的临时工作空间和临时用户配置目录，启动时显式传入 `--workspace`、`--home-dir` 和固定的空闲 `--port`；不得使用默认路径、默认端口或端口 `0`。
  2. 按需显式设置测试用 `--accessAuthCode`。只访问 `http://127.0.0.1:<指定端口>`，浏览器使用独立临时 profile，不加载维护者的 cookies、账号或数据。
  3. 只把本次生成的插件安装到临时工作空间，不同步、不接入外部账号。验证范围限于用户要求的 API 或浏览器行为。
  4. 启动前确认命令、端口和目录均指向本次实例；结束后只终止自己启动的进程，并在确认绝对路径后清理自己创建的临时目录。
- 示例（先创建两个全新的临时目录，并替换端口和授权码）：

  ```powershell
  siyuan serve --workspace "<临时工作空间>" --home-dir "<临时用户配置目录>" --port 16806 --accessAuthCode "<随机测试授权码>"
  ```

## 三、参考资料与内置资产

- 可复用模板、脚本与工作流直接从本 skill 目录的 `assets/` 复制到插件仓库，**不在插件仓库内创建符号链接**。
- 思源官方行为以 `siyuan-note/siyuan`、`siyuan-note/plugin-sample` 和 `siyuan-note/petal` 为准：先用本 skill 内置 `scripts/sync-refs.mjs --locate` 按优先级（`SIYUAN_PLUGIN_DEV_REFS` → `../siyuan-plugin-dev-refs` → `~/.cache/siyuan-plugin-dev-refs`）探测本机已有参考仓库；未命中时优先查阅插件的 `node_modules/siyuan` 与 `gh api` / `gh search code` 只读查询 GitHub 上游，确需全文检索时直接运行 `scripts/sync-refs.mjs` 同步到本地缓存（无需征得用户同意；目标按 `--dir` → `SIYUAN_PLUGIN_DEV_REFS` → `~/.cache/siyuan-plugin-dev-refs` 的优先级决定），不得猜测。
- 对外文档、代码注释、issue 评论和提交信息不得提及本 skill 或参考仓库；已忽略的 `*.local.md` 和计划文档可以引用。

## 四、仓库结构与构建

- 统一使用 **pnpm**、**Vite** 和 **Node 24**：
  - 提交 `pnpm-lock.yaml`，CI/CD 使用 `pnpm install --frozen-lockfile`。
  - `package.json` 声明 `"engines": { "node": ">=24" }` 与 `"packageManager": "pnpm@<最新具体版本>"`。
  - 所有依赖及 GitHub Actions 尽可能使用最新版本。
- 基于本 skill 内置的 `assets/templates/vite.config.ts` 采用 **Vite 插件一体化打包**：
  - `index.js` 必须输出 CommonJS；思源会包装并 `eval`，ESM 输出会报错。`siyuan` 必须 external（Vite 8 通过 `rolldownOptions.external: ["siyuan"]`），由宿主注入，不得打包或 vendor。
  - 编译目标默认 `es2022`（仅需兼容老旧移动端 WebView 时再降为 `es2015`）；`index.js` 头部按需可选写入简短 SPDX 许可 banner。
  - `dev`（`vite build --watch --mode development`）只写仓库根目录的 `index.js`、`index.css` 和 `i18n/`；验证时不要启动 watch。
  - `build`（`vite build --mode production`）清空并写入 `dist/`，按 `plugin.json` 动态收集 `icon`、`preview`、各语言 `readme`、`LICENSE`、`plugin.json` 与 `src/i18n/`，用 `fflate` 打成扁平 `package.zip`（包内无 `dist/` 顶层目录），并在落盘后校验压缩产物保留 `console.` 调用（`assertConsoleKept`），防止压缩器静默移除日志。
- `verify:package` 运行 `scripts/verify-package.mjs`（零依赖解析 zip 中央目录）校验必需文件、扁平布局与图片体积上限，本地交付与 CI/CD 共用。
- `dist/`、`package.zip`、根目录 `index.js`、`index.css`、`kernel.js` 和 `i18n/` 都是构建产物，不手改、不提交。
- `assets/` 保存图标、预览图等源文件；打包后 `icon`、`preview` 位于包根，`src/i18n/` 输出到 `i18n/`。`dist/` 和 zip 内采用扁平布局，源码目录不必扁平。
- `package.zip` 至少包含 `plugin.json`、`index.js`、`index.css`、`icon.png`（或 manifest 声明的图标文件）、`i18n/en.json`、`i18n/zh-CN.json`；可包含 `preview.png`、`README*.md`、`LICENSE` 及实际启用的 `kernel.js`。
- README 在仓库和包内均保留 `README.md`、`README.zh-CN.md`（及其他语种）原名，`plugin.json` 的 `readme` 使用相同文件名。
- `icon` 不超过 64 KiB（建议 160×160），`preview` 不超过 512 KiB（建议 1024×768）；仅支持 PNG/JPEG/WebP/AVIF，不支持 SVG，文件必须位于包根。
- 图源与产物：
  - `scripts/render-icon.mjs`：`assets/icon.svg` → `assets/icon.png`，sharp 按 4 倍密度栅格化后缩放。
  - `scripts/render-preview.mjs`：`assets/preview.html` → `assets/preview.png`，支持双模式并推荐注入模式——`preview.html` 含 `<!--PREVIEW_STYLES-->` 时自动读取本机思源外观 CSS/图标并编译 `src/index.scss` 注入真机样式，否则直接截取静态页面；先写临时目录，失败不覆盖已有文件。
  - 两个脚本都校验尺寸和体积，越界非零退出。修改图源后必须重新渲染、重新构建并执行 `pnpm run verify:package`。

## 五、代码与源码约定

- 保持按需选用 linter/formatter：新项目不强制预装 ESLint 或 dprint；已有项目按其既有配置执行，只格式化自己修改的文件。
- TypeScript 使用 4 空格、双引号、分号和中文注释。`tsconfig.json` 启用 `strict`、`noUnusedLocals`、`noUnusedParameters`、`verbatimModuleSyntax`，`target: "ES2022"`；未引用符号会导致构建失败，确需保留时显式 export。
- 默认采用**原生 TypeScript + 原生 DOM + SCSS** 实现功能与界面，不无故引入 React、Vue、Svelte、Tailwind 或第三方 UI 组件库（仅在用户明确指定时例外）。
- 只使用官方插件 API、事件总线、内核 API 和思源原生 UI 体系：弹窗、设置页、右键菜单与反馈提示优先使用宿主 `Dialog`、`Setting`、`Menu`、`showMessage`、`confirm`；UI 的颜色、字体、圆角和间距使用 `--b3-*` 变量，图标优先复用思源内置 SVG 图标，不硬编码已有主题值或另造割裂的第三方风格。
- 可复用 `b3-button`、`b3-text-field`、`b3-switch`、`b3-select`、`b3-slider`、`b3-list-item`、`layout-tab-bar`、`item`、`config-items`、`b3-label` 等思源原生纯样式类。`.config__tab-container`、`.config__panel`、`.config__side`、`.config__tab-wrap` 等会被内核识别的结构类必须改用自有类名。
- 禁止 `fs`、`require("electron")` 和其他 Node API，以免破坏同步或损坏云数据。跨域或第三方 HTTP 请求经内核 `/api/network/forwardProxy` 发出。
- 持久化只使用 `plugin.loadData` / `saveData` / `removeData`（`data/storage/petal/<plugin>/`）；文件读写使用 `/api/file/*`。`saveData` 可能在落盘前 resolve 且不检查 `response.code`，写入后必须读回校验。
- 卸载插件（`uninstall()`）不删除 `data/storage/petal/<plugin>/` 下的用户配置，保留重装后恢复数据的能力。
- 敏感凭据（API Key、Secret、Token 等）不得明文落盘，须加密存储；加密能力不可用时保存直接失败，旧密文无法解密时保留密文并提示用户重填，绝不静默回退明文。
- 新设置通过归一化/合并函数校验，缺失或非法值回退默认值；合并时清除废弃字段，不再写入请求体。
- 日志集中封装为带插件前缀的模块（详细日志默认关闭，高频路径仅状态变化时输出），业务代码不裸调 `console.*`。
- 禁用、启用或重载插件不会刷新页面。每次注入 `<style>` 都重写内容；`MutationObserver` 写入前 `disconnect()`；自注册的监听器、命令和停靠栏配对清理，卸载逻辑必须幂等。
- 新功能默认关闭；用户未指定时选择“关闭”或“跟随思源设置”。

## 六、文档

- `README.md` 与 `README.zh-CN.md`（及 `plugin.json.readme` 声明的其余语种）内容对等、互相链接并附 MIT 许可证链接。设置、限制、快捷键及用户可见行为变化时，在同一改动中同步更新。
- 预览图使用远程地址：`https://gcore.jsdelivr.net/gh/wmy2981/<repo>@<分支>/assets/preview.png`；开发阶段分支为 `dev`，合入 `main` 发布前切换为 `@main`。
- `assets/preview.html` 还原插件实际界面和思源 UI（推荐直接放与组件一致的 DOM 配合注入模式渲染）；`assets/icon.svg` 按插件功能与主题色绘制，保持现代、简约，背景采用满版直角，禁止自带圆角和透明外边距（由思源集市统一裁切）。

## 七、manifest 契约

- `name`、GitHub 仓库名和安装目录名一致；`url` 精确为 `https://github.com/wmy2981/<repo>`。
- `plugin.json` 与 `package.json` 的 `version` 一致，发布时高于最新 `v*` tag。
- `backends` / `frontends` 含 `"all"` 时不得再有其他值。
- 没有 `libs` 字段，第三方依赖打入 `index.js`。不发布 `kernel.js` 时不声明 `kernels`。
- `disabledInPublish` 默认 `true`。支持独立设置窗口时按需声明 `settingsWindow: true`。
- `funding` 使用 `{"custom": ["https://afdian.com/a/wmy2981"]}`；不设置时删除整个字段，不能留空对象。
- `displayName`、`description`、`readme` 均提供 `default`（英文）和 `zh-CN`；语言键使用 BCP 47。`keywords` 补充 name、author、displayName、description 未覆盖的中英文搜索词。
- `minAppVersion` 根据实际 API 和内核源码确定。注意 `3.8.6` 高于 `3.8.6-alpha.5`，可能阻止预发布版安装。

## 八、CI / CD / 发布

- 本 skill 只提供可复用的 `assets/workflows/cd.yml`；若项目自行配置 CI，应在 push `main`/`dev`、PR 和手动触发时运行 `pnpm install --frozen-lockfile`、`typecheck`、项目已有 `format:check` / `lint` / `check` / `test`、`build` 和 `verify:package`，并配置同分支 `concurrency` 取消与 `timeout-minutes`。
- CD 在 push `main` 与手动触发（仅 `refs/heads/main`）时校验版本一致性，依次运行 `typecheck`、`build`、可选 `test`（`pnpm run --if-present test`）与 `verify:package`，再与最高 `v*` tag 比较：版本升高才生成发行说明并用 `gh release create` 原子打标发版；相同则跳过 Release；更低则失败。构建成功时始终上传 `package.zip` artifact。
- workflow 的 `node-version` 固定为 `24`，使用最新主版本 GitHub Actions，通过 `pnpm/action-setup` 自动读取 `package.json` 中的 `packageManager`（不写死版本号）并启用 `cache: pnpm`。
- 首次上架须获用户明确授权：fork `siyuan-note/bazaar`，在根目录 `plugins.txt` 只追加一行 `owner/repo`，每个 PR 只加一个包。后续更新无需 PR，集市索引通常 1–3 小时更新。
- 已上架但未出现时，检查 `stage-fail` issue 或 bazaar Stage workflow 日志，先核对 manifest 版本是否升高。

## 九、查询入口

未列出的字段枚举和行为不要猜测：

- 宿主 API / DOM / 样式 / 多端 / 单元测试避坑：[host-notes.md](./host-notes.md)
- 新插件仓库初始化清单：[new-init.md](./new-init.md)
- manifest 字段：上游 `plugin-sample/README.zh-CN.md`（`siyuan-note/plugin-sample`）
- API 类型：项目 `node_modules/siyuan` 或上游 `petal/`（`siyuan-note/petal`）
- 插件生命周期、块渲染、发布实现：上游 `siyuan/app/src/plugin/`、`siyuan/kernel/` 和 `siyuan/docs/`（`siyuan-note/siyuan`）
- 单项目命令、模块和限制：目标插件仓库的 `AGENTS.md`
