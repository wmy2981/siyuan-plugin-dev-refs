# 更新本地 SiYuan 插件开发参考资料（siyuan / plugin-sample / petal）。
# 目录不存在则 clone，已存在则带 tag 拉取；默认 SSH，失败自动回退 HTTPS。
# 成功时每个仓库只输出一行「<仓库> Complete」，失败时输出「<仓库> Failed」并原样附上 git 原始输出。
# 用法：pwsh -File RunMe.ps1 [-Protocol https]

param(
    [ValidateSet("ssh", "https")]
    [string]$Protocol = "ssh"
)

# 避免原生命令写 stderr 时被 PowerShell 7.4+ 当成终止性错误
if (Test-Path variable:PSNativeCommandUseErrorActionPreference) {
    $PSNativeCommandUseErrorActionPreference = $false
}

# 跑一条 git 命令，把所有输出收成纯文本行，返回退出码
function Invoke-Git {
    param([string[]]$Arguments)
    $lines = @(& git @Arguments 2>&1 | ForEach-Object { "$_" })
    [pscustomobject]@{ Code = $LASTEXITCODE; Lines = $lines }
}

$repos = @(
    @{ Name = "siyuan";        Repo = "siyuan-note/siyuan";        Branch = "dev";  Checkout = $true  }
    @{ Name = "plugin-sample"; Repo = "siyuan-note/plugin-sample"; Branch = "main"; Checkout = $false }
    @{ Name = "petal";         Repo = "siyuan-note/petal";         Branch = "main"; Checkout = $false }
)

$failed = $false

foreach ($repo in $repos) {
    $name = $repo.Name
    $path = Join-Path $PSScriptRoot $name
    $urls = @("git@github.com:$($repo.Repo).git", "https://github.com/$($repo.Repo).git")
    if ($Protocol -eq "https") { $urls = @($urls[1]) }

    $raw = @()
    $ok = $false

    foreach ($url in $urls) {
        $raw = @()
        $ok = $true

        if (-not (Test-Path (Join-Path $path ".git"))) {
            $r = Invoke-Git -Arguments @("clone", "-b", $repo.Branch, "--tags", $url, $path)
            $raw += $r.Lines
            if ($r.Code -ne 0) { $ok = $false; continue }
        }

        if ($ok -and $repo.Checkout) {
            $r = Invoke-Git -Arguments @("-C", $path, "checkout", $repo.Branch)
            $raw += $r.Lines
            if ($r.Code -ne 0) { $ok = $false; continue }
        }

        if ($ok) {
            # 直接用 URL 拉取：不依赖 origin 的协议配置，SSH 失败时才能切到 HTTPS
            $r = Invoke-Git -Arguments @("-C", $path, "pull", "--tags", $url, $repo.Branch)
            $raw += $r.Lines
            if ($r.Code -ne 0) { $ok = $false }
        }

        if ($ok) { break }
    }

    if ($ok) {
        Write-Output "$name Complete"
    } else {
        $failed = $true
        Write-Output "$name Failed"
        if ($raw.Count -gt 0) { $raw | ForEach-Object { Write-Output $_ } }
    }
}

if ($failed) { exit 1 }
