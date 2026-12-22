# Maze95

A 3D maze screen saver for your browser: https://deucebucket.github.io/maze95/

| | Keyboard and mouse | Phone |
|---|---|---|
| Walk | Up / Down or W / S | Left thumb: thumbstick |
| Turn, look | Left / Right, later the mouse | Right thumb: swipe |
| Use something | E | Tap |
| Pause | Esc | Menu |

Settings (in the menu, and from the pause window) covers sound, picture, comfort and controls.

## Development

```
npm install
npm run dev
npm test        # a bot plays every loop using the player's own inputs
npm run build
```

- `src/loops.js`: how each level is generated and what is wrong with it (start here to add things)
- `src/sim.js`, `src/maze.js`: game rules, no rendering
- `src/view.js`, `src/textures.js`, `src/office.js`: graphics, all drawn in code
- `src/scenes.js`, `src/stage.js`: the staged oddities; each level owns its own pool of 100+
- `src/props.js`: every object, built from simple shapes
- `src/story.js`: what is really going on (spoilers)
- `src/audio.js`: synthesised sound
- `src/main.js`: menu, input, main loop

The thinking behind it is in [docs/DESIGN.md](docs/DESIGN.md) (spoilers).

Pushing to `main` runs the tests and deploys to GitHub Pages.

## Install

Open the site and press **Install** on its desktop. It gets its own icon and window, and plays with no connection. On an iPhone or iPad: Share, then Add to Home Screen.
