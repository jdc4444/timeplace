import { pictureFor } from "./pictures.js?v=2028.68";
import { t as tr } from "./app-language.js?v=2028.44";
// "Where should I go?": how the question was read, one slider, and the places. The thinking is in go.js.
import { breaths } from "./clouds.js?v=2028.08";
import { daysInWords, kindsNeeded, learnPlaces, shareOf, suggest, ADVICE } from "./go.js?v=2028.74";
import { kindOf, KINDS as PLACES, loadKinds, ratePlanCity, sayPlaces } from "./place-kinds.js?v=2028.74";
import { cityField } from "./city-field.js?v=2028.74";
import { choices, scoreBar } from "./nicetime-view.js?v=2028.74";
import { degrees, distance, within } from "./units.js?v=2027.84";
import { el, listHeader, note, openable } from "./panel.js?v=2028.74";
import { civilDay, dayIndex, isoDay, LAST } from "./calendar.js?v=2027.25";
import { city, findCities, loadForecastFor, nicenessColor } from "./nicetime.js?v=2028.74";
import { formatVisaShort, loadAdvisories, loadPassports } from "./visas.js?v=2027.55";

const looks = Object.assign(document.createElement("link"), { rel: "stylesheet", href: new URL("./go.css?v=2028.51", import.meta.url).href });
const ready = new Promise((ok) => { looks.onload = looks.onerror = ok; });
document.head.append(looks);

const KEEP = "small-world.go";
const FIRST = 6; // rows before "More"
const KINDS = ["Music", "Art", "Food", "Film", "Carnival", "Folk", "Religious", "Sports", "Nature", "Theater", "Architecture", "Literary"];
const REGIONS = ["Europe", "Asia", "East Asia", "Southeast Asia", "South Asia", "Central Asia", "Middle East", "Africa", "North America", "South America", "Caribbean", "Oceania"];
const MONTHS = Array.from({ length: 12 }, (_, m) => new Date(2027, m, 1).toLocaleDateString("en-US", { month: "long" }));

const foodAndEvents = q => q.kinds.includes("food") && q.categories.includes("Food");
const topics = q => [...q.kinds.filter(id => !q.inferredKinds?.includes(id)).map(id => kindOf(id).name), ...q.categories];

// The question in the words the search bar takes, with one part changed.
export function inWords(q, { when, where, kind } = {}) {
  const start = q.warm ? "where is it warm" : q.weather ? "where is the nicest weather" : "where should I go";
  const a = daysInWords(q.from, q.from), b = daysInWords(q.to, q.to);
  const days = when ?? (q.open ? "" : a === b ? `on ${a}` : MONTHS.includes(daysInWords(q.from, q.to)) ? `in ${daysInWords(q.from, q.to)}` : `${a} to ${a.split(" ")[0] === b.split(" ")[0] ? b.split(" ")[1] : b}`);
  const place = where ?? (q.near && !q.fromHome ? (q.within ? `within ${within(q.within)} of ${q.near.name}` : `near ${q.near.name}`) : q.region ? `in ${q.region.name}` : q.fromHome || q.missing ? "" : "anywhere");
  const subjects = foodAndEvents(q) ? ["food", ...topics(q).filter(c => c !== "Food" && c !== "Food places")] : topics(q);
  const what = kind ?? (q.run ? "a marathon or race" : subjects.map((c) => c.toLowerCase()).join(" or "));
  return [start, q.visaFree && "visa-free", what && `for ${what}`, days, place].filter(Boolean).join(" ");
}

const button = (className, text, onPress) => { const b = el("button", className, text); b.type = "button"; b.addEventListener("click", onPress); return b; };

