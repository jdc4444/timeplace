// The regional map, where OpenCities does not have the place: plain white buildings on pale ground.
const TILES = "https://basemaps.arcgis.com/arcgis/rest/services/World_Basemap_v2/VectorTileServer";
const DAY = { land: "#f3f3f1", water: "#d3d9dd", line: "#ffffff", road: "#b2b2b1", edge: "#858384", wall: "#ffffff" };
const NIGHT = { land: "#141823", water: "#0a0d15", line: "#232a37", road: "#6e665a", edge: "#1b202c", wall: "#39404f" };

// Roads need a darker edge to stay legible on sunlit terrain. Leave
// paths, railways and other linework in the original white palette.
function lineColor(id, c) {
  if (!/^Road(?: |\/|$)/i.test(id)) return c.line;
  return /casing/i.test(id) ? c.edge : c.road;
}

const bases = new Map();
function plainBase({ VectorTileLayer, Basemap }, c) {
  if (!bases.has(c)) bases.set(c, (async () => {
    const layer = new VectorTileLayer({ url: TILES });
    await layer.load();
    for (const { id, type } of layer.currentStyleInfo.style.layers) {
      const wet = /water|marine|ocean|river|lake|bathym/i.test(id);
      if (type === "background") layer.setPaintProperties(id, { "background-color": c.land });
      else if (type === "fill") layer.setPaintProperties(id, { "fill-color": wet ? c.water : c.land, "fill-outline-color": wet ? c.water : c.land });
      else if (type === "line" && !/boundary|contour/i.test(id)) layer.setPaintProperties(id, { "line-color": wet ? c.water : lineColor(id, c) });
      else layer.setStyleLayerVisibility(id, "none");
    }
    return new Basemap({ baseLayers: [layer] });
  })().catch(() => { bases.delete(c); return c === NIGHT ? "dark-gray-vector" : "gray-vector"; }));
  return bases.get(c);
}

const walls = (color) => ({
  type: "simple",
  symbol: { type: "mesh-3d", symbolLayers: [{ type: "fill", material: { color, colorMixMode: "replace" } }] },
});

/** Dresses the scene. `look` is white, night, or the name of an ordinary basemap. */
export async function dress(view, look, buildings, modules) {
  const c = look === "night" ? NIGHT : DAY;
  for (const layer of buildings) if (layer && layer.swWall !== c.wall) { layer.swWall = c.wall; layer.renderer = walls(c.wall); }
  if (view.swLook === look) return;
  view.swLook = look;
  const base = look === "white" || look === "night" ? await plainBase(modules, c) : look;
  if (view.swLook === look && !view.destroyed) view.map.basemap = base;
}
