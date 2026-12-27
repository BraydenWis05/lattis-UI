// Checks the Lattis design rules that can be tested on the source. See DESIGN_RULES.md.
import fs from "node:fs";
import path from "node:path";

const roots = ["src", "data"];
const files = [];
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
  const p = path.join(d, e.name);
  if (e.isDirectory()) walk(p); else if (/\.(tsx?|json|css)$/.test(e.name)) files.push(p);
});
roots.forEach(walk);

// R13: every hex color must be a known token.
const TOKENS = new Set(["171112","736466","463437","aa9d9f","b35e37","ffffff","e2dbd2","efeae3","5a7a3a","f4efe8","faf9f5","4d6b85","a3352b","b8862b","9e512d","8db9e3",
  // from Final Flows: map ground, activity bar grey, transparent tints and shadows built from palette colors
  "e8e1d6","eeeadf","d0c8ca","000"]);
const isTokenish = (hex) => {
  const h = hex.toLowerCase();
  if (TOKENS.has(h)) return true;
  if (h.length === 8 && TOKENS.has(h.slice(0, 6))) return true; // palette color + alpha
  return ["453336"].includes(h.slice(0, 6)); // Figma nav shadow
};

const rules = [
  { id: "R9", re: />\s*(Submit|OK|Ok|Click here)\s*</g, msg: "buttons say the action, not Submit/OK" },
  { id: "R10", re: /Cow #|COW #|"#\d{2,4}\b/g, msg: 'write cow IDs as "Cow 214"' },
  { id: "R6", re: /\b(anomaly|anomalous|alert!|warning|critical|error detected)\b/gi, msg: "plain words; status words are Normal, Watch, Needs a look, Urgent" },
];

let problems = 0;
for (const f of files) {
  const text = fs.readFileSync(f, "utf8");
  const lines = text.split("\n");
  lines.forEach((line, i) => {
    for (const r of rules) {
      r.re.lastIndex = 0;
      if (r.re.test(line) && !line.includes("rules-ignore")) { console.log(`${f}:${i + 1}  ${r.id}  ${r.msg}`); problems++; }
    }
    for (const m of line.matchAll(/#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g)) {
      if (f.endsWith(".json")) continue;
      if (!isTokenish(m[1])) { console.log(`${f}:${i + 1}  R13  #${m[1]} is not a Lattis color token`); problems++; }
    }
  });
}
console.log(problems ? `\n${problems} rule problem(s).` : "All checked rules pass.");
process.exit(problems ? 1 : 0);
