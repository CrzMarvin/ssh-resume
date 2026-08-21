import { init, Terminal, FitAddon } from "./vendor/ghostty-web.js"
import { THEMES, DEFAULT_THEME, createResume } from "./resume.js"

const terminalEl = document.getElementById("terminal")
const statusEl = document.getElementById("status")
const qverbEl = document.getElementById("qverb")
const keybarEl = document.querySelector(".keybar")

if (!terminalEl || !statusEl || !qverbEl || !keybarEl) {
  throw new Error("missing page chrome")
}

const TAP_MS = 240
const WS_TIMEOUT_MS = 1500

/** boot → live | standalone. Standalone is the default when WS is missing. */
let mode = "boot"
let ws = null
let pressTimer = 0

function bootTheme() {
  const q = params().get("theme")
  if (q === "light" || q === "dark") return q
  try {
    const stored = localStorage.getItem("ssh-resume-theme")
    if (stored === "light" || stored === "dark") return stored
  } catch {
    /* private mode */
  }
  return DEFAULT_THEME
}

function ghosttyTheme(p) {
  return {
    background: p.paper,
    foreground: p.ink,
    cursor: p.ink,
    cursorAccent: p.paper,
    selectionBackground: p.muted,
    black: p.paper,
    red: p.ink,
    green: p.ink,
    yellow: p.ink,
    blue: p.accent,
    magenta: p.ink,
    cyan: p.ink,
    white: p.ink,
    brightBlack: p.muted,
    brightRed: p.ink,
    brightGreen: p.ink,
    brightYellow: p.ink,
    brightBlue: p.accent,
    brightMagenta: p.ink,
    brightCyan: p.ink,
    brightWhite: p.ink,
  }
}

function applyChrome(name) {
  const p = THEMES[name] ?? THEMES.dark
  document.documentElement.dataset.theme = name
  try {
    localStorage.setItem("ssh-resume-theme", name)
  } catch {
    /* ignore */
  }
  if (typeof term !== "undefined" && term) {
    term.options.theme = ghosttyTheme(p)
    term.renderer?.setTheme?.(ghosttyTheme(p))
  }
}

const session = createResume(bootTheme())

function params() {
  return new URLSearchParams(location.search)
}

function wantStandalone() {
  return params().get("mode") === "standalone"
}

/** Live WS only on loopback, or when ?ws= is set. grok.me / CF must not probe /ws. */
function wantLive() {
  if (wantStandalone()) return false
  if (params().get("ws")) return true
  const host = location.hostname
  return host === "127.0.0.1" || host === "localhost" || host === "[::1]" || host === "::1"
}

function setStatus(text) {
  statusEl.textContent = text
}

function setQverb(verb) {
  qverbEl.textContent = verb
}

function setKeybarVisible(show) {
  keybarEl.hidden = !show
}

function wsUrl() {
  const override = params().get("ws")
  const query = new URLSearchParams({
    cols: String(term.cols ?? 80),
    rows: String(term.rows ?? 24),
  })
  let httpUrl
  if (!override) {
    httpUrl = new URL("/ws", location.href)
  } else if (/^wss?:\/\//i.test(override) || /^https?:\/\//i.test(override)) {
    const asHttp = override.replace(/^wss:/i, "https:").replace(/^ws:/i, "http:")
    httpUrl = new URL(asHttp)
  } else {
    httpUrl = new URL(override, location.href)
  }
  for (const [k, v] of query) {
    if (!httpUrl.searchParams.has(k)) httpUrl.searchParams.set(k, v)
  }
  httpUrl.protocol = httpUrl.protocol === "https:" ? "wss:" : "ws:"
  return httpUrl.toString()
}

await init()

const term = new Terminal({
  cursorBlink: false,
  fontSize: 14,
  fontFamily: 'TX-02, ui-monospace, "Cascadia Code", "SF Mono", Menlo, Consolas, monospace',
  theme: ghosttyTheme(THEMES[session.theme()]),
  scrollback: 2000,
})
applyChrome(session.theme())

const fitAddon = new FitAddon()
term.loadAddon(fitAddon)
term.open(terminalEl)

terminalEl.addEventListener("mousedown", () => term.focus())
window.addEventListener("resize", () => fitAddon.fit())

function enterStandalone() {
  if (mode === "standalone") return
  mode = "standalone"
  if (ws) {
    try {
      ws.close()
    } catch {
      /* already closed */
    }
    ws = null
  }
  setStatus("standalone")
  setQverb("press")
  setKeybarVisible(true)
  session.paint(term)
  term.focus()
}

function connect() {
  if (!wantLive()) {
    enterStandalone()
    return
  }
  if (ws && (ws.readyState === WebSocket.CONNECTING || ws.readyState === WebSocket.OPEN)) return

  setStatus("connecting")
  setQverb("quit")
  setKeybarVisible(true)
  let settled = false
  const socket = new WebSocket(wsUrl())
  socket.binaryType = "arraybuffer"
  ws = socket

  const timer = setTimeout(() => {
    if (!settled) enterStandalone()
  }, WS_TIMEOUT_MS)

  socket.addEventListener("open", () => {
    settled = true
    clearTimeout(timer)
    if (mode === "standalone") {
      try {
        socket.close()
      } catch {
        /* ignore */
      }
      return
    }
    mode = "live"
    setStatus("live")
    setQverb("quit")
    setKeybarVisible(false)
  })

  socket.addEventListener("message", (event) => {
    if (mode !== "live") return
    if (typeof event.data === "string") {
      term.write(event.data)
      return
    }
    term.write(new Uint8Array(event.data))
  })

  socket.addEventListener("error", () => {
    /* close fires next */
  })

  socket.addEventListener("close", () => {
    settled = true
    clearTimeout(timer)
    if (ws === socket) ws = null
    if (mode !== "standalone") enterStandalone()
  })
}

term.onData((data) => {
  const isTheme = data === "t" || data === "T"
  if (mode === "live" && ws && ws.readyState === WebSocket.OPEN) {
    if (isTheme) {
      session.key("t")
      applyChrome(session.theme())
    }
    ws.send(data)
    return
  }
  if (mode !== "standalone") return
  const action = session.key(data)
  if (!action) return
  if (action === "theme") applyChrome(session.theme())
  session.paint(term)
  if (action === "press") {
    clearTimeout(pressTimer)
    pressTimer = setTimeout(() => {
      session.clearPress()
      if (mode === "standalone") session.paint(term)
    }, TAP_MS)
  }
})

term.onResize(({ cols, rows }) => {
  if (mode === "live" && ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: "resize", cols, rows }))
  }
  if (mode === "standalone") session.paint(term)
})

requestAnimationFrame(() => {
  fitAddon.fit()
  fitAddon.observeResize()
  term.focus()
  connect()
})
