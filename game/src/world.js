// EMBER RING — the simulation. Pure game logic: no drawing, no audio calls
// beyond the sfx hooks, no DOM. It steps in fixed slices so a staged
// screenshot replays exactly the same game from the same seed.
import { CENTER, FIELD, RINGS, SCORE, SHIP, SNUFFER, SPARK, STAR, WAVES } from './config.js';
import { makeRng, range, pick } from './random.js';
import { sfx } from './audio.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

export const KIND_SNUFFER = 'snuffer';
export const KIND_SPLITTER = 'splitter';
export const KIND_WEAVER = 'weaver';

const TAU = Math.PI * 2;

function polarToXY(theta, r) {
  return { x: CENTER.x + Math.cos(theta) * r, y: CENTER.y + Math.sin(theta) * r };
}

function makeSnuffer(rng, wave, forcedKind) {
  const theta = rng() * TAU;
  const speed = Math.min(
    SNUFFER.maxSpeed,
    SNUFFER.baseSpeed + wave * SNUFFER.speedPerWave + range(rng, -8, 14),
  );
  let kind = forcedKind;
  if (!kind) {
    kind = KIND_SNUFFER;
    const roll = rng();
    if (wave >= WAVES.weaverFromWave && roll < 0.22) kind = KIND_WEAVER;
    else if (wave >= WAVES.splitterFromWave && roll < 0.45) kind = KIND_SPLITTER;
  }
  return {
    kind,
    theta,
    r: 430 + range(rng, 0, 50), // just beyond the outer ring, already on screen
    speed,
    drift: range(rng, -0.22, 0.22),
    phase: range(rng, 0, TAU),
    radius: SNUFFER.radius,
    hp: 1,
    flash: 0,
  };
}

function makeSpark(rng) {
  return { theta: rng() * TAU, r: STAR.radius + 14, life: 14 };
}

export class World {
  constructor(seed = 1) {
    this.seed = seed;
    this.best = 0;
    this.reset(seed);
  }

  reset(seed = this.seed) {
    this.seed = seed;
    this.rng = makeRng(seed);
    this.screen = SCREEN_TITLE;
    this.time = 0;
    this.score = 0;
    this.wave = 1;
    this.embers = STAR.emberMax;
    this.combo = 0;
    this.comboTimer = 0;
    this.ringIndex = 1;
    this.ringSwitchTimer = 0;
    this.ship = { theta: -Math.PI / 2, radius: RINGS[1].radius, cooldown: 0, invuln: 0 };
    this.bolts = [];
    this.snuffers = [];
    this.sparks = [];
    this.popups = [];
    this.spawnQueue = 0;
    this.spawnTimer = 0;
    this.sparkTimer = 1;
    this.bannerTimer = 0;
    this.waveState = 'banner';
    this.message = '';
    this.messageTimer = 0;
    this.shake = 0;
    this.starPulse = 0;
    this.kills = 0;
    this.shotsFired = 0;
  }

  startGame() {
    this.reset(this.seed);
    this.screen = SCREEN_PLAY;
    this.beginWave();
  }

  beginWave() {
    this.waveState = 'banner';
    this.bannerTimer = WAVES.bannerSeconds;
    this.spawnQueue = WAVES.baseCount + this.wave * WAVES.countPerWave;
    this.spawnTimer = 0.6;
  }

  ringMult() {
    return RINGS[this.ringIndex].mult;
  }

  shipPos() {
    return polarToXY(this.ship.theta, this.ship.radius);
  }

  addPopup(x, y, text, color) {
    this.popups.push({ x, y, text, color, life: 1.1 });
  }

  loseEmber(reason) {
    this.embers -= 1;
    this.combo = 0;
    this.comboTimer = 0;
    this.message = reason;
    this.messageTimer = 2.2;
    this.shake = 0.5;
    sfx.hurt();
    if (this.embers <= 0) {
      this.screen = SCREEN_OVER;
      if (this.score > this.best) this.best = this.score;
      sfx.gameOver();
    }
  }

