#!/usr/bin/env node

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { constants } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const isWindows = process.platform === "win32";
const platform = `${process.platform}-${process.arch}`;
const platformPackage = `@kivocodes/${platform}`;
const args = process.argv.slice(2);

const binary = findBinary();
if (binary) {
    run(binary, args);
}

const entry = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "cli", "index.ts");
if (existsSync(entry)) {
    if (!hasBun()) {
        console.error(`
 Running kivo from source needs Bun, which wasn't found on this machine.

 Install it:
   curl -fsSL https://bun.sh/install | bash        # macOS / Linux
   powershell -c "irm bun.sh/install.ps1 | iex"    # Windows
`);
        process.exit(1);
    }
    run("bun", ["run", entry, ...args], isWindows);
}

console.error(`
 kivo couldn't find its binary for this machine (${platform}).

 The binary comes in the package ${platformPackage}, which npm installs
 automatically, unless optional dependencies were skipped
 (--omit=optional or --no-optional). Reinstall without those flags:

   npm install -g kivocodes

 Prebuilt binaries exist for macOS (arm64, x64), Linux (x64, arm64) and
 Windows (x64). On anything else, run Kivo from source with Bun:
   https://github.com/govind-vashishat/Kivo#from-source
`);
process.exit(1);

function findBinary() {
    try {
        const require = createRequire(import.meta.url);
        const manifest = require.resolve(`${platformPackage}/package.json`);
        return join(dirname(manifest), "bin", isWindows ? "kivo.exe" : "kivo");
    } catch {
        return null;
    }
}

function hasBun() {
    const probe = spawnSync("bun", ["--version"], { stdio: "ignore", shell: isWindows });
    return !probe.error && probe.status === 0;
}

function run(command, commandArgs, shell = false) {
    const result = spawnSync(command, commandArgs, { stdio: "inherit", shell });
    if (result.error) {
        console.error(` kivo failed to start ${command}: ${result.error.message}`);
        process.exit(1);
    }
    if (result.signal) {
        reportSignal(result.signal);
        process.exit(128 + (constants.signals[result.signal] ?? 0));
    }
    process.exit(result.status ?? 1);
}

function reportSignal(signal) {
    if (signal === "SIGINT" || signal === "SIGTERM") return;
    console.error(`\n kivo was stopped by ${signal}.`);
    if (signal === "SIGKILL" && process.platform === "darwin") {
        console.error(` On macOS this usually means the binary's code signature is invalid.
 Please report it: https://github.com/govind-vashishat/Kivo/issues`);
    }
}
