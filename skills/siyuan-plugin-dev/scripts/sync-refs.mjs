#!/usr/bin/env node
// 探测或按需同步思源插件开发上游参考仓库（siyuan / plugin-sample / petal）。
//
// 用法：
//   node scripts/sync-refs.mjs --locate [--dir <目录>]
//       只读探测本机已有的上游参考目录：
//       - 显式传入 --dir 时仅检查该目录；
//       - 否则按优先级检查：SIYUAN_PLUGIN_DEV_REFS -> ./siyuan-plugin-dev-refs ->
//         ../siyuan-plugin-dev-refs -> ..（仅只读发现并列克隆）-> . ->
//         ~/.cache/siyuan-plugin-dev-refs
//
//   node scripts/sync-refs.mjs [--dir <目录>] [--protocol ssh|https] [--shallow] [--repos a,b]
//       将缺失的上游仓库 clone 到目标目录，已存在的以 --ff-only 拉取更新；默认先试 SSH，
//       网络/远程失败自动回退 HTTPS。同步目标只落在显式 --dir、SIYUAN_PLUGIN_DEV_REFS、
//       包含 skills/siyuan-plugin-dev/SKILL.md 的参考仓库目录或 ~/.cache/siyuan-plugin-dev-refs，
//       绝不写入通用父目录（..）。仅在用户同意后执行同步。
import {execFileSync} from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ALL_REPOS = [
    {name: "siyuan", repo: "siyuan-note/siyuan", branch: "dev", checkout: true},
    {name: "plugin-sample", repo: "siyuan-note/plugin-sample", branch: "main", checkout: false},
    {name: "petal", repo: "siyuan-note/petal", branch: "main", checkout: false},
];

const DEFAULT_CACHE_DIR = path.join(os.homedir(), ".cache", "siyuan-plugin-dev-refs");
const GIT_MAX_BUFFER = 16 * 1024 * 1024;
const LOCAL_PULL_ERROR = /(?:not possible to fast-forward|would be overwritten by (?:merge|checkout)|local changes|cannot pull with rebase|unmerged files|merge_head exists)/i;

function printUsage() {
    console.log([
        "用法：",
        "  node scripts/sync-refs.mjs --locate [--dir <目录>]",
        "  node scripts/sync-refs.mjs [--dir <目录>] [--protocol ssh|https] [--shallow] [--repos siyuan,plugin-sample,petal]",
        "",
        "选项：",
        "  --locate                 只读探测本机已有的上游参考仓库目录并输出 JSON",
        "  --dir <目录>             显式指定参考仓库根目录（--locate 时仅检查该目录）",
        "  --protocol <ssh|https>   拉取协议（默认 ssh，失败自动回退 https）",
        "  --shallow                仅克隆最新一层提交（--depth 1），节省时间与空间",
        "  --repos <列表>           仅同步指定仓库，逗号分隔（可选：siyuan,plugin-sample,petal）",
        "  -h, --help               显示帮助",
    ].join("\n"));
}

function readOptionValue(argv, index, flag, inlineValue) {
    if (inlineValue !== undefined) {
        const value = inlineValue.trim();
        if (!value) {
            console.error(`${flag} 不能为空`);
            process.exit(2);
        }
        return {value, nextIndex: index};
    }
    const next = argv[index + 1];
    if (!next || next.startsWith("-")) {
        console.error(`${flag} 缺少参数值`);
        process.exit(2);
    }
    return {value: next.trim(), nextIndex: index + 1};
}

