// What visitors wrote about a place, from Google, asked for when its page has been open for a moment.
// Google's terms decide how it is shown: never beside a map that isn't Google's, never kept, always with the
// writer's name, a way to the review itself, and a word on the order they come in.
import { el } from "./panel.js?v=2028.44";
import { button, link } from "./places-view.js?v=2028.44";
import { ownerTag } from "./owner.js?v=2028.37";

const asked = new Map(); // for this visit only
export function reviewsOf(p, fetchImpl = fetch) {
  const key = `${p.name}@${p.lat},${p.lng}`;
  if (!asked.has(key)) asked.set(key, fetchImpl(`https://lookups.futuro.studio/api/reviews?${new URLSearchParams({ name: p.name, lat: p.lat, lng: p.lng })}${ownerTag()}`, { signal: AbortSignal.timeout(15000), cache: "no-store" })
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .catch(() => { asked.delete(key); return { failed: true }; }));
  return asked.get(key);
}

const number = (n) => Number(n).toLocaleString("en-US");
/** What was written, as one block: the whole first, then each review under its writer's name. Null when there is nothing. */
export function reviewed(found, maps, open, onOpen) {
  if (!found?.reviews?.length) return null;
  const box = el("section", "pd-reviews"), head = el("div", "pd-by pd-head"), all = el("div", "pd-columns");
  const whole = el("span");
  if (found.rating) whole.append(el("strong", "", `${found.rating} / 5`), ` from ${number(found.count)} on `);
  whole.append(link("Google Maps", found.href || maps, ""), ", most relevant first");
  head.append(whole);
  const more = button("pd-more", open ? "Less" : "More", onOpen);
  more.setAttribute("aria-expanded", String(open));
  head.append(more);
  box.classList.toggle("is-open", open);
  all.append(...found.reviews.map((r) => {
    const one = el("article", "pd-review"), by = el("div", "pd-by");
    by.append(r.page ? link(r.by, r.page, "") : r.by || "A visitor", r.rating ? ` · ${r.rating} / 5 · ` : " · ", r.href ? link(r.when || "The review", r.href, "") : r.when || "");
    one.append(by, el("p", "", r.text.replace(/\s*\n\s*/g, "\n"))); // the writer first, so a long text never hides the name
    return one;
  }));
  box.append(head, all);
  return box;
}
/** Why there are none, for somebody who asked for nothing else. */
export function without(found, maps) {
  const box = el("section", "pd-reviews is-empty");
  box.append(!found ? "Looking for reviews…" : found.failed ? "The reviews didn't come. " : found.ok === false ? "Today's reviews have all been read. " : "No reviews found. ", found ? link("Look on Google Maps", found.href || maps, "") : "");
  return box;
}
