import type { LucideIcon } from "lucide-react";

export type TileColor = "blue" | "indigo" | "violet" | "pink" | "red" | "orange" | "amber" | "brown" | "green" | "teal" | "gray" | "black" | "yellow";

/** Ícone branco sobre um quadrado colorido. */
export function IconTile({ icon: Icon, color, size = 20 }: { icon: LucideIcon; color: TileColor; size?: number }) {
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center ${color === "yellow" ? "text-[#1c1d22]" : "text-white"}`} style={{ width: size, height: size, borderRadius: size * 0.28, background: `var(--tile-${color})` }}>
      <Icon size={Math.round(size * 0.64)} strokeWidth={2.3} />
    </span>
  );
}
