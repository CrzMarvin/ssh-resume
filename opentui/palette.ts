/**
 * Dual sheet: dark (default) and light. Same four roles, same blue pen.
 * Component code names roles, never extra hexes. Accent stays out of
 * the avatar quantizer so the 1D focus brackets keep the pen.
 */
export type ThemeName = "dark" | "light"

export type Palette = {
  paper: string
  ink: string
  muted: string
  accent: string
}

export const DEFAULT_THEME: ThemeName = "dark"

export const themes = {
  dark: {
    paper: "#111111",
    ink: "#cfc6b8",
    muted: "#4e4e4e",
    accent: "#2f8bff",
  },
  light: {
    paper: "#f4f1ea",
    ink: "#1a1916",
    muted: "#8f8a80",
    accent: "#2f8bff",
  },
} as const satisfies Record<ThemeName, Palette>

/** Default sheet — dark. Prefer `themes[name]` when the session can toggle. */
export const C = themes.dark

export function hexRgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Posterize set for the avatar — paper / ink / muted only. */
export function inksFor(p: Palette) {
  return {
    paper: hexRgb(p.paper),
    ink: hexRgb(p.ink),
    muted: hexRgb(p.muted),
  } as const
}

export const INKS = inksFor(themes.dark)
