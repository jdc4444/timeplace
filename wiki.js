// The summary and photos of one place. The visitor's own browser asks Wikipedia, Wikidata and Wikimedia
// Commons for them, a few requests a place, without cookies. Nothing here goes through our lookups.
import { kmBetween } from "./nicetime.js?v=2028.59";
import { kept } from "./keep.js?v=2028.72";

const FREE = /^(cc0|cc[ -]by(-sa)?\b|public domain|pd\b|pdm|no restrictions|gfdl|fal\b|free art|copyrighted free use|attribution$|ogl|godl|kogl type 1|mit$|open government)/i;
const NOT_FREE = /\b(nc|nd|noncommercial|noderiv|fair use|non-free)\b/i;
// Files that show something about a place, but not the place.
const NO_PHOTO = /\b(maps?|mappa|karte|plans?|floor ?plan|logo|icon|diagram|coat of arms|stemma|wappen|flag|seal|signature|stamp|poster|ticket|menu|brochure|document|letter|book|newspaper|scan|chart|graph|schema|locator|portrait|selfie|drawing|engraving|etching|lithograph|painting|sketch|model)\b/i;

// A place's own first picture may be a painting or a book cover, but not its sign.
const NO_LEAD = /\b(maps?|plans?|floor ?plan|logo|logotype|icon|diagram|coat of arms|wappen|flag|seal|signature|locator|wordmark)\b/i;
const said = (file) => file.replace(/^File:/, "").replace(/[_.-]+/g, " ");

