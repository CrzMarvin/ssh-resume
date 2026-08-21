/**
 * ssh-resume (OpenTUI edition)
 *
 * A personal resume served as a full-screen TUI over SSH:
 *   ssh anything@127.0.0.1 -p 23235
 *
 * Plotnote grammar, two sheets: dark (default) and light. `t` toggles.
 * Runtime: Bun >= 1.3. Stack: @opentui/ssh + @opentui/core.
 */
import { mkdirSync } from "node:fs"
import { createServer } from "@opentui/ssh"
import type { Session } from "@opentui/ssh"
import {
  BoxRenderable,
  TextRenderable,
  StyledText,
  RGBA,
  type BorderCharacters,
  type BoxOptions,
  type TextChunk,
  type TextOptions,
  fg,
  t,
} from "@opentui/core"
import { DEFAULT_THEME, themes, type Palette, type ThemeName } from "./palette"
import { resume } from "./resume"
import { avatarRows } from "./avatar"

const PORT = 23235
const HOST = "127.0.0.1"

/** OpenTUI named styles (single/double/rounded/heavy) are not plotnote. */
const FRAME: BorderCharacters = {
  topLeft: "+",
  topRight: "+",
  bottomLeft: "+",
  bottomRight: "+",
  horizontal: "-",
  vertical: "|",
  topT: "+",
  bottomT: "+",
  leftT: "+",
  rightT: "+",
  cross: "+",
}

const KEYBAR: ReadonlyArray<readonly [string, string]> = [
  ["tab", "cycle"],
  ["arrows", "cycle"],
  ["t", "theme"],
  ["q", "quit"],
]

function keybar(pairs: ReadonlyArray<readonly [string, string]>, C: Palette): StyledText {
  const chunks: TextChunk[] = []
  for (let i = 0; i < pairs.length; i++) {
    if (i > 0) chunks.push(fg(C.muted)(" · "))
    const [key, verb] = pairs[i]!
    chunks.push(fg(C.ink)(key))
    chunks.push(fg(C.muted)(` ${verb}`))
  }
  return new StyledText(chunks)
}

function headerContent(label: string, active: boolean, C: Palette): StyledText {
  if (active) {
    return t`${fg(C.accent)("[")}${fg(C.ink)(` ${label} `)}${fg(C.accent)("]")}`
  }
  return t`${fg(C.ink)(`  ${label}  `)}`
}

type Section = { label: string; header: TextRenderable }

