/* =========================================================================
 * RED FRONT — Battlefield backdrop
 * Scrolling tactical terrain: dark earth gradient, parallax grid, gold ore
 * deposits, craters, drifting smoke, vignette and CRT scanlines.
 * ====================================================================== */
(function (global) {
  'use strict';
  const { PALETTE, FIELD } = global.CONFIG;
  const { TAU, rand, makeRng } = global.U;

  class World {
    constructor(seed) {
      this.scroll = 0;
      this.rng = makeRng(seed || 1337);
      // static-ish decoration laid out deterministically, scrolling vertically
      this.ore = [];
      for (let i = 0; i < 10; i++) {
        this.ore.push({
          x: this.rng() * FIELD.W,
          y: this.rng() * FIELD.H * 2,
          r: 16 + this.rng() * 26,
          n: 4 + Math.floor(this.rng() * 5),
        });
      }
      this.craters = [];
      for (let i = 0; i < 8; i++) {
        this.craters.push({
          x: this.rng() * FIELD.W,
          y: this.rng() * FIELD.H * 2,
          r: 10 + this.rng() * 20,
        });
      }
      this.radarSweep = 0;
    }

    update(dt, speed) {
      this.scroll = (this.scroll + (speed || 38) * dt) % (FIELD.H * 2);
      this.radarSweep += dt * 1.4;
    }

    drawBase(ctx) {
      // earth gradient
      const g = ctx.createLinearGradient(0, 0, 0, FIELD.H);
      g.addColorStop(0, PALETTE.bgTop);
      g.addColorStop(0.55, PALETTE.terrain);
      g.addColorStop(1, PALETTE.bgBottom);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, FIELD.W, FIELD.H);

      // soft mottled terrain patches
      ctx.save();
      ctx.globalAlpha = 0.5;
      for (const c of this.craters) {
        const y = this._wrapY(c.y);
        const rg = ctx.createRadialGradient(c.x, y, 2, c.x, y, c.r);
        rg.addColorStop(0, 'rgba(40,52,28,0.6)');
        rg.addColorStop(1, 'rgba(40,52,28,0)');
        ctx.fillStyle = rg;
        ctx.beginPath(); ctx.arc(c.x, y, c.r, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }

    drawGrid(ctx) {
      const step = 40;
      const off = this.scroll % step;
      ctx.lineWidth = 1;
      // horizontal scrolling lines
      ctx.strokeStyle = PALETTE.grid;
      ctx.beginPath();
      for (let y = -step + off; y < FIELD.H + step; y += step) {
        ctx.moveTo(0, y); ctx.lineTo(FIELD.W, y);
      }
      ctx.stroke();
      // vertical static lines
      ctx.strokeStyle = PALETTE.grid;
      ctx.beginPath();
      for (let x = 0; x <= FIELD.W; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, FIELD.H); }
      ctx.stroke();
      // every 5th line stronger
      ctx.strokeStyle = PALETTE.gridStrong;
      ctx.beginPath();
      for (let x = 0; x <= FIELD.W; x += step * 4) { ctx.moveTo(x, 0); ctx.lineTo(x, FIELD.H); }
      for (let y = -step * 4 + (this.scroll % (step * 4)); y < FIELD.H + step * 4; y += step * 4) {
        ctx.moveTo(0, y); ctx.lineTo(FIELD.W, y);
      }
      ctx.stroke();
    }

    drawOre(ctx) {
      for (const o of this.ore) {
        const y = this._wrapY(o.y);
        if (y < -40 || y > FIELD.H + 40) continue;
        ctx.save();
        ctx.translate(o.x, y);
        // glow base
        ctx.globalAlpha = 0.25;
        const rg = ctx.createRadialGradient(0, 0, 2, 0, 0, o.r * 1.4);
        rg.addColorStop(0, PALETTE.ore);
        rg.addColorStop(1, 'rgba(236,194,51,0)');
        ctx.fillStyle = rg;
        ctx.beginPath(); ctx.arc(0, 0, o.r * 1.4, 0, TAU); ctx.fill();
        // crystals
        ctx.globalAlpha = 0.9;
        for (let i = 0; i < o.n; i++) {
          const a = (i / o.n) * TAU + o.r;
          const cx = Math.cos(a) * o.r * 0.4, cy = Math.sin(a) * o.r * 0.4;
          const s = o.r * 0.5;
          const cg = ctx.createLinearGradient(cx, cy - s, cx, cy + s);
          cg.addColorStop(0, PALETTE.oreLight);
          cg.addColorStop(1, PALETTE.brassMid);
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.moveTo(cx, cy - s);
          ctx.lineTo(cx + s * 0.5, cy);
          ctx.lineTo(cx, cy + s);
          ctx.lineTo(cx - s * 0.5, cy);
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }
    }

    drawOverlay(ctx) {
      // vignette
      const vg = ctx.createRadialGradient(FIELD.W / 2, FIELD.H / 2, FIELD.H * 0.3, FIELD.W / 2, FIELD.H / 2, FIELD.H * 0.75);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(0,0,0,0.55)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, FIELD.W, FIELD.H);

      // scanlines
      ctx.fillStyle = PALETTE.scanline;
      for (let y = 0; y < FIELD.H; y += 3) ctx.fillRect(0, y, FIELD.W, 1);

      // top combat-zone warning stripe
      ctx.save();
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = PALETTE.warning;
      ctx.fillRect(0, 0, FIELD.W, 3);
      ctx.restore();
    }

    _wrapY(y) {
      const span = FIELD.H * 2;
      let yy = (y + this.scroll) % span;
      if (yy < 0) yy += span;
      // map [0,2H) into visible by subtracting H when needed
      return yy - (yy > FIELD.H + 60 ? span : 0);
    }
  }

  global.World = World;
})(typeof window !== 'undefined' ? window : globalThis);
