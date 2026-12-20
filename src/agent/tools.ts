import { existsSync, realpathSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { tool } from "ai";
import z from "zod";
import { isReadOnlyCommand } from "./readonly";

const filePath = z.string().describe("Path relative to the project folder, e.g. src/index.ts");

//Tool schemas -
export const toolDefinitions = {
    read_file: tool({
        description: "Read the full contents of a file at the given path.",
        inputSchema: z.object({
            path: filePath,
        }),
    }),

    write_file: tool({
        description:
            "Create a file or overwrite it entirely. Use for new files; prefer edit_file for existing ones.",
        inputSchema: z.object({
            path: filePath,
            content: z.string(),
        }),
    }),

    edit_file: tool({
        description:
            "Replace an exact snippet in an existing file. old_text must appear exactly once. Cheaper and safer than rewriting the whole file.",
        inputSchema: z.object({
            path: filePath,
            old_text: z
                .string()
                .describe(
                    "Exact text to replace, including whitespace and indentation. Must appear exactly once in the file.",
                ),
            new_text: z.string().describe("Text to replace it with"),
        }),
    }),

    run_bash: tool({
        description:
            "Run a shell command in the working directory (e.g. to run tests). Returns stdout, stderr, and exit code.",
        inputSchema: z.object({
            command: z.string().describe("Shell command to run, e.g. 'node test.js'"),
        }),
    }),
};

export type ToolName = keyof typeof toolDefinitions;

export const COMMAND_TIMEOUT_MINUTES = 5;
const MAX_STREAM_CHARS = 20_000;

function projectPath(cwd: string, path: string): string | null {
    const full = resolve(cwd, path);
    const roots = [resolve(cwd), realpathSync(cwd)];
    return roots.some((root) => isInside(root, full)) ? full : null;
}

function isInside(root: string, full: string): boolean {
    const rel = relative(root, full);
    return !(rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel));
}

function outsideProject(path: string) {
    return {
        output: `${path} is outside the project folder. Use a path relative to the project folder, e.g. src/index.ts.`,
        isError: true,
    };
}

//Tool executor -
export async function executeTool(name: ToolName, input: any, cwd: string) {
    try {
        switch (name) {
            case "read_file": {
                const path = projectPath(cwd, input.path);
                if (!path) return outsideProject(input.path);
                const content = await Bun.file(path).text();
                return { output: content, isError: false };
            }

            case "write_file": {
                const path = projectPath(cwd, input.path);
                if (!path) return outsideProject(input.path);
                await Bun.write(path, input.content);
                return { output: `Wrote ${input.path}`, isError: false };
            }

            case "edit_file": {
                const path = projectPath(cwd, input.path);
                if (!path) return outsideProject(input.path);
                const original = await Bun.file(path).text();

                const count = original.split(input.old_text).length - 1;
                if (count === 0)
                    return { output: `old_text not found in ${input.path}`, isError: true };
                if (count > 1)
                    return {
                        output: `old_text matches ${count} times — must be unique. Add surrounding context.`,
                        isError: true,
                    };

                const updated = original.replace(input.old_text, input.new_text);
                await Bun.write(path, updated);
                return { output: `Edited ${input.path}`, isError: false };
            }

            case "run_bash": {
                const { out, err, exitCode, timedOut } = await runCommand(input.command, cwd);
                const note = timedOut
                    ? `\n(stopped after ${COMMAND_TIMEOUT_MINUTES} minutes: the command did not finish. It may be waiting for input or running forever, like a dev server.)`
                    : "";
                const body = `stdout:\n${capOutput(out)}\nstderr:\n${capOutput(err)}${note}\n(exit code ${exitCode})`;

                return { output: body, isError: timedOut || exitCode !== 0 };
            }

            default: {
                return { output: `Unknown tool: ${name}`, isError: true };
            }
        }
    } catch (err: any) {
        return { output: String(err?.message ?? err), isError: true };
    }
}

function capOutput(text: string): string {
    if (text.length <= MAX_STREAM_CHARS) return text;
    const half = MAX_STREAM_CHARS / 2;
    const cut = text.length - MAX_STREAM_CHARS;
    return `${text.slice(0, half)}\n[... ${cut} characters cut. Narrow the command, e.g. with | head or grep ...]\n${text.slice(-half)}`;
}

const isWindows = process.platform === "win32";

function findBash(): string | undefined {
    if (!isWindows) return "bash";
    const git = Bun.which("git");
    const candidates = [
        git && join(dirname(git), "..", "bin", "bash.exe"),
        join(process.env.ProgramFiles ?? "C:\\Program Files", "Git", "bin", "bash.exe"),
    ];
    return candidates.find((p) => p && existsSync(p)) || undefined;
}

const bash = findBash();

function stopProcessTree(pid: number) {
    try {
        if (isWindows) Bun.spawnSync(["taskkill", "/T", "/F", "/PID", String(pid)]);
        else process.kill(-pid, "SIGKILL");
    } catch {}
}

async function runCommand(command: string, cwd: string) {
    if (!bash) {
        throw new Error(
            "run_bash needs bash. Install Git for Windows (it includes Git Bash), then restart Kivo. Until then, only read_file, write_file and edit_file work.",
        );
    }

    const proc = Bun.spawn([bash, "-c", command], {
        cwd,
        stdin: "ignore",
        stdout: "pipe",
        stderr: "pipe",
        detached: !isWindows,
        env: { ...process.env, CI: "1", npm_config_yes: "true", NO_COLOR: "1" },
    });

    let timedOut = false;
    const timer = setTimeout(() => {
        timedOut = true;
        stopProcessTree(proc.pid);
    }, COMMAND_TIMEOUT_MINUTES * 60_000);

    const [out, err, exitCode] = await Promise.all([
        new Response(proc.stdout).text(),
        new Response(proc.stderr).text(),
        proc.exited,
    ]);
    clearTimeout(timer);

    return { out, err, exitCode, timedOut };
}

// What a tool is about to change, so the UI can show it and ask first
export interface ApprovalRequest {
    tool: ToolName;
    path?: string;
    before?: string;
    after?: string;
    command?: string;
}

export async function describeChange(
    name: ToolName,
    input: any,
    cwd: string,
): Promise<ApprovalRequest | null> {
    switch (name) {
        case "write_file": {
            const path = projectPath(cwd, input.path);
            if (!path) return null;
            const file = Bun.file(path);
            const before = (await file.exists()) ? await file.text() : "";
            return { tool: name, path: input.path, before, after: input.content };
        }

        case "edit_file": {
            const path = projectPath(cwd, input.path);
            if (!path) return null;
            const file = Bun.file(path);
            if (!(await file.exists())) return null;

            const before = await file.text();
            if (before.split(input.old_text).length - 1 !== 1) return null;
            return {
                tool: name,
                path: input.path,
                before,
                after: before.replace(input.old_text, input.new_text),
            };
        }

        case "run_bash":
            if (isReadOnlyCommand(input.command)) return null;
            return { tool: name, command: input.command };

        default:
            return null;
    }
}
