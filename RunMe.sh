#!/usr/bin/env bash
# 更新本地 SiYuan 插件开发参考资料（siyuan / plugin-sample / petal）。
# 目录不存在则 clone，已存在则带 tag 拉取；默认 SSH，失败自动回退 HTTPS。
# 成功时每个仓库只输出一行「<仓库> Complete」，失败时输出「<仓库> Failed」并原样附上 git 原始输出。
# 用法：bash RunMe.sh [-p|--protocol ssh|https]

set -uo pipefail

SCRIPT_DIR=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)

# 容器内无人值守：禁止 git 交互式提示，SSH 首次连接自动接受主机指纹，避免脚本挂起
export GIT_TERMINAL_PROMPT=0
export GIT_SSH_COMMAND=${GIT_SSH_COMMAND:-ssh -o BatchMode=yes -o StrictHostKeyChecking=accept-new}

usage() {
    echo "用法：$(basename -- "$0") [-p|--protocol ssh|https]" >&2
    exit 2
}

protocol=ssh
while [[ $# -gt 0 ]]; do
    case $1 in
        -p | --protocol)
            [[ $# -ge 2 ]] || usage
            protocol=$2
            shift 2
            ;;
        -p=* | --protocol=*)
            protocol=${1#*=}
            shift
            ;;
        -h | --help) usage ;;
        *)
            echo "未知参数：$1" >&2
            usage
            ;;
    esac
done

case $protocol in
    ssh | https) ;;
    *)
        echo "protocol 只能是 ssh 或 https：$protocol" >&2
        usage
        ;;
esac

# 名称 | 上游仓库 | 分支 | 是否强制切到该分支
repos=(
    "siyuan|siyuan-note/siyuan|dev|1"
    "plugin-sample|siyuan-note/plugin-sample|main|0"
    "petal|siyuan-note/petal|main|0"
)

failed=0

for entry in "${repos[@]}"; do
    IFS='|' read -r name repo branch checkout <<<"$entry"
    path="$SCRIPT_DIR/$name"

    urls=("git@github.com:$repo.git" "https://github.com/$repo.git")
    [[ $protocol == https ]] && urls=("${urls[1]}")

    # 每次尝试的原始输出都留着，失败时一起打印，避免 HTTPS 回退的报错盖掉真正可修的 SSH 报错
    logs=()
    ok=0

    for url in "${urls[@]}"; do
        ok=1

        if [[ ! -e "$path/.git" ]]; then
            out=$(git clone -b "$branch" --tags "$url" "$path" 2>&1)
            code=$?
            logs+=("$out")
            ((code == 0)) || ok=0
        fi

        if ((ok)) && [[ $checkout == 1 ]]; then
            out=$(git -C "$path" checkout "$branch" 2>&1)
            code=$?
            logs+=("$out")
            ((code == 0)) || ok=0
        fi

        if ((ok)); then
            # 直接用 URL 拉取：不依赖 origin 的协议配置，SSH 失败时才能切到 HTTPS
            out=$(git -C "$path" pull --tags "$url" "$branch" 2>&1)
            code=$?
            logs+=("$out")
            ((code == 0)) || ok=0
        fi

        ((ok)) && break
    done

    if ((ok)); then
        echo "$name Complete"
    else
        failed=1
        echo "$name Failed"
        for line in "${logs[@]}"; do
            [[ -n $line ]] && printf '%s\n' "$line"
        done
    fi
done

((failed)) && exit 1
exit 0
