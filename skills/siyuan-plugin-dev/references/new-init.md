# 新插件仓库初始化

新开插件仓库时，先读完 [rules.md](./rules.md)（涉及宿主 UI/DOM/多端时同时读 [host-notes.md](./host-notes.md)），再按本文件执行。目标不是只生成目录，而是得到一个依赖已锁定、可静态检查、可打包校验并具备后续开发文档的仓库。未经用户明确要求，不创建远程仓库、push 或发布。

## 一、开始前确认

- 先按 [../SKILL.md](../SKILL.md) 确认该项目属于 `wmy2981`；归属未明时先向用户确认，明确属于其他作者时立即停用本 skill。
- 明确插件名称、功能范围、目标端和最低思源版本依据。仓库名、安装目录名和 `plugin.json.name` 必须一致。
- 直接从本 skill 目录的 `assets/` 复制可复用模板、工作流与脚本，**不要在插件仓库内创建符号链接**。
- 查阅上游 `plugin-sample/README.zh-CN.md` 了解 manifest 字段，按实际使用的 API 在项目 `node_modules/siyuan`、本机参考仓库（可通过本 skill 的 `scripts/sync-refs.mjs --locate` 自动定位）或 GitHub 上游核对实现，不要照抄示例的平台范围和 `minAppVersion`。如需拉取或更新本地上游缓存，运行 `scripts/sync-refs.mjs`。
- 若用户已提供仓库，先检查现有文件、分支和未提交改动；以下仅为缺少项补齐，不覆盖已有实现。

## 二、建立仓库骨架

1. 建立 `dev` 和 `main`，后续开发使用 `dev`。
2. 至少准备以下文件；不需要内核插件时不创建 `src/kernel.ts` 和内核构建配置：

   ```text
   .github/workflows/cd.yml
   src/index.ts
   src/index.scss
   src/declarations.d.ts
   src/i18n/en.json
   src/i18n/zh-CN.json
   assets/icon.svg
   assets/preview.html
   scripts/
   plugin.json
   package.json
   pnpm-lock.yaml
   pnpm-workspace.yaml
   tsconfig.json
   vite.config.ts
   README.md
   README.zh-CN.md
   LICENSE
   .gitignore
   AGENTS.md
   ```

   `src/declarations.d.ts` 声明 `declare module "*.scss";`，`pnpm-workspace.yaml` 只在需要放行依赖构建脚本时创建（见第三节）。

3. 入口、样式、TypeScript 与构建配置约定：
   - 使用 **pnpm**、**Vite** 和 **Node 24**：`package.json` 声明 `"type": "module"`、`"engines": { "node": ">=24" }` 以及 `"packageManager": "pnpm@<当前最新具体版本>"`（例如用 `pnpm -v` 获取当前已安装的最新版本号）。
   - `tsconfig.json` 启用 `strict`、`noUnusedLocals`、`noUnusedParameters`、`verbatimModuleSyntax`，`target: "ES2022"`、`module: "ESNext"`、`moduleResolution: "Bundler"`、`noEmit: true`。
   - 必须有 `src/declarations.d.ts` 声明 `declare module "*.scss";`：入口里的 `import "./index.scss"` 是副作用导入，TypeScript 6/7（`typescript@latest`）会要求类型声明，缺了就报 `TS2882`。
   - 直接复制本 skill 内置的 `assets/templates/vite.config.ts`：CommonJS 输出、`siyuan` 通过 `rolldownOptions.external` 外部化、`dev` 输出仓库根目录、`prod` 清空并写入 `dist/` 后用 `fflate` 打扁平 `package.zip` 并校验 `assertConsoleKept`。
   - 只有实际需要内核插件时才增加 `kernel.js` 构建和 `kernels` 声明；不要复制无效入口或全平台声明。
4. `package.json` 至少提供以下脚本：
   - `dev`：`vite build --watch --mode development`（watch 任务，验证时不要运行）
   - `build`：`vite build --mode production`
   - `typecheck`：`tsc --noEmit`
   - `verify:package`：`node scripts/verify-package.mjs`
   - `render:icon`：`node scripts/render-icon.mjs`
   - `render:preview`：`node scripts/render-preview.mjs`
   - 需要单元测试时再提供 `test`（`vitest run`），不要添加空测试或默认引入测试框架。
5. `.gitignore` 至少包含：

   ```gitignore
   node_modules/
   dist/
   package.zip
   /index.js
   /index.css
   /kernel.js
   /i18n/
   *.local.md
   .DS_Store
   Thumbs.db
   coverage/
   ```

## 三、复制并接通可复用资产

直接从本 skill 目录复制以下文件，不另写重复实现：

| Skill 内源文件 | 插件仓库目标 | 接入要求 |
| --- | --- | --- |
| `assets/templates/vite.config.ts` | `vite.config.ts` | Vite 8 插件一体化打包（`fflate` + `assertConsoleKept`），按项目需要可选开启许可 banner 或调整 `target` |
| `assets/workflows/cd.yml` | `.github/workflows/cd.yml` | 使用 `pnpm` + Node 24，调用 `typecheck`、`build`、可选 `test`、`verify:package` 与 `scripts/release-notes.mjs`；不另行捏造 CI |
| `assets/scripts/verify-package.mjs` | `scripts/verify-package.mjs` | 零依赖解析 zip 中央目录，校验 manifest 必填字段、必需文件、扁平布局与图片格式/体积 |
| `assets/scripts/release-notes.mjs` | `scripts/release-notes.mjs` | 仅用 git、gh 和 Node 内置模块，无额外依赖 |
| `assets/scripts/render-icon.mjs` | `scripts/render-icon.mjs` | 依赖 `sharp`，生成 `assets/icon.png` |
| `assets/scripts/render-preview.mjs` | `scripts/render-preview.mjs` | 依赖 `sharp`、`playwright`（注入模式还需 `sass-embedded`），生成 `assets/preview.png` |