function mountResume(session: Session) {
  const { renderer, identity } = session
  let theme: ThemeName = DEFAULT_THEME
  let selected = 0
  let sheet: BoxRenderable | null = null
  const sections: Section[] = []

  const paint = () => {
    const C = themes[theme]
    const PAPER = RGBA.fromHex(C.paper)
    const MUTED = RGBA.fromHex(C.muted)

    if (sheet) {
      renderer.root.remove(sheet)
      sheet = null
    }
    sections.length = 0

    const text = (content: StyledText | string, opts: TextOptions = {}) =>
      new TextRenderable(renderer, {
        content,
        fg: C.ink,
        selectable: false,
        wrapMode: "none",
        ...opts,
      })

    const section = (label: string, lines: (StyledText | string)[], opts: BoxOptions = {}) => {
      const box = new BoxRenderable(renderer, {
        flexDirection: "column",
        marginBottom: 1,
        ...opts,
      })
      const header = text(headerContent(label, false, C))
      box.add(header)
      for (const line of lines) box.add(text(line, { paddingLeft: 2 }))
      sections.push({ label, header })
      return box
    }

    const root = new BoxRenderable(renderer, {
      width: "100%",
      height: "100%",
      flexDirection: "column",
      backgroundColor: C.paper,
    })

    const frame = new BoxRenderable(renderer, {
      flexGrow: 1,
      flexDirection: "column",
      border: true,
      customBorderChars: FRAME,
      borderColor: C.muted,
      focusedBorderColor: C.muted,
      backgroundColor: C.paper,
      title: "  [ RESUME ]  ",
      titleColor: C.accent,
      titleAlignment: "center",
      paddingX: 2,
      paddingTop: 1,
      renderAfter(buffer) {
        const label = ` hello, ${identity.username} `
        const inner = Math.max(0, this.width - 4)
        const punched = label.length > inner ? `${label.slice(0, Math.max(0, inner))} ` : label
        const start = this.screenX + Math.max(2, Math.floor((this.width - punched.length) / 2))
        const y = this.screenY + this.height - 1
        buffer.drawText(" ", start - 1, y, MUTED, PAPER)
        buffer.drawText(punched, start, y, MUTED, PAPER)
        buffer.drawText(" ", start + punched.length, y, MUTED, PAPER)
      },
    })

    const headerBox = new BoxRenderable(renderer, { flexDirection: "column", marginBottom: 1 })
    headerBox.add(
      text(
        new StyledText([
          fg(C.ink)(resume.name),
          fg(C.muted)(`  ${resume.title}`),
        ]),
      ),
    )
    frame.add(headerBox)

    const body = new BoxRenderable(renderer, { flexGrow: 1, flexDirection: "row" })
    const sidebar = new BoxRenderable(renderer, { width: 26, flexDirection: "column", marginRight: 2 })

    const fixedRows =
      2 /* frame border */ +
      1 /* keybar */ +
      2 /* name + gap */ +
      (resume.skills.length + resume.hobbies.length + 8) +
      2
    const avatar = avatarRows(Math.min(11, renderer.height - fixedRows), theme)
    if (avatar) {
      const handle = `@${resume.contact.github.split("/").pop()}`
      const avatarBox = new BoxRenderable(renderer, { flexDirection: "column", marginBottom: 1 })
      for (const row of avatar) avatarBox.add(text(row))
      avatarBox.add(
        text(t`${fg(C.muted)(handle)}`, {
          paddingLeft: Math.max(0, Math.floor((avatar.length * 2 - handle.length) / 2)),
        }),
      )
      sidebar.add(avatarBox)
    }

    sidebar.add(section("SKILLS", resume.skills))
    sidebar.add(
      section("CONTACT", [
        t`${fg(C.muted)(resume.contact.email)}`,
        t`${fg(C.muted)(resume.contact.phone)}`,
        t`${fg(C.muted)(resume.contact.github)}`,
      ]),
    )
    sidebar.add(section("HOBBIES", resume.hobbies, { marginBottom: 0 }))
    body.add(sidebar)

    const main = new BoxRenderable(renderer, { flexGrow: 1, flexDirection: "column" })
    main.add(section("OVERVIEW", resume.overview))
    main.add(
      section(
        "EXPERIENCE",
        resume.experience.flatMap((e) => [
          t`${fg(C.muted)(e.period)}  ${fg(C.ink)(e.org)}`,
          t`${" ".repeat(e.period.length + 2)}${fg(C.ink)(e.desc)}`,
        ]),
      ),
    )
    main.add(
      section(
        "PROJECTS",
        resume.projects.map((p) => t`${fg(C.ink)(p.name)}  ${fg(C.muted)(p.desc)}`),
        { marginBottom: 0 },
      ),
    )
    body.add(main)
    frame.add(body)
    root.add(frame)
    root.add(
      text(keybar(KEYBAR, C), {
        height: 1,
        flexShrink: 0,
        paddingLeft: 2,
      }),
    )

    renderer.root.add(root)
    renderer.setBackgroundColor(C.paper)
    sheet = root

    const idx = selected
    selected = 0
    highlight(idx, C)
  }

  const highlight = (idx: number, C: Palette = themes[theme]) => {
    if (sections.length === 0) return
    sections[selected]!.header.content = headerContent(sections[selected]!.label, false, C)
    selected = (idx + sections.length) % sections.length
    sections[selected]!.header.content = headerContent(sections[selected]!.label, true, C)
  }

  paint()

  renderer.keyInput.on("keypress", (key) => {
    if (key.name === "q" || (key.ctrl && key.name === "c")) return session.end()
    if (key.name === "t") {
      theme = theme === "dark" ? "light" : "dark"
      return paint()
    }
    if (key.name === "tab" && key.shift) return highlight(selected - 1)
    if (key.name === "tab" || key.name === "right" || key.name === "down") return highlight(selected + 1)
    if (key.name === "left" || key.name === "up") return highlight(selected - 1)
  })
}

mkdirSync(`${import.meta.dir}/data`, { recursive: true })

const server = createServer({
  auth: "open",
  hostKey: { path: `${import.meta.dir}/data/host_key` },
}).serve(mountResume)

const info = await server.listen(PORT, HOST)
console.log(`ssh-resume (opentui) listening on ${info.host}:${info.port}`)
