# ssh-resume — OpenTUI edition

A personal resume served as a full-screen TUI over SSH, built with
[@opentui/ssh](https://www.npmjs.com/package/@opentui/ssh) + [@opentui/core](https://www.npmjs.com/package/@opentui/core)
(yoga flexbox layout, per-character colors).

The sheet is **plotnote**: a page of technical paper, not a rounded
github-dark card. Canonical spec:
[`md-graphs/STYLE.md`](../../md-graphs/STYLE.md). Spec wins over code.

## Visual language

Four inks, named as roles in [`palette.ts`](./palette.ts) — never a fifth
hex in component code:

| role | hex | job on this sheet |
| --- | --- | --- |
Two sheets, same roles, same pen. Default is **dark**. `t` toggles.

| role | dark | light | job |
| --- | --- | --- | --- |
| `paper` | `#111111` | `#f4f1ea` | the only background |
| `ink` | `#cfc6b8` | `#1a1916` | name, body, key names |
| `muted` | `#4e4e4e` | `#8f8a80` | frame, dates, contact, verbs |
| `accent` | `#2f8bff` | `#2f8bff` | the point — `[ ]` and `[ RESUME ]` |

**Frame.** One box, custom border chars `+` / `-` / `|` (OpenTUI's
single / double / rounded / heavy styles are not plotnote). Title
punched into the top rule as `[ RESUME ]` in accent. Bottom rule punches
a muted lowercase `hello, <user>` (drawn in `renderAfter` — OpenTUI's
`bottomTitle` uses the same colour as the title, which would spend
accent twice). Focus never recolours the border (`focusedBorderColor`
is muted).

**Subject.** Focus is 1D: accent `[ ]` around the focused section label
(`SKILLS`, `OVERVIEW`, …). Not ▶, not ▸, not ▌, not a second hue.
Unfocused labels keep the same seats so the row does not shift.
Headers, borders, and key hints never take accent.

**Keybar.** One line *outside* the frame: key names ink, verbs muted,
`·` separators.

**Activity.** A row of `-` seats — muted when quiet, ink when hot. Not a
four-green GitHub sparkline.

**Avatar.** `assets/avatar.png` is half-block `▀`, every pixel quantized
to paper / ink / muted. Accent is left out of the posterize set so the
focus brackets keep the pen. Missing file → the sidebar starts at
Skills.

Register: uppercase in the frame title and section labels; annotations
(contact, dates, handle, footnote, key verbs) lowercase muted; body is
ink sentences. No name gradient, no idle animation, no reverse-video
selection.

## Requirements

- Bun >= 1.3 (`brew install oven-sh/bun/bun` or `curl -fsSL https://bun.sh/install | bash`)

## Run

```bash
bun install
bun run server.ts
```

The server binds `127.0.0.1:23235` only (local preview, not exposed to the LAN).
A browser glass for the same SSH session lives in [`../web/`](../web/).
The SSH host key is generated on first run into `data/host_key` (gitignored).

## Connect

```bash
ssh whatever@127.0.0.1 -p 23235
```

No auth (`auth: "open"`, loopback only) — any username works and is punched
into the bottom rule (`hello, whatever`).

Keys: `tab` / arrows cycle the focused section, `t` toggles dark/light, `q` quits.

## Edit the content

All resume text (name, overview, experience, projects, skills, activity data)
lives in [`resume.ts`](./resume.ts). Layout, frame, focus, and keybar live in
[`server.ts`](./server.ts). Inks live in [`palette.ts`](./palette.ts).

The avatar at the top of the sidebar is `assets/avatar.png` — swap in any
square PNG (e.g. your GitHub avatar, 256×256 works well) to replace it. It is
rendered with half-block characters (`▀`) by [`avatar.ts`](./avatar.ts),
decoded and cached once at first use, then quantized to the plotnote inks;
if the file is missing the sidebar simply falls back to the original layout.
