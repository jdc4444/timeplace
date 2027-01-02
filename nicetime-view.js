import { t as tr, locale } from "./app-language.js?v=2028.41";
import { forecastFactors } from "./nicetime.js?v=2027.93";
// What Nicetime shows beside the globe. Everything is set as text, never as HTML.
import { degrees, distance, figure, setUnits, shown, speed, SYSTEMS, units, wetness } from "./units.js?v=2027.84";
import { el, openable, streetLink, monthName, listHeader as heading } from "./panel.js?v=2028.42";

// ── Figures ──

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const rgb = (c) => `rgb(${c.join(",")})`;

// The same colour, dark enough to read as text on the page.
function inked(c) {
  const lum = (v) => v.map((x) => ((x /= 255) <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)).reduce((s, x, k) => s + x * [0.2126, 0.7152, 0.0722][k], 0);
  let d = c;
  while (lum(d) > 0.12) d = d.map((v) => v * 0.94);
  let b = c;
  while (lum(b) < 0.28) b = b.map((v) => v + (255 - v) * 0.06);
  return `light-dark(rgb(${d.map(Math.round).join(",")}), rgb(${b.map(Math.round).join(",")}))`;
}
const TEMPS = [[32, [100, 116, 139]], [50, [10, 132, 255]], [64, [255, 186, 0]], [80, [255, 159, 10]], [90, [255, 59, 48]]];
const tempColor = (f) => TEMPS.reduce((best, [t, c]) => (f >= t ? c : best), TEMPS[0][1]);
const sunColor = (n) => (n >= 20 ? [255, 159, 10] : n >= 12 ? [255, 186, 0] : [10, 132, 255]);

export function scoreBar(p) {
  const bar = el("span", "nt-bar");
  bar.setAttribute("role", "img");
  bar.setAttribute("aria-label", `Niceness ${Math.round(p.score)} of 100`);
  bar.title = `Niceness ${Math.round(p.score)} of 100`;
  for (let k = 0; k < 10; k++) {
    const part = el("i");
    if (k < Math.round(p.score / 10)) part.style.background = rgb(p.color);
    bar.append(part);
  }
  return bar;
}

function figures(p, all = false) {
  const row = el("div", all ? "nt-figures is-all" : "nt-figures");
  const one = (text, label, color) => {
    const f = el("div");
    const n = el("div", "nt-figure", text);
    if (color) n.style.color = inked(color);
    f.append(n, el("div", "nt-unit", tr(label)));
    return f;
  };
  row.append(one(degrees(p.day), "Day", tempColor(p.day)), one(String(Math.round(p.sunny)), "Sunny days", sunColor(p.sunny)));
  if (all) {
    row.children[0].after(one(degrees(p.night), "Night"));
    row.append(one(String(Math.round(p.wet)), "Wet days"), one(`${Math.round(p.light)} h`, "Daylight"));
  }
  return row;
}

const more = (p) => [`${tr("Night")} ${degrees(p.night)}`, count(Math.round(p.wet), tr("wet day"), tr("wet days")), `${Math.round(p.light)} ${tr("h of light")}`, p.km != null ? distance(p.km) : ""].filter(Boolean).join(" · ");

const HEART = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.3C8.6 18 3.1 13.9 3.1 9.1A4.9 4.9 0 0 1 12 6.3a4.9 4.9 0 0 1 8.9 2.8C20.9 13.9 15.4 18 12 20.3Z"/></svg>';
// Words with the heart drawn where they say ♡
export function withHeart(node) {
  const [before, after] = node.textContent.split("♡");
  if (after == null) return node;
  const icon = el("span", "nt-heart-word");
  icon.innerHTML = HEART;
  icon.setAttribute("role", "img");
  icon.setAttribute("aria-label", "♡");
  node.replaceChildren(before, icon, after);
  return node;
}
export function heart(what, saved, onToggle) {
  const b = el("button", "nt-heart");
  b.innerHTML = HEART;
  const say = () => { b.setAttribute("aria-pressed", String(saved)); b.setAttribute("aria-label", `Save ${what}`); };
  b.type = "button";
  b.addEventListener("click", (e) => { e.stopPropagation(); saved = onToggle(); say(); });
  b.addEventListener("keydown", (e) => e.stopPropagation());
  say();
  return b;
}

