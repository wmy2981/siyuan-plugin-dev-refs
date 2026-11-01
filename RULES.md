# 思源笔记插件开发通用规则

本文件约束所有插件项目。各仓库的 `CLAUDE.md` 只记录该项目的实现、命令和限制；冲突时先指出并确认，不要静默覆盖本文件。

## 一、Git 与分支

- 新仓库建立 `dev` 和 `main`。日常开发在 `dev`，`main` 只接收可发布代码；CD 仅由 `main` 触发。
- 一个独立小改动对应一个 commit。提交信息优先遵循仓库现有格式和用户要求，否则使用英文祈使句的 Conventional Commits，描述首字母小写。
- 属于 issue 的每个 commit 都引用 issue；解决时用 `Closes #123` 或 `Fixes #123`。完成后发布一条不含个人信息的简短项目评论，再关闭 issue。
- GitHub 操作使用 `gh`。改动前检查 HEAD 和工作树差异，保留用户已有改动。
- 未经用户明确要求，不修改版本号、创建远程仓库、push、发布 Release 或上架集市。

## 二、测试与数据边界

- 默认只做静态验证：`typecheck`、`build`，以及项目已有的 lint/check。没有运行真实环境时，不得声称功能已通过运行验证。
- 默认不写测试。纯函数、解析、存储或协议逻辑较复杂时，可用 `node --test` 或 Vitest 添加单元测试；测试不得依赖思源实例。若 `npm run check` 包含测试，须告知维护者。
- **禁止读写维护者的本机思源、工作空间、数据及浏览器会话**，包括桌面端、HTTP API、MCP、浏览器调试和 CLI。不得以“只读”“调试”或“用户已登录”为由绕过。
- **仅在用户明确要求 API 测试或浏览器端到端验证时**，才可用 `siyuan` CLI 启动一次性测试实例。不得启动桌面客户端，也不得连接已有实例。
- 测试实例必须满足：
  1. 新建独立的临时工作空间和临时用户配置目录，启动时显式传入 `--workspace`、`--home-dir` 和固定的空闲 `--port`；不得使用默认路径、默认端口或端口 `0`。
  2. 按需显式设置测试用 `--accessAuthCode`。只访问 `http://127.0.0.1:<指定端口>`，浏览器使用独立临时 profile，不加载维护者的 cookies、账号或数据。
  3. 只把本次生成的插件安装到临时工作空间，不同步、不接入外部账号。验证范围限于用户要求的 API 或浏览器行为。
  4. 启动前确认命令、端口和目录均指向本次实例；结束后只终止自己启动的进程，并在确认绝对路径后清理自己创建的临时目录。
- 示例（先创建两个全新的临时目录，并替换端口和授权码）：

  ```powershell
  siyuan serve --workspace "<临时工作空间>" --home-dir "<临时用户配置目录>" --port 16806 --accessAuthCode "<随机测试授权码>"
  ```

## 三、参考资料

- 插件仓库根目录的 `dev-refs/` 指向本参考仓库；官方行为以其中的 `siyuan/`、`plugin-sample/` 和 `petal/` 为准。参考仓库缺失时运行其 `RunMe.ps1` 更新。
- `dev-refs` 必须写入插件仓库的 `.gitignore`，不得提交或上传。
- 对外文档、代码注释和提交信息不得提及参考目录；已忽略的 `*.local.md` 和计划文档可以引用。

## 四、仓库结构与构建

