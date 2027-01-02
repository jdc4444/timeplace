import { LOOKS, chosen, setLook } from "./look.js?v=2028.51";
import { refreshSources } from "./source-note.js?v=2027.84";
import { t as tr, language, languages, setLanguage, locale } from "./app-language.js?v=2028.44";
// The Me page: a few questions that unfurl under each other, what they say together, and everything kept with ♡.
// It opens over any mode like Sources does, and closing it leaves the mode, the place and the day as they were.
import * as you from "./about-you.js?v=2028.03";
import { DAILY_BUDGET_STEPS, dailyBudgetTier, formatDailyBudget, loadCosts } from "./costs.js?v=2028.03";
import { currencies, currency, loadRates, money, setCurrency } from "./money.js?v=2028.03";
import { cityField, NOT_PLACED } from "./city-field.js?v=2028.74";
import { cityOfConnection } from "./lookups.js?v=2027.70";
import { city, cityFor } from "./nicetime.js?v=2028.74";
import { degrees, setUnits, SYSTEMS, units } from "./units.js?v=2027.84";
import { choices, heart, withHeart } from "./nicetime-view.js?v=2028.92";
import { el, openable } from "./panel.js?v=2028.92";
import { light } from "./me-light.js?v=2028.88";

const listHeader = text => el("h3", "me-section", tr(text));
const looks = Object.assign(document.createElement("link"), { rel: "stylesheet", href: new URL("./me.css?v=2028.88", import.meta.url).href });
const ready = new Promise((ok) => { looks.onload = looks.onerror = ok; });
document.head.append(looks);

// The questions whose answers each have one of his photographs: a sheet of square pictures, five in a row, in the order the answers are listed.
const PICTURES = new Set(["getThere", "getAround", "vibe", "interests"]), ACROSS = 5;
const sheet = (id) => `./pictures/me/${id}.webp?v=1`; // beside index.html, not beside this file: a release keeps its code in a folder of its own
function pictured(q) {
  if (!PICTURES.has(q.id)) return null;
  const down = Math.ceil(q.of.length / ACROSS);
  return (i) => Object.assign(el("i", "me-pic"), { style: `background-image:url("${sheet(q.id)}");background-size:${ACROSS * 100}% ${down * 100}%;background-position:${(i % ACROSS) * 100 / (ACROSS - 1)}% ${down > 1 ? Math.floor(i / ACROSS) * 100 / (down - 1) : 0}%` });
}

const COMMON = ["en", "zh", "es", "hi", "ar", "fr", "pt", "ru", "ja", "de", "ko", "it"];
const OTHERS = "af am az be bg bn bs ca cs cy da el et eu fa fi ga gl gu he hr hu hy id is ka kk km kn lo lt lv mk ml mn mr ms mt my nb ne nl pa pl ro si sk sl so sq sr sv sw ta te th tl tr uk ur uz vi xh yo yue zu".split(" ");
const COMMON_PASSPORTS = ["us", "gb", "in", "cn", "de", "fr", "ca", "au", "jp", "br", "kr", "mx"];

