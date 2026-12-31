// Where Nearest, Anywhere, weather forecasts and building outlines are answered. A working copy
// has its own server; the public static site sends lookups to the owner's PC.
const host = globalThis.location?.hostname || "";
const isPublicStaticSite =
  host === "futuro.studio" || host.endsWith(".futuro.studio") || host.endsWith(".github.io");
export const lookups = globalThis.smallWorldLookups ?? (isPublicStaticSite ? "https://jdc.tail052128.ts.net" : "");