// One region, country or city in a list.
export function niceRow(p, { name, where, saved, onSave, onOpen }) {
  const row = openable(el("div", "fi-top-entry nt-row"), onOpen);
  const top = el("div", "nt-top");
  top.append(el("div", "fi-name", name), scoreBar(p));
  row.append(top);
  if (where) row.append(el("div", "fi-location", where));
  const foot = el("div", "nt-foot");
  foot.append(el("div", "fi-date", more(p)), heart(name, saved, onSave));
  row.append(figures(p), foot);
  return row;
}

export function areaRow(name, where, onOpen) {
  const row = openable(el("div", "fi-top-entry nt-row nt-area"), onOpen);
  row.append(el("div", "fi-name", name));
  if (where) row.append(el("div", "fi-location", where));
  return row;
}

// Quiet text buttons in a row; the pressed one is black.
export function choices(label, items, isOn, onPick) {
  const row = el("div", "nt-choices");
  row.setAttribute("role", "group");
  row.setAttribute("aria-label", label);
  for (const [value, text] of items) {
    const b = el("button", "nt-choice", tr(text));
    b.type = "button";
    b.setAttribute("aria-pressed", String(isOn(value)));
    b.addEventListener("click", () => {
      onPick(value);
      for (const [k, [each]] of items.entries()) row.children[k]?.setAttribute("aria-pressed", String(isOn(each))); // other buttons may follow, and none are left where the press drew another page
    });
    row.append(b);
  }
  return row;
}

// ── The top of a city, country or region ──

export function pageHead(p, { name, up, month, saved, onSave, onClose, onStreet, plan }) {
  const view = document.createDocumentFragment();
  if (up || plan) {
    const over = el("div", "nt-top nt-over");
    if (up) over.append(openable(el("div", "fi-link nt-up", up.name), up.go));
    if (plan) over.append(plan);
    view.append(over);
  }
  const title = el("div", "nt-top");
  const h = openable(el("h2", "fi-name", name), onClose);
  h.setAttribute("aria-label", `${name}. Back to the list`);
  title.append(h, heart(name, saved, onSave));
  const now = el("div", "nt-top nt-now");
  now.append(el("div", "fi-date", monthName(month)), scoreBar(p));
  view.append(title, now, figures(p, true));
  if (onStreet) view.append(streetLink("City", onStreet, p));
  return view;
}

// Twelve columns, one a month. Pressing one goes to it.
export function yearBars(year, month, onMonth) {
  const chart = el("div", "nt-year");
  year.forEach((y, m) => {
    const col = el("button", m === month ? "nt-month is-now" : "nt-month");
    col.type = "button";
    col.setAttribute("aria-label", `${monthName(m)}, niceness ${Math.round(y.score)} of 100`);
    col.title = `${monthName(m)}: ${Math.round(y.score)}`;
    const track = el("div", "nt-track"), fill = el("div", "nt-fill");
    fill.style.height = `${Math.max(3, y.score)}%`;
    fill.style.background = rgb(y.color);
    track.append(fill);
    col.append(track, el("div", "nt-letter", monthName(m)[0]));
    col.addEventListener("click", () => onMonth(m));
    chart.append(col);
  });
  return chart;
}

