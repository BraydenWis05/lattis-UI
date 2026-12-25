// What the buttons do. Each one changes the shared herd, so the result shows on everyone's screens.
import type { Case, Cow, Entry, FeedItem, Herd, Level } from "./types";
import { updateHerd } from "./useLive";

const RANK: Record<Level, number> = { Normal: 0, Watch: 1, Elevated: 2, Severe: 3 };
const now = () => new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const num = (id: string) => id.replace(/^0+(?=\d)/, "");
/** "Cow 88" and "Cow 088" are the same cow. */
export const sameCow = (a?: string, b?: string) => !!a && !!b && num(a) === num(b);
export const cowInTag = (tag: string) => tag.match(/^Cow (\S+)/i)?.[1];
/** The cow an entry is about: named in its tag, or the first cow on file named in its words. */
export const cowOf = (h: Herd, e: Entry) => cowInTag(e.tag) ?? `${e.title} ${e.sub}`.split(/[^\w-]+/).find((w) => h.cows.some((c) => c.id === w));
export const isWithVet = (r: FeedItem) => /(with|sent to) (dr\.|the vet)/i.test(`${r.status} ${r.sub}`);

function ensureCow(h: Herd, id: string): Cow {
  let c = h.cows.find((x) => sameCow(x.id, id));
  if (!c) { c = { id, pasture: `${h.pastures[0]?.name ?? "Home"} pasture`, level: "Normal", issue: "", temp: { normal: 101.5, scans: [] }, movement: { today: 100, normal: 100 } }; h.cows.push(c); }
  return c;
}
const recount = (h: Herd) => { h.phoneCases.openCount = h.phoneCases.rows.length + (h.phoneCases.featured ? 1 : 0); };
const homeRow = (c: Cow, title: string, photo?: string): FeedItem => ({ id: `case-${c.id}`, cow: c.id, thumb: photo ?? c.photo, icon: "folder_open", tag: `Cow ${c.id}`, status: "At home", statusColor: "grey", title, sub: `Opened ${now()} · ${c.pasture}` });
const hasCase = (h: Herd, id: string) => h.phoneCases.rows.some((r) => sameCow(cowInTag(r.tag), id)) || sameCow(h.phoneCases.featured?.cow, id);

/** One list of open cases for the ranch: the ones kept at home and the ones the vet has. */
export interface OpenCase { id: string; cow: string; ranch: string; title: string; level: Level; note: string; withVet: boolean }
export function openCases(h: Herd): OpenCase[] {
  const vet = h.cases.map((c) => ({ id: c.id, cow: c.cow, ranch: c.ranch, title: c.title, level: c.level, note: `${c.next} · opened ${c.opened}`, withVet: true }));
  const known = (cow?: string) => vet.some((v) => v.ranch === h.ranch && sameCow(v.cow, cow));
  const home: OpenCase[] = h.phoneCases.rows.filter((r) => !known(cowInTag(r.tag))).map((r) => ({
    id: r.id, cow: cowInTag(r.tag) ?? "", ranch: h.ranch, title: r.title, level: h.cows.find((c) => sameCow(c.id, cowInTag(r.tag)))?.level ?? "Watch", note: `${r.status} · ${r.sub}`, withVet: isWithVet(r) }));
  const f = h.phoneCases.featured;
  if (f && !known(f.cow) && !home.some((x) => sameCow(x.cow, f.cow))) home.unshift({ id: "featured", cow: f.cow, ranch: h.ranch, title: f.sub, level: "Elevated", note: f.state, withVet: false });
  return [...vet, ...home].sort((a, b) => RANK[b.level] - RANK[a.level]);
}

export const openCase = (cowId: string, title?: string, photo?: string) => updateHerd((h) => {
  const c = ensureCow(h, cowId);
  h.suggestions = h.suggestions.filter((s) => !sameCow(s.title.match(/Cow (\S+)/)?.[1], cowId));
  if (!hasCase(h, c.id)) h.phoneCases.rows.unshift(homeRow(c, title || c.issue || "Keeping an eye on her", photo));
  recount(h);
});