使用 `pnpm add -D <pkg>@latest` 安装最新版本的开发依赖，常见集合：

```bash
pnpm add -D vite@latest typescript@latest siyuan@latest @types/node@latest fflate@latest sass-embedded@latest sharp@latest playwright@latest
```

- 按需补充运行时依赖或测试依赖（如 `vitest@latest`）。
- **依赖构建脚本必须显式放行**：pnpm 12 起，被忽略的依赖构建脚本会让 `pnpm add` / `pnpm install` / `pnpm install --frozen-lockfile` 直接失败（`ERR_PNPM_IGNORED_BUILDS`），本地和 CI 都会卡住。上面的依赖集合里 `sass-embedded` / `vite` 经 `sass` 带入的 `@parcel/watcher` 就会触发。
  - 放行方式：运行 `pnpm approve-builds --all -y`（或 `pnpm approve-builds <包名> -y`），它会写入 `pnpm-workspace.yaml` 的 `allowBuilds`；也可以手写：

    ```yaml
    allowBuilds:
      '@parcel/watcher': true
    ```

  - `package.json` 的 `pnpm.onlyBuiltDependencies` 与 `pnpm-workspace.yaml` 的 `onlyBuiltDependencies` 在 pnpm 12 已不再被读取，照着写不会生效。不要全局放开，只放行实际需要的包。
  - 放行后重新执行 `pnpm install` 并提交 `pnpm-lock.yaml` 与 `pnpm-workspace.yaml`。
- 首次生成预览图前运行 `pnpm exec playwright install chromium`；这只用于本地 HTML 截图，不是启动思源做测试。Chromium 体积较大（200 MiB 量级），下载失败时先检查临时目录与磁盘空间。

## 四、填写项目内容

1. 按 [rules.md](./rules.md) 第七节填写 `plugin.json`。新仓库可使用初始版本 `0.1.0`，但不得因此自行提升既有项目版本。`backends`、`frontends`、`minAppVersion`、`settingsWindow` 和 `kernels` 按实际能力填写。
2. 实现最小可运行入口：默认使用**原生 TypeScript + 原生 DOM + SCSS**（不预装 React/Vue/Svelte/Tailwind 或第三方 UI 库），导出插件类并正确实现生命周期，界面控件与弹窗优先采用思源原生 UI 组件（`Dialog`、`Setting`、`Menu`、`showMessage` 等）、`b3-*` 纯样式类与 `--b3-*` 变量，提供英文和简体中文 i18n，并封装带插件前缀的集中日志模块。只实现用户要求的初始功能，不为“完整骨架”增加无关设置或示例命令。
3. 双语 README 保持内容对等，说明功能、设置、限制和手动验证方式，并互相链接、链接 MIT `LICENSE`。预览图使用 [rules.md](./rules.md) 第六节的远程地址。
4. `AGENTS.md` 记录本项目的实际命令、模块划分、manifest 特殊约束和已知限制，不复制通用规范，也不引用本 skill 或参考仓库。
5. 绘制 `assets/icon.svg`（背景采用满版直角，禁止自带圆角和透明外边距）和固定为 1024×768 的 `assets/preview.html`，运行 `pnpm run render:icon` 与 `pnpm run render:preview` 生成 PNG。预览图必须基于插件实际界面，不放虚构功能。
   - `render-preview.mjs` 用正则在 `body { … }` 规则里找 `width: <数字>px` 与 `height: <数字>px`，两者都必须出现；只写百分比、用 CSS 变量或放到别的选择器里都会判失败（`min-width` / `max-width` 也会被匹配到，但别依赖这一点）。截图视口固定为 1024×768，声明尺寸只是为了让页面按这个尺寸排版。
   - 注入模式：在 `<head>` 放 `<!--PREVIEW_STYLES-->` 占位符；使用思源内置 SVG 图标时在 `</body>` 之前引入 `<script src="icon.js"></script>`（该脚本直接向 `document.body` 注入 symbol 精灵，放 `<head>` 会因 `document.body` 为 null 报错），页面内用 `<svg><use xlink:href="#iconXxx"></use></svg>` 引用。
   - **必须先渲染出 `assets/icon.png` 与 `assets/preview.png` 再构建**：Vite 模板对 `plugin.json` 声明但缺失的图片会在写包阶段直接报错。

## 五、交付前验收

按顺序执行并修正失败：

1. `pnpm run typecheck`
2. `pnpm run build`
3. `pnpm run verify:package`
4. 项目已有 lint / format:check / check 或用户要求的 `pnpm test`
5. 检查 `git status --short` 和最终 diff：没有构建产物、锁文件（`pnpm-lock.yaml`）齐全、没有无关格式化，也没有覆盖用户已有改动。

初始化完成的最低标准是：文件和 manifest 契约齐全，`pnpm-lock.yaml` 存在且与 `package.json` 一致，静态检查、生产构建与包校验全部通过，后续开发者能从 `AGENTS.md` 找到项目命令。默认不启动思源，不做 API 或浏览器端到端验证；确需验证时严格按 [rules.md](./rules.md) 第二节使用临时实例。最后报告已完成项、实际运行的检查、未验证的真实环境行为和待用户决定的事项。
