// Puts the published website together: site/ is the home page and team pages, the UI prototype
// goes under app/, and hub/ lists everything. Run through `npm run build`, which builds ui/ first.
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const at = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

for (const name of ["app", "hub"]) {
  if (fs.existsSync(at(`site/${name}`))) throw new Error(`site/${name}/ is a reserved name. Pick another folder name.`);
}

fs.rmSync(at("dist"), { recursive: true, force: true });
fs.cpSync(at("site"), at("dist"), { recursive: true });
fs.cpSync(at("ui/dist"), at("dist/app"), { recursive: true });

// Every folder in site/ with an index.html is a page. Its <title> is the name shown on the hub.
const pages = fs.readdirSync(at("site"), { withFileTypes: true })
  .filter((d) => d.isDirectory() && fs.existsSync(at(`site/${d.name}/index.html`)))
  .map((d) => {
    const title = fs.readFileSync(at(`site/${d.name}/index.html`), "utf8").match(/<title>([^<]+)<\/title>/i)?.[1].trim();
    return { href: `../${d.name}/`, title: title ? title : esc(d.name), note: `/${d.name}/` };
  })
  .sort((a, b) => a.title.localeCompare(b.title));

const surfaces = { "rancher-phone": "Phone app", "rancher-web": "Rancher web", "vet-web": "Vet web" };
const screens = fs.readdirSync(at("ui/data/people")).filter((f) => f.endsWith(".json")).map((f) => {
  const p = JSON.parse(fs.readFileSync(at(`ui/data/people/${f}`), "utf8"));
  return { href: `../app/?person=${encodeURIComponent(p.id)}`, title: esc(p.name), note: surfaces[p.screens] ?? esc(p.screens) };
});

const repo = "https://github.com/BraydenWis05/lattis-UI";
const work = [
  { href: `${repo}/branches`, title: "Branches", note: "What everyone is working on" },
  { href: `${repo}/pulls`, title: "Pull requests", note: "Waiting for Brayden" },
  { href: `${repo}/blob/HEAD/CONTRIBUTING.md`, title: "Team rules", note: "How to add work or a page" },
];

const list = (items) => `<ul>${items.map((i) => `<li><a href="${i.href}">${i.title}</a><span>${i.note}</span></li>`).join("")}</ul>`;
const html = fs.readFileSync(at("scripts/hub.html"), "utf8")
  .replace("{{pages}}", () => list([{ href: "../", title: "Home page", note: "/" }, ...pages]))
  .replace("{{screens}}", () => list(screens))
  .replace("{{work}}", () => list(work));
fs.mkdirSync(at("dist/hub"));
fs.writeFileSync(at("dist/hub/index.html"), html);
