# 思源笔记插件开发通用规则

各插件仓库自己的 `CLAUDE.md` 写「这个项目怎么实现」；本文件写「所有插件项目都必须遵守什么」。

---

## 一、Git 与分支

1. 新建仓库即建 `dev` 与 `main`；开发都在 `dev` 上并推送远程，`main` 只接收可发布的合并。
2. dev → main 走 PR 或 `git merge`；**CD 不监测 dev**，只有 push `main` 才发布。
3. 一个小改动一个 commit，不打成一个包。
4. Conventional Commits：英文、祈使句、描述小写，如 `fix(api): disable thinking with reasoning_effort`。仓库既有格式与用户明确指示优先。
5. 属某个 issue 时每个 commit 必须引用（`#123`，解决用 `Closes/Fixes #123`）；完成后发一条只讲项目、不含个人信息的简短公开评论再关掉。
6. GitHub 操作用 `gh`。
7. 改文件前先 diff HEAD 与工作树；用户已改的内容必须保留，不得覆盖或回退。

---

## 二、测试与边界（优先级最高）

8. **不做端到端测试；绝不操作维护者的本机思源与工作区，包括通过 MCP 工具。**
9. Agent 只做静态验证：`typecheck` + `build`（+ lint / check）；真实测试由维护者手动完成。
10. **非用户明确要求：禁止自行发布版本、禁止修改版本号、禁止 push。**
11. 默认不写测试；重逻辑插件可为纯函数、解析、存储、协议层写单元测试（`node --test` 或 vitest，不引重型框架）。测试不作提交门槛，`npm run check` 若含测试须让维护者知情。

---

## 三、参考目录

12. `dev-refs/`（符号链接 → `E:\Projects\siyuan-plugin-dev-refs`）是唯一权威开发参考目录；`dev-refs/siyuan/docs/` 是官方项目文档。
13. 首次使用先跑一次 `RunMe.ps1`（带 tag 更新 siyuan dev / plugin-sample / petal）。
14. `dev-refs` 必须写进 `.gitignore`，不纳入版本管理。
15. 对外文档（README、代码注释、提交信息）**禁止**提及 dev-refs；已 gitignore 的文件（`*.local.md`、计划文档）可以引用。

---

## 四、仓库结构与构建产物

16. `package.zip` 至少含 `plugin.json`、`index.js`、`index.css`、`icon.png`、`i18n/en.json`、`i18n/zh-CN.json`；可选 `preview.png`、`README*.md`、`LICENSE`。
17. `dist/`、`package.zip`、`index.js`、`index.css`、`kernel.js`、`/i18n` 是构建产物，永不手改、永不提交。
18. 扁平结构说的是 `dist/` 与 `package.zip` 内的布局，不是源码目录：素材放源码根下的 `assets/`；打包后 `icon.png`、`preview.png` 落在包根，`src/i18n/` → `i18n/`。
19. 不做 README 重命名：仓库内与包内都叫 `README.zh-CN.md`，`plugin.json` 的 `readme.zh-CN` 照写同名。
20. `icon` ≤ 64 KiB（建议 160×160），`preview` ≤ 512 KiB（建议 1024×768）；仅 PNG/JPEG/WebP/AVIF，不支持 SVG；必须在包根，不能放子目录。
21. 图源由脚本生成：`scripts/render-icon.mjs`（`assets/icon.svg` → `assets/icon.png`，sharp 先按 4 倍密度栅格化再缩放）、`scripts/render-preview.mjs`（`assets/preview.html` → `assets/preview.png`，Playwright CLI 截图 + 调色板量化）。预览图先截到临时目录，失败不破坏仓库里已有的文件；尺寸或体积越界直接非零退出。
22. 改完图源必须重渲染并重建；缺 PNG 时构建会静默跳过，只有集市列表会坏。
23. `dev` 是 watch build（只写仓库根的 `index.js` / `index.css` / `i18n/`），`build` 才写 `dist/` 与 `package.zip`，覆盖同样范围，**不要启动 watch**。
24. 包管理器用 **npm**（`package-lock.json` + CI `npm ci`）。
25. 构建链 Vite 或 Webpack 按项目复杂度选择，但必须守：
    - **bundle 保持 CommonJS**：思源用 `(function anonymous(require, module, exports){...})` 包住再 `eval`，ESM 输出会在运行时报 `SyntaxError: Cannot use import statement outside a module`
    - `siyuan` 必须 external —— 由宿主 `petal` 注入，绝不打包或 vendor

---

## 五、代码风格与源码约定

