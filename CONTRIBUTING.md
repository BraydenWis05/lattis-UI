# How to work in this repo

Anyone on the team can add work, change things and make pages. Nothing goes live until Brayden approves it.

## This repo is home base

All Lattis work lives here or is linked from here. Don't start a separate repo for a piece of it.

- **One branch for each piece of work.** Lots of branches at once is fine.
- **One folder for each page**, inside `site/`.
- **The hub lists it all:** https://www.lattis.farm/hub/
- **The team Google Doc is the record.** Read it before you start, and log what you changed in your tab before you finish. The doc's link stays out of this repo, because the repo is public. Ask Brayden for it.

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
2. Put an `index.html` in it, plus its images. Any folder name works except `app` and `hub`, which are taken.
3. Give it a clear `<title>`. That is the name shown on the hub.
4. Open a pull request.

Once Brayden approves it, the page is live at `https://www.lattis.farm/booth/` and listed on the hub, `https://www.lattis.farm/hub/`.

Link `../page.css` to get the Lattis look. `site/team-doc/` is a good one to copy.

Follow the brand rules in `.claude/skills/lattis-brand/SKILL.md`. If you use Claude, it reads them for you.

## Change a screen

Read `ui/DESIGN_RULES.md` first. Then, before you open the pull request, run:

```bash
npm run check:rules
npm run build
```

GitHub runs both again on every pull request.