function parseArgs(argv) {
    const opts = {
        locate: false,
        dir: "",
        protocol: "ssh",
        shallow: false,
        repos: ALL_REPOS.map((item) => item.name),
    };
    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i];
        if (arg === "-h" || arg === "--help") {
            printUsage();
            process.exit(0);
        } else if (arg === "--locate") {
            opts.locate = true;
        } else if (arg === "--shallow") {
            opts.shallow = true;
        } else if (arg === "--dir" || arg.startsWith("--dir=")) {
            const inline = arg.startsWith("--dir=") ? arg.slice("--dir=".length) : undefined;
            const parsed = readOptionValue(argv, i, "--dir", inline);
            opts.dir = parsed.value;
            i = parsed.nextIndex;
        } else if (arg === "-p" || arg === "--protocol" || arg.startsWith("--protocol=")) {
            const flag = arg === "-p" ? "-p" : "--protocol";
            const inline = arg.startsWith("--protocol=") ? arg.slice("--protocol=".length) : undefined;
            const parsed = readOptionValue(argv, i, flag, inline);
            opts.protocol = parsed.value;
            i = parsed.nextIndex;
        } else if (arg === "--repos" || arg.startsWith("--repos=")) {
            const inline = arg.startsWith("--repos=") ? arg.slice("--repos=".length) : undefined;
            const parsed = readOptionValue(argv, i, "--repos", inline);
            opts.repos = parsed.value.split(",").map((s) => s.trim()).filter(Boolean);
            i = parsed.nextIndex;
        } else {
            console.error(`未知参数：${arg}`);
            process.exit(2);
        }
    }
    if (opts.protocol !== "ssh" && opts.protocol !== "https") {
        console.error(`protocol 只能是 ssh 或 https：${opts.protocol}`);
        process.exit(2);
    }
    const validNames = new Set(ALL_REPOS.map((item) => item.name));
    for (const name of opts.repos) {
        if (!validNames.has(name)) {
            console.error(`未知仓库名：${name}（可选：${[...validNames].join(", ")}）`);
            process.exit(2);
        }
    }
    if (opts.repos.length === 0) {
        console.error("--repos 不能为空");
        process.exit(2);
    }
    return opts;
}

function isRefRepoRoot(dir) {
    return fs.existsSync(path.join(dir, "skills", "siyuan-plugin-dev", "SKILL.md"));
}

function inspectDir(dir) {
    const repos = {};
    let readyCount = 0;
    for (const {name} of ALL_REPOS) {
        const repoDir = path.join(dir, name);
        const ready = fs.existsSync(path.join(repoDir, ".git"));
        repos[name] = {path: repoDir, ready};
        if (ready) {
            readyCount++;
        }
    }
    return {
        dir,
        exists: fs.existsSync(dir),
        readyCount,
        allReady: readyCount === ALL_REPOS.length,
        repos,
    };
}

function dedupeDirs(dirs) {
    const seen = new Set();
    const deduped = [];
    for (const dir of dirs) {
        const resolved = path.resolve(dir);
        const key = process.platform === "win32" ? resolved.toLowerCase() : resolved;
        if (!seen.has(key)) {
            seen.add(key);
            deduped.push(resolved);
        }
    }
    return deduped;
}

function locateCandidateDirs() {
    const raw = [];
    const envDir = process.env.SIYUAN_PLUGIN_DEV_REFS?.trim();
    if (envDir) {
        raw.push(envDir);
    }
    const cwd = process.cwd();
    raw.push(path.join(cwd, "siyuan-plugin-dev-refs"));
    raw.push(path.join(cwd, "..", "siyuan-plugin-dev-refs"));
    // 仅在 --locate 只读探测中检查父目录并列克隆，不用于默认同步写入目标
    raw.push(path.join(cwd, ".."));
    raw.push(cwd);
    raw.push(DEFAULT_CACHE_DIR);
    return dedupeDirs(raw);
}

function locateBest(explicitDir) {
    // 显式传入 --dir 时只检查该目录，不静默回退到其他路径
    if (explicitDir) {
        const inspected = inspectDir(path.resolve(explicitDir));
        return {found: inspected.readyCount > 0, ...inspected, defaultCacheDir: DEFAULT_CACHE_DIR};
    }

    const inspections = locateCandidateDirs().map((dir) => inspectDir(dir));
    const bestWithRepos = inspections.find((item) => item.readyCount > 0);
    if (bestWithRepos) {
        return {found: true, ...bestWithRepos, defaultCacheDir: DEFAULT_CACHE_DIR};
    }

    const envDir = process.env.SIYUAN_PLUGIN_DEV_REFS?.trim();
    if (envDir) {
        const inspected = inspectDir(path.resolve(envDir));
        return {found: false, ...inspected, defaultCacheDir: DEFAULT_CACHE_DIR};
    }

    const refRepoRoot = inspections.find((item) => isRefRepoRoot(item.dir));
    if (refRepoRoot) {
        return {found: false, ...refRepoRoot, defaultCacheDir: DEFAULT_CACHE_DIR};
    }

    const fallback = inspectDir(DEFAULT_CACHE_DIR);
    return {found: false, ...fallback, defaultCacheDir: DEFAULT_CACHE_DIR};
}

function resolveSyncRoot(explicitDir) {
    if (explicitDir) {
        return path.resolve(explicitDir);
    }
    const envDir = process.env.SIYUAN_PLUGIN_DEV_REFS?.trim();
    if (envDir) {
        return path.resolve(envDir);
    }
    const cwd = process.cwd();
    const dedicatedCandidates = dedupeDirs([
        cwd,
        path.join(cwd, "siyuan-plugin-dev-refs"),
        path.join(cwd, "..", "siyuan-plugin-dev-refs"),
    ]);
    const refRepo = dedicatedCandidates.find((dir) => isRefRepoRoot(dir));
    if (refRepo) {
        return refRepo;
    }
    return DEFAULT_CACHE_DIR;
}

