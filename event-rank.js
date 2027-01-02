// Small World 2027 · Event Significance, Global Impact & Rarity Engine
// Replaces the 2026 CSV-completeness QI with a four-pillar ranking model (1–100):
//   1. Rareness & Ephemerality (0–28): astronomical/centenary/decennial/quinquennial/quadrennial/
//      triennial/biennial/relocated-2027 cadence rarity + short-window moment-in-time scarcity
//   2. Global & Cultural Impact (0–32): cross-corpus blind corroboration + UNESCO/world-stage
//      gravitas + historic edition longevity + crowd/pilgrimage scale
//   3. Interestingness & Sense of Place (0–28): vernacular/ritual/elemental/architectural
//      distinctiveness + sub-city building/monument specificity minus B2B/generic-format penalties
//   4. Certainty & Schedule Polish (0–12): primary-sourced 2027 confirmation + exact time/programme depth
import { eventSlot, localMinute } from "./event-time.js?v=2028.51";
import { dayIndex, civilDay } from "./calendar.js?v=2028.51";
import { isOff, inferAccess, shouldLaunchFirework, unclampedDurationDays } from "./events.js?v=2028.51";

export { shouldLaunchFirework };

// Strip "alongside / coinciding with ..." clauses before cadence detection so an event mentioning
// documenta 16 or Skulptur Projekte Münster as neighbours does not inherit their 5/10-year cycle.
function stripComparisonClauses(desc = "") {
  return String(desc).replace(
    /\b(?:alongside|coincid(?:es|ing)[^.;]*with|together\s+with|paired\s+with|followed\s+by|preceded\s+by|organi[sz]ed\s+by\s+[^.;]*|inspired\s+by|modeled\s+on|modelled\s+on|reminiscent\s+of|akin\s+to|qualifier\s+for|qualifying\s+for|road\s+to)\b[^.;]*/gi,
    ""
  );
}

// ── 1. Cadence & Multi-Year Rarity Rules (evaluated on event title/aliases + self-referential desc) ──

const PEAK_ECLIPSE_RE = /\b(?:total\s+solar\s+eclipse)\b.*\b(?:luxor|peak\s+totality|maximum\s+totality|6\s+minutes\s+2[23])\b/i;
const TOTAL_ECLIPSE_RE = /\b(?:total\s+solar\s+eclipse|annular\s+solar\s+eclipse)\b/i;

const TITLE_ONCE_MILESTONE_RE =
  /\b(?:centenary|centennial|100th\s+(?:edition|anniversary)|bicentenary|bicentennial|500th\s+anniversary|quincentenary|final\s+edition|farewell\s+edition|green\s*[×x]\s*expo|expo\s+2027\s+(?:belgrade|yokohama|serbia)|speciali[sz]ed\s+expo(?:\s+2027)?|world\s+expo(?:\s+2027)?|capital\s+of\s+culture\s+2027)\b/i;

const TITLE_DECENNIAL_RE = /\b(?:skulptur\s+projekte|decennial|oberammergau)\b/i;
const DESC_DECENNIAL_RE = /\b(?:once[- ]a[- ]decade|every\s+(?:10|ten)\s+years|10[- ]year\s+cycle)\b/i;

const TITLE_QUINQUENNIAL_RE = /\b(?:documenta\s+16|^documenta\b|sail\s+amsterdam|sail\s+bremerhaven)\b/i;
const DESC_QUINQUENNIAL_RE = /\b(?:held\s+every\s+(?:5|five)\s+years|every\s+(?:5|five)\s+years|5[- ]year\s+cycle|quinquennial\s+(?:exhibition|edition|cycle|festival|gathering))\b/i;

const QUADRENNIAL_RE =
  /\b(?:fifa\s+women['’ʼ]?s\s+world\s+cup|rugby\s+world\s+cup|cricket\s+world\s+cup|fiba\s+basketball\s+world\s+cup|pan\s+american\s+games|asian\s+games|afc\s+asian\s+cup|african\s+games|pacific\s+games|world\s+masters\s+games|prague\s+quadrennial|rubaiya\s+qatar\s+quadrennial|quadrennial|every\s+4\s+years|every\s+four\s+years|america['’ʼ]?s\s+cup|world\s+scout\s+jamboree)\b/i;

