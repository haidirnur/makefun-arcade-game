// Deterministic screenshot scenes. Each one plays the real rules forward from
// a fresh world for a fixed number of steps, steered by a simple autopilot,
// so the frame is what a real game looks like and the same seed always gives
// the same frame. No scene cheats: every point on screen was scored by the
// same step() a player drives.
import { CENTER, FIELD, RINGS, SHIP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

const STEP = 1 / 60;
const TAU = Math.PI * 2;

function angleDiff(a, b) {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

function snufferPos(s) {
  return { x: CENTER.x + Math.cos(s.theta) * s.r, y: CENTER.y + Math.sin(s.theta) * s.r };
}

/**
 * Steer the ship toward the most dangerous snuffer (closest to the ember),
 * fire when the shot is short, and drift onto a spark's ring when one is
 * close by. Returns the input object world.step() takes.
 */
function autopilot(world) {
  const ship = world.ship;
  let target = null;
  for (const s of world.snuffers) {
    if (!target || s.r < target.r) target = s;
  }
  let aimX = CENTER.x + Math.cos(ship.theta) * 300;
  let aimY = CENTER.y + Math.sin(ship.theta) * 300;
  let turn = 0;
  let ring = 0;
  let fire = false;
  if (target) {
    const pos = snufferPos(target);
    // Lead the target: the bolt needs dist / boltSpeed seconds to arrive.
    const shipPos = world.shipPos();
    const dist = Math.hypot(pos.x - shipPos.x, pos.y - shipPos.y);
    const flight = dist / SHIP.boltSpeed;
    const leadR = Math.max(40, target.r - target.speed * flight);
    aimX = CENTER.x + Math.cos(target.theta) * leadR;
    aimY = CENTER.y + Math.sin(target.theta) * leadR;
    const diff = angleDiff(target.theta, ship.theta);
    turn = diff > 0.08 ? 1 : diff < -0.08 ? -1 : 0;
    fire = Math.abs(diff) < 0.5;
  }
  // A spark almost on our orbit is worth a ring change.
  let spark = null;
  for (const sp of world.sparks) {
    const d = Math.abs(angleDiff(sp.theta, ship.theta));
    if (d < 0.35 && (!spark || sp.r < spark.r)) spark = sp;
  }
  if (spark) {
    let bestRing = 0;
    let bestDist = Infinity;
    for (let i = 0; i < RINGS.length; i += 1) {
      const d = Math.abs(RINGS[i].radius - spark.r);
      if (d < bestDist) { bestDist = d; bestRing = i; }
    }
    ring = bestRing > world.ringIndex ? 1 : bestRing < world.ringIndex ? -1 : 0;
  } else if (world.ringIndex !== 1) {
    ring = world.ringIndex < 1 ? 1 : -1;
  }
  return { turn, ring, fire, aimX, aimY };
}

const IDLE = { turn: 0, ring: 0, fire: false, aimX: CENTER.x, aimY: CENTER.y - 200 };

function runFor(world, seconds, drive) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.screen === SCREEN_OVER) break;
    world.step(STEP, drive ? drive(world) : IDLE);
  }
}

/** Pin the blink phase on, so staged title / game-over prompts always show. */
function blinkOn(world) {
  world.time = Math.ceil(world.time) + 0.25;
}

/**
 * Pick the most representative frame of a stretch of play: simulate it once
 * to find the step with the most snuffers alive (and points on the board),
 * then replay deterministically from the same setup to exactly that step.
 * The frame is still the real simulation — only the moment is chosen.
 */
function bestFrame(world, setup, seconds, drive, good) {
  const total = Math.floor(seconds / STEP);
  let bestStep = 0;
  let bestCount = -1;
  for (let i = 0; i < total; i += 1) {
    if (world.screen === SCREEN_OVER) break;
    world.step(STEP, drive(world));
    if (good(world) && world.snuffers.length > bestCount) {
      bestCount = world.snuffers.length;
      bestStep = i + 1;
    }
  }
  setup();
  for (let i = 0; i < bestStep; i += 1) world.step(STEP, drive(world));
}

/**
 * Set `world` to the named scene and return the screen to draw. Scenes:
 * title (attract screen), play (mid-game, wave 2), wave (wave 4, dense),
 * over (a real game over with a final score).
 */
export function stageShot(name, world) {
  world.reset(world.seed);
  if (name === 'title') {
    runFor(world, 3, null);
    blinkOn(world);
    return SCREEN_TITLE;
  }
  if (name === 'wave') {
    // Jump straight into a late wave and take its busiest moment.
    const setup = () => {
      world.reset(world.seed);
      world.startGame();
      world.wave = 4;
      world.beginWave();
    };
    setup();
    bestFrame(world, setup, 40, autopilot, (w) => w.wave === 5 && w.waveState === 'fight');
    return world.screen === SCREEN_OVER ? SCREEN_OVER : SCREEN_PLAY;
  }
  if (name === 'over') {
    // A pilot who scores first, then freezes: the snuffers win a game that
    // was really played, so the game-over frame carries a real final score.
    world.startGame();
    runFor(world, 18, autopilot);
    runFor(world, 300, null);
    blinkOn(world);
    return SCREEN_OVER;
  }
  // play: a competent pilot through the first waves — take the busiest
  // moment, several snuffers closing in and points already on the board.
  const setup = () => {
    world.reset(world.seed);
    world.startGame();
  };
  setup();
  bestFrame(world, setup, 40, autopilot, (w) => w.score >= 100);
  return world.screen === SCREEN_OVER ? SCREEN_OVER : SCREEN_PLAY;
}
