// Three uses vertical field of view. SceneView measures it across the diagonal.
// Match the ground distance per pixel under both camera centres, looking north.
export function sceneAltitude(heightInRadii, verticalFov, aspect, diagonalFov = 55) {
  const half = Math.PI / 360;
  return heightInRadii * 6378137 * Math.tan(verticalFov * half) * Math.hypot(1, aspect)
    / Math.tan(diagonalFov * half);
}

export const ENTRY_HEIGHT = 0.65; // in Earth radii
const smooth = t => t * t * (3 - 2 * t);

// Keep moving toward the selected region even on a cold map load. A warm map
// can take over once the rotation finishes. The two paths meet at the same speed.
export function approach(startHeight, elapsed) {
  const t = Math.min(1, elapsed / 1050);
  const turn = smooth(Math.min(1, elapsed / 900));
  const speed = Math.log(startHeight / ENTRY_HEIGHT) * 1.5 / 1050;
  const drift = Math.max(0, elapsed - 1050) * speed;
  const height = startHeight * (ENTRY_HEIGHT / startHeight) ** (t * t * (1.5 - 0.5 * t))
    * Math.exp(-drift / (1 + drift));
  return { height, turn, speed: speed / (1 + drift) ** 2 };
}

// Travel in log distance, so each successive doubling of scale takes a similar
// amount of time. Accelerate out of any wait without snapping the camera.
export function descent(entry, elapsed, metresPerRadius) {
  const speed = 0.00285;
  const ramp = Math.min(1, elapsed / 480);
  const distance = elapsed * speed - (speed - entry.speed) * 480 * ramp * (1 - ramp / 2);
  const height = entry.height * Math.exp(-distance);
  const blend = smooth(Math.min(1, elapsed / 600));
  const altitude = Math.max(11000, height * metresPerRadius);
  return { height, blend, altitude, done: altitude === 11000 };
}

// Match the incoming ArcGIS view to OpenCities. Its perspective camera uses a
// vertical lens and places the aim point 10% below screen centre. Shift the
// initial aim back along the sight line, then glide to the selected spot.
export function detailPose({ lat, lng, distance, width, height, heading, tilt, fov, horizontal }, t) {
  const rad = Math.PI / 180;
  const lens = Math.tan((width < 640 && width / height < 0.8 ? 54 : 38) * rad / 2);
  const down = (90 - tilt) * rad;
  const rise = down + Math.atan(0.2 * lens);
  const slant = horizontal / Math.cos(down);
  const matched = slant * Math.tan(fov * rad / 2) / (Math.hypot(1, width / height) * lens);
  const start = Math.max(distance, Math.min(distance * 4, matched * Math.sin(down) / Math.sin(rise)));
  const remaining = 1 - smooth(t);
  const back = start * (Math.sin(rise) / Math.tan(down) - Math.cos(rise)) * remaining;
  return {
    at: [
      lat - Math.cos(heading * rad) * back / 111320,
      lng - Math.sin(heading * rad) * back / (111320 * Math.max(0.1, Math.cos(lat * rad))),
    ],
    facing: heading,
    rise: 0.5 + (rise - 0.5) * remaining,
    distance: distance * (start / distance) ** remaining,
  };
}

// Search can return a nearby building even when its name didn't match.
// Never borrow that building's height, outline, Wikipedia article or camera.
export function matchedBuilding(selection, hit) {
  if (!hit?.found || !hit.nameMatched || selection.coordPrecision === "district") return null;
  const dy = (hit.lat - selection.lat) * 111320;
  const dx = (hit.lng - selection.lng) * 111320 * Math.cos(selection.lat * Math.PI / 180);
  const limit = selection.coordPrecision === "city" ? 8000 : selection.coordPrecision === "site" ? 800 : 250;
  return Math.hypot(dx, dy) <= limit ? hit : null;
}

// A nearby roof seen along a ray can belong to the next building over.
export function insideFootprint(point, rings) {
  if (!point || !rings?.length) return false;
  const { longitude: x, latitude: y } = point;
  return rings.some(ring => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [a, b] = ring[i], [c, d] = ring[j];
      if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) inside = !inside;
    }
    return inside;
  });
}
