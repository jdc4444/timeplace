// Run before every release: asking for a city in a season gives its most remarkable event first, in every city with
// enough events. (The Berlin Biennale once came seventh in "Berlin in summer", since it runs on into September.)
import { readFileSync } from "node:fs";
import { learnEvents, parseSearchQuery, searchFestivals } from "../search.js";
import { isOff } from "../events.js";
const all = JSON.parse(readFileSync(new URL("../data/events-2027.json", import.meta.url), "utf8")), events = all.filter((e) => !e.parentId && !isOff(e));
learnEvents(all);
const wrong = []; let asked = 0;
for (const city of new Set(events.map((e) => e.city))) for (const season of ["spring", "summer", "fall"]) {
  const q = parseSearchQuery(`${city} in ${season}`);
  if (q.cities?.length !== 1 || q.cities[0] !== city || q.name || q.categories?.length || !q.dateRange) continue;
  const got = searchFestivals(events, q); if (got.length < 5) continue;
  const here = got.filter((e) => e.city === city), best = Math.max(...here.map((e) => e.rank));
  asked++;
  if (here[0].rank !== best) wrong.push(`${city} in ${season}: ${here[0].name} (${here[0].rank}) comes before one of ${best}`);
}
if (asked < 50 || wrong.length) { console.error(`The order of search results is wrong (${asked} searches)\n` + wrong.slice(0, 20).join("\n")); process.exit(1); }
console.log("Order of search results checked:", asked, "searches");
