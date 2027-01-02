import { isoDay } from "./calendar.js?v=2027.25";
import { cityField, NOT_PLACED, whichCity } from "./city-field.js?v=2028.59";
// The Nicetime mode: what is open, and what each press leads to.
// The globe itself comes in as `globe`, so this file never touches the camera or the scene.
import * as nicetime from "./nicetime.js?v=2028.59";
import { areaRow, charts, choices, niceRow, pageHead, prefsView, withHeart, yearBars, yearTable } from "./nicetime-view.js?v=2028.68";
import { anticipateMap, listHeader, monthName, note, openable, textRow } from "./panel.js?v=2028.68";
import { units } from "./units.js?v=2027.84";

const KEEP = "small-world.nicetime";
const FRESH = { said: false, prefs: { ...nicetime.STANDARD }, lines: true, fill: false, dots: true, solid: false, alone: false, every: false, saved: [], home: null, noHome: false };

// The former Nicetime saved names plus coordinates, not current row numbers.
// Resolve only corroborated matches. Never infer a home from "most recent".
export function legacyWeather(read) {
  const get = key => { try { return JSON.parse(read("sunseeker." + key + ".v1")) || {}; } catch { return {}; } };
  const hearts = get("hearts"), selection = get("city.selection");
  const list = value => Array.isArray(value) ? [...new Set(value.filter(x=>typeof x === "string"))] : [];
  const resolve = raw => {
    if (typeof raw !== "string") return null;
    const [city,country,,y,x] = raw.split("|"), lat=Number(y), lng=Number(x);
    if (!city || !country || !y || !x || !(Math.abs(lat)<=90 && Math.abs(lng)<=180)) return null;
    const p = nicetime.city(nicetime.cityFor({city,lat,lng}));
    if (nicetime.cityKey(p.city)!==nicetime.cityKey(city) || p.country.toLowerCase()!==country.toLowerCase() || nicetime.kmBetween(p,{lat,lng})>15) return null;
    return {kind:"city",name:p.city,country:p.country,state:p.state||undefined,lat:p.lat,lng:p.lng};
  };
  const home = resolve(selection.defaultHomeCityKey);
  const saved = list(hearts.cities).map(resolve).filter(Boolean);
  for (const r of list(hearts.regions)) {
    if (nicetime.findAreas(r).some(a=>a.name===r && a.level==="countries")) saved.push({kind:"region",name:r,region:r});
  }
  for (const key of list(hearts.countries)) {
    const [region,country]=key.split("|||");
    if (country && nicetime.findAreas(country).some(a=>a.country===country && a.region===region)) saved.push({kind:"country",name:country,country,region});
  }
  return {home,saved};
}

function recall(migrate = false) {
  try {
    const raw = localStorage.getItem(KEEP);
    const kept = raw == null && migrate ? legacyWeather(key=>localStorage.getItem(key)) : JSON.parse(raw) ?? {};
    if (raw == null && migrate && (kept.home || kept.saved.length)) {
      try { localStorage.setItem(KEEP,JSON.stringify(kept)); } catch { /* read-only is fine */ }
    }
    if (kept.home) kept.home.name ||= kept.home.city;
    return { ...FRESH, ...kept, prefs: { ...FRESH.prefs, ...kept.prefs } };
  } catch { return structuredClone(FRESH); }
}

export const homeCity = () => recall().home?.name ?? null;