// `globe` is what this page may ask of the globe: see goGlobe in globe.js.
export async function createGo(globe) {
  await ready;
  let usual; // the balance, once someone has set it
  try { usual = JSON.parse(localStorage.getItem(KEEP))?.share; } catch { /* not kept */ }
  if (!(usual >= 0 && usual <= 1)) usual = undefined;
  let localKinds = null, checkingPlaces = false;
  const cityScope = q => q.region?.city ?? (!q.fromHome && q.near && !q.near.area ? q.near : null);
  let q = null, page = null, share = 0, all = false, answer = null, turn = 0, languages = null, transit = null, visas = [], passportKey = "", advisories = null, kinds = new Map(), scroll = 0;
  const forecasts = new Map(); // city → its fifteen days, or null while they come

  const think = () => {
    const found = suggest(q, { events: globe.events(), me: globe.me(), share, languages, transit, visas, advisories, kinds: localKinds ?? kinds, forecastFor: (i) => forecasts.get(i) ?? null });
    if (globe.skip) for (const k of ["picks", "more", "further", "sun"]) found[k] = found[k].filter((c) => !globe.skip(c.where)); // already in the trip
    return found;
  };

  async function loadPersonalLookups() {
    const me = globe.me();
    const tasks = [];
    if (me?.languages?.length && !languages) tasks.push(fetch("./data/languages.json").then((r) => (r.ok ? r.json() : null)).then((d) => { languages = d; }).catch(() => {}));
    if (me?.getAround?.some((x) => x === "metro" || x === "bus") && !transit) tasks.push(fetch("./data/transit.json").then((r) => (r.ok ? r.json() : null)).then((d) => { transit = d; }).catch(() => {}));
    const wantPassports = (me?.passports ?? []).join(",");
    if (wantPassports !== passportKey) {
      passportKey = wantPassports;
      tasks.push(wantPassports ? loadPassports(me.passports).then((docs) => { visas = docs; }).catch(() => { visas = []; }) : Promise.resolve().then(() => { visas = []; }));
    }
    if ((me?.caution || me?.passports?.length) && !advisories) {
      tasks.push(loadAdvisories().then((d) => { advisories = d?.items ?? null; }).catch(() => {}));
    }
    // The places, one small file for each kind: what was asked for, or what someone likes.
    const want = kindsNeeded(q, me).filter((id) => !kinds.has(id));
    if (want.length) tasks.push(loadKinds(want).then((docs) => { for (const [id, doc] of docs) kinds.set(id, doc); }));
    if (tasks.length) await Promise.all(tasks);
  }

  async function rateCity(question, request) {
    const where = cityScope(question);
    if (!where || !question.kinds.length) return;
    const ranked = await ratePlanCity(kinds, question.kinds, where, globe.me());
    if (request !== turn) return;
    checkingPlaces = false;
    localKinds = ranked;
    answer = think();
    fill();
  }

  function row(c, why) {
    const { where, weather, event } = c;
    const r = openable(el("div", "fi-top-entry go-row"), () => { scroll = globe.scroll(); if (event) globe.openEvent(event, c.day); else globe.openCity(where); });
    const top = el("div", "nt-top"), w = el("div", "fi-date");
    top.append(el("div", "fi-name", where.city), scoreBar({ score: weather.score, color: nicenessColor(weather.score, weather.day, weather.wet) }));
    const sky = button("go-sky", `${weather.source === "forecast" ? "Forecast" : "Usually"} ${degrees(weather.day)}`, (e) => { e.stopPropagation(); scroll = globe.scroll(); globe.openCity(where); });
    sky.setAttribute("aria-label", `${sky.textContent}. Weather in ${where.city}`);
    sky.addEventListener("keydown", (e) => e.stopPropagation());
    w.append(`${daysInWords(c.from, c.to)} · `, event ? sky : sky.textContent);
    const far = el("div", "nt-top");
    far.append(el("div", "fi-location", [where.country, where.km > 20 && distance(where.km)].filter(Boolean).join(" · ")), globe.planLink({ name: where.city, country: where.country, lat: where.lat, lng: where.lng }, () => ({ from: isoDay(c.stay?.[0] ?? c.from), to: isoDay(c.stay?.[1] ?? Math.max(c.to, Math.min(LAST, c.from + 1))), ...(event && { event: event.id }) })));
    r.append(...[pictureFor(where.lat, where.lng)].filter(Boolean), top, far, w);
    const entryMeta = [
      c.visa && formatVisaShort(c.visa, { multiplePassports: visas.length > 1 }),
      c.advisory && c.advisory.l >= 3 && `U.S. State Dept Level ${c.advisory.l}`,
    ].filter(Boolean).join(" · ");
    if (entryMeta) r.append(el("div", "fi-date", entryMeta));
    const has = () => { for (const p of c.places ?? []) r.append(placesLine(p, where)); };
    const sightsFirst = c.places?.some((p) => p.kind === "sights"); // the better reason to go is said first
    if (!event || sightsFirst) has();
    if (c.also) r.append(onThen(c.also, c.alsoDay));
    if (event) {
      r.append(el("div", "go-event", event.name));
      if (c.others.length) r.append(el("div", "fi-date", `Also ${c.others.slice(0, 2).map((e) => e.name).join(", ")}${c.others.length > 2 ? ` and ${c.others.length - 2} more` : ""}`));
      if (event.status !== "confirmed") r.append(el("div", "fi-status", "Date not confirmed yet"));
      if (!sightsFirst) has();
    }
    if (why) r.append(el("div", "fi-status", why));
    return r;
  }

  // "Pebble Beach Golf Links, Spyglass Hill and 21 more": the last words open all of them in Places.
  function placesLine(p, where) {
    const k = kindOf(p.kind), [names, all] = sayPlaces(p), line = el("div", "go-event");
    if (p.kind === "atlas" && p.links) {
      for (const [i, [name, href]] of p.links.entries()) {
        if (i) line.append(", ");
        const a = el("a", "go-sky", name);
        Object.assign(a, { href, target: "_blank", rel: "noopener" });
        a.addEventListener("click", e => e.stopPropagation());
        a.addEventListener("keydown", e => e.stopPropagation());
        line.append(a);
      }
      if (p.count > p.links.length) line.append(` and ${p.count - p.links.length} more`);
      return line;
    }
    line.append(names);
    if (!all) return line;
    if (!k?.search || !globe.findPlaces) { line.append(all); return line; }
    const b = button("go-sky", all, (e) => { e.stopPropagation(); scroll = globe.scroll(); globe.findPlaces(`${k.search} in ${where.city}, ${where.country}`); });
    b.addEventListener("keydown", (e) => e.stopPropagation());
    b.setAttribute("aria-label", `${all}: every ${k.one} in ${where.city}`);
    line.append(b);
    return line;
  }
  function onThen(event, day) {
    const line = el("div", "fi-date", "Also on: "), b = button("go-sky", event.name, (e) => { e.stopPropagation(); scroll = globe.scroll(); globe.openEvent(event, day); });
    b.addEventListener("keydown", (e) => e.stopPropagation());
    line.append(b);
    return line;
  }

  // ── How it was read. Every part can be pressed and changed, and the search bar says the new question. ──

  function read() {
    const line = el("div", "go-read"), edit = el("div", "go-edit");
    let open = null;
    const part = (text, build) => {
      const b = button("go-part", text, () => {
        open = open === b ? null : b;
        for (const x of line.children) x.setAttribute("aria-expanded", String(x === open));
        edit.replaceChildren(...(open ? build() : []));
      });
      b.setAttribute("aria-expanded", "false");
      line.append(b);
    };
    const ask = (change) => globe.ask(inWords(q, change));
    part(q.open ? tr("Next 30 days") : daysInWords(q.from, q.to), () => [
      choices("When", [["this weekend", "This weekend"], ["next week", "Next week"], ["next month", "Next month"]], () => false, (when) => ask({ when })),
      choices("Month", MONTHS.map((m, k) => [m, m.slice(0, 3), k]).filter(([, , k]) => k >= new Date().getMonth()), (m) => daysInWords(q.from, q.to) === m, (m) => ask({ when: `in ${m}` }))]);
    part(q.near ? `${q.within ? `Within ${distance(q.within)} of` : "Near"} ${q.near.name}` : q.region?.name ?? tr("Anywhere"), () => [
      cityField((i) => ask({ where: `near ${placeName(i)}` }), () => globe.locate((i) => ask({ where: `near ${placeName(i)}` }))),
      choices("Where", [["anywhere", "Anywhere"], ...REGIONS.map((r) => [`in ${r}`, r])], (w) => (q.region ? w === `in ${q.region.name}` : !q.near && w === "anywhere"), (where) => ask({ where }))]);
    part(q.run ? "Races" : (foodAndEvents(q) ? "Food places and events" : topics(q).join(", ")) || tr("Anything"), () => [
      choices("What", [["", "Anything"], ...KINDS.map((k) => [k.toLowerCase(), k])], (k) => (k ? q.categories.some((c) => c.toLowerCase() === k) : !q.categories.length && !q.run && !q.kinds.length), (kind) => ask({ kind })),
      choices("Places", PLACES.map((k) => [k.name.toLowerCase(), k.name, k.id]), (k) => q.kinds.some((id) => kindOf(id).name.toLowerCase() === k), (kind) => ask({ kind }))]);
    return [line, edit];
  }
  // "London, Canada" when London alone would be the other one.
  const placeName = (i) => { const c = city(i); return findCities(c.city)[0]?.i === i ? c.city : `${c.city}, ${c.state || c.country}`; };

  function notes() {
    const list = [];
    if (q.over) list.push("Those days are over. This is what was on.");
    if (q.missing) list.push("I don't know where you are. Set your home in Preferences, or name a city.");
    if (q.visaFree && !globe.me()?.passports?.length) list.push("Choose your passport in Preferences to filter by visa-free entry.");
    if (q.unread.length) list.push(`Not understood: ${q.unread.join(", ")}`);
    const nodes = list.map(note);
    if (q.unread.length && q.text) nodes.push(button("fi-link go-more", globe.searchElse(q.text).say, () => globe.searchElse(q.text).go()));
    if (answer.advice) {
      const n = note("The United States advises its citizens not to travel here. "), a = el("a", "fi-link", "Advice");
      Object.assign(a, { href: ADVICE.source, target: "_blank", rel: "noopener" });
      n.append(a, `, checked ${daysInWords(dayIndex(ADVICE.checked), dayIndex(ADVICE.checked))}`);
      nodes.push(n);
    }
    return nodes;
  }

  let later = 0;
  function draw() {
    page = [...read(), ...notes(), slider(), results];
    globe.show(page);
    fill();
  }

  function slider() {
    const box = el("div", "go-balance"), input = Object.assign(el("input"), { type: "range", min: 10, max: 90, step: 5, value: Math.round(share * 100) }), ends = el("div", "nt-ends"), other = foodAndEvents(q) ? "Food places and events" : q.kinds.length && q.categories.length ? "Places and events" : q.kinds.length ? (q.kinds.length === 1 ? kindOf(q.kinds[0]).name : "Places") : q.categories.length || q.run || q.event ? "Events" : kinds.size > 1 && globe.me()?.interests?.length ? "Events and places" : "Events and sights";
    const say = () => input.setAttribute("aria-valuetext", `Weather ${100 - Number(input.value)}, ${other.toLowerCase()} ${input.value}`);
    input.setAttribute("aria-label", `What counts more, weather or ${other.toLowerCase()}`);
    let queued = 0;
    input.addEventListener("input", () => {
      share = usual = Number(input.value) / 100;
      say();
      try { localStorage.setItem(KEEP, JSON.stringify({ share })); } catch { /* lasts as long as the page */ }
      cancelAnimationFrame(queued);
      queued = requestAnimationFrame(() => { answer = think(); fill(); });
    });
    input.addEventListener("change", () => forecast());
    say();
    ends.append(el("span", "", "Weather"), el("span", "", other));
    box.append(input, ends);
    return box;
  }

  // ── The places ──

  const results = el("div");
  let shown = [];
  function fill() {
    const { picks, more, further, sun } = answer, list = [...picks, ...more], near = all ? list : list.slice(0, FIRST);
    shown = [...near, ...further, ...sun];
    results.replaceChildren(
      ...near.map((c) => row(c)),
      ...(list.length > near.length ? [button("fi-link go-more", `${list.length - near.length} more`, () => { all = true; fill(); forecast(); })] : []),
      ...(further.length ? [listHeader(near.length ? "Further away, but better" : "Further away"), ...further.map((c) => row(c))] : []),
      ...(sun.length ? [listHeader("For the weather"), ...sun.map((c) => row(c, "No major event listed"))] : []),
      ...(shown.length ? [] : [note(checkingPlaces ? "Looking for places…" : q.warm ? q.kinds.length ? "Nowhere warm with these. Try other days, or a wider area." : "Nowhere warm with something on. Try other days, or a wider area." : "Nothing found. Try other days, or a wider area.")]));
    globe.pins(shown.map((c) => c.event).filter(Boolean), shown.filter((c) => !c.event && c.places).map((c) => ({ ...c.where, name: c.where.city })));
  }

  // For the next days the forecast replaces what is usual, once it is here, and the order may change with it.
  async function forecast() {
    if (q.from - civilDay(new Date()) > 14) return;
    const mine = turn, want = [...new Set(shown.slice(0, 12).map((c) => c.where.i))].filter((i) => !forecasts.has(i));
    if (!want.length) return;
    for (const i of want) forecasts.set(i, null);
    await Promise.all(want.map((i) => loadForecastFor(city(i)).then((f) => forecasts.set(i, f), () => {})));
    if (mine !== turn) return;
    answer = think();
    fill();
  }

  return {
    // Looks up ahead what the first question needs, a little at a time.
    async warm(question) { await learnPlaces(question, globe.events(), breaths(4)); },
    async open(question) {
      const mine = ++turn;
      q = question;
      localKinds = null;
      checkingPlaces = Boolean(question.kinds.length && cityScope(question));
      all = false;
      share = shareOf(q, usual);
      await Promise.all([loadPersonalLookups(), learnPlaces(q, globe.events(), breaths(8))]);
      if (mine !== turn) return;
      answer = think();
      draw();
      globe.turnTo(answer.picks.length || q.region ? shown.slice(0, FIRST).map((c) => c.where) : shown.slice(0, 1).map((c) => c.where));
      forecast();
      rateCity(question, mine);
    },
    // Back from an event, a category was pressed, or Me changed.
    async again() {
      if (!q || !answer) return;
      const mine = turn, keepScroll = scroll;
      scroll = 0;
      await loadPersonalLookups();
      if (mine !== turn || !q) return;
      answer = think();
      draw();
      globe.scroll(keepScroll);
      rateCity(q, mine);
    },
    // The slider was moved: the same question for other days.
    days(from, to) {
      if (!q || (q.from === from && q.to === to)) return;
      q = { ...q, from, to, open: false, over: to < civilDay(new Date()) };
      turn++;
      scroll = 0;
      globe.write(inWords(q));
      clearTimeout(later);
      later = setTimeout(forecast, 400);
    },
  };
}
