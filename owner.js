// The owner can lift the daily Google limit for his own browsing, without lifting it for agents or other visitors.
// He opens the site once with ?owner=<token> — the token is a secret the lookup service knows. It is kept in this
// browser and sent with each Google lookup, which the service then does not count. Nobody else carries the token, so
// agents testing the site stay capped. ?owner=off forgets it again.
const KEY = "sw.owner";
try {
  const t = new URLSearchParams(location.search).get("owner");
  if (t === "off") localStorage.removeItem(KEY);
  else if (t) localStorage.setItem(KEY, t);
} catch { /* private browsing: no token, so the limit applies as usual */ }

/** "&me=<token>" when this browser is the owner's, else "". Appended to a Google lookup so the service skips the cap. */
export function ownerTag() {
  try { const t = localStorage.getItem(KEY); return t ? "&me=" + encodeURIComponent(t) : ""; } catch { return ""; }
}