- 使用 npm，提交 `package-lock.json`，CI 使用 `npm ci`。构建器可按项目需要选择 Vite 或 Webpack。
- `index.js` 必须输出 CommonJS；思源会包装并 `eval`，ESM 输出会报错。`siyuan` 必须 external，由宿主注入，不得打包或 vendor。
- `dist/`、`package.zip`、根目录 `index.js`、`index.css`、`kernel.js` 和 `i18n/` 都是构建产物，不手改、不提交。
- `dev` 是 watch 构建，只写根目录的 `index.js`、`index.css` 和 `i18n/`；`build` 才写 `dist/` 和 `package.zip`。不要启动 watch。
- `assets/` 保存图标、预览图等源文件；打包后 `icon.png`、`preview.png` 位于包根，`src/i18n/` 输出到 `i18n/`。`dist/` 和 zip 内采用扁平布局，源码目录不必扁平。
- `package.zip` 至少包含 `plugin.json`、`index.js`、`index.css`、`icon.png`、`i18n/en.json`、`i18n/zh-CN.json`；可包含 `preview.png`、`README*.md`、`LICENSE`。
- README 在仓库和包内均保留 `README.md`、`README.zh-CN.md` 原名，`plugin.json` 的 `readme` 使用相同文件名。
- `icon` 不超过 64 KiB（建议 160×160），`preview` 不超过 512 KiB（建议 1024×768）；仅支持 PNG/JPEG/WebP/AVIF，不支持 SVG，文件必须位于包根。
- 图源与产物：
  - `scripts/render-icon.mjs`：`assets/icon.svg` → `assets/icon.png`，sharp 按 4 倍密度栅格化后缩放。
  - `scripts/render-preview.mjs`：`assets/preview.html` → `assets/preview.png`，Playwright CLI 截图后量化；先写临时目录，失败不覆盖已有文件。
  - 两个脚本都校验尺寸和体积，越界非零退出。修改图源后必须重新渲染并构建；缺少 PNG 时构建可能静默跳过，必须检查 zip。

## 五、代码与源码约定

- 不擅自引入 linter/formatter；已有项目使用其 ESLint/dprint 配置，只格式化自己修改的文件。
- TypeScript 使用 4 空格、双引号、分号和中文注释。启用 strict、`noUnusedLocals`、`noUnusedParameters`、`verbatimModuleSyntax`；未引用符号会导致构建失败，确需保留时显式 export。
- 只使用官方插件 API、事件总线、内核 API 和思源样式。UI 的颜色、字体、圆角和间距使用 `--b3-*` 变量，不硬编码已有主题值。
- 可复用 `b3-list-item`、`layout-tab-bar`、`item`、`config-items`、`b3-label` 等纯样式类。`.config__tab-container`、`.config__panel`、`.config__side`、`.config__tab-wrap` 等会被内核识别的结构类必须改用自有类名。
- 禁止 `fs`、`require("electron")` 和其他 Node API，以免破坏同步或损坏云数据。
- 持久化只使用 `plugin.loadData` / `saveData` / `removeData`（`data/storage/petal/<plugin>/`）；文件读写使用 `/api/file/*`。`saveData` 可能在落盘前 resolve 且不检查 `response.code`，写入后必须读回校验。
- 新设置通过 `mergeSettings()` 校验，缺失或非法值回退默认值；merge 时清除废弃字段，不再将其写入请求体。
- 禁用、启用或重载插件不会重载页面。每次注入 CSS 都重写内容；`MutationObserver` 写入前 `disconnect()`；自注册的监听器、命令和停靠栏配对清理，卸载逻辑必须幂等。
- 新功能默认关闭；用户未指定时选择“关闭”或“跟随思源设置”。
- 移动端 App 里窗口/抽屉闪烁只来自两类插件侧行为：入场帧动渲染树或图层，以及入场期间程序性聚焦输入框。两者都必须杜绝：
  - 不得用 `visibility`、`display: none` 或延迟挂载来隐藏弹窗和抽屉，即“先藏、首帧之后再显示”。渲染树一进一出会销毁并重建合成层，App 的 WebView 在重建那一帧只能提交“层不存在”时的旧纹理；真机逐帧实测每次打开必插 1 帧（约 33 ms）整屏旧画面，关闭不会。
  - 隐藏一律用 `transform: translateY(100%)` 之类移出视口，并给面板常驻 `will-change: transform`（或 `translateZ(0)`）预热图层；确需 `opacity: 0` 时，复位放到首帧之后。
  - 不要用 `void element.offsetHeight` 强制回流驱动过渡，要分帧就用连续两帧 `requestAnimationFrame`。不要照抄宿主 `app/src/mobile/util/bindBottomSheetDialog.ts` 里 `visibility` 加两次 `offsetHeight` 的写法。
  - 抽屉用 `translateY(100%)` 已移出视口，且 `minAppVersion` ≥ `3.8.4` 时 `.mobile-bottom-sheet-dialog .b3-dialog__scrim` 为 `background-color: transparent`（`app/src/assets/scss/main/_mobile.scss`）：不必再藏一层，也不必做遮罩淡入。
  - 宿主自带的 `scale`/`opacity` 入场过渡本身不闪，不要为此关动画或接管过渡；确需一次性绕过时用 `Dialog({disableAnimation: true})`，再自行按 `requestAnimationFrame` 做入场。
  - 移动端设置面板打开期间不得程序性聚焦 `input`/`textarea`：`plugin/Setting.ts` 结尾会对首个 `input, textarea` 补一次 `focus()`，`dialog/index.ts` 的 `bindInput()` 也先 focus，而 `mobile/index.ts` 重写的 `HTMLElement.prototype.focus` 不判 `isConnected` 就调 `JSAndroid.showKeyboard()`，键盘触发的 `adjustResize` 会改 WebView 高度、导致整页重排。用 `readonly` 抑制、临时接管 `prototype.focus`，或自建 `Dialog`；给控件包一层 `div` 躲不过 `Setting.ts` 那次 `querySelector`。
  - 这类问题只在 App 内出现：web 端没有原生桥接，合成器也不提交旧纹理，`npm run check` 和浏览器验证都不能证明不闪，必须由维护者在移动端 App 上复测。

