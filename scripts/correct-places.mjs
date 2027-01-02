// Puts the checked corrections (scripts/place-corrections.json) into data/acclaimed-places.json: dots moved onto
// the place itself, countries that did not match the town, and objects that are not places. Run it each time the
// list has been compiled again, then build-plan-places.mjs and build-plan-food.mjs. Running it twice changes nothing.
// With "check" it only reports, and fails when a correction is missing.
import { readFileSync, writeFileSync } from "node:fs";

const file = new URL("../data/acclaimed-places.json", import.meta.url);
const doc = JSON.parse(readFileSync(file, "utf8"));
const fixes = JSON.parse(readFileSync(new URL("./place-corrections.json", import.meta.url), "utf8"));
let changed = 0;

doc.places = doc.places.filter((row) => {
  const fix = fixes[row[0]];
  // An id can be given to another place when the list is compiled again
  if (!fix || fix.name !== row[1]) return true;
  if (fix.drop) { changed += 1; return false; }
  const [lat, lng] = fix.at ?? [row[4], row[5]];
  const country = fix.country ?? row[3];
  if (row[3] !== country || row[4] !== lat || row[5] !== lng) changed += 1;
  [row[3], row[4], row[5]] = [country, lat, lng];
  return true;
});

if (process.argv[2] === "check") {
  console.log(changed ? `${changed} corrections are missing: run scripts/correct-places.mjs` : "All corrections are in.");
  process.exit(changed ? 1 : 0);
}
writeFileSync(file, JSON.stringify(doc));
console.log(`${changed} corrections made, ${doc.places.length} places.`);