  fireBolt(aimX, aimY) {
    if (this.ship.cooldown > 0) return;
    const pos = this.shipPos();
    const dx = aimX - pos.x;
    const dy = aimY - pos.y;
    const len = Math.hypot(dx, dy) || 1;
    this.bolts.push({
      x: pos.x + (dx / len) * 20,
      y: pos.y + (dy / len) * 20,
      vx: (dx / len) * SHIP.boltSpeed,
      vy: (dy / len) * SHIP.boltSpeed,
      life: SHIP.boltLife,
    });
    this.ship.cooldown = SHIP.fireCooldown;
    this.shotsFired += 1;
    sfx.shoot();
  }

  killSnuffer(index, award) {
    const s = this.snuffers[index];
    const pos = polarToXY(s.theta, s.r);
    this.snuffers.splice(index, 1);
    if (award) {
      this.combo = this.comboTimer > 0 ? Math.min(this.combo + 1, SCORE.comboMax) : 1;
      this.comboTimer = SCORE.comboWindow;
      const points = SCORE.kill * this.ringMult() * this.combo;
      this.score += points;
      this.kills += 1;
      this.addPopup(pos.x, pos.y - 10, `+${points}`, '#7dff9e');
    }
    sfx.kill();
    if (s.kind === KIND_SPLITTER) {
      for (let i = 0; i < 2; i += 1) {
        this.snuffers.push({
          kind: KIND_SNUFFER,
          theta: s.theta + (i === 0 ? 0.12 : -0.12),
          r: s.r,
          speed: s.speed * 1.25,
          drift: s.drift + (i === 0 ? 0.3 : -0.3),
          phase: s.phase,
          radius: SNUFFER.smallRadius,
          hp: 1,
          flash: 0,
        });
      }
    }
  }

  /** Advance the simulation by dt seconds. `input` is {turn, ring, fire, aimX, aimY}. */
  step(dt, input) {
    this.time += dt;
    this.aimX = input.aimX;
    this.aimY = input.aimY;
    this.starPulse = (Math.sin(this.time * 2.2) + 1) / 2;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt);
    if (this.messageTimer > 0) this.messageTimer -= dt;
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    for (let i = this.popups.length - 1; i >= 0; i -= 1) {
      this.popups[i].life -= dt;
      this.popups[i].y -= 26 * dt;
      if (this.popups[i].life <= 0) this.popups.splice(i, 1);
    }
    if (this.screen !== SCREEN_PLAY) return;

    // --- ship ---
    const ship = this.ship;
    ship.theta = (ship.theta + input.turn * SHIP.turnSpeed * dt + TAU) % TAU;
    if (ship.cooldown > 0) ship.cooldown -= dt;
    if (ship.invuln > 0) ship.invuln -= dt;
    if (this.ringSwitchTimer > 0) this.ringSwitchTimer -= dt;
    if (input.ring !== 0 && this.ringSwitchTimer <= 0) {
      const next = Math.min(2, Math.max(0, this.ringIndex + input.ring));
      if (next !== this.ringIndex) {
        this.ringIndex = next;
        this.ringSwitchTimer = 0.28;
        sfx.ring();
      }
    }
    const targetRadius = RINGS[this.ringIndex].radius;
    ship.radius += (targetRadius - ship.radius) * Math.min(1, SHIP.ringLerp * dt);
    if (input.fire) this.fireBolt(input.aimX, input.aimY);