const TRIENNIAL_RE =
  /\b(?:triennial|triennale|echigo[- ]tsumari|setouchi\s+triennale|ngv\s+triennial|folkestone\s+triennial|bruges\s+triennial|sharjah\s+architecture\s+triennial|every\s+3\s+years|every\s+three\s+years)\b/i;

const BIENNIAL_RE =
  /\b(?:biennale|biennial|bienal|fespaco|world\s+athletics\s+championships|world\s+aquatics\s+championships|ryder\s+cup|solheim\s+cup|laver\s+cup|sharjah\s+biennial|berlin\s+biennale|istanbul\s+biennial|lyon\s+biennale|s[aã]o\s+paulo\s+art\s+biennial|lahore\s+biennale|havana\s+biennial|site\s+santa\s+fe|design\s+doha|performa\s+biennial|fotofest)\b/i;

const TITLE_ROTATING_HOST_RE =
  /\b(?:sundance\s+film\s+festival|worldcon|eurovision\s+song\s+contest|^eurovision\b|womex|unesco\s+intergovernmental\s+committee)\b/i;
const DESC_RELOCATED_HOST_RE =
  /\b(?:grand\s+d[eé]part|grande\s+partenza|relocated\s+to|new\s+home\s+in\s+boulder|first\s+edition\s+in\s+boulder)\b/i;

// ── 2. World-Stage & UNESCO Gravitas Anchors ──

// Said of the event itself in its description. The famous names below count only as the event's own name: a race that
// falls on Día de Muertos, or a talk at Art Basel, is not Día de Muertos or Art Basel.
const UNESCO_RE = /\bunesco(?:\s+intangible|[- ]recognized|[- ]inscribed|\s+masterpiece)\b/i;
const TIER_S_ANCHOR_RE =
  /\b(?:unesco\s+intangible|unesco[- ]recognized|unesco[- ]inscribed|unesco\s+masterpiece|la\s+biennale\s+di\s+venezia|venice\s+architecture\s+biennale|venice\s+international\s+film\s+festival|documenta\s+16|skulptur\s+projekte|cannes\s+film\s+festival|festival\s+de\s+cannes|berlinale|sundance\s+film\s+festival|toronto\s+international\s+film\s+festival|fespaco|edinburgh\s+festival\s+fringe|edinburgh\s+international\s+festival|salzburg\s+festival|salzburger\s+festspiele|bayreuth\s+festival|bayreuther\s+festspiele|glyndebourne|bbc\s+proms|arena\s+di\s+verona|festival\s+d['’ʼ]?avignon|glastonbury\s+festival|worthy\s+farm|burning\s+man|coachella|primavera\s+sound|fuji\s+rock|roskilde\s+festival|tomorrowland|sxsw|south\s+by\s+southwest|art\s+basel|frieze\s+london|tefaf\s+maastricht|salone\s+del\s+mobile|rio\s+carnaval|carnaval\s+do\s+rio|carnaval\s+de\s+oruro|carnaval\s+de\s+barranquilla|carnaval\s+de\s+negros\s+y\s+blancos|carnevale\s+di\s+venezia|carnival\s+of\s+binche|carnaval\s+de\s+binche|mardi\s+gras\s+in\s+new\s+orleans|new\s+orleans\s+mardi\s+gras|trinidad\s+and\s+tobago\s+carnival|notting\s+hill\s+carnival|inti\s+raymi|gion\s+matsuri|awa\s+odori|aomori\s+nebuta|nebuta\s+matsuri|sapporo\s+snow\s+festival|songkran|yi\s+peng|loy\s+krathong|kumbh\s+mela|magh\s+mela|pushkar\s+camel\s+fair|hornbill\s+festival|hemis\s+festival|paro\s+tshechu|naadam|golden\s+eagle\s+festival|timkat|meskel(?!\s+square)|gerewol|f[eê]te\s+du\s+vodun|osogbo|oshogbo|d[ií]a\s+de\s+(?:los\s+)?muertos|las\s+fallas|san\s+ferm[ií]n|la\s+tomatina|patum\s+de\s+berga|palio\s+di\s+siena|palio\s+dell['’ʼ]?assunta|munich\s+oktoberfest|theresienwiese|up\s+helly\s+aa|beltane\s+fire|hajj(?!\s+terminal)\b|fifa\s+women['’ʼ]?s\s+world\s+cup|rugby\s+world\s+cup|icc\s+men['’ʼ]?s\s+cricket\s+world\s+cup|tour\s+de\s+france|giro\s+d['’ʼ]?italia|24\s+hours\s+of\s+le\s+mans|24\s+heures\s+du\s+mans|wimbledon|monaco\s+grand\s+prix|indianapolis\s+500|1000\s+miglia|mille\s+miglia|dakar\s+rally|vienna\s+philharmonic\s+new\s+year['’ʼ]?s\s+concert)\b/i;

