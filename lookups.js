// Where Nearest, Anywhere, weather forecasts and building outlines are answered. A working copy
// has its own server; the public static site sends lookups to the owner's PC, with a 60-second
// circuit-breaker so sleeping/rebooting PC hardware never stalls globe, Nicetime, or 3D City views.
const host = globalThis.location?.hostname || "";
const isPublicStaticSite =
  host === "futuro.studio" || host.endsWith(".futuro.studio") || host.endsWith(".github.io");
export const lookups = globalThis.smallWorldLookups ?? (isPublicStaticSite ? "https://jdc.tail052128.ts.net" : "");

const CIRCUIT_COOLDOWN_MS = 60_000;
let pcDownUntil = 0;

// The owner's own devices share a private network with the PC, and there the address above leads to a private one.
// Browsers may refuse that to a public page, or first ask whether it is allowed. The same questions then go through
// a second public address, which passes them on to the same PC. Everyone else never needs it.
const second = globalThis.smallWorldLookups || !isPublicStaticSite ? "" : "https://lookups.futuro.studio";
let answered = false, refused = false, why = "";

/** Why the last question had no answer, in words for the page. */
export const whyNoAnswer = () => why || "The place lookup didn't answer. It may be busy.";
const reason = (status) => status === 429 ? "Too many questions at once. Wait a few seconds."
  : status === 502 ? "The place lookup is switched off right now." : "The place lookup didn't answer. It may be busy.";

export async function reach(path, { fetchImpl = globalThis.fetch, ...init } = {}) {
  const at = (base) => fetchImpl(`${base}${path}`, init);
  const told = (r) => { why = r.ok ? "" : reason(r.status); return r; };
  if (!second) return told(await at(lookups));
  let asked = null;
  const around = () => (asked ??= at(second).then((r) => { if (!refused && r.status >= 500) throw Object.assign(new Error(`Second address: ${r.status}`), { status: r.status }); return r; }));
  if (refused) return told(await around());
  const first = at(lookups).then((r) => { answered = true; return r; }).catch(async (error) => {
    if (init.signal?.aborted) { why = reason(0); throw error; }
    const r = await around().catch((e) => { why = e.status ? reason(e.status) : "This browser couldn't reach the place lookup."; throw error; });
    refused = true; // the PC is there, only the way to it is closed
    return r;
  });
  if (answered) return told(await first);
  // Until a browser has its owner's permission it says nothing at all, so the second address is asked as well.
  let timer;
  const waiting = new Promise((done) => { timer = setTimeout(() => around().then(done, () => {}), 3000); });
  try { return told(await Promise.race([first, waiting])); } finally { clearTimeout(timer); first.catch(() => {}); }
}

/** The city this connection seems to be in, or null. A guess: a VPN or a phone network can put it somewhere else. */
export async function cityOfConnection({ fetchImpl = globalThis.fetch } = {}) {
  if (!second) return null;
  try {
    const r = await fetchImpl(`${second}/api/where`, { signal: AbortSignal.timeout(5000) });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

/** Whether one more of Google's lists may be asked for: "" is yes, otherwise why not. Google gives a number for nothing and
 *  doesn't stop by itself, so they are counted, and without a count nothing is asked. */
export async function mayAskGoogle({ fetchImpl = globalThis.fetch } = {}) {
  if (!second) return "uncounted";
  try {
    const r = await fetchImpl(`${second}/api/google-list`, { signal: AbortSignal.timeout(5000) });
    const { ok, why } = r.ok ? await r.json() : {};
    return ok ? "" : why || "uncounted";
  } catch { return "uncounted"; }
}

export function resetLookupsCircuit() {
  pcDownUntil = 0;
}

export function isLookupsCircuitOpen(now = Date.now()) {
  return Boolean(lookups) && now < pcDownUntil;
}

export async function fetchFromLookups(path, { timeoutMs = 4500, fetchImpl = globalThis.fetch, now = Date.now(), ...init } = {}) {
  if (lookups && now < pcDownUntil) {
    throw new Error("PC lookups temporarily offline (circuit open)");
  }
  let resp;
  try {
    resp = await reach(path, {
      ...init,
      fetchImpl,
      signal: init.signal ?? AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    if (lookups) pcDownUntil = Date.now() + CIRCUIT_COOLDOWN_MS;
    throw err;
  }
  if (lookups && (resp.status === 502 || resp.status === 503 || resp.status === 504)) {
    pcDownUntil = Date.now() + CIRCUIT_COOLDOWN_MS;
    throw new Error(`PC lookups gateway unavailable (${resp.status})`);
  }
  if (lookups && resp.ok) {
    pcDownUntil = 0;
  }
  return resp;
}
