package main

import (
	"image/color"
	"strings"
	"time"

	tea "charm.land/bubbletea/v2"
	"charm.land/glamour/v2"
	"charm.land/lipgloss/v2"
	"github.com/guptarohit/asciigraph"
)

// Gradient stops used for the border and the name. The third stop wraps the
// blend back to the start so the border gradient is seamless.
var (
	gradA = lipgloss.Color("#7D56F4") // violet
	gradB = lipgloss.Color("#FF6AD5") // pink
)

const typeSpeed = 40 * time.Millisecond

// typeMsg drives the typewriter animation for the name in the title bar.
type typeMsg struct{}

func typeTick() tea.Cmd {
	return tea.Tick(typeSpeed, func(time.Time) tea.Msg { return typeMsg{} })
}

type model struct {
	width  int
	height int
	tab    int
	typed  int  // how many runes of the name are visible
	isDark bool // terminal background, set via tea.BackgroundColorMsg

	body string // glamour-rendered content of the active tab, cached
}

func newModel() model {
	return model{width: 80, height: 24, isDark: true}
}

func (m model) Init() tea.Cmd {
	return tea.Batch(tea.RequestBackgroundColor, typeTick())
}

func (m model) Update(msg tea.Msg) (tea.Model, tea.Cmd) {
	switch msg := msg.(type) {
	case tea.BackgroundColorMsg:
		m.isDark = msg.IsDark()
		m.body = m.renderBody()

	case tea.WindowSizeMsg:
		m.width, m.height = msg.Width, msg.Height
		m.body = m.renderBody()

	case typeMsg:
		if m.typed < len([]rune(resumeName)) {
			m.typed++
			return m, typeTick()
		}

	case tea.KeyPressMsg:
		switch msg.String() {
		case "q", "esc", "ctrl+c":
			return m, tea.Quit
		case "right", "l", "tab":
			m.tab = (m.tab + 1) % len(tabNames)
			m.body = m.renderBody()
		case "left", "h", "shift+tab":
			m.tab = (m.tab + len(tabNames) - 1) % len(tabNames)
			m.body = m.renderBody()
		}
	}
	return m, nil
}

func (m model) View() tea.View {
	if m.body == "" {
		m.body = m.renderBody()
	}

	// In lipgloss v2, Style.Width includes the border, so the usable content
	// area is the card width minus border (2) and horizontal padding (2).
	cardW := max(m.width, 24)
	contentW := cardW - 4
	contentH := max(m.height-2, 10) // minus top/bottom border

	header := m.renderHeader(contentW)
	tabs := m.renderTabs(contentW)
	footer := m.renderFooter(contentW)

	used := lipgloss.Height(header) + lipgloss.Height(tabs) + lipgloss.Height(footer)
	body := fitHeight(m.body, contentH-used)

	card := lipgloss.NewStyle().
		Border(lipgloss.RoundedBorder()).
		BorderForegroundBlend(gradA, gradB, gradA).
		Padding(0, 1).
		Width(cardW).
		Render(strings.Join([]string{header, tabs, body, footer}, "\n"))

	v := tea.NewView(card)
	v.AltScreen = true
	v.WindowTitle = resumeName
	return v
}

// renderHeader draws the typewriter name with a per-rune gradient, the job
// title, and a rule underneath.
func (m model) renderHeader(w int) string {
	runes := []rune(resumeName)
	shown := runes[:min(m.typed, len(runes))]

	var name strings.Builder
	if len(shown) > 0 {
		colors := lipgloss.Blend1D(len(runes), gradA, gradB)
		for i, r := range shown {
			name.WriteString(lipgloss.NewStyle().Bold(true).Foreground(colors[i]).Render(string(r)))
		}
	}
	if len(shown) < len(runes) { // cursor while typing
		name.WriteString(lipgloss.NewStyle().Foreground(gradB).Render("▌"))
	}

	dim := lipgloss.NewStyle().Foreground(m.subtle())
	line := name.String() + dim.Render("  ·  "+resumeTitle)
	rule := lipgloss.NewStyle().Foreground(m.faint()).Render(strings.Repeat("─", w))
	return line + "\n" + rule
}

