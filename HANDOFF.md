# CG Verse (was Open Island): handoff (26 Dec 2026)

## Second bug round (2 Jan 2027, committed, not live)
- **Quality** (main.js): on computers only the picture scale changes, one step down after slow windows, up only in pause. Effects never switch during play. FXAA always on.
- **Shadows** (real.js): 8 looks for the blocker, the first at the very point (thin bodies had dots of light in their shadow).
- **Church + shops opposite the school** (church.js, schoolfront.js): `S.box` with yaw `TH` takes the **t half first**. It was the other way round, so every invisible wall was turned by 90 degrees. `floor()` in both files lays walkable ground where the plot is drawn higher than the street, with low slopes at the open edges.
- **Parked cars** (traffic.js `settle`): near the player they are set on the real ground under them. `W.lift(x, z)` gives the first height.
- **Bonnet camera** (player.js `HOOD`): one spot per vehicle that is not a car. Keep the line `export const EYE = {};` as it is, plugin.js looks for it.
- **Plane** (plane.js `steps`): the stairs drive away with their own solid when you board.
- **Hair** (hair.js): one pattern over hair strips and painted scalp, for 5 characters.
- People stop at the kerb; cars give way at junctions; trees change near/far in a narrower band.
- **Third round, same day**: `edgewall.js` draws a compound wall where the map stops (before, an unseen solid). A walker goes round parked bikes, bins and poles (`round` in player.js). A small junction without signals is entered only when it is free (`busy` in traffic.js); cars inside each other at Gudhiyari: 26 s -> 1 s in 2 minutes.
- Way to find such faults: compare what is drawn at 1 m height with the physics rays from many spots, and take a picture of each difference.
- Not tested: real phone, real gamepad, two real players.

## NIT Raipur and GE Road west (2 Jan 2027, committed, not live)
User: the whole campus with the roads round it, every building open to walk in. New land: GE Road from Jaistambh to Amanaka, the campus, Nalanda Parisar, the auditorium, houses round them.
- `src/raipur/nit-plan.js`: where everything stands (plain numbers, also read by the bake). `nit-kit.js`: builder for a wing (`wing`: corridor, rooms, stairs), a hall (`hall`), furniture, lazy building. `nit.js`: the campus. 133 pieces; a shell is built within 900 m, its rooms within 80 m (phone less), and thrown away when far.
- Rooms: `[from, to, kind, 'Name|Department', open]`; kinds are the keys of `FURN` plus stair, pass, wc. About a third of the hostel rooms are open, girls' hostel rooms are locked.
- From OpenStreetMap: streets, campus outline, hostels' outlines, names of places. Looked at on photos: gate, front wing, tower, drum, class rooms, library, canteen, Nalanda from outside. **Made up**: which room is where, lecture hall numbers, hostel rooms, mess, guest house, dispensary, bank, sports hall, workshops, inside of Nalanda and of the computer centre. The auditorium and the colleges next door are outside only.
- Map data: `cd raipur-sample; node tools/bake.mjs; cd ..; node src/raipur/bake-nav.mjs; node src/raipur/clean-marks.mjs; node raipur-sample/tools/keep-signals.mjs; node src/raipur/pack.mjs` (about 2.5 minutes). Old data is in `raipur-sample/data/keep`. `CITY.x0` in shared/layout.js is the west edge.
- Map picture: `ONLY=map-west node tools/satellite.mjs`, then `ONLY=map-wide` (never both at once).
- Checks: `g.W.nit.ways` (452 doors, corridors) and `g.W.nit.climbs` (34 stairs) list every way for a test; all doors were free, 17 stairs were climbed with real keys. 60 pictures a second on the Mac and in the phone size. Random buttons: no error.
- **dist is now 99.8 MB, the limit is 100**: the next new thing needs room first (for example the big map pictures or unused models).
- Not tested: a real phone. Phone memory grew (ground texture 3545 x 2360).

## Now (28 Dec 2026, read this first; older sections below describe how it was before)

