# Lattis UI

One set of components from the Lattis Figma design system, arranged differently for each person and kept live by the data server.

```
data/herd.json            the shared dataset (cows, entries, cases)
data/screens/<set>.json   shared screen sets: rancher-phone, rancher-web, vet-web
data/people/<id>.json     a person: name, account line, which screen set, optional overrides
server/index.js           live data server (SSE), no dependencies
src/widgets.tsx           widget registry: name -> component
```

## Run

```bash
npm install
npm run dev        # data server on :4000 + web on :5173
npm run simulate   # optional: fake live readings every 3s
```

Open `http://localhost:5173/?person=dale` (rancher phone, matches the Final Flows screens), `?person=carrie` (rancher web) or `?person=dr-ruiz` (vet web). The dev bar's second menu flips between "Something needs you" and "All fine"; see `GRID.md`. The bar at the bottom switches person and files a voice-style note ("214 is limping"), which shows up live on every screen.

## Design rules
`DESIGN_RULES.md` lists the rules (R1–R22) every screen follows; `npm run check:rules` checks the ones that can be tested automatically.

## Online preview
Every push to this branch builds and publishes the app to GitHub Pages: https://braydenwis05.github.io/lattis-UI/?person=dale (without the data server it runs on the bundled data and the bar says PREVIEW).

## Games
Each game is one self-contained page in `public/games/<name>/index.html`, published at `lattis.farm/games/<name>`:
- `cow-quiz`: What type of cow are you? Edit `games-src/cow-quiz/page-template.html`, then run `python3 games-src/cow-quiz/build.py`.
- `kessler-ranch`: Real Housewives of Kessler Ranch
- `night-watch`: Night watch

## Screens and people
Screens are not tied to a person. Each set in `data/screens/` defines the blocks for one role and device; a person file just picks a set (`"screens": "rancher-phone"`) and fills in their name. To change everyone's rancher phone, edit `data/screens/rancher-phone.json`. To change one person only, add an `overrides` object to their file (e.g. a different `tabs` or `main` list).

## Sizes
On a computer, the phone app shows in a phone frame and the websites in a browser-window frame, both scaled to fit the window. On a real phone the app fills the screen, and the websites reflow (the side panel drops below, the sidebar becomes a scrolling top bar).

## Change the layout Saving any file in `data/` updates open screens immediately. A rules engine or AI can write these files too; it can only use widgets that exist in the registry, so the result stays on-brand.

## Feed in real data
Replace `data/herd.json`, or POST to `/api/herd/patch` and `/api/observe` from the drone, phone app or a database job.

## Known gaps
- Orbikular TRIAL isn't bundled; Fraunces stands in.
- Phone: the four tab screens are built; detail screens (Cow 214, case flow, calving night, mic flow) are next.
- Web: only Today is built; other sidebar items are stubs.