// What an answer does today.
const DOES = {
  home: "Events opens with this city, and Near me in Weather starts here.",
  passports: "City pages, Plan and Where should I go show whether you need a visa, what it costs and how long it takes.",
  temperature: "Every city in Weather is scored by this.",
  languages: "Ask the search bar where to go: countries that speak these come up a little sooner.",
  getThere: "Where should I go gently favors rail-, road- or ferry-reachable regions when you prefer overland travel over flying.",
  getAround: "Ask the search bar where to go: Metro and Bus lift cities known to have them.",
  vibe: "Ask the search bar where to go: Old World, Countryside, Seaside and Metropolis tilt city picks.",
  interests: "Unlocks tailored follow-up tastes below and lifts matching events and places.",
  nature: "Lifts matching landscapes—from fjords, waterfalls, reefs and volcanoes to botanical blossoms and dark skies.",
  beach: "Lifts calm lagoons, wild coves, surf breaks, reef snorkeling, island ferries or harbor promenades.",
  food: "Lifts street food, food halls, roasters, bakeries, seafood, wine bars or tea houses.",
  art: "Highlights museums, galleries, sculpture gardens and collections matching these periods and forms.",
  architecture: "Lifts cathedrals, temples, castles, Art Nouveau/Deco, Modernist, Brutalist or contemporary icons.",
  history: "Lifts ancient ruins, medieval quarters, royal palaces, archaeology, maritime heritage or historic railways.",
  music: "Lifts symphony halls, opera houses, jazz clubs, electronic rooms or outdoor music festivals.",
  sport: "Lifts hiking trails, championship golf, ski slopes, surf breaks, diving, regattas, marathons or stadiums.",
  wellness: "Lifts hot springs, onsen, hammams, saunas, tea gardens and spas.",
  caution: "U.S. Department of State travel advisories appear on city pages and in Plan. This sets what Where should I go leaves out unless you name the country.",
  dailyBudget: "City pages show how far this stretches locally alongside typical daily ground costs.",
  energy: "Ask the search bar where to go: busy cities or quiet places come up sooner.",
};

const button = (className, text, onPress) => { const b = el("button", className, tr(text)); b.type = "button"; b.addEventListener("click", onPress); return b; };

