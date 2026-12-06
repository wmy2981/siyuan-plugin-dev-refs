#!/usr/bin/env node
// 探测或按需同步思源插件开发上游参考仓库（siyuan / plugin-sample / petal）。
//
// 用法：
//   node scripts/sync-refs.mjs --locate [--dir <目录>]
//       只读探测本机已有的上游参考目录，按优先级检查：
//       1. --dir 参数
//       2. 环境变量 SIYUAN_PLUGIN_DEV_REFS
//       3. 当前工作目录及其同级目录 ../siyuan-plugin-dev-refs
//       4. 默认用户缓存目录 ~/.cache/siyuan-plugin-dev-refs
//
//   node scripts/sync-refs.mjs [--dir <目录>] [--protocol ssh|https] [--shallow] [--repos a,b]
//       将缺失的上游仓库 clone 到目标目录（默认优先复用已探测到的目录，否则写入
//       ~/.cache/siyuan-plugin-dev-refs），已存在的带 tag 拉取更新；默认先试 SSH，
//       失败自动回退 HTTPS。仅在用户同意后执行同步。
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

function printUsage() {
    console.log([
        "用法：",
        "  node scripts/sync-refs.mjs --locate [--dir <目录>]",
        "  node scripts/sync-refs.mjs [--dir <目录>] [--protocol ssh|https] [--shallow] [--repos siyuan,plugin-sample,petal]",
        "",
        "选项：",
        "  --locate                 只读探测本机已有的上游参考仓库目录并输出 JSON",
        "  --dir <目录>             显式指定参考仓库根目录",
        "  --protocol <ssh|https>   拉取协议（默认 ssh，失败自动回退 https）",
        "  --shallow                仅克隆最新一层提交（--depth 1），节省时间与空间",
        "  --repos <列表>           仅同步指定仓库，逗号分隔（可选：siyuan,plugin-sample,petal）",
        "  -h, --help               显示帮助",
    ].join("\n"));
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
        } else if (arg === "--dir" && argv[i + 1]) {
            opts.dir = argv[++i];
        } else if (arg.startsWith("--dir=")) {
            opts.dir = arg.slice("--dir=".length);
        } else if ((arg === "-p" || arg === "--protocol") && argv[i + 1]) {
            opts.protocol = argv[++i];
        } else if (arg.startsWith("--protocol=")) {
            opts.protocol = arg.slice("--protocol=".length);
        } else if (arg === "--repos" && argv[i + 1]) {
            opts.repos = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
        } else if (arg.startsWith("--repos=")) {
            opts.repos = arg.slice("--repos=".length).split(",").map((s) => s.trim()).filter(Boolean);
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

function candidateDirs(explicitDir) {
    const raw = [];
    if (explicitDir) {
        raw.push(path.resolve(explicitDir));
    }
    if (process.env.SIYUAN_PLUGIN_DEV_REFS) {
        raw.push(path.resolve(process.env.SIYUAN_PLUGIN_DEV_REFS));
    }
    const cwd = process.cwd();
    raw.push(path.resolve(cwd, "siyuan-plugin-dev-refs"));
    raw.push(path.resolve(cwd, "..", "siyuan-plugin-dev-refs"));
    raw.push(path.resolve(cwd, ".."));
    raw.push(path.resolve(cwd));
    raw.push(path.resolve(DEFAULT_CACHE_DIR));

    const seen = new Set();
    const deduped = [];
    for (const dir of raw) {
        const key = process.platform === "win32" ? dir.toLowerCase() : dir;
        if (!seen.has(key)) {
            seen.add(key);
            deduped.push(dir);
        }
    }
    return deduped;
}

function locateBest(explicitDir) {
    const inspections = candidateDirs(explicitDir).map((dir) => inspectDir(dir));
    // 优先命中已有任意上游仓库克隆的目录；若都没有，检查是否已有 RunMe.ps1/RunMe.sh（即参考仓库根目录）
    const bestWithRepos = inspections.find((item) => item.readyCount > 0);
    if (bestWithRepos) {
        return {found: true, ...bestWithRepos, defaultCacheDir: DEFAULT_CACHE_DIR};
    }
    const refRepoRoot = inspections.find((item) => (
        fs.existsSync(path.join(item.dir, "RunMe.ps1")) && fs.existsSync(path.join(item.dir, "RunMe.sh"))
    ));
    if (refRepoRoot) {
        return {found: false, ...refRepoRoot, defaultCacheDir: DEFAULT_CACHE_DIR};
    }
    return {
        found: false,
        dir: explicitDir ? path.resolve(explicitDir) : DEFAULT_CACHE_DIR,
        exists: fs.existsSync(explicitDir ? path.resolve(explicitDir) : DEFAULT_CACHE_DIR),
        readyCount: 0,
        allReady: false,
        repos: inspectDir(explicitDir ? path.resolve(explicitDir) : DEFAULT_CACHE_DIR).repos,
        defaultCacheDir: DEFAULT_CACHE_DIR,
    };
}

function runGit(args) {
    try {
        const stdout = execFileSync("git", args, {
            encoding: "utf8",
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

const opts = parseArgs(process.argv.slice(2));

if (opts.locate) {
    console.log(JSON.stringify(locateBest(opts.dir), null, 2));
    process.exit(0);
}

const targetRoot = opts.dir
    ? path.resolve(opts.dir)
    : locateBest("").dir;
fs.mkdirSync(targetRoot, {recursive: true});

const selectedRepos = ALL_REPOS.filter((item) => opts.repos.includes(item.name));
let failed = false;

console.log(`Target directory: ${targetRoot}`);

for (const item of selectedRepos) {
    const repoPath = path.join(targetRoot, item.name);
    const urls = opts.protocol === "https"
        ? [`https://github.com/${item.repo}.git`]
        : [`git@github.com:${item.repo}.git`, `https://github.com/${item.repo}.git`];

    const logs = [];
    let ok = false;

    for (const url of urls) {
        ok = true;

        let freshlyCloned = false;
        if (!fs.existsSync(path.join(repoPath, ".git"))) {
            const cloneArgs = ["clone", "-b", item.branch];
            if (opts.shallow) {
                cloneArgs.push("--depth", "1");
            } else {
                cloneArgs.push("--tags");
            }
            cloneArgs.push(url, repoPath);
            const res = runGit(cloneArgs);
            if (res.output) {
                logs.push(res.output);
            }
            ok = res.ok;
            freshlyCloned = res.ok;
        }

        if (ok && !freshlyCloned && item.checkout) {
            const res = runGit(["-C", repoPath, "checkout", item.branch]);
            if (res.output) {
                logs.push(res.output);
            }
            ok = res.ok;
        }

        if (ok && !freshlyCloned) {
            const pullArgs = ["-C", repoPath, "pull"];
            if (opts.shallow) {
                pullArgs.push("--depth", "1");
            } else {
                pullArgs.push("--tags");
            }
            pullArgs.push(url, item.branch);
            const res = runGit(pullArgs);
            if (res.output) {
                logs.push(res.output);
            }
            ok = res.ok;
        }

        if (ok) {
            break;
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
