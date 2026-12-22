import { Box, Text } from "ink";
import pkg from "../../../package.json";
import { COLORS, MARK } from "./logo";
import { theme } from "./theme";

// "▀" draws two pixels per cell: top half in the text colour, bottom half in the background.
function Cell({ top, bottom }: { top?: string; bottom?: string }) {
    if (!top && !bottom) return <Text> </Text>;
    if (!top) return <Text color={bottom}>▄</Text>;
    return (
        <Text color={top} backgroundColor={bottom}>
            ▀
        </Text>
    );
}

function Mark() {
    const rows = MARK.length % 2 ? [...MARK, ".".repeat(MARK[0]?.length ?? 0)] : MARK;
    const lines: [string, string][] = [];
    for (let y = 0; y < rows.length; y += 2) lines.push([rows[y] ?? "", rows[y + 1] ?? ""]);

    return (
        <Box flexDirection="column">
            {lines.map(([top, bottom], y) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed grid, never reorders
                <Text key={y}>
                    {[...top].map((pixel, x) => (
                        // biome-ignore lint/suspicious/noArrayIndexKey: fixed grid, never reorders
                        <Cell key={x} top={COLORS[pixel]} bottom={COLORS[bottom[x] ?? "."]} />
                    ))}
                </Text>
            ))}
        </Box>
    );
}

export function Banner() {
    const home = process.env.HOME ?? "";
    const cwd =
        home && process.cwd().startsWith(home)
            ? `~${process.cwd().slice(home.length)}`
            : process.cwd();

    return (
        <Box marginTop={1} marginBottom={1} gap={3} alignItems="center">
            <Mark />
            <Box
                flexDirection="column"
                borderStyle="single"
                borderColor={theme.rule}
                borderTop={false}
                borderBottom={false}
                borderRight={false}
                paddingLeft={3}
            >
                <Text>
                    <Text color={theme.foreground} bold>
                        Kivo
                    </Text>
                    <Text color={theme.faint}> v{pkg.version}</Text>
                </Text>
                <Text color={theme.mute}>a terminal coding agent</Text>
                <Text color={theme.faint}>{cwd}</Text>
                <Text>
                    <Text color={theme.foreground}>/help</Text>
                    <Text color={theme.faint}> for commands · </Text>
                    <Text color={theme.foreground}>ctrl-c</Text>
                    <Text color={theme.faint}> to quit</Text>
                </Text>
            </Box>
        </Box>
    );
}