26. 不擅自引入 linter / formatter；已有 lint/format 的项目才用（eslint + dprint）。
27. 只格式化自己改过的文件；全仓 `format` 会重写无关文件（dprint 要求 LF、工作树常是 CRLF）。
28. 4 空格缩进、双引号、分号；源码注释用**中文**，与维护者对话也用中文。
29. 严格 TypeScript（`noUnusedLocals` / `noUnusedParameters` / `verbatimModuleSyntax`）：未引用的本地变量或函数是**构建错误**，故意保留要显式 export。
30. 只用思源原生 API 与官方支持的方式：官方插件 API、事件总线、内核 API、思源样式类。
31. UI 与思源一致或高度贴合；颜色、字体、半径、间距一律取 `--b3-*` 变量（`--b3-theme-background`、`--b3-border-color`、`--b3-list-hover` 等），绝不硬编码思源已暴露的值。
32. 仿原生外观只借**纯样式类**（`b3-list-item`、`layout-tab-bar`、`item`、`.config-items`、`.b3-label`）；内核会识别的**结构类**（`.config__tab-container` / `.config__panel` / `.config__side` / `.config__tab-wrap`）一律用自有类名复刻。
33. **禁止 `fs`、`require("electron")` 或任何 Node API** —— 会破坏同步并可能损坏云数据。
34. 持久化只用 `plugin.loadData` / `saveData` / `removeData`（`data/storage/petal/<plugin>/`），文件读写走内核 API（`/api/file/*`）。宿主的 `saveData` 在真正落盘前就可能 resolve，且不检查 `response.code`，**写完必须读回校验**。
35. 新设置项必须过 `mergeSettings()` 校验，缺失或非法值回落默认；废弃字段在 merge 时清除且永不重回请求体。
36. 所有 CSS 注入每次重写内容（禁用 / 启用 / 重载插件**不会重载页面**，旧 `<style>` 会留在 `<head>`）；`MutationObserver` 写入前先 `disconnect()`；自注册的监听器、命令、停靠栏必须配对清理，卸载幂等。
37. 新功能**默认关闭**；未明确要求时取「关闭」或「跟随思源自身设置」。

---

## 六、文档

38. `README.md` 与 `README.zh-CN.md` 是平行文档：设置表、限制列表、快捷键表必须同步，用户可见行为改动在**同一份改动**里一起更新；两者互相跳转，并带 MIT 许可证链接。
39. 预览图用远程链接，不用仓库相对路径：`https://gcore.jsdelivr.net/gh/wmy2981/<repo>@<分支>/assets/preview.png`（开发期指 `dev`）。
40. `assets/preview.html` 用 HTML 完全照抄本项目实际渲染效果和思源 UI；`assets/icon.svg` 自行绘制（高级、现代、简约，体现插件特点与本项目主题色）。

---

## 七、manifest 契约

41. `name` = GitHub 仓库名 = 安装目录名。
42. `url` 精确等于 `https://github.com/wmy2981/<repo>`（集市 `checkURL` 要求 owner/repo 精确匹配）。
43. `plugin.json` 与 `package.json` 的 `version` 必须一致，且必须高于最新 `v*` tag。
44. `backends` / `frontends` 含 `"all"` 时必须是**唯一**值。
45. 没有 `libs` 字段，第三方库必须打进 `index.js`；不发布 `kernel.js` 就不要声明 `kernels`。
46. `disabledInPublish` 默认 `true`。
47. `funding` 为 `{"custom": ["https://afdian.com/a/wmy2981"]}`；无 funding 时删掉整个字段（空对象会被拒）。
48. `displayName` / `description` / `readme` 都要 `default`（英文）+ `zh-CN`，用 BCP 47 标签；`keywords` 中英混合，补足 name / author / displayName / description 之外的搜索词。
49. **`minAppVersion` 不写死**，按实际用到的 API 与内核源码核对后决定。注意 `semver.Compare`：`3.8.6` 比 `3.8.6-alpha.5` **大**，会拦住安装。

---

## 八、CI / CD / 发布

50. CI 在 push `main`、PR、手动触发时跑 `npm ci` + typecheck +（测试）+ build，并**校验 `package.zip` 内思源所需的文件齐全**。
51. CD 在 push `main` 时：先校验两份 version 一致 → build → 与最高 `v*` tag 比较。升高则打 `v<version>` tag、用 `scripts/release-notes.mjs` 从 Conventional Commits 生成发行说明（跳过 merge 与版本号提交、按 emoji 分节）并 `gh release create` 上传 `package.zip`；相同则跳过 Release；更低则运行失败；构建成功时始终把 `package.zip` 上传为 Actions artifact。
52. workflow 里 `node-version` 固定 20，多个 workflow 保持一致。
53. 首次上架：fork `siyuan-note/bazaar`，在根 `plugins.txt` 只追加一行 `owner/repo`，每次 PR 只加一个包；后续更新无需 PR，集市索引 1–3 小时自动更新。
54. 已上架的包迟迟不出现：查 `stage-fail` 标签的 issue 或 bazaar Stage workflow 日志（常见原因是 manifest 版本没升）。

---

## 九、规则文件本身

55. `CLAUDE.md` 是正文；`AGENTS.md` 是指向 `CLAUDE.md` 的空符号链接。
56. `CLAUDE.local.md` 放私有备注（我的角色、沟通方式等），必须 gitignore；里面可以引用 dev-refs。
57. 对用户的消息总是用中文；务实、严谨、无寒暄、无夸赞。

---

## 附：本文件不覆盖的内容

需要时去对应来源查，不要凭空推断：

- `frontends` / `backends` 的取值枚举、`plugin.json` 字段的完整语义
  → `dev-refs/plugin-sample/README.md` 与 `dev-refs/petal`
- 插件生命周期、自定义块渲染器、发布服务快照等官方规范
  → 同上
- 单个项目的命令清单、模块划分、已知限制
  → 各仓库自己的 `CLAUDE.md`
- 输出格式偏好（如编号列表不使用带圈数字）—— 属对话习惯，不是开发规则
