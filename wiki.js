// The summary and photos of one place. The visitor's own browser asks Wikipedia, Wikidata and Wikimedia
// Commons for them, a few requests a place, without cookies. Nothing here goes through our lookups.
import { kmBetween } from "./nicetime.js";

const FREE = /^(cc0|cc[ -]by(-sa)?\b|public domain|pd\b|pdm|no restrictions|gfdl|fal\b|free art|copyrighted free use|attribution$|ogl|godl|kogl type 1|mit$|open government)/i;
const NOT_FREE = /\b(nc|nd|noncommercial|noderiv|fair use|non-free)\b/i;
// Files that show something about a place, but not the place.
const NO_PHOTO = /\b(maps?|mappa|karte|plans?|floor ?plan|logo|icon|diagram|coat of arms|stemma|wappen|flag|seal|signature|stamp|poster|ticket|menu|brochure|document|letter|book|newspaper|scan|chart|graph|schema|locator|portrait|selfie|drawing|engraving|etching|lithograph|painting|sketch|model)\b/i;

const fold = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const words = (html) => new DOMParser().parseFromString(html || "", "text/html").body.textContent.replace(/\s+/g, " ").trim();
const clean = (href) => String(href || "").replace(/[?#].*$/, "");

async function api(host, params) {
  const q = new URLSearchParams({ action: "query", format: "json", formatversion: "2", origin: "*", ...params });
  const resp = await fetch(`https://${host}/w/api.php?${q}`, { credentials: "omit", signal: AbortSignal.timeout(10000) });
  if (!resp.ok) throw new Error(`${host}: ${resp.status}`);
  const answer = await resp.json();
  if (answer.error) throw new Error(`${host}: ${answer.error.code}`);
  return answer;
}

// The article about the place: the one it is known to have, or one close by with its very name.
async function article(p) {
  const link = /^https:\/\/([a-z-]{2,12})\.wikipedia\.org\/wiki\/([^?#]+)$/.exec(p.wikipedia || "");
  const title = link && decodeURIComponent(link[2]).replace(/_/g, " ");
  const names = [p.name, p.local].map(fold).filter(Boolean);
  const about = { prop: "extracts|pageimages|pageprops|coordinates", exintro: "1", explaintext: "1", piprop: "name", redirects: "1" };
  const pages = title ? (await api(`${link[1]}.wikipedia.org`, { ...about, titles: title })).query?.pages
    : (await api("en.wikipedia.org", { ...about, generator: "geosearch", ggscoord: `${p.lat}|${p.lng}`, ggsradius: "1500", ggslimit: "20", exlimit: "20", pilimit: "20", colimit: "20" })).query?.pages;
  const a = (pages || []).find((x) => !x.missing && x.pageprops?.disambiguation === undefined && (title || names.includes(fold(x.title.replace(/\s*\(.*?\)/g, "")))));
  if (!a) return null;
  const at = a.coordinates?.[0];
  if (at && kmBetween(p, { lat: at.lat, lng: at.lon }) > 30) return null; // a namesake elsewhere
  return { title: a.title, host: title ? link[1] : "en", image: a.pageimage, q: a.pageprops?.wikibase_item, text: shorten(a.extract || "") };
}

// The first sentences, up to about 600 letters.
export function shorten(text) {
  const spoken = /[\u0250-\u02af\u02c8\u02cc\u02d0]|pronunciation|\blit\./; // how a name sounds, in signs few can read
  const whole = text.replace(/\s*\([^()]*(?:\([^()]*\)[^()]*)*\)/, (m) => (spoken.test(m) ? "" : m)).replace(/\s*\n+\s*/g, "\n").trim();
  if (whole.length <= 600) return whole;
  const end = whole.slice(0, 600).search(/[.!?。](?=[^.!?。]*$)/);
  return end > 120 ? whole.slice(0, end + 1) : `${whole.slice(0, 600).replace(/\s+\S*$/, "")}…`;
}

const INFO = { prop: "imageinfo", iiprop: "url|size|mime|extmetadata", iiurlwidth: "1024", iiextmetadatafilter: "Artist|LicenseShortName|Attribution" };
// A file as a photo with its credit, or null when it isn't a photo, isn't free, or nobody knows who made it.
function photo(file) {
  const i = file.imageinfo?.[0];
  if (!i || !/^image\/(jpeg|png|webp)$/.test(i.mime) || i.width < 500 || i.height < 300) return null;
  const meta = (k) => words(i.extmetadata?.[k]?.value), licence = meta("LicenseShortName");
  const author = (meta("Attribution") || meta("Artist")).replace(/^(photo(graph)?( taken)? by|author|own work( by)?)[:\s]+/i, "").slice(0, 120).trim();
  if (!FREE.test(licence) || NOT_FREE.test(licence) || !author || /^(unknown( author)?|anonymous|n\/a|see below|\W*)$/i.test(author)) return null;
  const src = clean(i.thumburl || i.url), page = clean(i.descriptionurl);
  if (!/^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(src) || !page.startsWith("https://commons.wikimedia.org/")) return null;
  return { file: file.title, wide: i.width > i.height, src, width: i.thumbwidth || i.width, height: i.thumbheight || i.height, author, licence, page };
}

/** { summary, wikipedia, photos } for a place { name, local, lat, lng, wikipedia, wikidata }; empty when nothing is surely about it. */
export async function wikiFor(p) {
  const a = await article(p).catch((error) => { console.warn("Wikipedia:", error.message); return null; });
  const q = p.wikidata || a?.q;
  const claims = q ? (await api("www.wikidata.org", { action: "wbgetentities", ids: q, props: "claims" }).catch(() => null))?.entities?.[q]?.claims : null;
  const claim = (k) => (claims?.[k] ?? []).map((c) => c.mainsnak?.datavalue?.value).filter((v) => typeof v === "string");
  const lead = [...new Set([a?.image, ...claim("P18")].filter(Boolean).map((f) => `File:${f.replace(/_/g, " ")}`))].slice(0, 4), category = claim("P373")[0];
  const files = async (params) => (await api("commons.wikimedia.org", { ...params, ...INFO }).catch(() => null))?.query?.pages ?? [];
  const [first, rest] = await Promise.all([
    lead.length ? files({ titles: lead.join("|") }) : [],
    category ? files({ generator: "categorymembers", gcmtitle: `Category:${category}`, gcmtype: "file", gcmlimit: "40" }) : [],
  ]);
  const names = [p.name, p.local, a?.title].map(fold).filter((n) => n.length > 2), named = (f) => names.some((n) => fold(f.file).includes(n));
  const more = rest.map(photo).filter((f) => f && !NO_PHOTO.test(f.file.replace(/_/g, " "))).sort((x, y) => named(y) - named(x) || y.wide - x.wide);
  const order = (f) => lead.indexOf(f.title);
  const photos = [...new Map([...first.sort((x, y) => order(x) - order(y)).map(photo).filter(Boolean), ...more].map((f) => [f.file, f])).values()].slice(0, 12);
  return { summary: a?.text || null, wikipedia: a ? `https://${a.host}.wikipedia.org/wiki/${encodeURIComponent(a.title.replace(/ /g, "_"))}` : null, photos };
}
