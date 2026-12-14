import { getAvatarVariant, hashSeed } from "../lib/identity";

interface AvatarProps {
  address: string;
  size?: number;
}

const PALETTES: Array<{ bg: string; fg: string; accent: string }> = [
  { bg: "#1c2541", fg: "#5bc0be", accent: "#f4d35e" }, // deep navy / seafoam
  { bg: "#2b193d", fg: "#ff6b6b", accent: "#ffe66d" }, // plum / coral
  { bg: "#132a13", fg: "#90a955", accent: "#ecf39e" }, // forest / sage
  { bg: "#3d1308", fg: "#f46036", accent: "#ffd166" }, // terracotta / vermilion
  { bg: "#0b3954", fg: "#bfd7ea", accent: "#ff5a5f" }, // ocean / sky
  { bg: "#2d1e2f", fg: "#f7b32b", accent: "#fcf6b1" }, // aubergine / amber
  { bg: "#1a2634", fg: "#4ea8de", accent: "#80ffdb" }, // slate / cerulean
  { bg: "#3b1f2b", fg: "#db162f", accent: "#f8e9a1" }, // wine / crimson
  { bg: "#122620", fg: "#d6ad60", accent: "#f4ebd0" }, // emerald / gold
  { bg: "#231942", fg: "#be95c4", accent: "#e0b1cb" }, // indigo / lilac
  { bg: "#1f271b", fg: "#28afb0", accent: "#ee964b" }, // moss / teal
  { bg: "#331832", fg: "#d81e5b", accent: "#f0544f" }, // berry / magenta
];

/** Deterministic colored identicon from the address hash + user variant. */
export function Avatar({ address, size = 32 }: AvatarProps) {
  const seed = hashSeed(`${address.toLowerCase() || "payhold"}#${getAvatarVariant(address)}`);
  const palette = PALETTES[seed % PALETTES.length]!;
  const invert = ((seed >> 3) & 1) === 1;
  const bg = invert ? palette.fg : palette.bg;
  const fg = invert ? palette.bg : palette.fg;
  const accent = palette.accent;

  const cells: Array<{ x: number; y: number; isAccent: boolean }> = [];
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 3; x++) {
      const bit = (seed >> (x * 5 + y + 4)) & 1;
      if (bit) {
        const isAccent = ((seed >> (x + y + 1)) & 3) === 0;
        cells.push({ x, y, isAccent });
        if (x < 2) cells.push({ x: 4 - x, y, isAccent });
      }
    }
  }

  return (
    <svg
      className="avatar"
      width={size}
      height={size}
      viewBox="0 0 5 5"
      role="img"
      aria-label={`Generated avatar for ${address}`}
    >
      <rect width="5" height="5" fill={bg} />
      {cells.map((cell) => (
        <rect
          key={`${cell.x}-${cell.y}`}
          x={cell.x}
          y={cell.y}
          width="1"
          height="1"
          fill={cell.isAccent ? accent : fg}
        />
      ))}
    </svg>
  );
}
