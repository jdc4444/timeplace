// Small World 2027 · Places Inherent Worth & Personal `Me` Fit Engine
// Shared pure module (zero DOM or Node-only APIs) used by both server/place-enrich.mjs and public/places-mode.js:
//   1. rankPlaceWorth(place): 1–100 general inherent interestingness across landmarks, beaches, golf courses,
//      temples, museums, parks, baths, markets, cafés, and neighborhood gems.
//   2. personalPlaceMultiplier(place, me): gentle 0.84–1.32 personal fit multiplier from `Me` answers
//      (returns 1.0 when `Me` is unanswered so defaults never shift unasked).
//   3. orderGroupsForMe(frontGroups, restGroups, me): reorders Places front-page categories and promotes
//      matching kinds (golf, beach, baths/wellness, temples, food/markets, art, film/books) when `Me` has answers.
//   4. selectWhileYouAreHere(anchor, candidates, { me, limit }): selects complementary walkable discoveries
//      around an open place rather than repeating the same category.

import { estimatePlacePriceTier, NO_CEILING_USD } from "./costs.js?v=2028.51";

const clamp = (low, high, v) => Math.max(low, Math.min(high, v));
const tapWeight = (rank) => (rank < 0 ? 0 : 0.76 ** rank);
const firstMatchWeight = (list, pred) => {
  if (!Array.isArray(list) || !list.length) return 0;
  const idx = list.findIndex(pred);
  return idx < 0 ? 0 : tapWeight(idx);
};

// ── Category & Signal Dictionaries ──

