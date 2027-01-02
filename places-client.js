// Small World 2027 · Places Client (SW-04)
// Unified frontend client + mountable Swiss-porcelain Anywhere & Nearest drawer.
// Safe by default: connects to /api/places/{anywhere,nearest,resolve} and /api/quota/status
// (strict open-only $0.00 default unless guarded Pro-tier Google Places is explicitly enabled).

import { lookups, reach } from "./lookups.js?v=2028.51";

export const CURATED_NEAREST_GROUPS = [
  { id: "culture", label: "Art & Museums", types: ["art_museum", "museum", "art_gallery", "sculpture"] },
  { id: "stage", label: "Opera & Stage", types: ["opera_house", "performing_arts_theater", "concert_hall", "amphitheatre"] },
  { id: "landmarks", label: "Architecture & Landmarks", types: ["historical_landmark", "cultural_landmark", "monument", "castle"] },
  { id: "gardens", label: "Gardens & Parks", types: ["botanical_garden", "park", "national_park", "garden"] },
  { id: "books", label: "Libraries & Books", types: ["library", "book_store", "university"] },
  { id: "views", label: "Views & Observatories", types: ["observation_deck", "planetarium", "aquarium"] },
  { id: "cafes", label: "Cafés & Bakeries", types: ["coffee_shop", "cafe", "tea_house", "bakery"] },
  { id: "dining", label: "Markets & Dining", types: ["market", "farmers_market", "restaurant", "ramen_restaurant"] },
  { id: "sacred", label: "Temples & Cathedrals", types: ["church", "mosque", "synagogue", "hindu_temple", "buddhist_temple"] },
  { id: "wellness", label: "Baths & Wellness", types: ["public_bath", "spa", "wellness_center", "sauna"] },
  { id: "metro", label: "Metro & Rail", types: ["subway_station", "light_rail_station", "tram_stop", "train_station"] },
  { id: "bus-harbor", label: "Buses & Ferries", types: ["bus_station", "bus_stop", "ferry_terminal", "marina"] },
];

export const ANYWHERE_EXAMPLES = [
  "opera_house in Paris",
  "art_museum in Kyoto",
  "botanical_garden in Singapore",
  "historic_landmark in Rome",
  "library in New York",
  "performing_arts_theater in London",
];

export async function resolvePlace(query) {
  const q = String(query || "").trim();
  if (!q) return null;
  const resp = await reach(`/api/places/resolve?q=${encodeURIComponent(q)}`);
  if (!resp.ok) throw new Error(`Resolve failed (${resp.status})`);
  const data = await resp.json();
  return data.found ? data.location : null;
}

export async function searchAnywhere(query, { openOnly = false } = {}) {
  const q = String(query || "").trim();
  if (!q) return { query: "", anchor: null, count: 0, results: [] };
  const params = new URLSearchParams({ q });
  if (openOnly) params.set("openOnly", "1");
  const resp = await reach(`/api/places/anywhere?${params}`);
  if (!resp.ok) throw new Error(`Anywhere query failed (${resp.status})`);
  return resp.json();
}

export async function queryNearest({ lat, lng, types = [], radiusMeters = 15000, openOnly = false } = {}) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    throw new Error("Valid lat and lng required for queryNearest");
  }
  const params = new URLSearchParams({
    lat: String(lat),
    lng: String(lng),
    radius: String(radiusMeters),
  });
  if (types.length) params.set("types", types.join(","));
  if (openOnly) params.set("openOnly", "1");
  const resp = await reach(`/api/places/nearest?${params}`);
  if (!resp.ok) throw new Error(`Nearest query failed (${resp.status})`);
  return resp.json();
}

export async function fetchQuotaStatus() {
  const resp = await reach(`/api/quota/status`);
  if (!resp.ok) throw new Error(`Quota check failed (${resp.status})`);
  return resp.json();
}

export function formatDistance(meters) {
  if (!Number.isFinite(meters)) return "";
  if (meters < 950) return `${Math.max(10, Math.round(meters / 10) * 10)}\u00a0m`;
  return `${(meters / 1000).toFixed(1)}\u00a0km`;
}