## 六、文档

- `README.md` 与 `README.zh-CN.md` 内容对等、互相链接并附 MIT 许可证链接。设置、限制、快捷键及用户可见行为变化时，在同一改动中同步更新。
- 预览图使用远程地址：`https://gcore.jsdelivr.net/gh/wmy2981/<repo>@<分支>/assets/preview.png`；开发阶段分支为 `dev`。
- `assets/preview.html` 还原插件实际界面和思源 UI；`assets/icon.svg` 按插件功能与主题色绘制，保持现代、简约。

## 七、manifest 契约

- `name`、GitHub 仓库名和安装目录名一致；`url` 精确为 `https://github.com/wmy2981/<repo>`。
- `plugin.json` 与 `package.json` 的 `version` 一致，发布时高于最新 `v*` tag。
- `backends` / `frontends` 含 `"all"` 时不得再有其他值。
- 没有 `libs` 字段，第三方依赖打入 `index.js`。不发布 `kernel.js` 时不声明 `kernels`。
- `disabledInPublish` 默认 `true`。
- `funding` 使用 `{"custom": ["https://afdian.com/a/wmy2981"]}`；不设置时删除整个字段，不能留空对象。
- `displayName`、`description`、`readme` 均提供 `default`（英文）和 `zh-CN`；语言键使用 BCP 47。`keywords` 补充 name、author、displayName、description 未覆盖的中英文搜索词。
- `minAppVersion` 根据实际 API 和内核源码确定。注意 `3.8.6` 高于 `3.8.6-alpha.5`，可能阻止预发布版安装。

## 八、CI / CD / 发布

- 若配置 CI，在 push `main`、PR 和手动触发时运行 `npm ci`、typecheck、已有测试和 build，并校验 zip 必需文件。
- CD 在 push `main` 时校验版本、构建并与最高 `v*` tag 比较：版本升高才打 tag、生成发行说明并创建 Release；相同则跳过 Release；更低则失败。构建成功时始终上传 `package.zip` artifact。
- workflow 的 `node-version` 固定为 20，各文件保持一致。
- 首次上架须获用户明确授权：fork `siyuan-note/bazaar`，在根目录 `plugins.txt` 只追加一行 `owner/repo`，每个 PR 只加一个包。后续更新无需 PR，集市索引通常 1–3 小时更新。
- 已上架但未出现时，检查 `stage-fail` issue 或 bazaar Stage workflow 日志，先核对 manifest 版本是否升高。

## 查询入口

未列出的字段枚举和行为不要猜测：

- manifest 字段：`plugin-sample/README.zh-CN.md`
- API 类型：`petal/`
- 插件生命周期、块渲染、发布实现：`siyuan/app/src/plugin/`、`siyuan/kernel/` 和 `siyuan/docs/`
- 单项目命令、模块和限制：该仓库的 `CLAUDE.md`
