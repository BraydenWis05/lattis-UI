// Pushes fake live readings so you can watch the UI change.
const base = process.env.API || "http://localhost:4000";
const cows = ["214", "112", "087", "301"];
const levels = ["Normal", "Watch", "Elevated"];
setInterval(async () => {
  const cowId = cows[Math.floor(Math.random() * cows.length)];
  const today = Math.round(30 + Math.random() * 80);
  const level = today < 50 ? "Elevated" : today < 75 ? "Watch" : levels[0];
  await fetch(`${base}/api/herd/patch`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ cowId, level, movement: { today, normal: 100 } }),
  });
  console.log(`cow ${cowId}: movement ${today}% -> ${level}`);
}, 3000);
