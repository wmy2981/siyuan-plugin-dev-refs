# 思源笔记插件开发通用规则

本文件约束所有插件项目的硬性工程规范。各仓库的 `AGENTS.md` 只记录该项目的实现、命令和限制；冲突时先指出并确认，不要静默覆盖本文件。思源宿主 API、DOM、样式、多端适配与单元测试避坑细节见 [host-notes.md](./host-notes.md)。

## 一、Git 与分支

- 新仓库建立 `dev` 和 `main`。日常开发在 `dev`，`main` 只接收可发布代码；CD 仅由 `main` 触发。
- 一个独立小改动对应一个 commit。提交信息优先遵循仓库现有格式和用户要求，否则使用英文祈使句的 Conventional Commits，描述首字母小写。
- 处理 issue 时，完成改动后只在提交标题末尾加上 `(#<issue编号>)`（如 `fix: ... (#123)`），不要使用 `Closes #123` / `Fixes #123`；不要直接评论、关闭或操作 issue，也不要自行 `push`，须等用户验证后再由用户要求执行。
- GitHub 操作使用 `gh`。改动前检查 HEAD 和工作树差异，保留用户已有改动。
- 未经用户明确要求，不修改版本号、创建远程仓库、push、发布 Release 或上架集市。

## 二、测试与数据边界

- 默认只做静态验证：`pnpm run typecheck`、`pnpm run build`、`pnpm run verify:package`，以及项目已有的 `lint` / `format:check` / `check`。没有运行真实环境时，不得声称功能已通过运行验证。
- 默认不写测试。纯函数、解析、加密、存储或协议逻辑较复杂时，使用 Vitest（`pnpm test`）添加单元测试；测试不得依赖思源实例（`siyuan` npm 包仅含类型声明，通过 Vite `resolve.alias` 指向本地 mock）。若检查脚本包含测试，须告知维护者。
- **禁止读写维护者的本机思源、工作空间、数据及浏览器会话**，包括桌面端、HTTP API、MCP、浏览器调试和 CLI。不得以“只读”“调试”或“用户已登录”为由绕过。
  - **例外**：`scripts/render-preview.mjs` 仅以只读方式读取本机思源安装目录的静态外观资源（`resources/appearance/` 与 `resources/stage/`），不接触维护者的工作空间、数据目录或运行中实例。
- **仅在用户明确要求 API 测试或浏览器端到端验证时**，才可启动一次性测试实例。不得启动桌面客户端，也不得连接已有实例。
- 启动测试实例前按顺序确认：先定位内核可执行文件，再决定是否拉取临时内核，然后才启动实例。
  - 内核可执行文件真名是 `SiYuan-Kernel`（Windows 为 `SiYuan-Kernel.exe`），位于 `<安装目录>/resources/kernel/`。Windows 安装器会额外创建 `siyuan.exe` 硬链接并把该目录加入 PATH；macOS / Linux 默认没有 `siyuan` 命令，需自行软链或使用官方 npm 包装器 `@siyuan-note/cli`（可用 `SIYUAN_CLI_BIN` 显式指定内核路径）。`siyuan` 这个命令不一定存在，不要假定。
  - 本机确实没有内核时，才拉取一份临时内核（解压到临时目录，不写入系统路径、不要求维护者全局安装）。
- 测试实例必须满足：
  1. **工作空间目录必须预先创建**。目录不存在时内核只打一条 warn 就静默回落到默认工作空间，可能直接挂载维护者的真实数据，这是最危险的失败模式。
  2. 新建独立的临时工作空间和临时用户配置目录，启动时显式传入 `--workspace`、`--home-dir` 和固定的空闲 `--port`；不得使用默认路径或默认端口。`--port` 的默认值是 `0`（随机端口），必须显式指定。
  3. 必须加 `--fixed-port=false`：默认值 `true` 会让内核在主端口之外额外监听 `127.0.0.1:6806` 反代，可能抢占浏览器扩展或其他工具的默认端口。
  4. `--home-dir` 需要客户端 ≥ 3.8.7；更旧的版本改用给进程设置临时 `HOME`（Windows 为 `USERPROFILE`）来隔离配置目录。
  5. 按需显式设置测试用 `--accessAuthCode`。只访问 `http://127.0.0.1:<指定端口>`，浏览器使用独立临时 profile，不加载维护者的 cookies、账号或数据。
  6. 不要加 `--safe-mode`（会禁用插件，插件测试必须关闭它）；只读参数拼写是全小写的 `--readonly`。
  7. 只把本次生成的插件安装到临时工作空间，不同步、不接入外部账号。验证范围限于用户要求的 API 或浏览器行为。
  8. 启动后先核对实例确实是本次的：用 `/api/system/version` 确认版本，用 `/api/system/getWorkspaceInfo` 确认工作空间路径指向临时目录，再开始验证。
  9. 结束后只终止自己启动的进程（`--home-dir` 下的 `.config/siyuan/port.json` 记录了 pid → port），并在确认绝对路径后清理自己创建的临时目录。
