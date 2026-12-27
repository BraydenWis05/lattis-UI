// Lattis live data server. No dependencies.
// - GET  /api/people            list of people
// - GET  /api/people/:id        that person's layout spec
// - GET  /api/herd              current herd dataset
// - GET  /api/stream           Server-Sent Events: pushes herd + everyone's layouts on every change
// - POST /api/observe           {"text":"214 is limping","by":"Wade"} files an observation
// - POST /api/herd/replace      a whole herd (the sidebar uses this to switch datasets)
// - POST /api/herd/patch        {"cowId":"214","level":"Severe"} changes a cow
// - POST /api/vision          a vision-model run (see VISION.md); updates the herd and the layouts
// Editing any file under data/ also pushes the change to every open screen.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { applyVision } from "../shared/vision.js";
import { applyRules } from "../shared/rules.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "data");
const PORT = Number(process.env.PORT || 4000);

let herd = readJson("herd.json");
const clients = new Set(); // { res }

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
}
/** A person file only names who they are and which screen set they use; screens are shared templates. */
function compose(person) {
  const screen = readJson(`screens/${person.screens}.json`);
  const { overrides = {}, ...who } = person;
  return { ...screen, ...who, ...overrides, screenSet: screen.id };
}
function readPerson(id) {
  if (!/^[a-z0-9-]+$/.test(id)) return null;
  try { return compose(readJson(`people/${id}.json`)); } catch { return null; }
}
function listPeople() {
  return fs.readdirSync(path.join(root, "people"))
    .filter((f) => f.endsWith(".json"))
    .map((f) => {
      const p = compose(readJson(`people/${f}`));
      return { id: p.id, name: p.name, role: p.role, surface: p.surface };
    });
}
function send(c) {
  const rules = readJson("rules.json");
  const layouts = listPeople().map((p) => applyRules(readPerson(p.id), herd, rules));
  c.res.write(`data: ${JSON.stringify({ herd, layouts })}\n\n`);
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
    tag: cow ? `Cow ${cow.id}` : "Note",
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
    req.on("data", (d) => (b += d));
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
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
    const c = { res };
    clients.add(c);
    send(c);
    req.on("close", () => clients.delete(c));
    return;
  }
  if (p === "/api/vision" && req.method === "POST") {
    const run = await body(req);
    if (!Array.isArray(run.detections)) return json(res, 400, { error: "send { source, time, detections: [...] }" });
    herd = applyVision(herd, run, readJson("vision.json"));
    broadcast();
    return json(res, 200, { ok: true, ...herd.vision });
  }
  if (p === "/api/observe" && req.method === "POST") { observe(await body(req)); return json(res, 200, { ok: true }); }
  if (p === "/api/scenario" && req.method === "POST") {
    // "fine": nothing needs anyone. "problem": restore the dataset from disk.
    const { mode } = await body(req);
    herd = readJson("herd.json");
    if (mode === "fine") {
      herd.cows.forEach((c) => { if (c.level === "Elevated" || c.level === "Severe") { c.level = "Normal"; c.issue = ""; } });
      herd.activity.items = herd.activity.items.filter((i) => !i.alert);
      herd.activity.noteAlert = "";
      herd.activity.note = "Same as a usual morning.";
      herd.suggestions = [];
      herd.phoneCases.featured = null;
      herd.phoneCases.openCount = herd.phoneCases.rows.length;
      herd.phoneCases.summary = `${herd.phoneCases.rows.length} open · nothing new from Vista 1 at 5:50 AM`;
      herd.entries = herd.entries.filter((e) => e.level !== "Elevated" && e.level !== "Severe");
      herd.cases = herd.cases.filter((c) => c.level !== "Elevated" && c.level !== "Severe");
    }
    herd.scenario = mode;
    broadcast();
    return json(res, 200, { ok: true });
  }
  if (p === "/api/herd/replace" && req.method === "POST") {
    const next = await body(req);
    if (!Array.isArray(next.cows)) return json(res, 400, { error: "send a whole herd" });
    herd = next; broadcast();
    return json(res, 200, { ok: true });
  }
  if (p === "/api/herd/patch" && req.method === "POST") {
    const { cowId, ...changes } = await body(req);
    const cow = herd.cows.find((c) => c.id === cowId);
    if (!cow) return json(res, 404, { error: "no such cow" });
    Object.assign(cow, changes);
    broadcast();
    return json(res, 200, cow);
  }
  json(res, 404, { error: "not found" });
});

// Live reload when anyone edits the data files.
let t;
// Editing herd.json reloads the herd; editing rules, screens or people just re-sends the layouts.
let herdChanged = false;
fs.watch(root, { recursive: true }, (_e, file) => {
  if (String(file).endsWith("herd.json")) herdChanged = true;
  clearTimeout(t);
  t = setTimeout(() => {
    try { if (herdChanged) herd = readJson("herd.json"); herdChanged = false; broadcast(); } catch { /* half-written file, wait for next event */ }
  }, 100);
});

setInterval(() => { for (const c of clients) c.res.write(": ping\n\n"); }, 20000);
server.listen(PORT, () => console.log(`Lattis data on http://localhost:${PORT}`));
