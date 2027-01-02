// The Wikipedia article and the photos of an event. Which article it is was settled when the events were compiled
// (its Wikidata entry, checked for kind, country and place), so nothing is searched for here. It arrives after the
// page and takes no room before that; an event without an article shows nothing.
import { el } from "./panel.js?v=2028.78";

let kept = null; // the page is written again when the weather comes: the same node goes back in
export function eventArticle(e) {
  if (!e.wikidata) return null;
  if (kept?.id === e.id) return kept.node;
  const node = el("div", "fi-wiki");
  kept = { id: e.id, node };
  (async () => {
    const [{ wikiFor }, { photos, readMore }] = await Promise.all([import("./wiki.js?v=2028.76"), import("./places-view.js?v=2028.78")]);
    dress();
    const title = e.wikipedia, url = title && `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`;
    const reading = url && readMore(url, { opening: true }); // its text is asked for when it is opened
    if (reading) node.append(reading);
    const wiki = await wikiFor({ name: e.name, title, wikidata: e.wikidata }, { text: false });
    if (kept?.node !== node) return;
    if (wiki.photos.length) node.prepend(photos([...wiki.photos], e.name));
  })().catch((error) => { console.warn("Event article:", error.message); if (kept?.node === node) kept = null; });
  return node;
}

// The looks of photos and articles are those of Places
function dress() {
  if (document.querySelector('link[href*="places.css"]')) return;
  const looks = el("link");
  looks.rel = "stylesheet";
  looks.href = new URL("./places.css?v=2028.51", import.meta.url).href;
  document.head.append(looks);
}
