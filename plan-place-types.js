import { KINDS } from "./kinds.js";

export const placeTypes = KINDS.flatMap(group => group.types);
export const placeTypeNames = new Map(placeTypes.map(({ type, kind }) => [type, kind]));

// Legacy Plan indexes have broader coverage than individual Places types.
const groups = {
  aquarium: "aquarium", artmuseum: "art_museum art_gallery", beach: "beach",
  castle: "castle", church: "church cathedral basilica", concert: "concert_hall live_music_venue music_venue",
  desert: "desert", forest: "woods forest", garden: "garden botanical_garden",
  glacier: "glacier", golf: "golf_course", hotspring: "public_bath hot_spring spa",
  lake: "lake", mall: "shopping_mall", market: "market farmers_market food_court flea_market",
  mosque: "mosque", mountain: "mountain_peak hiking_area", museum: "museum art_museum history_museum science_museum",
  nightclub: "night_club", opera: "opera_house", palace: "palace", park: "national_park nature_preserve",
  ruins: "archaeological_site", sacred: "church cathedral mosque buddhist_temple hindu_temple shinto_shrine synagogue",
  skate: "skateboard_park skatepark", ski: "ski_resort", temple: "buddhist_temple hindu_temple shinto_shrine",
  theater: "performing_arts_theater theater", themepark: "amusement_park roller_coaster", tower: "observation_deck tower",
  volcano: "volcano", waterfall: "waterfall", winery: "winery vineyard", zoo: "zoo",
  architecture: "architectural_landmark cultural_landmark skyscraper bridge palace castle observation_deck",
  cinema: "movie_theater film_museum", books: "book_store library", sportsite: "stadium arena sports_complex",
  heritage: "historical_landmark cultural_landmark historical_place museum archaeological_site",
};
const byType = new Map();
for (const [id, types] of Object.entries(groups)) {
  for (const type of types.split(" ")) {
    if (!byType.has(type)) byType.set(type, []);
    byType.get(type).push(id);
  }
}
const sights = new Set("historical_landmark cultural_landmark historical_place tourist_attraction museum art_museum castle palace church mosque buddhist_temple national_park garden waterfall archaeological_site observation_deck".split(" "));

export function indexesFor({ type, subkind }) {
  const kinds = new Set(byType.get(type));
  if (placeTypeNames.has(type)) kinds.add(type);
  if (sights.has(type)) kinds.add("sights");
  if (/restaurant$|^(?:market|farmers_market|food_court|cafe|coffee_shop|coffee_roastery|bakery|pastry_shop|diner|tea_house)$/.test(type)) kinds.add("food");
  if (subkind === "dive_site") kinds.add("dive");
  if (subkind === "surf_break") kinds.add("surf");
  if (subkind === "modern_architecture" || subkind === "designed_landscape") kinds.add("architecture");
  if (subkind === "hot_spring_town") kinds.add("hotspring");
  if (subkind === "ancient_site" || subkind === "archaeological_site") kinds.add("ruins");
  return [...kinds];
}
