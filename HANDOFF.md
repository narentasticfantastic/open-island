# Open Island: handoff (25 Dec 2026)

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
- `raipur-sample/` is a separate look test made in another session.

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

- Code: https://github.com/narentasticfantastic/open-island (private). `raw/` (639 MB of original downloads), `raipur-sample/` and the user's MP3s are not in it.
- Live: https://open-island.vercel.app (Vercel project `open-island`, public). Publish with `tools/deploy.sh` after `npx vite build`. The upload limit is about 100 MB and the site is 96 MB.
- The live version is Open Island only. The user wants Raipur online too once it is finished and tested.
