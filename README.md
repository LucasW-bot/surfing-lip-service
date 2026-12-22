# Lip Service

A 3D surfing trick game that runs in the browser. Paddle over incoming waves, find the giant ones, ride the barrel (upside down if you like) and land tricks for points. A shark follows you the whole way, so keep boosting. Pick from two surfers, two boards and two skies. Runs last two minutes, unless the shark gets you first.

## Play

Play it at https://lucasw-bot.github.io/surfing-lip-service/

To run your own copy: the game has to be served, because browsers block its modules when `index.html` is opened as a file. From this folder:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. It needs an internet connection, since three.js loads from a CDN.

## Controls

| Keys | What they do |
| --- | --- |
| Arrows or WASD | Steer on the water. In the air, left/right spin and up/down flip |
| Shift | Lie down and paddle over waves |
| F, tapped over and over | Boost. Taps stack, up to about 50 mph on a 50 ft super wave |
| Space | Hop |
| Z | On the water: hang ten. In the air: grab, then tap up (nose), down (tail) or X (superman) |
| X | On the water: spin the board. In the air: flip it |
| Up, in a barrel | Ride up onto the ceiling and on round for a full loop. Down comes back, Space drops off |
| Drag, scroll, Q, E, C | Turn, zoom, pivot and reset the camera |
| M / N | Mute the music / the sounds |

Phones get on-screen buttons.

## Files

- `game.js`: rules, controls, camera and drawing
- `water.js`: sky, waves and foam
- `surfer.js`: the surfer's animation and ragdoll
- `life.js`: other surfers and gulls
- `shark.js`: the shark, its model and how it chases
- `audio.js`: all sound and music, made in code
- `model.js`, `model_m.js`: the exported surfers and boards
- `blender/`: the Blender files, plus the scripts that build them. Run `model.py f`, `model.py m`, then `pack.py`, from that folder with Python packages `bpy` and `scikit-image`
- `tests/play.js`: gameplay checks. Needs `npm install three@0.188.0 playwright`, then `node tests/play.js launch loops tricks surfers giants boost shark`
