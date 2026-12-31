// Where Nearest, Anywhere, weather forecasts and building outlines are answered. A working copy
// has its own server; the public static site sends lookups to the owner's PC, with a 60-second
// circuit-breaker so sleeping/rebooting PC hardware never stalls globe, Nicetime, or 3D City views.
const host = globalThis.location?.hostname || "";
const isPublicStaticSite =
  host === "futuro.studio" || host.endsWith(".futuro.studio") || host.endsWith(".github.io");
export const lookups = globalThis.smallWorldLookups ?? (isPublicStaticSite ? "https://jdc.tail052128.ts.net" : "");

const CIRCUIT_COOLDOWN_MS = 60_000;
let pcDownUntil = 0;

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
    resp = await fetchImpl(`${lookups}${path}`, {
      ...init,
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
