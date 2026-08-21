# ssh-resume deploy

When to use this: you are previewing locally, exporting the static glass,
publishing that glass from grok.com Build Mode, hooking Cloudflare Pages, or
(later) putting SSH on a VPS. This file is the procedure. Product shape lives
in [`../README.md`](../README.md).

Nothing in this runbook is assumed done. Do not treat grok.me, Pages, or a
public `me.cx-opus.com` as live until you have verified them.

## Prerequisites

- Bun ≥ 1.3 for doors 1–2
- A browser for door 3 and grok.me
- Cloudflare: `npx wrangler` (logged in) only when you actually deploy Pages
- VPS SSH later: an SSH alias in `~/.ssh/config`, grey-cloud DNS, persistent host key on disk
- No grok.me CLI. Publish from grok.com Build Mode.

Keep secrets out of git. Host keys: `../opentui/data/` (gitignored). Wrangler
oauth/state: `.wrangler/`, `.dev.vars`. Do not paste tokens into this file.

## Env vars

Used by the **bun web glass** (`../web/server.ts`). Static hosting ignores them.

| env | default | meaning |
| --- | --- | --- |
| `WEB_HOST` | `127.0.0.1` | HTTP bind (keep loopback for local preview) |
| `WEB_PORT` | `23236` | HTTP / WebSocket port |
| `SSH_HOST` | `127.0.0.1` | OpenTUI SSH host |
| `SSH_PORT` | `23235` | OpenTUI SSH port |
| `SSH_USER` | `me` | username echoed by OpenTUI `auth: "open"` |

OpenTUI listen address is hardcoded loopback in `opentui/server.ts` until a
VPS build changes it. Do not put host keys or Cloudflare API tokens in
`wrangler.toml` `[vars]`.

Future VPS (not wired): persist `host_key` outside the git tree; pin it in
the web proxy (`hostVerifier` today accepts anything — loopback only).

## 1. Local (SSH + live glass)

Two processes, two terminals.

```sh
cd ../opentui && bun install && bun run start
```

Expected: `ssh-resume (opentui) listening on 127.0.0.1:23235`.

```sh
cd ../web && bun install && bun run start
```

Expected: `ssh-resume web glass  http://127.0.0.1:23236`.

```sh
ssh me@127.0.0.1 -p 23235
open http://127.0.0.1:23236/
```

`/` is the plotnote glass (`index.html`). `/ws` → live OpenTUI; if the
socket fails (or `?mode=standalone`) the same page paints ANSI inside
ghostty-web. `q` ends a live SSH session; in standalone it is a one-tap
press line.

## 2. Static export

The static root **is** `../web/public/` after vendoring ghostty-web:

```sh
cd ../web && bun install && bun run export
ls ../web/public/index.html ../web/public/vendor/ghostty-web.js
```

`bun run export` copies `ghostty-web.js` and `ghostty-vt.wasm` into
`public/vendor/` (and `public/ghostty-vt.wasm` for the `/ghostty-vt.wasm`
probe). grok.me / CF Pages cannot run bun at request time, so this copy
has to exist in the folder you publish.

```sh
cd ../web/public && python3 -m http.server 8765
open "http://127.0.0.1:8765/?mode=standalone"
```

Loopback without `?mode=standalone` still probes `/ws` (then falls back).
grok.me / CF Pages skip `/ws` unless `?ws=` is set.

If `pages_build_output_dir` ever moves to a generated `dist/`, change
[`../web/wrangler.toml`](../web/wrangler.toml) in the same commit.

## 3. grok.me publish checklist

This CLI cannot publish to grok.me. You do it on grok.com.

- [ ] Static root is `ssh-resume/web/public/` (contains `index.html`).
- [ ] Open the workspace in grok.com **Build** mode (not this terminal as a deploy tool).
- [ ] Point the published web app at that directory — not `web/`, not `opentui/`, not repo root.
- [ ] Publish → `https://<name>.grok.me`.
- [ ] Load the URL: resume glass, no websocket error, no request to port 22.
- [ ] Do not expect SSH or OpenTUI on grok.me. Native FFI + TCP 22 will not run there.

No deploy has been performed from this runbook.

## 4. Cloudflare Pages (wrangler)

Scaffold: [`../web/wrangler.toml`](../web/wrangler.toml).
`pages_build_output_dir = "./public"`. Run `bun run export` first so
`public/vendor/` is populated.

`.assetsignore` lives next to the wrangler file and inside `public/` so a
wrong output dir still drops `node_modules`.

```sh
cd ../web
npx wrangler login                          # once
npx wrangler pages project create ssh-resume
npx wrangler pages deploy
```

`wrangler pages deploy` with this toml uploads `./public`. Do not
`wrangler deploy` a Worker as the primary host.

Git integration (optional): Pages project root = `ssh-resume/web`, build
command empty, output `public` (toml already says so).

Live (2026-08-21):

- `https://me.cx-opus.com` — Worker static assets (`wrangler.assets.toml`, custom domain)
- `https://ssh-resume.pages.dev` — Pages project `ssh-resume` (same `public/`)

Redeploy glass:

```sh
cd ../web
bun run export
bunx wrangler deploy -c wrangler.assets.toml
# optional pages mirror:
bunx wrangler pages deploy ./public --project-name=ssh-resume --commit-dirty=true
```

Do not orange-cloud port 22. `ssh me.cx-opus.com` is a later VPS + grey-cloud job.

Local Pages preview (static only):

```sh
cd ../web && npx wrangler pages dev
```

## 5. Future VPS SSH + grey-cloud 22

Not in this pass. When you do it:

1. Run OpenTUI on the VPS with a **persistent** host key (not a regenerating
   file in a scratch volume). Path stays gitignored.
2. DNS for `me.cx-opus.com` **SSH**: Cloudflare **DNS-only** (grey cloud).
   Orange cloud does not forward 22.
3. HTTPS glass: orange-cloud 443 → this Pages project (same `public/` as grok.me).
4. Binding port 22 needs `CAP_NET_BIND_SERVICE` or a redirect from 22 → the
   bun listen port — decide on the box, not in git.
5. Tighten `web/server.ts` `hostVerifier` (today: accept-all, loopback).
6. Optional: enable the WSS proxy Worker. Stub only:
   [`worker-wss.stub.js`](./worker-wss.stub.js). Do not point it at 22 until
   the stub is replaced with a real protocol and the VPS is ready.

```
  ssh me.cx-opus.com        grey cloud → VPS :22 → OpenTUI
  https://me.cx-opus.com    orange 443 → Pages (static public/)
  wss://…/ws                future Worker → VPS (not enabled)
  https://<name>.grok.me    grok.com publish → same public/
```

## Verification

- Local SSH: greeting uses your username; `q` disconnects.
- Local live glass: typewriter then a live TUI; OpenTUI down → start hint.
- Static: `public/index.html` readable with JS on and with JS off enough to
  show the resume text. Off-loopback: no `/ws` call. Local python: use
  `?mode=standalone` to skip the loopback `/ws` probe.
- grok.me / Pages: only after you publish/deploy; this checklist does not
  count as a deploy.

## Rollback

- grok.me: unpublish or replace from Build Mode on grok.com (no CLI).
- Pages: `npx wrangler pages deployment list` then deploy a previous
  directory, or delete the project in the dashboard.
- VPS: grey-cloud can stay; stop the bun/OpenTUI process; host key remains
  on disk so clients do not see a mismatch on the next start.
