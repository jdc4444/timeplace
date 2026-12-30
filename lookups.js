// Where Nearest, Anywhere and the building outlines are answered. A working copy has its
// own server; the public site is only files, so there the lookups go to the owner's PC.
export const lookups = globalThis.smallWorldLookups
  ?? (globalThis.location?.hostname.endsWith(".github.io") ? "https://jdc.tail052128.ts.net" : "");
