[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/mattchen1029/arcade-game-20261201/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/mattchen1029/arcade-game-20261201/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

# STARFORGE

An original neon arcade space shooter, entered in the [best arcade game bounty](https://make.fun/bounty/best-arcade-game-20261201-2000) on make.fun. Fly the forge-ship, blast the void swarm, catch falling star shards to raise your combo multiplier — and spend a bomb when the screen fills up.

## How to play

- **Move:** arrow keys or WASD, or steer with the mouse
- **Fire:** hold Space or the mouse button (Z works too)
- **Bomb:** X clears the screen (you start with 1, pick up more)
- **Pause:** P or Esc
- **Restart:** Space or click — instant, from the title or the game over screen

## The game

- **Five void enemies**, each with its own shape, speed and behaviour: shards that drift down, weavers that zigzag, splitters that break into two minis, gunners that fire aimed orbs from wave 3, and meteors that dive fast from wave 4.
- **Waves that escalate:** more enemies, faster falls, quicker gunner fire, and a clear bonus of 100 points times the wave.
- **Combo multiplier:** kills and caught shards chain together — every 5 chained kills raises the multiplier, up to x5. A hit breaks the chain.
- **Star shards:** kills drop gold shards worth points and combo time. They fall and fade, so grabbing them near the swarm is the risk that pays.
- **Power-ups:** rapid fire, spread shot, a shield that eats one hit, and extra bombs.
- **Sound:** synthesised WebAudio effects (shots, explosions, pickups, wave fanfares) — no audio files, no network.
- **HUD:** score at the top, wave number on the left, lives and bombs on the right, combo and active power-ups underneath. Game over shows the final score, the best score and the waves cleared.

## Play it

Serve `game/` with any static server and open `game/index.html` in desktop Chrome:

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network request: every file the game loads lives under `game/`.

## Layout

- `game/index.html` — the page, a canvas and the module script
- `game/src/main.js` — boot and the fixed-step loop, screens and screenshot mode
- `game/src/world.js` — the rules: ship, bullets, enemies, waves, combo, score, lives
- `game/src/render.js` — drawing: starfield, sprites, HUD, panels
- `game/src/input.js` — keyboard and pointer input
- `game/src/audio.js` — synthesised sound effects
- `game/src/config.js` — every tuning number and colour in one place
- `game/src/random.js` — the seeded generator behind repeatable scenes
- `game/src/shots.js` — the staged screenshot scenes (`?shot=start|play|battle|end`)
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — four real renders of the game's own code: title, mid-wave play, late-wave battle, game over
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Screenshots

The scenes are staged by playing the real rules forward with an autopilot (`game/src/shots.js`), so each frame is what a short game really looks like, and the same seed always gives the same frame:

```sh
node serve.ts --port 8080
# then, for each entry in shots.json, open http://localhost:8080/<query>
# in headless Chrome and capture it at 1280x720
```

## License

MIT — see [LICENSE](LICENSE).
