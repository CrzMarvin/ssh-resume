# ssh-resume

A personal resume with three doors. One product, three ways in — SSH is the
source of truth; the browser either pipes into that session or shows a static
glass that does not need a TTY.

This module lives in [cool-things](../). The README in this directory is the
entry point. Nothing here has been published yet (no grok.me, no Cloudflare
Pages, no public GitHub repo of its own).

| door | where | what you get |
| --- | --- | --- |
| **SSH** | [`opentui/`](./opentui/) | live OpenTUI resume over SSH |
| **web live** | [`web/`](./web/) | bun glass: ghostty-web → that SSH |
| **static** | [`web/public/`](./web/public/) | standalone glass, no SSH, no bun |

[`charm/`](./charm/) is an earlier Charm/Go edition, kept for comparison.

Visual language (TUI): [plotnote](../md-graphs/STYLE.md) — technical paper,
four inks, one accent, lattice not chrome. The SSH door is the one that can
honour that on a character grid. The static glass paints the same sheet as plotnote ANSI *inside*
ghostty-web (`web/public/resume.js`); it is not a second OpenTUI process.

```
                    ┌─ ssh me@127.0.0.1 -p 23235  →  opentui (FFI + TCP)
                    │
 resume.ts  ────────┼─ bun web :23236 /           →  ghostty-web + /ws → ssh
                    │                                (standalone ANSI if /ws fails)
                    └─ grok.me / CF Pages         →  web/public/  after bun run export
```

Intended public split **later** (not done): `ssh me.cx-opus.com` on Cloudflare
**DNS-only / grey cloud** (port 22), and `https://me.cx-opus.com` orange-cloud
443 serving this same static glass. grok.me cannot host the OpenTUI SSH
server.

Deploy runbook: [`deploy/README.md`](./deploy/README.md).

## Door 1 — SSH (OpenTUI)

Needs Bun ≥ 1.3. Binds loopback only.

```sh
cd opentui && bun install && bun run start
ssh me@127.0.0.1 -p 23235
```

Any username works (`auth: "open"`). `tab` / arrows cycle a 1D `[ ]` subject,
`q` quits.
Content: [`opentui/resume.ts`](./opentui/resume.ts). Host key is generated into
`opentui/data/host_key` (gitignored).

Full notes: [`opentui/README.md`](./opentui/README.md).

## Door 2 — web live (bun glass + SSH)

Same page as door 3. If `/ws` upgrades, ghostty-web forwards bytes into door 1.

Terminal one — SSH server. Terminal two:

```sh
cd web && bun install && bun run start
```

Open [http://127.0.0.1:23236/](http://127.0.0.1:23236/). Loopback only.
If OpenTUI is down, `/ws` fails and the same page paints the standalone sheet.

Env and pipe details: [`web/README.md`](./web/README.md).

## Door 3 — static (grok.me / Cloudflare Pages)

No SSH, no bun, no native FFI. One page (`index.html` + `app.js` + `resume.js`
+ vendored ghostty-web). Loopback may still probe `/ws` (live if door 1 is up);
grok.me / CF Pages stay standalone unless `?ws=` is set. `?mode=standalone`
skips the probe.

The static root is:

```
ssh-resume/web/public/
```

That directory is what you point grok.me and Cloudflare Pages at.

```sh
cd web && bun install && bun run export
```

Writes `public/vendor/ghostty-web.js`, `public/vendor/ghostty-vt.wasm`, and
`public/ghostty-vt.wasm`. Then any static file server whose document root is
`web/public/` — no Bun SSH proxy, no OpenTUI.

Preview without the bun glass (static files only):

```sh
cd web/public && python3 -m http.server 8765
open "http://127.0.0.1:8765/?mode=standalone"
```

Or still use the bun glass, forced standalone:

```sh
cd web && bun run start
open "http://127.0.0.1:23236/?mode=standalone"
```

### Publish to grok.me (you do this in the browser)

This CLI has **no** grok.me deploy API. grok.com Build Mode can publish a web
app to `<name>.grok.me`. Do it from Grok Build / grok.com:

1. Open this workspace in [grok.com](https://grok.com) **Build** mode.
2. Set the web root to **`ssh-resume/web/public/`** (the folder that contains
   `index.html`). Not `web/`, not `opentui/`, not the repo root.
3. Publish. The URL will be `https://<name>.grok.me`.
4. Confirm the page loads the plotnote sheet. Off-loopback hosts skip
   `/ws` unless you pass `?ws=`; the page must not try to reach port 22.

grok.me cannot run `@opentui/ssh` (native FFI + TCP 22). Leave SSH on a VPS
when that door exists.

### Hook Cloudflare Pages

Scaffold only — this repo is not deployed.

```sh
cd web
npx wrangler pages project create ssh-resume   # once, interactive
npx wrangler pages deploy                      # uses wrangler.toml → ./public
```

[`web/wrangler.toml`](./web/wrangler.toml) sets `pages_build_output_dir = "./public"`.
Git-connected Pages: project root `ssh-resume/web`, output `public`. Custom
domain later: orange-cloud 443 on `me.cx-opus.com`. A WSS proxy to the VPS is
a future Worker, not this Pages project — stub at
[`deploy/worker-wss.stub.js`](./deploy/worker-wss.stub.js).

## GitHub

Treat `ssh-resume/` as one module. Do not split it out of cool-things in this
pass. When you create the remote, this README is what the listing should
open on.

## Secrets

Host keys, `.env`, and Wrangler state are gitignored. Do not commit
`opentui/data/`, Cloudflare tokens, or passwords. See [`deploy/README.md`](./deploy/README.md).
