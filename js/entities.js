/* =========================================================================
 * RED FRONT — Entities
 * Player tank, Soviet enemy tanks (grunt / heavy / elite), the wave Boss,
 * shells, supply crates and the particle / explosion FX system.
 * ====================================================================== */
(function (global) {
  'use strict';
  const C = global.CONFIG;
  const { PALETTE, FIELD, PLAYER, ENEMY, CRATE, SCORE } = C;
  const U = global.U;
  const { TAU, clamp, lerp, rand, roundRect } = U;

  /* ----------------------------------------------------------------- FX */
  class Particle {
    constructor(x, y, vx, vy, life, color, size, kind) {
      this.x = x; this.y = y; this.vx = vx; this.vy = vy;
      this.life = life; this.max = life; this.color = color;
      this.size = size; this.kind = kind || 'spark'; this.dead = false;
      this.rot = rand(0, TAU); this.vr = rand(-6, 6);
    }
    update(dt) {
      this.life -= dt;
      if (this.life <= 0) { this.dead = true; return; }
      this.x += this.vx * dt; this.y += this.vy * dt;
      this.rot += this.vr * dt;
      if (this.kind === 'smoke') { this.vx *= 0.94; this.vy *= 0.94; this.vy -= 12 * dt; }
      else if (this.kind === 'debris') { this.vy += 360 * dt; this.vx *= 0.99; }
      else { this.vx *= 0.90; this.vy *= 0.90; }
    }
    draw(ctx) {
      const t = clamp(this.life / this.max, 0, 1);
      ctx.save();
      if (this.kind === 'smoke') {
        ctx.globalAlpha = t * 0.5;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size * (1.6 - t), 0, TAU);
        ctx.fill();
      } else if (this.kind === 'ring') {
        ctx.globalAlpha = t * 0.8;
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 3 * t + 1;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size * (1 - t) + this.size * 0.2, 0, TAU);
        ctx.stroke();
      } else if (this.kind === 'debris') {
        ctx.globalAlpha = t;
        ctx.translate(this.x, this.y); ctx.rotate(this.rot);
        ctx.fillStyle = this.color;
        ctx.fillRect(-this.size / 2, -this.size / 2, this.size, this.size);
      } else {
        ctx.globalAlpha = t;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size * t + 0.5, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function explosion(game, x, y, scale, hue) {
    scale = scale || 1;
    const P = game.particles;
    // shockwave ring
    P.push(new Particle(x, y, 0, 0, 0.4, hue || '#ffd24a', 40 * scale, 'ring'));
    // fire core
    for (let i = 0; i < 14 * scale; i++) {
      const a = rand(0, TAU), s = rand(40, 220) * scale;
      P.push(new Particle(x, y, Math.cos(a) * s, Math.sin(a) * s,
        rand(0.25, 0.6), U.choice(['#fff1a0', '#ffae3a', '#ff6a20', hue || '#ff5020']),
        rand(2.5, 6) * scale, 'spark'));
    }
    // smoke
    for (let i = 0; i < 6 * scale; i++) {
      const a = rand(0, TAU), s = rand(10, 60) * scale;
      P.push(new Particle(x, y, Math.cos(a) * s, Math.sin(a) * s,
        rand(0.5, 1.1), U.choice(['#4a4438', '#2c2820', '#5a5448']),
        rand(6, 14) * scale, 'smoke'));
    }
    // debris
    for (let i = 0; i < 6 * scale; i++) {
      const a = rand(-Math.PI, 0), s = rand(80, 240) * scale;
      P.push(new Particle(x, y, Math.cos(a) * s, Math.sin(a) * s,
        rand(0.4, 0.9), '#1c1d18', rand(2, 5), 'debris'));
    }
  }

  /* ------------------------------------------------------------- Bullet */
  class Bullet {
    constructor(x, y, vx, vy, from, opts) {
      opts = opts || {};
      this.x = x; this.y = y; this.vx = vx; this.vy = vy;
      this.from = from;
      this.w = opts.w || (from === 'player' ? 5 : 7);
      this.h = opts.h || (from === 'player' ? 16 : 12);
      this.dmg = opts.dmg || 1;
      this.color = opts.color || (from === 'player' ? PALETTE.plasma : PALETTE.sovietLight);
      this.dead = false;
      this.trail = [];
    }
    update(dt) {
      this.trail.push(this.x, this.y);
      if (this.trail.length > 6) this.trail.splice(0, 2);
      this.x += this.vx * dt; this.y += this.vy * dt;
      if (this.y < -20 || this.y > FIELD.H + 20 || this.x < -20 || this.x > FIELD.W + 20)
        this.dead = true;
    }
    draw(ctx) {
      ctx.save();
      // tracer trail
      if (this.trail.length >= 4) {
        ctx.strokeStyle = this.color;
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = this.w * 0.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(this.trail[0], this.trail[1]);
        for (let i = 2; i < this.trail.length; i += 2) ctx.lineTo(this.trail[i], this.trail[i + 1]);
        ctx.lineTo(this.x, this.y);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.shadowColor = this.color;
      ctx.shadowBlur = 10;
      if (this.from === 'player') {
        const g = ctx.createLinearGradient(0, this.y - this.h / 2, 0, this.y + this.h / 2);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(1, this.color);
        ctx.fillStyle = g;
        roundRect(ctx, this.x - this.w / 2, this.y - this.h / 2, this.w, this.h, this.w / 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(this.x, this.y, this.w * 0.5, 0, TAU); ctx.fill();
        ctx.fillStyle = this.color;
        ctx.beginPath(); ctx.ellipse(this.x, this.y + 2, this.w * 0.5, this.h * 0.5, 0, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
  }

  /* -------------------------------------------------------------- Crate */
  const CRATE_TYPES = ['rapid', 'spread', 'shield', 'repair', 'ore', 'nuke', 'speed'];
  class Crate {
    constructor(x, y, type) {
      this.x = x; this.y = y;
      this.type = type || U.choice(CRATE_TYPES);
      this.w = CRATE.size; this.h = CRATE.size;
      this.spin = 0; this.bob = rand(0, TAU); this.dead = false;
      this.glow = global.Sprites.crateDefs[this.type].c;
    }
    update(dt) {
      this.y += CRATE.fallSpeed * dt;
      this.spin += dt * CRATE.spinSpeed;
      this.bob += dt * 4;
      if (this.y > FIELD.H + 30) this.dead = true;
    }
    draw(ctx) {
      const spr = global.Sprites.crates[this.type];
      const pulse = 0.5 + Math.sin(this.bob) * 0.5;
      ctx.save();
      ctx.translate(this.x, this.y + Math.sin(this.bob) * 2);
      // subtle ground glow only — the crate box must read as the hero shape
      ctx.globalAlpha = 0.16 * pulse;
      ctx.fillStyle = this.glow;
      ctx.beginPath(); ctx.arc(0, 4, this.w * 0.62, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.drawImage(spr, -spr.width / 2, -spr.height / 2);
      ctx.restore();
    }
  }

  /* -------------------------------------------------------------- Enemy */
  class Enemy {
    constructor(col, row, type) {
      this.col = col; this.row = row;
      this.type = type || 'grunt';
      this.w = ENEMY.w; this.h = ENEMY.h;
      this.hp = this.type === 'heavy' ? 3 : this.type === 'elite' ? 2 : 1;
      this.maxHp = this.hp;
      this.state = 'enter';   // enter -> formation -> diving -> returning
      this.t = 0;
      this.fireTimer = rand(0.5, 3);
      this.muzzle = 0;
      this.dead = false;
      this.diveDir = 1;
      this.diveX0 = 0;
      this.spr = global.Sprites[this.type] || global.Sprites.grunt;
      // entry animation start position (sweeps in from side/top)
      this.x = -60; this.y = -60;
      this.scoreVal = this.type === 'heavy' ? SCORE.heavy : this.type === 'elite' ? SCORE.elite : SCORE.grunt;
    }
    home(game) {
      const f = game.formation;
      return {
        x: f.x + (this.col - (ENEMY.formationCols - 1) / 2) * ENEMY.gapX,
        y: f.y + this.row * ENEMY.gapY,
      };
    }
    update(dt, game) {
      this.t += dt;
      if (this.muzzle > 0) this.muzzle -= dt;
      const h = this.home(game);

      if (this.state === 'enter') {
        // ease toward home slot
        this.x = lerp(this.x, h.x, clamp(dt * 4, 0, 1));
        this.y = lerp(this.y, h.y, clamp(dt * 4, 0, 1));
        if (U.dist2(this.x, this.y, h.x, h.y) < 16) this.state = 'formation';
      } else if (this.state === 'formation') {
        this.x = h.x; this.y = h.y;
        // decide to dive
        const aggro = ENEMY.diveChanceBase * (1 + game.wave * 0.18) * game.diveScale;
        if (game.canDive() && Math.random() < aggro) {
          this.state = 'diving'; this.t = 0;
          this.diveX0 = this.x;
          this.diveDir = game.player.x > this.x ? 1 : -1;
          this.targetX = game.player.x;
          game.diving++;
        }
        // formation fire
        this.fireTimer -= dt;
        if (this.fireTimer <= 0) {
          this.fireTimer = rand(2.2, 5.5);
          if (Math.random() < ENEMY.fireChanceBase * 600 * game.diveScale) this.shoot(game);
        }
      } else if (this.state === 'diving') {
        const speed = 150 + game.wave * 8;
        this.y += speed * dt;
        // curved sweep + homing drift toward player x
        this.x += Math.sin(this.t * 3) * 90 * dt * this.diveDir;
        this.x += clamp(game.player.x - this.x, -120, 120) * 0.6 * dt;
        this.x = clamp(this.x, 20, FIELD.W - 20);
        // fire while strafing
        this.fireTimer -= dt;
        if (this.fireTimer <= 0) { this.fireTimer = rand(0.5, 1.1); this.shoot(game); }
        if (this.y > FIELD.H + 30) {
          this.y = -40; this.x = clamp(h.x + rand(-40, 40), 20, FIELD.W - 20);
          this.state = 'returning';
          game.diving = Math.max(0, game.diving - 1);
        }
      } else if (this.state === 'returning') {
        this.x = lerp(this.x, h.x, clamp(dt * 2.5, 0, 1));
        this.y = lerp(this.y, h.y, clamp(dt * 2.5, 0, 1));
        if (U.dist2(this.x, this.y, h.x, h.y) < 20) this.state = 'formation';
      }
    }
    shoot(game) {
      this.muzzle = 0.08;
      const ang = this.state === 'diving'
        ? Math.atan2(game.player.y - this.y, game.player.x - this.x)
        : Math.PI / 2;
      const sp = ENEMY.bulletSpeed + game.wave * 6;
      game.enemyBullets.push(new Bullet(
        this.x, this.y + this.h * 0.4,
        Math.cos(ang) * sp, Math.sin(ang) * sp, 'enemy',
        { color: this.type === 'elite' ? '#d080ff' : PALETTE.sovietLight }
      ));
    }
    damage(n, game) {
      this.hp -= n;
      if (this.hp <= 0) { this.die(game); return true; }
      // hit spark
      for (let i = 0; i < 4; i++) {
        const a = rand(0, TAU);
        game.particles.push(new Particle(this.x, this.y, Math.cos(a) * 60, Math.sin(a) * 60, 0.2, '#ffd24a', 2.5, 'spark'));
      }
      return false;
    }
    die(game) {
      this.dead = true;
      const sc = this.type === 'grunt' ? 1 : this.type === 'heavy' ? 1.4 : 1.6;
      explosion(game, this.x, this.y, sc, this.type === 'elite' ? '#d060ff' : '#ff6a20');
      game.addScore(this.scoreVal, this.x, this.y);
      if (this.state !== 'formation') game.diving = Math.max(0, game.diving - 1);
      if (Math.random() < CRATE.dropChance) game.crates.push(new Crate(this.x, this.y));
    }
    draw(ctx) {
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(Math.PI); // face downward
      // damage tint flash handled by hp ratio
      ctx.drawImage(this.spr, -this.spr.width / 2, -this.spr.height / 2);
      ctx.restore();
      // muzzle flash (in world space, below tank)
      if (this.muzzle > 0) drawMuzzle(ctx, this.x, this.y + this.h * 0.55, this.muzzle, '#ffce6a', -1);
      // damage smoke for heavies
      if (this.maxHp > 1 && this.hp < this.maxHp && Math.random() < 0.3) {
        // (light; main feedback is spark on hit)
      }
    }
  }

  function drawMuzzle(ctx, x, y, t, color, dir) {
    const a = clamp(t / 0.08, 0, 1);
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = a;
    ctx.shadowColor = color; ctx.shadowBlur = 12;
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 14 * a);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.5, color);
    g.addColorStop(1, 'rgba(255,150,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 14 * a, 0, TAU); ctx.fill();
    // flash spikes
    ctx.fillStyle = color;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(TAU / 4);
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(2.5, 16 * a * dir); ctx.lineTo(-2.5, 16 * a * dir);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  /* --------------------------------------------------------------- Boss */
  class Boss {
    constructor(game) {
      this.type = 'boss';
      this.w = 150; this.h = 110;
      this.x = FIELD.W / 2; this.y = -90;
      this.maxHp = 60 + game.wave * 14;
      this.hp = this.maxHp;
      this.state = 'enter';
      this.t = 0; this.fireTimer = 1.2; this.sweepFire = 0;
      this.muzzle = 0; this.dead = false; this.dir = 1;
      this.spr = global.Sprites.boss;
      this.hitFlash = 0;
    }
    update(dt, game) {
      this.t += dt;
      if (this.muzzle > 0) this.muzzle -= dt;
      if (this.hitFlash > 0) this.hitFlash -= dt;
      if (this.state === 'enter') {
        this.y = lerp(this.y, 130, clamp(dt * 2, 0, 1));
        if (this.y > 125) this.state = 'fight';
      } else {
        this.x += this.dir * (70 + game.wave * 4) * dt;
        if (this.x > FIELD.W - 95) { this.x = FIELD.W - 95; this.dir = -1; }
        if (this.x < 95) { this.x = 95; this.dir = 1; }
        this.y = 130 + Math.sin(this.t * 1.4) * 22;
        // weapon patterns
        this.fireTimer -= dt;
        if (this.fireTimer <= 0) {
          const hpRatio = this.hp / this.maxHp;
          if (hpRatio < 0.5) { this.spray(game, 7, 0.9); this.fireTimer = 1.4; }
          else { this.spray(game, 5, 0.6); this.fireTimer = 1.8; }
          this.aimed(game);
          this.muzzle = 0.1;
        }
      }
    }
    spray(game, n, spread) {
      const sp = 210;
      for (let i = 0; i < n; i++) {
        const a = Math.PI / 2 + lerp(-spread, spread, n === 1 ? 0.5 : i / (n - 1));
        game.enemyBullets.push(new Bullet(this.x, this.y + 40,
          Math.cos(a) * sp, Math.sin(a) * sp, 'enemy', { color: '#ff7a3a', w: 8, h: 14 }));
      }
    }
    aimed(game) {
      const ang = Math.atan2(game.player.y - this.y, game.player.x - this.x);
      const sp = 300;
      [-18, 18].forEach((off) => {
        game.enemyBullets.push(new Bullet(this.x + off, this.y + 40,
          Math.cos(ang) * sp, Math.sin(ang) * sp, 'enemy', { color: '#ffd23a', w: 7, h: 14 }));
      });
    }
    damage(n, game) {
      this.hp -= n; this.hitFlash = 0.08;
      if (this.hp <= 0) { this.die(game); return true; }
      if (Math.random() < 0.5) {
        const a = rand(0, TAU);
        game.particles.push(new Particle(this.x + rand(-40, 40), this.y + rand(-30, 30),
          Math.cos(a) * 50, Math.sin(a) * 50, 0.25, '#ffd24a', 3, 'spark'));
      }
      return false;
    }
    die(game) {
      this.dead = true;
      explosion(game, this.x, this.y, 3, '#ff7a20');
      for (let i = 0; i < 8; i++) {
        const ex = this.x + rand(-60, 60), ey = this.y + rand(-40, 40);
        game.bossDeathBursts.push({ x: ex, y: ey, delay: i * 0.09 });
      }
      game.addScore(SCORE.boss, this.x, this.y);
      for (let i = 0; i < 3; i++) game.crates.push(new Crate(this.x + rand(-50, 50), this.y, U.choice(['ore', 'repair', 'nuke'])));
    }
    draw(ctx) {
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(Math.PI);
      if (this.hitFlash > 0) { ctx.globalAlpha = 1; }
      ctx.drawImage(this.spr, -this.spr.width / 2, -this.spr.height / 2);
      ctx.restore();
      if (this.hitFlash > 0) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = this.hitFlash / 0.08 * 0.6;
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.ellipse(this.x, this.y, this.w * 0.5, this.h * 0.5, 0, 0, TAU); ctx.fill();
        ctx.restore();
      }
      if (this.muzzle > 0) drawMuzzle(ctx, this.x, this.y + 44, this.muzzle, '#ff9a3a', -1);
    }
  }

  /* ------------------------------------------------------------- Player */
  class Player {
    constructor() {
      this.w = PLAYER.w; this.h = PLAYER.h;
      this.x = FIELD.W / 2; this.y = PLAYER.spawnY;
      this.lives = PLAYER.startLives;
      this.fireTimer = 0;
      this.invuln = PLAYER.invulnAfterHit; // brief spawn protection
      this.muzzle = 0;
      this.dead = false;
      this.tilt = 0;
      this.pow = { rapid: 0, spread: 0, shield: 0, speed: 0 };
      this.spr = global.Sprites.player;
      this.engine = 0;
    }
    hasShield() { return this.pow.shield > 0; }
    update(dt, game) {
      const I = global.Input;
      if (this.muzzle > 0) this.muzzle -= dt;
      if (this.invuln > 0) this.invuln -= dt;
      this.engine += dt * 12;
      for (const k in this.pow) if (this.pow[k] > 0) this.pow[k] -= dt;

      const speed = PLAYER.speed * (this.pow.speed > 0 ? 1.5 : 1);
      let mx = 0, my = 0;
      if (I.isDown('left')) mx -= 1;
      if (I.isDown('right')) mx += 1;
      if (I.isDown('up')) my -= 1;
      if (I.isDown('down')) my += 1;
      if (mx && my) { mx *= 0.7071; my *= 0.7071; }
      this.x += mx * speed * dt;
      this.y += my * speed * dt;
      this.tilt = lerp(this.tilt, mx * 0.18, clamp(dt * 8, 0, 1));
      this.x = clamp(this.x, this.w / 2, FIELD.W - this.w / 2);
      this.y = clamp(this.y, FIELD.H * 0.45, FIELD.H - this.h * 0.6);

      // firing
      this.fireTimer -= dt;
      const cd = PLAYER.fireCooldown * (this.pow.rapid > 0 ? 0.45 : 1);
      if (I.isDown('fire') && this.fireTimer <= 0) {
        this.shoot(game); this.fireTimer = cd;
      }
    }
    shoot(game) {
      this.muzzle = 0.07;
      const sp = PLAYER.bulletSpeed;
      const mk = (dx, ang) => game.playerBullets.push(
        new Bullet(this.x + dx, this.y - this.h * 0.5,
          Math.sin(ang) * sp, -Math.cos(ang) * sp, 'player', { color: PALETTE.plasma }));
      if (this.pow.spread > 0) {
        mk(0, 0); mk(0, -0.22); mk(0, 0.22); mk(-10, -0.05); mk(10, 0.05);
      } else {
        mk(-7, 0); mk(7, 0);
      }
      game.shake(2);
      if (game.sfx) game.sfx('shoot');
    }
    pickup(type, game) {
      const D = C.POWERUP_DURATION;
      switch (type) {
        case 'repair':
          this.lives = Math.min(PLAYER.maxLives, this.lives + 1); break;
        case 'ore':
          game.addScore(SCORE.oreCrate, this.x, this.y - 30); break;
        case 'nuke':
          game.nuke(); break;
        case 'shield': this.pow.shield = D.shield; break;
        case 'rapid': this.pow.rapid = D.rapid; break;
        case 'spread': this.pow.spread = D.spread; break;
        case 'speed': this.pow.speed = D.speed; break;
      }
      game.flashPickup(type);
      if (game.sfx) game.sfx('pickup');
    }
    hit(game) {
      if (this.invuln > 0 || this.hasShield()) return false;
      this.lives--;
      this.invuln = PLAYER.invulnAfterHit;
      explosion(game, this.x, this.y, 1.6, '#9ad24a');
      game.shake(14);
      if (game.sfx) game.sfx('hit');
      if (this.lives < 0) { this.dead = true; }
      return true;
    }
    draw(ctx) {
      const blink = this.invuln > 0 && !this.hasShield() && Math.floor(this.invuln * 12) % 2 === 0;
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.tilt);
      if (blink) ctx.globalAlpha = 0.4;
      ctx.drawImage(this.spr, -this.spr.width / 2, -this.spr.height / 2);
      ctx.restore();

      // muzzle flashes at barrel tips
      if (this.muzzle > 0) {
        if (this.pow.spread > 0) drawMuzzle(ctx, this.x, this.y - this.h * 0.62, this.muzzle, PALETTE.plasma, 1);
        else { drawMuzzle(ctx, this.x - 7, this.y - this.h * 0.6, this.muzzle, PALETTE.plasma, 1);
               drawMuzzle(ctx, this.x + 7, this.y - this.h * 0.6, this.muzzle, PALETTE.plasma, 1); }
      }

      // Iron-Curtain shield: a thin energy RING (no fill) so the tank stays
      // fully visible inside it (director note #1).
      if (this.hasShield()) {
        const pulse = 0.6 + Math.sin(this.engine * 1.6) * 0.25;
        const R = this.w * 0.92;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.shadowColor = '#46e8c0'; ctx.shadowBlur = 14;
        // outer faint ring
        ctx.strokeStyle = `rgba(70,232,192,${0.28 * pulse})`;
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(this.x, this.y, R + 2, 0, TAU); ctx.stroke();
        // bright crisp ring
        ctx.strokeStyle = `rgba(150,255,230,${0.85 * pulse})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(this.x, this.y, R, 0, TAU); ctx.stroke();
        // orbiting field nodes
        ctx.fillStyle = '#bdfff0';
        for (let i = 0; i < 4; i++) {
          const a = this.engine * 1.2 + i * (TAU / 4);
          ctx.beginPath(); ctx.arc(this.x + Math.cos(a) * R, this.y + Math.sin(a) * R, 1.6, 0, TAU); ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  global.Entities = { Particle, Bullet, Crate, Enemy, Boss, Player, explosion, CRATE_TYPES };
})(typeof window !== 'undefined' ? window : globalThis);