    // --- wave flow ---
    if (this.waveState === 'banner') {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.waveState = 'fight';
    } else if (this.waveState === 'fight') {
      if (this.spawnQueue > 0) {
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0) {
          this.snuffers.push(makeSnuffer(this.rng, this.wave));
          this.spawnQueue -= 1;
          const interval = Math.max(
            WAVES.spawnIntervalMin,
            WAVES.spawnIntervalStart - this.wave * WAVES.spawnIntervalPerWave,
          );
          this.spawnTimer = interval * range(this.rng, 0.7, 1.3);
        }
      } else if (this.snuffers.length === 0) {
        const bonus = SCORE.waveClear * this.wave;
        this.score += bonus;
        this.addPopup(CENTER.x, 108, `WAVE ${this.wave} CLEAR  +${bonus}`, '#ffd34d');
        sfx.waveClear();
        this.wave += 1;
        this.beginWave();
      }
    }

    // --- sparks drift out of the ember ---
    this.sparkTimer -= dt;
    if (this.sparkTimer <= 0 && this.sparks.length < SPARK.maxAlive) {
      this.sparks.push(makeSpark(this.rng));
      this.sparkTimer = SPARK.spawnEvery * range(this.rng, 0.8, 1.2);
    }
    for (let i = this.sparks.length - 1; i >= 0; i -= 1) {
      const sp = this.sparks[i];
      sp.r += SPARK.driftSpeed * dt;
      sp.life -= dt;
      if (sp.r > 430 || sp.life <= 0) this.sparks.splice(i, 1);
    }

    // --- bolts ---
    for (let i = this.bolts.length - 1; i >= 0; i -= 1) {
      const b = this.bolts[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < -20 || b.x > FIELD.width + 20 || b.y < -20 || b.y > FIELD.height + 20) {
        this.bolts.splice(i, 1);
      }
    }

    // --- snuffers spiral in ---
    const shipPos = this.shipPos();
    for (let i = this.snuffers.length - 1; i >= 0; i -= 1) {
      const s = this.snuffers[i];
      if (s.flash > 0) s.flash -= dt;
      s.r -= s.speed * dt;
      s.theta += s.drift * dt;
      if (s.kind === KIND_WEAVER) s.theta += Math.sin(this.time * 3 + s.phase) * 0.9 * dt;
      const pos = polarToXY(s.theta, s.r);
      // Reached the ember: it snuffs one ember out.
      if (s.r < STAR.radius + s.radius * 0.4) {
        this.snuffers.splice(i, 1);
        this.addPopup(CENTER.x, CENTER.y - 70, 'EMBER SNUFFED!', '#ff4d5e');
        this.loseEmber('A SNUFFER REACHED THE EMBER');
        if (this.screen !== SCREEN_PLAY) return;
        continue;
      }
      // Hit the ship.
      if (ship.invuln <= 0) {
        const d = Math.hypot(pos.x - shipPos.x, pos.y - shipPos.y);
        if (d < s.radius + SHIP.radius) {
          this.snuffers.splice(i, 1);
          this.addPopup(shipPos.x, shipPos.y - 18, 'SHIP SHATTERED!', '#ff4d5e');
          ship.invuln = SHIP.invulnerableSeconds;
          ship.radius = RINGS[2].radius;
          this.ringIndex = 2;
          this.loseEmber('YOUR SHIP WAS SHATTERED');
          if (this.screen !== SCREEN_PLAY) return;
        }
      }
    }

    // --- bolt hits ---
    for (let i = this.bolts.length - 1; i >= 0; i -= 1) {
      const b = this.bolts[i];
      let hit = false;
      for (let j = this.snuffers.length - 1; j >= 0; j -= 1) {
        const s = this.snuffers[j];
        const pos = polarToXY(s.theta, s.r);
        if (Math.hypot(b.x - pos.x, b.y - pos.y) < s.radius + 6) {
          this.killSnuffer(j, true);
          hit = true;
          break;
        }
      }
      if (hit) this.bolts.splice(i, 1);
    }

    // --- spark pickup ---
    for (let i = this.sparks.length - 1; i >= 0; i -= 1) {
      const sp = this.sparks[i];
      const pos = polarToXY(sp.theta, sp.r);
      if (Math.hypot(pos.x - shipPos.x, pos.y - shipPos.y) < SPARK.collectRadius) {
        const points = SCORE.spark * this.ringMult();
        this.score += points;
        this.addPopup(pos.x, pos.y - 8, `+${points}`, '#ffd34d');
        this.sparks.splice(i, 1);
        sfx.spark();
      }
    }
  }
}
