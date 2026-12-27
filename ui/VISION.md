# Connecting the vision model

The vision model sends what it saw to the data server. The server turns that into herd changes, then
`data/rules.json` decides how each screen rearranges. Every open screen updates within a second.

## 1. Send a run

`POST http://localhost:4000/api/vision`

```json
{
  "source": "Vista 1",
  "time": "6:40 AM",
  "detections": [
    { "cow": "087", "pasture": "South pasture", "label": "down", "confidence": 0.91, "note": "by the south tank", "image": "https://…/frame.jpg" },
    { "label": "grazing", "confidence": 0.95 }
  ]
}
```

| field | needed | meaning |
|---|---|---|
| `cow` | if known | tag number. Leave it out for a herd-level count (e.g. one more cow grazing). New tags are added. |
| `label` | yes | what the model saw. Must be a label in `data/vision.json`. |
| `confidence` | yes | 0 to 1. Below `minConfidence` (0.6) it is skipped, not shown. |
| `pasture`, `note`, `image` | no | shown on the cow's card and page. |

The reply says how many detections were used and skipped.

## 2. Map your labels — `data/vision.json`

Each model label maps to a status (`Normal`, `Elevated` = "Needs a look", `Severe` = "Urgent"), the
plain words shown to the rancher, which activity bar it counts toward, and `movement` (percent of her normal) to show on her card. Rename the keys to match
your model's class names; no code change needed.

## 3. Decide how screens change — `data/rules.json`

Each rule: `when` the herd matches, `do` these moves on these screen sets. Conditions: `anyLevel`,
`allFine`, `calvingWithinDays`, `visionSaw` (a label from the last run). Moves: `moveToTop` or `hide`
a block on a phone `tab` or web `area`. Edit the file while the server runs and screens update.

## Try it without the model

- In the app, open **Mock data** (right side): pick a fake dataset, build a fake model run by hand
  (cow, label, confidence), or tap a preset. Works on GitHub Pages too, no server needed.
- With the server running: `npm run vision -- cow-down` (also `calving`, `isolated`, `all-clear`).
