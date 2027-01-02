// Repeated vertices on the edge of adjacent panels, as delivered by the city builder.
import assert from "node:assert/strict";
import { softenDomes, weathered } from "../city-skin.js";
const attribute = (array, itemSize) => ({ array, itemSize, count: array.length/itemSize });
function mesh() {
  const position = [], wall = [], turn = [], low = [];
  for (let tier = 0; tier < 4; tier++) {
    const angle = (tier+.5)*Math.PI/8;
    for (let side = 0; side < 12; side++) {
      const yaw = (side+.5)*Math.PI/6;
      for (const x of [side, (side+1)%12]) {
        position.push(x,tier,0);
        wall.push(0,-1);
        low.push(42,28);
        turn.push(...[Math.cos(angle)*Math.cos(yaw),Math.sin(angle),Math.cos(angle)*Math.sin(yaw)].map(v => Math.round(v*32767)),21);
      }
    }
  }
  return { position: attribute(new Float32Array(position),3), aWall: attribute(new Float32Array(wall),2),
    aLow: attribute(new Float32Array(low),2), aTurn: {...attribute(new Int16Array(turn),4),normalized:true} };
}
const apply = (attributes,defines={}) => softenDomes({child:{geometry:{attributes},material:{defines}}});
const a = mesh(), original = mesh();
apply(a);
assert.notDeepEqual(a.aTurn, original.aTurn);
assert.deepEqual(a.aTurn.array.slice(4,8), a.aTurn.array.slice(8,12));
assert.deepEqual(a.position, original.position);
assert.deepEqual(a.aWall, original.aWall);
assert.deepEqual(a.aLow, original.aLow);
for (let i=3;i<a.aTurn.array.length;i+=4) assert.equal(a.aTurn.array[i],21);
for (const kind of ["flat","pitched","custom","released","separate"]) {
  const b = mesh();
  if (kind === "flat") for(let i=1;i<b.aTurn.array.length;i+=4) b.aTurn.array[i]=32767;
  if (kind === "pitched") b.aWall.array.fill(2);
  if (kind === "released") b.position.array=null;
  if (kind === "separate") for(let i=0;i<b.aLow.array.length;i+=2) b.aLow.array[i]=i;
  const before = structuredClone(b);
  apply(b,kind === "custom" ? {MODEL:true} : {});
  assert.deepEqual(b,before,kind);
}
assert.equal(weathered("other shader"),"other shader");
console.log("Curved lighting, sharp edges, model exclusions and untouched buffers passed");
