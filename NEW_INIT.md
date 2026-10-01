# 新插件仓库初始化

**新开一个 SiYuan 插件仓库时，先读完本文件，再照着下面的清单做。**

开发规则（分支模型、测试边界、仓库结构与产物、代码风格、文档、manifest 契约、CI/CD）一律以
[RULES.md](./RULES.md) 为准。本文件只讲其中 RULES 没展开的一件事：**新仓库要复制哪些现成资产、
放到哪里、还差什么依赖**。`dev-refs/` 的路径与更新方式见 [AGENTS.md](./AGENTS.md)。

## 一、复制可复用资产

`dev-refs/` 下的这两份资产是**复制**到插件仓库使用的，不要另写一份实现：

- `workflows/*.yml` → 插件仓库的 `.github/workflows/`
- `scripts/*.mjs` → 插件仓库的 `scripts/`

| 复制源 | 目标 | 作用 |
| --- | --- | --- |
| `workflows/cd.yml` | `.github/workflows/cd.yml` | push `main` 与手动触发时：校验 `plugin.json` / `package.json` 版本一致 → `npm ci` → `npm run build` → 与最高 `v*` tag 比较，升高才打 tag、用 `scripts/release-notes.mjs` 生成发行说明并 `gh release create`；构建成功始终把 `package.zip` 传成 artifact |
| `scripts/release-notes.mjs` | `scripts/release-notes.mjs` | 按 Conventional Commits 分节生成发行说明（跳过 merge 与版本号提交）；用法 `node scripts/release-notes.mjs [起始 tag] [结束 ref]` |
| `scripts/render-icon.mjs` | `scripts/render-icon.mjs` | `assets/icon.svg` → `assets/icon.png`（160×160、≤64 KiB，越界非零退出） |
| `scripts/render-preview.mjs` | `scripts/render-preview.mjs` | `assets/preview.html` → `assets/preview.png`（1024×768、≤512 KiB；先截到临时目录，失败不破坏仓库里已有的文件） |

## 二、补齐依赖

复制来的脚本不自带依赖，插件仓库的 `package.json` 里要有：

- `sharp` — `render-icon.mjs`、`render-preview.mjs` 用
- `playwright` — `render-preview.mjs` 用；首次渲染预览图前跑一次 `npx playwright install chromium`
- `release-notes.mjs` 只用 `git` 与 Node 内置模块，不需要额外依赖

`cd.yml` 里 Node 固定 20 且用 `npm ci`，所以依赖必须锁进 `package-lock.json`（RULES 四）。

## 三、照着做的顺序

1. 在 GitHub 建新仓库，同时建 `dev` 与 `main`，开发在 `dev` 上（RULES 一）。
2. 复制资产：`dev-refs/workflows/*.yml` → `.github/workflows/`，`dev-refs/scripts/*.mjs` → `scripts/`
   （本文件一、二节）。
3. 写 `.gitignore`：写进 `dev-refs`；构建产物一律不提交（RULES 三、四）。
4. 仓库里还没有 `dev-refs` 符号链接就建一个，指向 `E:\Projects\siyuan-plugin-dev-refs`：

   ```powershell
   New-Item -ItemType SymbolicLink -Path dev-refs -Target E:\Projects\siyuan-plugin-dev-refs
   ```

   需要开发者模式或管理员权限。
5. 初始化插件基本目录：照 `dev-refs/plugin-sample` 的骨架与 RULES 七的字段契约写清单
   （`plugin.json`）、`package.json`、入口文件与 `i18n/`；补齐本文件第二节的依赖，并让
   `package.json` 里有 `cd.yml` 会调用的 `build` 脚本。
6. 按实际需求开发（RULES 五）。
7. 准备 `assets/icon.svg` 与 `assets/preview.html`，用复制来的脚本渲染图标与预览图（RULES 四、六）。
8. 交付前按 RULES 二做静态检查（`typecheck` + `build`，+ lint / check），真实测试交给维护者；
   上架集市必须等维护者明确确认，**不得自行上架**（RULES 二、八）。
