// Browser-side Acclaimed Places & Place-Lists Authority Helper (zero dependencies, static-host safe)
// Enriches live or static Places searches with Small World's compiled Acclaimed Places index
// (metarankings + 37 open registers + Wikidata CC0 + 8 connoisseur domain shards) and surfaces
// per-kind field-standard lists & honest coverage gaps from `data/place-lists-meta.json`.

import { rankPlaceWorth } from "./place-rank.js?v=2028.03";

let acclaimedPromise = null;
let listsMetaPromise = null;

function fold(s) {
  return String(s || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^a-z0-9\u00c0-\uffff]+/gu, " ")
    .trim();
}

const STOP = new Set(["the", "of", "at", "in", "and", "&", "la", "le", "les", "el", "de", "del", "du", "des", "restaurant", "ristorante", "restaurante", "hotel"]);

function nameSim(a, b) {
  const na = fold(a);
  const nb = fold(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  if (na.replace(/^the /, "") === nb.replace(/^the /, "")) return 0.98;
  const ta = new Set(na.split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w)));
  const tb = new Set(nb.split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w)));
  if (!ta.size || !tb.size) return 0;
  let inter = 0;
  for (const w of ta) if (tb.has(w)) inter++;
  return (2 * inter) / (ta.size + tb.size);
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

const ALSO_TYPE_MATCH = {
  restaurant: new Set(["restaurant", "fine_dining_restaurant", "pizza_restaurant", "ramen_restaurant", "sushi_restaurant", "diner", "food_court"]),
  bar: new Set(["bar", "cocktail_bar", "wine_bar", "pub"]),
  cafe: new Set(["cafe", "coffee_shop", "coffee_roastery", "tea_house"]),
  coffee_shop: new Set(["coffee_shop", "coffee_roastery", "cafe"]),
  bakery: new Set(["bakery", "pastry_shop"]),
  hotel: new Set(["hotel", "resort_hotel", "budget_japanese_inn"]),
  museum: new Set(["museum", "art_museum", "history_museum"]),
  park: new Set(["park", "national_park", "nature_preserve", "garden", "botanical_garden"]),
  garden: new Set(["garden", "botanical_garden"]),
  public_bath: new Set(["public_bath", "spa"]),
  historical_landmark: new Set(["historical_landmark", "cultural_landmark", "monument", "castle"]),
  cultural_landmark: new Set(["cultural_landmark", "historical_landmark", "monument"]),
};

function matchesRequestedType(recType, requestedType) {
  if (!requestedType) return true;
  if (recType === requestedType) return true;
  return Boolean(ALSO_TYPE_MATCH[requestedType]?.has(recType));
}

function prettyKind(type) {
  return String(type || "place")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function loadAcclaimedIndex() {
  if (acclaimedPromise) return acclaimedPromise;
  acclaimedPromise = fetch("./data/acclaimed-places.json?v=2027.96")
    .then((r) => (r.ok ? r.json() : null))
    .then((doc) => {
      if (!doc || !Array.isArray(doc.places)) return null;
      const lists = doc.lists || [];
      const byId = new Map();
      const grid = new Map();
      const all = [];
      const cellKey = (la, lo) => `${Math.floor(la)},${Math.floor(lo)}`;

      for (const row of doc.places) {
        const [id, name, city, country, lat, lng, type, subkind, authorityScore, badge, metaRank, rawAccs, local] = row;
        const accolades = (rawAccs || []).map(([li, rk]) => {
          const meta = lists[li] || [];
          return {
            listId: meta[0] || "acclaimed",
            label: meta[1] || "Acclaimed",
            ...(rk ? { rank: rk } : {}),
            ...(meta[2] ? { url: meta[2] } : {}),
            standing: meta[3] ? "standard" : "respected",
          };
        });
        const item = {
          id,
          name,
          ...(local ? { local } : {}),
          city,
          country,
          lat,
          lng,
          type,
          kind: prettyKind(type),
          ...(subkind ? { subkind } : {}),
          authorityScore,
          badge,
          ...(metaRank ? { metaRank } : {}),
          accolades,
          searchText: fold(`${name} ${local || ""} ${city} ${country} ${type.replace(/_/g, " ")} ${(subkind || "").replace(/_/g, " ")} ${badge} ${accolades.map((a) => a.label).join(" ")}`),
        };
        all.push(item);
        byId.set(id, item);
        const ck = cellKey(lat, lng);
        if (!grid.has(ck)) grid.set(ck, []);
        grid.get(ck).push(item);
      }

      return {
        all,
        byId,
        near(lat, lng, ring = 1) {
          const rLat = Math.floor(lat);
          const rLng = Math.floor(lng);
          const out = [];
          for (let a = -ring; a <= ring; a++) {
            for (let b = -ring; b <= ring; b++) {
              const cell = grid.get(`${rLat + a},${rLng + b}`);
              if (cell) out.push(...cell);
            }
          }
          return out;
        },
      };
    })
    .catch(() => {
      acclaimedPromise = null;
      return null;
    });
  return acclaimedPromise;
}

export function loadPlaceListsMeta() {
  if (listsMetaPromise) return listsMetaPromise;
  listsMetaPromise = fetch("./data/place-lists-meta.json?v=2027.96")
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => {
      listsMetaPromise = null;
      return null;
    });
  return listsMetaPromise;
}

