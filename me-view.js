import { refreshSources } from "./source-note.js?v=2027.84";
import { t as tr, language, languages, setLanguage, locale } from "./app-language.js?v=2027.91";
import {readViews,cameras,imported} from "./camera-transfer.js?v=2027.84";
// The Me page: a few questions, one to a page, what they say together, and everything kept with ♡.
// It opens over any mode like Sources does, and closing it leaves the mode, the place and the day as they were.
import * as you from "./about-you.js?v=2027.41";
import { DAILY_BUDGET_STEPS, dailyBudgetTier, formatDailyBudget } from "./costs.js?v=2027.92";
import { cityField, NOT_PLACED } from "./city-field.js?v=2027.93";
import { degrees, setUnits, SYSTEMS, units } from "./units.js?v=2027.84";
import { choices, heart } from "./nicetime-view.js?v=2027.93";
import { el, openable } from "./panel.js?v=2027.93";

const listHeader = text => el("h3", "me-section", tr(text));
const looks = Object.assign(document.createElement("link"), { rel: "stylesheet", href: new URL("./me.css?v=2027.92", import.meta.url).href });
const ready = new Promise((ok) => { looks.onload = looks.onerror = ok; });
document.head.append(looks);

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
  await ready;
  let alone = false; // one question, opened from the front page
  let queuedFollowUps = []; // newly unlocked sub-questions when editing `interests` from the front page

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
  function privacy() {
    const control = el("label", "me-history"), box = el("input");
    box.type = "checkbox";
    box.checked = places.historyEnabled?.() ?? false;
    box.addEventListener("change", () => {
      places.setHistory?.(box.checked);
      privacyNote.textContent = storageMessage();
    });
    control.append(box, el("span", "", tr("Remember recent places and searches")));
    return control;
  }
  const privacyNote = el("p", "fi-note me-privacy");
  privacyNote.setAttribute("role","status");
  function storageMessage() {
    try {
      const key = "small-world.write-test";
      localStorage.setItem(key,"1");
      localStorage.removeItem(key);
      return tr("Preferences and favorites are saved in this browser.");
    } catch { return tr("Storage is blocked. Changes last until you reload."); }
  }
  function front() {
    if (credits) refreshSources(credits);
    if (credits) sources.firstChild.textContent = tr("Sources");
    privacyNote.textContent = storageMessage();
    queuedFollowUps = [];
    const a = all(), questions = you.asked(), open = questions.filter((q) => !has(q, a)), words = you.inWords(a, { between: between() });
    const rows = questions.map((q) => {
      const row = openable(el("div", q.under ? "me-row me-row-sub" : "me-row"), () => {
        alone = true;
        queuedFollowUps = [];
        question(q, q.id === "interests" ? new Set(you.asked().filter((x) => x.under).map((x) => x.id)) : null);
      });
      row.append(el("div", "fi-date", tr(q.ask)), el("div", has(q, a) ? "me-said" : "me-said me-none", has(q, a) ? said(q, a) : tr("Not answered")));
      return row;
    });
    const none = open.length === questions.length;
    const lastAnswered = questions.findLastIndex((q) => has(q, a));
    const unfinished = !none && !you.isDone() && open.length > 0 && lastAnswered < questions.length - 1;
    const resumeAt = unfinished ? (questions[lastAnswered + 1] ?? open[0]) : null;
    show("Preferences",
      el("p", none ? "fi-note" : "me-words", none ? tr("Tell us how you like to travel. You can skip any question.") : words),
      none ? button("me-go", "Start", () => { you.finish(false); alone = false; queuedFollowUps = []; question(questions[0]); })
        : unfinished ? button("me-go", "Continue", () => { alone = false; queuedFollowUps = []; question(resumeAt); }) : null,
      languageField(),
      language() === "en" ? null : el("p","fi-note",tr("Some content and search examples are in English.")),
      listHeader("Units"), choices(tr("Units"), SYSTEMS.map(([id,name])=>[id,tr(name)]), (u) => units() === u, (u) => { setUnits(u); front(); }),
      ...(none ? [] : [listHeader("Your answers"), ...rows]),
      ...saved(), cameraFiles(),
      none ? null : forget(),
      listHeader("Privacy"), privacy(), privacyNote,
      credits ? sources : null);
  }

  function cameraFiles() {
    const box=el("details","me-cameras"), result=el("p","fi-date");
    let views;
    try {views=readViews(localStorage);} catch {return null;}
    box.append(el("summary","fi-link","Saved 3D views"));
    if (Object.keys(views).length) box.append(button("fi-link","Export views",()=>{
      const link=el("a");
      link.download="world-cameras.json";
      link.href=URL.createObjectURL(new Blob([JSON.stringify({version:1,views})],{type:"application/json"}));
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),5000);
    }));
    const file=el("input");
    file.type="file"; file.accept="application/json,.json"; file.hidden=true;
    file.onchange=async()=>{
      try {
        const f=file.files[0];
        if (!f || f.size>1e6) throw Error();
        const data=JSON.parse(await f.text());
        const added=cameras(data.version===1?data.views:data);
        const count=Object.keys(added).length;
        if (!count) throw Error();
        const merged={...cameras(JSON.parse(localStorage.getItem(imported))),...added};
        if (Object.keys(merged).length>2000) throw Error();
        localStorage.setItem(imported,JSON.stringify(merged));
        front();
        const details=panel.querySelector(".me-cameras");
        details.open=true;
        details.querySelector("p").textContent=count+" views imported. Reopen a place to use its view.";
      } catch {result.textContent="Couldn’t import these views. Choose a camera JSON file under 1 MB.";}
    };
    box.append(file,button("fi-link","Import views",()=>file.click()));
    if (localStorage.getItem(imported)) {
      const reset=button("fi-link","Reset imported views",()=>{
        if (!reset.dataset.ready) {reset.dataset.ready="1";reset.textContent="Remove imported views?";return;}
        localStorage.removeItem(imported);
        front();
      });
      box.append(reset);
    }
    box.append(result);
    return box;
  }

  // Two presses, because it can't be undone.
  function forget() {
    const b = button("fi-link me-forget", "Clear my answers", () => {
      if (!b.dataset.sure) { b.dataset.sure = "yes"; b.textContent = tr("Clear them? Press again. What you saved stays."); return; }
      you.clearAnswers();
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
    if (!groups.length) return [listHeader("Saved"), el("p", "fi-note", tr("Tap ♡ to save cities, places and events here."))];
    return groups.flatMap(([name, rows]) => [listHeader(`${tr("Saved")} · ${tr(name)}`), ...rows]);
  }

  // ── One question ──

  function question(q, priorSubs = null) {
    const questions = you.asked(), k = questions.findIndex((x) => x.id === q.id), body = el("div", "me-body"), foot = el("div", "me-foot");
    const pendingUnlocked = () =>
      alone && priorSubs
        ? you.asked().filter((x) => x.under && !priorSubs.has(x.id) && !has(x))
        : [];
    const go = (step) => {
      if (alone) {
        if (step > 0 && priorSubs) {
          queuedFollowUps = pendingUnlocked();
        }
        if (step > 0 && queuedFollowUps.length) {
          const nextSub = queuedFollowUps.shift();
          question(nextSub);
          return;
        }
        front();
        return;
      }
      const now = you.asked(), next = now[now.findIndex((x) => x.id === q.id) + step];
      if (step > 0 && !next) {
        const a = all();
        if (now.some((x) => has(x, a))) you.finish(true);
      }
      if (!next) front();
      else question(next);
    };
    const slider = SHOWN[q.id]; // what a slider shows is an answer when it is left as it is
    const next = button("me-go", "", () => { if (slider && !has(q)) slider(); go(1); }), count = el("div", "fi-date");
    const tell = () => {
      if (alone) {
        const more = priorSubs ? pendingUnlocked().length : queuedFollowUps.length;
        next.textContent = tr(more > 0 ? "Next" : "Done");
        count.textContent = q.under ? `Follow-up · ${you.nameOf("interests", q.under)}` : "";
        return;
      }
      const now = you.asked(), last = now.at(-1).id === q.id;
      next.textContent = tr(last && (slider || has(q)) ? "Done" : slider || has(q) ? "Next" : last ? "Finish" : "Skip");
      const subTag = q.under ? ` · ${you.nameOf("interests", q.under)}` : "";
      count.textContent = `${now.findIndex((x) => x.id === q.id) + 1} of ${now.length}${subTag}`;
    };
    if (!alone) foot.append(button("fi-link me-back", k ? "Back" : "Overview", () => (k ? go(-1) : front())));
    else foot.append(button("fi-link me-back", "Overview", () => front()));
    if (slider && !has(q)) foot.append(button("fi-link me-back", alone ? "Leave unanswered" : "Skip", () => go(1)));
    foot.append(next);
    (BODY[q.id] ?? pick)(body, q, tell);
    tell();
    show(q.ask, count, body, foot, el("p", "fi-note", DOES[q.id] ?? ""));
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

    const row = el("div", "me-dots");
    row.setAttribute("role", "group");
    row.setAttribute("aria-label", q.ask);
    const draw = () => {
      const current = you.answer(q.id);
      resetBtn.hidden = current.length === 0;
      [...row.children].forEach((b, i) => {
        const at = current.indexOf(items[i][0]);
        b.setAttribute("aria-pressed", String(at >= 0));
        b.setAttribute("aria-label", at < 0 ? items[i][1] : `${items[i][1]}, number ${at + 1}`);
        b.firstChild.textContent = at < 0 ? "" : at + 1;
      });
    };
    for (const [value, name] of items) {
      const b = button("me-dot", "", () => { you.press(q.id, value); draw(); tell(); });
      b.append(el("i"), el("span", "", name));
      row.append(b);
    }
    draw();
    box.append(headRow, row);
  }
  const pick = (box, q, tell) => dots(box, q, q.of, tell);

  const SHOWN = {
    temperature: () => weather.setTemperature(weather.usual()),
    dailyBudget: () => you.setDailyBudget(you.answer("dailyBudget") ?? 140),
    energy: () => you.setEnergy(you.answer("energy") ?? 50),
  };

  const BODY = {
    home(box, q, tell) {
      const home = weather.home(), message = el("p", "fi-note");
      message.setAttribute("role", "status");
      if (home) {
        const now = el("div", "me-home");
        now.append(el("span", "me-said", home.name), el("span", "fi-date", home.country), button("fi-link", "Remove", () => { weather.setHome(null); question(q); }));
        box.append(now);
      }
      box.append(cityField((i) => { weather.setHome(i); question(q); }, () => {
        message.textContent = "Finding your location…";
        weather.locate(() => { if (box.isConnected) question(q); }, () => { message.textContent = NOT_PLACED; });
      }), message);
    },

    passports(box, q, tell) {
      const known = [...new Set([...COMMON_PASSPORTS, ...you.answer("passports")])];
      dots(box, q, known.map((c) => [c, you.passportName(c)]), tell);
      const more = el("input", "me-more"), found = el("div", "city-options");
      Object.assign(more, { type: "search", placeholder: "Another country or territory", autocomplete: "off" });
      more.setAttribute("aria-label", more.placeholder);
      const add = (c) => { if (!you.answer("passports").includes(c)) you.press("passports", c); question(q); };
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
      const add = (c) => { if (!you.answer("languages").includes(c)) you.press("languages", c); question(q); };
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
      input.setAttribute("aria-label", "Typical daily budget on the ground in US dollars");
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
      ends.append(el("span", "", "$35 / day"), el("span", "", "No ceiling"));
      draw();
      box.append(words, sub, input, ends, clearBtn);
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
