/**
 * ssh-resume — web glass
 *
 * Live:  ghostty-web ↔ WebSocket ↔ ssh2 ↔ OpenTUI on 127.0.0.1:23235
 * Static: public/ is a complete site after `bun run export` (standalone ANSI).
 *
 * Loopback only. Do not bind a public interface with this process.
 *
 *   bun run start
 *   open http://127.0.0.1:23236
 *   open http://127.0.0.1:23236/?mode=standalone
 */
import { join, normalize, relative, sep } from "node:path"
import { Client, type ClientChannel } from "ssh2"

const WEB_HOST = process.env.WEB_HOST ?? "127.0.0.1"
const WEB_PORT = Number(process.env.WEB_PORT ?? 23236)
const SSH_HOST = process.env.SSH_HOST ?? "127.0.0.1"
const SSH_PORT = Number(process.env.SSH_PORT ?? 23235)
const SSH_USER = process.env.SSH_USER ?? "me"

const ROOT = import.meta.dir
const PUBLIC = join(ROOT, "public")
const GHOSTTY = join(ROOT, "node_modules/ghostty-web")

type Session = {
  cols: number
  rows: number
  conn?: Client
  stream?: ClientChannel
}

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".wasm": "application/wasm",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
}

function isLoopbackHost(hostHeader: string | null): boolean {
  if (!hostHeader) return false
  let host = hostHeader
  if (host.startsWith("[")) {
    const end = host.indexOf("]")
    host = end >= 0 ? host.slice(1, end) : host
  } else {
    host = host.split(":")[0] ?? ""
  }
  return host === "127.0.0.1" || host === "localhost" || host === "::1"
}

function parseSize(url: URL, key: string, fallback: number): number {
  const n = Number.parseInt(url.searchParams.get(key) ?? "", 10)
  if (!Number.isFinite(n) || n < 8 || n > 400) return fallback
  return n
}

function sendText(ws: { send(data: string): void; readyState: number }, text: string) {
  if (ws.readyState === 1) ws.send(text)
}

function extOf(path: string): string {
  const i = path.lastIndexOf(".")
  return i >= 0 ? path.slice(i) : ""
}

function publicPath(pathname: string): string | null {
  const rel = decodeURIComponent(pathname === "/" ? "/index.html" : pathname).replace(/^\/+/, "")
  if (!rel || rel.includes("\0")) return null
  const abs = normalize(join(PUBLIC, rel))
  const base = normalize(PUBLIC)
  const relToBase = relative(base, abs)
  if (relToBase.startsWith("..") || relToBase.split(sep).includes("..")) return null
  return abs
}

async function fileResponse(abs: string): Promise<Response | null> {
  const file = Bun.file(abs)
  if (!(await file.exists())) return null
  const mime = MIME[extOf(abs)] ?? "application/octet-stream"
  return new Response(file, { headers: { "Content-Type": mime } })
}

async function vendorFallback(rel: string): Promise<Response | null> {
  if (rel === "vendor/ghostty-web.js") {
    return fileResponse(join(GHOSTTY, "dist/ghostty-web.js"))
  }
  if (rel.startsWith("vendor/") && rel.endsWith(".js")) {
    const name = rel.slice("vendor/".length)
    if (name && !name.includes("/") && !name.includes("\\")) {
      return fileResponse(join(GHOSTTY, "dist", name))
    }
  }
  if (rel === "vendor/ghostty-vt.wasm" || rel === "ghostty-vt.wasm") {
    const dist = join(GHOSTTY, "dist/ghostty-vt.wasm")
    const root = join(GHOSTTY, "ghostty-vt.wasm")
    return (await fileResponse(dist)) ?? (await fileResponse(root))
  }
  return null
}

