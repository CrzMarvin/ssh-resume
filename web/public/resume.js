/**
 * Standalone resume — plotnote ANSI inside ghostty-web.
 *
 * Duplicated from ../opentui/resume.ts so grok.me / CF Pages can serve
 * public/ with no Bun FFI and no SSH. Live mode still uses OpenTUI over WS.
 *
 * Four inks only. Tab/arrows move one 1D accent [ ] subject. q is press, not quit.
 */
export const THEMES = {
  dark: {
    paper: "#111111",
    ink: "#cfc6b8",
    muted: "#4e4e4e",
    accent: "#2f8bff",
    rgb: {
      paper: [17, 17, 17],
      ink: [207, 198, 184],
      muted: [78, 78, 78],
      accent: [47, 139, 255],
    },
  },
  light: {
    paper: "#f4f1ea",
    ink: "#1a1916",
    muted: "#8f8a80",
    accent: "#2f8bff",
    rgb: {
      paper: [244, 241, 234],
      ink: [26, 25, 22],
      muted: [143, 138, 128],
      accent: [47, 139, 255],
    },
  },
}

export const DEFAULT_THEME = "dark"

/** Default sheet (dark). Standalone painter reads the session theme. */
export const C = THEMES.dark

export const resume = {
  name: "Cai Xin (BonHiver)",
  title: "Director of R&D",
  contact: {
    email: "Lemon_Rum@outlook.com",
    phone: "15850104586",
    github: "github.com/CrzMarvin",
  },
  overview: [
    "Aesthetic-driven Director of R&D at DCS.",
    "I earn abstractions: Unix-small parts,",
    "self-hosted infra, multi-agent systems.",
  ],
  experience: [
    {
      period: "2025-now",
      org: "DCS · 神州云服",
      desc: "Hotel NMS + HotelOS. Edge, identity, vendor clouds.",
    },
  ],
  projects: [
    { name: "pulsar", desc: "~1k-node hotel edge; agent rewritten in Go" },
    { name: "HotelOS", desc: "multi-agent ops for the hotel floor" },
    { name: "dcs-mono", desc: "agentic template: docs as the interface" },
    { name: "pinecone", desc: "home voice AI, local VAD/ASR + cloud TTS" },
  ],
  skills: ["Go", "TypeScript", "Bun", "distributed systems", "multi-agent", "self-hosted infra"],
  hobbies: ["film photography", "Bon Iver / Fleet Foxes", "3D print"],
}

export const SECTIONS = ["overview", "experience", "projects", "skills", "contact", "hobbies"]

const onDash = (x) => x % 2 === 0

class Canvas {
  constructor(w, h) {
    this.w = w
    this.h = h
    this.cells = Array.from({ length: h }, () => Array.from({ length: w }, () => null))
  }

