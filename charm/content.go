package main

// Resume content. Everything here is placeholder text — edit freely.

const (
	resumeName  = "Cai Xin (CrzMarvin)"
	resumeTitle = "Software Engineer"
)

var tabNames = []string{"Overview", "Experience", "Projects", "Contact"}

const overviewMD = `
Hi, I'm **Cai Xin** — a software engineer who enjoys building small, sharp
tools and composing them into systems. This is placeholder intro text:
replace it with two or three sentences about what you do and what you care
about. (Yes, you are reading a resume over SSH.)

**Skills:** ` + "`Go`" + ` · ` + "`TypeScript`" + ` · ` + "`Distributed Systems`" + ` · ` + "`TUI`"

const experienceMD = `
## Experience

| Period    | Company          | Role                                    |
|-----------|------------------|-----------------------------------------|
| 2023–now  | Cool Things Inc. | Responsible for XXX (placeholder)       |
| 2020–2023 | Elsewhere Ltd.   | Responsible for YYY (placeholder)       |

- Shipped *placeholder achievement one* — replace with something real.
- Led *placeholder achievement two* — numbers make this line better.
`

const projectsMD = `
## Projects

1. **ssh-resume** — this thing. A terminal resume served over SSH,
   built with Wish + Bubble Tea + Lip Gloss (placeholder blurb).
2. **toolbox** — a grab-bag of small CLI utilities (placeholder blurb).
3. **sandbox** — experiments that occasionally graduate (placeholder blurb).
`

const contactMD = "## Contact\n\n```yaml\nname:   Cai Xin (CrzMarvin)\nemail:  Lemon_Rum@outlook.com\ngithub: github.com/CrzMarvin\nssh:    ssh localhost -p 23234\n```\n\nPrefer email for anything serious; issues and PRs also welcome."

// Fake "GitHub activity" data — fourteen data points, purely decorative.
var activityData = []float64{2, 5, 3, 8, 6, 11, 7, 12, 9, 15, 10, 14, 18, 13}
