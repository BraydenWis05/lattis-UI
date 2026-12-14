import { useEffect, useState } from "react";
import type { Herd, Layout } from "./types";

/** Subscribes to the data server. Re-renders whenever the herd or this person's layout changes. */
export function useLive(person: string) {
  const [state, setState] = useState<{ herd: Herd; layout: Layout } | null>(null);
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    const es = new EventSource(`/api/stream?person=${encodeURIComponent(person)}`);
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);
    es.onmessage = (e) => setState(JSON.parse(e.data));
    return () => es.close();
  }, [person]);
  return { ...state, connected };
}

export function observe(text: string, by: string) {
  return fetch("/api/observe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, by }),
  });
}
