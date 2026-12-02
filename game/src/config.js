// STARFORGE tuning and palette. Every number that shapes how the game feels lives here,
// so a balance change is one edit, never a hunt through the rules or the renderer.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, top: 64 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  width: 44,
  height: 34,
  speed: 520,
  /** Seconds of flashing safety after a hit. */
  invulnerable: 1.6,
  /** How far up the ship may climb (the top strip is the HUD's). */
  minY: 120,
  /** Pixels above the bottom edge the ship rests at. */
  floorGap: 46,
  /** Seconds between shots with no power-up. */
  fireInterval: 0.16,
  /** Seconds between shots while rapid fire lasts. */
  rapidInterval: 0.07,
};

export const LIVES = 3;
export const MAX_BOMBS = 3;

export const BULLET = { width: 6, height: 18, speed: 780 };

export const ENEMY = {
  /** Points each kind is worth, before the combo multiplier. */
  points: { shard: 50, weaver: 80, splitter: 120, mini: 30, gunner: 150, meteor: 100 },
  /** Hit points each kind takes. */
  hp: { shard: 1, weaver: 2, splitter: 2, mini: 1, gunner: 3, meteor: 3 },
  /** Base fall speed, plus this much per wave. */
  speed: 90,
  speedPerWave: 12,
  /** Seconds between spawns in a wave, shrinking as waves climb. */
  spawnInterval: 0.85,
  spawnScale: 0.94,
  minSpawnInterval: 0.28,
  /** Wave a kind first appears in. */
  firstWave: { shard: 1, weaver: 2, splitter: 3, gunner: 3, meteor: 4 },
  /** A gunner's seconds between aimed shots, shrinking as waves climb. */
  gunnerInterval: 2.4,
  gunnerScale: 0.92,
  minGunnerInterval: 1.1,
};

export const ORB = { size: 10, speed: 260 };

export const SHARD = {
  size: 16,
  speed: 150,
  /** Points for catching one, before the combo multiplier. */
  points: 10,
  /** Seconds a dropped shard stays on screen before it fades. */
  life: 6,
};

export const POWERUP = {
  size: 26,
  speed: 130,
  /** Seconds a rapid-fire or spread pickup lasts. */
  duration: 12,
  kinds: ['rapid', 'spread', 'shield', 'bomb'],
};

/** Seconds a kill chain stays alive; each kill refreshes it. */
export const COMBO_WINDOW = 3;
/** One extra multiplier step per this many chained kills, up to the cap. */
export const COMBO_STEP = 5;
export const COMBO_MAX = 5;

/** Seconds between waves, and the bonus for clearing one. */
export const WAVE = { rest: 2.5, clearBonus: 100, max: 99 };

/** How many entities can exist at once; the pools are allocated once, at boot. */
export const POOL_SIZE = 128;

/** The starfield: three layers, each a count and a drift speed. */
export const STARS = [
  { count: 70, speed: 18, size: 1 },
  { count: 46, speed: 42, size: 2 },
  { count: 22, speed: 84, size: 3 },
];

export const PALETTE = {
  backdrop: '#070a18',
  space: '#0b0e22',
  nebulaA: '#1b1440',
  nebulaB: '#3a0f3d',
  ship: '#35e0ff',
  shipDark: '#0e7ea6',
  flame: '#ffb347',
  bullet: '#aef4ff',
  shardEnemy: '#ff4d8d',
  weaver: '#c86bff',
  splitter: '#ff7a59',
  mini: '#ff9e7a',
  gunner: '#ff3860',
  meteor: '#ffb347',
  orb: '#ff5c7a',
  starShard: '#ffd75e',
  powerRapid: '#35e0ff',
  powerSpread: '#7dff6a',
  powerShield: '#6ab8ff',
  powerBomb: '#ff6a6a',
  panel: '#12172e',
  panelEdge: '#2c3760',
  text: '#eef1ff',
  muted: '#9aa3c7',
  gold: '#ffd75e',
  danger: '#ff5c7a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starforge.best';
