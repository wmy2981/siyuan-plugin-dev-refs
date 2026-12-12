# 思源宿主开发避坑清单

本文件汇总从成熟思源插件开发中提炼的**跨项目通用**宿主行为、DOM/API 踩坑、多端适配与单元测试要点。工程强约束见 [rules.md](./rules.md)，本文件侧重“读 API 签名看不出来”的真实运行期差异。

## 一、配置、存储与 DOM 属性

- **`saveData` / `loadData` 的失败语义不对称**：
  - 思源 3.9.0 起 `saveData` / `removeData` 用 `fetchSyncPost` 写入，`code !== 0` 直接 reject；更旧的版本用 `fetchPost` 且不检查 code，负数 code 时回调不触发、Promise 悬着。兼容旧版时写入后要自行确认结果。
  - `loadData` 至今仍可能悬着：负数错误码（含 HTTP 401/403/404 转换来的负码）会被请求层拦截，Promise 永不兑现，调用方要自己加超时。
  - `loadData` 在文件不存在（HTTP 202）或请求失败时兑现为 `this.data[storageName]` 内存缓存值，无法区分“文件缺失 / 读取失败 / 空文件”，也**不能证明磁盘状态**。要确认落盘请直接 `fetchSyncPost("/api/file/getFile")` 读文件核对；失败时回滚内存态与控件并提示用户。
  - 只读或发布模式下 `saveData` / `removeData` 返回 403，插件实例销毁后全部返回 410。
- **列目录走 `fetchSyncPost`**：插件 API 未提供列目录接口，须调用内核 `/api/file/readDir`（请求体只有 `path`，仅管理员可用）。`fetchSyncPost` 对任何 `code` 都会兑现，网络错误才 reject；第 4 个参数传 `process: false` 的作用是不让请求层弹全局错误提示、不触发 `reloadui` 等副作用，不是“避免吞掉非零码”。
- **整体清除 / 导入与在途写盘的并发竞争**：防抖写盘与删除/覆盖是独立内核调用，交错会把刚清掉或导入的数据写回旧值。整体替换操作前必须先排空（或取消）在途写盘队列并加互斥锁；导入前保留原样快照，中途失败时回滚已写入文件。
- **卸载不删 petal 存储**：内核卸载只删插件包与集市元信息，不会动 `data/storage/petal/<plugin>/`。`uninstall()` 绝不删除用户配置目录，保证用户重装后可恢复原配置。
- **HTML 属性的复合标识只能用可打印分隔符**：浏览器解析 HTML 属性时会把 `U+0000` 替换成 `U+FFFD`（`65533`），导致读回时无法切分匹配、改动看似静默失效。

## 二、独立设置窗口与多端适配

- **优先复用原生 `Setting` 对话框**：由宿主创建标题、正文、动作区与关闭路径（宿主内部统一用 `AdaptiveDialog`，桌面端渲染为普通对话框，移动端渲染为底部抽屉，自带拖动、遮罩、`Esc` 与键盘避让），无需插件另造一套。默认宽高是桌面 `768px`、移动端 `92vw`，高度 `80vh`；不传 `confirmCallback` 时保存按钮不显示。
- **独立设置窗口（`plugin.json` 声明 `settingsWindow: true` 且 `Setting({openInWindow: true})`，仅桌面端生效）三点差异**：
  1. **异步产出对话框**：`Setting.open()` 仅请求宿主开新窗口，待新窗口加载完外观与插件后才挂载 `setting.dialog`；需要访问对话框 DOM 时必须等待其就绪（设合理超时与清理）。不声明 `settingsWindow: true` 时宿主不会在设置窗口加载该插件。
  2. **跨窗口 `ownerDocument`**：对话框位于独立窗口文档内，插件主窗口的 `document` 管不到它。注入 `<style>`、绑定快捷键、按需创建 DOM 节点一律使用 `dialog.element.ownerDocument`，否则样式全无且快捷键不生效。窗口内是独立的插件实例，`addTopBar` / `addDock` / `addCommand` 等在设置窗口里全部是 no-op。
  3. **宽度由宿主接管**：宿主会给 `.b3-dialog` 元素追加 `b3-dialog--window` 类并内联铺满窗口，插件不要再量视口写固定宽度。