function runGit(args) {
    try {
        const stdout = execFileSync("git", args, {
            encoding: "utf8",
            maxBuffer: GIT_MAX_BUFFER,
            stdio: ["ignore", "pipe", "pipe"],
            env: {
                ...process.env,
                GIT_TERMINAL_PROMPT: "0",
                GIT_SSH_COMMAND: process.env.GIT_SSH_COMMAND
                    || "ssh -o BatchMode=yes -o StrictHostKeyChecking=accept-new",
            },
        });
        return {ok: true, output: stdout.trim()};
    } catch (error) {
        const out = [error.stdout, error.stderr, error.message]
            .map((part) => (typeof part === "string" ? part.trim() : ""))
            .filter(Boolean)
            .join("\n");
        return {ok: false, output: out};
    }
}

function isShallowRepo(repoPath) {
    const res = runGit(["-C", repoPath, "rev-parse", "--is-shallow-repository"]);
    return res.ok && res.output.trim() === "true";
}

const opts = parseArgs(process.argv.slice(2));

if (opts.locate) {
    console.log(JSON.stringify(locateBest(opts.dir), null, 2));
    process.exit(0);
}

const targetRoot = resolveSyncRoot(opts.dir);
fs.mkdirSync(targetRoot, {recursive: true});

const selectedRepos = ALL_REPOS.filter((item) => opts.repos.includes(item.name));
let failed = false;

console.log(`Target directory: ${targetRoot}`);

for (const item of selectedRepos) {
    const repoPath = path.join(targetRoot, item.name);
    const urls = opts.protocol === "https"
        ? [`https://github.com/${item.repo}.git`]
        : [`git@github.com:${item.repo}.git`, `https://github.com/${item.repo}.git`];

    console.log(`Syncing ${item.name}...`);

    const logs = [];
    let ok = false;
    const exists = fs.existsSync(path.join(repoPath, ".git"));

    if (exists) {
        let localReady = true;
        if (item.checkout) {
            // checkout 属于纯本地操作，失败时直接中止，不做无意义的 SSH -> HTTPS 重试
            const res = runGit(["-C", repoPath, "checkout", item.branch]);
            if (res.output) {
                logs.push(res.output);
            }
            localReady = res.ok;
        }

        if (localReady) {
            const shallow = isShallowRepo(repoPath);
            for (const url of urls) {
                // 拆成 fetch + merge，而不是 git pull：pull 无法强制覆盖已被上游重打的同名标签
                const fetchArgs = ["-C", repoPath, "fetch", "--force"];
                if (opts.shallow) {
                    fetchArgs.push("--depth", "1");
                } else {
                    if (shallow) {
                        fetchArgs.push("--unshallow");
                    }
                    // --force 让本地标签始终以远端为准（上游会重打同名标签）
                    fetchArgs.push("--tags");
                }
                fetchArgs.push(url, item.branch);
                const fetched = runGit(fetchArgs);
                if (fetched.output) {
                    logs.push(fetched.output);
                }
                if (!fetched.ok) {
                    // 非网络类本地冲突/不可快进错误直接中止，避免 HTTPS 重复失败
                    if (LOCAL_PULL_ERROR.test(fetched.output)) {
                        break;
                    }
                    continue;
                }
                const merged = runGit(["-C", repoPath, "merge", "--ff-only", "FETCH_HEAD"]);
                if (merged.output) {
                    logs.push(merged.output);
                }
                if (merged.ok) {
                    ok = true;
                    break;
                }
                // 不可快进属于本地状态问题，换协议重试没有意义
                break;
            }
        }
    } else {
        for (const url of urls) {
            const cloneArgs = ["clone", "-b", item.branch];
            if (opts.shallow) {
                cloneArgs.push("--depth", "1");
            }
            cloneArgs.push(url, repoPath);
            const res = runGit(cloneArgs);
            if (res.output) {
                logs.push(res.output);
            }
            if (res.ok) {
                ok = true;
                break;
            }
        }
    }

    if (ok) {
        console.log(`${item.name} Complete`);
    } else {
        failed = true;
        console.error(`${item.name} Failed`);
        if (logs.length > 0) {
            console.error(logs.join("\n"));
        }
    }
}

if (failed) {
    process.exit(1);
}
