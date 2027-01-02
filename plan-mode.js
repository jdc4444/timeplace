import { t as tr } from "./app-language.js?v=2028.25";
// Plan: a trip of several stops, with the days in each, the weather and events of those days and the way between.
// The travel times are in plan.js, what is kept is in trips.js, and the globe comes in as `globe`.
import { buildPlan, estimateTravel, formatDuration, checkTrip, respectsDates, connectionWarnings } from "./plan.js?v=2028.31";
import { daysInWords, readQuestion, readWish, stays } from "./go.js?v=2028.40";
import * as kept from "./trips.js?v=2027.84";
import { kindOf } from "./place-kinds.js?v=2028.36";
import { createGo, inWords } from "./go-view.js?v=2028.40";
import { cityField } from "./city-field.js?v=2028.04";
import { choices, scoreBar } from "./nicetime-view.js?v=2028.39";
import { degrees, distance, units } from "./units.js?v=2027.84";
import { el, listHeader, note, openable } from "./panel.js?v=2028.39";
import { civilDay, dayIndex, isoDay, LAST } from "./calendar.js?v=2027.25";
import { inferAccess } from "./events.js?v=2027.84";
import * as nicetime from "./nicetime.js?v=2027.93";
import { bestVisaFor, formatVisaSummary, loadAdvisories, loadPassports, maxStayDays } from "./visas.js?v=2027.55";

const looks = Object.assign(document.createElement("link"), { rel: "stylesheet", href: new URL("./plan.css?v=2027.60", import.meta.url).href });
const ready = new Promise((ok) => { looks.onload = looks.onerror = ok; });
document.head.append(looks);