- 容器内（存在 `/.dockerenv` 或 `RUN_IN_CONTAINER`）内核会忽略 `--port`，固定监听 6806 且绑定 `0.0.0.0`；此时不要用固定端口方案，也不要在容器里做需要隔离端口的验证。
- 示例（先创建两个全新的临时目录，并替换端口和授权码；`siyuan` 命令不存在时换成 `SiYuan-Kernel` 的完整路径）：

  ```powershell
  siyuan serve --workspace "<临时工作空间>" --home-dir "<临时用户配置目录>" --port 16806 --fixed-port=false --accessAuthCode "<随机测试授权码>"
  ```

## 三、参考资料与内置资产

- 可复用模板、脚本与工作流直接从本 skill 目录的 `assets/` 复制到插件仓库，**不在插件仓库内创建符号链接**。
- 思源官方行为以 `siyuan-note/siyuan`、`siyuan-note/plugin-sample` 和 `siyuan-note/petal` 为准：先用本 skill 内置 `scripts/sync-refs.mjs --locate` 只读探测本机已有参考仓库，探测顺序是 `SIYUAN_PLUGIN_DEV_REFS` → `./siyuan-plugin-dev-refs` → `../siyuan-plugin-dev-refs` → `..`（父目录里的并列克隆）→ `.` → `~/.cache/siyuan-plugin-dev-refs`，取第一个含参考仓库的目录。返回的 JSON 里 `found` 只表示“至少有一个仓库”，各仓库是否齐全要看 `repos.<name>.ready` 或 `allReady`。
- 未命中时优先查阅插件的 `node_modules/siyuan`（仅类型声明）与 `gh api` / `gh search code` 只读查询 GitHub 上游；确需全文检索时直接运行 `scripts/sync-refs.mjs` 同步到本地缓存（无需征得用户同意；目标按 `--dir` → `SIYUAN_PLUGIN_DEV_REFS` → `~/.cache/siyuan-plugin-dev-refs` 的优先级决定）。`--shallow` 只影响首次 clone，已存在的仓库更新时一律补全历史再快进。不得猜测。
- 对外文档、代码注释、issue 评论和提交信息不得提及本 skill 或参考仓库；已忽略的 `*.local.md` 和计划文档可以引用。

## 四、仓库结构与构建

- 统一使用 **pnpm**、**Vite** 和 **Node 24**：
  - 提交 `pnpm-lock.yaml`，CI/CD 使用 `pnpm install --frozen-lockfile`。
  - `package.json` 声明 `"engines": { "node": ">=24" }` 与 `"packageManager": "pnpm@<最新具体版本>"`。
  - 所有依赖及 GitHub Actions 尽可能使用最新版本。
  - pnpm 12 起，被忽略的依赖构建脚本会让 `pnpm add` / `pnpm install` 直接失败（`ERR_PNPM_IGNORED_BUILDS`），必须在 `pnpm-workspace.yaml` 的 `allowBuilds` 中显式放行（`package.json` 的 `pnpm.onlyBuiltDependencies` 与 `pnpm-workspace.yaml` 的 `onlyBuiltDependencies` 已不再被读取），不要全局放开。
