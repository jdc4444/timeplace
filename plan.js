// Pure trip-planning module (no DOM, no outside services, no prices).
// Stops in -> legs (with honest estimated travel times & sources), per-stop
// weather (forecast within 15 days, usual climate otherwise), and overlapping
// 2027 events out.
import { dayIndex, isoDay, DAYS, LAST } from "./calendar.js?v=2027.25";
import { dayRankScore } from "./event-rank.js?v=2027.25";
import { dayLength, dayScore, niceness, nicenessColor, STANDARD } from "./nicetime.js?v=2027.92";

const EARTH_KM = 6371;
const toRad = (deg) => (deg * Math.PI) / 180;

export function kmBetween(a, b) {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const la1 = toRad(a.lat);
  const la2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

// Curated high-speed rail (250-350 km/h) and fast-ferry terminal pairs where dedicated
// fixed infrastructure differs sharply from generic highway or flight formulas.
// Matched within 35 km of both endpoints so city centroids and stations resolve identically.
export const FAST_CORRIDORS = [
  { a: ["Tokyo", 35.68, 139.76], b: ["Kyoto", 34.99, 135.76], mode: "train", minutes: 135, operator: "JR Tokaido Shinkansen", source: "https://global.jr-central.co.jp/" },
  { a: ["Tokyo", 35.68, 139.76], b: ["Osaka", 34.70, 135.50], mode: "train", minutes: 150, operator: "JR Tokaido Shinkansen", source: "https://global.jr-central.co.jp/" },
  { a: ["Tokyo", 35.68, 139.76], b: ["Kanazawa", 36.58, 136.65], mode: "train", minutes: 150, operator: "JR Hokuriku Shinkansen", source: "https://www.jreast.co.jp/" },
  { a: ["Tokyo", 35.68, 139.76], b: ["Sendai", 38.26, 140.88], mode: "train", minutes: 95, operator: "JR Tohoku Shinkansen", source: "https://www.jreast.co.jp/" },
  { a: ["Osaka", 34.70, 135.50], b: ["Fukuoka", 33.59, 130.42], mode: "train", minutes: 150, operator: "JR Sanyo Shinkansen", source: "https://www.westjr.co.jp/" },
  { a: ["Paris", 48.86, 2.35], b: ["London", 51.51, -0.13], mode: "train", minutes: 137, operator: "Eurostar", source: "https://www.eurostar.com/" },
  { a: ["Paris", 48.86, 2.35], b: ["Brussels", 50.85, 4.35], mode: "train", minutes: 82, operator: "Eurostar", source: "https://www.eurostar.com/" },
  { a: ["Paris", 48.86, 2.35], b: ["Amsterdam", 52.37, 4.90], mode: "train", minutes: 200, operator: "Eurostar", source: "https://www.eurostar.com/" },
  { a: ["Paris", 48.86, 2.35], b: ["Lyon", 45.76, 4.84], mode: "train", minutes: 118, operator: "SNCF TGV", source: "https://www.sncf-connect.com/" },
  { a: ["Paris", 48.86, 2.35], b: ["Marseille", 43.30, 5.37], mode: "train", minutes: 198, operator: "SNCF TGV", source: "https://www.sncf-connect.com/" },
  { a: ["Paris", 48.86, 2.35], b: ["Bordeaux", 44.84, -0.58], mode: "train", minutes: 124, operator: "SNCF TGV", source: "https://www.sncf-connect.com/" },
  { a: ["London", 51.51, -0.13], b: ["Brussels", 50.85, 4.35], mode: "train", minutes: 120, operator: "Eurostar", source: "https://www.eurostar.com/" },
  { a: ["London", 51.51, -0.13], b: ["Amsterdam", 52.37, 4.90], mode: "train", minutes: 235, operator: "Eurostar", source: "https://www.eurostar.com/" },
  { a: ["Amsterdam", 52.37, 4.90], b: ["Brussels", 50.85, 4.35], mode: "train", minutes: 115, operator: "Eurostar / NS International", source: "https://www.nsinternational.com/" },
  { a: ["Madrid", 40.42, -3.70], b: ["Barcelona", 41.39, 2.17], mode: "train", minutes: 150, operator: "Renfe AVE", source: "https://www.renfe.com/" },
  { a: ["Madrid", 40.42, -3.70], b: ["Seville", 37.39, -5.98], mode: "train", minutes: 155, operator: "Renfe AVE", source: "https://www.renfe.com/" },
  { a: ["Madrid", 40.42, -3.70], b: ["Valencia", 39.47, -0.38], mode: "train", minutes: 110, operator: "Renfe AVE", source: "https://www.renfe.com/" },
  { a: ["Rome", 41.90, 12.50], b: ["Florence", 43.77, 11.25], mode: "train", minutes: 92, operator: "Trenitalia Frecciarossa", source: "https://www.trenitalia.com/" },
  { a: ["Rome", 41.90, 12.50], b: ["Milan", 45.46, 9.19], mode: "train", minutes: 180, operator: "Trenitalia Frecciarossa", source: "https://www.trenitalia.com/" },
  { a: ["Rome", 41.90, 12.50], b: ["Naples", 40.85, 14.27], mode: "train", minutes: 70, operator: "Trenitalia Frecciarossa", source: "https://www.trenitalia.com/" },
  { a: ["Milan", 45.46, 9.19], b: ["Venice", 45.44, 12.32], mode: "train", minutes: 145, operator: "Trenitalia Frecciarossa", source: "https://www.trenitalia.com/" },
  { a: ["Zurich", 47.37, 8.54], b: ["Milan", 45.46, 9.19], mode: "train", minutes: 197, operator: "SBB Gotthard Base Tunnel EC", source: "https://www.sbb.ch/" },
  { a: ["Berlin", 52.52, 13.40], b: ["Munich", 48.14, 11.58], mode: "train", minutes: 240, operator: "DB ICE Sprinter", source: "https://www.bahn.com/" },
  { a: ["Frankfurt", 50.11, 8.68], b: ["Cologne", 50.94, 6.96], mode: "train", minutes: 64, operator: "DB ICE", source: "https://www.bahn.com/" },
  { a: ["Vienna", 48.21, 16.37], b: ["Budapest", 47.50, 19.04], mode: "train", minutes: 160, operator: "ÖBB Railjet", source: "https://www.oebb.at/" },
  { a: ["Beijing", 39.90, 116.41], b: ["Shanghai", 31.23, 121.47], mode: "train", minutes: 258, operator: "China Railway CRH", source: "https://www.12306.cn/" },
  { a: ["Hong Kong", 22.30, 114.17], b: ["Guangzhou", 23.13, 113.26], mode: "train", minutes: 48, operator: "MTR High Speed Rail", source: "https://www.highspeed.mtr.com.hk/" },
  { a: ["Seoul", 37.57, 126.98], b: ["Busan", 35.18, 129.08], mode: "train", minutes: 135, operator: "Korail KTX", source: "https://www.letskorail.com/" },
  { a: ["Taipei", 25.05, 121.52], b: ["Kaohsiung", 22.63, 120.30], mode: "train", minutes: 94, operator: "Taiwan High Speed Rail", source: "https://en.thsrc.com.tw/" },
  { a: ["Tangier", 35.76, -5.83], b: ["Casablanca", 33.57, -7.59], mode: "train", minutes: 130, operator: "ONCF Al Boraq", source: "https://www.oncf.ma/" },
  { a: ["New York", 40.71, -74.01], b: ["Washington", 38.91, -77.04], mode: "train", minutes: 170, operator: "Amtrak Acela", source: "https://www.amtrak.com/" },
  { a: ["New York", 40.71, -74.01], b: ["Boston", 42.36, -71.06], mode: "train", minutes: 220, operator: "Amtrak Acela", source: "https://www.amtrak.com/" },
  { a: ["Tallinn", 59.44, 24.75], b: ["Helsinki", 60.17, 24.94], mode: "ferry", minutes: 120, operator: "Tallink / Viking Line", source: "https://www.tallink.com/" },
  { a: ["Buenos Aires", -34.60, -58.38], b: ["Montevideo", -34.90, -56.16], mode: "ferry", minutes: 135, operator: "Buquebus", source: "https://www.buquebus.com/" },
];

const ISLAND_CODES = new Set([
  "AG", "AI", "AW", "BB", "BL", "BM", "BS", "CK", "CU", "CV", "CW", "CY", "DM", "DO",
  "FJ", "FK", "FM", "FO", "GD", "GG", "GL", "GP", "GU", "HT", "IM", "IS", "JE", "JM",
  "KI", "KM", "KN", "KY", "LC", "LK", "MF", "MG", "MH", "MP", "MQ", "MS", "MT", "MU",
  "MV", "NC", "NR", "NU", "PF", "PH", "PM", "PR", "PW", "RE", "SB", "SC", "SH", "SJ",
  "ST", "SX", "TC", "TO", "TT", "TV", "TW", "VC", "VG", "VI", "VU", "WF", "WS", "YT",
]);

function landmassOf(p) {
  const cc = String(p.cc || "").toUpperCase();
  const country = String(p.country || "");
  if (p.island) return `island:${p.island}`;
  // Sub-national islands & archipelagos commonly routed by ferry/flight
  const la = p.lat, ln = p.lng;
  if (la > 18.5 && la < 22.5 && ln > -160.5 && ln < -154.5) return "hawaii";
  if (la > 27.5 && la < 29.5 && ln > -18.5 && ln < -13.0) return "canaries";
  if (la > 32.3 && la < 33.2 && ln > -17.5 && ln < -16.0) return "madeira";
  if (la > 38.6 && la < 40.2 && ln > 1.1 && ln < 4.5) return "balearics";
  if (la > 36.8 && la < 38.4 && ln > 12.3 && ln < 15.7) return "sicily";
  if (la > 38.8 && la < 41.3 && ln > 8.1 && ln < 9.9) return "sardinia";
  if (la > 41.3 && la < 43.1 && ln > 8.5 && ln < 9.6) return "corsica";
  if (la >= 40.48 && la <= 40.60 && ln >= 14.20 && ln <= 14.28) return "capri";
  if (la >= 43.10 && la <= 43.25 && ln >= 16.35 && ln <= 17.00) return "hvar";
  if (la >= 36.3 && la <= 37.95 && ln >= 24.25 && ln <= 26.0) return "cyclades";
  if (la >= -6.5 && la <= -5.7 && ln >= 39.15 && ln <= 39.6) return "zanzibar";
  if ((cc === "NZ" || country === "New Zealand")) return la < -40.9 && ln < 174.45 ? "nz-south" : "nz-north";
  if (cc === "GB" || country === "United Kingdom") return ln < -5.3 && la > 54.0 ? "ireland" : "great-britain";
  if (cc === "IE" || country === "Ireland") return "ireland";
  if (cc === "JP" || country === "Japan") return la > 41.35 ? "hokkaido" : la < 27.5 ? "okinawa" : "japan-main";
  if (cc === "AU" || country === "Australia") return la < -40.2 ? "tasmania" : "australia-main";
  if (cc === "SG" || country === "Singapore") return "afro-eurasia"; // Johor Causeway & Second Link
  if (cc === "BH" || country === "Bahrain") return "afro-eurasia"; // King Fahd Causeway
  if (cc && ISLAND_CODES.has(cc)) return `island-cc:${cc}`;
  // Broad continental landmasses
  if (ln < -26) return "americas";
  if (la < -10 && ln > 110 && ln < 156) return "australia-main";
  return "afro-eurasia";
}

export function crossesWater(a, b) {
  if (Boolean(a.waterCrossing) || Boolean(b.waterCrossing)) return true;
  return landmassOf(a) !== landmassOf(b);
}

function roundTravelMinutes(hours) {
  const raw = Math.max(0.25, hours);
  const stepHours = raw < 6 ? 0.25 : 0.5;
  return Math.round(raw / stepHours) * stepHours * 60;
}

export function formatDuration(minutes) {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (!h) return `~${m} min`;
  return m ? `~${h} h ${m} min` : `~${h} h`;
}

export function findFastCorridor(a, b) {
  for (const row of FAST_CORRIDORS) {
    const pA = { lat: row.a[1], lng: row.a[2] };
    const pB = { lat: row.b[1], lng: row.b[2] };
    const direct = kmBetween(a, pA) <= 35 && kmBetween(b, pB) <= 35;
    const reverse = kmBetween(a, pB) <= 35 && kmBetween(b, pA) <= 35;
    if (direct || reverse) return row;
  }
  return null;
}

const MODE_WORDS = {
  train: "train",
  ferry: "ferry",
  overland: "overland",
  flight: "flight",
  "flight-1stop": "flight (1 stop)",
};

export function estimateTravel(a, b, { allowCorridors = true } = {}) {
  const km = Math.round(kmBetween(a, b));
  if (km < 3) {
    return {
      km,
      mode: "overland",
      minutes: 15,
      text: "~15 min local",
      label: "Estimated travel time",
      kind: "estimate",
      arc: "surface",
      source: "https://www.openstreetmap.org",
    };
  }

  if (allowCorridors) {
    const hit = findFastCorridor(a, b);
    if (hit) {
      return {
        km,
        mode: hit.mode,
        minutes: hit.minutes,
        text: `${formatDuration(hit.minutes)} ${MODE_WORDS[hit.mode]}`,
        label: "Estimated travel time",
        kind: "corridor",
        operator: hit.operator,
        arc: "surface",
        source: hit.source,
      };
    }
  }

  const water = crossesWater(a, b);
  if (water && km <= 180) {
    const minutes = roundTravelMinutes((1.18 * km) / 40 + 0.45);
    return {
      km,
      mode: "ferry",
      minutes,
      text: `${formatDuration(minutes)} ferry`,
      label: "Estimated travel time",
      kind: "estimate",
      arc: "surface",
      source: "https://www.openstreetmap.org",
    };
  }

  if (!water && km <= 420) {
    const highAlt = Math.max(Number(a.elevationM) || 0, Number(b.elevationM) || 0) >= 1500;
    const circuity = highAlt ? 1.48 : 1.25;
    const speed = highAlt ? 70 : 90;
    const minutes = roundTravelMinutes((circuity * km) / speed + 0.25);
    return {
      km,
      mode: "overland",
      minutes,
      text: `${formatDuration(minutes)} overland`,
      label: "Estimated travel time",
      kind: "estimate",
      arc: "surface",
      source: "https://www.openstreetmap.org",
    };
  }

  if (km <= 11500) {
    const cruise = km < 1500 ? 740 : 835;
    const minutes = roundTravelMinutes(0.65 + (1.03 * km) / cruise);
    return {
      km,
      mode: "flight",
      minutes,
      text: `${formatDuration(minutes)} flight`,
      label: "Estimated travel time",
      kind: "estimate",
      arc: "air",
      source: "https://www.icao.int",
    };
  }

  const minutes = roundTravelMinutes(2.9 + (1.06 * km) / 850);
  return {
    km,
    mode: "flight-1stop",
    minutes,
    text: `${formatDuration(minutes)} flight (1 stop)`,
    label: "Estimated travel time",
    kind: "estimate",
    arc: "air",
    source: "https://www.icao.int",
  };
}

function toDayIndex(v) {
  if (Number.isInteger(v)) return Math.max(0, Math.min(LAST, v));
  if (typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v)) return Math.max(0, Math.min(LAST, dayIndex(v)));
  return null;
}