const press = (className, text, onPress, label) => { const b = el("button", className, text); b.type = "button"; if (label) b.setAttribute("aria-label", label); b.addEventListener("click", onPress); return b; };
const WAY = { train: "Train", ferry: "Ferry", overland: "By road or rail", flight: "Flight", "flight-1stop": "Flight with one stop" };
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export async function createPlanMode(globe) {
  await ready;
  const forecasts = new Map(), opened = new Set(); // city → its fifteen days; stops whose events are all shown
  let dates = null, finding = false, turn = 0, visaDocs = [], advisories = null, visaKey = "";
  function syncEntryData() {
    const want = (globe.forGo?.me?.()?.passports ?? []).join(",");
    if (want === visaKey && advisories !== null) return;
    visaKey = want;
    const codes = want ? want.split(",") : [];
    Promise.all([
      codes.length ? loadPassports(codes).catch(() => []) : Promise.resolve([]),
      advisories ? Promise.resolve({ items: advisories }) : loadAdvisories().catch(() => ({ items: {} })),
    ]).then(([docs, adv]) => {
      const changed = docs.length !== visaDocs.length || docs.some((d, k) => d.passport !== visaDocs[k]?.passport) || !advisories;
      visaDocs = docs;
      advisories = adv?.items ?? {};
      if (changed && kept.trip().stops.length && globe.isOpen()) draw();
    });
  }
  const today = () => Math.max(0, Math.min(LAST, civilDay(new Date())));
  const placeName = (i) => { const c = nicetime.city(i); return { name: c.city, country: c.country, lat: c.lat, lng: c.lng }; };
  const cities = new Map(), cityOf = (s) => { const key = `${s.name}|${s.lat}|${s.lng}`; if (!cities.has(key)) cities.set(key, nicetime.cityFor({ ...s, city: s.name })); return cities.get(key); };
  const change = (fn) => { const t = kept.trip(), was = t.start; fn(t); kept.keep(); dates = null; draw(); if (t.start && t.start !== was) globe.day(dayIndex(t.start)); };

  const events = () => globe.events().filter((e) => !["accreditation", "permit"].includes(inferAccess(e)));
  const nights = (t) => t.stops.reduce((n, s) => n + s.nights, 0);

  // The whole trip worked out: each stop with its days, weather and events, and each leg of the way.
  function work(t) {
    let day = t.start ? dayIndex(t.start) : null;
    const stops = t.stops.map((s) => { const from = day, to = day == null ? null : day + s.nights; day = to; return { ...s, i: cityOf(s), a: from, b: to, from: from != null && from <= LAST ? isoDay(from) : undefined, to: to != null && from <= LAST ? isoDay(Math.min(LAST, to)) : undefined }; });
    const plan = buildPlan(stops, { events: t.start ? events() : [], prefs: nicetime.prefsNow(), usualFor: (s, m) => nicetime.usual(s.i, m),
      forecastFor: (s) => { const f = forecasts.get(s.i); return f ? { ...f, dates: f.dates.map((d) => isoDay(civilDay(d))) } : null; } });
    const way = [t.origin, ...t.stops, t.back && t.stops.length ? t.origin : null].filter(Boolean);
    const legs = way.slice(1).map((to, k) => ({ from: way[k], to, ...estimateTravel(way[k], to) }));
    return { stops: plan.stops, legs, end: day, km: legs.reduce((n, l) => n + l.km, 0) };
  }

  // ── A shorter way round, and better days ──

  const length = (t, order) => { const way = [t.origin, ...order, t.back ? t.origin : null].filter(Boolean); return way.slice(1).reduce((n, p, k) => n + time(way[k], p), 0); };
  const time = (a, b) => { const leg = estimateTravel(a, b); return leg.minutes + leg.km / 1e4; }; // the distance only decides between equals
  // Without a place to leave from, the first stop stays first. Every order is tried up to eight stops, and beyond that turning parts round.
  function shorter(t) {
    if (t.stops.length < 3) return null;
    const held = t.start && t.stops.some(s=>s.event) ? new Map(globe.events().map(e=>[e.id,{start:dayIndex(e.start),end:dayIndex(e.end || e.start)}])) : null;
    const start = t.start && dayIndex(t.start);
    const fits = order => {
      if (!held) return true;
      if (!respectsDates(order,start,held)) return false;
      const way=[t.origin,...order].filter(Boolean);
      const legs=way.slice(1).map((to,k)=>estimateTravel(way[k],to));
      return !connectionWarnings({...t,stops:order},legs,globe.events()).length;
    };
    const first = t.origin ? [] : [t.stops[0]], rest = t.origin ? t.stops : t.stops.slice(1);
    let best = t.stops, least = length(t, t.stops);
    if (rest.length <= 8) {
      const gap = new Map(), key = (a, b) => t.stops.indexOf(a) * 100 + t.stops.indexOf(b), km = (a, b) => { const k = key(a, b); if (!gap.has(k)) gap.set(k, time(a ?? t.origin, b ?? t.origin)); return gap.get(k); };
      const go = (order, left, sum) => {
        if (sum >= least) return;
        if (!left.length) { const all = sum + (t.back && t.origin ? km(order.at(-1), t.origin) : 0); if (all < least - 10 && fits([...first,...order])) { least = all; best = [...first, ...order]; } return; }
        for (const s of left) { const prev = order.at(-1) ?? first[0] ?? t.origin; go([...order, s], left.filter((x) => x !== s), sum + km(prev, s)); }
      };
      go([], rest, 0);
    } else for (let better = true; better;) {
      better = false;
      for (let a = first.length; a < best.length - 1; a++) for (let b = a + 1; b < best.length; b++) {
        const other = [...best.slice(0, a), ...best.slice(a, b + 1).reverse(), ...best.slice(b + 1)], km = length(t, other);
        if (km < least - 10 && fits(other)) { best = other; least = km; better = true; }
      }
    }
    const saves = length(t, t.stops) - least;
    return saves >= 30 ? { order: best, saves: Math.round(saves / 15) * 15 } : null;
  }

  // Every day the trip could start, each stop judged as "Where should I go" does. Three that are at least two weeks apart.
  function bestDates(t) {
    const all = events(), good = t.stops.map((s) => stays(s, all)), held = t.stops.map((s) => s.event && all.find((e) => e.id === s.event));
    const scored = [];
    for (let start = today(); start + nights(t) <= LAST; start++) {
      let day = start, sum = 0, fits = true;
      t.stops.forEach((s, k) => {
        const to = day + s.nights, e = held[k];
        if (e && (dayIndex(e.end || e.start) < day || dayIndex(e.start) > to)) fits = false;
        sum += good[k](day, to);
        day = to;
      });
      scored.push({ start, fits, score: sum / t.stops.length });
    }
    const able = scored.filter((x) => x.fits), three = [];
    for (const x of able.sort((a, b) => b.score - a.score || a.start - b.start)) { if (three.length === 3) break; if (three.every((y) => Math.abs(x.start - y.start) >= 14)) three.push(x); }
    return three;
  }

  // ── The page ──

  function legLine(leg) {
    const line = el("div", "plan-leg", `${WAY[leg.mode]}, about ${formatDuration(leg.minutes).replace("~", "")} · ${distance(leg.km)}`);
    return line;
  }

  function stopView(s, k, t) {
    const box = el("section", "plan-stop"), top = el("div", "nt-top"), name = openable(el("div", "fi-name", s.name), () => globe.openCity(s));
    name.setAttribute("aria-label", `${s.name}. Open its weather`);
    top.append(name);
    if (s.weather) top.append(scoreBar({ score: s.weather.score, color: s.weather.color }));
    box.append(top);
    const stay = el("div", "plan-stay"), nightsNow = el("span", "", count(s.nights, "night", "nights"));
    const more = (n) => () => change((trip) => { trip.stops[k].nights = Math.max(0, Math.min(90, trip.stops[k].nights + n)); });
    stay.append(press("plan-step", "−", more(-1), `One night less in ${s.name}`), nightsNow, press("plan-step", "+", more(1), `One night more in ${s.name}`));
    const when = [s.a != null && s.a <= LAST && daysInWords(s.a, Math.min(LAST, s.b)), s.weather && `${s.weather.source === "forecast" ? "Forecast" : "Usually"} ${degrees(s.weather.day)}`].filter(Boolean).join(" · ");
    box.append(el("div", "fi-location", when || s.country), stay);
    const stopCc = Number.isInteger(s.i) ? nicetime.codeOf(s.i) : "";
    if (stopCc && visaDocs.length) {
      const rule = bestVisaFor(stopCc, visaDocs);
      if (rule) {
        const vLine = el("div", "fi-date", formatVisaSummary(rule, { multiplePassports: visaDocs.length > 1 }));
        if (rule.p && rule.s !== "home" && rule.s !== "free_movement" && rule.s !== "visa_free") {
          vLine.append(" · ", Object.assign(el("a", "fi-link", "Official site"), { href: rule.p, target: "_blank", rel: "noopener noreferrer" }));
        }
        box.append(vLine);
        const capDays = maxStayDays(rule.d);
        if (capDays && s.nights > capDays) {
          box.append(el("div", "fi-status", `${s.nights} nights planned — allowed stay is up to ${rule.d}`));
        }
      }
    }
    const adv = stopCc && advisories?.[stopCc];
    if (adv && (adv.l >= 3 || (adv.l === 2 && /do not travel to/i.test(adv.n || "")))) {
      const aLine = el("div", "fi-status", `U.S. State Dept · Level ${adv.l}: ${adv.t}${adv.n ? ` — ${adv.n}` : ""} `);
      if (adv.u) aLine.append(Object.assign(el("a", "fi-link", "Advisory"), { href: adv.u, target: "_blank", rel: "noopener noreferrer" }));
      box.append(aLine);
    }
    if (s.a != null && s.b > LAST) box.append(el("div", "fi-status", "Partly after 2027, where the calendar ends"));

    const held = s.event && globe.events().find((e) => e.id === s.event);
    if (held && s.a != null && (dayIndex(held.end || held.start) < s.a || dayIndex(held.start) > s.b)) {
      const line = el("div", "fi-status", `${held.name} is ${daysInWords(Math.max(0, dayIndex(held.start)), Math.min(LAST, dayIndex(held.end || held.start)))}. `);
      const start = dayIndex(held.start) - t.stops.slice(0, k).reduce((n, x) => n + x.nights, 0);
      if (start >= today()) line.append(press("fi-link plan-press", "Move the trip", () => change((trip) => { trip.start = isoDay(start); })));
      box.append(line);
    }
    const list = held ? [...s.events.filter((x) => x.event === held), ...s.events.filter((x) => x.event !== held)] : s.events, key = `${s.name}${s.lat}`, all = opened.has(key);
    for (const { event, bestDay } of list.slice(0, all ? undefined : 3)) {
      const row = openable(el("div", "plan-event"), () => globe.openEvent(event, dayIndex(bestDay)));
      const a = Math.max(s.a, dayIndex(event.start)), b = Math.min(s.b, dayIndex(event.end || event.start));
      const when = a <= s.a && b >= s.b ? "All those days" : daysInWords(a, b);
      const kind = inferAccess(event);
      const fee = event.price || (kind === "public" ? "Free" : kind === "mixed" ? "Free & ticketed" : "");
      row.append(el("span", "plan-event-name", event.name), el("span", "fi-date", [when, fee].filter(Boolean).join(" · ")));
      box.append(row);
    }
    if (!all && list.length > 3) box.append(press("fi-link plan-press", `${list.length - 3} more`, () => { opened.add(key); draw(); }));

    const tools = el("div", "plan-tools");
    const swap = (to) => () => change((trip) => { const [x] = trip.stops.splice(k, 1); trip.stops.splice(to, 0, x); });
    if (k) tools.append(press("plan-tool", "Earlier", swap(k - 1), `${s.name} earlier in the trip`));
    if (k < t.stops.length - 1) tools.append(press("plan-tool", "Later", swap(k + 1), `${s.name} later in the trip`));
    tools.append(press("plan-tool", "Remove", () => change((trip) => trip.stops.splice(k, 1)), `Remove ${s.name}`));
    box.append(tools);
    return box;
  }

  function startView(t) {
    const box = el("div", "plan-start"), label = el("label", "", "Starts "), input = Object.assign(el("input"), { type: "date", min: isoDay(today()), max: isoDay(LAST), value: t.start ?? "" });
    input.addEventListener("change", () => change((trip) => { trip.start = input.value >= input.min && input.value <= input.max ? input.value : null; }));
    label.append(input);
    box.append(label, press("fi-link plan-press", finding ? "Looking…" : "Find the best dates", () => {
      if (finding) return;
      finding = true;
      draw();
      setTimeout(() => { finding = false; dates = bestDates(kept.trip()); draw(); }, 30); // "Looking…" shows first
    }));
    return box;
  }

  function limitsView(t, legs) {
    const box = el("details","plan-limits"), output = el("div","plan-hint");
    box.append(el("summary","plan-press","Budget, stays and connections"),note("Enter your own estimates in one currency. Daily spending includes the last day."));
    const update = () => {
      const {days,cost,allowance,remaining,warnings} = checkTrip(t,legs,globe.events());
      const money = n => Math.abs(n).toLocaleString("en-US",{maximumFractionDigits:2});
      const lines = [];
      if (cost != null) lines.push(`Estimated total for ${days} days · ${money(cost)}`);
      if (remaining != null) lines.push(`${money(remaining)} ${remaining < 0 ? "over budget" : "left"}.`);
      else if (allowance != null) lines.push(allowance >= 0 ? `${money(allowance)} per day after transport.` : "Transport alone exceeds your budget.");
      output.replaceChildren(...[...lines,...warnings].map(line=>el("div","",line)));
    };
    for (const [key,title] of [["total","Total budget"],["daily","Spending per day"],["transport","All transport"],["minimum","Minimum nights per stop"],["buffer","Extra minutes per connection"]]) {
      const row = el("label","plan-start",title), field = el("input");
      field.type="number"; field.min="0"; field.step=["buffer","minimum"].includes(key)?"1":"any";
      field.max=key==="buffer"?"720":key==="minimum"?"90":key==="daily"?"100000000":"10000000000";
      field.value=t.limits?.[key] ?? "";
      field.oninput=()=>{
        if (!field.validity.valid) { output.textContent="Check the amount entered."; return; }
        t.limits=kept.limits({...t.limits,[key]:field.valueAsNumber});
        kept.keep();
        update();
      };
      row.append(field);
      box.append(row);
    }
    output.setAttribute("aria-live","polite");
    box.append(output);
    update();
    return box;
  }
  function draw() {
    syncEntryData();
    const mine = ++turn, t = kept.trip(), scroll = globe.scroll();
    const plan = work(t), page = [], all = kept.trips();
    if (t.stops.length) {
      page.push(el("h2", "fi-name plan-name", kept.nameOf(t)));
      const end = plan.end == null ? null : Math.min(LAST, plan.end);
      page.push(el("div", "fi-location", [end != null && daysInWords(dayIndex(t.start), end), count(nights(t), "night", "nights"), plan.km > 0 && distance(plan.km)].filter(Boolean).join(" · ")), startView(t));
      if (dates) {
        page.push(el("div", "plan-hint", dates.length ? "For the weather and what is on, all stops together:" : today()+nights(t)>LAST ? "The trip is longer than what is left of 2027." : "These stops don’t fit all the saved event dates. Try changing the order or length of stay."));
        if (dates.length) page.push(choices("Best dates", dates.map((d) => [d.start, daysInWords(d.start, d.start + nights(t))]), (d) => t.start === isoDay(d), (d) => { const found = dates; change((trip) => { trip.start = isoDay(d); }); dates = found; draw(); }));
      }
      page.push(limitsView(t,plan.legs));
      const order = shorter(t);
      if (order) page.push(press("fi-link plan-press plan-order", `Another order saves about ${formatDuration(order.saves).replace("~", "")}`, () => change((trip) => { trip.stops = order.order; })));
    }

    // Where it leaves from
    const from = el("div", "plan-from");
    if (t.origin) {
      from.append(`From ${t.origin.name}`, press("plan-tool", "Change", () => { from.replaceChildren(cityField((i) => change((trip) => { trip.origin = placeName(i); }), locate((i) => change((trip) => { trip.origin = placeName(i); })))); from.querySelector("input").focus(); }), press("plan-tool", "Remove", () => change((trip) => { trip.origin = null; }), "Leave from nowhere in particular"));
    } else if (t.stops.length) {
      const home = globe.home();
      if (home) from.append(press("fi-link plan-press", `Start from ${home.name}`, () => change((trip) => { trip.origin = home; })), " ");
      from.append(press("fi-link plan-press", home ? "or another city" : "Add where you start from", () => { from.replaceChildren(cityField((i) => change((trip) => { trip.origin = placeName(i); }), locate((i) => change((trip) => { trip.origin = placeName(i); })))); from.querySelector("input").focus(); }));
    }
    if (from.childNodes.length) page.push(from);

    let leg = 0;
    plan.stops.forEach((s, k) => {
      if (k || t.origin) page.push(legLine(plan.legs[leg++]));
      page.push(stopView(s, k, t));
    });
    if (t.origin && t.stops.length) {
      if (t.back) page.push(legLine(plan.legs[leg]));
      const home = el("div", "plan-from", t.back ? `Back in ${t.origin.name}` : "Ends there");
      home.append(press("plan-tool", t.back ? "One way" : "Go back", () => change((trip) => { trip.back = !trip.back; })));
      page.push(home);
    }
    if (plan.legs.length) page.push(note("Travel times are estimates, without a timetable and without the way to the station or airport."));
    if (t.stops.length) page.push(listHeader("Where to next?"));
    page.push(next);
    if (t.stops.length) {
      let sure = false;
      const gone = press("plan-tool plan-forget", "Delete this trip", () => { if (!sure) { sure = true; gone.textContent = "Press again to delete it"; return; } kept.forget(); dates = null; draw(); fly(); });
      page.push(gone);
    }
    const go = (fn) => () => { fn(); dates = null; globe.scroll(0); draw(); fly(); }, others = all.map((x, k) => [x, k]).filter(([x, k]) => k !== kept.at() && x.stops.length);
    if (others.length) page.push(listHeader("Other trips"), ...others.map(([x, k]) => press("fi-link plan-press plan-order", kept.nameOf(x), go(() => kept.choose(k)))));
    if (t.stops.length) page.push(press("fi-link plan-press plan-order", "New trip", go(kept.begin)));
    globe.show(page);
    globe.scroll(scroll);
    whereNext();
    globe.route([...(t.origin ? [t.origin] : []), ...t.stops], plan.legs.map((l) => ({ from: l.from, to: l.to, air: l.arc === "air" })));

    // The coming days by forecast, as soon as it is here
    const soon = plan.stops.filter((s) => s.a != null && s.a - civilDay(new Date()) < 15 && !forecasts.has(s.i));
    for (const s of soon) {
      forecasts.set(s.i, null);
      nicetime.loadForecastFor(nicetime.city(s.i)).then((f) => { forecasts.set(s.i, f); if (mine === turn && globe.isOpen()) draw(); }, () => {});
    }
  }
  // ── Where to next: the page of "Where should I go?" itself, for the days after the last stop ──

  const next = el("div", "plan-next");
  let go = null, wish = null, asked = "";
  const planned = (w) => kept.trip().stops.some((s) => nicetime.kmBetween(s, w) < 40);
  const keyOf = (q) => JSON.stringify([q, globe.forGo.me(), kept.trip().stops.map((s) => [s.lat, s.lng]), globe.events().length, units()]);
  const read = (text) => readWish(text, { home: globe.home() });
  const isCity = (text) => { const hit = nicetime.findCities(text)[0]; return hit?.exact ? hit : null; };
  const wishIn = (text) => { const q = read(text); return q && (q.categories.length || !q.open || !isCity(text) || (q.kinds.length && kindOf(q.kinds[0]).words.test(text.toLowerCase().trim()) && !/\s/.test(text.trim()))) ? { ...q, text } : null; };
  const firstWish = () => readQuestion("where should I go", { home: globe.home() });
  const makeGo = () => go ??= createGo({ ...globe.forGo, show: (nodes) => {
        const first = !next.childNodes.length;
        next.replaceChildren(...nodes);
        if (first && !matchMedia("(prefers-reduced-motion: reduce)").matches) next.animate([{ opacity: 0 }, {}], { duration: 320, easing: "ease-out" });
      }, scroll: () => 0, pins: (found, cities) => globe.pins(wish ? found : null, cities), skip: planned, searchElse: globe.searchElse,
      turnTo: (places) => { if (!kept.trip().stops.length && globe.isOpen()) globe.turnTo(places); }, planLink: addButton });
  async function whereNext() {
    makeGo();
    const t = kept.trip(), last = t.stops.at(-1), end = t.start && last ? Math.max(today(), dayIndex(t.start) + nights(t)) : null;
    const q = { ...(wish ?? firstWish()) };
    if (last && (q.fromHome || q.missing || !wish)) Object.assign(q, { near: last, fromHome: false, missing: false });
    if (q.open && end != null && end < LAST) Object.assign(q, { from: end, to: Math.min(LAST, end + 30), open: false });
    const page = await go, key = keyOf(q);
    if (key === asked || !globe.isOpen()) return;
    asked = key;
    page.open(q);
  }
  function addButton(where, stay) {
    const b = press("fi-link plan-add", tr("Add to plan"), (e) => { e.stopPropagation(); kept.add(where, stay()); wish = null; dates = null; globe.clearSearch(); globe.scroll(0); fly(); }, `Add ${where.name} to your plan`);
    b.addEventListener("keydown", (e) => e.stopPropagation());
    return b;
  }
  const locate = (then) => () => globe.locate(then);
  function add(i) { kept.add(placeName(i)); dates = null; draw(); fly(); }
  function fly() { const t = kept.trip(); if (t.stops.length) globe.turnTo(t.stops); }

  return {
    start() { wish = null; draw(); fly(); const t = kept.trip(); if (t.start) globe.day(dayIndex(t.start)); },
    stop() { turn++; },
    async warm() { await (await makeGo()).warm(firstWish()); },
    redraw: draw,
    asked() { wish = null; asked = ""; },
    // The slider was moved: the same question for those days.
    async days(from, to) {
      if (kept.trip().stops.length || !go) return;
      wish = { ...(wish ?? readQuestion("where should I go", { home: globe.home() })), from, to, open: false, over: to < civilDay(new Date()) };
      asked = keyOf(wish);
      const page = await go;
      page.days(from, to);
      page.again();
    },
    // The same words for Events: "where should I go for art in Asia in March" is "art in March in Asia" there.
    plain(text) {
      const q = readQuestion(text, { home: globe.home() });
      return q ? inWords(q).replace(/^where (?:should I go|is it warm|is the nicest weather)(?: visa-free)?(?: for)?/, "").replace(/\banywhere\b/, "").trim() : text;
    },
    places: () => kept.trip().stops,
    // A city typed in the search bar: Enter adds it, and until then the list shows what it could be.
    find(text, final) {
      const q = wishIn(text);
      if (q) { wish = q; globe.asked(text, q); draw(); if (kept.trip().stops.length) next.scrollIntoView({ block: "start" }); return false; }
      globe.asked("", null);
      const hits = nicetime.findCities(text);
      if (final && hits.length) { add(hits[0].i); return true; }
      globe.show([listHeader(hits.length ? "Add to the trip" : "No such city"), ...hits.slice(0, 12).map(({ i }) => {
        const c = nicetime.city(i), row = openable(el("div", "fi-top-entry"), () => { add(i); globe.clearSearch(); });
        row.append(el("div", "fi-name", c.city), el("div", "fi-location", [c.state, c.country].filter(Boolean).join(", ")));
        return row;
      })]);
      return false;
    },
  };
}
