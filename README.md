# Lip Service

A 3D surfing trick game that runs in the browser. Paddle over incoming waves, find the giant ones, ride the barrel and land tricks for points. Runs last two minutes.

## Play

The game has to be served, because browsers block its modules when `index.html` is opened as a file. From this folder:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. It needs an internet connection, since three.js loads from a CDN.

## Controls

| Keys | What they do |
| --- | --- |
| Arrows or WASD | Steer on the water. In the air, left/right spin and up/down flip |
| Shift | Lie down and paddle over waves |
| Space | Hop |
| Z / X | Grab the board / flip the board |
| Drag, scroll, Q, E, C | Turn, zoom, pivot and reset the camera |
| M / N | Mute the music / the sounds |

Phones get on-screen buttons.

## Files

- `game.js`: rules, controls, camera and drawing
- `water.js`: sky, waves and foam
- `surfer.js`: the surfer's animation and ragdoll
- `life.js`: other surfers and gulls
- `audio.js`: all sound and music, made in code
- `model.js`: the exported surfer and board
- `blender/`: `surf.blend`, plus the scripts that build it. Run `model.py`, then `pack.py`, from that folder with Python packages `bpy` and `scikit-image`
- `tests/play.js`: gameplay checks. Needs `npm install three@0.188.0 playwright`, then `node tests/play.js launch barrel surfers giants`