// `weather` and `places` keep their own part of this page: see about() in nicetime-mode.js and kept() in places-mode.js.
export async function createMe(panel, { weather, places, openCity, openPlace, openEvent, close }) {
  await Promise.all([ready, loadRates(), loadCosts().catch(() => null)]); // amounts are written in the chosen currency from the start
  let reached = null;      // how far the questions have unfurled: the id of the last one reached
  let open = null;        // the id of the question that is open
  let follow = [];        // follow-ups that an earlier answer, changed now, has just opened
  let near = null;        // the city of the connection: a suggestion for home until it is accepted

  const all = () => you.answers({ home: weather.home(), temperature: weather.temperature() });
  const has = (q, a = all()) => Array.isArray(a[q.id]) ? a[q.id].length > 0 : a[q.id] != null;
  const between = () => { const t = weather.temperature(); return t ? `between ${degrees(t.low)} and ${degrees(t.high)}`.replaceAll(" °", "\u00a0°") : ""; };
  const said = (q, a) => q.id === "home" ? a.home.name : q.id === "temperature" ? `${degrees(a.temperature.low)} to ${degrees(a.temperature.high)}`
    : q.id === "dailyBudget" ? formatDailyBudget(a.dailyBudget)
    : q.id === "energy" ? you.energyName(a.energy) : q.id === "caution" ? you.nameOf("caution", a.caution) : a[q.id].map((v) => you.nameOf(q.id, v)).join(", ");

  function show(title, ...nodes) {
    const head = el("h2", "fi-name", tr(title));
    head.tabIndex = -1;
    const header = el("div", "me-heading");
    header.append(head, button("fi-link src-back", "Close", close));
    panel.replaceChildren(header, ...nodes.filter(Boolean));
    panel.scrollTop = 0;
    head.focus({ preventScroll: true });
  }

  // ── The front page ──

  const sources = el("details", "preference-sources");
  const credits = typeof document.getElementById === "function" ? document.getElementById("sources-panel") : null;
  if (credits) {
    credits.hidden = false;
    sources.append(el("summary", "", tr("Sources")), credits);
    sources.addEventListener("toggle", () => {
      if (sources.open) refreshSources(credits);
      if (sources.open && sources.isConnected) sources.scrollIntoView({block:"start"});
    });
  }
  function currencyField(changed) {
    const field = el("label", "me-language me-currency"), select = el("select");
    for (const [code, name] of currencies()) select.append(Object.assign(el("option", "", `${name} (${code})`), { value: code }));
    select.value = currency();
    select.addEventListener("change", () => { setCurrency(select.value); changed(); });
    field.append(el("span", "", tr("Currency")), select);
    return field;
  }
  function languageField() {
    const field = el("label", "me-language"), select = el("select");
    for (const [code, name] of languages) {
      const option = el("option", "", name);
      option.value = option.lang = code;
      select.append(option);
    }
    select.value = language();
    select.addEventListener("change", () => {
      setLanguage(select.value);
      front();
      panel.querySelector(".me-language select").focus({preventScroll:true});
    });
    field.append(el("span", "", tr("App language")), select);
    return field;
  }
  // What is remembered, and where: two quiet lines under what is saved.
  function kept() {
    const box = el("div", "me-quiet"), control = el("label", "me-history"), tick = el("input"), note = el("p", "fi-date", storageMessage());
    note.setAttribute("role", "status");
    tick.type = "checkbox";
    tick.checked = places.historyEnabled?.() ?? false;
    tick.addEventListener("change", () => { places.setHistory?.(tick.checked); note.textContent = storageMessage(); });
    control.append(tick, el("span", "", tr("Remember recent places and searches")));
    box.append(control, note);
    return box;
  }
  function storageMessage() {
    try {
      const key = "small-world.write-test";
      localStorage.setItem(key,"1");
      localStorage.removeItem(key);
      return tr("Preferences and favorites are saved in this browser.");
    } catch { return tr("Storage is blocked. Changes last until you reload."); }
  }
  const words = el("p", "me-words"), deck = el("div", "me-deck"), clear = el("div");
  function front() {
    if (credits) refreshSources(credits);
    if (credits) sources.firstChild.textContent = tr("Sources");
    // Where the questions were left. Nothing has to be started: the first one is open.
    const a = all(), questions = you.asked(), last = questions.findLastIndex((q) => has(q, a));
    follow = [];
    reached = you.isDone() || last === questions.length - 1 ? null : questions[last + 1].id;
    open = reached;
    show("Preferences", words, deck, clear,
      languageField(),
      language() === "en" ? null : el("p","fi-note",tr("Some content and search examples are in English.")),
      listHeader("Look"), choices(tr("Look"), LOOKS.map(([id, name]) => [id, tr(name)]), (u) => chosen() === u, (u) => { setLook(u); front(); }),
      listHeader("Units"), choices(tr("Units"), SYSTEMS.map(([id,name])=>[id,tr(name)]), (u) => units() === u, (u) => { setUnits(u); front(); }),
      currencyField(() => { front(); panel.querySelector(".me-currency select").focus({ preventScroll: true }); }),
      ...saved(), kept(),
      credits ? sources : null);
    deal();
    suggestHome();
  }

  // The city of the connection fills in "Where is home?" by itself. Nobody is asked for a permission, and
  // like a slider it becomes the answer when it is left as it is.
  function suggestHome() {
    if (near || weather.home() || weather.homeRemoved()) return;
    near = Promise.resolve(cityOfConnection()).then((spot) => {
      const i = spot && cityFor({ lat: spot.lat, lng: spot.lng, city: spot.city ?? spot.name, country: spot.country });
      near = { i: typeof i === "number" ? i : null, spot };
      if (near.i != null && open === "home" && !weather.home() && !weather.homeRemoved() && deck.isConnected && !deck.querySelector(".city-field input")?.value) deal();
    }).catch(() => { near = null; });
  }

  // ── The questions ──

  // The answered ones are a line each, the open one stands under them, and the next unfurls where it ends.
  function deal(unfurl = false) {
    const a = all(), questions = you.asked(), none = !questions.some((q) => has(q, a));
    const until = reached ? questions.findIndex((q) => q.id === reached) : questions.length - 1;
    words.hidden = none;
    words.textContent = none ? "" : you.inWords(a, { between: between() });
    clear.replaceChildren(...(none ? [] : [forget()]));
    deck.replaceChildren(...questions.filter((q, k) => k <= until || q.id === open).map((q) => {
      if (q.id === open) return card(q, unfurl);
      const row = openable(el("div", q.under ? "me-row me-row-sub" : "me-row"), () => { follow = []; turn(q.id); });
      row.append(el("div", "fi-date", tr(q.ask)), el("div", has(q, a) ? "me-said" : "me-said me-none", has(q, a) ? said(q, a) : tr("Not answered")));
      return row;
    }));
  }
  // steady: pictures turn into the next question's pictures where they stand, so the card does not unfurl.
  function turn(id, steady = false) {
    open = id;
    deal(!(steady && PICTURES.has(id)));
    const at = deck.querySelector(id ? ".me-card .me-ask" : ".me-row");
    at?.focus({ preventScroll: true });
    at?.scrollIntoView({ block: id ? "start" : "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  // Two presses, because it can't be undone.
  function forget() {
    const b = button("fi-link me-forget", "Clear my answers", () => {
      if (!b.dataset.sure) { b.dataset.sure = "yes"; b.textContent = tr("Clear them? Press again. What you saved stays."); return; }
      you.clearAnswers();
      you.finish(false);
      weather.clear();
      front();
    });
    return b;
  }

  // ── Saved ──

  function saved() {
    const row = (name, where, onOpen, onHeart) => {
      const r = openable(el("div", "me-row me-kept"), onOpen), words = el("div");
      words.append(el("div", "me-said", name), ...(where ? [el("div", "fi-date", where)] : []));
      r.append(words, heart(name, true, onHeart));
      return r;
    };
    const day = (iso) => new Date(`${iso.slice(0, 10)}T12:00`).toLocaleDateString(locale(), { month: "short", day: "numeric" });
    const groups = [
      ["Events", you.savedEvents().map((e) => row(e.name, [e.city, e.start && (e.end && e.end !== e.start ? `${day(e.start)} – ${day(e.end)}` : day(e.start))].filter(Boolean).join(" · "), () => openEvent(e), () => you.toggleEvent(e)))],
      ["Cities and countries", weather.saved().map((s) => row(s.name, [s.state, s.kind === "city" ? s.country : s.region].filter((x) => x && x !== s.name).join(", "), () => openCity(s), () => weather.toggle(s)))],
      ["Places", places.saved().map((p) => row(p.name, [p.type && p.type[0].toUpperCase() + p.type.slice(1).replaceAll("_", " "), p.city].filter(Boolean).join(" · "), () => openPlace(p), () => places.toggle(p)))],
    ].filter(([, rows]) => rows.length);
    if (!groups.length) return [listHeader("Saved"), withHeart(el("p", "fi-note", tr("Tap ♡ to save cities, places and events here.")))];
    return groups.flatMap(([name, rows]) => [listHeader(`${tr("Saved")} · ${tr(name)}`), ...rows]);
  }

  // ── One question ──

  function card(q, unfurl) {
    const box = el("section", unfurl ? "me-card is-new" : "me-card"), inner = el("div", "me-card-in"), body = el("div", "me-body"), foot = el("div", "me-foot");
    const ask = el("h3", "me-ask", tr(q.ask)), count = el("div", "fi-date"), latest = q.id === reached, before = new Set(you.asked().map((x) => x.id));
    ask.tabIndex = -1;
    const go = (steady) => {
      const now = you.asked();
      if (latest) {
        const next = now[now.findIndex((x) => x.id === q.id) + 1];
        if (!next) you.finish(now.some((x) => has(x)));
        reached = next?.id ?? null;
        turn(reached, steady === true);
        return;
      }
      // An earlier answer was changed: first what it has opened, then back to where the questions were.
      follow = [...follow, ...now.filter((x) => x.under && !before.has(x.id) && !has(x)).map((x) => x.id)].filter((id) => now.some((x) => x.id === id));
      if (reached && !now.some((x) => x.id === reached)) reached = now.find((x) => !has(x))?.id ?? null;
      turn(follow.shift() ?? reached, steady === true);
    };
    // One question's pictures go into their light, and the next question's open out of it.
    const onward = () => { if (!lights?.leave) return go(); next.disabled = true; lights.leave().then(() => { if (box.isConnected) go(true); }); };
    const shown = SHOWN[q.id]; // what it shows by itself is an answer when it is left as it is
    const settles = () => Boolean(shown) && (q.id !== "home" || (near?.i != null && !weather.homeRemoved()));
    const next = button("me-go", "", () => {
      // A city that was typed is the answer, whether or not it was picked from the list
      const field = body.querySelector(".city-field"), typed = q.id === "home" ? field?.typed?.() : undefined;
      if (typed === null) { field.querySelector("input").focus(); return; }
      if (typed !== undefined) weather.setHome(typed);
      else if (!has(q) && settles()) shown();
      onward();
    });
    const skip = button("fi-link me-back", "Skip", () => onward());
    const tell = () => {
      const now = you.asked(), last = now.at(-1).id === q.id, answered = has(q) || settles();
      next.textContent = tr(!latest || (last && answered) ? "Done" : answered ? "Next" : last ? "Finish" : "Skip");
      skip.hidden = has(q) || !settles();
      count.textContent = `${now.findIndex((x) => x.id === q.id) + 1} of ${now.length}${q.under ? ` · ${you.nameOf("interests", q.under)}` : ""}`;
    };
    foot.append(next, skip);
    // An answer that settles the question by itself needs no second press.
    const lights = BODY[q.id] ? BODY[q.id](body, q, tell, go) : pick(body, q, tell);
    tell();
    inner.append(count, ask, body, el("p", "fi-note", DOES[q.id] ?? ""), foot);
    box.append(inner);
    return box;
  }

  // A dot for each answer. The number on it is the order it was pressed in.
  function dots(box, q, items, tell) {
    const headRow = el("div", "me-dots-head");
    const hint = el("p", "fi-date", "As many as you like, the most important first.");
    const resetBtn = button("fi-link me-clear-page", "Reset", () => {
      you.clearQuestion(q.id);
      draw();
      tell();
    });
    headRow.append(hint, resetBtn);

    const row = el("div", "me-dots"), picture = pictured(q), all = [];
    let lights = null;
    row.classList.toggle("me-photos", Boolean(picture));
    row.classList.toggle("me-many", Boolean(picture) && items.length > 9);
    row.setAttribute("role", "group");
    row.setAttribute("aria-label", q.ask);
    const draw = () => {
      const current = you.answer(q.id);
      resetBtn.hidden = current.length === 0;
      all.forEach((b, i) => {
        const at = current.indexOf(items[i][0]);
        b.setAttribute("aria-pressed", String(at >= 0));
        b.setAttribute("aria-label", at < 0 ? items[i][1] : `${items[i][1]}, number ${at + 1}`);
        b.querySelector(".me-num").textContent = at < 0 ? "" : at + 1;
      });
      lights?.set();
    };
    for (const [value, name] of items) {
      const b = button("me-dot", "", () => { you.press(q.id, value); draw(); tell(); });
      if (picture) {
        const face = el("span", "me-face"), words = el("span", "me-name");
        face.append(picture(row.children.length));
        words.append(el("b", "me-num"), name);
        b.append(face, words);
      } else b.append(el("i", "me-num"), el("span", "", name));
      b.style.setProperty("--k", row.children.length);
      row.append(b);
      all.push(b);
    }
    draw();
    box.append(headRow, row);
    // Chosen, a photograph has a ribbon of light run through it. Where there is no light the photographs stand as they are.
    const after = picture && you.asked().find((x, k, now) => PICTURES.has(x.id) && k > now.findIndex((y) => y.id === q.id));
    if (picture) lights = light(row, { next: after && { src: sheet(after.id), count: after.of.length }, src: sheet(q.id), across: ACROSS, count: items.length, on: (i) => you.answer(q.id).includes(items[i][0]) });
    return lights;
  }
  const pick = (box, q, tell) => dots(box, q, q.of, tell);

  const SHOWN = {
    home: () => weather.setHome(near.i),
    temperature: () => weather.setTemperature(weather.usual()),
    dailyBudget: () => you.setDailyBudget(you.answer("dailyBudget") ?? 140),
    energy: () => you.setEnergy(you.answer("energy") ?? 50),
  };

  const BODY = {
    home(box, q, tell, settled) {
      const home = weather.home(), guess = !home && !weather.homeRemoved() && near?.i != null ? city(near.i) : null, message = el("p", "fi-note");
      message.setAttribute("role", "status");
      if (home || guess) {
        const now = el("div", "me-home");
        now.append(el("span", "me-said", home ? home.name : guess.city), el("span", "fi-date", (home ?? guess).country));
        if (home) now.append(button("fi-link", "Remove", () => { weather.setHome(null); deal(); deck.querySelector(".me-card .city-field input")?.focus({ preventScroll: true }); }));
        box.append(now);
      }
      box.append(cityField((i) => { weather.setHome(i); settled(); }, () => {
        message.textContent = "Finding your location…";
        weather.locate(() => { if (box.isConnected) deal(); }, () => { message.textContent = NOT_PLACED; });
      }), message);
    },

    passports(box, q, tell) {
      const known = [...new Set([...COMMON_PASSPORTS, ...you.answer("passports")])];
      dots(box, q, known.map((c) => [c, you.passportName(c)]), tell);
      const more = el("input", "me-more"), found = el("div", "city-options");
      Object.assign(more, { type: "search", placeholder: "Another country or territory", autocomplete: "off" });
      more.setAttribute("aria-label", more.placeholder);
      const add = (c) => { if (!you.answer("passports").includes(c)) you.press("passports", c); deal(); };
      let hits = [];
      more.addEventListener("input", () => {
        const text = more.value.trim().toLowerCase();
        hits = text
          ? you.PASSPORTS.filter((c) => c === text || you.passportName(c).toLowerCase().includes(text))
              .sort((a, b) => Number(b === text) - Number(a === text) || Number(you.passportName(b).toLowerCase().startsWith(text)) - Number(you.passportName(a).toLowerCase().startsWith(text)) || you.passportName(a).localeCompare(you.passportName(b)))
              .slice(0, 6)
          : [];
        found.replaceChildren(...hits.map((c) => button("", you.passportName(c), () => add(c))));
        if (text && !hits.length) found.textContent = "Not in the list";
      });
      more.addEventListener("keydown", (e) => { if (e.key === "Enter" && hits.length) { e.preventDefault(); add(hits[0]); } });
      const field = el("div", "city-field");
      field.append(more, found);
      box.append(field);
    },

    caution(box, q, tell) {
      const row = el("div", "me-dots me-dots-stack");
      row.setAttribute("role", "group");
      row.setAttribute("aria-label", q.ask);
      const draw = () => [...row.children].forEach((b, i) => {
        const on = you.answer("caution") === q.of[i][0];
        b.setAttribute("aria-pressed", String(on));
        b.firstChild.textContent = on ? "✓" : "";
      });
      for (const [value, name] of q.of) {
        const b = button("me-dot me-dot-row", "", () => { you.setCaution(value); draw(); tell(); });
        b.append(el("i"), el("span", "", name));
        row.append(b);
      }
      draw();
      box.append(el("p", "fi-date", "When unanswered, Do not travel (Level 4) is left out."), row);
    },

    languages(box, q, tell) {
      const known = [...new Set([...COMMON, ...you.answer("languages")])];
      dots(box, q, known.map((c) => [c, you.languageName(c)]), tell);
      const more = el("input", "me-more"), found = el("div", "city-options");
      Object.assign(more, { type: "search", placeholder: "Another language", autocomplete: "off" });
      more.setAttribute("aria-label", more.placeholder);
      const add = (c) => { if (!you.answer("languages").includes(c)) you.press("languages", c); deal(); };
      let hits = [];
      more.addEventListener("input", () => {
        const text = more.value.trim().toLowerCase();
        hits = text ? [...COMMON, ...OTHERS].filter((c) => you.languageName(c).toLowerCase().includes(text)).slice(0, 5) : [];
        found.replaceChildren(...hits.map((c) => button("", you.languageName(c), () => add(c))));
        if (text && !hits.length) found.textContent = "Not in the list";
      });
      more.addEventListener("keydown", (e) => { if (e.key === "Enter" && hits.length) { e.preventDefault(); add(hits[0]); } });
      const field = el("div", "city-field");
      field.append(more, found);
      box.append(field);
    },

    temperature(box, q, tell) {
      const track = el("div", "nt-profile"), line = el("div", "nt-profile-track"), words = el("p", "me-words");
      track.append(line);
      const now = weather.temperature() ?? weather.usual();
      const inputs = [["Nice from", now.low], ["Nice up to", now.high]].map(([name, value], k) => {
        const input = Object.assign(el("input"), { type: "range", min: 30, max: 110, step: 1, value });
        input.style.setProperty("--thumb", "#c98f00");
        input.setAttribute("aria-label", name);
        input.addEventListener("input", () => {
          const other = Number(inputs[1 - k].value);
          input.value = k ? Math.max(other + 1, input.value) : Math.min(other - 1, input.value);
          weather.setTemperature({ low: Number(inputs[0].value), high: Number(inputs[1].value) });
          draw(); tell();
        });
        track.append(input);
        return input;
      });
      const draw = () => {
        const [low, high] = inputs.map((i) => Number(i.value)), at = (f) => `${((f - 30) / 80) * 100}%`;
        line.style.background = `linear-gradient(90deg, #0a84ff ${at(low - 10)}, #ffba00 ${at(low)}, #ffba00 ${at(high)}, #ff3b30 ${at(high + 10)})`;
        inputs.forEach((i) => i.setAttribute("aria-valuetext", degrees(Number(i.value))));
        words.textContent = `${degrees(low)} to ${degrees(high)}`;
      };
      draw();
      box.append(words, track);
    },

    dailyBudget(box, q, tell) {
      const current = you.answer("dailyBudget") ?? 140;
      const startIdx = Math.max(0, DAILY_BUDGET_STEPS.indexOf(current));
      const words = el("p", "me-words");
      const sub = el("p", "fi-date");
      const input = Object.assign(el("input", "nt-weight"), {
        type: "range",
        min: 0,
        max: DAILY_BUDGET_STEPS.length - 1,
        step: 1,
        value: startIdx >= 0 ? startIdx : 8,
      });
      input.setAttribute("aria-label", "Typical daily budget on the ground");
      const clearBtn = button("fi-link me-clear-page", "Leave unanswered", () => {
        you.clearQuestion("dailyBudget");
        draw();
        tell();
      });
      const draw = () => {
        const usd = DAILY_BUDGET_STEPS[Number(input.value)] ?? 140;
        const tier = dailyBudgetTier(usd);
        words.textContent = formatDailyBudget(usd);
        sub.textContent = `${tier?.note ?? ""} · Per person, excluding flights there.`;
        input.setAttribute("aria-valuetext", words.textContent);
        clearBtn.hidden = you.answer("dailyBudget") == null;
      };
      input.addEventListener("input", () => {
        const usd = DAILY_BUDGET_STEPS[Number(input.value)] ?? 140;
        you.setDailyBudget(usd);
        draw();
        tell();
      });
      const ends = el("div", "nt-ends");
      const least = el("span");
      const from = () => { least.textContent = `${money(DAILY_BUDGET_STEPS[0])} / day`; };
      ends.append(least, el("span", "", "No ceiling"));
      draw(); from();
      box.append(words, sub, input, ends, currencyField(() => { draw(); from(); tell(); }), clearBtn);
    },

    energy(box, q, tell) {
      const words = el("p", "me-words"), input = Object.assign(el("input", "nt-weight"), { type: "range", min: 0, max: 100, step: 1, value: you.answer("energy") ?? 50 });
      input.setAttribute("aria-label", "From sleepy to bustling");
      const draw = () => { words.textContent = you.energyName(Number(input.value)); input.setAttribute("aria-valuetext", words.textContent); };
      input.addEventListener("input", () => { you.setEnergy(Number(input.value)); draw(); tell(); });
      const ends = el("div", "nt-ends");
      ends.append(el("span", "", "Sleepy"), el("span", "", "Bustling"));
      draw();
      box.append(words, input, ends);
    },
  };

  return { front };
}