function resolveStopDates(stops, startFrom = null) {
  let cursor = toDayIndex(startFrom);
  return stops.map((s) => {
    let from = toDayIndex(s.from);
    let to = toDayIndex(s.to);
    const nights = Number.isInteger(s.nights) && s.nights >= 0 ? s.nights : null;
    if (from == null && cursor != null) from = cursor;
    if (from != null && to == null) {
      to = Math.min(LAST, from + (nights ?? 2));
    }
    if (from != null && to != null && to < from) to = from;
    if (to != null) cursor = Math.min(LAST, to);
    return {
      ...s,
      fromDay: from,
      toDay: to,
      from: from != null ? isoDay(from) : null,
      to: to != null ? isoDay(to) : null,
      days: from != null && to != null ? to - from + 1 : null,
    };
  });
}

function summarizeStopWeather(stop, { usualFor, forecastData, prefs = STANDARD } = {}) {
  const { fromDay, toDay } = stop;
  if (fromDay == null || toDay == null) return null;

  // 1. Check 15-day ECMWF forecast if provided for this stop
  if (forecastData && Array.isArray(forecastData.dates) && forecastData.dates.length) {
    const idxByIso = new Map(forecastData.dates.map((iso, k) => [iso, k]));
    const matched = [];
    for (let d = fromDay; d <= toDay; d++) {
      const k = idxByIso.get(isoDay(d));
      if (k != null && forecastData.max?.[k] != null && forecastData.min?.[k] != null) {
        const maxC = forecastData.max[k];
        const minC = forecastData.min[k];
        const ds = dayScore({
          max: maxC,
          min: minC,
          rain: forecastData.rain?.[k] ?? 0,
          wind: forecastData.wind?.[k] ?? 10,
          cloud: forecastData.cloud?.[k] ?? 20,
          humidity: forecastData.humidity?.[k] ?? 60,
          sun: forecastData.model?.[k] ?? 8,
        });
        matched.push({
          dayF: (maxC * 9) / 5 + 32,
          nightF: (minC * 9) / 5 + 32,
          rainMm: forecastData.rain?.[k] ?? 0,
          score: ds.score,
        });
      }
    }
    if (matched.length === toDay - fromDay + 1) {
      const avg = (fn) => matched.reduce((sum, x) => sum + fn(x), 0) / matched.length;
      const day = Math.round(avg((x) => x.dayF) * 10) / 10;
      const night = Math.round(avg((x) => x.nightF) * 10) / 10;
      const score = Math.round(avg((x) => x.score));
      const wet = matched.filter((x) => x.rainMm >= 1).length;
      return {
        day,
        night,
        wet,
        score,
        color: nicenessColor(score, day, wet),
        source: "forecast",
      };
    }
  }

  // 2. Interpolate/average 20-year ERA5 monthly climate normals
  if (typeof usualFor !== "function") return null;
  const samples = [];
  for (let d = fromDay; d <= toDay; d++) {
    const iso = isoDay(d);
    const m = Number(iso.slice(5, 7)) - 1;
    const w = usualFor(stop, m);
    if (!w) continue;
    const s = niceness(w, prefs);
    samples.push({ ...w, score: s, light: dayLength(stop.lat, m, d) });
  }
  if (!samples.length) return null;
  const avg = (fn) => samples.reduce((sum, x) => sum + fn(x), 0) / samples.length;
  const day = Math.round(avg((x) => x.day) * 10) / 10;
  const night = Math.round(avg((x) => x.night) * 10) / 10;
  const sunny = Math.round(avg((x) => x.sunny));
  const wet = Math.round(avg((x) => x.wet));
  const light = Math.round(avg((x) => x.light) * 10) / 10;
  const score = Math.round(avg((x) => x.score));
  return {
    day,
    night,
    sunny,
    wet,
    light,
    score,
    color: nicenessColor(score, day, wet),
    source: "usual",
  };
}

