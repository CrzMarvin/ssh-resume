# ssh-resume (Charm / Go)

An interactive terminal resume served over SSH, built on the Charm v2 stack:
[Wish](https://github.com/charmbracelet/wish) v2 (SSH server) +
[Bubble Tea](https://github.com/charmbracelet/bubbletea) v2 (TUI) +
[Lip Gloss](https://github.com/charmbracelet/lipgloss) v2 (styling, gradient border) +
[Glamour](https://github.com/charmbracelet/glamour) v2 (markdown rendering) +
[asciigraph](https://github.com/guptarohit/asciigraph) (activity chart).

## Run

```sh
go build -o ssh-resume .
./ssh-resume
```

The server binds `127.0.0.1:23234` only (local preview, not exposed to LAN).
An ed25519 host key is generated into `.ssh/` on first run (gitignored).

## Connect

```sh
ssh localhost -p 23234
```

Anonymous auth — no password or key needed.

Keys inside the TUI:

- `←`/`→` or `h`/`l` or `tab` — switch between Overview / Experience / Projects / Contact
- `q` / `esc` / `ctrl+c` — quit

## Edit the content

All resume text lives in [`content.go`](./content.go) as markdown constants
(`overviewMD`, `experienceMD`, `projectsMD`, `contactMD`), plus the fake
"GitHub activity" data points in `activityData`. Edit, rebuild, done.

The avatar shown on the Overview tab is [`assets/avatar.png`](./assets/avatar.png)
— drop in any square PNG (e.g. your 256×256 GitHub avatar) under the same path
to replace it; no rebuild needed, it is loaded at runtime. If the file is
missing, the layout gracefully falls back to text only.

Layout, colors, and animation live in [`model.go`](./model.go); the SSH
server setup is [`main.go`](./main.go).

## Features

- Full-screen rounded-border card with a violet-to-pink gradient border
  (`BorderForegroundBlend`) and a gradient typewriter-animated name.
- Four tabs rendered through Glamour (table, lists, syntax-highlighted
  code block), theme-aware (follows the client terminal's light/dark
  background via `tea.BackgroundColorMsg`).
- ASCII line chart on the Overview tab.
- Half-block (`▀`) truecolor avatar on the Overview tab — one character cell
  per two vertical pixels, rendered once at first use and cached; hidden on
  terminals narrower than 68 columns.
- Handles terminal resize; graceful shutdown on SIGINT/SIGTERM.
