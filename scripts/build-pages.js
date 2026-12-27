// Puts the published website together: site/ is the home page and any public pages, the UI
// prototype goes under app/. Run through `npm run build`, which builds ui/ first.
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const at = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));

if (fs.existsSync(at("site/app"))) throw new Error("site/app/ is a reserved name. Pick another folder name.");
fs.rmSync(at("dist"), { recursive: true, force: true });
fs.cpSync(at("site"), at("dist"), { recursive: true });
fs.cpSync(at("ui/dist"), at("dist/app"), { recursive: true });
