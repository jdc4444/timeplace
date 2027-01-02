// Run on the checked-out site just before it is uploaded: node .github/pack-release.mjs
// GitHub's cache ignores ?v=, so for ten minutes after a release a browser could get old and new files together.
// Here every release gets its own folder, r/<fingerprint>/, and index.html points to one of them.
// Releases of the last day are kept, because a cached page or an open tab still asks for its own.
// Nothing changes in the source: the files there stay flat. Any doubt stops the deploy, and the site stays as it was.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const KEEP_HOURS = 24;
const git = (...a) => execFileSync("git", a, { maxBuffer: 1 << 28 });
const print = (files) => {
  const h = createHash("sha256");
  for (const name of Object.keys(files).sort()) h.update(name + "\0").update(files[name]).update("\0");
  return h.digest("hex").slice(0, 10);
};
const put = (path, bytes) => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, bytes); };

// The code of one commit. Maps, weather and events stay where they are, in data/ and assets/.
function pack(commit) {
  const code = {}, vendor = {};
  for (const name of git("ls-tree", "-r", "--name-only", commit).toString().trim().split("\n")) {
    if (/^vendor\//.test(name)) vendor[name.slice(7)] = git("show", `${commit}:${name}`);
    else if (/^[^/]+\.(js|css)$|^data\/[^/]+\.js$|^fonts\//.test(name)) code[name] = git("show", `${commit}:${name}`);
  }
  const three = `v-${print(vendor)}`;
  for (const name in code) {
    if (!/\.(js|css)$/.test(name)) continue;
    let text = code[name].toString().replace(/(\.(?:js|css))\?v=[\w.]+/g, "$1"); // one folder, one copy: no marks
    // Hosted maps need only the handful of models inserted into those cities.
    // Take them from this exact release. Local development reads the full list.
    if (name === "open-cities.js" && text.includes("/* @coverage */ null")) {
      const cities = JSON.parse(git("show", commit + ":data/open-cities.json"));
      text = text.replace("/* @coverage */ null", () => JSON.stringify(cities));
    }
    if (name === "landmark-models.js" && text.includes("/* @hosted */ null")) {
      const hosted = JSON.parse(git("show", commit + ":data/landmarks/index.json")).filter(m => m.city);
      text = text.replace("/* @hosted */ null", () => JSON.stringify(hosted));
    }
    if (name.endsWith(".js")) {
      // "./x.js" is beside the module in an import, but beside index.html in a Worker or a link
      text = text.replace(/(["'])\.\/([\w-]+\.(?:js|css))\1/g, (all, q, file, at) => {
        const before = text.slice(0, at), after = text.slice(at + all.length);
        if (/(?:\bfrom|\bimport|\bimport\()\s*$/.test(before) || /^\s*,\s*import\.meta\.url/.test(after)) return all;
        return `${q}./r/@RELEASE@/${file}${q}`;
      });
      text = text.replace(/(["'])\.\/vendor\//g, `$1../${three}/`);
    }
    code[name] = Buffer.from(text);
  }
  const id = print(code);
  for (const name in code) if (name.endsWith(".js")) code[name] = Buffer.from(code[name].toString().replaceAll("@RELEASE@", id));
  for (const name in vendor) put(join("r", three, name), vendor[name]);
  for (const name in code) put(join("r", id, name), code[name]);

  // Everything one file asks for by name has to be there.
  for (const name in code) {
    if (!name.endsWith(".js")) continue;
    const text = code[name].toString();
    for (const [, ref] of text.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)["'](\.[^"']+)["']/g)) assert(existsSync(join("r", id, dirname(name), ref)), `${commit}: ${name} imports ${ref}, which is missing`);
    for (const [, ref] of text.matchAll(/["']\.\/(r\/[^"']+)["']/g)) assert(existsSync(ref), `${commit}: ${name} asks for ${ref}, which is missing`);
  }
  return { id, three };
}

// The owner's hard rule (AGENTS.md): no little fades, glows or shadows behind bits of text. Only the globe and the large map soften into the page.
for (const name of git("ls-files", "*.css", "index.html").toString().trim().split("\n")) {
  const css = readFileSync(name, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  for (const [, selector, rule] of css.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
    const at = `${name}: ${selector.trim().slice(0, 90)}`;
    assert(/\.stage$/.test(selector.trim()) || !/mask(?:-image)?\s*:[^;]*gradient/.test(rule), `${at} fades something other than the globe. See AGENTS.md`);
    assert(!/text-shadow\s*:\s*(?!none|inherit|initial|unset)\S/.test(rule), `${at} puts a shadow on text. See AGENTS.md`);
  }
}

// Both public deployments build the indexes from the same committed inputs.
execFileSync(process.execPath, ["scripts/build-plan-places.mjs"], { stdio: "inherit" });
rmSync("r", { recursive: true, force: true });
const head = git("rev-parse", "HEAD").toString().trim(), now = pack(head), kept = new Set([now.id]);
// The release before this one stays, however old it is, and so does everything since yesterday.
const since = Date.now() / 1000 - KEEP_HOURS * 3600;
let before = 0;
for (const line of git("log", "-60", "--format=%H %ct", "HEAD~1").toString().trim().split("\n")) {
  const [commit, time] = line.split(" ");
  if (+time < since && before) break;
  const { id } = pack(commit);
  if (!kept.has(id)) { kept.add(id); before++; }
}

let page = readFileSync("index.html", "utf8");
const mark = page.match(/globe\.js\?v=([\w.]+)/)?.[1] ?? "";
page = page.replace(/(["'])\.\/vendor\//g, `$1./r/${now.three}/`)
  .replace(/(["'])\.\/((?:fonts\/)?[\w-]+\.(?:js|css|woff2))(?:\?v=[\w.]+)?\1/g, `$1./r/${now.id}/$2$1`)
  .replace("</title>", `</title>\n    <meta name="release" content="${[mark, head.slice(0, 7), now.id].join(" ")}" />`);
const asked = [...page.matchAll(/["']\.\/([^"']+\.(?:js|css|woff2)[^"']*)["']/g)].map((m) => m[1]);
assert(asked.includes(`r/${now.id}/globe.js`) && asked.includes(`r/${now.id}/styles.css`), "index.html does not open this release");
for (const ref of asked) assert(ref.startsWith("r/") && existsSync(ref), `index.html asks for ${ref}, which is not in a release`);
writeFileSync("index.html", page);
console.log(`Release ${mark} (${head.slice(0, 7)}) is r/${now.id}; kept beside it: ${[...kept].slice(1).join(", ") || "none"}`);