// The same twelve months in numbers.
export function yearTable(year, month, onMonth) {
  const box = el("details", "nt-table");
  box.append(el("summary", "fi-link", tr("Every month in numbers")));
  const table = el("table"), head = el("tr");
  for (const t of ["", "Nice", "Day", "Night", "Sunny", "Wet"]) head.append(el("th", "", tr(t)));
  table.append(head);
  year.forEach((y, m) => {
    const row = openable(el("tr", m === month ? "is-now" : ""), () => onMonth(m));
    const dot = el("i");
    dot.style.background = rgb(y.color);
    const name = el("td", "", monthName(m).slice(0, 3));
    const nice = el("td", "", String(Math.round(y.score)));
    nice.prepend(dot);
    row.append(name, nice, ...[figure(y.day), figure(y.night), Math.round(y.sunny), Math.round(y.wet)].map((t) => el("td", "", String(t))));
    table.append(row);
  });
  box.append(table);
  return box;
}

// ── Charts ──

const SVG = "http://www.w3.org/2000/svg";
const draw = (tag, attrs) => { const n = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
const BLUE = "#257de0", ORANGE = "#f47230", YELLOW = "#f2a600", GREY = "#8d97a5";
const W = 340, H = 62;

// One small chart. Its title row reads out the day under the pointer, or today's.
function plot({ title, series, lo, hi, say, marks = [] }, n) {
  const box = el("div", "nt-plot"), top = el("div", "nt-top"), read = el("div", "nt-read");
  top.append(el("div", "nt-plot-title", title), read);
  const svg = draw("svg", { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "none", "aria-hidden": "true" });
  const x = (k) => ((k + 0.5) / n) * W, y = (v) => H - 1 - ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * (H - 4);
  for (const v of [lo, hi]) svg.append(draw("line", { x1: 0, x2: W, y1: y(v), y2: y(v), class: "nt-grid" }));
  for (const s of series) {
    if (s.kind === "bars") {
      const w = Math.max(1.5, W / n - 2);
      s.values.forEach((v, k) => { if (v != null && v > lo) svg.append(draw("rect", { x: x(k) - w / 2, width: w, y: y(v), height: Math.max(0, y(lo) - y(v)), fill: s.colors?.[k] ?? s.color, rx: Math.min(2, w / 3) })); });
      continue;
    }
    const pts = s.values.map((v, k) => (v == null ? null : `${x(k).toFixed(1)},${y(v).toFixed(1)}`)).filter(Boolean);
    if (s.under) svg.append(draw("polygon", { points: [...pts, ...s.under.map((v, k) => `${x(k).toFixed(1)},${y(v ?? lo).toFixed(1)}`).reverse()].join(" "), fill: s.color, opacity: 0.12 }));
    svg.append(draw("polyline", { points: pts.join(" "), fill: "none", stroke: s.color, class: "nt-line" }));
  }
  const cursor = draw("line", { y1: 0, y2: H, class: "nt-cursor" });
  svg.append(cursor);
  const at = el("div", "nt-scale");
  at.append(el("span", "", marks[1]), el("span", "", marks[0]));
  const frame = el("div", "nt-frame");
  frame.append(svg, at);
  box.append(top, frame);
  return { box, svg, point(k) {
    cursor.setAttribute("x1", x(k));
    cursor.setAttribute("x2", x(k));
    read.replaceChildren(...say(k).map(([text, color]) => {
      const s = el("span", "", text);
      if (color) { const key = el("i"); key.style.background = color; s.prepend(key); }
      return s;
    }));
  } };
}

const SKY = [[[0, 1], "sun", "Clear"], [[2], "part", "Partly cloudy"], [[3], "cloud", "Cloudy"], [[45, 48], "fog", "Fog"], [[71, 73, 75, 77, 85, 86], "snow", "Snow"], [[95, 96, 99], "storm", "Thunder"], [[51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82], "rain", "Rain"]];
const skyOf = (code) => SKY.find(([codes]) => codes.includes(code)) ?? [[], "cloud", ""];
const CLOUD = "M5 14h8.5a3 3 0 0 0 .3-6A4.5 4.5 0 0 0 5.2 8.6a2.75 2.75 0 0 0-.2 5.4z";
const GLYPH = {
  sun: ["M9 5.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z", "M9 1.5v1.7M9 14.8v1.7M1.5 9h1.7M14.8 9h1.7M3.7 3.7l1.2 1.2M13.1 13.1l1.2 1.2M3.7 14.3l1.2-1.2M13.1 4.9l1.2-1.2"],
  part: ["M6 7.5A3 3 0 1 1 11.5 6", "M7 1v1.3M2.2 5.5h1.3M3.5 2.5l.9.9", CLOUD], cloud: [CLOUD], fog: ["M3 6h12M3 9h12M3 12h12"],
  rain: [CLOUD, "M6.5 16l.6-1M9.5 16.8l.6-1M12.5 16l.6-1"], snow: [CLOUD, "M6.5 16.3h.1M9.5 17h.1M12.5 16.3h.1"], storm: [CLOUD, "M9.8 12.5 8 15.3h2.2L8.7 17.8"],
};
function skyRow(codes, dates) {
  const row = el("div", "nt-sky");
  codes.forEach((code, k) => {
    const [, glyph, name] = skyOf(code), cell = el("div");
    cell.title = `${dates[k].toLocaleDateString(locale(), { weekday: "long", month: "long", day: "numeric" })}: ${name}`;
    const svg = draw("svg", { viewBox: "0 0 18 18", role: "img", "aria-label": name });
    for (const d of GLYPH[glyph]) svg.append(draw("path", { d }));
    cell.append(svg);
    row.append(cell);
  });
  return row;
}

const top = (values, step) => Math.max(step, Math.ceil(Math.max(...values.filter((v) => v != null)) / step) * step);
const t = (c) => `${Math.round(shown(c))}°`;

// All the charts of a year or a forecast, read together: one pointer, one day.
// `days` is { sunny, wet, other } a month for the year, or null; `scored` is a score and colour for each day of a forecast.
export function charts(d, { today = 0, year = null, scored = null }) {
  const box = el("div", "nt-charts"), n = d.dates.length;
  box.tabIndex = 0;
  box.setAttribute("role", "group");
  const when = el("div", "nt-when");
  box.append(when);
  const lo = Math.floor(Math.min(...d.min.map(shown)) / 10) * 10, hi = Math.ceil(Math.max(...d.max.map(shown)) / 10) * 10;
  const plots = [];
  if (scored) {
    plots.push(plot({ title: "Niceness", series: [{ kind: "bars", values: scored.map((s) => s.score), colors: scored.map((s) => rgb(s.color)) }], lo: 0, hi: 100, marks: ["0", "100"], say: (k) => [[`${Math.round(scored[k].score)} of 100`]] }, n));
  }
  plots.push(
    plot({ title: tr("Temperature"), lo, hi, marks: [`${lo}°`, `${hi}°`], series: [{ color: ORANGE, values: d.max.map(shown), under: d.min.map(shown) }, { color: BLUE, values: d.min.map(shown) }], say: (k) => [[`Day ${t(d.max[k])}`, ORANGE], [`Night ${t(d.min[k])}`, BLUE]] }, n),
    (() => { const m = top(d.rain, 5); return plot({ title: d.step > 1 ? "Rain a day" : "Rain", lo: 0, hi: m, marks: ["0", wetness(m)], series: [{ kind: "bars", color: BLUE, values: d.rain }], say: (k) => [[wetness(d.rain[k])]] }, n); })(),
    plot({ title: "Sunshine", lo: 0, hi: top(d.light, 4), marks: ["0", `${top(d.light, 4)} h`], series: [{ color: GREY, values: d.light }, { color: YELLOW, values: d.sun, under: d.sun.map(() => 0) }], say: (k) => [[`Sun ${d.sun[k].toFixed(1)} h`, YELLOW], [`Daylight ${d.light[k].toFixed(1)} h`, GREY]] }, n),
    plot({ title: "Cloud", lo: 0, hi: 100, marks: ["0", "100%"], series: [{ color: BLUE, values: d.cloud }], say: (k) => [[`${Math.round(d.cloud[k])}%`]] }, n),
    plot({ title: "Humidity", lo: 0, hi: 100, marks: ["0", "100%"], series: [{ color: BLUE, values: d.humidity }], say: (k) => [[`${Math.round(d.humidity[k])}%`]] }, n),
    (() => { const m = top(d.wind, 20); return plot({ title: "Strongest wind", lo: 0, hi: m, marks: ["0", speed(m)], series: [{ color: BLUE, values: d.wind }], say: (k) => [[speed(d.wind[k])]] }, n); })(),
  );
  if (d.code) box.append(el("div", "nt-plot-title", "Conditions"), skyRow(d.code, d.dates));
  if (year) box.append(conditions(year));
  box.append(...plots.map((p) => p.box));

  const say = d.step > 1 ? { month: "long", day: "numeric" } : { weekday: "long", month: "long", day: "numeric" };
  let at = -1;
  const point = (k) => {
    if (k === at) return;
    at = k;
    when.textContent = `${d.step > 1 ? "Around " : ""}${d.dates[k].toLocaleDateString(locale(), say)}`;
    for (const p of plots) p.point(k);
  };
  const follow = (e) => {
    const r = plots[0].svg.getBoundingClientRect();
    point(Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left) / r.width) * n))));
  };
  box.addEventListener("pointermove", follow);
  box.addEventListener("pointerdown", follow);
  box.addEventListener("pointerleave", () => point(today));
  box.addEventListener("keydown", (e) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!by) return;
    e.preventDefault();
    e.stopPropagation();
    point(Math.max(0, Math.min(n - 1, at + by)));
  });
  box.setAttribute("aria-label", d.step > 1 ? "The usual year. Arrow keys move through it." : "The forecast. Arrow keys move through the days.");
  point(today);
  return box;
}

