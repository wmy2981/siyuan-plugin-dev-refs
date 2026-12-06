# 思源宿主开发避坑清单

本文件汇总从成熟思源插件开发中提炼的**跨项目通用**宿主行为、DOM/API 踩坑、多端适配与单元测试要点。工程强约束见 [rules.md](./rules.md)，本文件侧重“读 API 签名看不出来”的真实运行期差异。

## 一、配置、存储与 DOM 属性

- **`saveData` 没报错不等于已落盘**：宿主 `saveData` 可能在文件落盘前 resolve 且不检查响应 `code`；内核返回负数 `code`（如 `-1`、`-3`）时请求层直接拦截，`fetchPost` 回调不触发、Promise 永远悬着。写盘后必须 `loadData` 读回校验，失败时回滚内存态与控件并提示用户。
- **列目录走 `fetchSyncPost`**：插件 API 未提供列目录接口，须调用内核 `/api/file/readDir` 并使用 `fetchSyncPost`（任何 `code` 都会兑现），传 `process: false` 避免请求层吞掉非零码。
- **整体清除 / 导入与在途写盘的并发竞争**：防抖写盘与删除/覆盖是独立内核调用，交错会把刚清掉或导入的数据写回旧值。整体替换操作前必须先排空（或取消）在途写盘队列并加互斥锁；导入前保留原样快照，中途失败时回滚已写入文件。
- **卸载不删 petal 存储**：内核卸载只删插件包与集市元信息，不会动 `data/storage/petal/<plugin>/`。`uninstall()` 绝不删除用户配置目录，保证用户重装后可恢复原配置。
- **HTML 属性的复合标识只能用可打印分隔符**：浏览器解析 HTML 属性时会把 `U+0000` 替换成 `U+FFFD`（`65533`），导致读回时无法切分匹配、改动看似静默失效。

## 二、独立设置窗口与多端适配

- **优先复用原生 `Setting` 对话框**：由宿主创建标题、正文、动作区与关闭路径。移动端上宿主内部自动用 `AdaptiveDialog` 渲染为底部抽屉（自带拖动、遮罩、返回键与键盘避让），无需插件另造一套。
- **独立设置窗口（`settingsWindow: true` / `Setting({openInWindow: true})`）三点差异**：
  1. **异步产出对话框**：`Setting.open()` 仅请求宿主开新窗口，待新窗口加载完外观与插件后才挂载 `setting.dialog`；需要访问对话框 DOM 时必须等待其就绪（设合理超时与清理）。
  2. **跨窗口 `ownerDocument`**：对话框位于独立窗口文档内，插件主窗口的 `document` 管不到它。注入 `<style>`、绑定快捷键、按需创建 DOM 节点一律使用 `dialog.element.ownerDocument`，否则样式全无且快捷键不生效。
  3. **宽度由宿主接管**：独立窗口下宿主会给 `.b3-dialog` 加 `--window` 并铺满窗口，插件不要再量视口写固定宽度。
- **区分 Electron 桌面端不能只看 `getFrontend()`**：平板上开启“桌面模式”的移动端 App 加载桌面端构建，UA 同样以 `SiYuan/` 开头，`getFrontend()` 也会返回 `desktop` / `desktop-window`。确实需要识别思源 Electron 桌面壳时，必须同时检查 `navigator.userAgent` 包含 `Electron`。
- **移动端弹窗与 DOM 兼容**：自建弹窗在 `getFrontend()` 为 `mobile` / `browser-mobile` 时适配窄屏宽度（如 `92vw`）；代码不得假设仅桌面端存在的 DOM 节点必然存在。

## 三、宿主 DOM 与插件 API

- **`getAllEditor()` 返回的是外壳**：返回值是 `Protyle` 外壳，真正的编辑器实例在 `protyle.protyle`（`IProtyle`），`element`、`block`、`disabled` 都在内层对象上。
- **获取当前文档 ID**：`.protyle-wysiwyg` 容器本身没有 `data-node-id`，应从 `.protyle-background[data-node-id]` 或 `.protyle-title[data-node-id]` 读取。
- **禁止修改富标题 `.document-title-preview`**：思源把文档标题存为行级 AST 并投影到文档树、页签条、大纲与移动端页签概览。对其做 `replaceChildren` 或 `textContent = ...` 会永久破坏格式、引用、标签与公式。同样，针对正文行内元素的处理（如 `span[data-type~="code"]`）必须排除文档树、页签与大纲区域。
- **不要直接往 `<svg>` 写 `textContent`**：SVG 元素不渲染裸文本，写入后界面空白且 `querySelector("svg use")` 仍可能误判命中。需要替换文本内容时改换 `<span>`；自建 `MutationObserver` 修改 DOM 前必须先 `disconnect()`。
- **资源菜单的 `detail.menu` 会被收进子菜单**：监听相关菜单事件时，往内核传入的 `detail.menu` 添加项会被归入末尾的“插件”子菜单；若需与信息行同级展示，需按内核源码核对当前构建中的目标菜单实例。
- **观察 `fetch` 响应先 `clone()`**：拦截或旁路读取 `fetch` 响应体必须在宿主消费之前调用 `response.clone()`；若需补充或改写响应对象字段，应构造新对象而非原地修改（避免撞上界面缓存）。
- **外链跳转遵循内核事件通路**：打开外部链接时先按内核顺序派发 `open-link` 插件事件（让拦截类插件能生效），未被取消时再回落到 `window.open`。
- **剪贴板规范化与移动端原生桥**：
  - 从思源正文 DOM 提取文本写入剪贴板前，剥离思源语义行内元素里的不可见标记 `\u2060` 和旧版 `\u200b`，但必须保留 `\u200d`（emoji 连接符）。
  - Android / iOS WebView 通常拒绝 `navigator.clipboard` 写权限，应优先调用 App 注入的原生桥（`JSAndroid.writeClipboard` / `webkit.messageHandlers.setClipboard`），桌面端与浏览器用 Clipboard API，最后保留 `execCommand("copy")` 兜底。
- **同步注册 API 与命令卸载限制**：`addTopBar`、`addDock`、`addTab`、`addCommand` 等必须在 `onload` 阶段同步注册，且宿主不提供单条命令的卸载接口（随插件卸载整体释放）；`addProtyleSlash` 是例外，宿主每次弹出斜杠菜单才读取数组，可动态增删。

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
