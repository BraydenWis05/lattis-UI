export function nextClock(time?: string, minutes?: number): string;
export function fakeRun(herd: unknown, opts?: { lastLabels?: Record<string, string>; time?: string; rng?: () => number; chance?: number }):
  { run: { source: string; time: string; detections: { cow?: string; label: string; confidence: number }[] }; labels: Record<string, string> };
