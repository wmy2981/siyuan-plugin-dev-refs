# CLAUDE.md

本文件是 [AGENTS.md](./AGENTS.md) 的入口：本目录的规则只维护在 `AGENTS.md`，这里不重复内容。

动手前的硬性要求：

- 任何 SiYuan 插件的新建、开发、修改、构建、发布，先完整读 [RULES.md](./RULES.md)。未读就写代码视为流程违规。
- 涉及移动端窗口、抽屉、菜单和设置面板时，同时完整读 [MOBILE_FLICKER.md](./MOBILE_FLICKER.md)。
- 新开插件仓库时，按 [NEW_INIT.md](./NEW_INIT.md) 复制 `workflows/*.yml` 与 `scripts/*.mjs`。

三个参考仓库（`siyuan` / `plugin-sample` / `petal`）不入库，首次使用前执行 `./RunMe.sh` 拉取，
重复执行安全；SSH 不可用时用 `./RunMe.sh --protocol https`。
