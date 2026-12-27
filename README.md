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

## Rules

This repo is the team's home base. Anyone on the team can add work or a page, and nothing goes live until Brayden approves it.

1. **Never push to the default branch.** It publishes the live site.
2. **One branch for each piece of work**, named `yourname/what-it-is`, like `finley/booth-page`.
3. **Open a pull request** when it's ready. Brayden approves it. Nobody merges their own.
4. **One folder for each page**, inside `site/`. Everything in there is public.
5. **Stay in your area.** Ask before you change someone else's work.
6. **Keep team-only things out.** No private notes or links, passwords, raw interviews, participant details or Orbikular font files.
7. **Log it in the team Google Doc.** Read the doc before you start, and log what you changed before you finish.

These apply to Claude and other AI agents too. Who owns which folder and how to add a page: `CONTRIBUTING.md`.

## Run the screens

```bash
npm install
npm run dev
```

Then open `http://localhost:5173/?person=dale`. More in `ui/README.md`.

## Publishing

`npm run build` puts the home page and the app together in `dist/`. Every push to the default branch publishes it:

- Home page: https://lattis.farm/
- App: https://lattis.farm/app/?person=dale
- Games: https://lattis.farm/games/cow-quiz/, https://lattis.farm/games/kessler-ranch/ and https://lattis.farm/games/night-watch/

The picture each link shows when it is shared (1200 x 630) is in `site/share/`.

Each game is one self-contained page in `site/games/<name>/index.html`. For the cow quiz, edit `games-src/cow-quiz/page-template.html`, then run `python3 games-src/cow-quiz/build.py`.

## This repo is public

Keep out passwords, keys, raw interviews, participant details and licensed font files. Keep very large files (video, raw CAD) in Drive or Figma and link to them.
