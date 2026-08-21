# ssh-resume — web glass

Browser door for the resume. Two modes, one page:

| mode | when | what you see |
| --- | --- | --- |
| **live** | `/ws` upgrades (local `bun run start` + OpenTUI) | ghostty-web ↔ JSON resize + SSH bytes into `../opentui` |
| **standalone** | `/ws` fails, times out, or `?mode=standalone` | the resume painted as plotnote ANSI *inside* ghostty-web |

Static hosts (grok.me, Cloudflare Pages) cannot run Bun FFI or bind `:22`.
They serve `public/` after `bun run export` copies ghostty-web's JS+WASM in.
The published site is standalone by default.

```
live:
  browser  ghostty-web
     ↕  ws://127.0.0.1:23236/ws   (or ?ws=… / relative /ws)
  this process  ssh2 client
     ↕  ssh me@127.0.0.1:23235
  ../opentui  the resume

standalone:
  browser  ghostty-web  ← public/resume.js (plotnote ANSI)
  no server
```

Page chrome is plotnote (paper `#111111`, ink `#cfc6b8`, muted `#4e4e4e`,
accent `#2f8bff` on the title only). No mac window lights.

## Requirements

- Bun ≥ 1.3
- Live mode also needs the OpenTUI resume (`cd ../opentui && bun run start`)

## Run (local live)

```sh
bun install
bun run start
```

Then open [http://127.0.0.1:23236](http://127.0.0.1:23236). Bind is loopback
only — not exposed to the LAN. If OpenTUI is up, the socket stays live.
If it is not, the page drops into standalone. `/live.html` redirects here.

Force the painter:

```
http://127.0.0.1:23236/?mode=standalone
```

Narrow viewports keep an ~80-column PTY. Pan horizontally to read.

## Static export

```sh
bun install
bun run export
```

Writes `public/vendor/` from `ghostty-web/dist` (`ghostty-web.js`, `ghostty-vt.wasm`, and the vite browser stub) plus `public/ghostty-vt.wasm` (ghostty-web also probes `/ghostty-vt.wasm`).

`public/` is then a complete static root — CF Pages / grok.me / any file
server. Point the site root at `public/`. Loopback still probes
same-origin `/ws` (or `?ws=`); grok.me / CF skip `/ws` unless `?ws=` is
set. With no proxy the page is standalone.

## Config

| env | default | meaning |
| --- | --- | --- |
| `WEB_HOST` | `127.0.0.1` | HTTP bind (loopback) |
| `WEB_PORT` | `23236` | HTTP / WebSocket port |
| `SSH_HOST` | `127.0.0.1` | OpenTUI SSH host |
| `SSH_PORT` | `23235` | OpenTUI SSH port |
| `SSH_USER` | `me` | username (OpenTUI `auth: "open"` echoes it back) |

Query string (production WS target for a future CF Worker):

| query | meaning |
| --- | --- |
| *(none)* on loopback | same-origin `/ws` |
| *(none)* on grok.me / CF | standalone immediately — no `/ws` probe |
| `?ws=/ws` | relative path on this origin (forces a live attempt) |
| `?ws=wss://worker.example/ws` | absolute WebSocket |
| `?mode=standalone` | skip WS, paint the fallback |

## Keys

Standalone: **tab / arrows** cycle a 1D accent `[ ]` across sections; **t**
toggles dark/light (default dark; `?theme=light` forces light); **q**
stamps a one-tap press line (it does not quit — there is no session).
Live: the same keys go to OpenTUI (`t` theme, `q` ends that SSH session).

## Edit

- Glass (plotnote chrome, ghostty-web, live/standalone switch): `public/`
- Standalone copy (plotnote painter): `public/resume.js`
- Pipe (WebSocket → ssh2): `server.ts`
- Vendor copy: `bun run export` (`export.ts`)
- Live resume content / layout: `../opentui/resume.ts` and `../opentui/server.ts`
