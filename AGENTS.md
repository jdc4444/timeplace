# Rules for anyone working on The World

These come from the owner. They hold for every agent, page, screen size and state. Read them before a change, and check a screenshot against them before publishing.

## Hard rule: no little fades behind bits of text

Never put a gradient, blur, tint, glow, halo, shadow or plate behind a credit, a label, a caption or any other small piece of text. It stands on the picture as it is: plain white on a dark one, plain black on a light one.

This does not change the design of the site. The globe softens into the page beside the list and under the search. That is how the site looks, and it stays. The large 3D map has clean edges and ends where the words begin.

`.github/pack-release.mjs` stops a release that puts a shadow on text, or a fade on anything but the globe (`.stage`).

## Also settled

- A 3D map marks only the one event or place its page is about. Its building gets an outline and keeps its own look; pointing at it or pressing it colors it. Without a known building shape it is one plain dot. A famous landmark in a detailed city needs no mark. Whole cities and lists have none. No pins, stems or names.
- No glow, outline or shadow on text. No cards behind it.
- No edge cuts through a line of words. Anything that scrolls words goes through `wholeLines` (`whole-lines.js`), at its top and its bottom.
- Raleway at 400 to 500. 600 only for small capitals.
- Nothing holds empty space while it loads.
- No notes about sources or checks on visitors' pages.
- A 3D city shows the real hour and weather there when the day is today.

## Which town a place is in

A place is labeled with its own town and country (`townOf` in `town.js`), or only the country when the town isn't known. Never label it with the city that happens to rank nearest: `cityFor` in `nicetime.js` always finds one, even in another country. `cityAround` says whether a place is really in a listed city, and `homeCity` gives the one to go by for weather, money and plugs.

## How a place is framed in 3D

1. The place is the subject: its most telling side faces the camera, in the middle of the picture, whole, with its top clear of the edge.
2. The eye stays low. Tall and iconic places stand against the sky or the horizon. Low buildings among others are seen from a little higher, so their roofs and courts read.
3. The subject takes about two fifths of the picture. The rest is what belongs to it: its river, square, park, hill or skyline. Nothing stands in front.
4. Water, parks, forecourts and long streets are the best foregrounds.
5. A narrow screen steps back until the whole width fits.

The 167 landmarks have a chosen view each in `landmark-camera.js`. Listed venues have a measured one in `data/place-views.json`. Everything else follows the general rules in `landmark-camera.js`.

## The ground in 3D

OpenCities lays one aerial photo over a whole city, so away from its middle a pixel is 3 to 6 meters wide. `ground.js` gives the land within 280 m of the place its own sharp photo: the country's open survey, or `data/ground/` for listed US places (USDA NAIP, public domain, 30 to 60 cm a pixel; the fourth channel says how much grows there, from infrared). Keep those files at full detail and compress them once, from the original. Grass gets a natural green and fine blades, paving keeps its own pattern, and tree shade printed on lawns is lifted. Elsewhere the smear is evened and gets a fine grain. The photo fades in after the city has opened and must never delay it. Each survey is named in the map's credit.

Everything the map names no surface for is drawn by `drawn-ground.js`, never left as one sand color or a smeared photo. `ground-painter.js` works out beside the page how built-up each spot is (buildings and streets): built-up land, squares and piers are paved, and open country is grass, or dry earth in the countries listed in `DRY`. Streets stay drawn even over a sharp photo, which only shows parked cars there. The foot of a wall and narrow courts are darker. Green that is largely built over is no lawn: some maps call a whole old town a park. Beaches must stay sand: many OpenCities maps leave them out, so they are looked up on the open map, and look at a coast (Rio, Tel Aviv, Bondi) after every change to the ground.

## Trees in 3D

OpenCities knows only the trees a city has listed, often a few street trees, so woods and parks lay flat in the aerial photo. `trees.js` stands the missing ones up, anywhere on Earth, from the open map of tree heights by Meta & WRI (CC BY 4.0, about 1.2 m a point; the copy at Source Cooperative, because browsers may read it). `tree-finder.js` does the work beside the page: each treetop in the heights becomes one tree of that height, never in water, on a street, a pitch or a roof, and never where a listed tree already stands. They use the city's own tree models, so sun, night, rain and shadows are the same. In towns made in the browser they replace the guessed trees. They grow in after the city has opened and must never delay it; if anything fails, the city stays as it was. Meta & WRI is named in the map's credit.

## What is kept, and where

Every source is asked as seldom as its data changes. Before adding a `fetch` to somewhere else, find its row here, or add one.

| What | Where it is kept | Renewed by |
| --- | --- | --- |
| Our own code and data | numbered files (`?v=`), one folder a release | each release |
| Forecast, usual traffic (`data/traffic-hours/`) | files on the site | `refresh-forecast.yml`, twice a day; traffic once a week |
| An hour's traffic, until it is an average | Actions cache, `traffic-*` | `keep-traffic.yml`, every hour |
| Tree heights, Wikipedia, Wikidata, counters, this moment's traffic | the visitor's browser, through `keep.js` | its `SHELVES`: how long each may be used |
| OpenCities' maps, aerial photos, map tiles | the visitor's browser by itself | the source's own rule |
| Nearest, Anywhere | the lookup server's memory, half an hour. Not on the visitor's device: the question can hold where they are | the server (`lookups/gate.mjs`) |
| Google's ratings and reviews | nowhere: its terms forbid it | asked each time, within the free limits |

Wikipedia and Wikidata answers show where someone has been: with "Remember recent places and searches" off they are not kept, and turning it off removes them.

