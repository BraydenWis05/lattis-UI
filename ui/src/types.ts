export type Level = "Normal" | "Watch" | "Elevated" | "Severe";

export interface Cow {
  id: string;
  pasture: string;
  level: Level;
  issue: string;
  temp: { normal: number; scans: { date: string; value: number }[] };
  movement: { today: number; normal: number };
  photo?: string; photoChip?: string; headline?: string; detail?: string;
  herdTitle?: string; herdSub?: string; tag?: string; tagColor?: string; right?: string;
}
export interface Entry {
  id: string; icon: string; kicker: string; tag: string; statusText: string;
  title: string; sub: string; time: string; level: Level; audience: string[];
}
export interface Case {
  id: string; ranch: string; cow: string; title: string; level: Level; opened: string; next: string;
}
export interface FeedItem {
  id: string; icon?: string; thumb?: string; tag: string; status: string;
  statusColor: string; title: string; sub: string; right?: string; kind?: string;
  /** The cow this row opens, when it isn't a note. */
  cow?: string;
}
export interface Herd {
  ranch: string; herdSize: number;
  asOf: { date: string; update: string; vista: string };
  pastures: { name: string; count: number }[];
  activity: { items: { label: string; count: number; color: string; alert?: boolean }[]; note: string; noteAlert: string };
  calving: { source: string; window: string; due: { cow: string; day: string; pos: number; next?: boolean }[] };
  phoneFeed: FeedItem[];
  featured: string;
  vision?: { source?: string; time?: string; seen?: string[]; used?: number; skipped?: number };
  scenario?: "fine" | "problem";
  /** Which dataset this came from: a file name in data/stress, `my:<name>` for an added one, empty for the default. */
  dataset?: string;
  /** Calendar entries for the month in asOf.date. */
  events?: { id: string; day: number; title: string }[];
  checked?: Entry[]; closed?: Case[];
  suggestions: { id: string; photo: string; source: string; title: string; alert: string; detail: string }[];
  phoneCases: {
    summary: string; tabs: [string, number | null][];
    featured: null | { cow: string; photo: string; pill: string; updated: string; title: string; sub: string; state: string };
    rows: FeedItem[]; openCount: number; closedThisWeek: number;
  };
  map: { vista: string; layers: { label: string; dot: string; on: boolean }[] };
  lastFlight: { time: string; seen: number; battery: string; drone: string };
  cows: Cow[]; entries: Entry[]; cases: Case[];
}

/** One block on the screen. `type` picks a widget from the registry; the rest are its props. */
export interface WidgetSpec { type: string; [prop: string]: unknown }

/** Everything that makes one person's UI theirs. Lives in data/people/<id>.json. */
/** A screen set (data/screens) merged with a person (data/people). */
export interface Layout {
  id: string; screenSet?: string; name: string; fullName: string;
  /** "all" is the one product everybody uses; the others are the older single-role screens. */
  role: "rancher" | "vet" | "all";
  surface: "web" | "phone";
  accountLine: string;
  nav: "rancher" | "vet" | "phone" | "all";
  main: WidgetSpec[];
  rail: WidgetSpec[];
  /** Phone only: widgets per bottom tab. */
  tabs?: Record<"today" | "herd" | "vet" | "map", WidgetSpec[]>;
}
