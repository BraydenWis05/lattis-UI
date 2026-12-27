import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { Entry, Layout, Level } from "./types";

export const Icon = ({ name, size }: { name: string; size?: number }) => (
  <span className="icon" style={size ? { fontSize: size } : undefined} aria-hidden>{name}</span>
);

/** Where a click on the website goes: a menu item, "back", or one cow, entry, case or ranch. */
export type WebDest = string | { cow: string } | { entry: string } | { caseId: string; cow: string; ranch: string } | { ranch: string };
export const WebGo = createContext<(d: WebDest) => void>(() => {});

/** Plain words, never icons, for problems. */
export const LEVEL_WORD: Record<Level, string> = {
  Normal: "Normal", Watch: "Watch", Elevated: "Needs a look", Severe: "Urgent",
};
export const LEVEL_RANK: Record<Level, number> = { Normal: 0, Watch: 1, Elevated: 2, Severe: 3 };

export function Status({ level, variant = "text", label }: {
  level: Level; variant?: "text" | "dot" | "tint" | "outline" | "filled"; label?: string;
}) {
  const cls = variant === "tint" ? "pill tint" : variant === "outline" ? "pill outline" : variant === "filled" ? "filled" : "";
  return (
    <span className={`status ${cls} lv-${level}`}>
      {["dot", "tint", "outline"].includes(variant) && <span className="dot" />}
      {label ?? LEVEL_WORD[level]}
    </span>
  );
}

export function OpenButton({ onClick }: { onClick?: () => void }) {
  return <button className="btn-open" onClick={onClick}>Open <Icon name="arrow_forward" /></button>;
}

/** Flashes when its key changes, so live updates are visible. */
function useFlash(key: string) {
  const [on, setOn] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setOn(true);
    const t = setTimeout(() => setOn(false), 1200);
    return () => clearTimeout(t);
  }, [key]);
  return on;
}

export function ListRow({ e, compact }: { e: Entry; compact?: boolean }) {
  const flash = useFlash(e.title + e.level);
  const go = useContext(WebGo);
  return (
    <div className={`row ${flash ? "flash" : ""}`}>
      <div className={`row-tile lv-${e.level}`}><Icon name={e.icon} size={19.2} /></div>
      <div className="row-text">
        <span className="t-kicker">{e.kicker}</span>
        <div className="row-meta">
          <span className="t-tag">{e.tag}</span>
          <Status level={e.level} label={e.statusText} />
        </div>
        <span className="t-list">{e.title}</span>
        {!compact && <span className="t-body">{e.sub}</span>}
      </div>
      <div className="row-right">
        <span className="t-time">{e.time}</span>
        {!compact && <OpenButton onClick={() => go({ entry: e.id })} />}
      </div>
    </div>
  );
}

const NAV: Record<"rancher" | "vet" | "all", { group: string; items: { icon: string; label: string; isNew?: boolean }[] }[]> = {
  rancher: [
    { group: "MAIN", items: [{ icon: "today", label: "Today" }, { icon: "herd", label: "Herd" }, { icon: "map", label: "Map" }, { icon: "calendar_month", label: "Calendar" }] },
    { group: "CARE", items: [{ icon: "stethoscope", label: "Cases" }, { icon: "vaccines", label: "Treatments" }] },
    { group: "RECORDS", items: [{ icon: "description", label: "Records", isNew: true }, { icon: "summarize", label: "Reports" }] },
  ],
  all: [
    { group: "MAIN", items: [{ icon: "today", label: "Today" }, { icon: "herd", label: "Herd" }, { icon: "map", label: "Map" }, { icon: "calendar_month", label: "Calendar" }] },
    { group: "CARE", items: [{ icon: "stethoscope", label: "Cases" }, { icon: "vaccines", label: "Treatments" }, { icon: "groups", label: "Ranchers" }] },
    { group: "RECORDS", items: [{ icon: "description", label: "Records", isNew: true }, { icon: "summarize", label: "Reports" }] },
  ],
  vet: [
    { group: "MAIN", items: [{ icon: "today", label: "Today" }, { icon: "stethoscope", label: "Cases" }, { icon: "groups", label: "Ranchers" }, { icon: "calendar_month", label: "Calendar" }] },
    { group: "RECORDS", items: [{ icon: "description", label: "Records" }, { icon: "summarize", label: "Reports" }] },
  ],
};

const navOf = (l: Layout) => NAV[l.nav === "phone" ? "all" : l.nav];
export const webPages = (l: Layout) => navOf(l).flatMap((g) => g.items.map((i) => i.label));

export function Sidebar({ layout, active, onGo, counts }: { layout: Layout; active: string; onGo: (d: WebDest) => void; counts: Record<string, string> }) {
  const groups = navOf(layout);
  return (
    <nav className="sidebar">
      <button className="wordmark w-plain" onClick={() => onGo("Today")}><img src="./assets/logo-mark.svg" width={15.61} height={15.61} alt="" />Lattis</button>
      {groups.map((g) => (
        <div key={g.group}>
          <div className="menu-group t-group">{g.group}</div>
          {g.items.map((it) => (
            <button key={it.label} className={`menu-item ${active === it.label ? "active" : ""}`} onClick={() => onGo(it.label)}>
              {it.icon === "herd" ? <img src="./assets/web-nav-herd.svg" width={20} height={20} alt="" /> : <Icon name={it.icon} />}<span>{it.label}</span>
              {counts[it.label] && <span className={`menu-count ${it.isNew ? "new" : ""}`}>{counts[it.label]}</span>}
            </button>
          ))}
        </div>
      ))}
      <div style={{ flex: 1 }} />
      <button className={`menu-item ${active === "Settings" ? "active" : ""}`} onClick={() => onGo("Settings")}><Icon name="settings" /><span>Settings</span></button>
      <div className="account">
        <div className="avatar">{layout.name[0]}</div>
        <div><div style={{ fontSize: 14, color: "var(--brown)" }}>{layout.name}</div><div className="t-small">{layout.accountLine}</div></div>
      </div>
    </nav>
  );
}