// Sunny, wet and other days of each month, stacked.
function conditions(year) {
  const box = el("div", "nt-plot"), top = el("div", "nt-top"), key = el("div", "nt-read");
  for (const [text, color] of [["Sunny", YELLOW], ["In between", "#b9c1cc"], ["Wet", BLUE]]) {
    const s = el("span", "", tr(text)), i = el("i");
    i.style.background = color;
    s.prepend(i);
    key.append(s);
  }
  top.append(el("div", "nt-plot-title", tr("Days a month")), key);
  const cols = el("div", "nt-stack");
  year.forEach((y, m) => {
    const col = el("div"), sunny = Math.round(y.sunny), wet = Math.round(y.wet);
    col.title = `${monthName(m)}: ${sunny} sunny, ${30 - sunny - wet} in between, ${wet} wet`;
    for (const [v, color] of [[wet, BLUE], [30 - sunny - wet, "#b9c1cc"], [sunny, YELLOW]]) {
      if (v <= 0) continue;
      const part = el("i");
      part.style.flexGrow = v;
      part.style.background = color;
      col.append(part);
    }
    cols.append(col);
  });
  box.append(top, cols);
  return box;
}

// ── Preferences ──

const PROFILE = [["cold", "Too cold", "#0a84ff"], ["night", "Nice night", "#c98f00"], ["day", "Nice day", "#c98f00"], ["hot", "Too hot", "#ff3b30"]];