- The game is called **36GARH Metaverse** in the uncommitted work (live it is still CG Verse) and has one map, Raipur. `index.html` is the game, `raipur.html` only forwards to it. `island.html` and the island's `src/` files are kept but not built.
- **Graphics sample at Jaistambh Chowk** (28 Dec 2026, NOT released, not committed, waits for the user's yes; user asked for beveled edges, PBR, global illumination, surface imperfection, volumetric light, depth of field). All in `src/raipur/hd.js`, laptop only (`HD`): `Bounce` (light bounced from streets and walls, a 3D box round the player), `AGE` (flaked paint, cracks, mud), `DUSTY` (cars), `softBox`/`strips` (rounded edges; house slabs only inside `FINE`, the rest everywhere), `Lens` (depth of field, setting on/off). Beams and night air: the `HD` line under the moods in `src/gfx.js`. `?plain` in the address shows the old look for comparing. Speed on this Mac, old to new: chowk 42 to 38 fps, driving 37 to 32. Phone unchanged (60). Before release: look at the other places, compare the first load time, test the built game. Pictures: `shots/graphics-sample/`.
- Same link for laptop and phone; `src/device.js` decides (`PHONE`, `TOUCH`). Touch buttons `src/touch.js`, vibration `haptic()`, small phone files in `public/m/` made by `tools/phone-assets.mjs`, `phone-cars.mjs`, `phone-crowd.mjs` (run again after changing a source file).
- Driving: arcade steering `arc` in `src/car.js`; `tame()` there limits spin, lift and speed jumps so that cars are not thrown about.
- Talking: E or the Talk button. Lines in `src/lines.js`, logic in `src/talk.js`. Every line is a recording in `public/voice/`, made on the Mac with the free Kokoro voice model: after changing a line run `tools/voices.mjs`. No paid tools (user's rule). Sounds: `tools/sounds.py`, sources in CREDITS.md.
- Loading: the menu needs 12.6 MB on a phone and 14.3 MB on a laptop. Physics engine is a separate wasm file and unused tree pictures are removed (both in `vite.config.js`); other cars, crowd and voices arrive while the menu is open (`Fleet.need`, `Fleet.later`). `warm()` in `src/retry.js` starts big files early.
- People (26 Dec 2026, user: "school ke bachche aur log dikh nahi rahe"): they used to load only after all 17 cars, and one broken file left the city empty. Now `People.later()` starts with the menu, street and school side by side, then the cars, then `sharpen()`, each asked for again up to 8 times. Computers first show the light phone crowd (`public/m/crowd.bin`), `finer()` swaps in the full models after the cars. Since 28 Dec 2026 these files come right behind the first ones while the city is built (`first.then(...)` in `src/main.js`), and the loading screen stays closed until people, cars and small map are there (at most 25 s after the game itself is ready).
- About 4,150 people in the city (denser near the start and the school) and 274 in school uniform or staff, pairs of pupils also on the city footpaths (`street()` in `src/raipur/school-people.js`). Menu entry "Holy Cross School" (`Game.toSchool()`) puts the player on foot at the gate.
- Faster start (26 Dec 2026, user: "fast kholo"): computers also begin with the small ground, wall and player pictures; `sharpen()` in `src/retry.js` swaps in the full ones after the people. Before the menu a laptop now needs 14.3 MB instead of 23.3 (less on Vercel, which compresses code). Vercel was slow on the user's line (0.1 to 0.4 MB/s per file). For about a minute after publishing Vercel still hands out the old page, whose script is gone: the page then retries after 1.5, 6 and 24 seconds.
- Test: `node tools/phone.mjs script outdir url 844x390 4 3` (phone, 4 times slower processor, `NET=20` = 20 Mbit) and `node tools/shot.mjs script outdir url 1920x1080`.
- **Play with friends, part 1** (27 Dec 2026, user: "bana do yaar, chalo"): menu entry "Play with friends" makes a private link (`#play=<12 characters>`), up to 4 players, laptop and phone. All in `src/net.js` (`Mate` = one friend, `Net` = the room). Browsers talk directly to each other (WebRTC) through the free library Trystero, loaded only when a link is made or opened; public Nostr relays introduce the players, no account and no server of ours. Positions 20 times a second (phone 16) over a channel that drops late packets, everything else (`info`, `ev`) over a reliable one. Shared: car, colour, walking, name, map dot, horn, lamps, light bumps, races, time of day/weather, traffic light clock. **Not shared:** traffic, street people, police (each device has its own).
  - Both devices learn each other's internet address, as with any direct link. If a network blocks direct links the panel says so; the fix would be a small relay server (`turnConfig`), which needs an account of the user.
  - Joining again within 2 seconds of leaving the same room is ignored by the library for about a minute, so `rejoin()` waits 2 s first.
  - A change to the packet or messages needs a new `V` in `src/net.js` (old pages then ask to reload).
  - Test: `node tools/two.mjs script outdir [url] [players]` (A = computer, B and C = phone, one Mac; `SMALL=1` = small pictures). Tested only this way, never yet over two different internet connections.
  - Part 2 (28 Dec 2026, approved): sitting in one car, voice chat, chor police, cricket, best scores, see "Street life" below. Traffic and police are still separate for each player.
- **Fast files** (27 Dec 2026, user: "browser mein khulne mein bada time"): Vercel gives this line only 0.15 to 0.35 MB/s per file, jsDelivr 1 to 2.7. `node tools/cdn.mjs` (run by `tools/deploy.sh` after a build) puts the early files of `dist/` (30 MB) on the branch `cdn` of the public repository and points `dist/index.html` at jsDelivr's copy of that commit. `src/retry.js` takes each file from there first and from the game's own address if that fails. jsDelivr allows at most 50 MB per version: `src/fast.js` lists what stays on Vercel (voices, full textures, other cars). Do not get round that limit. No account needed.
- **Do not run many tests against the live link.** On 26 Dec 2026 Vercel answered this Mac with a "Security Checkpoint" (HTTP 403, `x-vercel-mitigated: challenge`) after a series of speed tests; downloads were slow before that (0.1 to 0.4 MB/s). Test the built `dist/` locally with `serve.mjs`.
- Never tested: a real phone, vibration on iPhone.
- **Raipur Junction and the train** (27 Dec 2026, user: "Indian Railways chahiye"): `src/raipur/rail.js` (12.7 km of track, halts Urkura, WRS Colony, Saraswati Nagar, Sarona, signals, level crossing), `station.js` (platforms, hall, foot bridge, forecourt), `train-model.js` (WAP-7 look, LHB coaches, WAG-9 goods, blue passenger train), `train.js` (driving, passenger seat, pay, five cameras, sounds made in code, sharing with friends as message `tr`). Everything is modelled in code, no new files downloaded.
  Release order when map data changes: `node src/raipur/bake-nav.mjs`, `node src/raipur/pack.mjs`, `node tools/phone-assets.mjs`, `npm run build`, test `dist/` with `PORT=4231 NO_OPEN=1 node serve.mjs`, `tools/deploy.sh`.
  Checked in headless Chrome: whole line driven, stops paid, fine for running past, end of line, walking stairs and foot bridge, night, phone layout, two players in one train. Not checked: a real phone, how it sounds to a person.
- **Loading screen and way in** (28 Dec 2026, user: "GTA jaisa loading, hamara style, load hone ke baad cheezein baad mein na aayein"): `index.html` (`#sl` slides, `#lpl` place name, `#ge` progress line), `src/raipur/cg.css`; pictures `public/cg/` made in the game by `tools/covers.mjs` with `tools/cover-shots.txt`. After Play `src/raipur/intro.js` goes from the sky down to the player in three steps; any key or tap skips it, travelling ends it.
- **Talking** (28 Dec 2026): `src/raipur/actor.js` puts a full model with bones in the place of the crowd person: lips follow the voice, blinking, looking at you, hands from `public/people/talk.bin` (made by `tools/talk-clip.mjs`). Camera over the shoulder in `src/player.js`, subtitles and choices in `cg.css` `#talk`, personal questions, goodbyes and second meetings in `src/lines.js`. The crowd has 40 baked frames now (20 walk, 8 stand, 12 talk with hands); after changing that run `node tools/phone-crowd.mjs http://localhost:4230/`. `tools/voices.mjs` needs torch 2.15.0 (pinned; 2.16 breaks Kokoro).
- Walkers step round trees, lamps and standing people (`round()` in `src/raipur/people.js`). Shops show six kinds of stock (`stock()` in `buildings.js`). Race and errand markers are a low ring with a thin line (`BEAM` in `src/missions.js`).
- **Holy Cross School: rooms, mission, small tasks** (28 Dec 2026, user: "school ke andar mission add karo, rooms active karo, labs se skeleton churana"). Rooms in `src/raipur/schoolrooms.js` (library, computer lab, staff room, chemistry and biology lab in the old wing, principal's office at the gate; doors open for people, all pictures drawn into one canvas; `SPOT` = places where Enter does something). Everything that happens in `src/raipur/schoollife.js` (`g.sch`), its lines in `schoollines.js` (after a change run `tools/voices.mjs`).
  - "The Skeleton Job": Kabir at the gate (violet ring) -> night -> key in the principal's office -> biology lab -> carry Mr Bones past the watchman (torch, notice bar, running makes noise, steel cupboards to hide in) -> auto at the gate -> stage at Moti Bagh within 170 s -> 5,000 rupees (late: half; again: 1,500). Phases `ph` 1, 2, 3, 3.5, 4, 5. Caught = back to the gate, nobody is hurt; no fighting near the school (`QUIET` in `fight.js`).
  - By day: mixing bench (blue + yellow glows, the rest smokes), computer 1 (password 206), microscope, poster, books, tea, principal's chair with "Announce a half day", school bell (children run out for 20 s, `bell()` in `school-people.js`), handshake with Mr Bones.
  - The skeleton is `public/raipur/skeleton.bin` from BodyParts3D (`tools/skeleton.mjs`, CC BY-SA, see CREDITS.md; the raw files in `raw/skeleton/` are not in the repository).
  - Fixed on the way: getting into a vehicle from the far side threw it away (the player's body pushed it); now that body is switched off while getting in, and an auto is open on both sides.
  - Tested in headless Chrome only (computer and phone layout). Not tested: a real phone, the sounds by ear.
  - Later ideas agreed as "baad me": last bench, tiffin, bunk, homework, report card, canteen, annual function, farewell, haunted school; outside: gully cricket, chai tapri, baaraat, Holi/Diwali, kites, treasure, ambulance, reel making.
- **Polish pass** (28 Dec 2026, user: "jitna glitch hai sab hata do, smooth, professional", "bike, cycle", "acche font, naya menu", "alag characters", "JCB, tractor, tempo, tirri"):
  - Menu and text: new menu in `index.html` + `src/raipur/cg.css` + `src/raipur/ui.js`, font Archivo (`public/cg/archivo.woff2`). Any code that looks for menu parts must cope with changed markup (`Net.show()` once broke joining friends).
  - Characters: `src/raipur/cast.js` (Rohan, Bhola, Meera, Ustad, Captain Anjali, Sharma ji; each with a vehicle and a perk, clothes recoloured from the crowd models, portraits `public/cast/`). Friends see the chosen one.
  - Vehicles made in code: `bikemodel.js`, `cyclemodel.js`, `two.js` (riding, lean), `workmodel.js` (JCB with loader on the nitro key, tractor, tempo, tirri), `driver.js` (people in vehicles). `Fleet.lamps()` finds where the lamps of these sit, for the glow after dark.
  - Garage: `room()` in `plugin.js` checks for space; without it the vehicle is put into the nearest lane (`recover()`). The last own vehicle standing there goes back. Vehicles left standing sleep (no gravity) until touched.
  - Map: `tools/satellite.mjs` draws `public/raipur/map.avif` (city), `map-air.webp` (airport), `map-wide.webp` (land around) from the game's own data; phone sizes in `public/m/raipur/`. `src/raipur/clean-marks.mjs` removed doubled road marks from the map data (run `pack.mjs` after it).
  - Start: `src/raipur/warmup.js` prepares shaders and pictures while the menu is open; if Play comes earlier a title covers the rest (at most 2.6 s). `public/people/few.json` holds the light far figures (falls back to computing them).
  - Speed: `buildings.js` fast helpers, materials compiled in parallel, crowd models built one after another. Measuring: `tools/two.mjs` lines `PROF on` ... `PROF off 60`.
  - `PATCH` in `plugin.js` is one object: a file name written twice silently drops the first one (the train and school head lights were lost that way for a while).
- Size of `dist/` is about 99.6 MB; keep it under 100: something must go before anything big is added.
- A new file in `public/` is served by the dev server only after `touch src/raipur/plugin.js`.

Realistic open-world driving game (three.js, WebGL2, Rapier physics). Play: double-click `Play.command` (serves `dist/` on port 4200 and opens Chrome).
- **Street life and playing together** (28 Dec 2026, user: ideas "2 aur 4 mein turant kaam karo"). `src/raipur/life.js` holds it all (`g.life`, saved in `g.life.sv`) and runs the parts:
  - `food.js` 19 stalls (`STALLS`): chai, poha jalebi, gupchup against the clock; a snack gives faster legs or stronger hits for 2 minutes. `goods.js`, `ground.js`: puddles, wet road, cars slide, splash; umbrellas in `life.js`.
  - `animals.js` cows on the road (75, 31 of them in a lane; horn makes them get up, cars queue), `cop.js` traffic policemen on their stands (whistle, then a fine).
  - `fest.js` festivals (`FESTS`: Holi, Diwali, Ganesh visarjan, baaraat with DJ), `gulal.js` colour on people. Menu page "Festivals and games" = `festPanel()` in `ui.js`, key U.
  - `crew.js` seat in a friend's car, voice chat (microphone only after a press on the button), chor police, best scores of yourself and the friends you played with. A world-wide list needs the backend.
  - `cricket.js` gully cricket near the start (12 balls, 3 wickets), alone or with a friend bowling.
  - Models from `tools/sculpt.mjs` -> `public/raipur/sculpt.bin`; look at them with `tools/view.html`. Pictures `public/cg/fest-*.webp` are the game's own.
  - Tested in headless Chrome, laptop and phone layout, two players on one Mac. Not checked: a real phone, how the sounds and voices are to a person, voice over two different internet connections.
  - The page is 99.9 MB of the 100 MB that a free Vercel upload takes: make room before adding files.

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

- Code: https://github.com/narentasticfantastic/36GARH-Metaverse (public; called `open-island` until 1 Jan 2027, GitHub forwards the old address as long as no new project takes that name). The Vercel project and its link are still called `open-island`. `raw/` (639 MB of original downloads), `raipur-sample/` and the user's MP3s are not in it.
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

## Airport and flying (added 28 Dec 2026)

- Swami Vivekananda Airport stands right behind the eastern map edge (really about 12 km out); GE Road leads to it (`ROAD` in `airfield.js`). Everything is code, no new asset files.
- `src/raipur/airfield.js` = plan and frame (u along the runway, v towards the terminal), lanes for the traffic, fence. `airground.js` = runway, taxiways, car park, road, lamps. `airport.js` = buildings, people, vehicles, colliders.
- `plane-model.js` = airliner and flight deck. `plane.js` = flying (`Planes`, `g.plane`): own jet, a jet that lands, parks and leaves by itself (`aiGo`), parked ones, cameras, display, sound, friends (`pl` message).
- Keys: W/S power and brake, A/D turn, arrow up/down nose, R to the runway, C camera, F in/out. Phone: left thumb, Power, Brake. Menu: "Fly a plane".
- Walkable ground outside the city is made of 300 m tiles in `solid.js`: on a box many kilometres wide the walking figure sank in.
- Surfaces with `K.in(1.5)` are lit halls (kit.js, `vIn>1.2`).
- Invented airlines only: CG Air, Mahanadi, Bastar Wings.
- Not tested: a real phone, how the sounds are to the ear, two real players flying together (only a simulated friend plane).

## Fighting (added 28 Dec 2026)

- `src/raipur/fight.js` (punches, kicks, combos) and `guns.js` (pistol, rifle). Moves come from CMU mocap and the Quaternius library, see CREDITS.md.

**1 Jan 2027: everything below marked "not committed" was committed and pushed to GitHub `main` on the user's word. It is still NOT live: the live site changes only with `tools/deploy.sh`, after the user's yes.**

## Stutter work, 28 Dec 2026 (NOT committed, NOT live; part of the graphics sample)
- Cause 1: street things (`src/props.js`: railings, lamps, barricades) were drawn for the whole city in every picture and every shadow. Now one mesh per kind and 200 m square, hidden beyond 300 m (lamps 900 m, signals 700 m). Thin parts under 12 cm are no longer rounded (`hd.js`). Triangles at Jaistambh about 6.6M -> 4.2M.
- Cause 2: the finer people were worked out inside the game after Play. Now in a worker: `src/raipur/bake.js` + `bake-worker.js` (falls back to the game itself). New materials are compiled for the right kind of picture (`ready()` in `people.js`).
- Cause 3: the bounced light was drawn too often (see `Bounce` in `hd.js`).
- Measured, new / old look: chowk 38 / 39 fps, driving 35 / 36. Finished build, 9 s in the menu and then 16 s driving: 4 pictures over 60 ms (longest 217 ms, right after travelling). Play pressed at once: about 20 short jerks in the first 9 s, because the materials are still being prepared. Phone emulation 60 fps.
- Before a release: dist is 100.21 MB (limit about 100), so about 0.4 MB must go. Check that the worker also starts when the code comes from the CDN address (a worker from another address is refused; then the slower fallback runs).
- Do not deploy without asking the user.

## School metaverse, 28 Dec 2026 (NOT committed, NOT live: the user has to say yes first)
- **Stories**: engine `src/raipur/schoolday.js` (class `Day`, helpers described in its comments), texts and steps `schoolstories.js` (9 stories) and `schoolstories2.js` (bus, sports, annual, jan26, aug15, truth). A story is `[title, description, {ending: text}, neededStory, async run(d)]`. Aura and choices are in `g.save.day` (`fl` = flags). `truth` has three endings. `Day.quick` speeds time up, only for tests.
- **Second school** `school2.js`: Holy Cross Shailendra Nagar at its real place (about 690, 1600), road from the city edge, ground, stage. The road, the houses and the inside are invented. `schoolbus.js`: the school run (J in the yellow bus).
- **Around Byron Bazar**: `schoolfront.js` (Ramu's shop, lane, cycle stand, Nadda Wala), `church.js` (cathedral). Looked at in the public 360 view, nothing copied.
- **Festivals** have a goal and a reward: `festquest.js`. **What to do** (menu): `todo.js`, one list of everything with reason and reward; on 26 January and 15 August it shows that day first.
- **Report a bug** (menu): `bug.js`. Nothing is sent by itself: share, copy, or a prefilled GitHub issue (public). Set `ENDPOINT` once there is a server.
- **Cricket** `cricket.js` is a new simulation (ball flight, bounce, timing, fielders). **Driving** `src/car.js`, `src/player.js`; `node tools/feel.mjs <cars>` measures roll, drift and grip.
- **Dance** `dance.js`, `public/people/dance.bin`.
- The first name on the blackboard (`school.js`, one line) was asked for by the user and becomes public with a release.
- 29 Dec 2026: build is 98.7 MB (the physics engine now ships gzipped, `vite.config.js` + `src/retry.js`). `warmup.js` no longer shortens what already stands in the scene (houses were missing for one picture). No fighting or weapons within 150 m of either school, the phone buttons are hidden there (`body.quiet`). `dist/` tested on laptop and phone layout, cricket played to the end and with two players.
- Before a release: ask the user; then check that the engine file also starts from the CDN address.

**Fix round after the first play test (not committed):** Play/Continue stood still when the parked car was gone (`Player.sit/fresh/lost`, guard in `Game.tick`): never sit in a car without `sim`. The diary closes with every menu change (`ui.menu`). A story started from far away was stopped during the fade (`Day.update`, `tp` waits). `pit` patch in plugin.js matches player.js again. Checked with the real buttons: menu, garage, map, characters, every Go in What to do, plane, cricket, JCB; laptop and phone layout. Watch the dev server log: the browser's errors are printed there.

**Races made clear (not committed), user: "race mein start, ending, track kuch samajh nahi aata":** `src/raipur/racing.js` (`g.life.track`) draws everything a race needs: START and FINISH arch, numbered gates, yellow arrows on the road, signs at bends, a card before the start (small map, length, gates, who drives), a panel (place, progress of everybody, next gate, next bend, time), names over the rivals (Bunty, Pinky, Raju), "Wrong way", R = back on the track, the table at the end, "Race again". With friends the others have 60 s once the first one is in. `src/missions.js` still runs the race; its start wait is 9 s when the track exists. Tracks (`routes.js`) no longer cross themselves and have no bend at the start or finish. Races also start from What to do and from Play with friends ("Race together"). The traffic policeman leaves racers alone. `life.js` calls `draw/update/remote/obs/spots/blips` on every part: do not use those names for something else.

**After the full play test (not committed):** rivals start one behind the other along the road in the middle lane (before: on the parked bikes); grid and lines are set in `plugin.js` ('missions.js' patches). `Driver.care` (.62 in races) makes rivals slower in bends; a rival that is lost or stuck for 3 s is put back on the track (`missions.js` `step`). Cows leave the track during a race (`animals.js`, `RC`). `main.js`: the frame time is never negative (that broke the car and left the red picture on). 18 signal posts moved from the road to the kerb: `src/raipur/data/nav.json` `tl` was edited, then `node src/raipur/pack.mjs`; `bake-nav.mjs` does not know this, so a new bake brings the old places back. No jump is counted when the car was only moved.
**City bus** `src/raipur/citybus.js`: J in a city bus, five stops, tickets. **Car safety net** (`Car.sync`): if the physics ever gives no number, the car goes back to its last good place. **Bake worker**: `people.js` starts it from the game's own address when the script came from the CDN.

**Bug round, 2 Jan 2027 (user: "game me bahot saare bugs ha fix karo"; committed on the Mac, NOT live; GitHub only after the user's word):** played with random keys in all parts, read all the code, about 50 faults fixed.
- People: `still()`/`aside()` in `src/raipur/people.js`: nobody stands in a parked vehicle, walkers go round it. Cars: `Car.step` rests the foot on the brake when nearly stopped without a pedal (no creeping down a kerb).
- Map, garage, characters stop the world (`run` in `Game.tick`) unless friends are there; M and G close them again; "Go there now" refuses during a race, fare or bus job; garage/characters in the pause menu during a race no longer freeze the game.
- Photo mode: a tap (phone), Esc or Continue leaves it; keys pressed in it are forgotten (`setPhoto`).
- Races: old rivals leave the grid (`Missions.old`). Chor police gives the brakes back in `stop()`. Joining a friend's race gets you out of a ride, train, plane or cricket first.
- Train: `home()` brings it back for "Drive the train"; a standing train does not push; horn stops; fine only when the signal is really crossed. Plane: `lean` is reset. Knocked-over lamps and signals come back with their lights (`o.was`, `o.halo` in `props.js`). Bus stand ends are solid.
- School: run counter `Day.rn` (a new story cannot be broken by the old one), day stories begin by day, Lakra Room by night, no story on top of the night job, `halt()`, stalls do not sell during a story, T/Y/G are off at night in school.
- Phone: diary and characters scroll, messages are seen over the menu, tirri has Fares, cricket "Go back" works. Gamepad: Start, A, B and the cross work in menus.
- Not tested: a real phone, a real gamepad, two real players.
