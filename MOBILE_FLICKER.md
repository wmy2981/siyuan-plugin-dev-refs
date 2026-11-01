# 移动端窗口与抽屉：避免闪烁和自动弹键盘

本文件是 [RULES.md](./RULES.md) 的专项规则。新建或修改设置面板、对话框、底部抽屉、菜单及其他浮层时，先按本文件实现，不要等到用户报告闪烁后再处理。

## 一、必须一次做到位

1. **每个移动端弹窗或抽屉都要在动画开始前给容器常驻图层提示**：给本插件私有的容器类设置 `will-change: transform`。用 `Dialog` 的 `containerClassName` 挂私有类；目标版本的 SDK 没有这个选项时，在 `new Dialog()` 返回后立即取得 `dialog.element` 并补类。不要全局修改 `.b3-dialog__container`，也不要在 `transitionend` 后移除该属性。
2. **移动端打开期间不得程序性聚焦可输入控件**。不要在打开弹窗、抽屉或菜单时调用 `input.focus()`、`textarea.focus()`；需要搜索或输入时，由用户点击控件后再输入。
3. **打开前一次性构建完整内容**，或在同步流程中尽快完成。不得在入场期间异步挂载编辑器、逐项插入大量内容、延迟切换 `visibility` / `display`，或因非必要的初始化请求重绘整个面板。用户操作和后续数据刷新不属于打开入场。
4. **隐藏自建抽屉只用 `transform` 移出视口**。保持 DOM 常驻，不用 `visibility: hidden`、`display: none` 或延迟挂载控制入场；不读取 `offsetHeight` 强制回流来重启动画。
5. **不接管宿主动画时序**：不覆盖 `transition` / `animation`，不写 `transition: none`，不改 `b3-dialog--open` 的切换，不使用 `disableAnimation: true`，不自建 `requestAnimationFrame` 入场。保留宿主类名与原生过渡，只补私有容器类和图层提示。
6. **抽屉不要再自行实现宿主已有的等待视口逻辑**。优先使用官方 `Menu` / `Dialog` 及其已有样式，不复制内部 `bindBottomSheetDialog`。如果键盘或可视视口正在变化，先完成必要的等待，再创建对话框；不得先创建并隐藏对话框、等待后再切换显示。宿主已有的 `mobile-bottom-sheet-dialog` 样式会处理移出视口与透明遮罩，无需额外隐藏或淡入遮罩。

静态检查不通过上述任何一项，都视为实现未完成，而不是“等真机复测再说”。

## 二、为什么只挡聚焦修不好闪烁

这是两个独立问题，必须分别处理：

| 现象 | 直接原因 | 必做处理 |
| --- | --- | --- |
| 自动弹出软键盘、视口缩小或页面重排 | 移动端宿主重写 `HTMLElement.prototype.focus`；可输入控件即使尚未插入文档，程序性 `focus()` 也可能调用原生 `showKeyboard()` | 阻止打开期间的全部输入控件聚焦 |
| 打开动画结束后混入一帧旧画面，键盘并未弹出 | 容器的 `transform` / `opacity` 动画涉及临时合成层；已观察到的真机现象与动画结束时的图层变化一致 | 动画前给容器常驻 `will-change: transform` |

不要把“图层变化导致旧纹理”写成所有设备、所有闪烁都已证明的唯一根因。逐帧录屏能证明是否混入旧画面，不能单独证明 WebView 内部的合成机制；但两个修复提交共同采用容器预热，结合已观察到的一帧旧画面，足以要求默认执行这项处理。

宿主的 `Dialog` 默认在 `.b3-dialog__container` 上执行 `scale(.8)` / `opacity` 入场；`Setting` 也使用同一个 `Dialog`。因此“使用官方组件”“没有改宿主动画”并不代表插件无需图层处理。

## 三、设置面板的最低实现

### 图层处理

```scss
// 只作用在本插件的对话框容器，不覆盖宿主过渡。
.b3-dialog__container.my-plugin-settings {
  will-change: transform;
}
```

- 自建 `Dialog` 时优先传 `containerClassName: "my-plugin-settings"`；同时按 `minAppVersion` 核对 API 和类型是否支持。
- 使用 `Setting` 时，可在 `open()` 返回后通过运行时 `setting.dialog.element` 给容器补类，并同步加上述样式。`Setting.dialog` 未出现在旧版类型声明时，只为这一处做窄类型扩展，不要扩散成全局类型断言。
- 设置面板只要含可滚动正文，就在同一私有作用域内同时给容器和 `.b3-dialog__content` 常驻 `will-change: transform`。此前出现过外壳正常、只有滚动正文混入旧画面的情况，因此不能只处理外壳。普通 `Dialog` 的滚动正文有同样结构时照做。
- 也可在 `open()` 返回后立即给这些元素设置 `element.style.setProperty("will-change", "transform")`。样式必须在入场结束前生效，不能等 `transitionend` 或异步回调。
- `will-change` 只加在动画容器和确有滚动正文的区域，不为每个控件或整个页面盲目建层。

