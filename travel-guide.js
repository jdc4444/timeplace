// What Wikivoyage's travelers wrote about one place, in one request. Only an entry with the very name of the
// place that stands where it does counts. The texts are CC BY-SA 4.0 and carry their credit.
const known = new Map();
const keyOf = (p) => `${p.name}@${Number(p.lat).toFixed(3)},${Number(p.lng).toFixed(3)}`;
const fold = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ").replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/^the /, "");
const UNITS = { km: "km", m: "m", mi: "mi", mile: "mi", ft: "ft", foot: "ft", kg: "kg", ha: "ha" };

// Wikitext as plain words.
export function plain(wikitext) {
  let t = String(wikitext ?? "").replace(/<!--[\s\S]*?-->|<ref[\s\S]*?(?:\/>|<\/ref>)/g, "");
  for (let k = 0; k < 3; k++) t = t.replace(/\{\{([^{}|]*)((?:\|[^{}]*)?)\}\}/g, (_, name, rest) => {
    const parts = rest.split("|").slice(1).filter((x) => !x.includes("=")), n = name.trim().toLowerCase();
    return UNITS[n] && parts[0] ? `${parts[0]} ${UNITS[n]}` : /^nycs$/.test(n) ? ` ${parts[0] ?? ""} ` : /^(?:currency|lang|nowrap)$/.test(n) ? parts.at(-1) ?? "" : "";
  });
  return t.replace(/\[\[(?:File|Image):[^\]]*\]\]/gi, "").replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/\[https?:\S+\s+([^\]]*)\]/g, "$1").replace(/\[https?:\S+\]/g, "")
    .replace(/'{2,}/g, "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&ndash;/g, "–").replace(/&mdash;/g, "—")
    .replace(/[ \t]+/g, " ").replace(/ +([,.;:])/g, "$1").replace(/\s*\n\s*/g, "\n").trim();
}

// The entries of an article: {{see | name=… | content=…}}.
export function listings(wikitext) {
  const found = [];
  for (const m of String(wikitext).matchAll(/\{\{\s*(?:see|do|eat|drink|buy|sleep|listing)\s*\|((?:[^{}]|\{\{[^{}]*\}\})*)\}\}/gi)) {
    const entry = {};
    // a bar inside a link or a small template is not a new field
    for (const part of m[1].split(/\|(?![^[]*\]\])(?![^{]*\}\})/)) { const at = part.indexOf("="); if (at > 0) entry[part.slice(0, at).trim().toLowerCase()] = part.slice(at + 1).trim(); }
    found.push(entry);
  }
  // A place told of in running text: its marker, and the paragraph it opens
  for (const m of String(wikitext).matchAll(/^(.*?)\{\{\s*marker\s*\|([^{}]*)\}\}(.*)$/gim)) {
    const entry = Object.fromEntries(m[2].split("|").map((part) => part.split(/=(.*)/s).slice(0, 2).map((x) => x.trim())).filter((x) => x.length === 2));
    if (m[1].replace(/[\s*':#]/g, "").length < 12) found.push({ ...entry, content: `${m[1].replace(/^[\s*:#]+/, "")}${entry.name ?? ""}${m[3]}` });
  }
  return found;
}

const away = (p, e) => Math.hypot(p.lat - e.lat, (p.lng - e.long) * Math.cos((p.lat * Math.PI) / 180)) * 111.2;
export function match(p, entries) {
  const names = new Set([p.name, p.local].map(fold).filter((n) => n.length > 2));
  return entries.filter((e) => [e.name, e.alt, e.wikipedia].some((n) => names.has(fold(plain(n)))) && Number(e.lat) && away(p, { lat: Number(e.lat), long: Number(e.long) }) < 0.6)
    .map((e) => ({ ...e, text: plain(e.content) })).filter((e) => e.text.length > 50).sort((a, b) => b.text.length - a.text.length)[0] ?? null;
}

/** undefined: not asked yet. null: nothing surely about it. Otherwise { text, href }. */
export const guideOf = (p) => { const g = known.get(keyOf(p)); return g instanceof Promise ? null : g; };

export function guideFor(p, fetchImpl = globalThis.fetch) {
  const key = keyOf(p);
  if (known.has(key)) return Promise.resolve(known.get(key));
  const ask = async (again = true) => {
    const search = `insource:"${p.name.replace(/["\\]/g, " ")}" nearcoord:25km,${Number(p.lat).toFixed(3)},${Number(p.lng).toFixed(3)}`;
    const r = await fetchImpl(`https://en.wikivoyage.org/w/api.php?${new URLSearchParams({ action: "query", format: "json", formatversion: "2", origin: "*", generator: "search", gsrlimit: "8", gsrsearch: search, prop: "revisions", rvprop: "content", rvslots: "main" })}`, { credentials: "omit", signal: AbortSignal.timeout(9000) });
    const d = await r.json();
    if (d.error) { if (!again) throw new Error(d.error.code); await new Promise((ok) => setTimeout(ok, 1500)); return ask(false); }
    const all = (d.query?.pages ?? []).flatMap((page) => listings(page.revisions?.[0]?.slots?.main?.content).map((e) => ({ ...e, page: page.title })));
    const e = match(p, all);
    return e && { text: [e.text, plain(e.directions) && `Getting there: ${plain(e.directions)}`].filter(Boolean).join("\n"), href: `https://en.wikivoyage.org/wiki/${encodeURIComponent(e.page.replace(/ /g, "_"))}` };
  };
  const asked = p.name.length > 2 && p.name.length < 90 ? ask().catch((error) => { console.warn("Wikivoyage:", error.message); return null; }) : Promise.resolve(null);
  known.set(key, asked);
  return asked.then((g) => { known.set(key, g); return g; });
}
