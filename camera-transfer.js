// Import a deliberately exported file. A transfer never reads across origins,
// carries other browser data or changes the original viewer's saved cameras.
export const originals = ["smallworld-3d-cameras-v1","wikiworld-cameras","localworld-cameras"];
export const imported = "world.imported-cameras.1";
const bounded=(x,n)=>Number.isFinite(x) && Math.abs(x)<=n;
function pose(raw) {
  const p=raw?.orbit;
  if (Array.isArray(p?.at) && p.at.length===2 && bounded(p.at[0],90) && bounded(p.at[1],180)
      && bounded(p.facing,3600) && Number.isFinite(p.rise) && p.rise>0 && p.rise<Math.PI/2
      && bounded(p.distance,25000) && p.distance>=10 && bounded(p.height ?? 0,9999)) {
    return {orbit:{at:p.at,facing:p.facing,rise:p.rise,distance:p.distance,height:p.height??0}};
  }
  if (!raw) return;
  const latitude=raw.position?.latitude??raw.position?.y??raw.lat, longitude=raw.position?.longitude??raw.position?.x??raw.lng;
  const z=raw.position?.z??raw.z, heading=raw.heading, tilt=raw.tilt??(90+raw.pitch);
  if (bounded(latitude,90) && bounded(longitude,180) && bounded(z,25000) && bounded(heading,3600) && bounded(tilt,180)) {
    return {position:{latitude,longitude,z},heading,tilt,...(bounded(raw.fov,169) && raw.fov>1 && {fov:raw.fov})};
  }
}
export function cameras(data) {
  const out=Object.create(null);
  for (const [key,value] of Object.entries(data??{}).slice(0,2000)) {
    if (!key.trim() || key.length>240 || /[\x00-\x1f]/.test(key) || Object.hasOwn(Object.prototype,key)) continue;
    const view=pose(value);
    if (view) out[key]=view;
  }
  return out;
}
export function readViews(storage) {
  const result=Object.create(null);
  for (const id of [imported,...originals].reverse()) {
    try { Object.assign(result,cameras(JSON.parse(storage.getItem(id)))); } catch {}
  }
  return result;
}