export function createNicetimeMode(globe) {
  const state = recall(true);
  nicetime.showEvery(state.every);
  const years = new Map();                 // city → its year, once fetched
  const ahead = new Map();                 // city → its forecast, once fetched
  let list = null;                         // what is ranked: { level, region, country, state, all }, level null for nothing
  let view = null;                         // "list" | "city" | "around" | "saved" | "prefs"
  let open = null;                         // the open city
  let under = null;                        // the view the preferences were opened from
  let sort = "nice";
  let choosing = false;                    // the next city picked is where "near me" is
  let ahead15 = false;                     // the charts show the forecast instead of the year
  let asked = 0;

  const keep = () => { try { localStorage.setItem(KEEP, JSON.stringify(state)); } catch { /* private browsing */ } };
  const month = () => globe.month();
  const from = () => state.home ?? globe.place();

  // ── Saved places ──

  const same = (a, b) => a.kind === b.kind && a.name === b.name && a.country === b.country && a.state === b.state;
  const isSaved = (x) => state.saved.some((s) => same(s, x));
  function toggle(x) {
    state.saved = isSaved(x) ? state.saved.filter((s) => !same(s, x)) : [...state.saved, x];
    keep();
    return isSaved(x);
  }
  const cityKey = (p) => ({ kind: "city", name: p.city, country: p.country, state: p.state || undefined, lat: p.lat, lng: p.lng });
  const areaKey = (w) => ({ kind: w.state ? "state" : w.country ? "country" : "region", name: w.state || w.country || w.region, region: w.region, country: w.country || undefined, state: w.state || undefined });
  const whereOf = (s) => (s.kind === "region" ? { level: "countries", region: s.name } : { level: "cities", region: s.region, country: s.country, state: s.state });

  // ── Rows ──

  // Resting the mouse on a row shows its place on the globe. A row that merely appears under a still mouse does nothing.
  let resting = 0, shownRow = null;
  function peek(row, show) {
    row.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || (!e.movementX && !e.movementY) || shownRow === row) return;
      shownRow = row;
      clearTimeout(resting);
      resting = setTimeout(() => { if (row.isConnected) show(); }, 280);
    });
    row.addEventListener("pointerleave", () => { clearTimeout(resting); if (shownRow === row) shownRow = null; nicetime.mark(globe.place()); });
    row.addEventListener("click", () => clearTimeout(resting), { capture: true });
    return row;
  }

  function cityRow(c, { where } = {}) {
    const p = { ...nicetime.cityMonth(c.i, month()), km: c.km };
    const key = cityKey(p);
    return anticipateMap(peek(niceRow(p, {
      name: p.city, where: where ?? [p.state, p.country].filter(Boolean).join(", "),
      saved: isSaved(key), onSave: () => toggle(key), onOpen: () => showCity(c.i),
    }), () => { nicetime.mark(p); globe.zoomTo(p); }), () => ({...p, coordPrecision: "city"}));
  }
  function areaRowOf(g, where, { sub = "" } = {}) {
    const key = areaKey(where);
    return peek(niceRow(g, { name: g.name, where: sub, saved: isSaved(key), onSave: () => toggle(key), onOpen: () => showList(where, { fly: true }) }),
      () => { const a = nicetime.area(where); if (a) globe.flyTo(a); });
  }

  const SORTS = [["nice", "Nicest"], ["near", "Nearest"], ["name", "A–Z"]];
  const mine = () => choices("Mine", [["saved", "Saved"], ["prefs", "Preferences"]], () => false, (k) => (k === "saved" ? showSaved() : showPrefs()));
  function tools() {
    const row = choices("Order", SORTS, (k) => k === sort, (k) => {
      sort = k;
      if (k === "near" && !from()) locate(() => showList(list), () => { sort = "nice"; showList(list); globe.say(NOT_PLACED); });
      else showList(list);
    });
    row.append(...mine().children);
    return row;
  }

  // ── What is drawn on the globe ──

  let painted = [];
  function paint(ringed = []) {
    painted = ringed;
    const country = list?.country ?? (view === "city" ? nicetime.city(open).country : null);
    nicetime.showOnly(state.alone ? country : null);
    nicetime.showEvery(state.every, view === "list" && list.all ? list.country : null);
    nicetime.showCities(state.dots);
    if (state.dots) nicetime.ring(ringed);
    const colors = state.lines || state.fill ? nicetime.countryColors() : null;
    globe.paint({ borders: state.lines ? colors : new Map(), fill: state.fill ? colors : null, wire: !state.solid });
  }

  // ── Views ──

  function press() {
    globe.pressLevel(view === "around" ? "around" : view === "list" && !list.region ? list.level : null);
  }

  function showList(next, { fly = false } = {}) {
    list = { region: null, country: null, state: null, all: false, ...next };
    choosing = false;
    view = "list";
    open = null;
    asked++;
    globe.setPlace(null);
    press();
    if (!list.level) { globe.clear(); paint(nicetime.nicest()); globe.tintMonths(null); return; }

    const inside = list.region || list.country;
    const here = inside ? nicetime.area(list) : null;
    const rows = nicetime.rank(list.level, list, { sort, from: from() });
    const head = [];
    if (inside) {
      const name = list.state || list.country || list.region, key = areaKey(list);
      const up = list.state ? { name: list.country, go: () => showList({ level: "cities", region: list.region, country: list.country }, { fly: true }) }
        : list.country ? { name: here.region, go: () => showList({ level: "countries", region: here.region }, { fly: true }) }
        : { name: "World", go: () => { showList({ level: "regions" }); globe.zoomOut(); } };
      head.push(pageHead(here, { name, up, month: month(), saved: isSaved(key), onSave: () => toggle(key), onClose: up.go }),
        yearBars(here.year, month(), globe.goToMonth), yearTable(here.year, month(), globe.goToMonth));
      if (!list.country) head.push(choices("Show", [["countries", "Countries"], ["cities", "Cities"]], (l) => l === list.level, (level) => showList({ ...list, level })));
    }
    head.push(tools());
    const what = { nice: `Nicest in ${monthName(month())}`, near: `Nearest to ${from()?.name || from()?.city || "you"}`, name: "A–Z" }[sort];
    globe.showRows(what, rows, list.level === "cities" ? (c) => cityRow(c, list.state ? { where: "" } : list.country ? { where: nicetime.city(c.i).state } : {}) : (g) => areaRowOf(g,
      list.level === "regions" ? { level: "countries", region: g.name } : { level: "cities", region: g.region, country: g.name },
      { sub: list.level === "countries" && !list.region ? g.region : "" }), head,
    list.country ? allCities() : null);
    paint(nicetime.nicest(list));
    globe.tintMonths((here ?? nicetime.area({})).year);
    if (fly && here) globe.flyTo(here);
  }

  // Rankings keep to large cities, as Nicetime does. A country can show the rest too.
  function allCities() {
    const row = textRow(list.all ? "Only the largest cities" : "Every city here, small ones too", "", () => showList({ ...list, all: !list.all }));
    row.classList.add("nt-all");
    return row;
  }

  function showCity(i, { zoom = true } = {}) {
    if (choosing) { setHome(i); globe.leaveSearch(); showAround(); globe.zoomTo(state.home); return; }
    if (view !== "prefs" && view !== "city") under = view;
    view = "city";
    open = i;
    const mine = ++asked;
    const p = nicetime.cityMonth(i, month()), key = cityKey(p), year = nicetime.cityYear(i);
    globe.setPlace({ city: p.city, country: p.country, lat: p.lat, lng: p.lng });
    press();
    const parent = p.state ? { name: `${p.state}, ${p.country}`, go: () => showList({ level: "cities", region: p.region, country: p.country, state: p.state }, { fly: true }) }
      : { name: p.country, go: () => showList({ level: "cities", region: p.region, country: p.country }, { fly: true }) };
    const box = document.createElement("div"), brief = document.createElement("div");
    brief.hidden = true;
    const near = nicetime.niceAround(p, 5).cities;
    globe.showPage(
      pageHead(p, { name: p.city, up: parent, month: month(), saved: isSaved(key), onSave: () => toggle(key), onClose: back, plan: globe.planLink?.({ name: p.city, country: p.country, lat: p.lat, lng: p.lng }), onStreet: (host, full) => globe.openStreets({ ...globe.place(), coordPrecision: "city" }, host, full) }),
      yearBars(year, month(), globe.goToMonth), yearTable(year, month(), globe.goToMonth), box, brief,
      listHeader(near.length ? `Really nice in ${monthName(month())}, nearest first` : `No really nice city in ${monthName(month())}`), ...near.map((c) => cityRow(c)));
    import("./city-briefs.js?v=2028.68").then((m) => m.fillCityBrief(brief, { cityIndex: i, country: p.country }, () => mine === asked, { line: true })).catch((error) => console.warn("No facts about this city", error));
    drawCharts(i, box, year, mine);
    paint(near.map((c) => c.i));
    globe.tintMonths(year);
    if (zoom) globe.zoomTo(p);
  }

  // The globe grid holds a daily mean. Compare with the historical
  // midpoint, never with a high, and only inside the SEAS5 interval.
  async function outlook(i, normal, day) {
    const [layer,weather]=await Promise.all([import("./thermal-layer.js?v=2027.93"),import("./weather.js?v=2027.84")]);
    const meta=await layer.loadWeatherManifest(), iso=isoDay(day);
    const {seas5Start,seas5End}=meta?.horizons??{};
    if (!seas5Start || !seas5End || iso<seas5Start || iso>seas5End) return "";
    const dates=await layer.loadSeasonalDates(), index=dates.findIndex(d=>d.slice(0,10)===iso);
    if (index<0) return "";
    const {lat,lng}=nicetime.city(i), t=weather.tempAt(await layer.loadSeasonalTemps(index),lat,lng);
    const k=Math.floor(day/5), mid=(normal.max[k]+normal.min[k])/2;
    if (![t,mid].every(Number.isFinite)) return "";
    const f=units()==="standard", format=c=>Math.round(f ? c*1.8+32 : c)+" °"+(f?"F":"C");
    const date = new Date(iso+"T12:00Z").toLocaleDateString("en",{month:"short",day:"numeric",timeZone:"UTC"});
    return date+" · Seasonal outlook around "+format(t)+" for the region. The usual five-day midpoint here is "+format(mid)+".";
  }

  async function drawCharts(i, box, year, mine) {
    const pick = choices("Charts", [[false, "Usual year"], [true, "Next 15 days"]], (v) => v === ahead15, (v) => { ahead15 = v; drawCharts(i, box, year, mine); });
    pick.classList.add("nt-which");
    const cache = ahead15 ? ahead : years, wantAhead = ahead15;
    if (!cache.has(i)) {
      box.replaceChildren(pick, note("Loading…"));
      try {
        cache.set(i, await (wantAhead ? nicetime.loadForecastFor(nicetime.city(i)) : nicetime.loadYear(i)));
      } catch (error) {
        console.warn("Charts unavailable:", error.message);
        if (mine === asked && wantAhead === ahead15) box.replaceChildren(pick, note(wantAhead ? "The forecast isn't available right now." : "The year couldn't be loaded."), textRow("Try again", "", () => drawCharts(i, box, year, mine)));
        return;
      }
      if (mine !== asked || wantAhead !== ahead15) return;
    }
    const d = cache.get(i);
    if (wantAhead) {
      const scored = d.dates.map((_, k) => nicetime.dayScore({ max: d.max[k], min: d.min[k], rain: d.rain[k], wind: d.wind[k], cloud: d.cloud[k], humidity: d.humidity[k], sun: d.model[k] }));
      const comparison = note("");
      const explain = normal => {
        const {perfect,nice,days,delta,compared} = nicetime.forecastComparison(d,scored,normal);
        const standard = units() === "standard", change = Math.round(Math.abs(delta) * (standard ? 1.8 : 1));
        const message = days ? [`${perfect} perfect and ${nice} really nice out of ${days} rated days.`] : [];
        if (compared && compared >= Math.ceil(d.dates.length / 2)) message.push(change
          ? `Highs average ${change} °${standard ? "F" : "C"} ${delta > 0 ? "above" : "below"} the 20-year average for these dates.`
          : "Highs are close to the 20-year average for these dates.");
        comparison.textContent = message.join(" ");
        comparison.hidden = !message.length;
      };
      explain(years.get(i));
      box.replaceChildren(pick, comparison, charts(d, { scored }), note("ECMWF forecast from Open-Meteo. Usual highs from ERA5. Hours of sun matched to weather stations."));
      if (!years.has(i)) nicetime.loadYear(i).then(normal => {
        years.set(i,normal);
        if (mine === asked && ahead15 && comparison.isConnected) explain(normal);
      }).catch(() => {});
    } else {
      const context=note("");
      context.hidden=true;
      const day=globe.day();
      outlook(i,d,day).then(text=>{
        if (!text || mine!==asked || ahead15 || !context.isConnected || day!==globe.day()) return;
        context.textContent=text;
        context.hidden=false;
      }).catch(()=>{});
      box.replaceChildren(pick, context, charts(d, { year, today: Math.min(72, Math.floor(globe.day() / 5)) }), note("Average of twenty years, from ERA5. Hours of sun matched to weather stations."));
    }
  }

  // ── Near you ──

  function showAround() {
    view = "around";
    open = null;
    asked++;
    globe.setPlace(null);
    press();
    const home = state.home;
    choosing = !home;
    if (!home) {
      const message = note("");
      message.setAttribute("role", "status");
      globe.showPage(listHeader("Near where?"), cityField(showCity, () => {
        message.textContent = "Finding your location…";
        locate(showAround, () => { message.textContent = NOT_PLACED; });
      }), message);
      paint(nicetime.nicest());
      return;
    }
    const a = nicetime.niceAround(home), m = monthName(month());
    globe.setPlace({ city: home.name, country: home.country, lat: home.lat, lng: home.lng });
    const group = (title, rows, none) => [listHeader(title), ...(rows.length ? rows : [note(none)])];
    const change = openable(document.createElement("div"), () => { state.home = null; keep(); showAround(); });
    change.className = "fi-link nt-up";
    change.textContent = "Somewhere else";
    globe.showPage(
      textRow(`Near ${home.name}`, home.country, () => showCity(nicetime.cityFor({ ...home, city: home.name }))), change, mine(),
      ...group(`Perfect in ${m}, ${a.home}`, a.perfect.near.map((c) => cityRow(c)), "No city here is perfect this month."),
      ...group(`Perfect in ${m}, abroad`, a.perfect.abroad.map((c) => cityRow(c)), "No city abroad is perfect this month."),
      ...group(`Really nice, ${a.home}`, a.nice.near.map((c) => cityRow(c)), "No city here is really nice this month."),
      ...group("Really nice, abroad", a.nice.abroad.map((c) => cityRow(c)), "No city abroad is really nice this month."),
      ...group("Really nice countries, nearest first", a.countries.map((g) => areaRowOf(g, { level: "cities", region: g.region, country: g.name })), "No country is really nice this month."));
    paint([...a.perfect.near, ...a.perfect.abroad, ...a.nice.near, ...a.nice.abroad].map((c) => c.i));
    globe.tintMonths(nicetime.cityYear(nicetime.cityFor({ ...home, city: home.name })));
  }

  function setHome(i, guess) {
    const p = nicetime.city(i);
    state.home = { name: p.city, country: p.country, lat: p.lat, lng: p.lng, ...(guess && { guess: true }) };
    state.noHome = false;
    choosing = false;
    keep();
  }

  // Only when asked, and kept in this browser alone.
  function locate(then, failed) {
    const mine = ++asked;
    let done = false; // the first answer is good enough for a city
    whichCity((spot) => {
      if (mine !== asked || done) return;
      done = true;
      setHome(nicetime.cityFor(spot), spot.guess);
      then();
    }, () => { if (mine === asked) failed(); });
  }

  // ── Saved, and preferences ──

  function showSaved() {
    view = "saved";
    open = null;
    asked++;
    press();
    const group = (title, kinds, toRow) => {
      const rows = state.saved.filter((s) => kinds.includes(s.kind)).map(toRow).filter(Boolean);
      return rows.length ? [listHeader(title), ...rows] : [];
    };
    const area = (s) => { const w = whereOf(s), g = nicetime.area(w); return g && areaRowOf({ ...g, name: s.name }, w); };
    const cities = state.saved.filter((s) => s.kind === "city").map((s) => nicetime.cityFor({ ...s, city: s.name }));
    globe.showPage(textRow("Saved", state.saved.length ? "Kept in this browser" : "", () => showList(list?.level ? list : { level: "regions" })),
      ...(state.saved.length ? [] : [withHeart(note("Press ♡ beside a region, country or city to keep it here."))]),
      ...group("Regions", ["region"], area), ...group("Countries", ["country", "state"], area),
      ...(cities.length ? [listHeader("Cities"), ...cities.map((i) => cityRow({ i }))] : []));
    paint(cities);
  }

  function showPrefs() {
    under = view;
    view = "prefs";
    press();
    const preview = document.createElement("div");
    const refresh = () => preview.replaceChildren(listHeader(`Nicest in ${monthName(month())}`), ...nicetime.rank("cities").slice(0, 5).map((c) => cityRow(c)));
    let queued = 0;
    const apply = (what) => {
      keep();
      if (what === "prefs") nicetime.setPrefs({ ...state.prefs });
      cancelAnimationFrame(queued);
      queued = requestAnimationFrame(() => { refresh(); paint(nicetime.nicest()); });
    };
    globe.showPage(prefsView(state, {
      onChange: apply, onClose: back,
      onReset: () => { delete state.prefs.factors; Object.assign(state.prefs, nicetime.STANDARD); state.said = false; apply("prefs"); },
    }), preview);
    refresh();
  }

  function back() {
    const to = view === "prefs" || view === "city" ? under : "list";
    if (view === "city" && globe.searching()) { globe.searchAgain(); return; }
    if (view === "prefs" && to === "city" && open != null) { under = "list"; showCity(open, { zoom: false }); return; }
    if (to === "around") { showAround(); globe.zoomOut(); }
    else if (to === "saved") { showSaved(); globe.zoomOut(); }
    else { const inside = list?.country || list?.region; showList(list ?? { level: globe.onPhone() ? null : "regions" }, { fly: inside }); if (!inside) globe.zoomOut(); }
  }

  // The Me page reads and changes what is kept here. `usual` is what counts for someone who never said.
  const STEPS = ["cold", "night", "day", "hot"];
  const about = {
    home: () => state.home && { ...state.home },
    setHome(i) { if (i == null) { state.home = null; state.noHome = true; asked++; keep(); } else setHome(i); },
    homeRemoved: () => Boolean(state.noHome), // then no other city is filled in by itself
    locate,
    usual: () => ({ low: nicetime.STANDARD.night, high: nicetime.STANDARD.day }),
    // Someone who looked at the usual temperatures and left them has answered too: `said`.
    temperature: () => (!state.said && STEPS.every((k) => state.prefs[k] === nicetime.STANDARD[k]) ? null : { low: state.prefs.night, high: state.prefs.day }),
    // Too cold and too hot move along, as far away as they were.
    setTemperature({ low, high }) {
      state.said = true;
      const { cold, night, day, hot } = state.prefs;
      Object.assign(state.prefs, { cold: Math.max(30, Math.min(low - 1, low - (night - cold))), night: low, day: high, hot: Math.min(110, Math.max(high + 1, high + (hot - day))) });
      nicetime.setPrefs({ ...state.prefs });
      keep();
    },
    clear() { state.home = null; state.noHome = false; state.said = false; for (const k of STEPS) state.prefs[k] = nicetime.STANDARD[k]; nicetime.setPrefs({ ...state.prefs }); keep(); },
    saved: () => state.saved,
    toggle,
  };
  function redraw() {
    const scroll = globe.scroll();
    if (view === "city") showCity(open, { zoom: false });
    else if (view === "around") showAround();
    else if (view === "saved") showSaved();
    else if (view === "prefs") { const u = under; showPrefs(); under = u; }
    else if (globe.searching()) globe.searchAgain();
    else { showList(list); return; }
    globe.scroll(scroll);
  }

  nicetime.setPrefs({ ...state.prefs });
  return {
    about, redraw,
    openSaved(s) { if (s.kind === "city") showCity(nicetime.cityFor({ ...s, city: s.name })); else showList(whereOf(s), { fly: true }); },
    start() {
      nicetime.setPrefs({ ...state.prefs });
      nicetime.setMonth(month());
      // A phone has no room beside the globe, so there the globe comes first and the list on request.
      list ??= { level: globe.onPhone() ? null : "regions" };
      const place = globe.place();
      if (place) showCity(nicetime.cityFor(place));
      else showList(list);
    },
    // The day moved: only a new month changes anything here.
    turn() {
      if (nicetime.setMonth(month())) redraw();
    },
    pressed(level) {
      if (level === "around") { if (view === "around") { showList({ level: null }); globe.zoomOut(); } else showAround(); return; }
      // Pressing the lit one again closes the list, like the event kinds do.
      const lit = view === "list" && list.level === level && !list.region && !list.country;
      showList({ level: lit ? null : level });
      globe.zoomOut();
    },
    // A press on the globe: a city, else the country under it, else the sea.
    picked(i, code) {
      if (i != null) { showCity(i, { zoom: false }); return; }
      const c = code && nicetime.countryByCode(code);
      if (c && !(view === "list" && list.country === c.country)) showList({ level: "cities", ...c }, { fly: true });
      else if (!c && view === "city") back();
    },
    hint(i, code) {
      if (i != null) { const p = nicetime.cityMonth(i, month()); return { name: p.city, p }; }
      const c = code && nicetime.countryByCode(code);
      return c ? { name: c.country } : null;
    },
    find(text) {
      view = "list";
      open = null;
      asked++;
      const areas = nicetime.findAreas(text), cities = nicetime.findCities(text);
      const heading = cities.length ? `${cities.length.toLocaleString("en-US")} ${cities.length === 1 ? "city" : "cities"}` : areas.length ? "" : "No place by that name";
      globe.showRows(heading, cities, (c) => cityRow(c), areas.map((a) => areaRow(a.name, a.state ? "United States" : a.country ? a.region : "Region", () => { globe.leaveSearch(); showList({ level: a.level, region: a.region, country: a.country, state: a.state }, { fly: true }); })));
      paint(cities.slice(0, 20).map((c) => c.i));
      globe.tintMonths(null);
    },
    back,
    // Leaving the mode puts the globe's own colours back.
    toggleWire() {
      state.solid = !state.solid;
      keep();
      if (view !== "prefs") { paint(painted); return; }
      const from = under;
      showPrefs();
      under = from;
    },
    stop() { asked++; globe.paint({ borders: null, fill: null }); globe.tintMonths(null); nicetime.showOnly(null); nicetime.showEvery(state.every); },
  };
}
