// Captures every coded Lattis phone screen (from the lattis repo running on LATTIS_URL) into audit/screens/.
// Usage: LATTIS_URL=http://localhost:3000 node scripts/capture-lattis.cjs <path to lattis repo>
const fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const repo = process.argv[2] || "../lattis";
const base = process.env.LATTIS_URL || "http://localhost:3000";
const src = fs.readFileSync(path.join(repo, "src/app/phone/app/routes.ts"), "utf8");
const routes = [...src.matchAll(/slug: "([^"]+)", name: "([^"]+)", group: "([^"]+)"/g)].map(([, slug, name, group]) => ({ slug, name, group }));
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 600, height: 1100 }, deviceScaleFactor: 2 });
  for (const r of routes) {
    await p.goto(`${base}/phone/${r.slug}/`, { waitUntil: "networkidle" });
    await p.waitForTimeout(400);
    const glass = await p.$('[class*="glass"]');
    await glass.screenshot({ path: `audit/screens/${r.slug}.png` });
    console.log("captured", r.slug);
  }
  const commit = require("child_process").execSync("git rev-parse --short HEAD", { cwd: repo }).toString().trim();
  fs.writeFileSync("audit/screens.json", JSON.stringify({ capturedAt: new Date().toISOString(), commit, routes }, null, 2));
  await b.close();
})();
