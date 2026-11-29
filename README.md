# HANGING WEIGHT

**Play it in your browser:** https://advaithsajith.github.io/hanging-weight/ (or on itch.io: https://tsunamichess.itch.io/hanging-weight)

A short PS1-style first-person horror game: Hansel and Gretel in a slaughterhouse. You are Hans, a
night cleaner sent alone into a closed meat-packing plant. Your flashlight keeps you sane and gives
you away; the dark hides you and gets into your head.

Run it: `python -m http.server 8835 --directory hanging-weight`, then open http://localhost:8835
(launch config `hanging-weight`). About 20 minutes for a clean run.

## Controls
WASD move · mouse look · Shift run · C sneak · F flashlight · hold R crank · E use (hold for gates,
mopping, the guard wheel) · Tab or M sketchbook map and phone · click (or X) fire once the shotgun is
built · Space hold breath in a locker · Esc pause. Where the browser cannot lock the pointer, the view
follows the mouse with no button held and keeps turning at the screen edges.

## Flow (stage numbers are what `HW.dbg.start(n)` takes)
0. Storybook opening, then the yard. Greta texts; Wes is on the radio.
1. Clock in (the card shows earlier nights with no OUT, and LOCKER 9).
2. Mains panel puzzle: MAINS, LIGHTS, KILL FLOOR on, COOLER 2 off (the reception memo and a note say so).
3-5. Mop three spills: cutting room, kill floor, cooler.
6. The Grader shows himself in the cooler. He walks for a few seconds, then runs.
7. Stealth: foreman's office. Keypad code is 0612 (the weight, 61.2 kg, is on notes, tags and scales).
8. Rendering room (the foreman's key opens it): start the render line.
9. Finale: raise the hopper guard (wheel, progress is kept), stand on the ledge behind the feed plate,
   pull FEED when he steps on the plate, then pull again to grind before he climbs out.
10. Out through the kill floor, knock box, chute and stock gate.

Optional: Halloran's shotgun, three parts (locker 9, blast freezer, office desk). It staggers him for
about 3 seconds and can knock him into the open hopper. More shells are in the rendering room.

## DLC: Greta's Walk
Second button on the title screen. The same night as Greta: in through the stock gate and down the chute,
phone light only. Click fires a camera flash that staggers him (4 charges, one back every 22 s). In Cooler 2,
read the tags on the wrapped bodies until you find the one still breathing (random each run), hold E to cut
him down, then carry him back up the chute: no running, no lockers. Stages 11-13; retry resumes from the
carry. Test with `HW.dbg.startDLC(11)` or `HW.dbg.startDLC(13)`.

## Systems
- Difficulty (title screen): Easy / Normal / Hard scale his speed, sight, suspicion, wind-up, stun time,
  how long he hangs in the hopper, your hits (3 on Easy), sanity drain, battery drain and breadcrumbs.
- Light on: sanity recovers, he sees you from about 17 m. Light off: about 4 m, but sanity drains
  (whispers, eyes, a phantom that vanishes when lit, carcasses that turn into bodies).
- Breadcrumbs lead toward the objective (none on Hard) and vanish when sanity is low.
- Sketchbook: rooms are dotted outlines until you have been in them.
- Deaths are counted in localStorage (`hw.deaths`): each adds a body to Cooler 2, a line to the time card
  and a number to the death stamp. Checkpoints: 0, 3, 5, 7, 8, 10.

## Files
- `js/gfx.js` renderer: vertex snapping, affine textures, baked vertex light, flashlight, dither post
- `js/map.js` tile map, room geometry, baked lights, props, interactables, map and breadcrumb data
- `js/grader.js` enemy rig and AI · `js/audio.js` synth + samples · `js/game.js` everything else
- `tools/make_assets.py` builds the nine models in Blender and bakes their textures:
  `blender -b --factory-startup --python tools/make_assets.py`, then `python tools/crunch.py`
- `tools/make_title.py` builds and renders the hanging-letters title in Blender; `tools/title_crunch.py` makes `assets/ui/title.png`
- `tools/make_trailer.py` cuts the 41 s trailer (`itch/media/hanging-weight/hanging-weight-trailer.mp4`) from frames recorded off the packaged build, storybook stills, pixel title cards and a soundtrack mixed from `assets/sfx`
- `tools/bump.py` bumps the `?v=` on the script tags (do this after editing any js)

## Test hooks (browser console)
`HW.dbg.start(stage, 'easy'|'normal'|'hard')`, `HW.step(seconds)`, `HW.dbg.tp(tileX, tileZ, yaw)`,
`HW.dbg.state()`, `HW.dbg.give()` (shotgun), `HW.dbg.story(true)` (skip the storybook), `HW.S.god = true`.

Credits: see CREDITS.md.

Licence: see LICENSE (view and play only; third-party parts keep their own licences, listed in CREDITS.md).

## Windows download
`HangingWeight-win64.exe` on the [releases page](https://github.com/advaithsajith/hanging-weight/releases) runs the same game in its own window. It needs Microsoft Edge or Chrome, installs nothing, and is not code-signed, so Windows SmartScreen will ask before the first run.