const MAJOR_INSTITUTION_RE =
  /\b(?:metropolitan\s+museum|the\s+met\b|moma\b|museum\s+of\s+modern\s+art|guggenheim|whitney\s+museum|lacma\b|getty\s+center|sfmoma|art\s+institute\s+of\s+chicago|tate\s+modern|tate\s+britain|british\s+museum|victoria\s+and\s+albert|v&a\b|national\s+gallery|royal\s+academy|louvre\b|mus[eé]e\s+d['’ʼ]?orsay|centre\s+pompidou|palais\s+de\s+tokyo|rijksmuseum|van\s+gogh\s+museum|stedelijk|kunstmuseum\s+basel|fondation\s+beyeler|kunsthaus\s+z[uü]rich|prado\b|reina\s+sof[ií]a|uffizi|teatro\s+alla\s+scala|la\s+fenice|palais\s+garnier|wiener\s+staatsoper|musikverein|royal\s+opera\s+house|metropolitan\s+opera|carnegie\s+hall|elbphilharmonie|sydney\s+opera\s+house|national\s+gallery\s+singapore|m\+\s+museum|mori\s+art\s+museum|grand\s+egyptian\s+museum|zeitz\s+mocaa)\b/i;

const MASS_CROWD_RE = /\b(?:million(?:s)?\s+(?:of\s+)?(?:pilgrims|visitors|spectators|revelers|people|attendees)|[1-9]\s*\+\s*million|\b[2-9],\d{3},\d{3}\b|over\s+(?:one|two|three)\s+million)\b/i;
const LARGE_CROWD_RE = /\b(?:hundreds\s+of\s+thousands|[2-9]00,000\+?|\b1,\d{3},\d{3}\b)\b/i;

// ── 3. Interestingness & Vernacular / Elemental Wonder Buckets ──

const BUCKET_SACRED_ANCESTRAL_RE =
  /\b(?:hajj(?!\s+terminal)\b|kumbh\s+mela|magh\s+mela|pilgrimage|indigenous|ancestral|ancient\s+ritual|sacred|intangible\s+cultural\s+heritage|solstice|equinox|tshechu|cham\s+dance|masked\s+dance|matsuri|shinto|sufi|whirling|vodun|shaman|nomadic|eagle\s+hunt|polyphonic|liturgical\s+procession|unesco|inti\s+raymi|d[ií]a\s+de\s+(?:los\s+)?muertos|timkat|meskel(?!\s+square)|naadam|hornbill\s+festival|songkran|loy\s+krathong|yi\s+peng|osogbo|oshogbo|semana\s+santa|carnaval|carnival|mardi\s+gras)\b/i;

const BUCKET_ELEMENTAL_SPECTACLE_RE =
  /\b(?:las\s+fallas|falles|up\s+helly\s+aa|beltane|burning\s+man|sapporo\s+snow|harbin\s+international\s+ice|nebuta|san\s+ferm[ií]n|la\s+tomatina|palio\s+di\s+siena|palio\s+dell['’ʼ]?assunta|tour\s+de\s+france|giro\s+d['’ʼ]?italia|dakar\s+rally|1000\s+miglia|mille\s+miglia|24\s+hours\s+of\s+le\s+mans|24\s+heures\s+du\s+mans|polar\s+bear\s+(?:swim|plunge)|vivid\s+sydney|fire\s+festival|torchlight|bonfire|effig(?:y|ies)|crem[aà]|sky\s+lantern|floating\s+lantern|ice\s+sculpt|snow\s+sculpt|totality|solar\s+eclipse|aurora|midnight\s+sun|polar\s+night|desert\s+bivouac|black\s+rock\s+desert|salt\s+flat|aral\s+sea|ship\s+graveyard|snake\s+boat|vallam\s+kali|dragon\s+boat|vogalonga|water[- ]splashing|battle\s+of\s+the\s+oranges|flour\s+war|hot[- ]air\s+balloon|mass\s+ascension|transhumance|almabtrieb|cattle\s+descent|camel\s+fair|horse\s+games)\b/i;

const BUCKET_ARCHITECTURAL_STAGE_RE =
  /\b(?:biennale|documenta\s+16|skulptur\s+projekte|edinburgh\s+festival\s+fringe|festival\s+d['’ʼ]?avignon|salzburg\s+festival|salzburger\s+festspiele|bayreuth|arena\s+di\s+verona|vienna\s+philharmonic\s+new\s+year|amphitheat(?:re|er)|roman\s+theat(?:re|er)|ancient\s+theat(?:re|er)|citadel|fortress|castle\s+courtyard|dzong|palazzo|arsenale|giardini|sacsayhuam[aá]n|qorikancha|open\s+house|unlocked\s+buildings|site[- ]specific\s+pavilion|world\s+premiere|ring\s+cycle)\b/i;

const B2B_TRADE_PENALTY_RE =
  /\b(?:trade\s+fair|trade\s+show|b2b\b|industry\s+expo|packaging\s+expo|logistics\s+expo|medical\s+expo|dental|plastics|machinery|franchis|supply\s+chain|real\s+estate\s+expo|building\s+materials|food\s+service\s+expo|hospitality\s+expo|shopping\s+festival|surf\s+expo|build\s+expo|agro\s*expo|gse\s+expo|oddities\s+and\s+curiosities|retro\s+gaming\s+expo|dinosaur\s+expo)\b/i;

const GENERIC_FORMAT_PENALTY_RE =
  /\b(?:half\s+marathon|10\s*km?\b|5\s*km?\b|fun\s+run|night\s+marathon|city\s+marathon|food\s+truck|beer\s+fest|wine\s+tasting|bridal\s+show|home\s+and\s+garden\s+show|boat\s+show|rv\s+show|auto\s+show|job\s+fair|county\s+fair|state\s+fair|travel\s+(?:&|and)\s+adventure\s+show|comic[- ]?con|fan\s+expo|petit\s+fancy|comiket|anime\s+expo|cosplay\s+expo|doujin|gaming\s+expo|toy\s+fair)\b/i;

const GENERIC_CONVENTION_HALL_RE =
  /\b(?:convention\s+cent(?:er|re)|expo\s+cent(?:er|re)|expo\s+park|expo\s+dome|exhibition\s+cent(?:er|re)|exhibition\s+hall|trade\s+cent(?:er|re)|javits\s+center|messegel[aä]nde|\bmesse\b)\b/i;

const GENERIC_OBSERVANCE_STUB_RE =
  /\b(?:national\s+observance|public\s+holiday\s+observance|fasting\s+days|bank\s+holiday)\b/i;

function editionNumberBonus(text) {
  const matches = [
    ...text.matchAll(
      /\b([1-9]\d{1,2})(?:st|nd|rd|th)\s+(?:annual\s+)?(?:edition|festival|biennale|biennial|exhibition|giro|tour|running|season)\b/gi
    ),
  ];
  let best = 0;
  for (const m of matches) {
    const n = Number(m[1]);
    if (n >= 100) best = Math.max(best, 4);
    else if (n >= 60) best = Math.max(best, 3);
    else if (n >= 30) best = Math.max(best, 2);
    else if (n >= 15) best = Math.max(best, 1);
  }
  return best;
}

export function eventDurationDays(e) {
  return unclampedDurationDays(e);
}

/**
 * Classifies the event's temporal rarity tier from its own title/aliases and self-referential description.
 */
export function classifyCadenceRarity(e) {
  const titleText = `${e?.name || ""} ${(Array.isArray(e?.aliases) ? e.aliases.join(" ") : "")}`;
  const cleanDesc = stripComparisonClauses(e?.desc || "");

  // 1. Check explicit title/alias cadence markers first (immune to neighbour mentions in prose)
  if (PEAK_ECLIPSE_RE.test(`${titleText} ${cleanDesc}`)) {
    return { points: 18, tier: "eclipse_peak", badge: "Century eclipse peak" };
  }
  if (TOTAL_ECLIPSE_RE.test(titleText)) {
    const isCenterline = /\b(?:totality)\b/i.test(titleText);
    return { points: isCenterline ? 14.5 : 11.5, tier: "eclipse", badge: "2027 solar eclipse" };
  }
  if (TITLE_DECENNIAL_RE.test(titleText)) {
    return { points: 18, tier: "decennial", badge: "Once a decade" };
  }
  if (TITLE_QUINQUENNIAL_RE.test(titleText)) {
    return { points: 17, tier: "quinquennial", badge: "Every 5 years" };
  }
  if (TITLE_ONCE_MILESTONE_RE.test(titleText)) {
    return { points: 15, tier: "milestone", badge: "Rare 2027 milestone" };
  }
  if (QUADRENNIAL_RE.test(titleText)) {
    return { points: 13.5, tier: "quadrennial", badge: "Every 4 years" };
  }
  if (TRIENNIAL_RE.test(titleText)) {
    return { points: 11, tier: "triennial", badge: "Triennial" };
  }
  if (BIENNIAL_RE.test(titleText)) {
    return { points: 9, tier: "biennial", badge: "Biennial" };
  }

  // 2. Check self-referential cadence statements in cleaned description (ignoring annual events)
  const isExplicitlyAnnual = /\b(?:annual|annually|every\s+year|yearly)\b/i.test(cleanDesc);
  if (!isExplicitlyAnnual) {
    if (DESC_DECENNIAL_RE.test(cleanDesc)) return { points: 18, tier: "decennial", badge: "Once a decade" };
    if (DESC_QUINQUENNIAL_RE.test(cleanDesc)) return { points: 17, tier: "quinquennial", badge: "Every 5 years" };
    if (/\b(?:quadrennial|held\s+every\s+(?:4|four)\s+years)\b/i.test(cleanDesc)) {
      return { points: 13.5, tier: "quadrennial", badge: "Every 4 years" };
    }
    if (/\b(?:triennial|held\s+every\s+(?:3|three)\s+years)\b/i.test(cleanDesc)) {
      return { points: 11, tier: "triennial", badge: "Triennial" };
    }
    if (/\b(?:biennial|held\s+every\s+(?:2|two)\s+years|odd[- ]numbered\s+years)\b/i.test(cleanDesc)) {
      return { points: 9, tier: "biennial", badge: "Biennial" };
    }
  }

  if (TITLE_ROTATING_HOST_RE.test(titleText) || DESC_RELOCATED_HOST_RE.test(`${titleText} ${cleanDesc}`)) {
    return { points: 6.5, tier: "rotating", badge: "2027 host edition" };
  }
  return { points: 3, tier: "annual", badge: null };
}

const plainName = (s) => String(s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\b(?:19|20)\d\d\b/g, " ").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/**
 * Which events carry a bigger event's name as one of their own. The reading of the carnival's decree is also listed
 * as "Carnaval de Barranquilla", and so passed for the carnival itself. Returns id → { names, whole }: the names that
 * are another event's own in the same country, and the event that is the whole when this one falls within its days.
 */
export function borrowedNames(events) {
  const own = new Map();
  for (const e of events) if (!e.parentId) { const k = `${plainName(e.name)}|${e.country}`; (own.get(k) ?? own.set(k, []).get(k)).push(e); }
  const out = new Map();
  for (const e of events) {
    const names = [], self = plainName(e.name); let whole = null;
    for (const a of e.aliases ?? []) {
      if (plainName(a) === self) continue;
      const others = (own.get(`${plainName(a)}|${e.country}`) ?? []).filter((o) => o !== e && o.id !== e.parentId);
      if (!others.length) continue;
      names.push(a);
      whole ??= others.find((o) => o.city === e.city && o.start <= e.start && (e.end || e.start) <= (o.end || o.start) && eventDurationDays(o) > eventDurationDays(e)) ?? null;
    }
    if (names.length) out.set(e.id, { names, whole: whole?.id ?? null });
  }
  return out;
}

/**
 * Computes the 2027 4-pillar ranking breakdown for an event:
 *   { rank (1..100), rarity (0..28), impact (0..32), wonder (0..28), certainty (0..12), rarityBadge }
 */
export function rankEvent(
  e,
  {
    corroborated = Boolean(e?._corroborated ?? e?.corroborated),
    hasSessions = Boolean(e?._hasSessions),
    hasPublicSessions = Boolean(e?._hasPublicSessions),
    reach = 0, // how widely it is known, 0–1: the Wikipedia languages with an article about it, against the best known here
    whole = null, // the event this one is a session of: a match of the World Cup is the World Cup
    borrowed = [], // other names it carries that are a bigger event's own name: see borrowedNames
  } = {}
) {
  if (typeof e?.rank === "number" && e._rankBreakdown) {
    return e._rankBreakdown;
  }

  const ownNames = (Array.isArray(e?.aliases) ? e.aliases : []).filter((a) => !borrowed.includes(a));
  const titleText = `${e?.name || ""} ${ownNames.join(" ")}`;
  const cleanDesc = stripComparisonClauses(e?.desc || "");
  const text = `${titleText} ${e?.venue || ""} ${e?.building || ""} ${cleanDesc}`;
  const dur = eventDurationDays(e);
  const cadence = classifyCadenceRarity(borrowed.length ? { ...e, aliases: ownNames } : e);
  const isMunichOktoberfest = /^oktoberfest$/i.test(String(e?.name || "").trim()) && /^munich$/i.test(String(e?.city || "").trim());
  const isTierS = TIER_S_ANCHOR_RE.test(`${titleText} ${whole?.name ?? ""}`) || (!borrowed.length && UNESCO_RE.test(cleanDesc)) || isMunichOktoberfest || cadence.tier === "eclipse_peak";

  // ── Pillar 1: Rareness & Ephemerality (0–28) ──
  let ephemerality = 0.5;
  if (dur <= 2) ephemerality = 10;
  else if (dur <= 5) ephemerality = 8;
  else if (dur <= 11) ephemerality = 6;
  else if (dur <= 21) ephemerality = 4;
  else if (dur <= 60) ephemerality = 2;
  // Multi-month decennial/quinquennial/biennial landmarks retain half ephemerality credit for their rare opening year
  if (dur > 21 && cadence.points >= 9) ephemerality = Math.max(ephemerality, 5.5);
  const rarity = Math.min(28, cadence.points + ephemerality);

  // ── Pillar 2: Global & Cultural Impact (0–32) ──
  let corroborationPts = corroborated || isTierS || reach > 0 ? 8 : 3.5;
  if (e?.status === "confirmed" && e?.source) {
    const isAggregator = /wikipedia\.org|wikidata\.org|officeholidays|timeanddate/i.test(e.source);
    corroborationPts += isAggregator ? 2 : 4;
  } else if (e?.status === "tentative") {
    corroborationPts += 2;
  } else {
    corroborationPts += 0.5;
  }
  if (hasSessions || (Array.isArray(e?.aliases) && ownNames.length >= 1)) {
    corroborationPts += 2;
  }
  corroborationPts = Math.min(14, corroborationPts);

  // The words below are a guess at how much an event matters, and know only the names someone thought of.
  // How widely it is known is measured (reach), so Roland-Garros counts as much as Wimbledon. The better of the two counts.
  let worded = 0;
  if (isTierS) worded = 12.5;
  else if (MAJOR_INSTITUTION_RE.test(text)) worded = 7.5;
  else if (cadence.points >= 11) worded = 7.5;
  else if (cadence.points >= 9) worded = 5;
  let gravitasPts = 2.5 + Math.max(worded, 15.5 * reach);

  gravitasPts += editionNumberBonus(text);
  if (MASS_CROWD_RE.test(cleanDesc) || (isTierS && (BUCKET_SACRED_ANCESTRAL_RE.test(text) || BUCKET_ELEMENTAL_SPECTACLE_RE.test(text)))) {
    gravitasPts += 3;
  } else if (LARGE_CROWD_RE.test(cleanDesc)) {
    gravitasPts += 2;
  }
  const impact = Math.min(32, corroborationPts + Math.min(18, gravitasPts));

  // ── Pillar 3: Interestingness, Wonder & Sense of Place (0–28) ──
  let distinctiveness = 9;
  if (BUCKET_SACRED_ANCESTRAL_RE.test(text)) distinctiveness += 4.5;
  if (BUCKET_ELEMENTAL_SPECTACLE_RE.test(text)) distinctiveness += 4.5;
  if (BUCKET_ARCHITECTURAL_STAGE_RE.test(text)) distinctiveness += 3.5;
  distinctiveness += isTierS ? 3 : 3 * reach;

  const accessKind = inferAccess(e);
  const isSacredPilgrimage = e?.cat === "Religious" && /\b(?:hajj|pilgrimage|kumbh|magh\s+mela|umrah)\b/i.test(text);
  const isClosedGalaOrTrade = accessKind === "accreditation" && !hasPublicSessions && !isSacredPilgrimage;
  if (isClosedGalaOrTrade) {
    distinctiveness -= 9;
  } else if (!isTierS) {
    if (B2B_TRADE_PENALTY_RE.test(text)) distinctiveness -= 11;
    else if (GENERIC_FORMAT_PENALTY_RE.test(text)) distinctiveness -= 6.5;
    if (GENERIC_OBSERVANCE_STUB_RE.test(text)) distinctiveness -= 9;
  }
  distinctiveness = Math.max(0, Math.min(20, distinctiveness));

  const isGenericHall = !isTierS && GENERIC_CONVENTION_HALL_RE.test(`${e?.venue || ""} ${e?.building || ""}`);
  let placeSpecificity = 0;
  if (e?.coordPrecision === "entrance") placeSpecificity = isGenericHall ? 3 : 7;
  else if (e?.coordPrecision === "building") placeSpecificity = isGenericHall ? 2.5 : 6;
  else if (e?.coordPrecision === "district") placeSpecificity = 5.5;
  else if (e?.coordPrecision === "site") placeSpecificity = 4.5;
  else if (Array.isArray(e?.districts) && e.districts.length) placeSpecificity = 5.5;
  if ((e?.kind === "umbrella" || (Array.isArray(e?.path) && e.path.length >= 2) || (isTierS && Array.isArray(e?.peaks) && e.peaks.length)) && placeSpecificity < 4.5) {
    placeSpecificity = 4.5;
  }
  if (e?.venue && !isGenericHall) placeSpecificity += 0.5;
  if ((e?.building || e?.room) && !isGenericHall) placeSpecificity += 0.5;
  const wonder = Math.min(28, distinctiveness + Math.min(8, placeSpecificity));

  // ── Pillar 4: Verification & Schedule Polish (0–12) ──
  let certainty = e?.status === "confirmed" ? 9 : e?.status === "tentative" ? 5.5 : 2.5;
  if (e?.time && e?.zone) certainty += 2;
  if (hasSessions || e?.room) certainty += 1;
  certainty = Math.min(12, certainty);

  const isChildSession = Boolean(e?.parentId);
  const rawTotal = rarity + impact + wonder + certainty - (isChildSession ? 14 : 0);
  const rankCap = isChildSession ? 68 : isClosedGalaOrTrade ? 64 : 100;
  const rank = Math.max(1, Math.min(rankCap, Math.round(rawTotal)));

  return {
    rank,
    rarity: Math.round(rarity * 10) / 10,
    impact: Math.round(impact * 10) / 10,
    wonder: Math.round(wonder * 10) / 10,
    certainty: Math.round(certainty * 10) / 10,
    rarityBadge: isChildSession ? null : cadence.badge,
  };
}

/**
 * Runtime score for ordering events on a chosen day (or date range) and winning 3D globe label collisions:
 *   rank * (1 + 0.28 / sqrt(duration)) + opening/finale moment surge
 * Child programme sessions (parentId) do not receive the standalone short-duration multiplier so a
 * guided tour or public-admission window never outranks its parent festival on globe labels.
 */
export function dayRankScore(e, chosenDayIndex = null, slot) {
  const base = typeof e?.rank === "number" ? e.rank : rankEvent(e).rank;
  if (e?.parentId) return base;
  const dur = eventDurationDays(e);
  const scaledTimeliness = (base * 0.28) / Math.sqrt(dur);

  let momentSurge = 0;
  if (Number.isInteger(chosenDayIndex)) {
    const peakDays = (e.peaks || []).map(dayIndex);
    const trueStart = dayIndex(e.start);
    const trueEnd = dayIndex(e.end || e.start);
    // A midnight performance belongs to both the evening people plan for
    // and its actual civil date. Do not move its timestamp to the previous day.
    if (isShowDay(e, chosenDayIndex, slot)) return base + scaledTimeliness + 32;
    // Ordinary opening hours are weaker evidence of a one-off moment.
    if (e.time && dur === 1 && e.status === "confirmed" && chosenDayIndex === trueStart) momentSurge = 8;
    if (peakDays.includes(chosenDayIndex)) {
      momentSurge = 14;
    } else if (peakDays.some((pd) => Math.abs(chosenDayIndex - pd) === 1)) {
      momentSurge = 7;
    } else if (peakDays.length === 0) {
      if (chosenDayIndex === trueStart) momentSurge = Math.max(momentSurge, dur > 14 ? 13 : 4);
      else if (chosenDayIndex === trueStart + 1 && dur > 14) momentSurge = 7;
      else if (chosenDayIndex === trueEnd && dur > 7) momentSurge = 5;
    }
    // Dampen mid-run plateau days on multi-month exhibitions (> 45d) outside opening week, peaks, and closing weekend
    if (dur > 45 && momentSurge === 0 && chosenDayIndex > trueStart + 6 && chosenDayIndex < trueEnd - 2) {
      momentSurge = -6;
    }
  }
  return base + scaledTimeliness + momentSurge;
}

export function rarityBadge(e) {
  if (e?.parentId) return null;
  return e?.rarityBadge !== undefined ? e.rarityBadge : classifyCadenceRarity(e).badge;
}

export function isShowDay(e, day, slot = eventSlot(e, { day })) {
  if (e.status !== "confirmed" || isOff(e)) return false;
  return !!slot.show || !!(slot.hours && e.time && e.time < "05:00");
}

export function localDay(zone, now = new Date()) {
  return zone ? dayIndex(localMinute(zone, now)) : civilDay(now);
}

export function eventsOnDay(events, day, context = {}) {
  const scores = new Map(), started = new Set();
  for (const e of events) {
    const slot = eventSlot(e, { ...context, day });
    if (!slot.matches || ((context.period === "now" || context.period === "tonight") && isOff(e))) continue;
    if (slot.day < dayIndex(e.start) && e.status !== "confirmed") continue;
    if (slot.started) started.add(e);
    scores.set(e, dayRankScore(e, slot.day, slot));
  }
  return [...scores.keys()].sort((a,b) => isOff(a) - isOff(b)
    || started.has(a) - started.has(b) || scores.get(b) - scores.get(a)
    || a.name.localeCompare(b.name));
}