function eventsForStop(stop, events) {
  if (!Array.isArray(events) || !events.length || stop.fromDay == null || stop.toDay == null) return [];
  if (!Number.isFinite(stop.lat) || !Number.isFinite(stop.lng)) return [];

  // Identify multi-city umbrella parents that have child sessions so we never attribute
  // a whole World Cup or Tour de France umbrella to one city on non-session days.
  const parentsWithChildren = new Set();
  for (const e of events) {
    if (e.parentId) parentsWithChildren.add(e.parentId);
  }

  const matches = [];
  for (const e of events) {
    if (e.state === "cancelled" || e.state === "postponed") continue;
    if (!Number.isFinite(e.lat) || !Number.isFinite(e.lng)) continue;
    if (parentsWithChildren.has(e.id) && (e.topology === "multi-city" || e.moving)) continue;
    const distKm = kmBetween(stop, e);
    if (distKm > 45) continue;
    const eStart = toDayIndex(e.start);
    const eEnd = toDayIndex(e.end || e.start);
    if (eStart == null || eEnd == null) continue;
    if (eEnd < stop.fromDay || eStart > stop.toDay) continue;

    const overlapStart = Math.max(stop.fromDay, eStart);
    const overlapEnd = Math.min(stop.toDay, eEnd);
    let bestScore = -Infinity;
    let bestDay = overlapStart;
    for (let d = overlapStart; d <= overlapEnd; d++) {
      const s = dayRankScore(e, d, {});
      if (s > bestScore) {
        bestScore = s;
        bestDay = d;
      }
    }
    matches.push({ event: e, bestDay: isoDay(bestDay), score: Math.round(bestScore * 10) / 10, km: Math.round(distKm * 10) / 10 });
  }

  // Fold child sessions under parent if the parent itself also matched at this same city
  const matchedIds = new Set(matches.map((m) => m.event.id));
  return matches
    .filter((m) => !(m.event.parentId && matchedIds.has(m.event.parentId)))
    .sort((a, b) => b.score - a.score || a.event.name.localeCompare(b.event.name));
}

