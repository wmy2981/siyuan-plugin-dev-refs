# 新插件仓库初始化

新开插件仓库时，先读完 [RULES.md](./RULES.md)，再按本文件执行。目标不是只生成目录，而是得到一个依赖已锁定、可静态检查、可打包并具备后续开发文档的仓库。未经用户明确要求，不创建远程仓库、push 或发布。

## 一、开始前确认

- 明确插件名称、功能范围、目标端和最低思源版本依据。仓库名、安装目录名和 `plugin.json.name` 必须一致。
- 在插件仓库根目录准备 `dev-refs` 链接，指向本参考仓库。Windows 可执行：

  ```powershell
  New-Item -ItemType SymbolicLink -Path dev-refs -Target E:\Projects\siyuan-plugin-dev-refs
  ```

  创建符号链接需要开发者模式或管理员权限。参考仓库缺失时先运行 `dev-refs/RunMe.ps1`。
- 查阅 `dev-refs/plugin-sample/README.zh-CN.md` 了解 manifest 字段，按实际使用的 API 在 `dev-refs/petal/` 和 `dev-refs/siyuan/` 核对实现，不要照抄示例的平台范围和 `minAppVersion`。
- 若用户已提供仓库，先检查现有文件、分支和未提交改动；以下为缺少项补齐，不覆盖已有实现。

## 二、建立仓库骨架

1. 建立 `dev` 和 `main`，后续开发使用 `dev`。
2. 至少准备以下文件；不需要内核插件时不创建 `src/kernel.ts` 和内核构建配置：

   ```text
   .github/workflows/cd.yml
   src/index.ts
   src/index.scss
   src/i18n/en.json
   src/i18n/zh-CN.json
   assets/icon.svg
   assets/preview.html
   scripts/
   plugin.json
   package.json
   tsconfig.json
   webpack.config.js（或项目选定的 Vite 配置）
   README.md
   README.zh-CN.md
   LICENSE
   .gitignore
   CLAUDE.md
   ```

3. 参考 `dev-refs/plugin-sample/` 编写入口、样式和构建配置，但遵守以下差异：
   - 使用 npm，不复制 `pnpm-lock.yaml`、`packageManager` 或示例的 Node ≥24 要求；workflow 使用 Node 20。
   - 启用严格 TypeScript，配置 `noUnusedLocals`、`noUnusedParameters`、`verbatimModuleSyntax`。
   - 插件入口 bundle 输出 CommonJS，`siyuan` 配置为 external。第三方依赖打入 bundle，样式输出 `index.css`。
   - 开发构建只写仓库根目录；生产构建写 `dist/` 和 `package.zip`，并复制 manifest、双语 README、LICENSE、`src/i18n/` 和实际存在的图标、预览图。zip 内不得保留 `dist/` 顶层目录。
   - 只有实际需要内核插件时才添加 `kernel.js` 构建和 `kernels` 声明；不要复制无效入口或全平台声明。
4. `package.json` 至少提供：
   - `typecheck`：只检查类型，不生成文件。
   - `build`：生产构建并生成 zip。
   - `dev`：开发构建；它是 watch 任务，验证时不要运行。
   - 需要单元测试时再提供 `test`，不要添加空测试或默认引入测试框架。
5. `.gitignore` 至少包含：

   ```gitignore
   node_modules/
   dev-refs
   dist/
   package.zip
   /index.js
   /index.css
   /kernel.js
   /i18n/
   *.local.md
   ```

## 三、复制并接通可复用资产

复制以下文件，不另写重复实现：

| 源文件 | 目标 | 接入要求 |
| --- | --- | --- |
| `dev-refs/workflows/cd.yml` | `.github/workflows/cd.yml` | 调用 `npm ci` 和 `npm run build`，依赖 `scripts/release-notes.mjs`；不需要另行捏造 CI 工作流 |
| `dev-refs/scripts/release-notes.mjs` | `scripts/release-notes.mjs` | 仅用 git 和 Node 内置模块，无额外依赖 |
| `dev-refs/scripts/render-icon.mjs` | `scripts/render-icon.mjs` | 依赖 sharp，生成 `assets/icon.png` |
| `dev-refs/scripts/render-preview.mjs` | `scripts/render-preview.mjs` | 依赖 sharp 和 Playwright，生成 `assets/preview.png` |

在 `package.json` 的 `devDependencies` 中加入 `sharp`、`playwright` 以及构建所需依赖，然后运行 `npm install` 生成锁文件。首次生成预览图前运行 `npx playwright install chromium`；这只用于本地静态 HTML 截图，不是启动思源做测试。

建议增加 `render:icon`、`render:preview` 脚本分别调用对应文件。修改图源后先渲染再构建。

## 四、填写项目内容

1. 按 RULES 七填写 `plugin.json`。新仓库可使用初始版本 `0.1.0`，但不得因此自行提升既有项目版本。`backends`、`frontends`、`minAppVersion` 和 `kernels` 按实际能力填写。
2. 实现最小可运行入口：导出插件类，正确实现生命周期，提供英文和简体中文 i18n。只实现用户要求的初始功能，不为“完整骨架”增加无关设置或示例命令。
3. 双语 README 保持内容对等，说明功能、设置、限制和手动验证方式，并互相链接、链接 LICENSE。预览图使用 RULES 六的远程地址。
4. `CLAUDE.md` 记录本项目的实际命令、模块划分、manifest 特殊约束和已知限制，不复制 RULES，也不引用参考目录。
5. 绘制 `assets/icon.svg` 和固定为 1024×768 的 `assets/preview.html`，运行渲染脚本生成 PNG。预览图必须基于插件实际界面，不放虚构功能。

## 五、交付前验收

按顺序执行并修正失败：

1. `npm run typecheck`
2. `npm run build`
3. 项目已有 lint/check 或用户要求的单元测试
4. 检查 `dist/` 与 `package.zip`：zip 根目录包含 RULES 四要求的全部文件，i18n 和 README 内容正确，不含源码、`node_modules`、临时文件或测试数据；确认没有因 PNG 缺失而静默漏打包。
5. 检查 `git status --short` 和最终 diff：没有构建产物、`dev-refs`、锁文件遗漏或无关格式化，没有覆盖用户已有改动。

初始化完成的最低标准是：文件和 manifest 契约齐全，`npm ci` 所需锁文件存在，静态检查与生产构建通过，zip 内容核对完成，后续开发者能从 `CLAUDE.md` 找到项目命令。默认不启动思源，不做 API 或浏览器端到端验证；确需验证时严格按 RULES 二使用临时实例。最后报告已完成项、实际运行的检查、未验证的真实环境行为和待用户决定的事项。
