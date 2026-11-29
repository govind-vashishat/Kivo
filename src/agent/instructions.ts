import { join } from "node:path";

export async function loadInstructions(cwd: string): Promise<string | null> {
    try {
        const text = (await Bun.file(join(cwd, "AGENTS.md")).text()).trim();
        return text || null;
    } catch {
        return null;
    }
}