// Only use figures supplied by the traveller. Missing prices are unknown.
// Times are local civil minutes. Where a traveller supplied no departure
// time we can still flag impossibly short same-day connections between
// two timed commitments in the same zone. Never infer missing end times.
export function connectionWarnings(t, legs, events) {
  const byId=new Map(events.map(e=>[e.id,e]));
  const buffer=t.limits?.buffer ?? 0;
  const warnings=[];
  let previous=null, elapsed=0;
  const tick=value=>{
    if (!/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d/.test(value)) return null;
    return dayIndex(value)*1440+Number(value.slice(11,13))*60+Number(value.slice(14,16));
  };
  t.stops.forEach((stop,k)=>{
    if (k) elapsed+=(legs[k-1+Number(Boolean(t.origin))]?.minutes ?? 0)+buffer;
    const e=byId.get(stop.event);
    if (!e) return;
    const main=e.highlights?.shows?.find(s=>s.main);
    const at=main?.at || (e.time && e.start+"T"+e.time);
    const until=main ? main.until : e.endTime && (e.end || e.start)+"T"+e.endTime;
    const start=tick(at);
    if (start==null || !e.zone || (!main && e.end && e.end!==e.start && !e.endTime)) { previous=null;return; }
    if (previous?.zone===e.zone && previous.end+elapsed>start) {
      warnings.push("Allow more time between "+previous.name+" and "+e.name+". The estimated connection is "+formatDuration(elapsed)+".");
    }
    let end=tick(until) ?? start;
    if (end<start) end+=1440;
    previous={zone:e.zone,name:e.name,end};
    elapsed=0;
  });
  return warnings;
}

