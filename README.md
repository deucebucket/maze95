# Maze95

A 3D maze screen saver for your browser: https://deucebucket.github.io/maze95/

| | Keyboard and mouse | Phone |
|---|---|---|
| Walk, step back | Up / Down or W / S | ▲ ▼ |
| Turn | Left / Right | ◄ ► |
| Look (later on) | Mouse | Drag the picture |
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
- `src/audio.js`: synthesised sound
- `src/main.js`: menu, input, main loop

Pushing to `main` runs the tests and deploys to GitHub Pages.
