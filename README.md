# siyuan-plugin-dev-refs

思源笔记插件开发的本地参考目录（`dev-refs/`）：仓库只存规则与脚本，三个上游参考仓库
（`siyuan`、`plugin-sample`、`petal`）由 `RunMe.ps1` 按需拉取，不入库、不上传。

## 初始化

```powershell
git clone git@github.com:wmy2981/siyuan-plugin-dev-refs.git
cd siyuan-plugin-dev-refs
pwsh -File RunMe.ps1
```

`RunMe.ps1` 是幂等的：`siyuan`（`dev` 分支）、`plugin-sample`、`petal`（`main` 分支）缺则 clone、
有则带 tag 更新；默认走 SSH，失败自动回退 HTTPS，也可 `-Protocol https` 强制走 HTTPS。

开发规则见 [RULES.md](./RULES.md)，**动手写插件前必读**；涉及移动端浮层时同时阅读 [MOBILE_FLICKER.md](./MOBILE_FLICKER.md)。
