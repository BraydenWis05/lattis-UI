---
name: lattis-brand
description: Use whenever making or reviewing anything that carries the Lattis brand or logo - app or web screens, slides, posters, social posts, docs, mockups or new UI widgets. Gives the logo rules, colors, type, status language and the per-person layout system in this repo.
---

# Lattis brand

Source of truth: Figma file "User Interface" (key `3o12PsA7e3ORLlmHzaYjNm`), page "Design System":
- Web: frame `1260:90` "Lattis · Application design system (web)"
- Phone: frame `1257:2` "Lattis · App design system (phone)"

If the Figma connector is available, read those frames before guessing. Never ask anyone for a Figma password; the connector uses their own sign-in.

## Rules first
Before designing or reviewing any screen, read `ui/DESIGN_RULES.md` (R1–R22) and `ui/GRID.md`. Cite rules by number when explaining a choice or a review comment. After changing UI code, run `npm run check:rules` and fix anything it reports.

## Feel
Warm, earthy browns and orange, lots of open space. Orange shows up only when something needs the person. Problems are named in plain words ("Urgent", "Needs a look", "Watch"), never with warning icons.

## Logo
- Wordmark "Lattis" in Orbikular TRIAL Regular, color Brown `#463437`, with the lattice logo mark to its left (mark is 15.6px at a 23.4px wordmark, 6px gap).
- Use it only at the top of the sidebar, on title slides and on covers. Never recolor it orange, never put it on a photo without a Rail `#FAF9F5` or White plate, never stretch or outline it.
- Orbikular is for the wordmark and the one page title per screen only. Until the licence is sorted, code falls back to Fraunces.
- The logo-mark SVG is at `ui/public/assets/logo-mark.svg` (from Figma Sidebar component `1263:107`).

## Colors (web)
| Token | Hex | Use |
|---|---|---|
| Ink | #171112 | Main text, titles, values |
| Grey 4 | #736466 | Secondary text, dates, labels |
| Brown | #463437 | The one filled button, menu text, wordmark |
| Grey 6 | #AA9D9F | Kickers, times, counts, menu group labels |
| Orange | #B35E37 | Needs a look / Elevated, the accent clause in a title, active menu bar |
| Line | #E2DBD2 | 1px dividers. Never a box around content |
| Warm | #EFEAE3 | Everything clickable |
| Zone | #F4EFE8 | Icon tiles, the normal band. Not clickable |
| Rail | #FAF9F5 | Sidebar and side panel |
| Green | #5A7A3A | Normal |
| Amber | #B8862B | Watch |
| Red | #A3352B | Severe / Urgent |
| Blue | #4D6B85 | Drone and Vista readings |
| Active menu | #9E512D | Active menu text |
| Accent | #8DB9E3 | Reserved, not used yet |

## Status levels
Normal (green) → Watch (amber) → Elevated, said "Needs a look" (orange) → Severe, said "Urgent" (red). Filled pill only for Severe.

## Type
Roboto Flex Regular for UI text (never heavier than Regular), Roboto Mono for labels, kickers, tags, times and dates. Ramp: page title 40, large heading 24/30, list title 16/21, body 14/20, small 12/16, mono labels 11/14.

## Writing
Talk like a neighbour: "Morning, Carrie Mae. 1 cow needs a look." Lead with what needs the person, then the rest.

## Grid and states
Read `ui/GRID.md` before laying anything out: phone uses one 354px column with 24px margins and 28px between blocks, and every block has a defined "something needs you" and "all fine" version. Final phone screens: Figma file `KpTAmlBTHm3FlJIzwbTiuX` (Final Flows), section `25:3896`.

## Building UI in this repo
- Tokens: `ui/src/styles.css`. Components: `ui/src/components.tsx`. Widgets: `ui/src/widgets.tsx` (`registry`).
- Phone screens: `ui/src/phone.tsx` (`phoneRegistry`), one widget list per tab in the person's `tabs`.
- Screens are shared, never written for one person: `ui/data/screens/<set>.json` holds the blocks per role and device; `ui/data/people/<id>.json` only names the person and picks a set, with optional `overrides`.
- Pages must scale: on desktop, phone screens render in a phone frame and web screens in a browser frame, scaled to fit; on small devices they fill the screen and reflow. To add a new kind of block, add a component to `registry` and reference it by name.
- Data is live: `ui/server/index.js` streams changes over `/api/stream`, so any edit to `ui/data/` or POST to `/api/observe` updates every open screen.