export const sendToVet = (cowId: string) => updateHerd((h) => {
  const c = ensureCow(h, cowId);
  if (!h.cases.some((x) => x.ranch === h.ranch && sameCow(x.cow, c.id)))
    h.cases.unshift({ id: `case-${c.id}`, ranch: h.ranch, cow: c.id, title: c.issue || h.phoneCases.rows.find((r) => sameCow(cowInTag(r.tag), c.id))?.title || "Asked for a look", level: RANK[c.level] >= 1 ? c.level : "Watch", opened: `Today, ${now()}`, next: "Waiting on Dr. Ruiz" });
  if (!hasCase(h, c.id)) h.phoneCases.rows.unshift(homeRow(c, c.issue || "Asked for a look"));
  h.phoneCases.rows.filter((r) => sameCow(cowInTag(r.tag), c.id)).forEach((r) => { r.status = "With Dr. Ruiz"; r.statusColor = "blue"; });
  if (sameCow(h.phoneCases.featured?.cow, c.id)) h.phoneCases.featured!.state = "With Dr. Ruiz";
  h.entries.filter((e) => cowOf(h, e) === c.id && !e.audience.includes("vet")).forEach((e) => e.audience.push("vet"));
  recount(h);
});

const clearCow = (h: Herd, id: string) => {
  const c = h.cows.find((x) => sameCow(x.id, id));
  if (c) { c.level = "Normal"; c.issue = ""; delete c.headline; delete c.detail; if (c.tag !== "On treatment" && c.tag !== "Calving soon") { delete c.herdTitle; delete c.herdSub; delete c.tag; } delete (c as Cow & { source?: string }).source; }
  h.phoneFeed = h.phoneFeed.filter((f) => !(f.statusColor === "orange" && sameCow(cowInTag(f.tag), id)));
  h.suggestions = h.suggestions.filter((s) => !sameCow(s.title.match(/Cow (\S+)/)?.[1], id));
  const gone = (e: Entry) => RANK[e.level] >= 2 && sameCow(cowInTag(e.tag), id);
  h.checked = [...h.entries.filter(gone), ...(h.checked ?? [])]; h.entries = h.entries.filter((e) => !gone(e));
};
/** "She's fine": takes the flag off her everywhere. An open case stays open. */
export const markFine = (id: string) => updateHerd((h) => clearCow(h, id));

export const closeCase = (cow: string, ranch: string) => updateHerd((h) => {
  const c = openCases(h).find((x) => x.ranch === ranch && sameCow(x.cow, cow));
  if (!c) return;
  h.cases = h.cases.filter((x) => !(x.ranch === ranch && sameCow(x.cow, cow)));
  h.closed = [{ id: `closed-${uid()}`, ranch, cow, title: c.title, level: "Normal", opened: "", next: `Closed ${now()}` } as Case, ...(h.closed ?? [])];
  if (ranch !== h.ranch) return;
  h.phoneCases.rows = h.phoneCases.rows.filter((r) => !sameCow(cowInTag(r.tag), cow));
  if (sameCow(h.phoneCases.featured?.cow, cow)) h.phoneCases.featured = null;
  h.phoneCases.closedThisWeek++;
  clearCow(h, cow); recount(h);
});

/** The vet writes back: it becomes the case's next step and lands on the ranch's feeds. */
export const vetReply = (caseId: string, text: string, by: string) => updateHerd((h) => {
  const c = h.cases.find((x) => x.id === caseId); if (!c) return;
  c.next = text;
  if (c.ranch !== h.ranch) return;
  const id = uid();
  h.entries.unshift({ id: `reply-${id}`, icon: "stethoscope", kicker: `FROM ${by.toUpperCase()}`, tag: `Cow ${c.cow}`, statusText: "New", title: text, sub: c.title, time: now(), level: "Watch", audience: ["rancher"] });
  h.phoneFeed.unshift({ id: `reply-${id}`, cow: h.cows.find((x) => sameCow(x.id, c.cow))?.id, kind: "look", icon: "stethoscope", tag: `Cow ${c.cow}`, status: `From ${by}`, statusColor: "blue", title: text, sub: c.title, right: now() });
});