- 基于本 skill 内置的 `assets/templates/vite.config.ts` 采用 **Vite 插件一体化打包**：
  - 模板用 `import.meta.dirname` 定位仓库根，要求 `package.json` 声明 `"type": "module"`。
  - `index.js` 必须输出 CommonJS；思源会把它包进 `function anonymous(require, module, exports){…}` 再 `eval`，ESM 输出会报错。`siyuan` 必须 external（Vite 8 通过 `rolldownOptions.external: ["siyuan"]`），由宿主 `require("siyuan")` 注入 `getAPI()`，不得打包或 vendor。
  - 编译目标默认 `es2022`（仅需兼容老旧移动端 WebView 时再降为 `es2015`）；`index.js` 头部按需可选写入简短 SPDX 许可 banner。
  - `dev`（`vite build --watch --mode development`）只写仓库根目录的 `index.js`、`index.css` 和 `i18n/`；验证时不要启动 watch。
  - `build`（`vite build --mode production`）清空并写入 `dist/`，按 `plugin.json` 动态收集 `icon`、`preview`、各语言 `readme`、`LICENSE`、`plugin.json` 与 `src/i18n/`，用 `fflate` 打成扁平 `package.zip`（包内无 `dist/` 顶层目录），并在落盘后校验压缩产物保留 `console.` 调用（`assertConsoleKept`），防止压缩器静默移除日志。
  - `plugin.json` 声明的 `icon` / `preview` 与各 `readme`、`LICENSE` 必须在构建前就存在于仓库（`assets/` 或根目录），否则构建在写包阶段直接报错。因此首次构建前要先跑完 `render:icon` 与 `render:preview`。
  - `assertConsoleKept` 要求产物里至少有一处 `console.` 调用：带插件前缀的集中日志模块通常已满足；完全没有日志的插件会构建失败，需要显式保留一条日志或调整模板。
- `verify:package` 运行 `scripts/verify-package.mjs`（零依赖解析 zip 中央目录）校验 manifest 必填字段、必需文件、扁平布局、图片格式与体积上限，本地交付与 CI/CD 共用。它是本地交付闸门，不替代集市校验。
- `dist/`、`package.zip`、根目录 `index.js`、`index.css`、`kernel.js` 和 `i18n/` 都是构建产物，不手改、不提交。
- `assets/` 保存图标、预览图等源文件；打包后 `icon`、`preview` 位于包根，`src/i18n/` 输出到 `i18n/`。`dist/` 和 zip 内采用扁平布局，源码目录不必扁平。
- `package.zip` 的内容分两层要求：
  - **上游集市硬性要求**：包根有 `README.md`（大小写敏感）、`plugin.json`、`index.js`；`plugin.json` 的 `readme` 字段必需且含 `default`，其声明的文件必须都在包内。`index.css`、`LICENSE`、`i18n/`、`icon`、`preview` 上游都不强制。
  - **本 skill 的本地交付策略**（`verify:package` 强制）：另需 `index.css`、`LICENSE`、`i18n/en.json`、`i18n/zh-CN.json`、manifest 声明的 `icon` / `preview` 与声明的 `kernels` 对应的 `kernel.js`；并拒绝清单外文件与非 `i18n/` 目录条目。`plugin.json` 必须声明 `readme`（含 `default`），不要留空等默认值。
- README 在仓库和包内均保留 `README.md`、`README.zh-CN.md`（及其他语种）原名，`plugin.json` 的 `readme` 使用相同文件名；`readme` 的值是相对包根的路径，用 `/` 分隔，不得以 `/` 开头、不得含 `..` 或反斜杠。
- `icon` 不超过 64 KiB、`preview` 不超过 512 KiB 是**硬性**上限（超出即被集市拒绝）；160×160 与 1024×768 只是**建议**尺寸，上游不校验。仅支持 PNG/JPEG/WebP/AVIF，不支持 SVG，文件必须位于包根。
  - 扩展名必须与文件实际内容一致（集市按 magic bytes 判定），字段值不能是空字符串。
  - 字段缺失但包根存在 `icon.png` / `preview.png` 时，这两个文件仍会被当作传统默认图片校验；不需要图片时必须同时删除字段与包根文件。
