// Lattis live data server. No dependencies.
// - GET  /api/people            list of people
// - GET  /api/people/:id        that person's layout spec
// - GET  /api/herd              current herd dataset
// - GET  /api/stream?person=id  Server-Sent Events: pushes herd + layout on every change
// - POST /api/observe           {"text":"214 is limping","by":"Wade"} files an observation
// - POST /api/herd/patch        {"cowId":"214","level":"Severe"} changes a cow
// Editing any file under data/ also pushes the change to every open screen.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { makeHerd, SCENARIOS } from "./stress.js";
import { generate } from "./generate.js";
import { learn, loadReviews, REVIEWS } from "./learn.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "data");
const PORT = Number(process.env.PORT || 4000);

let herd = readJson("herd.json");
const clients = new Set(); // { res, person }

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
}
function readPerson(id) {
  if (!/^[a-z0-9-]+$/.test(id)) return null;
  try { return readJson(`people/${id}.json`); } catch { return null; }
}
function listPeople() {
  return fs.readdirSync(path.join(root, "people"))
    .filter((f) => f.endsWith(".json"))
    .map((f) => {
      const p = readJson(`people/${f}`);
      return { id: p.id, name: p.name, role: p.role, surface: p.surface };
    });
}
function send(c) {
  const layout = readPerson(c.person);
  c.res.write(`data: ${JSON.stringify({ herd, layout })}\n\n`);
}
function broadcast() { for (const c of clients) send(c); }

function now() {
  return new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

// Turn "214 is limping" into an entry and bump that cow.
function observe({ text = "", by = "Someone" }) {
  const cowId = (text.match(/\b(\d{2,4})\b/) || [])[1];
  const cow = herd.cows.find((c) => c.id === cowId);
  const severe = /down|bleeding|not breathing|can't get up|cannot get up/i.test(text);
  const level = severe ? "Severe" : "Elevated";
  if (cow) { cow.level = level; cow.issue = text; }
  herd.entries.unshift({
    id: `e${Date.now()}`,
    icon: "mic",
    kicker: `SAID BY ${by.toUpperCase()}`,
    tag: cow ? `Cow #${cow.id}` : "Note",
    statusText: severe ? "Urgent" : "Needs a look",
    title: text,
    sub: cow ? `${cow.pasture} · filed from a voice note` : "Filed from a voice note",
    time: now(),
    level,
    audience: ["rancher", "vet"],
  });
  broadcast();
}

function body(req) {
  return new Promise((resolve) => {
    let b = "";
    req.on("data", (d) => { b += d; if (b.length > 15e6) req.destroy(); });
    req.on("end", () => { try { resolve(JSON.parse(b || "{}")); } catch { resolve({}); } });
  });
}
function json(res, code, data) {
  res.writeHead(code, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const p = url.pathname;
  if (p === "/api/people") return json(res, 200, listPeople());
  if (p.startsWith("/api/people/")) {
    const person = readPerson(p.split("/").pop());
    return person ? json(res, 200, person) : json(res, 404, { error: "no such person" });
  }
  if (p === "/api/herd") return json(res, 200, herd);
  if (p === "/api/stream") {
    const person = url.searchParams.get("person") || "carrie";
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
    const c = { res, person };
    clients.add(c);
    send(c);
    req.on("close", () => clients.delete(c));
    return;
  }
  if (p === "/api/observe" && req.method === "POST") { observe(await body(req)); return json(res, 200, { ok: true }); }
  if (p === "/api/herd/patch" && req.method === "POST") {
    const { cowId, ...changes } = await body(req);
    const cow = herd.cows.find((c) => c.id === cowId);
    if (!cow) return json(res, 404, { error: "no such cow" });
    Object.assign(cow, changes);
    broadcast();
    return json(res, 200, cow);
  }
  // Review mode: generate a screen from stress data, save what the reviewer changed.
  if (p === "/api/review/scenarios") return json(res, 200, SCENARIOS);
  if (p === "/api/review/generate") {
    const q = url.searchParams;
    const role = q.get("role") === "vet" ? "vet" : "rancher";
    const surface = q.get("surface") === "phone" ? "phone" : "web";
    const scenario = SCENARIOS[q.get("scenario")] ? q.get("scenario") : "normal";
    const seed = Number(q.get("seed")) || Math.floor(Math.random() * 1e9);
    const h = makeHerd(herd, scenario, seed);
    return json(res, 200, { herd: h, scenario, seed, ...generate({ role, surface, herd: h, seed }) });
  }
  if (p === "/api/review/save" && req.method === "POST") {
    const rv = await body(req);
    if (!rv.final || !rv.generated) return json(res, 400, { error: "need generated and final" });
    const id = `r-${new Date().toISOString().replace(/[:.]/g, "-")}`;
    fs.mkdirSync(REVIEWS, { recursive: true });
    fs.writeFileSync(path.join(REVIEWS, `${id}.json`), JSON.stringify({ id, savedAt: new Date().toISOString(), ...rv }, null, 2));
    const L = learn();
    return json(res, 200, { id, learned: L.groups[`${rv.final.role}/${rv.final.surface}`] });
  }
  // Screenshots attached to a review: {name, dataUrl} in, stored under reviews/img/.
  if (p === "/api/review/upload" && req.method === "POST") {
    const { dataUrl = "" } = await body(req);
    const m = /^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!m) return json(res, 400, { error: "send a png, jpeg, webp or gif as a data URL" });
    const buf = Buffer.from(m[2], "base64");
    if (buf.length > 10 * 1024 * 1024) return json(res, 413, { error: "image over 10 MB" });
    const file = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${m[1] === "jpeg" ? "jpg" : m[1]}`;
    fs.mkdirSync(path.join(REVIEWS, "img"), { recursive: true });
    fs.writeFileSync(path.join(REVIEWS, "img", file), buf);
    return json(res, 200, { url: `/api/review/img/${file}`, file: `reviews/img/${file}` });
  }
  if (p.startsWith("/api/review/img/")) {
    const file = p.split("/").pop();
    if (!/^[\w-]+\.(png|jpg|webp|gif)$/.test(file)) return json(res, 404, { error: "not found" });
    const type = { png: "image/png", jpg: "image/jpeg", webp: "image/webp", gif: "image/gif" }[file.split(".").pop()];
    try { res.writeHead(200, { "Content-Type": type }); return res.end(fs.readFileSync(path.join(REVIEWS, "img", file))); }
    catch { return json(res, 404, { error: "not found" }); }
  }
  if (p === "/api/review/list") return json(res, 200, loadReviews().map(({ id, scenario, rating, comment, final }) => ({ id, scenario, rating, comment, role: final.role, surface: final.surface })));
  if (p === "/api/review/learned") return json(res, 200, learn());
  json(res, 404, { error: "not found" });
});

// Live reload when anyone edits the data files.
let t;
fs.watch(root, { recursive: true }, () => {
  clearTimeout(t);
  t = setTimeout(() => {
    try { herd = readJson("herd.json"); broadcast(); } catch { /* half-written file, wait for next event */ }
  }, 100);
});

setInterval(() => { for (const c of clients) c.res.write(": ping\n\n"); }, 20000);
server.listen(PORT, () => console.log(`Lattis data on http://localhost:${PORT}`));
