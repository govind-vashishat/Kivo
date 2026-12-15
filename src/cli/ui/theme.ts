// Neutral. Greys by role, no accent colour: emphasis comes from brightness.
// Colour only in the logo (blue gradient) and in diffs and test results (green/red).
export const theme = {
    foreground: "#F4F4F3", // the user's prompt, headings
    strong: "#D4D4D2", // tool names, code, the agent's replies
    mute: "#A3A3A0", // tool arguments, secondary text
    faint: "#6B6B69", // hints, line numbers, comments in code
    mint: "#F4F4F3", // the accent, now off-white: ❯, dots, cursor, the "y" key (rename once settled)
    mintDeep: "#6B6B69", // a tool that is still running: dim until it finishes
    ink: "#0A0A0A", // text drawn on top of the accent
    key: "#262626", // background of the "n" key
    rule: "#232323", // lines above and below the input
    add: "#4CB782",
    del: "#EB5757",
    addBg: "#16241F",
    delBg: "#291819",
};