  put(x, y, ch, role) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return
    this.cells[y][x] = { ch, role }
  }

  write(x, y, text, role) {
    for (let i = 0; i < text.length; i++) this.put(x + i, y, text[i], role)
  }

  writeRight(endX, y, text, role) {
    this.write(endX - text.length, y, text, role)
  }

  dashH(x, y, width, role = "muted") {
    for (let i = 0; i < width; i++) {
      const xx = x + i
      this.put(xx, y, onDash(xx) ? "-" : " ", role)
    }
  }

  vbar(x, y, height, role = "muted") {
    for (let i = 0; i < height; i++) this.put(x, y + i, "|", role)
  }

  punch(x, y, w, label, role) {
    if (label.length > w - 2) label = label.slice(0, w - 2)
    const dash = label.indexOf("-")
    const parity = dash < 0 ? 0 : dash % 2
    let start = x + Math.floor((w - label.length) / 2)
    if (start % 2 !== parity) start += 1
    start = Math.max(x + 1, Math.min(start, x + w - 1 - label.length))
    if (start % 2 !== parity && start - 1 >= x + 1) start -= 1
    this.write(start, y, label, role)
    const clearSeat = (cx) => {
      if (cx > x && cx < x + w - 1) this.put(cx, y, " ", "muted")
    }
    clearSeat(start % 2 === 0 ? start - 2 : start - 1)
    const after = start + label.length
    clearSeat(after % 2 === 0 ? after : after + 1)
  }

  frame(x, y, w, h, title) {
    this.dashH(x, y, w)
    this.dashH(x, y + h - 1, w)
    this.vbar(x, y + 1, h - 2)
    this.vbar(x + w - 1, y + 1, h - 2)
    this.put(x, y, "+", "muted")
    this.put(x + w - 1, y, "+", "muted")
    this.put(x, y + h - 1, "+", "muted")
    this.put(x + w - 1, y + h - 1, "+", "muted")
    if (title) this.punch(x, y, w, `[ ${title} ]`, "accent")
  }

  punchBottom(x, y, w, h, text, role = "muted") {
    this.punch(x, y + h - 1, w, text, role)
  }

  bracketRow(x1, x2, y) {
    this.put(x1, y, "[", "accent")
    this.put(x2, y, "]", "accent")
  }

  toPlain() {
    return this.cells.map((row) => row.map((c) => c?.ch ?? " ").join("")).join("\n")
  }

  toAnsi(themeName = DEFAULT_THEME) {
    const RGB = (THEMES[themeName] ?? THEMES.dark).rgb
    const sgr = (role) => {
      if (role === "press") {
        return `\x1b[0m\x1b[38;2;${RGB.paper.join(";")}m\x1b[48;2;${RGB.ink.join(";")}m`
      }
      const fg = RGB[role] ?? RGB.ink
      return `\x1b[0m\x1b[38;2;${fg.join(";")}m\x1b[48;2;${RGB.paper.join(";")}m`
    }
    const lines = this.cells.map((row) => {
      let out = ""
      let run = ""
      let role = null
      const flush = () => {
        if (!run) return
        out += sgr(role ?? "ink") + run
        run = ""
      }
      for (const cell of row) {
        const next = cell?.role ?? "ink"
        const ch = cell?.ch ?? " "
        if (next !== role) {
          flush()
          role = next
        }
        run += ch
      }
      flush()
      return out + "\x1b[0m"
    })
    return lines.join("\r\n")
  }
}

function clip(text, n) {
  if (n <= 0) return ""
  return text.length <= n ? text : text.slice(0, n)
}

function paintCanvas(cols, rows, selected, pressMsg) {
  const w = Math.max(cols, 8)
  const h = Math.max(rows, 8)
  const c = new Canvas(w, h)
  const fw = w % 2 === 1 ? w : Math.max(w - 1, 3)
  // Glass HTML keybar is paratext; do not paint a second keybar inside the sheet.
  const fh = Math.max(h, 3)
  const inner = fw - 6
  const x0 = 4

  c.frame(0, 0, fw, fh, "RESUME")
  c.punchBottom(
    0,
    0,
    fw,
    fh,
    pressMsg ?? "standalone · static page",
    pressMsg ? "press" : "muted",
  )

  c.write(x0, 2, clip(resume.name, Math.max(8, inner - 4)), "ink")
  const em = "  —  "
  const nameEnd = x0 + Math.min(resume.name.length, Math.max(8, inner - 4))
  if (nameEnd + em.length + resume.title.length < fw - 2) {
    c.write(nameEnd, 2, em, "muted")
    c.write(nameEnd + em.length, 2, resume.title, "muted")
  }

  let cx = x0
  const tabY = 4
  for (let i = 0; i < SECTIONS.length; i++) {
    const label = SECTIONS[i]
    const innerLabel = ` ${label} `
    if (cx + innerLabel.length + 2 >= fw - 2) break
    const role = i === selected ? "ink" : "muted"
    c.write(cx + 1, tabY, innerLabel, role)
    if (i === selected) c.bracketRow(cx, cx + innerLabel.length + 1, tabY)
    cx += innerLabel.length + 3
  }

  c.dashH(x0, 6, Math.max(3, fw - 8))

  let y = 8
  const maxY = fh - 2
  const writeLines = (lines, role = "ink") => {
    for (const line of lines) {
      if (y > maxY) return
      c.write(x0, y, clip(line, inner), role)
      y += 1
    }
  }

  const section = SECTIONS[selected] ?? "overview"
  if (section === "overview") {
    writeLines(resume.overview)
  } else if (section === "experience") {
    c.write(x0, y, "period", "muted")
    c.write(x0 + 12, y, "org", "muted")
    y += 1
    c.dashH(x0, y, Math.max(3, fw - 8))
    y += 2
    for (const row of resume.experience) {
      if (y > maxY) break
      c.write(x0, y, clip(row.period, 11), "ink")
      c.write(x0 + 12, y, clip(row.org, Math.max(8, inner - 12)), "ink")
      y += 1
      if (y > maxY) break
      c.write(x0 + 12, y, clip(row.desc, Math.max(8, inner - 12)), "muted")
      y += 2
    }
  } else if (section === "projects") {
    c.write(x0, y, "name", "muted")
    c.write(x0 + 16, y, "desc", "muted")
    y += 1
    c.dashH(x0, y, Math.max(3, fw - 8))
    y += 2
    for (const row of resume.projects) {
      if (y > maxY) break
      c.write(x0, y, clip(row.name, 14), "ink")
      c.write(x0 + 16, y, clip(row.desc, Math.max(8, inner - 16)), "muted")
      y += 1
    }
  } else if (section === "skills") {
    let sx = x0
    for (let i = 0; i < resume.skills.length; i++) {
      if (y > maxY) break
      const bit = resume.skills[i]
      const extra = i > 0 ? 3 : 0
      if (sx + extra + bit.length > fw - 3) {
        y += 1
        sx = x0
        if (y > maxY) break
      }
      if (i > 0 && sx !== x0) {
        c.write(sx, y, " · ", "muted")
        sx += 3
      }
      c.write(sx, y, bit, "ink")
      sx += bit.length
    }
  } else if (section === "contact") {
    c.write(x0, y, "email", "muted")
    c.write(x0 + 10, y, clip(resume.contact.email, inner - 10), "ink")
    y += 1
    c.write(x0, y, "phone", "muted")
    c.write(x0 + 10, y, clip(resume.contact.phone, inner - 10), "ink")
    y += 1
    c.write(x0, y, "github", "muted")
    c.write(x0 + 10, y, clip(resume.contact.github, inner - 10), "ink")
  } else if (section === "hobbies") {
    for (const line of resume.hobbies) {
      if (y > maxY) break
      c.write(x0, y, clip(line, inner), "ink")
      y += 1
    }
  }

  return c
}