export function prefsView(state, { onChange, onReset, onClose }) {
  const view = document.createDocumentFragment();
  const title = openable(el("h2", "fi-name", "Preferences"), onClose);
  view.append(title);
  view.append(heading("Units"), choices("Units", SYSTEMS, (u) => units() === u, (u) => { setUnits(u); onChange("unit"); labels(); }));

  view.append(heading("What feels right"));
  const track = el("div", "nt-profile"), base = el("div", "nt-profile-track"), tags = el("div", "nt-tags");
  track.append(base);
  const inputs = PROFILE.map(([key, label, color]) => {
    const input = Object.assign(el("input"), { type: "range", min: 30, max: 110, step: 1 });
    input.style.setProperty("--thumb", color);
    input.setAttribute("aria-label", label);
    input.addEventListener("input", () => {
      const k = PROFILE.findIndex(([x]) => x === key), all = inputs.map((i) => Number(i.value));
      all[k] = Math.max(k ? all[k - 1] + 1 : 30, Math.min(k < 3 ? all[k + 1] - 1 : 110, all[k]));
      input.value = all[k];
      state.prefs[key] = all[k];
      labels();
      onChange("prefs");
    });
    track.append(input);
    return input;
  });
  view.append(track, tags);

  view.append(heading("What matters more"));
  const weight = Object.assign(el("input", "nt-weight"), { type: "range", min: 0, max: 100, step: 1 });
  weight.setAttribute("aria-label", "How much temperature matters, against sun and rain");
  weight.addEventListener("input", () => { state.prefs.weight = 100 - Number(weight.value); labels(); onChange("prefs"); });
  const ends = el("div", "nt-ends");
  view.append(weight, ends);
  const fine = el("details", "nt-factors"), controls = [];
  fine.append(el("summary", "", "Fine-tune daily forecasts"),
    el("p", "fi-date", "These settings change daily scores. Monthly averages use the balance above."));
  for (const [key, name] of Object.entries(forecastFactors)) {
    const label = el("label"), value = el("span");
    const slider = Object.assign(el("input", "nt-weight"), {type:"range", min:0, max:2, step:0.1});
    slider.addEventListener("input", () => {
      state.prefs.factors = {...state.prefs.factors, [key]:Number(slider.value)};
      labels();
      onChange("prefs");
    });
    controls.push(() => {
      slider.value = state.prefs.factors?.[key] ?? 1;
      value.textContent = name + " · " + Math.round(100 * slider.value) + "%";
    });
    label.append(value,slider);
    fine.append(label);
  }
  view.append(fine);

  function labels() {
    PROFILE.forEach(([key], k) => { inputs[k].value = state.prefs[key]; });
    controls.forEach(refresh => refresh());
    weight.value = 100 - state.prefs.weight;
    const at = (f) => `${((f - 30) / 80) * 100}%`, { cold, night, day, hot } = state.prefs;
    base.style.background = `linear-gradient(90deg, #0a84ff ${at(cold)}, #ffba00 ${at(night)}, #ffba00 ${at(day)}, #ff3b30 ${at(hot)})`;
    tags.replaceChildren(...PROFILE.map(([key, label]) => { const s = el("div", "", label); s.append(el("b", "", degrees(state.prefs[key]))); return s; }));
    ends.replaceChildren(el("span", "", "Temperature"), el("span", "", `${state.prefs.weight} / ${100 - state.prefs.weight}`), el("span", "", "Sun and rain"));
  }
  labels();
  const reset = el("button", "fi-link fi-street", "Back to the standard");
  reset.type = "button";
  reset.addEventListener("click", () => { onReset(); labels(); });
  view.append(reset);

  view.append(heading("Globe"), choices("Globe", [[false, "Wireframe"], [true, "Solid"]], (k) => state.solid === k, (k) => { state.solid = k; onChange("globe"); }));
  view.append(heading("Which cities"), choices("Which cities", [[false, "Large ones"], [true, "Small places too"]], (k) => state.every === k, (k) => { state.every = k; onChange("globe"); }),
    el("div", "fi-date", "Large means over 200,000 people, or 100,000 in the United States. A country's largest city always counts."));
  view.append(heading("On the globe"), choices("On the globe", [["lines", "Borders"], ["fill", "Country colour"], ["dots", "Cities"], ["alone", "Only the open country"]], (k) => state[k], (k) => { state[k] = !state[k]; onChange("globe"); }));
  const names = el("a", "fi-link", "GeoNames");
  Object.assign(names, { href: "https://www.geonames.org", target: "_blank", rel: "noopener" });
  const credit = el("div", "fi-date", "City and region names from ");
  credit.append(names, ".");
  view.append(credit);
  return view;
}
