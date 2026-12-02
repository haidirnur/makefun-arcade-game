// EMBER RING — tuning and palette. One place holds every number a designer
// would reach for, so balance changes never touch the simulation or the drawing.
export const FIELD = { width: 960, height: 720 };
export const CENTER = { x: FIELD.width / 2, y: FIELD.height / 2 };

// Three orbit rings. Flying closer to the ember pays more per kill and per
// spark, and puts the ship nearer the danger. Index 0 is the inner ring.
export const RINGS = [
  { radius: 112, mult: 3, label: 'INNER x3' },
  { radius: 178, mult: 2, label: 'MID x2' },
  { radius: 244, mult: 1, label: 'OUTER x1' },
];

export const STAR = { radius: 46, emberMax: 3 };

export const SHIP = {
  radius: 13,
  turnSpeed: 2.9, // radians per second while a turn key is held
  ringLerp: 7.0, // how fast the ship slides between rings
  fireCooldown: 0.16,
  boltSpeed: 560,
  boltLife: 0.85,
  invulnerableSeconds: 2.0,
};

export const SNUFFER = {
  radius: 14,
  smallRadius: 9,
  baseSpeed: 46,
  speedPerWave: 8,
  maxSpeed: 150,
};

export const SPARK = {
  radius: 9,
  collectRadius: 26,
  driftSpeed: 26,
  spawnEvery: 1.15,
  maxAlive: 7,
};

export const SCORE = {
  kill: 25,
  spark: 10,
  waveClear: 50,
  comboWindow: 2.5, // seconds between kills to keep the combo alive
  comboMax: 5,
};

export const WAVES = {
  baseCount: 6, // snuffers in wave 1
  countPerWave: 3,
  spawnIntervalStart: 1.1, // seconds between spawns, wave 1
  spawnIntervalMin: 0.45,
  spawnIntervalPerWave: 0.09,
  splitterFromWave: 3, // some snuffers split into two small ones
  weaverFromWave: 5, // some snuffers weave side to side
  bannerSeconds: 2.0,
};

export const PALETTE = {
  bg: '#0a0618',
  bgEdge: '#120a2e',
  starCore: '#ffd34d',
  starMid: '#ff9a3d',
  starOuter: '#ff5e3a',
  ship: '#4de8ff',
  shipDark: '#1b7fa6',
  bolt: '#d8fbff',
  snuffer: '#ff3d7f',
  snufferDark: '#8f103f',
  splitter: '#c95bff',
  weaver: '#ff7a3d',
  spark: '#ffd34d',
  sparkGlow: '#fff3b0',
  text: '#f2ecff',
  dim: '#9b93c2',
  danger: '#ff4d5e',
  ok: '#7dff9e',
};