- zip 卫生：条目路径用 `/` 分隔；不得含符号链接、大小写冲突路径、以 `.` 开头的文件或目录（`.DS_Store`、`.git`、`.vscode` 等会被数据同步忽略而报错）、`*.tmp` 文件；用 macOS 压缩时不要带入 `__MACOSX`。清单必须在 zip 根，否则根下必须恰好只有一个包装目录。
- 图源与产物：
  - `scripts/render-icon.mjs`：`assets/icon.svg` → `assets/icon.png`，sharp 按 4 倍密度栅格化后缩放。
  - `scripts/render-preview.mjs`：`assets/preview.html` → `assets/preview.png`，支持双模式并推荐注入模式——`preview.html` 含 `<!--PREVIEW_STYLES-->` 时自动读取本机思源外观 CSS/图标并编译 `src/index.scss` 注入真机样式，否则直接截取静态页面；先写临时目录，失败不覆盖已有文件。
  - 两个脚本都校验尺寸和体积，越界非零退出。修改图源后必须重新渲染、重新构建并执行 `pnpm run verify:package`。

## 五、代码与源码约定

- 保持按需选用 linter/formatter：新项目不强制预装 ESLint 或 dprint；已有项目按其既有配置执行，只格式化自己修改的文件。
- TypeScript 使用 4 空格、双引号、分号和中文注释。`tsconfig.json` 启用 `strict`、`noUnusedLocals`、`noUnusedParameters`、`verbatimModuleSyntax`，`target: "ES2022"`；未引用符号会导致构建失败，确需保留时显式 export。
- 入口里 `import "./index.scss"` 属于副作用导入，TypeScript 6/7 会要求类型声明（否则 `tsc --noEmit` 报 `TS2882`）。仓库要有 `src/declarations.d.ts` 声明 `declare module "*.scss";`。
- 默认采用**原生 TypeScript + 原生 DOM + SCSS** 实现功能与界面，不无故引入 React、Vue、Svelte、Tailwind 或第三方 UI 组件库（仅在用户明确指定时例外）。
- 只使用官方插件 API、事件总线、内核 API 和思源原生 UI 体系：弹窗、设置页、右键菜单与反馈提示优先使用宿主 `Dialog`、`Setting`、`Menu`、`showMessage`、`confirm`；UI 的颜色、字体、圆角和间距使用 `--b3-*` 变量，图标优先复用思源内置 SVG 图标，不硬编码已有主题值或另造割裂的第三方风格。
- 可复用的思源原生**独立纯样式类**：`b3-button`、`b3-text-field`、`b3-switch`、`b3-select`、`b3-slider`、`b3-list-item`、`b3-label`。`layout-tab-bar` 会被宿主全局事件响应，`item` 只在 `.layout-tab-bar` 等父级下才有样式，`config-items` 仅移动端有样式，这三个不要当通用类单独使用。`.config__tab-container`、`.config__panel`、`.config__side`、`.config__tab-wrap` 等会被宿主查询的结构类必须改用自有类名。
- 禁止 `fs`、`require("electron")` 和其他 Node API，以免破坏同步或损坏云数据。跨域或第三方 HTTP 请求经内核 `/api/network/forwardProxy` 发出；该接口的错误码是**正数**（1–8、10），`fetchSyncPost` 会照常兑现，调用方必须自行检查 `code`，不能只看 Promise 是否 reject。
- 持久化只使用 `plugin.loadData` / `saveData` / `removeData`（`data/storage/petal/<plugin>/`）；文件读写使用 `/api/file/*`。
  - 思源 3.9.0 起 `saveData` / `removeData` 在 `code !== 0` 时直接 reject；更旧的版本不检查 code，负数 code 时 Promise 悬着。兼容旧版时写入后要自行确认结果。
  - `loadData` 在负数错误码（含 HTTP 401/403/404 转换来的负码）时 Promise 永不兑现，需要自行加超时；文件不存在或请求失败时会兑现为内存缓存值，因此**读回校验不能证明磁盘状态**，要确认落盘请直接用 `fetchSyncPost("/api/file/getFile")` 读文件核对。
  - 只读或发布模式下 `saveData` / `removeData` 返回 403，插件实例销毁后全部返回 410。
  - 存储数据被同步合并或其他前端覆盖时宿主会调用 `onDataChanged(reason)`；不实现它就会整插件重载。
