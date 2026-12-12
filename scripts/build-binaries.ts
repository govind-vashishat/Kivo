import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { $ } from "bun";
import pkg from "../package.json";

const targets = [
    { os: "darwin", cpu: "arm64", bunTarget: "bun-darwin-arm64" },
    { os: "darwin", cpu: "x64", bunTarget: "bun-darwin-x64-baseline" },
    { os: "linux", cpu: "x64", bunTarget: "bun-linux-x64-baseline" },
    { os: "linux", cpu: "arm64", bunTarget: "bun-linux-arm64" },
    { os: "win32", cpu: "x64", bunTarget: "bun-windows-x64-baseline" },
];

if (process.platform !== "darwin") {
    console.error("build:npm must run on macOS, to sign the darwin binaries (see top of file)");
    process.exit(1);
}

const scope = "@kivocodes";
const outDir = "dist/npm";

const shared = {
    version: pkg.version,
    license: pkg.license,
    author: pkg.author,
    homepage: pkg.homepage,
    repository: pkg.repository,
};

await rm(outDir, { recursive: true, force: true });

for (const target of targets) {
    const platform = `${target.os}-${target.cpu}`;
    const dir = join(outDir, platform);
    const binary = join(dir, "bin", target.os === "win32" ? "kivo.exe" : "kivo");

    console.log(`building ${platform}`);
    await $`bun build --compile --minify --target=${target.bunTarget} src/cli/index.ts --outfile ${binary}`.quiet();

    if (target.os === "darwin") {
        await $`codesign --sign - --force ${binary}`.quiet();
        await $`codesign --verify --strict ${binary}`.quiet();
    }

    await writeJson(join(dir, "package.json"), {
        name: `${scope}/${platform}`,
        description: `The Kivo binary for ${platform}. Installed automatically by the kivocodes package.`,
        ...shared,
        os: [target.os],
        cpu: [target.cpu],
        files: ["bin"],
    });
}

const mainDir = join(outDir, pkg.name);
await mkdir(join(mainDir, "bin"), { recursive: true });
await cp("bin/kivo.mjs", join(mainDir, "bin", "kivo.mjs"));
await cp("README.md", join(mainDir, "README.md"));
await cp("LICENSE", join(mainDir, "LICENSE"));

await writeJson(join(mainDir, "package.json"), {
    name: pkg.name,
    description: pkg.description,
    ...shared,
    bugs: pkg.bugs,
    keywords: pkg.keywords,
    type: pkg.type,
    bin: pkg.bin,
    files: ["bin", "README.md", "LICENSE"],
    engines: { node: pkg.engines.node },
    optionalDependencies: Object.fromEntries(
        targets.map((t) => [`${scope}/${t.os}-${t.cpu}`, pkg.version]),
    ),
});

console.log(`\ndone: ${targets.length + 1} packages for ${pkg.name}@${pkg.version} in ${outDir}/`);

async function writeJson(path: string, data: unknown) {
    await writeFile(path, `${JSON.stringify(data, null, 2)}\n`);
}
