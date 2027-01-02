// The globe keeps its own white and its own temperatures. By day it has the app's light; in dark mode the room goes dark and one lamp is left, high on the left, so it turns into its own shadow as a real planet does.
import { onLook } from "./look.js?v=2028.44";
const NIGHT = { ambientIntensity: .03, hemiIntensity: .02, frontIntensity: .02, keyIntensity: 2.3, keyAzimuth: -62, keyElevation: 30, fillIntensity: .02, rimIntensity: .06, accentIntensity: .02 };
const SHINE = .07; let skin = null, usual = null; // how much of the room the globe itself reflects
export const nightSkin = (material) => { skin = material; };
export function atNight(rig) {
  const own = rig.update; let dark = false; onLook((d) => { dark = d; });
  rig.update = () => {
    if (skin && dark && skin.envMapIntensity !== SHINE) { usual = skin.envMapIntensity; skin.envMapIntensity = SHINE; }
    if (skin && !dark && usual != null) { if (skin.envMapIntensity === SHINE) skin.envMapIntensity = usual; usual = null; }
    if (!dark) return own();
    const day = { ...rig.settings }; Object.assign(rig.settings, NIGHT); own(); Object.assign(rig.settings, day);
  };
}
