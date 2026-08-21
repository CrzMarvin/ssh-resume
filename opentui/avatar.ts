/**
 * Half-block avatar renderer, quantized to the active sheet's inks.
 *
 * Decodes assets/avatar.png (pngjs, pure JS) and renders it with ▀
 * (U+2580 upper-half-block): each cell is two stacked pixels, fg = top,
 * bg = bottom. Every sample is snapped to paper / ink / muted — never
 * accent, so the [ ] focus keeps the pen.
 *
 * The PNG is decoded once. Renders are cached per (theme, size).
 */
import { readFileSync } from "node:fs"
import { PNG } from "pngjs"
import { RGBA, StyledText, type TextChunk } from "@opentui/core"
import { inksFor, themes, type ThemeName } from "./palette"

type Pixels = { width: number; height: number; data: Buffer }
type Rgb = readonly [number, number, number]

let source: Pixels | null | undefined
const cache = new Map<string, StyledText[]>()

function loadSource(): Pixels | null {
  if (source !== undefined) return source
  try {
    const png = PNG.sync.read(readFileSync(`${import.meta.dir}/assets/avatar.png`))
    source = { width: png.width, height: png.height, data: png.data }
  } catch {
    source = null
  }
  return source
}

function nearestInk(palette: readonly Rgb[], r: number, g: number, b: number): Rgb {
  let best: Rgb = palette[0]!
  let bestD = Infinity
  for (const ink of palette) {
    const d =
      (r - ink[0]) * (r - ink[0]) +
      (g - ink[1]) * (g - ink[1]) +
      (b - ink[2]) * (b - ink[2])
    if (d < bestD) {
      bestD = d
      best = ink
    }
  }
  return best
}

function rgbaAt(px: Uint8Array, offset: number): RGBA {
  return RGBA.fromInts(px[offset]!, px[offset + 1]!, px[offset + 2]!)
}

function boxSample(
  src: Pixels,
  targetW: number,
  targetH: number,
  blend: Rgb,
  palette: readonly Rgb[],
): Uint8Array {
  const out = new Uint8Array(targetW * targetH * 3)
  for (let ty = 0; ty < targetH; ty++) {
    const y0 = Math.floor((ty * src.height) / targetH)
    const y1 = Math.max(y0 + 1, Math.floor(((ty + 1) * src.height) / targetH))
    for (let tx = 0; tx < targetW; tx++) {
      const x0 = Math.floor((tx * src.width) / targetW)
      const x1 = Math.max(x0 + 1, Math.floor(((tx + 1) * src.width) / targetW))
      let r = 0,
        g = 0,
        b = 0
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * src.width + x) * 4
          const a = src.data[i + 3]! / 255
          r += src.data[i]! * a + blend[0] * (1 - a)
          g += src.data[i + 1]! * a + blend[1] * (1 - a)
          b += src.data[i + 2]! * a + blend[2] * (1 - a)
        }
      }
      const n = (x1 - x0) * (y1 - y0)
      const ink = nearestInk(palette, r / n, g / n, b / n)
      const o = (ty * targetW + tx) * 3
      out[o] = ink[0]
      out[o + 1] = ink[1]
      out[o + 2] = ink[2]
    }
  }
  return out
}

function chunkForPair(px: Uint8Array, top: number, bot: number): TextChunk {
  const fg = rgbaAt(px, top)
  const bg = rgbaAt(px, bot)
  const uniform =
    px[top] === px[bot] && px[top + 1] === px[bot + 1] && px[top + 2] === px[bot + 2]
  return {
    __isChunk: true,
    text: uniform ? " " : "▀",
    fg,
    bg,
  }
}

/**
 * The avatar as one StyledText per cell row, `cellRows` tall and
 * `cellRows * 2` cells wide. Null when the asset is unreadable or the
 * size is too small to be worth drawing.
 */
export function avatarRows(cellRows: number, theme: ThemeName = "dark"): StyledText[] | null {
  if (cellRows < 2) return null
  const src = loadSource()
  if (!src) return null
  const key = `${theme}:${cellRows}`
  const cached = cache.get(key)
  if (cached) return cached

  const inks = inksFor(themes[theme])
  const palette: readonly Rgb[] = [inks.paper, inks.ink, inks.muted]
  const w = cellRows * 2
  const px = boxSample(src, w, cellRows * 2, inks.paper, palette)
  const rows: StyledText[] = []
  for (let y = 0; y < cellRows; y++) {
    const chunks: TextChunk[] = []
    for (let x = 0; x < w; x++) {
      const top = (2 * y * w + x) * 3
      const bot = ((2 * y + 1) * w + x) * 3
      chunks.push(chunkForPair(px, top, bot))
    }
    rows.push(new StyledText(chunks))
  }
  cache.set(key, rows)
  return rows
}