- **区分 Electron 桌面端不能只看 `getFrontend()`**：平板上开启“桌面模式”的移动端 App 加载桌面端构建，UA 同样以 `SiYuan/` 开头，`getFrontend()` 也会返回 `desktop` / `desktop-window`。确实需要识别思源 Electron 桌面壳时，必须同时检查 `navigator.userAgent` 包含 `Electron`。
- **移动端弹窗与 DOM 兼容**：自建弹窗在 `getFrontend()` 为 `mobile` / `browser-mobile` 时适配窄屏宽度（如 `92vw`）；代码不得假设仅桌面端存在的 DOM 节点必然存在。

## 三、宿主 DOM 与插件 API

- **`getAllEditor()` 返回的是外壳**：返回值是 `Protyle` 外壳，真正的编辑器实例在 `protyle.protyle`（`IProtyle`），`element`、`block`、`disabled` 都在内层对象上。返回集合还包含搜索、反链、自定义页签、对话框与块面板里的编辑器。
- **获取当前文档 ID**：`.protyle-wysiwyg` 容器本身没有 `data-node-id`，应从 `.protyle-background[data-node-id]` 或 `.protyle-title[data-node-id]` 读取（两者只在渲染了标题/背景时存在）；更稳妥的是直接用 `protyle.protyle.block.rootID`。
- **不要直接改富标题 `.document-title-preview`**：思源把文档标题存为行级 AST 并投影到文档树、页签条、大纲与移动端页签概览。对其做 `replaceChildren` 或 `textContent = ...` 会在下次标题更新时被宿主整体重写；删掉该类名或 `data-document-title-id` 会让宿主把该处降级为纯文本，丢失格式、引用、标签与公式的显示。同样，针对正文行内元素的处理（如 `span[data-type~="code"]`）必须排除文档树、页签与大纲区域。
- **不要直接往 `<svg>` 写 `textContent`**：SVG 元素不渲染裸文本，写入后界面空白且 `querySelector("svg use")` 仍可能误判命中。需要替换文本内容时改换 `<span>`；自建 `MutationObserver` 修改 DOM 前必须先 `disconnect()`。
- **插件菜单项会被收进子菜单**：往插件事件传入的 `detail.menu` 添加项，会被归入菜单末尾的“插件”子菜单；`appendToMenu: false` 时（移动端 `open-menu-content`）不追加到菜单而是改走工具栏“插件”按钮。资源选择器菜单（`assetMenu`）不是插件事件菜单，没有 `detail.menu`。需要与信息行同级展示时，按内核源码核对当前构建中的目标菜单实例。
- **观察 `fetch` 响应先 `clone()`**：拦截或旁路读取 `fetch` 响应体必须在宿主消费之前调用 `response.clone()`；若需补充或改写响应对象字段，应构造新对象而非原地修改（避免撞上界面缓存）。
- **外链跳转遵循内核事件通路**：打开外部链接时先按 `app.plugins` 顺序派发 `open-link` 插件事件（`detail` 为 `{href, originalHref, event}`，监听器调 `preventDefault()` 即取消），未被取消时走宿主默认打开方式：Electron 用 `shell.openExternal`，浏览器端 `window.open`，移动端原生桥。不要假设回落一定是 `window.open`。
- **剪贴板规范化与移动端原生桥**：
  - 从思源正文 DOM 提取文本写入剪贴板前，剥离思源语义行内元素里的不可见标记 `\u2060` 和旧版 `\u200b`，但必须保留 `\u200d`（emoji 连接符）。
  - Android / HarmonyOS / iOS WebView 通常拒绝 `navigator.clipboard` 写权限，宿主自身优先调用原生桥（`JSAndroid.writeClipboard` / `JSHarmony.writeClipboard` / `webkit.messageHandlers.setClipboard`）。插件可直接用宿主已封装的 `platformUtils.writeText`（含 `execCommand("copy")` 兜底），不必自己判断平台。
