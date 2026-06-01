/* =========================================================================
 * RED FRONT — Game engine
 * State machine, wave director, collisions, scoring, screen-shake, the
 * Iron-Curtain nuke, HUD + radar, and the deterministic screenshot scenes.
 * ====================================================================== */
(function (global) {
  'use strict';
  const C = global.CONFIG;
  const { PALETTE, FIELD, ENEMY, SCORE } = C;
  const U = global.U;
  const { clamp, rand, lerp } = U;
  const E = global.Entities;

  const STATE = { TITLE: 'title', INTRO: 'intro', PLAY: 'play', PAUSE: 'pause', OVER: 'over' };

  class Game {
    constructor(canvas, opts) {
      opts = opts || {};
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.dom = opts.dom || {};
      this.snapshot = !!opts.snapshot;
      global.Sprites.build();
      this.world = new global.World(20260601);
      this.audio = new Audio0();
      this.sfx = (n) => this.audio.play(n);
      this.hiscore = this._loadHi();
      this.reset();
      this.state = STATE.TITLE;
      this._raf = 0;
      this._last = 0;
    }

    reset() {
      this.player = new E.Player();
      this.enemies = [];
      this.boss = null;
      this.playerBullets = [];
      this.enemyBullets = [];
      this.crates = [];
      this.particles = [];
      this.popups = [];
      this.bossDeathBursts = [];
      this.formation = { x: FIELD.W / 2, y: ENEMY.marginTop, t: 0 };
      this.score = 0;
      this.wave = 0;
      this.credits = 1500;
      this.diving = 0;
      this.diveScale = 1;
      this.shakeAmt = 0;
      this.shakeT = 0;
      this.flash = 0;
      this.flashColor = '#fff';
      this.bannerT = 0;
      this.waveClearT = 0;
      this.time = 0;
    }

    /* --------------------------------------------------------- lifecycle */
    start() {
      if (this.snapshot) return;          // snapshot mode steps manually
      this._last = performance.now();
      const loop = (ts) => {
        this._raf = requestAnimationFrame(loop);
        let dt = (ts - this._last) / 1000;
        this._last = ts;
        dt = clamp(dt, 0, 0.05);
        this.step(dt);
        this.render();
      };
      this._raf = requestAnimationFrame(loop);
    }

    startGame() {
      this.reset();
      this.audio.resume();
      this.startWave(1);
      this._setScreen(STATE.PLAY);
      this._hideOverlays();
    }

    startWave(n) {
      this.wave = n;
      this.diving = 0;
      this.diveScale = 1 + (n - 1) * 0.08;
      this.formation = { x: FIELD.W / 2, y: ENEMY.marginTop, t: 0 };
      this.enemies = [];
      this.boss = null;
      if (n % 4 === 0) {
        this.boss = new E.Boss(this);
        this._banner('WARNING', `BOSS — HEAVY ARMOR DIVISION`, PALETTE.warning);
      } else {
        this._spawnFormation(n);
        this._banner(`WAVE ${n}`, 'SOVIET ARMOR INCOMING', PALETTE.amber);
      }
      this.state = STATE.PLAY;
      this.bannerT = this.snapshot ? 0 : 2.2;
    }

    _spawnFormation(n) {
      const rows = Math.min(ENEMY.formationRows, 3 + Math.floor(n / 2));
      const cols = ENEMY.formationCols;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          // stagger spawn so they sweep in nicely
          let type = 'grunt';
          if (r === 0 && (c % 3 === 0)) type = 'heavy';
          if (n >= 3 && r === 0 && c === Math.floor(cols / 2)) type = 'elite';
          const e = new E.Enemy(c, r, type);
          // entry origin alternates sides
          if (c % 2 === 0) { e.x = -40 - c * 8; e.y = 40 + r * 10; }
          else { e.x = FIELD.W + 40 + c * 8; e.y = 40 + r * 10; }
          this.enemies.push(e);
        }
      }
    }

    canDive() {
      const cap = 2 + Math.floor(this.wave / 2);
      return this.diving < cap;
    }

    /* ------------------------------------------------------------- step */
    step(dt) {
      this.time += dt;
      const I = global.Input;
      // global controls
      if (I) {
        if (I.justPressed('pause') && (this.state === STATE.PLAY || this.state === STATE.PAUSE)) {
          this._togglePause();
        }
        if (I.justPressed('start')) {
          if (this.state === STATE.TITLE || this.state === STATE.OVER) this.startGame();
        }
      }

      if (this.state === STATE.PLAY) this._updatePlay(dt);
      this._updateFx(dt);
      if (I) I.endFrame();
      this._updateHUD();
    }

    _updatePlay(dt) {
      this.world.update(dt, 38);
      if (this.bannerT > 0) this.bannerT -= dt;

      this.formation.t += dt;
      this.formation.x = FIELD.W / 2 + Math.sin(this.formation.t * ENEMY.breatheSpeed) * ENEMY.breatheAmp;
      // slow descent pressure
      this.formation.y = clamp(this.formation.y + dt * (4 + this.wave * 0.6), ENEMY.marginTop, FIELD.H * 0.42);

      this.player.update(dt, this);

      for (const e of this.enemies) e.update(dt, this);
      if (this.boss) this.boss.update(dt, this);

      for (const b of this.playerBullets) b.update(dt);
      for (const b of this.enemyBullets) b.update(dt);
      for (const c of this.crates) c.update(dt);

      this._collisions();

      // cull dead
      this.enemies = this.enemies.filter((e) => !e.dead);
      this.playerBullets = this.playerBullets.filter((b) => !b.dead);
      this.enemyBullets = this.enemyBullets.filter((b) => !b.dead);
      this.crates = this.crates.filter((c) => !c.dead);
      if (this.boss && this.boss.dead) this.boss = null;

      // boss delayed death bursts
      for (const d of this.bossDeathBursts) {
        d.delay -= dt;
        if (d.delay <= 0) { E.explosion(this, d.x, d.y, 1.6, '#ff8a3a'); d.done = true; }
      }
      this.bossDeathBursts = this.bossDeathBursts.filter((d) => !d.done);

      // wave clear
      const cleared = this.enemies.length === 0 && !this.boss && this.bossDeathBursts.length === 0;
      if (cleared) {
        if (this.waveClearT === 0) {
          this.waveClearT = 2.0;
          this.addScore(SCORE.waveClear, FIELD.W / 2, FIELD.H / 2);
          this._banner('SECTOR CLEAR', '+1000  •  REGROUPING', PALETTE.radar);
        } else {
          this.waveClearT -= dt;
          if (this.waveClearT <= 0) { this.waveClearT = 0; this.startWave(this.wave + 1); }
        }
      }

      // death check
      if (this.player.dead) this._gameOver();
    }

    _collisions() {
      const P = this.player;
      // player bullets vs enemies / boss
      for (const b of this.playerBullets) {
        if (b.dead) continue;
        if (this.boss && !this.boss.dead && U.hit(b, this.boss)) {
          b.dead = true; this.boss.damage(b.dmg, this); continue;
        }
        for (const e of this.enemies) {
          if (e.dead) continue;
          if (U.hit(b, e)) { b.dead = true; e.damage(b.dmg, this); break; }
        }
      }
      // enemy bullets vs player
      if (P.invuln <= 0 || P.hasShield()) {
        for (const b of this.enemyBullets) {
          if (b.dead) continue;
          if (U.hit(b, P)) {
            if (P.hasShield()) {
              b.dead = true;
              for (let i = 0; i < 5; i++) { const a = rand(0, U.TAU);
                this.particles.push(new E.Particle(b.x, b.y, Math.cos(a) * 80, Math.sin(a) * 80, 0.2, '#46e8c0', 2.5, 'spark')); }
            } else { b.dead = true; P.hit(this); break; }
          }
        }
      }
      // enemies ramming player
      for (const e of this.enemies) {
        if (!e.dead && (e.state === 'diving') && U.hit(e, P)) {
          e.die(this); if (!P.hasShield()) P.hit(this);
        }
      }
      if (this.boss && !this.boss.dead && U.hit(this.boss, P) && P.invuln <= 0 && !P.hasShield()) P.hit(this);
      // crates vs player
      for (const c of this.crates) {
        if (!c.dead && U.hit(c, P)) { c.dead = true; P.pickup(c.type, this); }
      }
    }

    /* --------------------------------------------------------------- FX */
    _updateFx(dt) {
      for (const p of this.particles) p.update(dt);
      this.particles = this.particles.filter((p) => !p.dead);
      for (const s of this.popups) { s.life -= dt; s.y += s.vy * dt; s.vy *= 0.96; }
      this.popups = this.popups.filter((s) => s.life > 0);
      if (this.shakeT > 0) { this.shakeT -= dt; this.shakeAmt = lerp(this.shakeAmt, 0, clamp(dt * 6, 0, 1)); }
      if (this.flash > 0) this.flash -= dt * 2;
    }
    shake(amt) { this.shakeAmt = Math.max(this.shakeAmt, amt); this.shakeT = 0.4; }
    addScore(v, x, y) {
      this.score += v;
      this.credits += Math.floor(v / 10);
      if (this.score > this.hiscore) { this.hiscore = this.score; this._saveHi(); }
      if (x != null) this.popups.push({ x, y, text: '+' + v, life: 1.0, vy: -40, color: PALETTE.textGold });
    }
    nuke() {
      this.flash = 1.2; this.flashColor = '#ffd24a'; this.shake(20);
      for (const e of this.enemies) { e.die(this); }
      if (this.boss) this.boss.damage(40, this);
      this.enemyBullets.length = 0;
      this._banner('TACTICAL NUKE', 'SECTOR PURGED', PALETTE.warning);
      if (this.sfx) this.sfx('nuke');
    }
    flashPickup(type) {
      const labels = { rapid: 'RAPID FIRE', spread: 'SPREAD SHOT', shield: 'IRON CURTAIN',
        repair: 'FIELD REPAIR +1', ore: 'ORE +750', nuke: 'TACTICAL NUKE', speed: 'OVERDRIVE' };
      this.popups.push({ x: this.player.x, y: this.player.y - 40, text: labels[type] || type,
        life: 1.4, vy: -30, color: global.Sprites.crateDefs[type].c, big: true });
    }

    _gameOver() {
      this.state = STATE.OVER;
      this.flash = 0.6; this.flashColor = '#ff3020';
      if (this.dom.finalScore) this.dom.finalScore.textContent = this.score.toLocaleString();
      if (this.dom.finalWave) this.dom.finalWave.textContent = this.wave;
      if (this.dom.screenOver) this.dom.screenOver.classList.add('show');
      if (this.sfx) this.sfx('over');
    }

    /* ----------------------------------------------------------- render */
    render() {
      const ctx = this.ctx;
      ctx.save();
      // screen shake
      if (this.shakeAmt > 0.2) {
        ctx.translate(rand(-this.shakeAmt, this.shakeAmt), rand(-this.shakeAmt, this.shakeAmt));
      }
      this.world.drawBase(ctx);
      this.world.drawGrid(ctx);
      this.world.drawOre(ctx);

      // entities
      for (const c of this.crates) c.draw(ctx);
      for (const b of this.enemyBullets) b.draw(ctx);
      for (const e of this.enemies) e.draw(ctx);
      if (this.boss) this.boss.draw(ctx);
      if (this.state !== STATE.OVER || this.snapshot) this.player.draw(ctx);
      for (const b of this.playerBullets) b.draw(ctx);
      for (const p of this.particles) p.draw(ctx);

      this._drawPopups(ctx);
      this.world.drawOverlay(ctx);
      this._drawBanner(ctx);
      this._drawBossBar(ctx);
      ctx.restore();

      // full-screen flash
      if (this.flash > 0) {
        ctx.save();
        ctx.globalAlpha = clamp(this.flash, 0, 1) * 0.7;
        ctx.fillStyle = this.flashColor;
        ctx.fillRect(0, 0, FIELD.W, FIELD.H);
        ctx.restore();
      }
      this._drawRadar();
    }

    _drawPopups(ctx) {
      ctx.save();
      ctx.textAlign = 'center';
      for (const s of this.popups) {
        ctx.globalAlpha = clamp(s.life, 0, 1);
        ctx.font = (s.big ? '700 18px ' : '700 14px ') + 'Orbitron, monospace';
        ctx.fillStyle = s.color;
        ctx.shadowColor = '#000'; ctx.shadowBlur = 4;
        ctx.fillText(s.text, s.x, s.y);
      }
      ctx.restore();
    }

    _drawBanner(ctx) {
      if (this.bannerT <= 0 || !this._bannerData) return;
      const a = clamp(this.bannerT > 1.8 ? (2.2 - this.bannerT) / 0.4 : Math.min(1, this.bannerT / 0.6), 0, 1);
      const { title, sub, color } = this._bannerData;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.textAlign = 'center';
      const cy = FIELD.H * 0.36;
      // backing bar
      ctx.fillStyle = 'rgba(8,10,8,0.7)';
      ctx.fillRect(0, cy - 36, FIELD.W, 76);
      ctx.fillStyle = color;
      ctx.fillRect(0, cy - 36, FIELD.W, 3);
      ctx.fillRect(0, cy + 37, FIELD.W, 3);
      ctx.shadowColor = color; ctx.shadowBlur = 12;
      ctx.fillStyle = color;
      ctx.font = '800 30px Orbitron, monospace';
      ctx.fillText(title, FIELD.W / 2, cy);
      ctx.shadowBlur = 0;
      ctx.fillStyle = PALETTE.text;
      ctx.font = '600 14px Orbitron, monospace';
      ctx.fillText(sub, FIELD.W / 2, cy + 24);
      ctx.restore();
    }

    _drawBossBar(ctx) {
      if (!this.boss) return;
      const x = 44, w = FIELD.W - 88, ly = 16, by = 30, h = 13;
      const ratio = clamp(this.boss.hp / this.boss.maxHp, 0, 1);
      ctx.save();
      // label row (name left, % right — never clipped)
      ctx.font = '800 12px Orbitron, monospace';
      ctx.shadowColor = '#000'; ctx.shadowBlur = 4;
      ctx.textAlign = 'left'; ctx.fillStyle = '#ff7a5a';
      ctx.fillText('◣ SOVIET COMMANDER ◢', x, ly + 9);
      ctx.textAlign = 'right'; ctx.fillStyle = PALETTE.text;
      ctx.fillText(Math.ceil(ratio * 100) + '%', x + w, ly + 9);
      ctx.shadowBlur = 0;
      // frame backing
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      U.roundRect(ctx, x - 3, by - 3, w + 6, h + 6, 4); ctx.fill();
      // fill
      const g = ctx.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, '#7a1008'); g.addColorStop(0.5, '#ff3020'); g.addColorStop(1, '#ff9a3a');
      ctx.fillStyle = g;
      U.roundRect(ctx, x, by, Math.max(0, w * ratio), h, 3); ctx.fill();
      // top gloss
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      U.roundRect(ctx, x, by, Math.max(0, w * ratio), h * 0.42, { tl: 3, tr: 3, br: 0, bl: 0 }); ctx.fill();
      // segment ticks
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1;
      for (let i = 1; i < 10; i++) { const sx = x + (w * i) / 10; ctx.beginPath(); ctx.moveTo(sx, by); ctx.lineTo(sx, by + h); ctx.stroke(); }
      // brass frame
      ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 1.5;
      U.roundRect(ctx, x, by, w, h, 3); ctx.stroke();
      ctx.restore();
    }

    /* ----------------------------------------------------------- radar */
    _drawRadar() {
      const cv = this.dom.radar;
      if (!cv) return;
      const ctx = cv.getContext('2d');
      const W = cv.width, H = cv.height;
      ctx.clearRect(0, 0, W, H);
      // bg
      ctx.fillStyle = '#04140a';
      ctx.fillRect(0, 0, W, H);
      // grid
      ctx.strokeStyle = 'rgba(70,232,106,0.18)'; ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        ctx.beginPath(); ctx.moveTo((W / 4) * i, 0); ctx.lineTo((W / 4) * i, H); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, (H / 4) * i); ctx.lineTo(W, (H / 4) * i); ctx.stroke();
      }
      // sweep
      const ang = this.world.radarSweep % U.TAU;
      const cx = W / 2, cy = H / 2, R = Math.hypot(W, H);
      const grad = ctx.createConicGradient ? null : null;
      ctx.save();
      ctx.globalAlpha = 0.5;
      const sg = ctx.createRadialGradient(cx, cy, 0, cx, cy, R / 2);
      sg.addColorStop(0, 'rgba(70,232,106,0.5)'); sg.addColorStop(1, 'rgba(70,232,106,0)');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, R, ang - 0.4, ang); ctx.closePath(); ctx.fill();
      ctx.restore();
      // blips
      const sx = W / FIELD.W, sy = H / FIELD.H;
      const blip = (e, col) => { ctx.fillStyle = col; ctx.fillRect(e.x * sx - 1.5, e.y * sy - 1.5, 3, 3); };
      for (const e of this.enemies) blip(e, e.type === 'elite' ? '#d060ff' : '#ff5a44');
      if (this.boss) { ctx.fillStyle = '#ff3020'; ctx.fillRect(this.boss.x * sx - 4, this.boss.y * sy - 3, 8, 6); }
      for (const c of this.crates) blip(c, '#ffd23a');
      // player
      ctx.fillStyle = '#9af06a';
      ctx.fillRect(this.player.x * sx - 2, this.player.y * sy - 2, 4, 4);
      // frame glow
      ctx.strokeStyle = 'rgba(70,232,106,0.5)'; ctx.lineWidth = 1;
      ctx.strokeRect(0.5, 0.5, W - 1, H - 1);
    }

    /* ------------------------------------------------------------- HUD */
    _updateHUD() {
      const d = this.dom;
      if (d.score) d.score.textContent = this.score.toLocaleString();
      if (d.hiscore) d.hiscore.textContent = this.hiscore.toLocaleString();
      if (d.wave) d.wave.textContent = String(this.wave).padStart(2, '0');
      if (d.credits) d.credits.textContent = this.credits.toLocaleString();
      if (d.lives) this._renderLives(d.lives);
      if (d.powList) this._renderPowerups(d.powList);
    }
    _renderLives(el) {
      const n = Math.max(0, this.player.lives);
      if (el._n === n) return; el._n = n;
      el.innerHTML = '';
      for (let i = 0; i < n; i++) {
        const s = document.createElement('span');
        s.className = 'life'; s.textContent = '▲';
        el.appendChild(s);
      }
    }
    _renderPowerups(el) {
      const p = this.player.pow;
      const order = ['rapid', 'spread', 'shield', 'speed'];
      const labels = { rapid: 'RAPID', spread: 'SPRD', shield: 'IRON', speed: 'OVRD' };
      let html = '';
      for (const k of order) {
        if (p[k] > 0) {
          const c = global.Sprites.crateDefs[k].c;
          const secs = Math.ceil(p[k]);
          html += `<div class="pw" style="--pc:${c}"><span class="pw-k">${labels[k]}</span><span class="pw-t">${secs}s</span></div>`;
        }
      }
      if (!html) html = '<div class="pw-none">— NO UPGRADES —</div>';
      if (el._html !== html) { el._html = html; el.innerHTML = html; }
    }

    /* ------------------------------------------------------ misc / ui */
    _togglePause() {
      if (this.state === STATE.PLAY) { this.state = STATE.PAUSE; this.dom.screenPause && this.dom.screenPause.classList.add('show'); }
      else if (this.state === STATE.PAUSE) { this.state = STATE.PLAY; this.dom.screenPause && this.dom.screenPause.classList.remove('show'); }
    }
    _setScreen(s) { this.state = s; }
    _hideOverlays() {
      ['screenTitle', 'screenOver', 'screenPause'].forEach((k) => this.dom[k] && this.dom[k].classList.remove('show'));
    }
    _banner(title, sub, color) {
      this._bannerData = { title, sub, color };
      this.bannerT = 2.2;
    }
    _loadHi() { try { return parseInt(localStorage.getItem('redfront_hi') || '0', 10) || 0; } catch (e) { return 0; } }
    _saveHi() { try { localStorage.setItem('redfront_hi', String(this.hiscore)); } catch (e) {} }

    /* ============================================================
     * Deterministic SCENES for screenshot-based visual review.
     * Math.random is seeded so layouts are stable across runs.
     * ========================================================== */
    setupScene(name) {
      const rng = U.makeRng(0xC0FFEE);
      const realRandom = Math.random;
      Math.random = rng;
      try { this._buildScene(name); }
      finally { Math.random = realRandom; }
    }

    _stepN(n, dt) {
      const rng = U.makeRng(0xBEEF);
      const real = Math.random; Math.random = rng;
      try { for (let i = 0; i < n; i++) this._updatePlay(dt); }
      finally { Math.random = real; }
    }

    _buildScene(name) {
      this.reset();
      this._hideOverlays();
      this.state = STATE.PLAY;
      this.bannerT = 0;

      const addEnemyBullets = (k) => {
        for (let i = 0; i < k; i++) {
          const e = U.choice(this.enemies);
          if (e) this.enemyBullets.push(new E.Bullet(e.x, e.y + 16, rand(-40, 40), 180, 'enemy', { color: PALETTE.sovietLight }));
        }
      };

      switch (name) {
        case 'title':
          this.state = STATE.TITLE;
          this.wave = 1;
          this._spawnFormation(2);
          this._stepN(120, 1 / 60);
          if (this.dom.screenTitle) this.dom.screenTitle.classList.add('show');
          break;

        case 'play': {
          this.wave = 3; this.score = 3200; this.credits = 1820;
          this._spawnFormation(3);
          this._stepN(140, 1 / 60);
          // force a couple of dives for dynamism
          let d = 0;
          for (const e of this.enemies) { if (d < 3 && e.state === 'formation' && e.row >= 1) { e.state = 'diving'; e.t = rand(0.2, 1.2); e.y += 120 + d * 40; e.x += rand(-40, 40); d++; this.diving++; } }
          this.player.x = FIELD.W * 0.5; this.player.y = FIELD.H - 110;
          // bullets in flight
          for (let i = 0; i < 4; i++) this.playerBullets.push(new E.Bullet(this.player.x + (i % 2 ? 7 : -7), this.player.y - 60 - i * 70, 0, -620, 'player'));
          addEnemyBullets(5);
          this.player.muzzle = 0.06;
          // a crate falling + ore crate
          this.crates.push(new E.Crate(FIELD.W * 0.3, FIELD.H * 0.45, 'rapid'));
          this.crates.push(new E.Crate(FIELD.W * 0.7, FIELD.H * 0.3, 'ore'));
          // an explosion mid-field
          E.explosion(this, FIELD.W * 0.62, FIELD.H * 0.4, 1.4, '#ff6a20');
          this._stepN(6, 1 / 60);
          break;
        }

        case 'powerups': {
          this.wave = 5; this.score = 8650; this.credits = 2480;
          this._spawnFormation(4);
          this._stepN(120, 1 / 60);
          this.player.x = FIELD.W * 0.5; this.player.y = FIELD.H - 120;
          this.player.pow.shield = 6; this.player.pow.rapid = 8; this.player.pow.spread = 9; this.player.pow.speed = 5;
          this.player.muzzle = 0.06;
          // spread shot in flight
          const sp = 620;
          [[0, 0], [0, -0.22], [0, 0.22], [-10, -0.05], [10, 0.05]].forEach(([dx, ang], i) =>
            this.playerBullets.push(new E.Bullet(this.player.x + dx, this.player.y - 50 - i * 30, Math.sin(ang) * sp, -Math.cos(ang) * sp, 'player')));
          // one of every crate across the field
          const types = E.CRATE_TYPES;
          types.forEach((t, i) => this.crates.push(new E.Crate(60 + i * ((FIELD.W - 120) / (types.length - 1)), FIELD.H * 0.5 + Math.sin(i) * 30, t)));
          this.popups.push({ x: this.player.x, y: this.player.y - 46, text: 'IRON CURTAIN', life: 1.4, vy: -10, color: '#46e8c0', big: true });
          addEnemyBullets(3);
          this._stepN(4, 1 / 60);
          break;
        }

        case 'boss': {
          this.wave = 4; this.score = 12750; this.credits = 3100;
          this.boss = new E.Boss(this);
          this.boss.state = 'fight'; this.boss.y = 132; this.boss.x = FIELD.W * 0.5; this.boss.t = 0.5;
          this.boss.hp = this.boss.maxHp * 0.62;
          this.boss.fireTimer = 5;   // don't refire mid-snapshot
          this.player.x = FIELD.W * 0.5; this.player.y = FIELD.H - 120;
          this.player.pow.shield = 5;
          // boss weapon pattern raining down (cosmetic, keeps hull clear)
          this.boss.spray(this, 7, 0.9); this.boss.aimed(this);
          this.boss.muzzle = 0.08;
          this.player.muzzle = 0.06;
          // player shells climbing through the mid-field gap (won't reach the boss)
          for (let i = 0; i < 5; i++) this.playerBullets.push(new E.Bullet(
            this.player.x + (i % 2 ? 9 : -9), this.player.y - 70 - i * 64, 0, -620, 'player'));
          // a shell impact down in open space, well clear of the boss hull
          E.explosion(this, FIELD.W * 0.74, FIELD.H * 0.46, 0.9, '#ffd24a');
          this._stepN(4, 1 / 60);
          break;
        }

        case 'gameover': {
          this.wave = 7; this.score = 48650; this.hiscore = Math.max(this.hiscore, 52300);
          this._spawnFormation(4); this._stepN(90, 1 / 60);
          this.state = STATE.OVER;
          if (this.dom.finalScore) this.dom.finalScore.textContent = this.score.toLocaleString();
          if (this.dom.finalWave) this.dom.finalWave.textContent = this.wave;
          if (this.dom.screenOver) this.dom.screenOver.classList.add('show');
          break;
        }
      }
      this._updateHUD();
      this.render();
    }
  }

  /* ---- tiny WebAudio blip generator (optional, guarded) ------------- */
  class Audio0 {
    constructor() { this.ctx = null; this.ok = false; this.muted = false; }
    resume() {
      if (this.ctx || typeof AudioContext === 'undefined') return;
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.ok = true; } catch (e) { this.ok = false; }
    }
    play(name) {
      if (!this.ok || this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
      o.connect(g); g.connect(this.ctx.destination);
      const map = {
        shoot: [320, 'square', 0.06, 0.05],
        hit: [110, 'sawtooth', 0.25, 0.18],
        pickup: [660, 'triangle', 0.18, 0.12],
        nuke: [70, 'sawtooth', 0.6, 0.3],
        over: [90, 'sawtooth', 0.8, 0.25],
      };
      const [f, type, dur, vol] = map[name] || map.shoot;
      o.type = type; o.frequency.setValueAtTime(f, t);
      if (name === 'shoot') o.frequency.exponentialRampToValueAtTime(f * 2.2, t + dur);
      else o.frequency.exponentialRampToValueAtTime(Math.max(40, f * 0.5), t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.start(t); o.stop(t + dur + 0.02);
    }
  }

  global.Game = Game;
  global.GAME_STATE = STATE;
})(typeof window !== 'undefined' ? window : globalThis);
