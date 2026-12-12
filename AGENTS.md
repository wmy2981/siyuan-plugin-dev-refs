# AGENTS.md

本文件约束 **`siyuan-plugin-dev-refs` 仓库自身**的开发与维护。面向具体思源插件项目的开发规范位于 [skills/siyuan-plugin-dev/SKILL.md](./skills/siyuan-plugin-dev/SKILL.md) 及其 `references/`，不在本文件重复。

## 仓库定位与结构

本仓库承担两项职责：

1. 作为单一事实来源，维护并分发面向 Agent 的思源笔记插件开发 skill（`skills/siyuan-plugin-dev/`，通过 `npx skills` 安装与更新，**仅限 `wmy2981` 的思源插件项目使用**）。
2. 承载本地上游参考源码（`siyuan/`、`plugin-sample/`、`petal/`，不入库），由 skill 内置的 `scripts/sync-refs.mjs` 按需拉取，用于核对规范与避坑条目。

```text
.
├── AGENTS.md                           # 本仓库自身维护规范
├── README.md                           # 仓库与 skill 安装/更新说明
└── skills/
    └── siyuan-plugin-dev/              # 单一事实来源的 Agent Skill
        ├── SKILL.md                    # 入口、归属门禁、文档路由与元数据（含 metadata.version）
        ├── scripts/
        │   └── sync-refs.mjs           # 供 Agent 只读探测或按需同步上游三仓库缓存的脚本
        ├── references/
        │   ├── rules.md                # 通用工程规范
        │   ├── host-notes.md           # 宿主 API / DOM / 样式 / 多端 / 单元测试避坑清单
        │   └── new-init.md             # 新插件仓库初始化清单
        └── assets/
            ├── templates/vite.config.ts
            ├── workflows/cd.yml
            └── scripts/{verify-package,release-notes,render-icon,render-preview}.mjs
```

被 `.gitignore` 忽略的本地上游参考源码（不入库、不上传、不随 skill 分发）：

- `./siyuan`：`siyuan-note/siyuan`（`dev` 分支），查阅 `app/src/plugin/`、`app/src/assets/scss/`、`kernel/bazaar/`、`kernel/plugin/`、`docs/`。
- `./plugin-sample`：`siyuan-note/plugin-sample`（`main` 分支），查阅 `README.zh-CN.md` 的 manifest 字段说明。
- `./petal`：`siyuan-note/petal`（`main` 分支），查阅 `siyuan` npm 包类型定义。

## 维护约束

- **单一事实来源**：插件开发规范、避坑清单、初始化步骤与模板/脚本/工作流统一维护在 `skills/siyuan-plugin-dev/` 下，不得在仓库根目录另建重复副本。
- **Skill 自包含与 `npx skills` 兼容**：
  - `skills/siyuan-plugin-dev/SKILL.md` 的 `name` 必须与目录名 `siyuan-plugin-dev` 一致；`description` 控制在 1024 字符以内，并保留「仅限 `wmy2981` 项目使用、其他插件禁止使用」的硬性边界。
  - skill 目录内全部文档互链与资产引用必须使用相对路径，不得硬编码本机路径或依赖仓库根目录文件，保证通过 `npx skills` 安装到任意机器后可独立使用。
  - skill 使用中文编写。
- **版本管理**：
  - skill 版本记录在 `skills/siyuan-plugin-dev/SKILL.md` 的 `metadata.version`（语义化版本 SemVer），并与 `README.md` 保持同步。
  - 未经用户明确要求，不自行修改版本号、打 tag 或 `git push`。
- **行尾与跟踪范围**：
  - 遵循 `.gitattributes`（统一 LF 行尾）。
  - 绝不将 `siyuan/`、`plugin-sample/`、`petal/`、`*.local.md` 或临时文件纳入版本管理。

## 更新上游参考资料

如需核对思源最新源码，在仓库根目录运行 skill 内置的同步脚本，并用 `--dir .` 把参考仓库更新到仓库根目录（不加 `--dir` 时默认写入 `~/.cache/siyuan-plugin-dev-refs`）。脚本幂等，缺则 clone、有则带 tag 快进；默认 SSH，失败自动回退 HTTPS，支持显式指定 HTTPS 与浅克隆：

```bash
node skills/siyuan-plugin-dev/scripts/sync-refs.mjs --dir .            # 完整同步
node skills/siyuan-plugin-dev/scripts/sync-refs.mjs --dir . --protocol https
```

## 修改后自检

提交改动前按需执行对应检查：

1. 修改 `skills/siyuan-plugin-dev/scripts/*.mjs` 或 `skills/siyuan-plugin-dev/assets/scripts/*.mjs` 后，运行 `node --check <文件路径>` 验证语法无误。
2. 修改 `skills/siyuan-plugin-dev/SKILL.md` 或 `references/*.md` 后，核对相对链接全部可达、YAML frontmatter 格式有效、`description` 未超 1024 字符。
3. 使用 `npx skills add . --list` 确认 `npx skills` 能正常发现 `siyuan-plugin-dev`。
4. 检查 `git status --short` 与 `git diff`，确保无未忽略的本地临时文件或上游仓库变更混入。
