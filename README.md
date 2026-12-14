# Lattis UI

One set of components from the Lattis Figma design system, arranged differently for each person and kept live by the data server.

```
data/herd.json            the shared dataset (cows, entries, cases)
data/people/<id>.json     one layout per person: role, surface (web/phone), widgets
server/index.js           live data server (SSE), no dependencies
src/widgets.tsx           widget registry: name -> component
```

## Run

```bash
npm install
npm run dev        # data server on :4000 + web on :5173
npm run simulate   # optional: fake live readings every 3s
```

Open `http://localhost:5173/?person=carrie` (rancher web), `?person=dr-ruiz` (vet web) or `?person=wade` (phone). The bar at the bottom switches person and files a voice-style note ("214 is limping"), which shows up live on every screen.

## Make someone's UI
Copy a file in `data/people/`, change `role`, `surface` and the `main`/`rail` widget lists. Saving it updates open screens immediately. A rules engine or AI can write these files too; it can only use widgets that exist in the registry, so the result stays on-brand.

## Feed in real data
Replace `data/herd.json`, or POST to `/api/herd/patch` and `/api/observe` from the drone, phone app or a database job.

## Known gaps
- Logo mark and herd nav icon SVGs were not exported from Figma (the host was blocked during the build); a placeholder and a Material icon stand in.
- Orbikular TRIAL isn't bundled; Fraunces stands in.
- Only the Today screen is built; Herd, Map, Calendar, Cases are nav stubs.

## Review mode (stress-test the design)
Open `http://localhost:5173/?mode=review`. It generates a screen for a role + surface from stress data (`normal`, `crisis`, `quiet`, `big-herd`, `drone-miss` where the vision counter comes up short, `long-text`).
- **move**: drag widgets by their handle, between main and rail; rename or remove them; add any registry widget.
- **draw**: mark up the screen in red.
- **pin**: click to leave a note on a spot (it records which widget you clicked).
- **screenshots**: upload, drag in or paste (Ctrl/Cmd+V) images, e.g. the real app on a phone or a sketch, each with a caption. Stored in `reviews/img/` and listed with the notes by `npm run learn`.
- Rate it 1–5, write what's wrong, **Save**. Each review goes to `reviews/r-*.json` (generated layout, your final layout, drawings, notes).

Every save re-runs the learner (`npm run learn` prints it), which writes `reviews/learned.json`: per role/surface, how often each widget is wanted, where it goes, its usual title, and all the notes. The generator reads that file, so the next screens follow your edits and get less random as reviews pile up.

Before anything ships, `npm run check` renders every role × surface × scenario in Chromium and fails on things a reviewer would catch: sideways overflow, Greeting not first, a rail on phone, duplicates, nothing telling the person what needs them, console errors. Screenshots go to `reviews/shots/`.

## Team design audit (shared link)
`audit/` is a review board for the real Lattis rancher app (`BraydenWis05/lattis`), one screen at a time, published as a Claude artifact. Around each screen, teammates stick notes (N), pin comments on the design (C), draw (P), stamp reactions (S), drop or paste images, and give it 1-5 stars. Everything saves to the artifact's shared database (`items`, `ratings`). Claude reads it and writes its takeaways per screen to `learned/<screen>`, which shows in the side panel.

Refresh the screens after the app changes: run the Lattis app (`npm run dev` in that repo), then
`node scripts/capture-lattis.cjs ../lattis`, and republish `audit/`.