export function checkTrip(t, legs, events=[]) {
  const {total, daily, transport, minimum} = t.limits ?? {};
  const days = t.stops.reduce((sum,s)=>sum+s.nights,1);
  const cost = daily != null && transport != null ? daily * days + transport : null;
  const warnings = connectionWarnings(t, legs, events);
  if (minimum) {
    const short = t.stops.filter(s=>s.nights < minimum);
    if (short.length) warnings.push(`Below your minimum stay in ${short.map(s=>s.name).join(", ")}.`);
  }
  let transit = 0;
  for (const leg of legs) {
    transit += leg.minutes + (t.limits?.buffer ?? 0);
    if (transit >= 1440) warnings.push(`Allow another travel day before ${leg.to.name}.`);
    if (leg.to.nights !== 0) transit = 0;
  }
  const allowance = total != null && transport != null ? (total - transport)/days : null;
  return { days, cost, allowance, remaining: total != null && cost != null ? total - cost : null, warnings };
}

export function respectsDates(order, start, commitments) {
  let arrival = start;
  for (const stop of order) {
    const departure = arrival + stop.nights;
    if (stop.event) {
      const window = commitments.get(stop.event);
      if (!window || arrival > window.end || departure < window.start) return false;
    }
    arrival = departure;
  }
  return true;
}

