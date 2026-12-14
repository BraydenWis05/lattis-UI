# Lattis design rules

The rules every Lattis screen follows, on phone, rancher web and vet web. Numbers are stable: refer to them as "R7" in reviews.
`[checked]` means `npm run check:rules` catches it. The rest are for the people and Claude reviewing a screen.
Grid values and the "something needs you / all fine" version of each block are in `GRID.md`.

## Priority and attention
- **R1 · One thing at the top.** Each screen leads with its single most urgent item. If two cows need a look, the worse one gets the photo card; the rest are rows.
- **R2 · Orange budget.** At most one orange clause in a title and one orange call to action per screen. Orange means "this needs you", nothing else.
- **R3 · Escalation is earned.** Watch (amber) moves to Needs a look (orange) only after a second signal (e.g. Vista plus temperature). Urgent (red) means act within the hour, and only Urgent buzzes the phone.
- **R4 · Calm is confirmed.** The all-fine state always says what was checked and when ("Vista 1 saw all 182 at 5:50 AM"). Never a blank screen.
- **R5 · Empty sections disappear.** A block with nothing true to say is removed, not shown empty.

## Words
- **R6 · Plain words, rancher's voice.** "Standing apart, moving half as much", not "Activity anomaly detected". Status words are only: Normal, Watch, Needs a look, Urgent. `[checked: banned words]`
- **R7 · Numbers come with context.** Compare to her normal or a usual morning: "38% of her normal", "Temp up 1.8°F since last evening".
- **R8 · Say where it came from.** Every row names its source: Vista 1, Wade, Dr. Ruiz, a voice note.
- **R9 · Buttons say the action.** "Open her case", "Send to Dr. Ruiz", "She's fine". Never Submit, OK, Click here. `[checked]`
- **R10 · Cow IDs are written one way.** `Cow 214` in Roboto Mono; `COW 214` inside an all-caps kicker. Never "#214", "Cow #214" or a bare "214" as a label. `[checked]`
- **R11 · Times and dates.** Times as `5:40 AM`; dates as `Nov 5` in rows, `Thursday, November 5` in the header kicker. No 24-hour times, no "2 hrs ago".

## Look and layout
- **R12 · Rules, not boxes.** Separate content with 1px Line `#E2DBD2` and whitespace. Borders and shadows only on the floating nav, sheets and the mic.
- **R13 · Tokens only.** Colors, type and spacing come from `src/styles.css` variables or the Figma palette; no new hex values. `[checked]`
- **R14 · One display face moment.** Orbikular (Fraunces fallback) is for the page title and the wordmark only. Roboto Flex never heavier than Regular on web.
- **R15 · Problems in words, not icons.** No warning triangles or red badges; the status word carries the meaning.
- **R16 · Photos are evidence.** A photo appears only when it shows that cow or that problem. No decorative stock.
- **R17 · Phone is one column, thumb-first.** 24px margins, 354px column. The nav and mic never move; primary actions sit in the bottom half.

## Behavior
- **R18 · Works with no signal.** Anything written or said saves on the phone first and shows "Waiting to send" until it syncs.
- **R19 · Never lose or guess a voice note.** If the cow isn't clear, ask ("Pick a cow"); confirm what was heard ("Is this right?") before filing.
- **R20 · Night mode for calving.** 10 PM–5 AM only Urgent can wake someone; screens dim.

## Rancher and vet
- **R21 · Same facts, different questions.** The rancher sees "what do I do now"; the vet sees "do I need to drive out". Same data, block order set by role in `data/people/<id>.json`.
- **R22 · Nothing reaches the vet without the rancher.** Cases go to the vet only after "Send to Dr. Ruiz"; until then they read "Not sent to Dr. Ruiz yet".

## Changing a rule
Add or change a rule here in a pull request, with the screen that prompted it. Don't renumber; retire a rule by striking it through.
