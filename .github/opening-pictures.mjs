// Writes into index.html which photographs the site may open on, so that the first one starts loading with the page.
// Run it after pictures/places.json changes: node .github/opening-pictures.mjs
import { readFileSync, writeFileSync } from "node:fs";
const all = JSON.parse(readFileSync("pictures/places.json", "utf8")), CLEAR = 4.5, CLOSER = { "ph-466": 1.18, "ph-474": 1.25 }; // the contrast of the opening words on it. CLOSER: shown a little larger, which lifts a small figure clear of the words
const list = (look, n) => [...new Set(all.places.flatMap((p) => p[look]))].map((s) => all.pictures[s])
  .filter((p) => p.ground === look && p.words?.[n] >= CLEAR).map((p) => [p.src, p.x ?? 50, p.y ?? 50, ...(p.film || CLOSER[p.src] ? [p.film ? 1 : 0] : []), ...(CLOSER[p.src] ? [CLOSER[p.src]] : [])]);
const data = { dark: [list("dark", 0), list("dark", 1)], light: [list("light", 0), list("light", 1)] };
const page = readFileSync("index.html", "utf8"), mark = /(\/\* opening pictures \*\/ )\{.*?\}(;)/;
if (!mark.test(page)) throw new Error("The opening's pictures are chosen by hand now, each with its words: see `pairs` in index.html");
writeFileSync("index.html", page.replace(mark, (_, a, b) => a + JSON.stringify(data) + b));
console.log("Opening pictures: " + Object.entries(data).map(([k, [w, n]]) => `${k} ${w.length} on a wide screen, ${n.length} on a phone`).join("; "));