- 包内没有 `i18n/` 目录时 `this.i18n` 为 null，直接访问 `this.i18n.xxx` 会抛错；本 skill 要求至少提供 `en.json` 与 `zh-CN.json`。
- 卸载插件（`uninstall()`）不删除 `data/storage/petal/<plugin>/` 下的用户配置，保留重装后恢复数据的能力。
- 敏感凭据（API Key、Secret、Token 等）不得明文落盘，须加密存储；加密能力不可用时保存直接失败，旧密文无法解密时保留密文并提示用户重填，绝不静默回退明文。
- 新设置通过归一化/合并函数校验，缺失或非法值回退默认值；合并时清除废弃字段，不再写入请求体。
- 日志集中封装为带插件前缀的模块（详细日志默认关闭，高频路径仅状态变化时输出），业务代码不裸调 `console.*`。
- 禁用、启用或重载插件不会刷新页面。每次注入 `<style>` 都重写内容；`MutationObserver` 写入前 `disconnect()`；自注册的监听器、命令和停靠栏配对清理，卸载逻辑必须幂等。
- 新功能默认关闭；用户未指定时选择“关闭”或“跟随思源设置”。

## 六、文档

- `README.md` 与 `README.zh-CN.md`（及 `plugin.json.readme` 声明的其余语种）内容对等、互相链接并附 MIT 许可证链接。设置、限制、快捷键及用户可见行为变化时，在同一改动中同步更新。
- 预览图分两处，不要混淆：
  - `plugin.json` 的 `preview` 只能是**包根文件名**（如 `preview.png`），上游不接受远程地址。
  - 仓库 README 里展示预览图可以用远程地址：`https://gcore.jsdelivr.net/gh/wmy2981/<repo>@<分支>/assets/preview.png`，开发阶段分支为 `dev`，合入 `main` 发布前切换为 `@main`。上游内核对 README 相对图片的在线回退用的是 `https://cdn.jsdelivr.net/gh/<owner>/<repo>@<ref>/<path>`；`gcore.jsdelivr.net` 是 jsDelivr 的镜像域名，属个人偏好，不是上游推荐。
- `assets/preview.html` 还原插件实际界面和思源 UI（推荐直接放与组件一致的 DOM 配合注入模式渲染）；`assets/icon.svg` 按插件功能与主题色绘制，保持现代、简约，背景采用满版直角，禁止自带圆角和透明外边距（由思源集市统一裁切）。

## 七、manifest 契约

- 字段白名单：`plugin.json` 只允许 `name`、`author`、`url`、`version`、`displayName`、`description`、`readme`、`icon`、`preview`、`funding`、`keywords`、`minAppVersion`、`backends`、`frontends`、`kernels`、`bootAppearances`、`disabledInPublish`、`settingsWindow`、`publish`。白名单外的字段一律被集市拒绝，因此没有 `libs` 字段，第三方依赖打入 `index.js`。
- 必填字段：`name`、`author`（非空）、`url`、`version`、`readme`（含 `default`）。缺任何一个都会被集市 PR Check 拒绝。
- `name` 决定安装目录名（内核按 `name` 建 `data/plugins/<name>`，目录名与 `name` 不一致时插件不被识别）。与 GitHub 仓库名一致是上游文档的要求和集市建议，当前集市校验器不强制；本 skill 统一保持三者一致。
  - `name` 只允许可打印 ASCII、≤ 64 字节，不得含 `< > : " / \ | ? *` 与 `&`、`'`，不得以 `.` 或空格开头结尾，不得是 Windows 保留设备名，跨插件/主题/图标/模板/挂件大小写不敏感唯一，已上架后不可改名。