export function renderPlain(cols, rows, selected = 0, pressMsg = null) {
  return paintCanvas(cols, rows, selected, pressMsg).toPlain()
}

export function renderAnsi(cols, rows, selected = 0, pressMsg = null, themeName = DEFAULT_THEME) {
  return paintCanvas(cols, rows, selected, pressMsg).toAnsi(themeName)
}

function classify(data) {
  if (
    data === "\t" ||
    data === "\x1b[C" ||
    data === "\x1b[B" ||
    data === "\x1bOC" ||
    data === "\x1bOB"
  ) {
    return "next"
  }
  if (
    data === "\x1b[Z" ||
    data === "\x1b[D" ||
    data === "\x1b[A" ||
    data === "\x1bOD" ||
    data === "\x1bOA"
  ) {
    return "prev"
  }
  if (data === "q" || data === "Q" || data === "\x03") return "press"
  if (data === "t" || data === "T") return "theme"
  return null
}

export function createResume(initialTheme = DEFAULT_THEME) {
  let selected = 0
  let pressMsg = null
  let themeName = THEMES[initialTheme] ? initialTheme : DEFAULT_THEME
  const n = SECTIONS.length

  return {
    paint(term) {
      const cols = term.cols || 80
      const rows = term.rows || 24
      const ansi = renderAnsi(cols, rows, selected, pressMsg, themeName)
      term.write("\x1b[?25l\x1b[2J\x1b[H" + ansi)
    },
    key(data) {
      const action = classify(data)
      if (action === "next") {
        selected = (selected + 1) % n
        pressMsg = null
        return "move"
      }
      if (action === "prev") {
        selected = (selected + n - 1) % n
        pressMsg = null
        return "move"
      }
      if (action === "press") {
        pressMsg = "this is a page"
        return "press"
      }
      if (action === "theme") {
        themeName = themeName === "dark" ? "light" : "dark"
        pressMsg = null
        return "theme"
      }
      return null
    },
    theme() {
      return themeName
    },
    setTheme(name) {
      if (!THEMES[name]) return
      themeName = name
    },
    clearPress() {
      pressMsg = null
    },
  }
}
