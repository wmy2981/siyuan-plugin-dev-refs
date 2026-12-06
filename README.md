# siyuan-plugin-dev-refs

思源笔记插件开发的本地参考仓库：只存开发规范、避坑指南与可复用模板/脚本，三个上游参考仓库
（`siyuan`、`plugin-sample`、`petal`）由更新脚本按需拉取，不入库、不上传。

## 初始化

```powershell
git clone git@github.com:wmy2981/siyuan-plugin-dev-refs.git
cd siyuan-plugin-dev-refs
pwsh -File RunMe.ps1
```

Linux / macOS / 容器环境使用：

```bash
bash RunMe.sh
```

更新脚本是幂等的：`siyuan`（`dev` 分支）、`plugin-sample`、`petal`（`main` 分支）缺则 clone、
有则带 tag 更新；默认走 SSH，失败自动回退 HTTPS，也可传 `-Protocol https`（或 `--protocol https`）强制走 HTTPS。

## 文档与资产

- [RULES.md](./RULES.md)：通用工程规范，**动手写插件前必读**
- [HOST_NOTES.md](./HOST_NOTES.md)：思源宿主 API、DOM、样式、多端适配与单元测试避坑清单
- [NEW_INIT.md](./NEW_INIT.md)：新插件仓库初始化清单
- `templates/`、`scripts/`、`workflows/`：可复用的 Vite 配置模板、打包校验/图源渲染/发行说明脚本与 CD 工作流