export const checkEntry = (id: string) => updateHerd((h) => {
  const e = h.entries.find((x) => x.id === id);
  if (e) { h.checked = [e, ...(h.checked ?? [])]; h.entries = h.entries.filter((x) => x.id !== id); }
});
export const dismissFeed = (id: string) => updateHerd((h) => { h.phoneFeed = h.phoneFeed.filter((f) => f.id !== id); });
export const dismissSuggestion = (id: string) => updateHerd((h) => { h.suggestions = h.suggestions.filter((s) => s.id !== id); });

export const askHand = (cow: Cow, by: string) => updateHerd((h) => {
  if (h.phoneFeed.some((f) => f.id === `ask-${cow.id}`)) return;
  h.phoneFeed.unshift({ id: `ask-${cow.id}`, cow: cow.id, kind: "look", icon: "person_search", tag: `Cow ${cow.id}`, status: "To check", statusColor: "grey", title: `Check on Cow ${cow.id}`, sub: `${by} asked · ${cow.pasture}`, right: now() });
});

export const startTreatment = (cowId: string, what: string, until: string) => updateHerd((h) => {
  const c = ensureCow(h, cowId);
  c.tag = "On treatment"; c.tagColor = "blue"; c.herdTitle = what; c.herdSub = until ? `Can’t sell until ${until}` : c.pasture; c.right = until.toUpperCase() || undefined;
  if (c.level === "Normal") c.level = "Watch";
  if (RANK[c.level] < 2) c.issue = `On ${what}`;
});
export const endTreatment = (cowId: string) => updateHerd((h) => {
  const c = h.cows.find((x) => x.id === cowId); if (!c) return;
  delete c.tag; delete c.tagColor; delete c.herdTitle; delete c.herdSub; delete c.right;
  if (c.level === "Watch") { c.level = "Normal"; c.issue = ""; }
});
export const treated = (h: Herd) => h.cows.filter((c) => c.tag === "On treatment");

export const addEvent = (day: number, title: string) => updateHerd((h) => { h.events = [...(h.events ?? []), { id: uid(), day, title }]; });
export const removeEvent = (id: string) => updateHerd((h) => { h.events = (h.events ?? []).filter((e) => e.id !== id); });
export const toggleLayer = (i: number) => updateHerd((h) => { h.map.layers[i].on = !h.map.layers[i].on; });

/** The month on screen, worked out from the herd's own date line ("Thursday, November 5"). */
export interface Mark { id: string; day: number; next: boolean; color: string; title: string; cow?: string; removable?: boolean }
export function monthOf(h: Herd) {
  const names = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const found = names.findIndex((n) => h.asOf.date.includes(n.slice(0, 3)));
  const m = found < 0 ? new Date().getMonth() : found;
  const len = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m];
  const today = Math.min(len, Number(h.asOf.date.match(/\d+/)?.[0]) || 1);
  const dow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].findIndex((d) => h.asOf.date.startsWith(d));
  const first = dow < 0 ? new Date(new Date().getFullYear(), m, 1).getDay() : (((dow - (today - 1)) % 7) + 7) % 7;
  const due: Mark[] = h.calving.due.map((d) => { const day = /now/i.test(d.day) ? today : Number(d.day.match(/\d+/)?.[0]); return { id: `due-${d.cow}`, day, next: day < today, color: "var(--orange)", title: `Cow ${d.cow} due to calve`, cow: d.cow }; });
  const other: Mark[] = (h.events ?? []).map((e) => ({ id: e.id, day: e.day, next: false, color: /vet|preg/i.test(e.title) ? "var(--blue)" : "var(--brown)", title: e.title, removable: true }));
  const marks = [...due, ...other].filter((x) => x.day > 0).sort((a, b) => Number(a.next) - Number(b.next) || a.day - b.day);
  const short = (x: Mark) => `${names[x.next ? (m + 1) % 12 : m].slice(0, 3)} ${x.day}`;
  return { name: names[m], len, today, first, marks, short, on: (d: number) => marks.filter((x) => x.day === d && !x.next), coming: marks.filter((x) => x.next || x.day > today) };
}
