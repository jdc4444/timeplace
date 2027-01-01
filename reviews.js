// What visitors wrote about a place, from Google, asked for only when somebody presses Reviews.
// Google's terms decide how it is shown: never beside a map that isn't Google's, never kept, always with the
// writer's name and picture, a way to the review itself, and a word on the order they come in.
import { el } from "./panel.js?v=2027.77";
import { link } from "./places-view.js?v=2027.78";

const asked = new Map(); // for this visit only
export function reviewsOf(p, fetchImpl = fetch) {
  const key = `${p.name}@${p.lat},${p.lng}`;
  if (!asked.has(key)) asked.set(key, fetchImpl(`https://lookups.futuro.studio/api/reviews?${new URLSearchParams({ name: p.name, lat: p.lat, lng: p.lng })}`, { signal: AbortSignal.timeout(15000), cache: "no-store" })
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .catch(() => { asked.delete(key); return { failed: true }; }));
  return asked.get(key);
}

const number = (n) => Number(n).toLocaleString("en-US");
/** The words for the page's text: the whole first, then each review with its writer. */
export function written(found, maps) {
  const there = (words) => link(words, found.href || maps, "");
  if (found.failed) return ["The reviews didn't come. ", there("Read them on Google Maps")];
  if (found.ok === false) return ["Today's reviews have all been read. ", there("More on Google Maps")];
  if (!found.reviews?.length) return ["No reviews found. ", there("Look on Google Maps")];
  const head = el("span", "pd-by");
  head.append(...(found.rating ? [el("strong", "", `${found.rating} / 5`), ` from ${number(found.count)} on `] : []), there("Google Maps"), ", most relevant first");
  const said = el("div");
  said.append(head, ...found.reviews.flatMap((r) => {
    const by = el("span", "pd-by");
    if (r.face) { const face = el("img"); Object.assign(face, { src: r.face, alt: "", referrerPolicy: "no-referrer", width: 20, height: 20 }); face.onerror = () => face.remove(); by.append(face); }
    by.append(r.page ? link(r.by, r.page, "") : r.by || "A visitor", r.rating ? ` · ${r.rating} / 5 · ` : " · ", r.href ? link(r.when || "The review", r.href, "") : r.when || "");
    return ["\n\n", by, "\n", r.text.replace(/\s*\n\s*/g, "\n")]; // the writer first, so a long text never hides the name
  }));
  return [said];
}
