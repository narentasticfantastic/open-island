# CG Verse (was Open Island): handoff (26 Dec 2026)

## Now (26 Dec 2026, read this first; older sections below describe how it was before)

- The game is called **CG Verse** and has one map, Raipur. `index.html` is the game, `raipur.html` only forwards to it. `island.html` and the island's `src/` files are kept but not built.
- Same link for laptop and phone; `src/device.js` decides (`PHONE`, `TOUCH`). Touch buttons `src/touch.js`, vibration `haptic()`, small phone files in `public/m/` made by `tools/phone-assets.mjs`, `phone-cars.mjs`, `phone-crowd.mjs` (run again after changing a source file).
- Driving: arcade steering `arc` in `src/car.js`; `tame()` there limits spin, lift and speed jumps so that cars are not thrown about.
- Talking: E or the Talk button. Lines in `src/lines.js`, logic in `src/talk.js`. Every line is a recording in `public/voice/`, made on the Mac with the free Kokoro voice model: after changing a line run `tools/voices.mjs`. No paid tools (user's rule). Sounds: `tools/sounds.py`, sources in CREDITS.md.
- Loading: the menu needs 12.6 MB on a phone and 14.3 MB on a laptop. Physics engine is a separate wasm file and unused tree pictures are removed (both in `vite.config.js`); other cars, crowd and voices arrive while the menu is open (`Fleet.need`, `Fleet.later`). `warm()` in `src/retry.js` starts big files early.
- People (26 Dec 2026, user: "school ke bachche aur log dikh nahi rahe"): they used to load only after all 17 cars, and one broken file left the city empty. Now `People.later()` starts with the menu, street and school side by side, then the cars, then `sharpen()`, each asked for again up to 8 times. Computers first show the light phone crowd (`public/m/crowd.bin`), `finer()` swaps in the full models after the cars. Do not fetch these files before the menu: on a slow line the game then does not start in time.
- About 4,150 people in the city (denser near the start and the school) and 274 in school uniform or staff, pairs of pupils also on the city footpaths (`street()` in `src/raipur/school-people.js`). Menu entry "Holy Cross School" (`Game.toSchool()`) puts the player on foot at the gate.
- Faster start (26 Dec 2026, user: "fast kholo"): computers also begin with the small ground, wall and player pictures; `sharpen()` in `src/retry.js` swaps in the full ones after the people. Before the menu a laptop now needs 14.3 MB instead of 23.3 (less on Vercel, which compresses code). Vercel was slow on the user's line (0.1 to 0.4 MB/s per file). For about a minute after publishing Vercel still hands out the old page, whose script is gone: the page then retries after 1.5, 6 and 24 seconds.
- Test: `node tools/phone.mjs script outdir url 844x390 4 3` (phone, 4 times slower processor, `NET=20` = 20 Mbit) and `node tools/shot.mjs script outdir url 1920x1080`.
- **Do not run many tests against the live link.** On 26 Dec 2026 Vercel answered this Mac with a "Security Checkpoint" (HTTP 403, `x-vercel-mitigated: challenge`) after a series of speed tests; downloads were slow before that (0.1 to 0.4 MB/s). Test the built `dist/` locally with `serve.mjs`.
- Never tested: a real phone, vibration on iPhone.

Realistic open-world driving game (three.js, WebGL2, Rapier physics). Play: double-click `Play.command` (serves `dist/` on port 4200 and opens Chrome).

## Change something
1. `npx vite --port 4210` for a live version, edit `src/`.
2. `npx vite build` to refresh `dist/`, which is what `Play.command` runs.
3. Test: `node tools/shot.mjs script.txt outdir [url] [WxH]` drives headless Chrome (lines: `name | js | wait ms`; `g`, `G`, `U`, `THREE` are global). Physics numbers: `node tools/physt.mjs`.

## Map of the code
gfx (render, light, moods), world/terrain/roads/city/veg/props (island), car + phys (120 Hz driving), fleet (car models, cockpit, mirrors), traffic, people, police (stars), missions (races, taxi, stunts, gems), player (input, on foot, 5 cameras), ui, audio, fx.

## Good to know
- All lit shaders end with a NaN/Inf clamp (`SAFE` in gfx.js). Without it MSAA edge samples turn the whole frame black through bloom.
- Colliders are streamed near moving cars; never add thousands of fixed colliders at once.
- Mirrors: `Game.mirror()` renders a small rear picture every 2nd frame; positions found in `Fleet.hero()`.
- Titan 4x4 has no cabin in its model, so it skips the cockpit camera.
- `raw/` holds the original downloads (about 640 MB), needed only to re-run tools/cars.mjs, bake and assets. `node_modules` is needed only for development.
- User's own songs go in `radio/`.
- `raipur-sample/` is the look test Raipur started from; the playable map is in `src/raipur/` (see "Raipur map").

## Ideas the user was told about (not started)
Indian setting (autos, cows, dhabas), AI characters that talk Hindi and remember, voice commands, automatic Instagram reels of races.


## Realistic graphics layer (added 25 Dec 2026, user's own list)

| Asked for | Where it lives |
|---|---|
| Procedural textures, normal map, roughness | `src/real.js` `SURF` (`gradN`, `cell2`, `brick`, `tarmac`), used by `src/roads.js` and `src/city.js` |
| Golden hour sun | `src/gfx.js` mood `sunset` (default mood; `az`/`el` set the sun, sky is rotated to match) |
| Soft shadows | `src/real.js` `sunShadow` + `oneSun`: one lookup per pixel, softer with distance from the caster |
| Ambient occlusion | N8AO pass, `UNDER` contact shadow under the 8 nearest cars, `cv` street-canyon shade |
| Subsurface scattering | `SSS.leaf` (veg.js), `SSS.skin` (people.js) |
| Reflections | `SSR` on wet roads (last frame), `PROBE` cube map on the driven car's paint and glass |
| Volumetric fog | `AirPass` in `src/real.js`: marches through the 3 shadow cascades, lamp glow at night |
| Bloom, ACES | post chain in `src/gfx.js` |
| Motion blur | per-pixel camera reprojection in `src/gfx.js`; amount set in `src/player.js` |

- Moods blend every key in `Mood`; a new mood key must be added to the lists in `Mood.set`, otherwise switching mood throws.
- Three's shader chunks are patched by matching code (`oneSun`, shadow hook). After updating three, check for "sun hook not found".
- Automatic quality (`loop()` in main.js) steps down below 48 fps and undoes the step if it did not gain 10 %. Tests set `g.noAdapt=1`.
- Trees beyond 40 m are drawn only where the camera looks (`veg.update(cam, view, all)`), all round in the cockpit because of the mirror.
- The first start after a change compiles shaders and can take 25-40 s; later starts 5-15 s.

## Online (25 Dec 2026)

- Code: https://github.com/narentasticfantastic/open-island (public). `raw/` (639 MB of original downloads), `raipur-sample/` and the user's MP3s are not in it.
- Live: https://open-island.vercel.app (Vercel project `open-island`, public). Publish with `tools/deploy.sh` after `npx vite build`. The upload limit is about 100 MB and the site is 99.2 MB with both maps.
- The live version has both maps, Open Island and Raipur.


## Raipur map (added 25 Dec 2026, user said "Haan, daal do")

- A second map, chosen in the menu row "Map". `raipur.html` loads `src/main.js?raipur`; the island page and its code are unchanged except the Map row and minimap retry in `src/ui.js`, the `retry.js` import and start error text in `src/main.js`, and `vite.config.js`.
- `src/raipur/plugin.js` makes the Raipur copy of the game: a file `src/raipur/<name>.js` replaces `src/<name>.js`, and `PATCH` edits small strings in shared files. If you change a patched line in `src/`, the dev server/build prints "Raipur: could not find ..."; fix the string in `PATCH`.
- Map data from OpenStreetMap (ODbL).
- Works: left-hand traffic with signals, autos (drivable, fares with J), police, 4 races, 5 speed cameras, minimap and big map, parked bikes that fall over, crowd, lake (car or player is put back on shore), barricades at the map edge. Stars, races and best times are saved apart from the island's.
- Tested 25 Dec 2026 in headless Chrome at 1080p: speed about the same as the island (both 22-24 fps when the Mac was busy, 56 when free, automatic quality off/on). First start can take 15-45 s.
- Data is packed: sources in `src/raipur/data/`, `node src/raipur/bake-nav.mjs` then `node src/raipur/pack.mjs` write `public/raipur/` (`data.pack` is 1.9 MB instead of 13 MB, checked identical).
- Live with Raipur since 25 Dec 2026 (https://open-island.vercel.app, menu row Map). The upload is 96.6 MB (26 Dec 2026, after packing the island's height and mask files with gzip), close to the limit of about 100 MB: any new map or car needs something else made smaller first.
- `src/retry.js` (first import in main.js, both maps): files are fetched 14 at a time, and a file that breaks, stalls for 10 s or returns 429/5xx is asked for again up to 5 times. Before it, about 1 in 4 first visits to the live site stopped at "Could not start". Tested with 20 broken files on purpose, and 6 of 6 fresh visits to the live site after publishing.
- Small script in the `<head>` of both pages: if the first script or stylesheet fails (or the game has not started after 45 s) the page loads itself again, at most 4 times.

## Holy Cross School, Byron Bazar (added 26 Dec 2026, on the Raipur map)

- User's wish: the real school, walk in, enter one classroom, with principal, teachers, big and small children as NPCs. Place name in the game: "Holy Cross School".
- `src/raipur/school.js`: the whole building in code, in local metres (s along the road, t into the grounds; `at(s,t)` gives map x,z). One shader draws all surfaces, the number in `M` picks the pattern. Colliders are made next to the shapes with `C(...)`. Two yellow posts in the gate keep cars out.
- `src/raipur/school-people.js`: 87 people, moved on the graphics card from baked bone matrices; places and walking rounds are at the "who is where" part; the principal and teachers say a line when the player comes close.
- Rebuild the people: `node tools/school-people.mjs [kind]`, then `python3 tools/school-paint.py [kind]` (needs the Rocketbox originals in `raw/people/`, not in git). The dev server must be restarted when a new file appears in `public/`.
- From photos: street front, gate, courtyard, stage, classroom look. Guessed: exact sizes, inner layout, far end of the old wing, which room the classroom is. Upper floors are not enterable. All characters are invented; no photo is part of the game.
- The map now reaches z = 1330 in the south. Extra OpenStreetMap data is `raipur-sample/data/raipur_south.json` (not in git); `raipur-sample/tools/bake.mjs`, then `bake-nav.mjs` and `pack.mjs`.
- Tested 26 Dec 2026 in headless Chrome: on foot from the street through gate, court, verandah, into the classroom and out, up on the stage; a car at full throttle stops at the posts; day, golden hour, night; 60-80 fps at 1080p on the M4.
- Photo mode (P) now also updates people while the camera flies.
