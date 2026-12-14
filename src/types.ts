export type Level = "Normal" | "Watch" | "Elevated" | "Severe";

export interface Cow {
  id: string;
  pasture: string;
  level: Level;
  issue: string;
  temp: { normal: number; scans: { date: string; value: number }[] };
  movement: { today: number; normal: number };
}
export interface Entry {
  id: string; icon: string; kicker: string; tag: string; statusText: string;
  title: string; sub: string; time: string; level: Level; audience: string[];
}
export interface Case {
  id: string; ranch: string; cow: string; title: string; level: Level; opened: string; next: string;
}
export interface Herd {
  ranch: string; herdSize: number;
  lastFlight: { time: string; seen: number; battery: string; drone: string };
  cows: Cow[]; entries: Entry[]; cases: Case[];
}

/** One block on the screen. `type` picks a widget from the registry; the rest are its props. */
export interface WidgetSpec { type: string; [prop: string]: unknown }

/** Everything that makes one person's UI theirs. Lives in data/people/<id>.json. */
export interface Layout {
  id: string; name: string; fullName: string;
  role: "rancher" | "vet";
  surface: "web" | "phone";
  accountLine: string;
  nav: "rancher" | "vet" | "phone";
  main: WidgetSpec[];
  rail: WidgetSpec[];
}