func (m model) renderTabs(w int) string {
	active := lipgloss.NewStyle().
		Bold(true).
		Foreground(lipgloss.Color("#FFFDF5")).
		Background(gradA).
		Padding(0, 1)
	inactive := lipgloss.NewStyle().Foreground(m.subtle()).Padding(0, 1)

	parts := make([]string, len(tabNames))
	for i, name := range tabNames {
		if i == m.tab {
			parts[i] = active.Render(name)
		} else {
			parts[i] = inactive.Render(name)
		}
	}
	return lipgloss.JoinHorizontal(lipgloss.Top, parts...)
}

func (m model) renderFooter(w int) string {
	help := "←/→ or h/l: switch tab · q: quit"
	return lipgloss.NewStyle().Foreground(m.subtle()).Width(w).AlignHorizontal(lipgloss.Center).Render(help)
}

// renderBody renders the active tab's markdown through glamour, appending the
// activity chart on the Overview tab. On the Overview tab the (cached)
// half-block avatar sits to the left of the text when the terminal is wide
// enough; if the avatar asset is missing the layout falls back to text only.
func (m model) renderBody() string {
	styleName := "light"
	if m.isDark {
		styleName = "dark"
	}
	wrap := max(m.width-8, 20)

	av := ""
	if m.tab == 0 && m.width >= 68 {
		av = avatar() // "" when assets/avatar.png is unavailable
	}
	if av != "" {
		wrap = max(m.width-8-avatarCells-2, 20) // leave room for avatar + gap
	}

	r, err := glamour.NewTermRenderer(
		glamour.WithStandardStyle(styleName),
		glamour.WithWordWrap(wrap),
	)
	if err != nil {
		return err.Error()
	}

	md := [...]string{overviewMD, experienceMD, projectsMD, contactMD}[m.tab]
	out, err := r.Render(md)
	if err != nil {
		return err.Error()
	}
	out = strings.Trim(out, "\n")

	if m.tab == 0 {
		out += "\n\n" + m.renderChart(wrap)
	}
	if av != "" {
		handle := lipgloss.NewStyle().
			Foreground(m.subtle()).
			Width(avatarCells).
			AlignHorizontal(lipgloss.Center).
			Render("@CrzMarvin")
		out = lipgloss.JoinHorizontal(lipgloss.Top, av+"\n"+handle, "  ", out)
	}
	return out
}

// renderChart draws the fake "GitHub activity" sparkline.
func (m model) renderChart(w int) string {
	graph := asciigraph.Plot(activityData,
		asciigraph.Height(5),
		asciigraph.Width(min(w-10, 56)),
		asciigraph.Precision(0),
		asciigraph.SeriesColors(asciigraph.Orchid),
	)
	label := lipgloss.NewStyle().Bold(true).Foreground(gradB).Render("GitHub activity")
	sub := lipgloss.NewStyle().Foreground(m.subtle()).Render(" (last 14 weeks, fake data)")
	return lipgloss.NewStyle().PaddingLeft(2).Render(label + sub + "\n" + graph)
}

// subtle returns a muted foreground color for the current theme.
func (m model) subtle() color.Color {
	return lipgloss.LightDark(m.isDark)(lipgloss.Color("#6B6B6B"), lipgloss.Color("#9B9B9B"))
}

// faint returns an even fainter color, used for rules.
func (m model) faint() color.Color {
	return lipgloss.LightDark(m.isDark)(lipgloss.Color("#D0D0D0"), lipgloss.Color("#3A3A3A"))
}

// fitHeight pads or truncates s to exactly h lines so the footer stays pinned
// to the bottom of the card.
func fitHeight(s string, h int) string {
	if h < 1 {
		h = 1
	}
	lines := strings.Split(s, "\n")
	if len(lines) > h {
		lines = lines[:h-1]
		lines = append(lines, lipgloss.NewStyle().Faint(true).Render("  …"))
	}
	for len(lines) < h {
		lines = append(lines, "")
	}
	return strings.Join(lines, "\n")
}