export function buildPlan(rawStops = [], options = {}) {
  const valid = (rawStops || []).filter((s) => s && Number.isFinite(Number(s.lat)) && Number.isFinite(Number(s.lng)))
    .map((s) => ({ ...s, lat: Number(s.lat), lng: Number(s.lng) }));
  const dated = resolveStopDates(valid, options.startFrom ?? null);

  const stops = dated.map((s, index) => ({
    ...s,
    index,
    weather: summarizeStopWeather(s, {
      usualFor: options.usualFor,
      forecastData: typeof options.forecastFor === "function" ? options.forecastFor(s) : null,
      prefs: options.prefs ?? STANDARD,
    }),
    events: eventsForStop(s, options.events || []),
  }));

  const legs = [];
  let totalKm = 0;
  let totalTravelMinutes = 0;
  for (let k = 0; k < stops.length - 1; k++) {
    const a = stops[k];
    const b = stops[k + 1];
    const est = estimateTravel(a, b, { allowCorridors: options.allowCorridors !== false });
    totalKm += est.km;
    totalTravelMinutes += est.minutes;
    legs.push({
      fromIndex: k,
      toIndex: k + 1,
      from: { name: a.name || a.city, city: a.city, country: a.country, lat: a.lat, lng: a.lng },
      to: { name: b.name || b.city, city: b.city, country: b.country, lat: b.lat, lng: b.lng },
      date: b.from ?? a.to ?? null,
      ...est,
    });
  }

  const datedStops = stops.filter((s) => s.fromDay != null && s.toDay != null);
  const firstDay = datedStops.length ? Math.min(...datedStops.map((s) => s.fromDay)) : null;
  const lastDay = datedStops.length ? Math.max(...datedStops.map((s) => s.toDay)) : null;

  return {
    stops,
    legs,
    summary: {
      stopCount: stops.length,
      legCount: legs.length,
      totalKm,
      totalTravelMinutes,
      totalTravelText: totalTravelMinutes ? formatDuration(totalTravelMinutes) : null,
      firstDate: firstDay != null ? isoDay(firstDay) : null,
      lastDate: lastDay != null ? isoDay(lastDay) : null,
      totalDays: firstDay != null && lastDay != null ? lastDay - firstDay + 1 : null,
    },
  };
}