export function formatSourceBadge(source) {
  const map = {
    "nearest-snapshot": "NYC Snapshot",
    "open-gwiki": "Open · Wiki/Wikidata",
    "open-atlas-obscura": "Open · Atlas Obscura",
    "open-wikipedia-live": "Open · Wikipedia Geo",
    "open-cities-1000": "Open · World Cities",
    "open-nominatim": "Open · OpenStreetMap",
    "google-disk-cache": "Cached · Places Pro",
    "google-places-pro": "Guarded · Places Pro",
  };
  return map[source] || source || "Open Data";
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

/**
 * Mounts an interactive Anywhere + Nearest panel inside `container`.
 * Safe DOM construction (textContent only for untrusted strings).
 */
export function mountPlacesDrawer(container, {
  initialAnchor = { lat: 48.8566, lng: 2.3522, name: "Paris, France" },
  onSelectPlace = () => {},
  onOpen3DCity = () => {},
} = {}) {
  let mode = "nearest"; // "nearest" | "anywhere"
  let groupIdx = 0;
  let anchor = { ...initialAnchor };
  let activeResults = [];

  const root = el("section", "sw-places-drawer");
  const tabs = el("div", "sw-places-tabs");
  const tabNearest = el("button", "sw-places-tab is-active", "Nearest");
  const tabAnywhere = el("button", "sw-places-tab", "Places");
  const quotaBadge = el("span", "sw-places-quota", "Open · $0.00");
  tabs.append(tabNearest, tabAnywhere, quotaBadge);

  const controls = el("div", "sw-places-controls");
  const list = el("div", "sw-places-list");
  const statusLine = el("div", "sw-places-status", "");
  root.append(tabs, controls, statusLine, list);
  container.replaceChildren(root);

  fetchQuotaStatus()
    .then((q) => {
      const spend = q?.budget?.todayOverageUsd ?? 0;
      quotaBadge.textContent = q?.googlePlacesEnabled
        ? `Guarded Pro · $${spend.toFixed(2)}`
        : `Open Stack · $${spend.toFixed(2)}`;
      quotaBadge.title = `${q?.places?.gwikiScannedCities || 0} gwiki cities · ${q?.places?.atlasObscuraPlaces || 0} Atlas Obscura POIs · grid ${q?.places?.gridCellMeters || 555}m`;
    })
    .catch(() => {});

  function renderResults(items) {
    activeResults = items;
    list.replaceChildren();
    if (!items.length) {
      list.append(el("div", "sw-places-empty", "No matching places found in this radius."));
      return;
    }
    for (const item of items) {
      const card = el("div", "sw-place-card");
      const top = el("div", "sw-place-top");
      const titleBtn = el("button", "sw-place-title", item.name);
      titleBtn.type = "button";
      titleBtn.addEventListener("click", () => onSelectPlace(item));

      const dist = el("span", "sw-place-dist", formatDistance(item.distanceMeters));
      top.append(titleBtn, dist);

      const metaParts = [
        item.type ? item.type.replace(/_/g, " ") : null,
        item.city || item.address || null,
        formatSourceBadge(item.source),
      ].filter(Boolean);
      const meta = el("div", "sw-place-meta", metaParts.join(" · "));

      const actions = el("div", "sw-place-actions");
      const cityBtn = el("button", "sw-place-btn", "3D Building");
      cityBtn.type = "button";
      cityBtn.addEventListener("click", () => onOpen3DCity(item));

      const pinBtn = el("button", "sw-place-btn sw-place-btn-ghost", "Nearest Here");
      pinBtn.type = "button";
      pinBtn.addEventListener("click", () => {
        setAnchor({ lat: item.lat, lng: item.lng, name: item.name, city: item.city, country: item.country });
      });

      actions.append(cityBtn, pinBtn);
      card.append(top, meta);
      if (item.photoUrl) {
        const img = document.createElement("img");
        img.src = item.photoUrl.startsWith("/") ? `${lookups}${item.photoUrl}` : item.photoUrl;
        img.alt = item.name;
        img.loading = "lazy";
        img.style.cssText = "width:100%;height:110px;object-fit:cover;border-radius:7px;margin-bottom:6px;background:#e4e8ef;";
        img.addEventListener("error", () => img.remove());
        card.append(img);
      }
      if (item.summary) card.append(el("div", "sw-place-summary", item.summary));
      card.append(actions);
      list.append(card);
    }
  }

  async function runNearest() {
    const grp = CURATED_NEAREST_GROUPS[groupIdx];
    statusLine.textContent = `Scanning ${grp.label.toLowerCase()} near ${anchor.name || `${anchor.lat.toFixed(3)}, ${anchor.lng.toFixed(3)}`}…`;
    try {
      const res = await queryNearest({ lat: anchor.lat, lng: anchor.lng, types: grp.types, radiusMeters: 18000 });
      const items = Array.isArray(res.items)
        ? res.items
        : Array.isArray(res.results)
          ? res.results
          : Object.values(res.results || {});
      statusLine.textContent = `${items.length} ${grp.label.toLowerCase()} · cell ${res.cell?.key || res.origin?.gridKey || ""}`;
      renderResults(items);
    } catch (err) {
      statusLine.textContent = `Nearest error: ${err.message}`;
    }
  }

  async function runAnywhere(q) {
    if (!q.trim()) return;
    statusLine.textContent = `Searching "${q}"…`;
    try {
      const res = await searchAnywhere(q);
      const resolvedAnchor = res.anchor || res.location;
      if (resolvedAnchor) {
        anchor = {
          lat: resolvedAnchor.lat,
          lng: resolvedAnchor.lng,
          name: [resolvedAnchor.name, resolvedAnchor.country].filter(Boolean).join(", "),
        };
      }
      const items = Array.isArray(res.results) ? res.results : [];
      statusLine.textContent = resolvedAnchor
        ? `${items.length} places near ${anchor.name}`
        : `${items.length} places`;
      renderResults(items);
      if (items[0]) onSelectPlace(items[0], { anchor: resolvedAnchor, listOnly: true });
    } catch (err) {
      statusLine.textContent = `Anywhere error: ${err.message}`;
    }
  }

  function renderControls() {
    controls.replaceChildren();
    tabNearest.classList.toggle("is-active", mode === "nearest");
    tabAnywhere.classList.toggle("is-active", mode === "anywhere");

    if (mode === "nearest") {
      const anchorRow = el("div", "sw-places-anchor-row");
      const anchorLabel = el("span", "sw-places-anchor-name", anchor.name || `${anchor.lat.toFixed(3)}, ${anchor.lng.toFixed(3)}`);
      const gpsBtn = el("button", "sw-place-btn sw-place-btn-ghost", "GPS");
      gpsBtn.type = "button";
      gpsBtn.title = "Use current browser location";
      gpsBtn.addEventListener("click", () => {
        if (!navigator.geolocation) return;
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            setAnchor({
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              name: "Current Location",
            });
          },
          (err) => { statusLine.textContent = `Location unavailable: ${err.message}`; },
          { enableHighAccuracy: false, timeout: 6000 }
        );
      });
      anchorRow.append(anchorLabel, gpsBtn);

      const stepper = el("div", "sw-places-stepper");
      const prevBtn = el("button", "sw-step-btn", "‹");
      prevBtn.type = "button";
      prevBtn.setAttribute("aria-label", "Previous place category");
      const catTitle = el("span", "sw-step-title", CURATED_NEAREST_GROUPS[groupIdx].label);
      const nextBtn = el("button", "sw-step-btn", "›");
      nextBtn.type = "button";
      nextBtn.setAttribute("aria-label", "Next place category");

      prevBtn.addEventListener("click", () => {
        groupIdx = (groupIdx - 1 + CURATED_NEAREST_GROUPS.length) % CURATED_NEAREST_GROUPS.length;
        catTitle.textContent = CURATED_NEAREST_GROUPS[groupIdx].label;
        runNearest();
      });
      nextBtn.addEventListener("click", () => {
        groupIdx = (groupIdx + 1) % CURATED_NEAREST_GROUPS.length;
        catTitle.textContent = CURATED_NEAREST_GROUPS[groupIdx].label;
        runNearest();
      });
      stepper.append(prevBtn, catTitle, nextBtn);
      controls.append(anchorRow, stepper);
      runNearest();
    } else {
      const form = el("form", "sw-anywhere-form");
      const input = el("input", "sw-anywhere-input");
      input.type = "text";
      input.placeholder = "opera_house in Paris, art_museum in Kyoto…";
      input.value = ANYWHERE_EXAMPLES[0];
      const goBtn = el("button", "sw-place-btn", "Find");
      goBtn.type = "submit";
      form.append(input, goBtn);
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        runAnywhere(input.value);
      });

      const chips = el("div", "sw-anywhere-chips");
      for (const sample of ANYWHERE_EXAMPLES) {
        const chip = el("button", "sw-chip", sample.replace(/_/g, " "));
        chip.type = "button";
        chip.addEventListener("click", () => {
          input.value = sample;
          runAnywhere(sample);
        });
        chips.append(chip);
      }
      controls.append(form, chips);
      runAnywhere(input.value);
    }
  }

  tabNearest.addEventListener("click", () => { mode = "nearest"; renderControls(); });
  tabAnywhere.addEventListener("click", () => { mode = "anywhere"; renderControls(); });

  function setAnchor(nextAnchor) {
    if (!nextAnchor || !Number.isFinite(nextAnchor.lat) || !Number.isFinite(nextAnchor.lng)) return;
    anchor = { ...nextAnchor };
    mode = "nearest";
    renderControls();
  }

  renderControls();

  return {
    setAnchor,
    setMode(nextMode) {
      if (nextMode === "nearest" || nextMode === "anywhere") {
        mode = nextMode;
        renderControls();
      }
    },
    getResults: () => activeResults.slice(),
  };
}
