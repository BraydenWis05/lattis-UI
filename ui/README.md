# Lattis UI

The screens: rancher phone app, rancher web and vet web. Paths below are inside `ui/`; run the commands from the top of the repo.

One set of components from the Lattis Figma design system, arranged differently for each person and kept live by the data server.

```
data/herd.json            the shared dataset (cows, entries, cases)
data/screens/<set>.json   shared screen sets: rancher-phone, rancher-web, vet-web
data/people/<id>.json     a person: name, account line, which screen set, optional overrides
server/index.js           live data server (SSE), no dependencies
src/widgets.tsx           widget registry: name -> component
src/web.tsx               website pages; src/phone.tsx has the phone app
src/datasets.ts           reads an added CSV or JSON file
```

## Run

```bash
npm install
npm run dev        # data server on :4000 + web on :5173
npm run simulate   # optional: fake live readings every 3s
```

Open `http://localhost:5173`. Lattis is one product for everyone, shown on desktop or phone. Ranchers and the vet use the same menu and the same herd.

## The Controls sidebar
- **View on**: switch between Desktop and Phone. You stay on the same page (Herd to Herd, Cow 214 to Cow 214). `?view=phone` opens the phone. The older single-role screens still open with `?person=carrie`, `dale`, `wade` or `dr-ruiz`.
- **Dataset**: pick a test herd, or add your own CSV or JSON (button, or drop the file on the sidebar). Added datasets are kept in that browser. "Undo edits" reloads the dataset; "Save a copy" keeps your edits.
- **Showing on this page**: turn blocks on and off. Choices are kept per screen set, so Dale and Wade share them.
- **Edit / Edit cows / Make something happen**: change the page's data, change cows, send a note, or run the fake vision model.

CSV columns: `cow` (required), `pasture`, `status` (Normal, Watch, Needs a look, Urgent), `issue`, `movement` (% of her normal), `temp`, `normal temp`, `due`, `sent to vet`. Anything not in the file is worked out from the cows or left empty.

Buttons in the app change the shared herd (`src/actions.ts`), so a case sent on the desktop shows up on the phone, and so does Dr. Ruiz's answer.

## Design rules
`DESIGN_RULES.md` lists the rules (R1–R22) every screen follows; `npm run check:rules` checks the ones that can be tested automatically.

## Online preview
Every push to the default branch publishes the app to GitHub Pages: https://www.lattis.farm/app/ (without the data server it runs on the bundled data and the bar says PREVIEW).

## Screens and people
Screens are not tied to a person. Each set in `data/screens/` defines the blocks for one role and device; a person file just picks a set (`"screens": "rancher-phone"`) and fills in their name. To change everyone's rancher phone, edit `data/screens/rancher-phone.json`. To change one person only, add an `overrides` object to their file (e.g. a different `tabs` or `main` list).

## Sizes
On a computer, the phone app shows in a phone frame and the websites in a browser-window frame, both scaled to fit the window. On a real phone the app fills the screen, and the websites reflow (the side panel drops below, the sidebar becomes a scrolling top bar).

## Change the layout
Saving any file in `data/` updates open screens immediately. A rules engine or AI can write these files too; it can only use widgets that exist in the registry, so the result stays on-brand.

## Feed in real data
Replace `data/herd.json`, or POST to `/api/herd/patch` and `/api/observe` from the drone, phone app or a database job.

## Known gaps
- Orbikular TRIAL isn't bundled; Fraunces stands in.
- Vista video, sending a drone and message settings are stand-ins; nothing real is connected yet.
- The map art has three fixed pastures (North, East, South). Cows in other pastures are drawn in the North one.