export async function listsForKind(type, subkind = null) {
  const doc = await loadPlaceListsMeta();
  if (!doc) return { lists: [], gap: null };
  const subUnder = subkind ? String(subkind).replace(/\s+/g, "_") : null;
  const subSpace = subkind ? String(subkind).replace(/_/g, " ") : null;
  const key =
    (subUnder && doc.byKind?.[subUnder] && subUnder) ||
    (subSpace && doc.byKind?.[subSpace] && subSpace) ||
    type;
  const idxs = doc.byKind?.[key] || doc.byKind?.[type] || [];
  const lists = idxs.slice(0, 5).map((i) => {
    const [name, publisher, url, scope, standing, ranked, isOpen] = doc.lists[i] || [];
    return { name, publisher, url, scope, standing, ranked, isOpen };
  }).filter((x) => x.name);
  const gap = (subUnder && doc.gaps?.[subUnder]) || (subSpace && doc.gaps?.[subSpace]) || doc.gaps?.[type] || null;
  return { lists, gap };
}

export async function matchAcclaimedClient(place) {
  if (!place || !Number.isFinite(Number(place.lat)) || !Number.isFinite(Number(place.lng))) return null;
  const idx = await loadAcclaimedIndex();
  if (!idx) return null;
  if (place.id && idx.byId.has(place.id)) return idx.byId.get(place.id);

  let best = null;
  let bestScore = 0;
  for (const cand of idx.near(Number(place.lat), Number(place.lng), 1)) {
    const km = haversineKm(Number(place.lat), Number(place.lng), cand.lat, cand.lng);
    if (km > 1.2) continue;
    const sim = Math.max(
      nameSim(place.name, cand.name),
      place.local && cand.local ? nameSim(place.local, cand.local) : 0,
      place.local ? nameSim(place.local, cand.name) : 0
    );
    if (sim < (km < 0.12 ? 0.74 : 0.85)) continue;
    const s = sim * 2 - km;
    if (s > bestScore) {
      bestScore = s;
      best = cand;
    }
  }
  return best;
}

const WIDE_RADIUS_TYPES = new Set([
  "golf_course", "ski_resort", "national_park", "nature_preserve",
  "beach", "roller_coaster", "mountain_peak", "public_bath", "fine_dining_restaurant",
]);

