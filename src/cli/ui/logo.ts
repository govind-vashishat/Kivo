// Banner pixel art: each letter is a colour in COLORS, "." is empty.
// 12 rows for 14 columns because terminal cells are taller than two square pixels.
export const MARK = [
    "aabbccdde.....",
    "abbccdeef.....",
    "bbccdeeff.....",
    "bccd..........",
    "cdde......gggg",
    "ddef......gggg",
    "deff......gggg",
    "efff......gghh",
    "..........ghhh",
    ".....ggggghhhh",
    ".....gggghhhhh",
    ".....ggghhhhhh",
];

export const COLORS: Record<string, string | undefined> = {
    a: "#FBFBFC",
    b: "#F6F6F8",
    c: "#F1F2F4",
    d: "#EDEEF1",
    e: "#E9EBEE",
    f: "#E5E7EB",
    g: "#CBCED4",
    h: "#BABEC6",
};