## What is measured

`measure.js` counts what a visit did, each thing once: tabs, cities and events opened, whether a search found something, how long the first picture, a 3D city and the slowest press took, and what broke. `lookups.futuro.studio` keeps daily totals only. Read them with `node scripts/visits.mjs [days]`.

- To count something new, call `count(what, value)` or `took(what, ms)`, and add `what` to `KINDS` in the relay's `tally.mjs`.
- Never send typed words, coordinates, an address or anything that marks one person. A city counts only if it is in our own list. Browsers that ask not to be tracked, the owner's and automatic ones are not counted.
- No outside analytics, no cookies, no consent banner.

## Traffic in 3D

OpenCities moves 900 plain cars along the real streets. `traffic.js` takes those same 900 and brings them to the streets in view as what really drives there (`vehicles.js`: cars, taxis in the city's colors, buses, double-deckers, trucks, tuk-tuks, scooters, bicycles, cycle rickshaws), on the side people drive there. `data/traffic.json` holds the mix for 72 cities and every country; `basis` says whether it is a count, a survey or an estimate from national registrations, and estimates may be corrected at any time. How many are out follows the local hour and the day of the week, and the street length in view, so nothing stands bumper to bumper by accident. Small streets, which the provider leaves empty, come from its own map through `ground-painter.js`. Nothing on two or three wheels goes on a freeway.

Where a city counts its traffic in the open, and the map shows now, `live-traffic.js` sets each counted street to its real speed and fullness: Hong Kong and Madrid, without a key, credited on the map. Never draw such a reading for another moment: for any other hour the map uses that hour's average, which `scripts/keep-traffic.mjs` collects for working days and weekends. `counters.js` is the one place that reads the counters, for both. TomTom is not used: its terms (read 2 January 2027) keep the free plan to internal evaluation, forbid making something new from its data, and ask every visitor to accept a license. Add a city only if its terms allow that and browsers may read it directly.

Matte paint, no outlines, a flat shade underneath, lamps only as their own small color. It may never delay a city; if anything fails, the plain cars stay.

## Cities without a detailed model

`city-real.js` gives the regional map the city's own colors: roofs, streets and gardens from pictures taken from above, walls worked out from each building's height and kind, the real sun and shadow over it. If anything in it fails, the plain map stays. Its picture makers are named in the map's credit. In the enlarged map another city is never left standing while the next one loads.

## Towns made in the browser

Where OpenCities has no city, `live-city.js` makes one in its format from OpenFreeMap tiles and Terrain Tiles when the page opens, and `live-landmarks.js` shapes its churches, castles, mosques, temples and town halls. It is only used where the map has the town's houses (`housed`: 500 buildings close by, and houses along 88% of the streets). Everywhere else, and when anything in it fails, the regional map with the city's own colors stays.

The land heights come from a slow, far server, so the towns of the site's own places have theirs in `data/land/`. After new events or places are added, run `node scripts/build-land.mjs`, then `node scripts/build-land.mjs index`. A town without kept land still opens, only later.

Such a town is four kilometers across. `country-round.js` paints the land for twenty kilometers round it from the same map, in the town's colors, so there is no edge: small streets close by, main roads, water, woods and fields farther out. The picture's transparency says where lamps stand, and `lit` in `city-skin.js` makes them glow at night. It is painted beside the page after the town has opened; if it fails, that land stays plain.

## Photographs, dark mode and the fall to a city

- The opening (the script in `index.html`) is one sequence: the words go, the picture turns into its light and the next one opens out of it, the new words come. At the end the words go, the picture goes into its light and is gone, and then the app comes. Where there is no light for it, and with reduced motion, it is a plain fade. Words never stand on a picture that is changing, the app is never seen through a picture, and no change begins before the one before it has ended. The words stay in the center. Pictures don't slide.
- `pictures.js` and `pictures/` hold the owner's photographs and films. They stand in lists over a city's name and in a row on a city's page. They never stand on the globe or cover the 3D city. A city's films share one frame, and the end of one turns into the next through its light (`reel`, `light-reel.js`). Without that it is a straight cut, never a fade. `"film": "-s"` means the row uses a smaller copy of a heavy film.
- Between two pictures is their light: the first bends like a sheet of glass, its light gathers in folds, and the next opens out of it, either way. `fold-light.js` is the optics, `sheets.js` makes a new sheet for every turn, `light-room.js` is the full screen, `light-reel.js` a city's frame, `opening-light.js` the opening, beside the page. No film starts over by itself: when it runs out it turns into the next. Films run all through a turn and never stand still in it. They last about eight seconds where the footage allows, because a turn takes more than a second from both ends. The light keeps one speed, stays off the globe, the 3D city, the lists and everything behind words. Where a browser can't do it, the plain row, cut or fade stays.
- The site opens on them, each with words that say what it shows (`pairs` in `index.html`, chosen by hand for each look). The words must be a search that finds something, read straight on the picture at phone and desktop size, and change together with it. The last one lifts into the app once the app draws evenly (`flight.calm`). It never shrinks onto the globe.
- Light is the app's own look and the default, whatever the device uses; dark is a choice on the Me page. Dark is plain black (`look.js`, and `light-dark()` in the stylesheets). Give every new color both values.
- When a city opens in Places, the globe turns to it, falls, and the map comes up from high above (`sink` in `globe.js`, `fromAbove` in `local-city.js`). The map waits for the globe, at most about two seconds. A hand on the globe or the map ends it, and reduced motion skips it.