export async function mergeAcclaimedNear(places = [], origin = null, { type = null, q = null, subkind = null, limit = 20 } = {}) {
  const idx = await loadAcclaimedIndex();
  if (!idx) return places;

  const qFold = q ? fold(q) : "";
  const subFold = subkind ? fold(subkind.replace(/_/g, " ")) : "";

  // 1. Attach accolades/worth to any incoming open-places items
  const enriched = places.map((p) => {
    if (p.accolades?.length && p.worth) return p;
    let hit = p.id && idx.byId.has(p.id) ? idx.byId.get(p.id) : null;
    if (!hit && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng))) {
      for (const cand of idx.near(Number(p.lat), Number(p.lng), 1)) {
        const km = haversineKm(Number(p.lat), Number(p.lng), cand.lat, cand.lng);
        if (km <= 0.45 && nameSim(p.name, cand.name) >= (km < 0.1 ? 0.74 : 0.85)) {
          hit = cand;
          break;
        }
      }
    }
    if (!hit) return p;
    const merged = {
      ...p,
      ...(hit.local && !p.local ? { local: hit.local } : {}),
      ...(hit.subkind && !p.subkind ? { subkind: hit.subkind } : {}),
      badge: p.badge || hit.badge,
      authorityScore: Math.max(Number(p.authorityScore || 0), hit.authorityScore),
      ...(hit.metaRank && !p.metaRank ? { metaRank: hit.metaRank } : {}),
      accolades: p.accolades?.length ? p.accolades : hit.accolades,
    };
    merged.worth = rankPlaceWorth(merged);
    return merged;
  });

  // 2. Inject nearby acclaimed places missing from the first open-places tile pass
  if (origin && Number.isFinite(Number(origin.lat)) && Number.isFinite(Number(origin.lng)) && (type || qFold || subFold)) {
    const oLat = Number(origin.lat);
    const oLng = Number(origin.lng);
    const maxKm = WIDE_RADIUS_TYPES.has(type) ? 48 : 28;
    const hasAlready = (la, lo, nm) =>
      enriched.some((x) => haversineKm(Number(x.lat), Number(x.lng), la, lo) < 0.35 && nameSim(x.name, nm) >= 0.72);

    for (const cand of idx.near(oLat, oLng, 1)) {
      const km = haversineKm(oLat, oLng, cand.lat, cand.lng);
      if (km > maxKm) continue;
      if (type && !matchesRequestedType(cand.type, type)) continue;
      if (subFold && fold(cand.subkind || "") !== subFold && !cand.searchText.includes(subFold)) continue;
      if (qFold && !cand.searchText.includes(qFold)) continue;
      if (hasAlready(cand.lat, cand.lng, cand.name)) continue;

      const injected = {
        id: cand.id,
        name: cand.name,
        ...(cand.local ? { local: cand.local } : {}),
        type: type || cand.type,
        kind: prettyKind(type || cand.type),
        lat: cand.lat,
        lng: cand.lng,
        km: Number(km.toFixed(2)),
        address: [cand.city, cand.country].filter(Boolean).join(", "),
        city: cand.city,
        country: cand.country,
        source: "OpenStreetMap",
        badge: cand.badge,
        authorityScore: cand.authorityScore,
        ...(cand.metaRank ? { metaRank: cand.metaRank } : {}),
        ...(cand.subkind ? { subkind: cand.subkind } : {}),
        accolades: cand.accolades,
      };
      injected.worth = rankPlaceWorth(injected);
      enriched.push(injected);
    }
  }

  const distPenalty = (km) => (km <= 10 ? km * 0.85 : 8.5 + (km - 10) * 1.65);
  enriched.sort((a, b) => {
    const wa = (a.worth?.score ?? rankPlaceWorth(a).score) - distPenalty(Number(a.km ?? 0));
    const wb = (b.worth?.score ?? rankPlaceWorth(b).score) - distPenalty(Number(b.km ?? 0));
    return wb - wa;
  });

  return enriched.slice(0, limit);
}

export async function searchAcclaimedWorldwide(query, { type = null, subkind = null, limit = 30 } = {}) {
  const idx = await loadAcclaimedIndex();
  if (!idx) return [];
  const words = fold(query).split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w));
  const subFold = subkind ? fold(subkind.replace(/_/g, " ")) : "";

  const hits = [];
  for (const cand of idx.all) {
    if (type && !matchesRequestedType(cand.type, type)) continue;
    if (subFold && fold(cand.subkind || "") !== subFold && !cand.searchText.includes(subFold)) continue;
    if (!type && !subFold && words.length && !words.every((w) => cand.searchText.includes(w))) continue;
    hits.push({
      id: cand.id,
      name: cand.name,
      ...(cand.local ? { local: cand.local } : {}),
      type: cand.type,
      kind: cand.kind,
      lat: cand.lat,
      lng: cand.lng,
      km: null,
      city: [cand.city, cand.country].filter(Boolean).join(", "),
      badge: cand.badge,
      authorityScore: cand.authorityScore,
      ...(cand.metaRank ? { metaRank: cand.metaRank } : {}),
      ...(cand.subkind ? { subkind: cand.subkind } : {}),
      accolades: cand.accolades,
      credit: cand.accolades[0]?.url ? { label: cand.accolades[0].label, href: cand.accolades[0].url } : null,
    });
    if (hits.length >= limit) break;
  }
  return hits;
}
