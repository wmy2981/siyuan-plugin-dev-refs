# siyuan-plugin-dev-refs

面向 Agent 的思源笔记（SiYuan）插件开发 Skill 与本地上游源码参考仓库。

> [!IMPORTANT]
> 本仓库提供的 `siyuan-plugin-dev` skill **仅限用于开发 `wmy2981` 的思源笔记插件项目**；其他作者或组织的插件项目（包括为他人仓库提 PR、修改第三方插件）不建议使用该 skill。

## 安装与更新 Skill

本仓库遵循 Agent Skills 规范，支持通过 `npx skills` 直接安装、检查与更新（当前版本：`1.2.2`，版本号定义在 [skills/siyuan-plugin-dev/SKILL.md](./skills/siyuan-plugin-dev/SKILL.md) 的 `metadata.version`，遵循 SemVer）。

```bash
# 安装到当前环境（交互式选择目标 Agent 与作用域）
npx skills add wmy2981/siyuan-plugin-dev-refs

# 全局非交互安装指定 skill
npx skills add wmy2981/siyuan-plugin-dev-refs --skill siyuan-plugin-dev -g -y
```

检查与更新已安装的 skill：

```bash
npx skills check
npx skills update
```

## Skill 内容

所有规范文档与可复用资产均以 `skills/siyuan-plugin-dev/` 作为单一事实来源，随 skill 一并分发：

- [skills/siyuan-plugin-dev/SKILL.md](./skills/siyuan-plugin-dev/SKILL.md)：Skill 入口、项目归属门禁、文档路由、上游源码核对与交付验收清单
- [skills/siyuan-plugin-dev/scripts/sync-refs.mjs](./skills/siyuan-plugin-dev/scripts/sync-refs.mjs)：供 Agent 只读探测本机参考仓库（`SIYUAN_PLUGIN_DEV_REFS` → `./siyuan-plugin-dev-refs` → `../siyuan-plugin-dev-refs` → `..` → `.` → `~/.cache/siyuan-plugin-dev-refs`）或在确需全文检索时按需同步上游缓存的跨平台脚本
- [skills/siyuan-plugin-dev/references/rules.md](./skills/siyuan-plugin-dev/references/rules.md)：通用工程规范（原生 TypeScript/DOM/SCSS 与思源原生 UI 体系、分支、测试与本机思源禁区、pnpm + Vite 8 + Node 24、安全约定、manifest 契约、CI/CD 与集市上架）
- [skills/siyuan-plugin-dev/references/host-notes.md](./skills/siyuan-plugin-dev/references/host-notes.md)：思源宿主 API、DOM、样式、多端适配与单元测试避坑清单
- [skills/siyuan-plugin-dev/references/new-init.md](./skills/siyuan-plugin-dev/references/new-init.md)：新插件仓库初始化清单
- `skills/siyuan-plugin-dev/assets/`：可直接复制到插件仓库的 Vite 配置模板（`templates/vite.config.ts`）、打包校验 / 图源渲染 / 发行说明脚本（`scripts/*.mjs`）与 CD 工作流（`workflows/cd.yml`）

## 本地拉取上游参考源码（可选）

三个上游参考仓库（`siyuan`、`plugin-sample`、`petal`）体积较大，不入库也不随 skill 分发。在 Skill 模式下，Agent 会先用 `scripts/sync-refs.mjs --locate` 自动探测本机已有缓存，未命中时优先通过 `node_modules/siyuan` 与 `gh api` / `gh search code` 查阅上游，确需全文检索时才按需同步到 `~/.cache/siyuan-plugin-dev-refs`。

如需在当前仓库提前准备好本地完整参考源码，克隆本仓库后运行 skill 内置的同步脚本，并用 `--dir .` 指定拉到仓库根目录（需要 Node.js）：

```bash
git clone git@github.com:wmy2981/siyuan-plugin-dev-refs.git
cd siyuan-plugin-dev-refs
node skills/siyuan-plugin-dev/scripts/sync-refs.mjs --dir .
```

它是幂等的：`siyuan`（`dev` 分支）、`plugin-sample`、`petal`（`main` 分支）缺则 clone、有则带 tag 更新；默认走 SSH，失败自动回退 HTTPS，也可加 `--protocol https` 强制走 HTTPS。`--shallow` 只影响首次 clone（只取最新一层提交），已存在的仓库更新时一律补全历史再快进。