### 聚焦处理

`Setting.open()` 有两条自动聚焦路径：

1. `Dialog.bindInput()` 在 `input` / `textarea` 插入对话框之前调用 `focus()`。
2. `Setting.open()` 末尾再聚焦正文中的第一个 `input, textarea`。

因此以下做法都不完整：打开后 `blur()`、事后隐藏键盘、只监听 `focusin`、只拦截已位于 `.b3-dialog__content` 内的元素、把控件包一层 `div`。

保留 `Setting` 时，移动端可在同步 `open()` 期间临时接管 `HTMLElement.prototype.focus`，按元素类型阻止 `input` / `textarea`，并在 `finally` 中立即还原：

```ts
const originalFocus = HTMLElement.prototype.focus;
HTMLElement.prototype.focus = function (options?: FocusOptions) {
    if (this instanceof HTMLInputElement || this instanceof HTMLTextAreaElement) {
        return;
    }
    originalFocus.call(this, options);
};
try {
    setting.open(name);
} finally {
    HTMLElement.prototype.focus = originalFocus;
}
```

- 这段保护只包围同步打开流程，不能留到用户交互阶段；容器等非输入控件的聚焦照常放行。
- 只在移动端前端使用，桌面端保持宿主行为。
- 它是针对当前宿主实现的兼容措施，修改 `minAppVersion` 时必须重新核对宿主源码。能够避免自动聚焦的自建 `Dialog` 是替代方案，但不是所有面板都必须重写。
- `readonly` 会影响控件交互，不作为通用打开方案；用户随后点击输入框仍必须能正常编辑。

## 四、普通 Dialog 与底部抽屉

### 普通 Dialog

- 优先在 `new Dialog({content})` 前拼好完整 HTML；不要在创建后逐项重建正文。
- 创建时设置私有容器类并常驻 `will-change: transform`。
- 不在打开路径主动聚焦输入控件；只让宿主聚焦带 `tabindex="-1"` 的对话框容器。

### 底部抽屉

- 使用宿主已有的底部抽屉样式和交互，避免再复制一套 `bindBottomSheetDialog`。
- 容器和滚动正文按上述规则常驻 `will-change: transform`。
- 已经通过 `transform: translateY(100%)` 移出视口的容器，不再额外设置 `visibility: hidden` 或 `display: none`。
- 不用两次 `offsetHeight` 或先关后开 `transition` 来触发入场。
- `mobile-bottom-sheet-dialog` 的遮罩在相应宿主版本中已经透明；不要额外实现淡入，具体以目标 `minAppVersion` 对应源码为准。
- 数据加载时先显示完整的静态骨架或已有缓存；避免网络返回后在入场窗口内替换整个正文。

### Menu 与全屏菜单

- 优先使用官方 `Menu`，不要复制宿主内部菜单入场逻辑。
- 插件自己的菜单入口先构造完整条目，再调用 `fullscreen()` 等打开方法；移动端不要在打开后自动聚焦搜索框。
- 给本插件菜单根元素添加私有类；当菜单成为移动端全屏页或底部抽屉时，为该根元素常驻 `will-change: transform`。此处的动画元素是 `.b3-menu`，不是 `.b3-dialog__container`。
- 不复制 `Menu.fullscreen()` 内部的 `offsetHeight`、延迟位移等实现，也不要为规避闪烁自行改写它；若官方菜单仍复现，先与宿主同类菜单对照，再单独定位。

## 五、验收清单

开发完成后逐项检查源码，不能只检查自己新增的文件：

- [ ] 所有弹窗、设置面板、底部抽屉和菜单容器都在动画前具有常驻 `will-change: transform`；设置面板及其他含滚动正文的浮层同时处理正文，且作用域仅限本插件。
- [ ] 打开路径没有输入控件 `focus()`；使用 `Setting` 时已同时覆盖挂载前和挂载后的宿主聚焦。
- [ ] 没有用 `visibility`、`display`、延迟挂载、`transition: none`、`offsetHeight` 或自建帧回调控制入场。
- [ ] 没有异步编辑器挂载、逐项插入或整棵正文替换落在入场期间。
- [ ] 没有覆盖宿主动画、遮罩或 `b3-dialog--open` 时序。
- [ ] 自动弹键盘与旧画面闪烁分别验证，不能用其中一个问题的消失代替另一个。
- [ ] `typecheck`、已有检查和 `build` 通过；确认测试和发布包包含新代码，复测前重新加载插件。

这些检查能排除已知实现缺陷，但不能证明真机绝不闪烁。最终仍需在目标移动端 App 上打开和关闭每类浮层复测；必要时用逐帧录屏区分“键盘/布局变化”与“动画结束附近的一帧旧画面”。若完成本文件全部要求后仍复现，先与思源自带同类面板做同机对照，不要继续盲目重写面板。