const HERITAGE_ANCHOR_RE =
  /\b(?:unesco|world\s+heritage|national\s+monument|national\s+historic|archaeological|acropolis|colosseum|pantheon|parthenon|alhambra|angkor|taj\s+mahal|machu\s+picchu|petra|forbidden\s+city|grand\s+palace|wat\s+arun|wat\s+pho|borobudur|hagia\s+sophia|sagrada\s+fam[ií]lia|notre[- ]dame|louvre|uffizi|prado|rijksmuseum|british\s+museum|metropolitan\s+museum|guggenheim|tate\s+modern|mus[eé]e\s+d['’]orsay|teatro\s+alla\s+scala|palais\s+garnier|sydney\s+opera|musikverein|carnegie\s+hall)\b/i;

const GOLF_CHAMPIONSHIP_RE =
  /\b(?:links|championship|royal\s+|old\s+course|st\s*\.?\s*andrews|pebble\s+beach|augusta|pinehurst|ballybunion|turnberry|carnoustie|muirfield|royal\s+county\s+down|portrush|bandon\s+dunes|tpc\s+|country\s+club|18[- ]hole|36[- ]hole|nicklaus|pete\s+dye|alistair\s+mackenzie|donald\s+ross|robert\s+trent\s+jones|tom\s+fazio)\b/i;
const GOLF_MINOR_RE = /\b(?:driving\s+range|mini[- ]?golf|putt[- ]?putt|putting|adventure\s+golf|pitch\s+(?:and|&)\s+putt|indoor\s+golf|simulator)\b/i;

const BEACH_EXCELLENCE_RE =
  /\b(?:cove|bay|lagoon|cala\s+|praia\s+|playa\s+|plage\s+|spiaggia\s+|pantai\s+|ka['’]?anapali|waikiki|bondi|copacabana|ipanema|anse\s+|white\s+sand|coral|reef|surf|marine\s+reserve|national\s+seashore|blue\s+flag|peninsula|cape|dunes)\b/i;
const BEACH_MINOR_RE = /\b(?:dog\s+beach|boat\s+ramp|industrial|port\s+authority|sewage|parking)\b/i;

const SACRED_STATURE_RE =
  /\b(?:cathedral|basilica|abbey|minster|duomo|grand\s+mosque|jami|wat\s+|taisha|jing[uū]|dera\b|-ji\b|monastery|cloister|synagogue|mandir|kovil|gurdwara|pagoda|stupa|pilgrimage|ancient|century|imperial|royal)\b/i;

const NATURE_STATURE_RE =
  /\b(?:national\s+park|biosphere|botanical|arboretum|conservatory|canyon|gorge|waterfall|falls|glacier|fjord|volcano|crater|caldera|peak|summit|mount\s+|monte\s+|mont\s+|old[- ]growth|redwood|wildlife\s+refuge|nature\s+reserve)\b/i;

const BATH_WELLNESS_RE = /\b(?:onsen|sent[oō]|hammam|thermae|thermal\s+bath|hot\s+spring|baths?\s+of|kurhaus|banya|sauna)\b/i;

const MARKET_FOOD_CRAFT_RE =
  /\b(?:central\s+market|night\s+market|farmers['’]?\s+market|mercato|mercado|march[eé]|souk|souq|bazaar|tsukiji|nishiki|borough\s+market|boqueria|food\s+hall|hawker|roastery|p[aâ]tisserie|boulangerie|teahouse|chashitsu|izakaya|trattoria|osteria|bistro|brasserie|michelin|historic\s+caf[eé])\b/i;

const GENERIC_CHAIN_RE =
  /\b(?:mcdonald['’]?s|burger\s+king|kfc|wendy['’]?s|subway|domino['’]?s|pizza\s+hut|taco\s+bell|starbucks|costa\s+coffee|dunkin['’]?|tim\s+hortons|7[- ]?eleven|circle\s+k|walmart|carrefour|tesco|aldi|lidl|ikea|shell|bp\b|esso|chevron|exxon|mobil|atm\b|parking\s+garage|self\s+storage|laundromat|car\s+wash)\b/i;

const OUTDOOR_QUIET_TYPES = new Set([
  "beach", "island", "lake", "mountain_peak", "nature_preserve", "river", "scenic_spot", "woods",
  "botanical_garden", "garden", "national_park", "state_park", "hiking_area", "park", "city_park",
  "wildlife_refuge", "public_bath", "spa", "tea_house", "library", "buddhist_temple", "shinto_shrine", "monastery",
]);

const LIVELY_TYPES = new Set([
  "night_club", "live_music_venue", "casino", "amusement_park", "market", "flea_market",
  "farmers_market", "plaza", "stadium", "arena", "concert_hall", "comedy_club", "karaoke", "bar",
]);

const INTEREST_TO_TYPES = {
  nature: new Set(["national_park", "state_park", "nature_preserve", "botanical_garden", "mountain_peak", "lake", "woods", "island", "beach", "hiking_area", "scenic_spot", "garden", "wildlife_refuge", "river", "aquarium", "planetarium"]),
  beach: new Set(["beach", "island", "marina", "scenic_spot", "ferry_terminal", "water_park"]),
  food: new Set([
    "farmers_market", "market", "coffee_shop", "coffee_roastery", "cafe", "bakery", "pastry_shop",
    "tea_house", "restaurant", "fine_dining_restaurant", "pizza_restaurant", "ramen_restaurant",
    "sushi_restaurant", "seafood_restaurant", "vegetarian_restaurant", "vegan_restaurant",
    "italian_restaurant", "diner", "food_court", "vineyard", "bar", "cocktail_bar", "wine_bar", "pub",
  ]),
  art: new Set(["art_museum", "art_gallery", "sculpture", "museum", "art_studio", "cultural_center"]),
  architecture: new Set(["cultural_landmark", "historical_landmark", "castle", "bridge", "observation_deck", "plaza", "church", "mosque", "cathedral", "opera_house", "library", "city_hall"]),
  history: new Set(["historical_landmark", "historical_place", "history_museum", "castle", "monument", "museum", "cultural_landmark"]),
  music: new Set(["opera_house", "concert_hall", "philharmonic_hall", "live_music_venue", "amphitheatre", "auditorium", "night_club"]),
  theater: new Set(["performing_arts_theater", "opera_house", "amphitheatre", "auditorium", "comedy_club", "concert_hall"]),
  "film-books": new Set(["library", "book_store", "movie_theater", "cultural_center", "art_gallery", "museum"]),
  sport: new Set(["golf_course", "ski_resort", "stadium", "arena", "cycling_park", "skateboard_park", "adventure_sports_center", "hiking_area", "swimming_pool", "tennis_court", "race_course", "marina"]),
  wellness: new Set(["public_bath", "spa", "botanical_garden", "garden", "tea_house", "swimming_pool", "nature_preserve"]),
  spiritual: new Set(["buddhist_temple", "shinto_shrine", "hindu_temple", "church", "mosque", "synagogue", "cemetery", "garden"]),
  festivals: new Set(["plaza", "amphitheatre", "cultural_center", "event_venue", "opera_house", "concert_hall", "stadium", "market"]),
  shopping: new Set(["market", "flea_market", "farmers_market", "book_store", "gift_shop", "tea_store", "thrift_store", "jewelry_store"]),
  party: new Set(["night_club", "live_music_venue", "bar", "casino", "plaza", "amusement_park", "dance_hall", "karaoke"]),
};

const NATURE_SUBTYPES = {
  mountain: { types: new Set(["mountain_peak", "hiking_area", "ski_resort", "observation_deck"]), re: /\b(?:mountain|peak|summit|alp|ridge|cordillera|massif|crag|highland)\b/i },
  "islands-coasts": { types: new Set(["island", "beach", "scenic_spot", "ferry_terminal", "marina"]), re: /\b(?:island|isle|archipelago|coast|headland|sea\s+cliff|cape|peninsula|cove|atoll|lighthouse)\b/i },
  forest: { types: new Set(["woods", "national_park", "state_park", "nature_preserve"]), re: /\b(?:forest|woods|woodland|grove|redwood|sequoia|cedar|bamboo|pine|old[- ]growth|taiga)\b/i },
  lake: { types: new Set(["lake", "marina", "scenic_spot"]), re: /\b(?:lake|loch|lagoon|fjord|fiord|sound|tarn|crater\s+lake|reservoir)\b/i },
  "waterfalls-rivers": { types: new Set(["river", "scenic_spot", "hiking_area", "national_park"]), re: /\b(?:waterfall|falls|cascade|cataract|river|rapids|gorge|stream|valley)\b/i },
  "canyons-caves": { types: new Set(["national_park", "nature_preserve", "scenic_spot", "hiking_area"]), re: /\b(?:canyon|gorge|ravine|cave|cavern|grotto|cenote|karst|arch|badlands|cliff)\b/i },
  "volcanoes-springs": { types: new Set(["mountain_peak", "public_bath", "national_park", "scenic_spot"]), re: /\b(?:volcano|crater|caldera|lava|geyser|geothermal|hot\s+spring|onsen|thermal|fumarole)\b/i },
  "reefs-marine": { types: new Set(["beach", "island", "aquarium", "nature_preserve", "marina"]), re: /\b(?:coral|reef|marine|atoll|lagoon|kelp|snorkel|dive|diving|tide\s*pool|sea\s+turtle|whale)\b/i },
  wildlife: { types: new Set(["wildlife_refuge", "national_park", "nature_preserve", "zoo", "aquarium"]), re: /\b(?:wildlife|safari|sanctuary|bird|penguin|whale|dolphin|seal|reserve|refuge|conservation|migration)\b/i },
  desert: { types: new Set(["national_park", "nature_preserve", "scenic_spot"]), re: /\b(?:desert|dune|oasis|badlands|mesa|wadi|sahara|atacama|mojave|salt\s+flat|salar|arid)\b/i },
  glacier: { types: new Set(["national_park", "mountain_peak", "scenic_spot"]), re: /\b(?:glacier|icefield|iceberg|polar|arctic|antarctic|fjord|tundra|snowfield)\b/i },
  "meadows-valleys": { types: new Set(["park", "nature_preserve", "vineyard", "hiking_area"]), re: /\b(?:meadow|valley|prairie|pasture|steppe|pampas|glen|dale|moor|grassland|countryside)\b/i },
  field: { types: new Set(["park", "nature_preserve", "vineyard"]), re: /\b(?:meadow|valley|prairie|pasture|steppe|countryside)\b/i },
  gardens: { types: new Set(["botanical_garden", "garden", "park"]), re: /\b(?:botanic(?:al)?|arboretum|conservatory|glasshouse|rose\s+garden|cherry\s+blossom|sakura|orchid|lotus|garden)\b/i },
  wetlands: { types: new Set(["nature_preserve", "wildlife_refuge", "national_park", "river"]), re: /\b(?:jungle|rainforest|cloud\s+forest|mangrove|delta|marsh|wetland|bayou|pantanal|estuary|swamp)\b/i },
  "night-sky": { types: new Set(["planetarium", "observation_deck", "national_park", "scenic_spot"]), re: /\b(?:observatory|planetarium|dark[- ]sky|stargaz|astronomy|telescope|aurora|northern\s+lights|eclipse)\b/i },
};

const BEACH_SUBTYPES = {
  "calm-lagoons": { types: new Set(["beach", "island"]), re: /\b(?:calm|lagoon|bay|sheltered|shallow|turquoise|family|clear\s+water)\b/i },
  "wild-coves": { types: new Set(["beach", "scenic_spot"]), re: /\b(?:cove|cala|cliff|wild|remote|hidden|headland|rocky|dramatic)\b/i },
  "surf-breaks": { types: new Set(["beach"]), re: /\b(?:surf|swell|break|wave|point|pipeline|windsurf|kitesurf)\b/i },
  "reefs-snorkel": { types: new Set(["beach", "island", "nature_preserve"]), re: /\b(?:reef|coral|snorkel|dive|marine|atoll|fish|turtle)\b/i },
  islands: { types: new Set(["island", "ferry_terminal", "marina", "beach"]), re: /\b(?:island|isle|cay|atoll|archipelago|ferry)\b/i },
  "dunes-walks": { types: new Set(["beach", "nature_preserve", "hiking_area"]), re: /\b(?:dune|strand|seashore|miles\s+of|coastal\s+walk|spit|promontory)\b/i },
  "beach-towns": { types: new Set(["beach", "marina", "plaza", "ferry_terminal"]), re: /\b(?:promenade|boardwalk|pier|harbor|harbour|esplanade|seafront|waterfront|quayside)\b/i },
  "beach-clubs": { types: new Set(["beach", "bar", "cafe", "restaurant"]), re: /\b(?:beach\s+club|lido|cabana|chiringuito|sunset|seaside\s+caf)\b/i },
  "swimming-holes": { types: new Set(["swimming_pool", "beach", "river", "lake"]), re: /\b(?:tidal\s+pool|rock\s+pool|ocean\s+pool|lido|cenote|swimming\s+hole|baths)\b/i },
};

const FOOD_SUBTYPES = {
  "street-food": { types: new Set(["market", "flea_market", "farmers_market", "ramen_restaurant", "food_court"]), re: /\b(?:street\s+food|hawker|night\s+market|food\s+stall|food\s+cart|taquer|banh\s+mi|kebab|snack)\b/i },
  markets: { types: new Set(["farmers_market", "market", "flea_market", "asian_grocery_store", "food_court"]), re: /\b(?:market|mercato|mercado|march[eé]|bazaar|souk|food\s+hall|produce|cheese|spice)\b/i },
  "cafes-bakeries": { types: new Set(["coffee_shop", "coffee_roastery", "cafe", "bakery"]), re: /\b(?:caf[eé]|coffee|roaster|espresso|pour[- ]over|coffeehouse|kissaten)\b/i },
  "bakeries-pastry": { types: new Set(["bakery", "pastry_shop", "cafe", "coffee_shop"]), re: /\b(?:bakery|boulangerie|p[aâ]tisserie|pastry|viennoiserie|bread|sourdough|gelato|confection|wagashi)\b/i },
  "local-classics": { types: new Set(["restaurant", "ramen_restaurant", "pizza_restaurant", "italian_restaurant", "diner", "cafe"]), re: /\b(?:traditional|classic|historic|local|trattoria|osteria|bistro|brasserie|izakaya|taverna|bouillon|diner|institution|soba|udon)\b/i },
  seafood: { types: new Set(["seafood_restaurant", "sushi_restaurant", "restaurant", "market"]), re: /\b(?:seafood|oyster|fish|sushi|sashimi|ceviche|mariscos|crab|lobster|harbor)\b/i },
  "plant-based": { types: new Set(["vegetarian_restaurant", "vegan_restaurant", "restaurant", "farmers_market"]), re: /\b(?:vegetarian|vegan|plant[- ]based|organic|shojin|ayurved|farm[- ]to[- ]table)\b/i },
  "fine-dining": { types: new Set(["fine_dining_restaurant", "restaurant", "sushi_restaurant", "vineyard"]), re: /\b(?:michelin|metarank|50\s+best|oad|tasting\s+menu|fine\s+dining|gastronom|sommelier|chef|omakase)\b/i },
  "wine-bars": { types: new Set(["vineyard", "wine_bar", "bar"]), re: /\b(?:wine|vineyard|winery|cellar|enoteca|bar\s+à\s+vin|natural\s+wine|champagne|bodega)\b/i },
  "beer-pubs": { types: new Set(["pub", "bar"]), re: /\b(?:brewery|taproom|craft\s+beer|biergarten|beer\s+hall|pub|alehouse|tavern|lambic|boteco)\b/i },
  cocktails: { types: new Set(["cocktail_bar", "bar", "live_music_venue"]), re: /\b(?:cocktail|speakeasy|listening\s+bar|jazz\s+bar|rooftop\s+bar|aperitivo|mezcal|whisky|50\s+best\s+bars|spirited)\b/i },
  "tea-houses": { types: new Set(["tea_house", "tea_store", "cafe", "garden"]), re: /\b(?:tea\s*house|teahouse|salon\s+de\s+th[eé]|matcha|chashitsu|oolong|cha\b|tea\s+room)\b/i },
};

const ART_SUBTYPES = {
  classical: /\b(?:classical|antiquit|archaeolog|greco|roman|egyptian|ancient|bronze\s+age|glyptothek)\b/i,
  renaissance: /\b(?:renaissance|uffizi|old\s+masters|pinacoteca|baroque|prado|louvre|rijksmuseum|15th|16th|17th)\b/i,
  impressionist: /\b(?:impressionis|orsay|orangerie|monet|van\s+gogh|c[eé]zanne|19th[- ]century|belle\s+[eé]poque|turner)\b/i,
  modern: /\b(?:modern|20th[- ]century|bauhaus|cubis|surrealis|abstract|picasso|matisse|moma|pompidou)\b/i,
  contemporary: /\b(?:contemporary|kunsthalle|biennale|tate\s+modern|palais\s+de\s+tokyo|new\s+museum|m\+|mori\s+art|fondazione)\b/i,
  sculpture: /\b(?:sculpture|statue|garden\s+of|rodin|noguchi|skulptur|open[- ]air\s+art|henry\s+moore)\b/i,
  installation: /\b(?:installation|immersive|light\s+art|teamlab|site[- ]specific|pavilion|turrell|kusama)\b/i,
  photography: /\b(?:photograph|photo|cinema|moving\s+image|film\s+museum|media\s+art|maison\s+europ[eé]enne)\b/i,
  "design-craft": /\b(?:design|decorative\s+arts|applied\s+arts|ceramic|porcelain|textile|fashion|architecture\s+&\s+design|v&a)\b/i,
  "folk-global": /\b(?:folk|ethnograph|indigenous|anthropolog|asian\s+art|african\s+art|pre[- ]columbian|islamic\s+art|craft)\b/i,
  "street-art": /\b(?:street\s+art|mural|graffiti|urban\s+art|art\s+district|warehouse)\b/i,
  "science-natural": /\b(?:natural\s+history|science|planetarium|observatory|paleontolog|botanical|maritime\s+museum|air\s+and\s+space)\b/i,
};

const ARCHITECTURE_SUBTYPES = {
  "ancient-monuments": /\b(?:ancient|roman|greek|pyramid|amphitheat|aqueduct|temple\s+of|acropolis|pantheon|forum)\b/i,
  "gothic-sacred": /\b(?:cathedral|basilica|abbey|gothic|mosque|madrasa|synagogue|temple|shrine|pagoda|cloister|duomo)\b/i,
  "old-towns": /\b(?:old\s+town|medina|historic\s+center|historic\s+quarter|cobblestone|arcade|canal|timber|vernacular|piazza|plaza)\b/i,
  "palaces-castles": /\b(?:palace|palazzo|castle|ch[aâ]teau|fortress|citadel|alc[aá]zar|schloss|royal)\b/i,
  "nouveau-deco": /\b(?:art\s+nouveau|jugendstil|modernisme|gaud[ií]|art\s+deco|secession|beaux[- ]arts|victorian|arcade)\b/i,
  modernist: /\b(?:modernist|bauhaus|mid[- ]century|le\s+corbusier|mies|frank\s+lloyd\s+wright|aalto|niemeyer|international\s+style)\b/i,
  brutalist: /\b(?:brutalist|concrete|barbican|industrial|power\s+station|bunker|adaptive\s+reuse)\b/i,
  "contemporary-icons": /\b(?:gehry|hadid|piano|foster|calatrava|herzog|kuma|sanaa|contemporary|skydeck|observation)\b/i,
  "bridges-engineering": /\b(?:bridge|viaduct|tower|station|terminal|canal|lock|lighthouse|observatory)\b/i,
};

const HISTORY_SUBTYPES = {
  "ancient-ruins": /\b(?:ancient|ruins|archaeolog|roman|greek|egyptian|maya|inca|khmer|bronze\s+age|temple)\b/i,
  medieval: /\b(?:medieval|middle\s+ages|castle|fortress|walled|rampart|gothic|abbey|citadel|old\s+town)\b/i,
  "royal-imperial": /\b(?:royal|imperial|palace|dynasty|crown|court|emperor|versailles|forbidden\s+city|residence)\b/i,
  "maritime-trade": /\b(?:maritime|harbor|harbour|port|ship|naval|dockyard|silk\s+road|caravanserai|lighthouse|explorer)\b/i,
  archaeology: /\b(?:archaeolog|excavation|petroglyph|rock\s+art|megalith|stone\s+circle|tomb|necropolis|catacomb)\b/i,
  "literary-intellectual": /\b(?:library|university|writer|poet|philosoph|printing|manuscript|house\s+museum|nobel|scientific)\b/i,
  "industrial-rail": /\b(?:railway|train|locomotive|industrial|mine|mill|shipyard|canal|tramway|heritage\s+line)\b/i,
  "modern-history": /\b(?:20th[- ]century|memorial|civil\s+rights|resistance|cold\s+war|independence|peace\s+museum|modern\s+history)\b/i,
  "living-traditions": /\b(?:guild|craft|market|pilgrimage|festival|workshop|heritage|quarter|neighborhood)\b/i,
};

const MUSIC_SUBTYPES = {
  "classical-opera": { types: new Set(["concert_hall", "philharmonic_hall", "opera_house"]), re: /\b(?:symphon|philharmon|orchestra|chamber\s+music|konzerthaus|musikverein|carnegie)\b/i },
  "opera-choral": { types: new Set(["opera_house", "church", "concert_hall"]), re: /\b(?:opera|op[eé]ra|staatsoper|la\s+scala|choral|choir|organ|recital)\b/i },
  "jazz-blues": { types: new Set(["live_music_venue", "bar"]), re: /\b(?:jazz|blues|soul|bebop|blue\s+note|speakeasy|listening)\b/i },
  electronic: { types: new Set(["night_club", "live_music_venue"]), re: /\b(?:electronic|techno|house\s+music|club|dj|warehouse|sound\s+system)\b/i },
  "rock-indie": { types: new Set(["live_music_venue", "concert_hall"]), re: /\b(?:rock|indie|live\s+music|concert|club|ballroom|stage)\b/i },
  "folk-traditional": { types: new Set(["live_music_venue", "cultural_center", "bar"]), re: /\b(?:folk|traditional|fado|flamenco|tango|ceilidh|acoustic|session)\b/i },
  "global-roots": { types: new Set(["live_music_venue", "dance_hall", "cultural_center"]), re: /\b(?:latin|samba|bossa|salsa|afrobeat|reggae|cumbia|gnawa|world\s+music)\b/i },
  "intimate-venues": { types: new Set(["live_music_venue", "bar", "tea_house"]), re: /\b(?:intimate|cellar|listening\s+bar|salon|small\s+club|cabaret|acoustic)\b/i },
  "outdoor-festivals": { types: new Set(["amphitheatre", "park", "plaza", "stadium"]), re: /\b(?:amphitheat|open[- ]air|bandstand|pavilion|festival|arena)\b/i },
};

const SPORT_SUBTYPES = {
  hiking: { types: new Set(["hiking_area", "mountain_peak", "national_park", "nature_preserve"]), re: /\b(?:hike|hiking|trail|trek|ridge|pass|gorge|walk|footpath)\b/i },
  golf: { types: new Set(["golf_course", "indoor_golf_course"]), re: /\b(?:golf|links|18[- ]hole|fairway|country\s+club)\b/i },
  ski: { types: new Set(["ski_resort", "mountain_peak"]), re: /\b(?:ski|alpine|gondola|glacier|snow|piste|backcountry)\b/i },
  surf: { types: new Set(["beach"]), re: /\b(?:surf|swell|reef|break|point|wave|windsurf|kitesurf)\b/i },
  diving: { types: new Set(["beach", "island", "marina", "aquarium", "nature_preserve"]), re: /\b(?:dive|diving|scuba|snorkel|coral|reef|cenote|atoll|marine)\b/i },
  cycling: { types: new Set(["cycling_park", "bicycle_store", "bike_sharing_station", "park"]), re: /\b(?:cycling|velodrome|bike|greenway|cycleway|col\b)\b/i },
  kayak: { types: new Set(["marina", "river", "lake", "island", "beach"]), re: /\b(?:kayak|canoe|paddle|rafting|lagoon|fjord|bay|river|lake)\b/i },
  sailing: { types: new Set(["marina", "ferry_terminal", "island", "beach"]), re: /\b(?:sail|sailing|yacht|regatta|harbor|harbour|marina)\b/i },
  running: { types: new Set(["park", "city_park", "hiking_area", "stadium"]), re: /\b(?:marathon|running|track|promenade|riverfront|trail|park)\b/i },
  climbing: { types: new Set(["mountain_peak", "adventure_sports_center", "hiking_area", "national_park"]), re: /\b(?:climb|climbing|boulder|crag|cliff|mountaineer|via\s+ferrata)\b/i },
  skate: { types: new Set(["skateboard_park", "adventure_sports_center"]), re: /\b(?:skate|skatepark|bowl|action\s+sport)\b/i },
  spectator: { types: new Set(["stadium", "arena", "race_course", "tennis_court"]), re: /\b(?:stadium|arena|grand\s+prix|circuit|racecourse|velodrome|ballpark|football|tennis|cricket)\b/i },
};

const WELLNESS_SUBTYPES = {
  "onsen-springs": { types: new Set(["public_bath", "spa"]), re: /\b(?:onsen|hot\s+spring|thermal|geothermal|rotenburo|thermae)\b/i },
  "hammam-baths": { types: new Set(["public_bath", "spa"]), re: /\b(?:hammam|bathhouse|sent[oō]|baths|roman\s+bath|turkish\s+bath|banya|kurhaus)\b/i },
  "sauna-plunge": { types: new Set(["public_bath", "spa", "swimming_pool"]), re: /\b(?:sauna|steam|plunge|lido|fjord\s+bath|nordic)\b/i },
  spas: { types: new Set(["spa", "resort_hotel"]), re: /\b(?:spa|massage|thalasso|ayurved|wellness|sanctuary)\b/i },
  "quiet-gardens": { types: new Set(["botanical_garden", "garden", "tea_house", "buddhist_temple", "shinto_shrine"]), re: /\b(?:zen|moss\s+garden|tea\s+garden|cloister|courtyard|contemplat|botanic)\b/i },
  retreats: { types: new Set(["spa", "buddhist_temple", "nature_preserve", "garden"]), re: /\b(?:meditation|yoga|retreat|monastery|ashram|mindful)\b/i },
};

// ── 1. Inherent Worth (1–100) ──

export function rankPlaceWorth(p = {}) {
  const name = String(p.name || "");
  const type = String(p.type || "");
  const accolades = Array.isArray(p.accolades) ? p.accolades : [];
  const accText = accolades.map((a) => `${a.label || ""} ${a.rank || ""}`).join(" ");
  const text = `${name} ${p.kind || ""} ${p.subkind || ""} ${p.badge || ""} ${accText} ${p.summary || ""} ${p.wikivoyage?.summary || ""} ${p.atlasObscura?.subtitle || ""}`;
  const badges = [];

  // Pillar 1: Global & Cultural Stature (0–36)
  let stature = 0;
  const auth = Number(p.authorityScore ?? 0);
  if (p.badge) badges.push(p.badge);
  else if (accolades[0]?.label) badges.push(accolades[0].label);

  if (Number.isFinite(p.metaRank) && p.metaRank > 0) {
    stature += p.metaRank <= 25 ? 28 : p.metaRank <= 100 ? 25 : p.metaRank <= 250 ? 22 : 19;
  } else if (auth >= 92) {
    stature += 26;
  } else if (auth >= 84) {
    stature += 22;
  } else if (auth >= 76) {
    stature += 18;
  } else if (accolades.length > 0) {
    stature += 14;
  }

  const fame = Number(p.fame ?? p.note?.fame ?? 0);
  if (fame > 0) stature += Math.min(22, fame * 4.4);
  else if (p.wikipedia) stature += 11;
  else if (Number.isFinite(p.openRank) && p.openRank < 12) {
    stature += Math.max(0, Math.round(13 - p.openRank * 1.1));
  }
  if (p.wikidata) stature += 4;
  if (HERITAGE_ANCHOR_RE.test(text)) {
    stature += 10;
    badges.push("Landmark");
  }
  if (p.wikivoyage) {
    stature += 14;
    badges.push("Traveler Pick");
  }
  if (Number(p.eventCount) > 0 || (Array.isArray(p.eventIds) && p.eventIds.length > 0)) {
    stature += 7;
    badges.push("2027 Venue");
  }
  if (p.atlasObscura && !p.atlasObscura.nearbyPin) {
    stature += 7;
    badges.push("Atlas Obscura");
  } else if (p.nearbyAtlas || p.atlasObscura?.nearbyPin) {
    stature += 2;
  }
  stature = Math.min(36, stature);

  // Pillar 2: Real-World Reputation & Multi-Source Attestation (0–24)
  let reputation = 0;
  const rating = Number(p.rating ?? p.google?.rating);
  const ratingCount = Number(p.userRatingCount ?? p.google?.userRatingCount ?? 0);
  if (Number.isFinite(rating) && rating > 0) {
    const m = 40;
    const prior = 4.1;
    const n = Math.max(1, ratingCount || 15);
    const bayesian = (n / (n + m)) * rating + (m / (n + m)) * prior;
    const starScore = clamp(0, 16, (bayesian - 3.3) * 10.5);
    const volumeScore = ratingCount > 0 ? clamp(0, 8, Math.log10(ratingCount + 1) * 2.1) : 2;
    reputation = Math.min(24, starScore + volumeScore);
  } else {
    const sources =
      (p.source ? 1 : 0) +
      (p.osm ? 1 : 0) +
      (p.wikipedia || p.wikidata ? 1 : 0) +
      (p.wikivoyage ? 1 : 0) +
      (p.atlasObscura ? 1 : 0) +
      Math.min(2, accolades.length);
    reputation = Math.min(18, 8 + sources * 3 + (Number(p.quality) >= 3 ? 2 : 0));
  }
  if (auth >= 92 || accolades.length >= 3) reputation = Math.max(reputation, 23);
  else if (auth >= 83 || accolades.length >= 2) reputation = Math.max(reputation, 20);
  else if (auth >= 72 || accolades.length >= 1) reputation = Math.max(reputation, 17);

  // Pillar 3: Category-Specific Character & Distinctiveness (0–26)
  let character = 10;
  if (type === "golf_course" || type === "indoor_golf_course" || type === "miniature_golf_course") {
    if (GOLF_CHAMPIONSHIP_RE.test(text)) character += 14;
    if (GOLF_MINOR_RE.test(text) || type !== "golf_course") character -= 8;
  } else if (type === "beach") {
    if (BEACH_EXCELLENCE_RE.test(text)) character += 13;
    if (BEACH_MINOR_RE.test(text)) character -= 7;
  } else if (INTEREST_TO_TYPES.spiritual.has(type)) {
    if (SACRED_STATURE_RE.test(text)) character += 13;
  } else if (BATH_WELLNESS_RE.test(text) || type === "public_bath" || type === "spa") {
    if (BATH_WELLNESS_RE.test(text)) character += 13;
  } else if (NATURE_STATURE_RE.test(text) || INTEREST_TO_TYPES.nature.has(type)) {
    if (NATURE_STATURE_RE.test(text)) character += 12;
  } else if (MARKET_FOOD_CRAFT_RE.test(text) || INTEREST_TO_TYPES.food.has(type)) {
    if (MARKET_FOOD_CRAFT_RE.test(text) || type === "fine_dining_restaurant" || auth >= 80) character += 11;
  } else if (INTEREST_TO_TYPES.art.has(type) || INTEREST_TO_TYPES.music.has(type) || INTEREST_TO_TYPES.history.has(type)) {
    character += 8;
  }
  if (p.subkind || auth >= 85) character += 5;
  if (GENERIC_CHAIN_RE.test(name)) character -= 14;
  character = clamp(0, 26, character);

  // Pillar 4: Practical Completeness (0–14)
  let completeness = 0;
  if (p.address) completeness += 3;
  if (p.website || p.wikivoyage?.url) completeness += 3;
  if (p.hours || p.wikivoyage?.hours) completeness += 4;
  if ((Array.isArray(p.photos) && p.photos.length > 0) || p.photoUrl || p.summary || p.wikivoyage?.summary) completeness += 4;
  completeness = Math.min(14, completeness);

  const raw = Math.round(stature + reputation + character + completeness);
  const score = clamp(12, 99, raw);
  const tier = score >= 82 ? "iconic" : score >= 66 ? "standout" : score >= 48 ? "solid" : "local";

  return {
    score,
    tier,
    badges: [...new Set(badges)].slice(0, 3),
    pillars: {
      stature: Math.round(stature),
      reputation: Math.round(reputation),
      character: Math.round(character),
      completeness: Math.round(completeness),
    },
  };
}

// ── 2. Personal `Me` Fit Multiplier (0.84–1.32, strictly 1.0 when unanswered) ──

const SUBTYPE_KEYS = ["nature", "beach", "food", "art", "architecture", "history", "music", "sport", "wellness"];

export function hasPersonalPlacesPrefs(me) {
  if (!me || typeof me !== "object") return false;
  return Boolean(
    me.interests?.length ||
      SUBTYPE_KEYS.some((k) => me[k]?.length) ||
      me.vibe?.length ||
      me.getAround?.length ||
      (Number.isFinite(me.dailyBudget) && me.dailyBudget < NO_CEILING_USD) ||
      me.energy != null
  );
}

function matchTypedMap(list, map, type, text) {
  return firstMatchWeight(list, (id) => {
    const spec = map[id];
    if (!spec) return false;
    if (spec instanceof RegExp) return spec.test(text);
    return (spec.types && spec.types.has(type)) || (spec.re && spec.re.test(text));
  });
}

export function personalPlaceMultiplier(p = {}, me = null, { cityMidUsd = null } = {}) {
  if (!hasPersonalPlacesPrefs(me)) return 1;
  const type = String(p.type || "");
  const subkind = String(p.subkind || "").replace(/_/g, " ");
  const text = `${p.name || ""} ${p.kind || ""} ${subkind} ${p.badge || ""} ${p.summary || ""} ${p.wikivoyage?.summary || ""}`;
  let mult = 1;

  // Top-level interests (tap order weighted)
  if (me.interests?.length) {
    const w = firstMatchWeight(me.interests, (interest) => INTEREST_TO_TYPES[interest]?.has(type));
    if (w > 0) mult *= 1 + 0.16 * w;
  }

  // Deep follow-up sub-tastes
  if (me.nature?.length) {
    const w = matchTypedMap(me.nature, NATURE_SUBTYPES, type, text);
    if (w > 0) mult *= 1 + 0.17 * w;
  }
  if (me.beach?.length) {
    const w = matchTypedMap(me.beach, BEACH_SUBTYPES, type, text);
    if (w > 0) mult *= 1 + 0.16 * w;
  }
  if (me.food?.length) {
    const w = matchTypedMap(me.food, FOOD_SUBTYPES, type, text);
    if (w > 0) mult *= 1 + 0.16 * w;
  }
  if (me.art?.length && (INTEREST_TO_TYPES.art.has(type) || type === "cultural_landmark" || type === "planetarium")) {
    const w = matchTypedMap(me.art, ART_SUBTYPES, type, text);
    if (w > 0) mult *= 1 + 0.15 * w;
  }
  if (me.architecture?.length && (INTEREST_TO_TYPES.architecture.has(type) || INTEREST_TO_TYPES.history.has(type))) {
    const w = matchTypedMap(me.architecture, ARCHITECTURE_SUBTYPES, type, text);
    if (w > 0) mult *= 1 + 0.15 * w;
  }
  if (me.history?.length && (INTEREST_TO_TYPES.history.has(type) || INTEREST_TO_TYPES.architecture.has(type))) {
    const w = matchTypedMap(me.history, HISTORY_SUBTYPES, type, text);
    if (w > 0) mult *= 1 + 0.15 * w;
  }
  if (me.music?.length) {
    const w = matchTypedMap(me.music, MUSIC_SUBTYPES, type, text);
    if (w > 0) mult *= 1 + 0.16 * w;
  }
  if (me.sport?.length) {
    const w = matchTypedMap(me.sport, SPORT_SUBTYPES, type, text);
    if (w > 0) mult *= 1 + 0.18 * w;
  }
  if (me.wellness?.length) {
    const w = matchTypedMap(me.wellness, WELLNESS_SUBTYPES, type, text);
    if (w > 0) mult *= 1 + 0.17 * w;
  }

  // Setting / Vibe
  if (me.vibe?.length) {
    const w = firstMatchWeight(me.vibe, (v) => {
      if (v === "seaside") return INTEREST_TO_TYPES.beach.has(type) || /\b(?:beach|coast|harbor|harbour|sea|ocean|bay|cove|island|pier)\b/i.test(text);
      if (v === "alpine") return ["mountain_peak", "ski_resort", "hiking_area", "lake"].includes(type) || /\b(?:alpine|mountain|peak|glacier|gorge|chalet|pass)\b/i.test(text);
      if (v === "old-world") return INTEREST_TO_TYPES.history.has(type) || INTEREST_TO_TYPES.spiritual.has(type) || /\b(?:historic|ancient|old\s+town|cathedral|palace|castle|classic)\b/i.test(text);
      if (v === "small-towns") return ["market", "farmers_market", "church", "bakery", "plaza", "garden"].includes(type) || /\b(?:village|town\s+square|parish|harbor|cottage|local)\b/i.test(text);
      if (v === "modern") return ["observation_deck", "art_gallery"].includes(type) || /\b(?:modern|contemporary|skydeck|tower|design)\b/i.test(text);
      if (v === "countryside") return INTEREST_TO_TYPES.nature.has(type) || type === "vineyard" || /\b(?:valley|village|countryside|trail|woods|farm|meadow)\b/i.test(text);
      if (v === "local-offbeat") return Boolean(p.atlasObscura || p.wikivoyage || ["flea_market", "farmers_market", "public_bath", "book_store", "tea_house"].includes(type));
      if (v === "luxury") return ["opera_house", "golf_course", "spa", "botanical_garden", "vineyard", "resort_hotel"].includes(type) || /\b(?:michelin|royal|grand|luxury|resort|palace)\b/i.test(text);
      if (v === "metropolis") return ["art_museum", "opera_house", "concert_hall", "observation_deck", "night_club", "subway_station"].includes(type);
      return false;
    });
    if (w > 0) mult *= 1 + 0.12 * w;
  }

  // Get Around (walking, ferry, bicycle vs car reachability when distance `km` is known)
  if (me.getAround?.length) {
    if (me.getAround.includes("ferry-boat") && (type === "ferry_terminal" || type === "island" || type === "marina")) {
      mult *= 1.08;
    }
    if (Number.isFinite(Number(p.km))) {
      const km = Number(p.km);
      const drives = me.getAround.includes("rental-car") || me.getAround.includes("own-car");
      const walksFirst = me.getAround[0] === "walking" && !drives;
      if (walksFirst) {
        if (km <= 2.5) mult *= 1.06;
        else if (km > 12) mult *= 0.92;
      } else if (drives && km >= 5 && km <= 40) {
        mult *= 1.05;
      }
    }
  }

  // Daily Budget vs Place Price Tier (Free public icons never penalized; street food vs fine dining balanced)
  if (Number.isFinite(me.dailyBudget) && me.dailyBudget > 0 && me.dailyBudget < NO_CEILING_USD) {
    const pt = p.priceTier ?? estimatePlacePriceTier(p);
    const wantsSplurge = Boolean(me.food?.includes("fine-dining") || me.vibe?.includes("luxury"));
    const tightCity = Number.isFinite(cityMidUsd) && me.dailyBudget < cityMidUsd * 0.72;
    if (me.dailyBudget <= 115 || tightCity) {
      if (pt.tier === 0) mult *= 1.05; // free parks, beaches, shrines, cathedrals, viewpoints
      else if (pt.tier === 1) mult *= 1.07; // street food, markets, bakeries, cafés
      else if (pt.tier === 4 && !wantsSplurge) mult *= 0.88;
      else if (pt.tier === 3 && !wantsSplurge && me.dailyBudget <= 95) mult *= 0.94;
    } else if (me.dailyBudget >= 280) {
      if (pt.tier >= 3) mult *= 1.05;
    }
  }

  // Energy (0 Sleepy .. 100 Bustling)
  if (Number.isFinite(me.energy)) {
    const tilt = (me.energy - 50) / 50; // -1 .. +1
    if (OUTDOOR_QUIET_TYPES.has(type)) mult *= 1 - 0.08 * tilt;
    else if (LIVELY_TYPES.has(type)) mult *= 1 + 0.09 * tilt;
  }

  return Number(clamp(0.84, 1.32, mult).toFixed(4));
}

// ── 3. Reorder Front-Page Categories & Promote `Me`-Matched Kinds ──

const GROUP_AFFINITY = {
  Culture: ["art", "history", "architecture", "theater", "music", "film-books", "festivals"],
  "Natural Features": ["nature", "beach"],
  "Places of Worship": ["spiritual", "history", "architecture"],
  Sports: ["sport"],
  Shopping: ["shopping", "food", "film-books"],
  "Entertainment and Recreation": ["music", "theater", "party", "nature", "beach", "wellness", "festivals"],
  "Food and Drink": ["food"],
  "Health and Wellness": ["wellness", "spiritual", "beach"],
};

const PROMOTABLE_BY_PREF = [
  { check: (me) => me.interests?.includes("food") || me.food?.length, types: ["coffee_shop", "bakery", "tea_house", "restaurant", "ramen_restaurant", "vineyard", "bar"] },
  { check: (me) => me.interests?.includes("wellness") || me.wellness?.length || me.nature?.includes("volcanoes-springs") || me.vibe?.includes("luxury"), types: ["public_bath", "spa"] },
  { check: (me) => me.interests?.includes("film-books"), types: ["book_store", "movie_theater"] },
  { check: (me) => me.interests?.includes("music") || me.music?.length, types: ["concert_hall", "live_music_venue"] },
  { check: (me) => me.nature?.includes("night-sky") || me.art?.includes("science-natural"), types: ["planetarium"] },
];

export function orderGroupsForMe(frontGroups, restGroups, me = null) {
  if (!hasPersonalPlacesPrefs(me)) {
    return { front: frontGroups, rest: restGroups };
  }

  const allRestTypes = new Map();
  for (const g of restGroups) {
    for (const t of g.types) allRestTypes.set(t.type, { ...t, group: g.group });
  }

  const promotedIds = new Set();
  for (const rule of PROMOTABLE_BY_PREF) {
    if (rule.check(me)) {
      for (const typeId of rule.types) {
        if (allRestTypes.has(typeId)) promotedIds.add(typeId);
      }
    }
  }

  const clonedFront = frontGroups.map((g) => ({
    group: g.group,
    types: [...g.types].sort((a, b) => {
      const ma = personalPlaceMultiplier({ type: a.type, name: a.kind }, me);
      const mb = personalPlaceMultiplier({ type: b.type, name: b.kind }, me);
      return mb - ma;
    }),
  }));

  if (promotedIds.size) {
    const byGroup = new Map();
    for (const id of promotedIds) {
      const item = allRestTypes.get(id);
      if (!byGroup.has(item.group)) byGroup.set(item.group, []);
      byGroup.get(item.group).push({ type: item.type, kind: item.kind });
    }
    for (const [group, types] of byGroup) {
      const existing = clonedFront.find((g) => g.group === group);
      if (existing) existing.types.push(...types);
      else clonedFront.push({ group, types });
    }
  }

  const groupScore = (g) => {
    const tags = GROUP_AFFINITY[g.group] || [];
    let s = 0;
    for (const tag of tags) {
      const idx = me.interests?.indexOf(tag) ?? -1;
      if (idx >= 0) s += 3 * tapWeight(idx);
    }
    if (g.group === "Sports" && me.sport?.length) s += 3.5;
    if (g.group === "Natural Features" && (me.nature?.length || me.beach?.length || me.vibe?.includes("seaside") || me.vibe?.includes("alpine") || me.vibe?.includes("countryside"))) s += 3.4;
    if (g.group === "Food and Drink" && me.food?.length) s += 3.5;
    if (g.group === "Health and Wellness" && me.wellness?.length) s += 3.5;
    if (g.group === "Facilities" || g.group === "Government" || g.group === "Services") s -= 1;
    return s;
  };

  clonedFront.sort((a, b) => groupScore(b) - groupScore(a));

  const newRest = restGroups.map((g) => ({
    group: g.group,
    types: g.types.filter((t) => !promotedIds.has(t.type)),
  }));

  return { front: clonedFront, rest: newRest };
}

// ── 4. Complementary "While You're Here" Picker ──

function distKm(a, b) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

export function selectWhileYouAreHere(anchor, candidates = [], { me = null, limit = 5 } = {}) {
  if (!anchor || !Number.isFinite(anchor.lat) || !Number.isFinite(anchor.lng)) return [];
  const anchorNames = [anchor.name, anchor.local, ...(anchor.names || [])]
    .filter(Boolean)
    .map((s) => String(s).trim().toLowerCase());
  const anchorWords = new Set(
    String(anchor.name || "")
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 3 && !["museum", "park", "beach", "church", "temple", "theater", "theatre", "house", "center", "centre", "hall", "palace", "palais"].includes(w))
  );
  const anchorType = String(anchor.type || "");

  const scored = [];
  for (const c of candidates) {
    if (!c || !c.name || !Number.isFinite(c.lat) || !Number.isFinite(c.lng)) continue;
    if (c.id && anchor.id && c.id === anchor.id) continue;
    const km = distKm(anchor, c);
    const cName = String(c.name).trim().toLowerCase();
    if (km < 0.15 && anchorNames.includes(cName)) continue;
    if (km < 0.08 && anchorType && c.type === anchorType) continue;
    if (km < 0.09 && anchorWords.size) {
      const cWords = cName.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/);
      if (cWords.some((w) => anchorWords.has(w))) continue;
    }
    if (km > 6) continue;

    const worth = c.worth?.score ?? rankPlaceWorth(c).score;
    const fit = personalPlaceMultiplier({ ...c, km }, me);
    const sameTypePenalty = c.type && c.type === anchorType ? 14 : 0;
    const walkBonus = km <= 1.2 ? 8 : km <= 2.5 ? 3 : -km * 1.8;
    const total = worth * fit + walkBonus - sameTypePenalty;
    scored.push({ place: { ...c, km: Number(km.toFixed(2)) }, total, type: c.type || "other" });
  }

  scored.sort((a, b) => b.total - a.total);

  const picked = [];
  const typeCounts = new Map();
  for (const item of scored) {
    if (picked.length >= limit) break;
    const cnt = typeCounts.get(item.type) || 0;
    if (cnt >= 1 && scored.length > limit + 2) continue;
    typeCounts.set(item.type, cnt + 1);
    picked.push(item.place);
  }
  return picked;
}
