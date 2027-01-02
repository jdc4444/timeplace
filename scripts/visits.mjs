// What happened on world.futuro.studio, from the totals measure.js sends to lookups.futuro.studio.
//   node scripts/visits.mjs [days]     a summary in words, 7 days if none are given
// The key is read from the file named in TALLY_KEY_FILE and never printed.
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
const days = Math.max(1, parseInt(process.argv[2]) || 7), day = (k) => new Date(Date.now() - k * 864e5).toISOString().slice(0, 10);
const key = readFileSync(process.env.TALLY_KEY_FILE ?? `${homedir()}/.config/small-world/tally-key`, "utf8").trim();
const r = await fetch(`https://lookups.futuro.studio/api/tally?since=${day(days * 2 - 1)}`, { headers: { Authorization: `Bearer ${key}` } });
if (!r.ok) throw new Error(`No totals (${r.status})`);
console.log(tell(await r.json(), days, day));

export function tell(rows, days, day) {
  const since = day(days - 1), now = rows.filter((x) => x.day >= since), before = rows.filter((x) => x.day < since);
  const sum = (list, what) => { const m = new Map(); for (const x of list) if (x.what === what) m.set(x.v, (m.get(x.v) ?? 0) + x.n); return [...m].sort((a, b) => b[1] - a[1]); };
  const total = (list, what) => sum(list, what).reduce((n, [, k]) => n + k, 0), visits = total(now, "visits"), was = total(before, "visits");
  const out = [`Last ${days} days: ${visits} visits (${was} in the ${days} before), ${total(now, "visitors")} visitors a day added up.`];
  const list = (title, what, many = 10) => { const all = sum(now, what); if (all.length) out.push("", title, ...all.slice(0, many).map(([v, n]) => `  ${v}: ${n}`), ...(all.length > many ? [`  and ${all.length - many} more`] : [])); };
  list("Opened", "tab"); list("Cities", "city", 20); list("Events", "event", 20); list("Searches (visits)", "search"); list("3D map", "map");
  // Of ten visits, seven or eight waited no longer than this
  const waits = (title, what) => { const by = {}; for (const [v, n] of sum(now, what)) { const [d, s] = v.split(" "); (by[d] ??= []).push([s === "more" ? Infinity : +s, n]); }
    const lines = Object.entries(by).map(([d, all]) => { all.sort((a, b) => a[0] - b[0]); const need = all.reduce((n, x) => n + x[1], 0) * .75; let n = 0; const at = all.find((x) => (n += x[1]) >= need)[0]; return `  ${d}: ${at === Infinity ? "over 30" : `within ${at}`} s`; });
    if (lines.length) out.push("", `${title}, for three in four visits`, ...lines); };
  waits("First picture", "first picture"); waits("3D city", "map shown"); waits("Slowest press", "slowest press");
  list("The page moved while loading", "page moved"); list("Broken", "error", 20); list("From", "from"); list("Countries", "country"); list("Devices", "device"); list("Languages", "language");
  return out.join("\n");
}
