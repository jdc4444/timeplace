import { kept } from "./keep.js?v=2028.73";
// A local OSM tag can name an administrative area containing the venue.
// Resolve the selected landmark first and translate that *same* article.
export function articleFor(sel, hit) {
  const english = s => /^en:/i.test(s || "") ? s.slice(3) : null;
  const explicit = sel.wikiTitle;
  return english(explicit) || (explicit && !/^[a-z]{2,3}:/i.test(explicit) && explicit)
    || sel.landmark?.name || english(hit?.wikipedia) || sel.building || sel.venue
    || sel.name || sel.city || explicit || hit?.wikipedia;
}

// undefined: there is no such article. null: there is one, but not in this language.
export async function localizedArticle(rawTitle, language, signal) {
  const prefix = /^([a-z]{2,3}):(.+)$/i.exec(rawTitle);
  const source = prefix?.[1].toLowerCase() || "en";
  const target = language === "th" ? "th" : "en";
  let title = (prefix?.[2] || rawTitle).trim();
  if (source !== target) {
    const url = new URL(`https://${source}.wikipedia.org/w/api.php`);
    url.search = new URLSearchParams({ action: "query", titles: title, redirects: "1",
      prop: "langlinks", lllang: target, format: "json", origin: "*" });
    const response = await kept("articles", String(url), () => fetch(url, { signal: AbortSignal.timeout(10000) }));
    signal?.throwIfAborted(); // the answer is kept all the same
    if (!response.ok) throw new Error("Wikipedia language lookup failed");
    const data = await response.json();
    const page = Object.values(data.query?.pages || {})[0];
    if (!page || page.missing != null || page.invalid != null) return undefined;
    title = page.langlinks?.find(l => l.lang === target)?.["*"];
    if (!title) return null;
  }
  return { title, language: target };
}
