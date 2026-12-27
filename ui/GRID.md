# Lattis grid and states

Measured from the Figma "Final Flows" phone screens (Today 25:4366, Herd 25:4570, Vet 25:5284, Map 25:6574)
and the web design system (sidebar 1263:103, list row 1263:510). Tokens live in `src/styles.css`.

## Phone grid
| Token | Value | What it is |
|---|---|---|
| `--ph-w` | 402 | Frame width (iPhone 16 Pro) |
| `--ph-margin` | 24 | Left and right margin. Everything starts at x=24 |
| `--ph-col` | 354 | One content column. No multi-column layouts on phone |
| `--ph-top` | 90 | Content starts under the status bar |
| `--ph-block-gap` | 28 | Space between blocks (header, tabs, sections) |
| `--ph-row-pad` | 12 | Top and bottom padding of a list row; rows split by a 1px Line rule |
| `--ph-bottom` | 140 | Space kept clear for the floating nav and mic |

Inside blocks: header lines 10 apart; feature card 16; section title to its content 6–10; buttons sit 6 apart.
Media sizes: feature photo 354×170 (r4), list thumb 64×44 (r4), suggestion photo 80×72 (r4).
Floating nav: 64 tall, 24 from the left and bottom; the mic is 64×64, 24 from the right. A 116px fade sits behind them.

## Web grid
Sidebar 232 (Rail, 31 top / 20 side padding, items 9/10 padding, 4 gap) · main column with 40/56 padding ·
right rail 340 (Rail, 40/24). List rows 105 tall, 12 padding, 14 gap, 72×48 icon tile.

## Every block, in both states
Orange only appears when something needs the person. Problems are named in words, not icons.
Switch states with the "Something needs you / All fine" menu in the dev bar.

| Block | Something needs you | All fine |
|---|---|---|
| Page title | Neutral lead + orange clause: "Morning, Dale. **1 cow needs a look.**" | Lead only, no orange: "Morning, Dale." |
| Header sub-line | What was checked and when | Same |
| Filter tabs (Today) | Counts per bucket | Same tabs, "Needs you now 0" |
| Feature cow (Today) | Photo, tag + status word, headline, detail, filled "Open her case" | Replaced by one calm line with a green check: "Nothing needs you right now" + what Vista saw and the next pass |
| Feed list (Today) | Shown | Shown (FYIs and records still matter) |
| What they're doing (Herd) | Bar includes the orange "Apart from the herd" slice; note ends in orange | No orange slice; note reads "Same as a usual morning." |
| Calving watch | Always shown; next cow due in orange | Same |
| Worth knowing | Cows with a problem first, then treatment and calving | Only treatment and calving cows; hidden if none |
| Might need a case (Vet) | Vista suggestion with "Open a case" / "She's fine" | Section removed |
| Open cases (Vet) | Featured case photo with orange "Right now" pill, then rows | No featured case; rows only |
| Map | Cow highlighted with halo, path since last evening, label, orange legend entry | Herd dots only, no highlight or orange legend |
| Worth knowing (Map) | The highlighted cow | Hidden |

Rules of thumb:
1. A section with nothing true to say disappears; never show an empty box.
2. Calm state still says what was checked ("Vista 1 saw all 182 at 5:50 AM"), so "nothing" reads as confirmed, not missing.
3. Severity goes Watch (amber) → Needs a look (orange) → Urgent (red, filled pill). Only one orange clause per title.