- `url` 精确为 `https://github.com/wmy2981/<repo>`（大小写不敏感，不得带尾斜杠或 `.git`）。
- `plugin.json` 与 `package.json` 的 `version` 一致，发布时高于最新 `v*` tag，也必须高于集市已收录的版本；合法 semver、不带 `v` 前缀。`package.zip` 内容（SHA-256）没变会被判为空更新并开 `stage-fail`。
- `backends` / `frontends` / `kernels` 的取值必须在固定枚举内；含 `"all"` 时不得再有其他值（集市硬性规则，仅 `siyuan-note/*-sample` 豁免）。字段缺失时内核视为 `all`。不发布 `kernel.js` 时不声明 `kernels`。
- `disabledInPublish` 的**缺省值是 `false`**（允许在发布服务中使用）。本 skill 约定新插件显式写 `disabledInPublish: true`，除非插件确实需要发布服务访问；值必须是布尔，不能写字符串。
- 支持独立设置窗口时按需声明 `settingsWindow: true`（需思源 3.8.7+）。
- `funding` 使用 `{"custom": ["https://afdian.com/a/wmy2981"]}`；只允许 `openCollective` / `patreon` / `github` / `custom` / `links` 五个键，`custom` 不得包含 `https://ld246.com/sponsor` 占位链接；不设置时删除整个字段。
- `displayName`、`description`、`readme` 均提供 `default`（英文）和 `zh-CN`；语言键使用 BCP 47。`keywords` 补充 name、author、displayName、description 未覆盖的中英文搜索词，不得有空项。
- `minAppVersion` 根据实际 API 和内核源码确定，必须是合法 semver。注意 `3.8.6` 高于 `3.8.6-alpha.5`，可能阻止预发布版与 dev 内核安装。

## 八、CI / CD / 发布

- 本 skill 只提供可复用的 `assets/workflows/cd.yml`；若项目自行配置 CI，应在 push `main`/`dev`、PR 和手动触发时运行 `pnpm install --frozen-lockfile`、`typecheck`、项目已有 `format:check` / `lint` / `check` / `test`、`build` 和 `verify:package`，并配置同分支 `concurrency` 取消与 `timeout-minutes`。
- CD 在 push `main` 与手动触发（仅 `refs/heads/main`）时校验版本一致性，依次运行 `typecheck`、`build`、可选 `test`（`pnpm run --if-present test`）与 `verify:package`，再与最高 `v*` tag 比较：版本升高才生成发行说明并用 `gh release create` 原子打标发版；相同则跳过 Release；更低则失败。构建成功时始终上传 `package.zip` artifact。
- workflow 的 `node-version` 固定为 `24`，使用最新主版本 GitHub Actions，通过 `pnpm/action-setup` 自动读取 `package.json` 中的 `packageManager`（不写死版本号）并启用 `cache: pnpm`。
- 首次上架须获用户明确授权：fork `siyuan-note/bazaar`，在根目录 `plugins.txt` 只追加一行 `owner/repo`（无逗号、无空行），每个 PR 只加一个包。
- 上架的仓库级硬性要求（PR Check 会逐条检查）：
  - 仓库必须是 Public。
  - 仓库根目录要有非空 `LICENSE` 或 `LICENSE.txt`。
  - Latest Release 必须是非 draft、非 prerelease 的发行版，且含文件名恰为 `package.zip` 的资产；tag 必须指向有效 commit。内置 `cd.yml` 的 `gh release create` 默认满足这些条件。
  - 包根必须有 `README.md`，`readme` 字段必须含 `default` 且声明文件都在包内。
- 后续更新无需 PR：集市索引约每小时更新（外部每小时触发一次全量 Stage，另有每小时的 heal 兜底；heal 只补“列表有、索引无”，不会重查已入库包的新 Release）。
- 已上架但未出现时，检查 `stage-fail` issue 或 bazaar Stage workflow 日志，先核对 manifest 版本是否升高、`package.zip` 是否真的重新打包。

## 九、查询入口

未列出的字段枚举和行为不要猜测：

- 宿主 API / DOM / 样式 / 多端 / 单元测试避坑：[host-notes.md](./host-notes.md)
- 新插件仓库初始化清单：[new-init.md](./new-init.md)
- manifest 字段：上游 `plugin-sample/README.zh-CN.md`（`siyuan-note/plugin-sample`）
- API 类型：项目 `node_modules/siyuan` 或上游 `petal/`（`siyuan-note/petal`）
- 插件生命周期、块渲染、发布实现：上游 `siyuan/app/src/plugin/`、`siyuan/kernel/` 和 `siyuan/docs/`（`siyuan-note/siyuan`）
- 单项目命令、模块和限制：目标插件仓库的 `AGENTS.md`
