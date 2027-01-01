// Every amount on the site in the visitor's own currency. Carried over from Stax's fx.ts: amounts are kept in US dollars,
// each currency has one rate, rates are kept for twelve hours, and without a rate an amount stays in dollars.
// Daily rates of the European Central Bank by way of frankfurter.dev; the site's own table for every other currency.
const KEEP = "small-world.currency", RATES = "small-world.rates.v1", TTL = 12 * 60 * 60 * 1000;
const LIVE = "https://api.frankfurter.dev/v1/latest?base=USD";

const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } }; // private browsing, or Node
const write = (key, value) => { try { localStorage.setItem(key, value); } catch { /* the same */ } };

const table = { USD: 1 }, live = {}; // units of a currency for one dollar
export function addRates(rates) { for (const [code, n] of Object.entries(rates ?? {})) if (n > 0) table[code] = n; }
const perUsd = (code) => live[code] ?? table[code];

// The currency of a region, where the browser says one. Every other region begins in dollars.
const REGIONS = {
  EUR: "AD AT BE BG CY DE EE ES FI FR GR HR IE IT LT LU LV MC ME MT NL PT SI SK SM VA XK", USD: "US PR GU VI AS MP EC SV PA", GBP: "GB", CHF: "CH LI", DKK: "DK GL FO", AUD: "AU KI NR TV", NZD: "NZ CK NU",
};
const OWN = "AE:AED AL:ALL AM:AMD AR:ARS AZ:AZN BA:BAM BD:BDT BO:BOB BR:BRL BY:BYN CA:CAD CL:CLP CN:CNY CO:COP CR:CRC CZ:CZK DO:DOP DZ:DZD EG:EGP ET:ETB GH:GHS GT:GTQ HK:HKD HN:HNL HU:HUF ID:IDR IL:ILS IN:INR IQ:IQD IS:ISK JM:JMD JO:JOD JP:JPY KE:KES KH:KHR KR:KRW KW:KWD KZ:KZT LK:LKR MA:MAD MD:MDL MK:MKD MM:MMK MN:MNT MO:MOP MX:MXN MY:MYR NG:NGN NI:NIO NO:NOK NP:NPR OM:OMR PE:PEN PH:PHP PK:PKR PL:PLN PY:PYG QA:QAR RO:RON RS:RSD RU:RUB RW:RWF SA:SAR SE:SEK SG:SGD TH:THB TN:TND TR:TRY TW:TWD TZ:TZS UA:UAH UG:UGX UY:UYU UZ:UZS VN:VND ZA:ZAR ZM:ZMW";
function first() {
  const kept = read(KEEP);
  if (/^[A-Z]{3}$/.test(kept ?? "")) return kept;
  const region = globalThis.navigator?.language?.match(/-([A-Z]{2})\b/i)?.[1]?.toUpperCase();
  if (!region) return "USD";
  return Object.entries(REGIONS).find(([, list]) => list.split(" ").includes(region))?.[0] ?? OWN.match(new RegExp(`\\b${region}:([A-Z]{3})`))?.[1] ?? "USD";
}
let chosen = first();
/** The currency amounts are shown in: the chosen one, as soon as there is a rate for it */
export const currency = () => (perUsd(chosen) ? chosen : "USD");
export function setCurrency(code) { chosen = code; write(KEEP, code); }

let asked = null;
/** Today's rates. It never holds a page up for long: after two and a half seconds the site's own table does. */
export function loadRates({ fetchImpl = globalThis.fetch, now = Date.now() } = {}) {
  return (asked ??= (async () => {
    const kept = (() => { try { return JSON.parse(read(RATES)); } catch { return null; } })();
    if (kept?.rates) Object.assign(live, kept.rates);
    if (kept && now - kept.at < TTL) return;
    try {
      const r = await fetchImpl(LIVE, { signal: AbortSignal.timeout(2500), credentials: "omit", referrerPolicy: "no-referrer" });
      const rates = Object.fromEntries(Object.entries((await r.json()).rates ?? {}).filter(([, n]) => n > 0));
      if (!Object.keys(rates).length) return;
      Object.assign(live, rates);
      write(RATES, JSON.stringify({ at: now, rates }));
    } catch { asked = null; /* the table stands in, and the next page asks again */ }
  })());
}

const lang = () => globalThis.document?.documentElement?.lang || "en";
/** Two figures are all an estimate has: 127.4 is 130, 184,300 is 180,000 */
export function nearly(n) {
  if (!(n > 0)) return 0;
  const step = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1);
  return Math.round(n / step) * step;
}
/** An estimate in dollars, in the visitor's currency. Dollars stay as they were written. */
export function money(usd) {
  const code = currency(), n = code === "USD" ? Math.round(usd) : nearly(usd * perUsd(code));
  return new Intl.NumberFormat(lang(), { style: "currency", currency: code, currencyDisplay: "narrowSymbol", maximumFractionDigits: n < 10 && code !== "USD" ? 1 : 0, minimumFractionDigits: 0 }).format(n);
}

/** [code, name] of every currency with a rate, by name */
export function currencies() {
  const names = new Intl.DisplayNames(lang(), { type: "currency" });
  return [...new Set([...Object.keys(table), ...Object.keys(live)])].map((code) => [code, names.of(code)]).filter(([code, name]) => name !== code).sort((a, b) => a[1].localeCompare(b[1], lang()));
}
