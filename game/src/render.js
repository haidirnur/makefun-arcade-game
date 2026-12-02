// EMBER RING — everything drawn. One canvas, all art drawn in code: no
// images, no fonts from the network. The HUD is drawn on the same canvas so
// screenshots always show the score, the embers and the wave together.
import { CENTER, FIELD, PALETTE, RINGS, SHIP, STAR } from './config.js';
import { makeRng } from './random.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, KIND_SPLITTER, KIND_WEAVER } from './world.js';

const TAU = Math.PI * 2;
const bgStars = (() => {
  const rng = makeRng(20261201);
  const stars = [];
  for (let i = 0; i < 130; i += 1) {
    stars.push({
      x: rng() * FIELD.width,
      y: rng() * FIELD.height,
      r: 0.6 + rng() * 1.5,
      tw: rng() * TAU,
      sp: 0.5 + rng() * 1.5,
    });
  }
  return stars;
})();

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
}

function drawBackground(ctx, time) {
  const g = ctx.createRadialGradient(CENTER.x, CENTER.y, 60, CENTER.x, CENTER.y, 560);
  g.addColorStop(0, PALETTE.bgEdge);
  g.addColorStop(1, PALETTE.bg);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  for (const s of bgStars) {
    const a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(time * s.sp + s.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = '#cfc8ff';
    circle(ctx, s.x, s.y, s.r);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawRings(ctx, ringIndex) {
  for (let i = 0; i < RINGS.length; i += 1) {
    ctx.beginPath();
    ctx.arc(CENTER.x, CENTER.y, RINGS[i].radius, 0, TAU);
    ctx.strokeStyle = i === ringIndex ? 'rgba(77,232,255,0.5)' : 'rgba(155,147,194,0.16)';
    ctx.lineWidth = i === ringIndex ? 2 : 1;
    ctx.setLineDash(i === ringIndex ? [] : [4, 10]);
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

function drawStar(ctx, world) {
  const pulse = 1 + world.starPulse * 0.08;
  const r = STAR.radius * pulse;
  const glow = ctx.createRadialGradient(CENTER.x, CENTER.y, 4, CENTER.x, CENTER.y, r * 3.2);
  glow.addColorStop(0, 'rgba(255,211,77,0.55)');
  glow.addColorStop(0.45, 'rgba(255,154,61,0.22)');
  glow.addColorStop(1, 'rgba(255,94,58,0)');
  ctx.fillStyle = glow;
  circle(ctx, CENTER.x, CENTER.y, r * 3.2);
  ctx.fill();
  const core = ctx.createRadialGradient(CENTER.x - 8, CENTER.y - 8, 2, CENTER.x, CENTER.y, r);
  core.addColorStop(0, '#fff3b0');
  core.addColorStop(0.55, PALETTE.starCore);
  core.addColorStop(1, PALETTE.starOuter);
  ctx.fillStyle = core;
  circle(ctx, CENTER.x, CENTER.y, r);
  ctx.fill();
  // Flame licks.
  ctx.strokeStyle = 'rgba(255,211,77,0.8)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU + world.time * 0.35;
    const len = r * (0.22 + 0.1 * Math.sin(world.time * 3 + i * 2.1));
    ctx.beginPath();
    ctx.moveTo(CENTER.x + Math.cos(a) * r * 0.85, CENTER.y + Math.sin(a) * r * 0.85);
    ctx.lineTo(CENTER.x + Math.cos(a) * (r + len), CENTER.y + Math.sin(a) * (r + len));
    ctx.stroke();
  }
  // Ember pips: how much life the star has left.
  for (let i = 0; i < STAR.emberMax; i += 1) {
    const x = CENTER.x - 22 + i * 22;
    const y = CENTER.y + r + 16;
    ctx.fillStyle = i < world.embers ? PALETTE.starCore : 'rgba(155,147,194,0.35)';
    circle(ctx, x, y, 6);
    ctx.fill();
  }
}

function drawSparks(ctx, world) {
  for (const sp of world.sparks) {
    const x = CENTER.x + Math.cos(sp.theta) * sp.r;
    const y = CENTER.y + Math.sin(sp.theta) * sp.r;
    const tw = 0.7 + 0.3 * Math.sin(world.time * 6 + sp.theta * 5);
    const glow = ctx.createRadialGradient(x, y, 1, x, y, 18);
    glow.addColorStop(0, `rgba(255,243,176,${0.85 * tw})`);
    glow.addColorStop(1, 'rgba(255,211,77,0)');
    ctx.fillStyle = glow;
    circle(ctx, x, y, 18);
    ctx.fill();
    ctx.fillStyle = PALETTE.sparkGlow;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(world.time * 2 + sp.theta);
    ctx.fillRect(-2.5, -8, 5, 16);
    ctx.fillRect(-8, -2.5, 16, 5);
    ctx.restore();
  }
}

function drawSnuffer(ctx, world, s) {
  const x = CENTER.x + Math.cos(s.theta) * s.r;
  const y = CENTER.y + Math.sin(s.theta) * s.r;
  const inward = Math.atan2(CENTER.y - y, CENTER.x - x);
  const color = s.kind === KIND_SPLITTER ? '#c95bff' : s.kind === KIND_WEAVER ? '#ff7a3d' : PALETTE.snuffer;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(inward + Math.PI / 2);
  // Moth body: a dark shard with bright rim, wings flapping.
  const flap = 0.5 + 0.5 * Math.sin(world.time * 14 + s.phase);
  ctx.fillStyle = s.flash > 0 ? '#ffffff' : color;
  ctx.beginPath();
  ctx.moveTo(0, -s.radius);
  ctx.lineTo(s.radius * 0.62, s.radius * 0.7);
  ctx.lineTo(0, s.radius * 0.3);
  ctx.lineTo(-s.radius * 0.62, s.radius * 0.7);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = s.kind === KIND_SPLITTER ? '#e9c2ff' : '#ffd7e8';
  ctx.beginPath();
  ctx.ellipse(-s.radius * 0.85, -2, s.radius * 0.7, s.radius * (0.35 + flap * 0.45), -0.5, 0, TAU);
  ctx.ellipse(s.radius * 0.85, -2, s.radius * 0.7, s.radius * (0.35 + flap * 0.45), 0.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#1a0b16';
  circle(ctx, 0, -s.radius * 0.25, 3.4);
  ctx.fill();
  ctx.restore();
  if (s.kind === KIND_SPLITTER) {
    ctx.fillStyle = '#e9c2ff';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('x2', x, y + s.radius + 12);
  }
}

function drawShip(ctx, world) {
  const ship = world.ship;
  const pos = world.shipPos();
  const aim = Math.atan2(world.aimY - pos.y, world.aimX - pos.x);
  const blink = ship.invuln > 0 && Math.floor(world.time * 12) % 2 === 0;
  if (blink) return;
  // Engine trail.
  ctx.strokeStyle = 'rgba(77,232,255,0.45)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pos.x - Math.cos(aim) * 10, pos.y - Math.sin(aim) * 10);
  ctx.lineTo(pos.x - Math.cos(aim) * 24, pos.y - Math.sin(aim) * 24);
  ctx.stroke();
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(aim);
  ctx.fillStyle = PALETTE.ship;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-10, -10);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-10, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#062a38';
  circle(ctx, 3, 0, 4);
  ctx.fill();
  ctx.restore();
  // Ring badge: what the current orbit pays.
  ctx.fillStyle = 'rgba(10,6,24,0.75)';
  ctx.fillRect(pos.x - 26, pos.y + 18, 52, 16);
  ctx.fillStyle = PALETTE.ship;
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(RINGS[world.ringIndex].label, pos.x, pos.y + 30);
}

function drawBolts(ctx, world) {
  ctx.strokeStyle = PALETTE.bolt;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const b of world.bolts) {
    ctx.beginPath();
    ctx.moveTo(b.x - b.vx * 0.02, b.y - b.vy * 0.02);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

function drawPopups(ctx, world) {
  if (world.screen === SCREEN_OVER) return; // the game-over panel says it all
  ctx.textAlign = 'center';
  ctx.font = 'bold 16px monospace';
  for (const p of world.popups) {
    ctx.globalAlpha = Math.min(1, p.life);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, Math.max(p.y, 104)); // never drift up over the HUD
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, world) {
  // Top bar.
  ctx.fillStyle = 'rgba(10,6,24,0.55)';
  ctx.fillRect(0, 0, FIELD.width, 64);
  // Lives / embers, top-left corner.
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.dim;
  ctx.font = 'bold 12px monospace';
  ctx.fillText('EMBERS', 18, 20);
  for (let i = 0; i < STAR.emberMax; i += 1) {
    const x = 26 + i * 26;
    const y = 42;
    ctx.fillStyle = i < world.embers ? PALETTE.starCore : 'rgba(155,147,194,0.3)';
    ctx.beginPath();
    ctx.moveTo(x, y - 8);
    ctx.quadraticCurveTo(x + 8, y + 2, x, y + 9);
    ctx.quadraticCurveTo(x - 8, y + 2, x, y - 8);
    ctx.fill();
  }
  // Score, top centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.dim;
  ctx.font = 'bold 12px monospace';
  ctx.fillText('SCORE', FIELD.width / 2, 20);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 30px monospace';
  ctx.fillText(String(world.score), FIELD.width / 2, 50);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = 'bold 12px monospace';
  ctx.fillText(`BEST ${world.best}`, FIELD.width / 2, 62 - 2);
  // Wave, top-right corner.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.dim;
  ctx.font = 'bold 12px monospace';
  ctx.fillText('WAVE', FIELD.width - 18, 20);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 30px monospace';
  ctx.fillText(String(world.wave), FIELD.width - 18, 50);
  // Combo meter under the score.
  if (world.combo > 1 && world.comboTimer > 0) {
    const w = 120;
    const frac = world.comboTimer / 2.5;
    ctx.fillStyle = 'rgba(155,147,194,0.35)';
    ctx.fillRect(FIELD.width / 2 - w / 2, 68, w, 5);
    ctx.fillStyle = '#7dff9e';
    ctx.fillRect(FIELD.width / 2 - w / 2, 68, w * frac, 5);
    ctx.fillStyle = '#7dff9e';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`COMBO x${world.combo}`, FIELD.width / 2, 86);
  }
  // Death reason, centre, while it lasts.
  if (world.messageTimer > 0 && world.screen === SCREEN_PLAY) {
    ctx.globalAlpha = Math.min(1, world.messageTimer);
    ctx.fillStyle = PALETTE.danger;
    ctx.font = 'bold 22px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(world.message, FIELD.width / 2, 130);
    ctx.globalAlpha = 1;
  }
}

function drawBanner(ctx, world) {
  if (world.waveState !== 'banner' || world.screen !== SCREEN_PLAY) return;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 44px monospace';
  ctx.fillText(`WAVE ${world.wave}`, FIELD.width / 2, FIELD.height / 2 - 130);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '16px monospace';
  ctx.fillText(
    world.wave === 1
      ? 'SNUFFERS ARE COMING FOR THE EMBER — SHOOT THEM DOWN'
      : 'HOLD THE RING — FASTER, MORE OF THEM',
    FIELD.width / 2,
    FIELD.height / 2 - 100,
  );
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(10,6,24,0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.starCore;
  ctx.font = 'bold 64px monospace';
  ctx.fillText('EMBER RING', FIELD.width / 2, 210);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '20px monospace';
  ctx.fillText('Keep the last ember burning.', FIELD.width / 2, 252);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '16px monospace';
  const lines = [
    'ARROWS / A D — orbit the ember    W S — change orbit ring',
    'MOUSE — aim    CLICK / SPACE — fire a spark-bolt',
    'Shoot the snuffers before they reach the ember.',
    'Catch golden sparks. Inner ring pays x3 — and hurts x3.',
    'Three embers. Lose them all and the light goes out.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, 310 + i * 28));
  const blink = Math.floor(world.time * 2) % 2 === 0;
  if (blink) {
    ctx.fillStyle = PALETTE.ok;
    ctx.font = 'bold 22px monospace';
    ctx.fillText('PRESS ENTER OR CLICK TO PLAY', FIELD.width / 2, 500);
  }
  if (world.best > 0) {
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '16px monospace';
    ctx.fillText(`BEST SCORE ${world.best}`, FIELD.width / 2, 540);
  }
}

function drawGameOver(ctx, world) {
  ctx.fillStyle = 'rgba(10,6,24,0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.danger;
  ctx.font = 'bold 52px monospace';
  ctx.fillText('THE EMBER DIED', FIELD.width / 2, 250);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '18px monospace';
  ctx.fillText(world.message || 'THE LIGHT WENT OUT', FIELD.width / 2, 292);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 22px monospace';
  ctx.fillText(`FINAL SCORE  ${world.score}`, FIELD.width / 2, 350);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '16px monospace';
  ctx.fillText(`BEST ${world.best}    •    WAVE ${world.wave}    •    SNUFFERS DOWN ${world.kills}`, FIELD.width / 2, 386);
  const blink = Math.floor(world.time * 2) % 2 === 0;
  if (blink) {
    ctx.fillStyle = PALETTE.ok;
    ctx.font = 'bold 22px monospace';
    ctx.fillText('PRESS R TO REIGNITE', FIELD.width / 2, 460);
  }
}

/** Draw one frame of `world` onto `ctx`. */
export function render(ctx, world) {
  ctx.save();
  if (world.shake > 0) {
    const m = world.shake * 14;
    ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
  }
  drawBackground(ctx, world.time);
  if (world.screen !== SCREEN_TITLE) drawRings(ctx, world.ringIndex);
  drawStar(ctx, world);
  drawSparks(ctx, world);
  for (const s of world.snuffers) drawSnuffer(ctx, world, s);
  drawBolts(ctx, world);
  if (world.screen !== SCREEN_TITLE) drawShip(ctx, world);
  drawPopups(ctx, world);
  drawHud(ctx, world);
  drawBanner(ctx, world);
  if (world.screen === SCREEN_TITLE) drawTitle(ctx, world);
  if (world.screen === SCREEN_OVER) drawGameOver(ctx, world);
  ctx.restore();
}
