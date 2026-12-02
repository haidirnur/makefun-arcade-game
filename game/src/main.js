// EMBER RING — entry point. Wires the canvas, the input, the fixed-step
// loop and the ?shot= staging used for screenshots. The game itself lives in
// world.js (rules) and render.js (drawing); this file only connects them.
import { CENTER, FIELD } from './config.js';
import { bindInput, firing, keys, mouse, ringDirection, turnDirection } from './input.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import { unlockAudio } from './audio.js';
import { World, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 1) || 1;
const world = new World(seed);
world.best = 0;
window.__emberWorld = world; // play-test hook: read live state from the console

const STEP = 1 / 60;

function nearestThreatAim() {
  let target = null;
  for (const s of world.snuffers) {
    if (!target || s.r < target.r) target = s;
  }
  if (!target) return null;
  return {
    x: CENTER.x + Math.cos(target.theta) * target.r,
    y: CENTER.y + Math.sin(target.theta) * target.r,
  };
}

function liveInput() {
  let aimX = mouse.x;
  let aimY = mouse.y;
  if (!mouse.moved) {
    const threat = nearestThreatAim();
    if (threat) {
      aimX = threat.x;
      aimY = threat.y;
    } else {
      const pos = world.shipPos();
      aimX = pos.x + Math.cos(world.ship.theta) * 200;
      aimY = pos.y + Math.sin(world.ship.theta) * 200;
    }
  }
  world.aimX = aimX;
  world.aimY = aimY;
  return { turn: turnDirection(), ring: ringDirection(), fire: firing(), aimX, aimY };
}

let paused = false;

function onAction(key) {
  unlockAudio();
  if (key === 'Enter' || key === 'click') {
    if (world.screen === SCREEN_TITLE) {
      world.startGame();
      return;
    }
    if (world.screen === SCREEN_OVER) {
      world.startGame();
      return;
    }
  }
  if (key === 'r' || key === 'R') {
    if (world.screen !== SCREEN_TITLE) world.startGame();
  }
  if (key === 'p' || key === 'P') {
    if (world.screen === SCREEN_PLAY) paused = !paused;
  }
  if (key === ' ') {
    if (world.screen === SCREEN_TITLE) world.startGame();
  }
}

bindInput(canvas, onAction);

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - (frame.last || now)) / 1000 || 0);
  frame.last = now;
  if (paused) {
    render(ctx, world);
    ctx.fillStyle = 'rgba(10,6,24,0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = '#f2ecff';
    ctx.font = 'bold 36px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — PRESS P', FIELD.width / 2, FIELD.height / 2);
    return;
  }
  frame.acc = (frame.acc || 0) + dt;
  let n = 0;
  while (frame.acc >= STEP && n < 5) {
    world.step(STEP, world.screen === SCREEN_PLAY ? liveInput() : { turn: 0, ring: 0, fire: false, aimX: mouse.x, aimY: mouse.y });
    frame.acc -= STEP;
    n += 1;
  }
  render(ctx, world);
}

// Staged screenshot mode: render one deterministic frame and stop.
const shot = params.get('shot');
if (shot) {
  stageShot(shot, world);
  world.aimX = CENTER.x;
  world.aimY = CENTER.y - 200;
  render(ctx, world);
} else {
  requestAnimationFrame(frame);
}