- **注册 API 与卸载限制**：`addTopBar`、`addDock`、`addTab`、`addCommand` 建议在 `onload` 内完成注册（宿主不强制，但停靠栏按钮要等布局就绪后才生成）。命令没有单条卸载接口，随插件卸载整体释放；顶栏、停靠栏、工具栏、面包屑按钮有对应的 `removeTopBar` / `removeDock` / `removeToolbarItem` / `removeBreadcrumbButton`。斜杠菜单项是数组属性 `plugin.protyleSlash`（不是 `addProtyleSlash` 方法），宿主每次弹出斜杠菜单才读取，可动态增删。
- **拆除有 5 秒上限**：`onunload` / `uninstall` 返回的 Promise 最多等 5 秒，超时后宿主强制 dispose 并打印错误；清理逻辑要能在这之前完成。

## 四、样式与交互

- **重载插件不刷新页面，`<style>` 必须每次重写**：禁用/启用或重载插件后，`<head>` 中旧的 `<style>` 标签可能仍在，若因“标签已存在”直接跳过会导致新 JS 配旧 CSS。每次注入都按 ID 复用标签并重写 `textContent`。
- **`flex-wrap` 在收缩前判折行**：浏览器先按 `flex-basis` 决定是否换行，换行后不再收缩；希望同行元素自适应收缩时显式设置 `flex: 1 1 0`。
- **CSS 特异性与 `revert` 陷阱**：`:first-child`、`:not(.x)` 内选择器计入特异性，覆盖内核样式时不能只靠后写；`backdrop-filter: revert` 回退到浏览器默认来源而非上一条宿主作者样式，想交还宿主控制应从选择器上排除目标元素。
- **透明输入框 + 高亮层叠加对齐**：需压掉 highlight.js 主题自带的 `padding`/`background`；在输入框变透明前仅抄录一次 `color`/`background-color`；`code` 必须显式继承 `font-family` 和 `font-variant-ligatures`；IME 组字期间（`compositionstart` ~ `compositionend`）将可见性交还输入框。
- **不要用 `window.blur` / `document.visibilityState` 判“用户离开”**：软键盘收放、系统弹层、思源菜单与桌面窗口遮挡都会触发这两类事件，面板或弹窗生命周期只应绑定显式关闭、`Esc` 与插件卸载。
- **自定义菜单替代原生 `<select>`**：捕获阶段 `preventDefault()` + `stopPropagation()` 吞掉随后派发的 `click`，防止内核全局 click 处理器立刻关掉菜单；触摸端不要在 `touchstart` 里 `preventDefault()`（会阻断页面滚动），改为在 `touchend` 拦截原生弹层。

## 五、Vitest 单元测试避坑

- **Mock `siyuan` 运行时**：npm 包 `siyuan` 仅含类型声明，Vitest 需在 `resolve.alias` 中将 `siyuan` 指向 `tests/mocks/siyuan.ts`，通过可重置的 mock 状态驱动前端类型、内核响应与对话框行为。
- **纯逻辑测试显式用 `node` 环境**：不涉及 DOM 的测试使用 `environment: "node"`（或文件首行 `// @vitest-environment node`），避免无谓的 jsdom 开销。
- **Windows 下 glob 必须用相对路径**：`vitest.config.ts` 的 `include` / `exclude` 切勿传入 `fileURLToPath` 生成的 Windows 绝对路径（反斜杠会被当成 glob 转义符导致测试卡死不退出），始终写 POSIX 风格相对路径。
- **进程池与环境差异**：
  - 使用 `vmThreads` 时，VM 上下文缺少部分 Web API（需在 `setupFiles` 按需补齐 `ReadableStream`、`crypto.subtle`），且无法替换 `window.location`（相关用例需拆分到 `forks` project）。
  - 在进程数受限的容器环境里，默认并发 worker 可能触发 `EAGAIN`，可按需设置 `fileParallelism: false`。
  - 测试结束必须关闭打开的对话框与定时器，防止环境拆除后残留句柄导致退出码异常。
