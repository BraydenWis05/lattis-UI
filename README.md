# Lattis

A cattle health and monitoring system that links ranchers with their own vet. This repo holds the whole project.

| Folder | What goes in it |
|---|---|
| `site/` | The public home page |
| `ui/` | The screens: rancher phone app, rancher web, vet web |
| `vista/` | The drone |
| `sonora/` | The on-rancher monitoring device |
| `service/` | On-the-ground service design and the Demo Day booth |
| `brand/` | Logo, color, type, social |
| `research/` | Findings that are fine to publish |
| `presentations/` | Exported decks and posters |

Most folders start with just a README. Add to them as work comes in.

## Add your work

Read `CONTRIBUTING.md`: make a branch, open a pull request, and Brayden approves it before it goes live.

## Run the screens

```bash
npm install
npm run dev
```

Then open `http://localhost:5173/?person=dale`. More in `ui/README.md`.

## Publishing

`npm run build` puts the home page and the app together in `dist/`. Every push to the default branch publishes it:

- Home page: https://www.lattis.farm/
- Hub, which lists every page, screen and branch: https://www.lattis.farm/hub/
- App: https://www.lattis.farm/app/?person=dale

## This repo is public

Keep out passwords, keys, raw interviews, participant details and licensed font files. Keep very large files (video, raw CAD) in Drive or Figma and link to them.