function connectSsh(ws: { data: Session; send(data: string | Buffer): void; close(): void; readyState: number }) {
  const { cols, rows } = ws.data
  const conn = new Client()
  ws.data.conn = conn

  const fail = (why: string) => {
    const hint =
      `\r\n\x1b[38;2;207;198;184m\x1b[48;2;17;17;17mcannot reach ssh-resume at ${SSH_HOST}:${SSH_PORT}\x1b[0m\r\n` +
      `\x1b[38;2;78;78;78m${why}\x1b[0m\r\n`
    sendText(ws, hint)
    try {
      conn.end()
    } catch {
      /* already dead */
    }
    setTimeout(() => {
      try {
        ws.close()
      } catch {
        /* already closed */
      }
    }, 50)
  }

  conn
    .on("ready", () => {
      conn.shell({ term: "xterm-256color", cols, rows }, (err, stream) => {
        if (err || !stream) {
          fail(err?.message ?? "shell/pty request failed")
          return
        }
        ws.data.stream = stream
        stream.on("data", (chunk: Buffer) => {
          if (ws.readyState === 1) ws.send(chunk)
        })
        stream.stderr.on("data", (chunk: Buffer) => {
          if (ws.readyState === 1) ws.send(chunk)
        })
        stream.on("close", () => {
          conn.end()
          ws.close()
        })
      })
    })
    .on("error", (err) => fail(err.message))
    .connect({
      host: SSH_HOST,
      port: SSH_PORT,
      username: SSH_USER,
      readyTimeout: 4000,
      authHandler: ["none"],
      hostVerifier: () => true, // loopback preview; real deploy must pin the host key
    })
}

const server = Bun.serve<Session>({
  hostname: WEB_HOST,
  port: WEB_PORT,
  async fetch(req, bunServer) {
    if (!isLoopbackHost(req.headers.get("host"))) {
      return new Response("loopback only", { status: 403 })
    }

    const url = new URL(req.url)

    if (url.pathname === "/ws") {
      const origin = req.headers.get("origin")
      if (origin) {
        const o = new URL(origin)
        if (o.hostname !== "127.0.0.1" && o.hostname !== "localhost") {
          return new Response("cross-origin websocket rejected", { status: 403 })
        }
      }
      const upgraded = bunServer.upgrade(req, {
        data: {
          cols: parseSize(url, "cols", 80),
          rows: parseSize(url, "rows", 24),
        },
      })
      if (!upgraded) return new Response("upgrade failed", { status: 400 })
      return
    }

    const rel = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname).replace(/^\/+/, "")
    const abs = publicPath(url.pathname)
    if (!abs) return new Response("bad path", { status: 400 })
    const fromPublic = await fileResponse(abs)
    if (fromPublic) return fromPublic
    const fromVendor = await vendorFallback(rel)
    if (fromVendor) return fromVendor
    return new Response("not found", { status: 404 })
  },
  websocket: {
    open(ws) {
      connectSsh(ws)
    },
    message(ws, message) {
      const stream = ws.data.stream
      if (!stream) return
      const text = typeof message === "string" ? message : new TextDecoder().decode(message)
      if (text.startsWith("{")) {
        try {
          const msg = JSON.parse(text) as { type?: string; cols?: number; rows?: number }
          if (msg.type === "resize" && msg.cols && msg.rows) {
            ws.data.cols = msg.cols
            ws.data.rows = msg.rows
            stream.setWindow(msg.rows, msg.cols, 0, 0)
            return
          }
        } catch {
          /* not JSON — treat as keystrokes */
        }
      }
      stream.write(typeof message === "string" ? message : Buffer.from(message))
    },
    close(ws) {
      try {
        ws.data.stream?.end()
      } catch {
        /* ignore */
      }
      try {
        ws.data.conn?.end()
      } catch {
        /* ignore */
      }
    },
  },
})

console.log(`ssh-resume web glass  http://${server.hostname}:${server.port}`)
console.log(`proxying SSH          ${SSH_USER}@${SSH_HOST}:${SSH_PORT}`)
console.log(`standalone            http://${server.hostname}:${server.port}/?mode=standalone`)
console.log(`start OpenTUI first:  cd ../opentui && bun run start`)
