// The regional map, where OpenCities does not have the place: plain white buildings on pale ground.
const TILES = "https://basemaps.arcgis.com/arcgis/rest/services/World_Basemap_v2/VectorTileServer";
const LAND = "#f3f3f1", WATER = "#d3d9dd", LINE = "#ffffff";

// Roads need a darker edge to stay legible on sunlit terrain. Leave
// paths, railways and other linework in the original white palette.
const ROAD = "#b2b2b1", ROAD_EDGE = "#858384";
function lineColor(id) {
  if (!/^Road(?: |\/|$)/i.test(id)) return LINE;
  return /casing/i.test(id) ? ROAD_EDGE : ROAD;
}

let white = null;
function whiteBase({ VectorTileLayer, Basemap }) {
  return white ??= (async () => {
    const layer = new VectorTileLayer({ url: TILES });
    await layer.load();
    for (const { id, type } of layer.currentStyleInfo.style.layers) {
      const wet = /water|marine|ocean|river|lake|bathym/i.test(id);
      if (type === "background") layer.setPaintProperties(id, { "background-color": LAND });
      else if (type === "fill") layer.setPaintProperties(id, { "fill-color": wet ? WATER : LAND, "fill-outline-color": wet ? WATER : LAND });
      else if (type === "line" && !/boundary|contour/i.test(id)) layer.setPaintProperties(id, { "line-color": wet ? WATER : lineColor(id) });
      else layer.setStyleLayerVisibility(id, "none");
    }
    return new Basemap({ baseLayers: [layer] });
  })().catch(() => { white = null; return "gray-vector"; });
}

const WALL = {
  type: "simple",
  symbol: { type: "mesh-3d", symbolLayers: [{ type: "fill", material: { color: "#ffffff", colorMixMode: "replace" } }] },
};

/** Dresses the scene. `look` is white, or the name of an ordinary basemap. */
export async function dress(view, look, buildings, modules) {
  for (const layer of buildings) if (layer && !layer.swWhite) { layer.swWhite = true; layer.renderer = WALL; }
  if (view.swLook === look) return;
  view.swLook = look;
  const base = look === "white" ? await whiteBase(modules) : look;
  if (view.swLook === look && !view.destroyed) view.map.basemap = base;
}
