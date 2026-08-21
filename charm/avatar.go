package main

// Half-block avatar rendering: assets/avatar.png is decoded once, box-sampled
// down to a small pixel grid, and turned into a block of "▀" cells where the
// foreground color is the upper pixel and the background color is the lower
// pixel — two vertical pixels per character cell. This works on any truecolor
// terminal (no kitty/sixel protocol needed); Bubble Tea's renderer downsamples
// the colors automatically for clients with weaker color profiles.

import (
	"fmt"
	"image"
	"image/png"
	"os"
	"strings"
	"sync"

	"charm.land/lipgloss/v2"
)

const (
	avatarPath = "assets/avatar.png"

	// avatarCells is the avatar width in character cells. Each cell is one
	// pixel wide and two pixels tall, and terminal cells are roughly twice
	// as tall as they are wide, so avatarCells wide × avatarCells/2 rows
	// keeps the square source image square on screen.
	avatarCells = 22
)

var (
	avatarOnce sync.Once
	avatarArt  string
)

// avatar returns the cached half-block rendering of assets/avatar.png. It is
// computed on first use and never again — the image is static. Returns "" if
// the file is missing or undecodable; callers then skip the avatar layout.
func avatar() string {
	avatarOnce.Do(func() { avatarArt = renderAvatar() })
	return avatarArt
}

func renderAvatar() string {
	f, err := os.Open(avatarPath)
	if err != nil {
		return ""
	}
	defer f.Close()
	img, err := png.Decode(f)
	if err != nil {
		return ""
	}

	rows := avatarCells / 2
	px := boxSample(img, avatarCells, rows*2)

	var b strings.Builder
	for row := 0; row < rows; row++ {
		if row > 0 {
			b.WriteByte('\n')
		}
		top, bot := px[2*row], px[2*row+1]
		// Merge runs of identical (fg, bg) pairs into one Render call to
		// keep the escape-sequence volume down.
		for x := 0; x < avatarCells; {
			run := 1
			for x+run < avatarCells && top[x+run] == top[x] && bot[x+run] == bot[x] {
				run++
			}
			b.WriteString(lipgloss.NewStyle().
				Foreground(lipgloss.Color(top[x])).
				Background(lipgloss.Color(bot[x])).
				Render(strings.Repeat("▀", run)))
			x += run
		}
	}
	return b.String()
}

// boxSample scales img down to w×h pixels by averaging every source pixel in
// each destination box, returning "#RRGGBB" hex strings indexed [y][x].
func boxSample(img image.Image, w, h int) [][]string {
	bounds := img.Bounds()
	sw, sh := bounds.Dx(), bounds.Dy()
	out := make([][]string, h)
	for y := 0; y < h; y++ {
		out[y] = make([]string, w)
		y0, y1 := y*sh/h, (y+1)*sh/h
		if y1 <= y0 {
			y1 = y0 + 1
		}
		for x := 0; x < w; x++ {
			x0, x1 := x*sw/w, (x+1)*sw/w
			if x1 <= x0 {
				x1 = x0 + 1
			}
			var r, g, b, n uint64
			for sy := y0; sy < y1; sy++ {
				for sx := x0; sx < x1; sx++ {
					cr, cg, cb, _ := img.At(bounds.Min.X+sx, bounds.Min.Y+sy).RGBA()
					r += uint64(cr >> 8)
					g += uint64(cg >> 8)
					b += uint64(cb >> 8)
					n++
				}
			}
			out[y][x] = fmt.Sprintf("#%02X%02X%02X", r/n, g/n, b/n)
		}
	}
	return out
}
