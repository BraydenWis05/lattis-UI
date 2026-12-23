# How to work in this repo

Anyone on the team can add work, change things and make pages. Nothing goes live until Brayden approves it.

## The rules

1. **Never push to the default branch.** It publishes the live site.
2. **Make your own branch** for each piece of work, named `yourname/what-it-is`, like `finley/booth-page`.
3. **Open a pull request** when it's ready to look at. Say what changed, and add a screenshot if it's something you can see.
4. **Brayden approves it.** Don't merge your own pull request, and don't merge someone else's.
5. **Stay in your area.** If you need to change someone else's work, ask them first and tag them in the pull request.
6. **This repo is public.** No passwords, keys, raw interviews, participant details, private links or Orbikular font files.
7. **Keep big files out.** Video and raw CAD go in Drive or Figma; link to them. Keep images under 1 MB when you can.

These rules cover Claude and other AI agents too. An agent never merges, and never pushes to the default branch.

## Who works where

| Person | Folders |
|---|---|
| Brayden | `site/`, `ui/` (phone app), `presentations/` |
| Chris | `ui/` (rancher web) |
| Finley | `service/`, `ui/` (vet web) |
| Bess | `brand/` |
| Drake | `research/`, `vista/` (drone research) |
| Joaquin | `vista/`, `sonora/` |

## Add a page

1. Make a folder in `site/` with a short lowercase name, like `site/booth/`.
2. Put an `index.html` in it, plus its images. Any folder name works except `app`, which is taken.
3. Open a pull request.

Once Brayden approves it, the page is live at `https://braydenwis05.github.io/lattis-UI/booth/`.

Follow the brand rules in `.claude/skills/lattis-brand/SKILL.md`. If you use Claude, it reads them for you.

## Change a screen

Read `ui/DESIGN_RULES.md` first. Then, before you open the pull request, run:

```bash
npm run check:rules
npm run build
```

GitHub runs both again on every pull request.