const fold = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const words = (html) => new DOMParser().parseFromString(html || "", "text/html").body.textContent.replace(/\s+/g, " ").trim();
const clean = (href) => String(href || "").replace(/[?#].*$/, "");

async function api(host, params) {
  const q = new URLSearchParams({ action: "query", format: "json", formatversion: "2", origin: "*", ...params });
  const url = `https://${host}/w/api.php?${q}`, ask = () => fetch(url, { credentials: "omit", signal: AbortSignal.timeout(10000) });
  const resp = await kept("articles", url, async () => {
    let r = await ask();
    if (r.status === 429) { await new Promise((done) => setTimeout(done, 4000)); r = await ask(); } // too many at once: once more, a little later
    if (r.ok) { const { error } = await r.clone().json(); if (error) throw new Error(`${host}: ${error.code}`); } // never kept
    return r;
  });
  if (!resp.ok) throw new Error(`${host}: ${resp.status}`);
  return resp.json();
}

// Fast check that a place summary is written in English rather than an untranslated local OSM/Wikipedia tag.
const EN_WORDS = /\b(?:the|of|to|on|and|with|from|is|are|was|were|has|have|its|for|into|at|by|that|this|which|where|their|during|through|across|around|between|over|under|every|held|runs|opens|brings|gathers|turns|fills|stages|features|includes|houses|located|founded|built|established|known|inside|along|after|before|[a-z]{3,}['’]s|[a-z]{4,}ing)\b/gi;
const NON_EN_WORDS = /(?<![-\p{L}])(?:el|es|un|una|uno|unos|unas|al|por|para|con|como|sobre|entre|desde|hasta|pero|donde|cuando|tambi[eé]n|durante|ubicad[oa]s?|situad[oa]s?|fundad[oa]s?|inaugurad[oa]s?|dedicad[oa]s?|exposici[oó]n|colecci[oó]n|celebraci[oó]n|est[áa]n?|son|sus|le|les|des|une|est|dans|avec|pour|sur|aux|cette|sont|situ[eé]e?s?|fond[eé]e?s?|della|delle|degli|nel|nella|sono|situat[oa]|fondat[oa]|uma|dos|das|pelo|pela|s[ãa]o|der|die|das|den|dem|ein|eine|einer|und|mit|von|f[üu]r|auf|ist|sind|wurde)(?![-\p{L}])/giu;
const ROMANCE_PARTICLES = /\b(la|del|las|los|de|en|y|du|au|di|da|do|em)\b/gi;

export function isEnglishProse(text) {
  const s = String(text || "").trim();
  if (!s) return false;
  const letters = (s.match(/\p{L}/gu) || []).length;
  const latin = (s.match(/\p{Script=Latin}/gu) || []).length;
  if (letters >= 12 && latin / letters < 0.7) return false;
  const en = (s.match(EN_WORDS) || []).length;
  const nonEn = (s.match(NON_EN_WORDS) || []).length;
  if (nonEn >= 3 && nonEn > en * 2) return false;
  if (s.length >= 45 && en === 0 && nonEn + (s.match(ROMANCE_PARTICLES) || []).length >= 2) return false;
  return true;
}

// Articles are filed under one name and places go by many: "Grand Bazaar, Istanbul", "Market of San Miguel", "Frida Kahlo
// Museum". The one close by with this very name comes first. Otherwise what stands right here is asked for all the names
// Wikidata has for it, in many languages, and the nearest with one of this place's names is its article. A café or shop
// beside a landmark of the same name is not the landmark, hence its shorter reach.
const SMALL = /restaurant|cafe|coffee|bar\b|pub\b|bakery|store|shop|hotel|hostel|salon|gym/i;
async function titleNear(p) {
  const names = [...new Set([p.name, p.local].map(fold).filter(Boolean))], reach = SMALL.test(p.type || "") ? 0.15 : 0.6;
  const { query } = await api("en.wikipedia.org", { generator: "geosearch", ggscoord: `${p.lat}|${p.lng}`, ggsradius: "1500", ggslimit: "50", ggsprimary: "all", prop: "pageprops|coordinates", ppprop: "wikibase_item|disambiguation", coprimary: "all", colimit: "500" });
  const near = (query?.pages ?? []).filter((x) => x.pageprops?.disambiguation === undefined)
    .map((x) => ({ title: x.title, q: x.pageprops?.wikibase_item, km: Math.min(9, ...(x.coordinates ?? []).map((c) => kmBetween(p, { lat: c.lat, lng: c.lon }))) })).sort((x, y) => x.km - y.km);
  const same = near.find((x) => names.includes(fold(x.title.replace(/\s*\(.*?\)/g, ""))));
  if (same) return same.title;
  const joined = (n) => fold(n).replace(/ /g, ""); // "Hongwanji", "Hongwan-ji"
  const known = new Set([...names, ...(Array.isArray(p.names) ? p.names : [])].map(joined).filter((n) => n.length > 3)), here = near.filter((x) => x.q && x.km <= reach);
  if (!known.size || !here.length) return null;
  const { entities = {} } = await api("www.wikidata.org", { action: "wbgetentities", ids: here.map((x) => x.q).join("|"), props: "labels|aliases", languages: "en|mul|es|fr|pt|de|it|nl|sv|da|nb|fi|pl|cs|hu|ro|hr|tr|vi|id|ms|ca|ja|zh|zh-hant|ko|th|ar|fa|he|hi|ru|uk|bg|el" });
  return here.find((x) => [...Object.values(entities[x.q]?.labels ?? {}), ...Object.values(entities[x.q]?.aliases ?? {}).flat()].some((v) => known.has(joined(v.value))))?.title ?? null;
}

// The article about the place: the one it is known to have (translated to English when linked to another Wikipedia), or one close by with its name.
async function article(p) {
  const link = /^https:\/\/([a-z-]{2,12})\.wikipedia\.org\/wiki\/([^?#]+)$/.exec(p.wikipedia || "");
  const host = link?.[1]?.toLowerCase() || "en";
  const title = link && decodeURIComponent(link[2]).replace(/_/g, " ");
  const about = { prop: "extracts|pageimages|pageprops|coordinates", exintro: "1", explaintext: "1", piprop: "name", redirects: "1" };
  if (title && host !== "en") {
    const localPages = (await api(`${host}.wikipedia.org`, {
      prop: "pageimages|pageprops|coordinates|langlinks", piprop: "name", lllang: "en", redirects: "1", titles: title,
    })).query?.pages;
    const a = (localPages || []).find((x) => !x.missing && x.pageprops?.disambiguation === undefined);
    if (!a) return null;
    const at = a.coordinates?.[0];
    if (at && kmBetween(p, { lat: at.lat, lng: at.lon }) > 30) return null;
    const enTitle = a.langlinks?.find((l) => l.lang === "en") && (a.langlinks.find((l) => l.lang === "en").title || a.langlinks.find((l) => l.lang === "en")["*"]);
    if (enTitle) {
      const enPages = (await api("en.wikipedia.org", { ...about, titles: enTitle })).query?.pages;
      const en = (enPages || []).find((x) => !x.missing && x.pageprops?.disambiguation === undefined);
      if (en) {
        const cleanEn = tidy(en.extract);
        return {
          title: en.title,
          host: "en",
          image: en.pageimage || a.pageimage,
          q: en.pageprops?.wikibase_item || a.pageprops?.wikibase_item,
          text: isEnglishProse(cleanEn) ? cleanEn : "",
        };
      }
    }
    return { title: a.title, host, image: a.pageimage, q: a.pageprops?.wikibase_item, text: "" };
  }
  const titles = title || (Number.isFinite(p.lat) ? await titleNear(p) : null);
  if (!titles) return null;
  const a = (await api("en.wikipedia.org", { ...about, titles })).query?.pages?.find((x) => !x.missing && x.pageprops?.disambiguation === undefined);
  if (!a) return null;
  const at = a.coordinates?.[0];
  if (at && kmBetween(p, { lat: at.lat, lng: at.lon }) > 30) return null; // a namesake elsewhere
  const cleanText = tidy(a.extract);
  return { title: a.title, host: "en", image: a.pageimage, q: a.pageprops?.wikibase_item, text: isEnglishProse(cleanText) ? cleanText : "" };
}

// Wikipedia introduces other spellings with a language label. Match the label,
// not the alphabet of the name, and leave factual notes like (height: 82 m) alone.
const nameLabels = new Set((
  "Abkhazian|Afar|Afrikaans|Akan|Albanian|Amharic|Arabic|Aragonese|Aramaic|Armenian|Assamese|Asturian|Avaric|" +
  "Avestan|Aymara|Azerbaijani|Bambara|Bangla|Bashkir|Basque|Belarusian|Bengali|Bhojpuri|Bislama|Bosnian|Brazilian Portuguese|" +
  "Breton|Bulgarian|Burmese|Cantonese|Catalan|Cebuano|Chamorro|Chechen|Chinese|Church Slavic|Chuvash|Coptic|" +
  "Cornish|Corsican|Cree|Croatian|Czech|Danish|Divehi|Dutch|Dzongkha|Egyptian Arabic|English|Esperanto|Estonian|" +
  "Ewe|Faroese|Fijian|Filipino|Finnish|French|Frisian|Fula|Gaelic|Galician|Ganda|Georgian|German|Greek|Guarani|" +
  "Gujarati|Haitian Creole|Hangul|Hanja|Hanyu Pinyin|Hausa|Hawaiian|Hebrew|Hepburn|Herero|Hindi|Hiri Motu|Hokkien|" +
  "Hungarian|Icelandic|Ido|Igbo|Indonesian|Interlingua|Interlingue|Inuktitut|Inupiaq|Irish|Italian|Japanese|" +
  "Javanese|Kalaallisut|Kanji|Kannada|Kanuri|Kashmiri|Kazakh|Khmer|Kikuyu|Kinyarwanda|Komi|Kongo|Korean|Kuanyama|" +
  "Kurdish|Kyrgyz|Lao|Latin|Latvian|Limburgish|Lingala|Lithuanian|Lombard|Low German|Luba-Katanga|Luxembourgish|" +
  "Macedonian|Malagasy|Malay|Malayalam|Maltese|Mandarin|Manx|Maori|Marathi|Marshallese|Min Nan|Mongolian|Māori|" +
  "Nahuatl|Native name|Nauru|Navajo|Ndonga|Neapolitan|Nepali|Norse|North Ndebele|Northern Sami|Norwegian|Norwegian Bokmål|" +
  "Norwegian Nynorsk|Nyanja|Occitan|Odia|Ojibwa|Old Norse|Oromo|Ossetic|Pali|Pashto|Persian|Pinyin|Polish|Portuguese|" +
  "Punjabi|Quechua|RTGS|Romanian|Romanised|Romanized|Romansh|Rundi|Russian|Samoan|Sango|Sanskrit|Sardinian|Scots|" +
  "Scottish Gaelic|Serbian|Shanghainese|Shona|Sichuan Yi|Sicilian|Sindhi|Sinhala|Slovak|Slovenian|Somali|South Ndebele|" +
  "Southern Sotho|Spanish|Sundanese|Swahili|Swati|Swedish|Tagalog|Tahitian|Tajik|Tamil|Tatar|Telugu|Thai|Tibetan|" +
  "Tigrinya|Tongan|Transliteration|Tsonga|Tswana|Turkish|Turkmen|Ukrainian|Urdu|Uyghur|Uzbek|Venda|Venetian|" +
  "Vietnamese|Volapük|Walloon|Welsh|Western Frisian|Wolof|Wu|Xhosa|Yiddish|Yoruba|Yue|Zhuang|Zulu"
).toLowerCase().split("|"));
function nameNote(note) {
  const label = note.match(/^\s*(?:(?:simplified|traditional|ancient|modern|standard|old|classical|mandarin)\s+)?([\p{L} -]+?)\s*[:：]/iu)?.[1];
  return !!label && nameLabels.has(label.toLowerCase());
}

// Only strip marked pronunciation guides. Slashes and hyphens also occur in real names.
export function tidy(text) {
  const ipa = /[\u0250-\u02af\u02c8\u02cc\u02d0]/;
  const spoken = /\bpronunciation\b|^\s*(?:pronounced\b|IPA\s*[:\[/]|listen\s*$)|\blit\./i;
  return String(text || "")
    .replace(/\(([^()\n]*(?:\([^()\n]*\)[^()\n]*)*)\)|\[([^\]\n]*)\]/g, (all, paren, bracket) => {
      const note = paren ?? bracket;
      return ipa.test(note) || spoken.test(note) || nameNote(note) ? " " : all;
    })
    .replace(/(^|\s)\/([^/\n]+)\//g, (all, space, guide) => ipa.test(guide) ? " " : all)
    .replace(/[^\S\n]+/g, " ").replace(/ +([,;.!?])/g, "$1").replace(/ *\n[ \n]*/g, "\n").trim();
}

// Its first sentences, up to about 600 letters.
export function shorten(text) {
  const whole = tidy(text);
  if (whole.length <= 600) return whole;
  const end = whole.slice(0, 600).search(/[.!?。](?=[^.!?。]*$)/);
  return end > 120 ? whole.slice(0, end + 1) : `${whole.slice(0, 600).replace(/\s+\S*$/, "")}…`;
}

const INFO = { prop: "imageinfo", iiprop: "url|size|mime|extmetadata", iiurlwidth: "1280", iiextmetadatafilter: "Artist|LicenseShortName|Attribution" };
// A file as a photo with its credit, or null when it isn't a photo, isn't free, or nobody knows who made it.
function photo(file) {
  const i = file.imageinfo?.[0];
  if (!i || !/^image\/(jpeg|png|webp)$/.test(i.mime) || i.width < 500 || i.height < 300) return null;
  const meta = (k) => words(i.extmetadata?.[k]?.value), licence = meta("LicenseShortName");
  const author = (meta("Attribution") || meta("Artist")).replace(/^(photo(graph)?( taken)? by|author|own work( by)?)[:\s]+/i, "").slice(0, 120).trim();
  if (!FREE.test(licence) || NOT_FREE.test(licence) || !author || /^(unknown( author)?|anonymous|n\/a|see below|\W*)$/i.test(author)) return null;
  const src = clean(i.thumburl || i.url), page = clean(i.descriptionurl);
  if (!/^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(src) || !page.startsWith("https://commons.wikimedia.org/")) return null;
  return { file: file.title, wide: i.width > i.height, src, small: src.replace(/\/\d+px-(?=[^/]+$)/, "/330px-"), width: i.thumbwidth || i.width, height: i.thumbheight || i.height, author, licence, page };
}

/** { summary, wikipedia, instagram, photos } for a place { name, local, lat, lng, wikipedia, wikidata }; empty when nothing is surely about it. */
export async function wikiFor(p, { text = true } = {}) { // without its text, only the photos are asked for
  const a = !text ? null : await article(p).catch((error) => { console.warn("Wikipedia:", error.message); return null; });
  const q = p.wikidata || a?.q || entryOf.get(keyOf(p));
  const claims = q ? (await api("www.wikidata.org", { action: "wbgetentities", ids: q, props: "claims" }).catch(() => null))?.entities?.[q]?.claims : null;
  const claim = (k) => (claims?.[k] ?? []).map((c) => c.mainsnak?.datavalue?.value).filter((v) => typeof v === "string");
  // Its own account there: the preferred one, and none it has left
  const accounts = (claims?.P2003 ?? []).filter((c) => c.rank !== "deprecated" && !c.qualifiers?.P582), account = (accounts.find((c) => c.rank === "preferred") ?? accounts[0])?.mainsnak?.datavalue?.value;
  const lead = [...new Set([a?.image, ...claim("P18")].filter(Boolean).map((f) => `File:${f.replace(/_/g, " ")}`))].slice(0, 4), category = claim("P373")[0];
  const files = async (params) => (await api("commons.wikimedia.org", { ...params, ...INFO }).catch(() => null))?.query?.pages ?? [];
  const [first, rest] = await Promise.all([
    lead.length ? files({ titles: lead.join("|") }) : [],
    category ? files({ generator: "categorymembers", gcmtitle: `Category:${category}`, gcmtype: "file", gcmlimit: "40" }) : [],
  ]);
  const names = [p.name, p.local, p.title, a?.title].map(fold).filter((n) => n.length > 2), named = (f) => names.some((n) => fold(f.file).includes(n));
  const more = rest.map(photo).filter((f) => f && !NO_PHOTO.test(f.file.replace(/_/g, " "))).sort((x, y) => named(y) - named(x) || y.wide - x.wide);
  const order = (f) => lead.indexOf(f.title);
  const photos = [...new Map([...first.sort((x, y) => order(x) - order(y)).map(photo).filter((f) => f && !NO_LEAD.test(said(f.file))), ...more].map((f) => [f.file, f])).values()].slice(0, 12);
  return { summary: a?.text || null, wikipedia: a && (a.host === "en" || a.text) ? `https://${a.host}.wikipedia.org/wiki/${encodeURIComponent(a.title.replace(/ /g, "_"))}` : null, instagram: /^[\w.]{1,30}$/.test(account) ? account : null, photos };
}

// One picture each for a whole list, in a request for fifty names and one for their credits. Only an article
// that has the place's own name and stands where the place does counts. Each name is asked for once. Places
// without one are then looked for in Wikidata, which knows them by their local names and other spellings too.
const lead = new Map(), entryOf = new Map(); // a place's picture, and its Wikidata entry
const keyOf = (p) => `${p.name}@${Number(p.lat).toFixed(3)},${Number(p.lng).toFixed(3)}`;
const fileOf = (name) => `File:${name.replace(/_/g, " ")}`;
export const leadOf = (p) => lead.get(keyOf(p)) ?? null;

// The languages a name may be written in, by its letters.
const LATIN = "en mul es fr pt de it nl pl sv da nb fi cs tr vi id ms ca hu ro", TONGUES = [[/[\u0e00-\u0e7f]/, "th"], [/[\u3040-\u30ff]/, "ja"], [/[\u4e00-\u9fff]/, "zh ja zh-hans zh-hant zh-tw zh-hk"], [/[\uac00-\ud7af]/, "ko"],
  [/[\u0400-\u04ff]/, "ru uk bg sr mk kk"], [/[\u0600-\u06ff]/, "ar fa ur arz"], [/[\u0370-\u03ff]/, "el"], [/[\u0590-\u05ff]/, "he"], [/[\u0900-\u097f]/, "hi mr ne"]];
const namesOf = (p) => [...new Set([p.name, p.local].filter((n) => n && n.length > 3 && n.length < 120))];

// Entries with a picture that have one of these very names, each with where it stands.
async function entries(names) {
  const values = names.flatMap((n) => (TONGUES.find(([letters]) => letters.test(n))?.[1] ?? LATIN).split(" ").map((l) => `${JSON.stringify(n)}@${l}`)).join(" ");
  const query = `SELECT ?n ?c ?p ?i WHERE { VALUES ?n { ${values} } ?i rdfs:label|skos:altLabel ?n; wdt:P625 ?c; wdt:P18 ?p. }`;
  const resp = await kept("articles", query, () => fetch("https://query.wikidata.org/sparql", { method: "POST", credentials: "omit", headers: { accept: "application/sparql-results+json" }, body: new URLSearchParams({ query }), signal: AbortSignal.timeout(12000) }));
  if (!resp.ok) throw new Error(`query.wikidata.org: ${resp.status}`);
  return (await resp.json()).results.bindings.map(({ n, c, p, i }) => {
    const [lng, lat] = (/^Point\((\S+) (\S+)\)$/.exec(c.value) ?? []).slice(1).map(Number);
    return { name: n.value, lat, lng, file: decodeURIComponent(p.value.split("/").pop()), q: i.value.split("/").pop() };
  }).filter((e) => Number.isFinite(e.lat));
}

// The pictures with their credits, fifty at a time.
async function shotsOf(files) {
  const shots = new Map();
  for (let i = 0; i < files.length; i += 50) for (const f of (await api("commons.wikimedia.org", { titles: files.slice(i, i + 50).join("|"), ...INFO })).query?.pages ?? []) shots.set(f.title, photo(f));
  return shots;
}

export async function findLeads(places, show, still = () => true) {
  const ask = [...new Map(places.filter((p) => !lead.has(keyOf(p)) && p.name.length > 3 && p.name.length < 120 && !/[|#<>[\]{}]/.test(p.name)).map((p) => [keyOf(p), p])).values()];
  for (let i = 0; i < ask.length && still(); i += 50) {
    const part = ask.slice(i, i + 50), names = [...new Set(part.map((p) => p.name))];
    try {
      const { query = {} } = await api("en.wikipedia.org", { titles: names.join("|"), redirects: "1", prop: "pageimages|coordinates|pageprops", ppprop: "wikibase_item", piprop: "name", pilicense: "free", pilimit: "50", colimit: "50" });
      const to = new Map([...(query.normalized ?? []), ...(query.redirects ?? [])].map((x) => [x.from, x.to])), pages = new Map((query.pages ?? []).map((x) => [x.title, x]));
      const found = part.map((p) => {
        let title = p.name;
        for (let k = 0; k < 3 && to.has(title); k++) title = to.get(title);
        const page = pages.get(title), at = page?.coordinates?.[0];
        if (!at || kmBetween(p, { lat: at.lat, lng: at.lon }) > 2) return { p };
        return page.pageimage && !NO_LEAD.test(said(page.pageimage)) ? { p, file: fileOf(page.pageimage) } : { p, q: page.pageprops?.wikibase_item };
      });
      // An article that opens with a sign or nothing: the picture its Wikidata entry has.
      const items = [...new Set(found.map((f) => f.q).filter(Boolean))];
      if (items.length) {
        const { entities = {} } = await api("www.wikidata.org", { action: "wbgetentities", ids: items.join("|"), props: "claims" });
        for (const f of found) { const name = f.q && entities[f.q]?.claims?.P18?.[0]?.mainsnak?.datavalue?.value; if (name && !NO_LEAD.test(said(name))) f.file = fileOf(name); }
      }
      const shots = await shotsOf([...new Set(found.map((f) => f.file).filter(Boolean))]);
      for (const { p, file } of found) lead.set(keyOf(p), (file && shots.get(file)) || null);
    } catch (error) { console.warn("Pictures:", error.message); return; }
    if (still()) show();
  }
  const rest = [...new Map(places.filter((p) => !lead.get(keyOf(p)) && !entryOf.has(keyOf(p)) && namesOf(p).length).map((p) => [keyOf(p), p])).values()];
  for (let i = 0; i < rest.length && still(); i += 25) {
    const part = rest.slice(i, i + 25);
    try {
      const known = await entries([...new Set(part.flatMap(namesOf))]);
      const found = part.map((p) => ({ p, near: known.filter((e) => namesOf(p).includes(e.name) && kmBetween(p, e) < 1).sort((x, y) => kmBetween(p, x) - kmBetween(p, y)) }));
      const shots = await shotsOf([...new Set(found.flatMap((f) => f.near.map((e) => fileOf(e.file))))]);
      for (const { p, near } of found) {
        entryOf.set(keyOf(p), near[0]?.q ?? null);
        const shot = near.filter((e) => !NO_LEAD.test(said(e.file))).map((e) => shots.get(fileOf(e.file))).find(Boolean);
        if (shot) lead.set(keyOf(p), shot);
      }
      if (still()) show();
      // Known, but its own picture can't be shown: the first of its other photos that can.
      for (const { p, near } of found) {
        if (!near.length || lead.get(keyOf(p)) || !still()) continue;
        const [shot] = (await wikiFor(p)).photos;
        if (shot) { lead.set(keyOf(p), shot); show(); }
      }
    } catch (error) { console.warn("More pictures:", error.message); return; }
  }
}

// Read beyond the introduction only when requested. A language switch follows
// a Wikipedia interlanguage link for this very page, never a new name search.
export function sectionText(extract, language = "en") {
  const sections = [];
  let current;
  for (const raw of String(extract || "").split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const heading = /^(={2,6})\s*(.+?)\s*\1$/.exec(line);
    if (heading) {
      const title = heading[2];
      current = /^(references|notes|external links|see also|sources|bibliography|further reading|citations)$/i.test(title)
        ? null : { title, paragraphs: [] };
      if (current) sections.push(current);
    } else if (current) {
      const text = language === "en" ? tidy(line) : line;
      if (text) current.paragraphs.push(text);
    }
  }
  return sections.filter(s => s.paragraphs.length);
}

export async function articleSections(url, language = "en", { opening = language !== "en" } = {}) {
  const match = /^https:\/\/([a-z-]{2,12})\.wikipedia\.org\/wiki\/([^?#]+)(?:[?#].*)?$/.exec(url || "");
  if (!match || !/^[a-z][a-z-]{1,11}$/.test(language)) return null;
  const source = match[1];
  let title = decodeURIComponent(match[2]).replace(/_/g," ");
  if (!title || /[|\n]/.test(title)) return null;
  if (source !== language) {
    const from = await api(source + ".wikipedia.org", { titles:title, redirects:"1", prop:"langlinks", lllang:language });
    title = from.query?.pages?.[0]?.langlinks?.find(l => l.lang === language)?.title;
    if (!title) return null;
  }
  const result = await api(language + ".wikipedia.org", {
    titles:title, redirects:"1", prop:"extracts|pageprops|langlinks", explaintext:"1", exsectionformat:"wiki",
    lllimit:"500", llprop:"autonym"
  });
  const page = result.query?.pages?.[0];
  if (!page?.extract || page.missing || page.pageprops?.disambiguation !== undefined) return null;
  const sections = sectionText(page.extract,language);
  if (opening) {
    const intro = page.extract.split(/^==/m)[0].trim();
    if (intro) sections.unshift({title:page.title, paragraphs:intro.split(/\n+/).map((t) => language === "en" ? tidy(t) : t), open:true});
  }
  return {
    sections, language,
    url:"https://" + language + ".wikipedia.org/wiki/" + encodeURIComponent(page.title.replace(/ /g,"_")),
    languages:(page.langlinks || []).filter(l=>/^[a-z][a-z-]{1,11}$/.test(l.lang)).map(l=>[l.lang,l.autonym||l.lang]),
  };
}
