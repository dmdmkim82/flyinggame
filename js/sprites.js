/* =========================================================================
 * RED FRONT — Procedural Sprites  (v2 — director notes #1,#2,#5,#6,#7)
 * Every tank / crate / icon is drawn into an offscreen canvas once at boot.
 * No external image assets => works fully offline and screenshots cleanly.
 * Tanks now read unmistakably top-down: [tread][hull+turret+long barrel][tread].
 * ====================================================================== */
(function (global) {
  'use strict';
  const { PALETTE } = global.CONFIG;
  const { TAU, roundRect, rivet, star } = global.U;

  function makeCanvas(w, h) {
    const c = (typeof document !== 'undefined')
      ? document.createElement('canvas')
      : new global.OffscreenCanvas(w, h);
    c.width = w; c.height = h;
    return c;
  }

  function bakeShadow(ctx, cx, cy, w, h) {
    ctx.save();
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(cx, cy + h * 0.1, w * 0.62, h * 0.52, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // One continuous vertical track with clearly visible links + drive bolts.
  function tread(ctx, x, y, w, h, dark) {
    const r = w * 0.4;
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#0c0e0a');
    g.addColorStop(0.5, dark);
    g.addColorStop(1, '#0c0e0a');
    ctx.fillStyle = g;
    roundRect(ctx, x, y, w, h, r);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.lineWidth = 1.4;
    const links = Math.max(5, Math.floor(h / 6));
    for (let i = 1; i < links; i++) {
      const ly = y + (i * h) / links;
      ctx.beginPath(); ctx.moveTo(x + 0.5, ly); ctx.lineTo(x + w - 0.5, ly); ctx.stroke();
    }
    // sprocket bolts down the centre
    ctx.fillStyle = 'rgba(150,160,170,0.25)';
    for (let i = 0; i < links; i += 2) {
      ctx.beginPath(); ctx.arc(x + w / 2, y + (i + 0.5) * h / links, 0.9, 0, TAU); ctx.fill();
    }
    // outer edge highlight
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    roundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r); ctx.stroke();
  }

  /* Build a top-down tank facing UP (barrel toward top of canvas). */
  function makeTank(opts) {
    const o = Object.assign({
      sw: 100, sh: 108, hullW: 48, hullH: 44,
      barrelLen: 32, barrelW: 8, turretR: 16,
      insignia: 'allied', twin: false, antenna: true, extra: null,
    }, opts);
    const c = makeCanvas(o.sw, o.sh);
    const ctx = c.getContext('2d');
    const cx = o.sw / 2;
    const cy = o.sh * 0.58;            // body sits low so the long barrel fits up top
    const col = o.col;

    bakeShadow(ctx, cx, cy, o.hullW, o.hullH);

    // ---- treads (the strongest top-down "tank" signifier) ----
    const treadW = o.hullW * 0.32;
    const treadH = o.hullH * 1.2;
    const outer = o.hullW / 2 + treadW / 2 - 3;   // hug the hull sides
    tread(ctx, cx - outer - treadW / 2, cy - treadH / 2, treadW, treadH, col.tread);
    tread(ctx, cx + outer - treadW / 2, cy - treadH / 2, treadW, treadH, col.tread);

    // ---- hull ----
    const hx = cx - o.hullW / 2, hy = cy - o.hullH / 2;
    const hg = ctx.createLinearGradient(hx, 0, hx + o.hullW, 0);
    hg.addColorStop(0, col.dark);
    hg.addColorStop(0.4, col.base);
    hg.addColorStop(0.52, col.light);
    hg.addColorStop(1, col.dark);
    ctx.fillStyle = hg;
    roundRect(ctx, hx, hy, o.hullW, o.hullH, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 1.5; ctx.stroke();
    // sloped front glacis (toward barrel/top)
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    roundRect(ctx, hx + 4, hy + 2, o.hullW - 8, o.hullH * 0.2, 3); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    roundRect(ctx, hx + 4, hy + o.hullH * 0.74, o.hullW - 8, o.hullH * 0.2, 3); ctx.fill();
    // side fender bolts
    const rr = 1.7;
    for (let i = 0; i < 4; i++) {
      const yy = hy + 6 + i * (o.hullH - 12) / 3;
      rivet(ctx, hx + 4, yy, rr, col.light, '#0c0e0a');
      rivet(ctx, hx + o.hullW - 4, yy, rr, col.light, '#0c0e0a');
    }
    // small faction star on the REAR hull (kept off the turret so it never
    // reads as a gear/sun — director note #2)
    if (o.insignia === 'soviet' || o.insignia === 'allied') {
      const sy = hy + o.hullH - 8;
      ctx.fillStyle = o.insignia === 'soviet' ? '#ffd23a' : '#e9e2c4';
      star(ctx, cx, sy, 4.2, 1.8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 0.6; ctx.stroke();
    }

    // ---- turret ring (dark gap) ----
    ctx.fillStyle = '#14160f';
    ctx.beginPath(); ctx.arc(cx, cy, o.turretR + 3.5, 0, TAU); ctx.fill();

    // ---- barrel(s): long + muzzle brake (drawn under turret base) ----
    const drawBarrel = (bx, len, w) => {
      const top = cy - o.turretR - len;
      const bg = ctx.createLinearGradient(bx - w / 2, 0, bx + w / 2, 0);
      bg.addColorStop(0, '#07090a'); bg.addColorStop(0.5, '#5a616a'); bg.addColorStop(1, '#07090a');
      ctx.fillStyle = bg;
      roundRect(ctx, bx - w / 2, top, w, len + o.turretR, 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1;
      roundRect(ctx, bx - w / 2, top, w, len + o.turretR, 2); ctx.stroke();
      // muzzle brake
      ctx.fillStyle = '#2a2d31';
      roundRect(ctx, bx - w * 0.85, top - 1, w * 1.7, 7, 2); ctx.fill();
      ctx.fillStyle = '#000';
      roundRect(ctx, bx - w * 0.26, top - 2, w * 0.52, 6, 1); ctx.fill();
    };
    if (o.twin) { drawBarrel(cx - o.barrelW, o.barrelLen, o.barrelW * 0.92); drawBarrel(cx + o.barrelW, o.barrelLen, o.barrelW * 0.92); }
    else drawBarrel(cx, o.barrelLen, o.barrelW);

    // ---- turret dome ----
    const tg = ctx.createRadialGradient(cx - o.turretR * 0.4, cy - o.turretR * 0.4, 2, cx, cy, o.turretR);
    tg.addColorStop(0, col.light);
    tg.addColorStop(0.65, col.base);
    tg.addColorStop(1, col.dark);
    ctx.fillStyle = tg;
    ctx.beginPath(); ctx.arc(cx, cy, o.turretR, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
    // mantlet block where barrel meets turret
    ctx.fillStyle = col.dark;
    roundRect(ctx, cx - o.barrelW * (o.twin ? 1.9 : 1.0), cy - o.turretR - 3, o.barrelW * (o.twin ? 3.8 : 2.0), 8, 2);
    ctx.fill();
    // commander hatch (single, offset — reads as a hatch, not an emblem)
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.arc(cx + o.turretR * 0.22, cy + o.turretR * 0.22, o.turretR * 0.36, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1; ctx.stroke();
    // periscope highlight
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath(); ctx.arc(cx - o.turretR * 0.3, cy - o.turretR * 0.3, o.turretR * 0.14, 0, TAU); ctx.fill();

    // ---- antenna ----
    if (o.antenna) {
      ctx.strokeStyle = 'rgba(16,18,12,0.9)'; ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(hx + o.hullW - 6, hy + o.hullH - 5);
      ctx.lineTo(hx + o.hullW + 3, hy + o.hullH + 7);
      ctx.stroke();
    }

    if (o.extra) o.extra(ctx, o, cx, cy);
    return c;
  }

  // Boss extra detailing: side sponson guns + extra armour plates + hull no.
  function bossExtra(ctx, o, cx, cy) {
    const hx = cx - o.hullW / 2, hy = cy - o.hullH / 2;
    // sponson guns at the front hull corners (point down once rotated)
    [-1, 1].forEach((s) => {
      const bx = cx + s * (o.hullW * 0.42);
      const top = hy - 14;
      const w = 6;
      const bg = ctx.createLinearGradient(bx - w / 2, 0, bx + w / 2, 0);
      bg.addColorStop(0, '#07090a'); bg.addColorStop(0.5, '#5a616a'); bg.addColorStop(1, '#07090a');
      ctx.fillStyle = bg; roundRect(ctx, bx - w / 2, top, w, 24, 2); ctx.fill();
      ctx.fillStyle = '#2a2d31'; roundRect(ctx, bx - w * 0.8, top - 1, w * 1.6, 6, 2); ctx.fill();
      // sponson housing
      ctx.fillStyle = o.col.dark;
      roundRect(ctx, bx - 9, hy + o.hullH * 0.18, 18, 22, 4); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1; ctx.stroke();
    });
    // extra welded armour plates on the hull
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 2;
    roundRect(ctx, hx + 14, hy + 16, o.hullW - 28, o.hullH - 32, 4); ctx.stroke();
    // painted hazard chevrons on the glacis (orientation-safe under rotation)
    ctx.save();
    ctx.beginPath(); roundRect(ctx, hx + 16, hy + 18, o.hullW - 32, o.hullH * 0.22, 3); ctx.clip();
    ctx.fillStyle = 'rgba(255,210,80,0.18)';
    for (let i = -2; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(hx + 16 + i * 16, hy + 18);
      ctx.lineTo(hx + 16 + i * 16 + 8, hy + 18);
      ctx.lineTo(hx + 16 + i * 16 - 8, hy + 18 + o.hullH * 0.22);
      ctx.lineTo(hx + 16 + i * 16 - 16, hy + 18 + o.hullH * 0.22);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // big rivets around the plate
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      rivet(ctx, cx + Math.cos(a) * o.hullW * 0.32, cy + Math.sin(a) * o.hullH * 0.3, 2.4, o.col.light, '#0c0e0a');
    }
  }

  // --------------------------------------------------------------------
  // Supply crate (Red Alert style): wooden planks, steel corner brackets,
  // a stencilled face plate, and a glowing power-up glyph.  (notes #5/#6)
  // --------------------------------------------------------------------
  const CRATE_DEFS = {
    rapid:  { c: '#ffce3a', icon: 'rapid'  },
    spread: { c: '#7fd6ff', icon: 'spread' },
    shield: { c: '#46e8c0', icon: 'shield' },  // Iron Curtain
    repair: { c: '#5ce85c', icon: 'repair' },
    ore:    { c: '#ecc233', icon: 'ore'    },
    nuke:   { c: '#ff5a3a', icon: 'nuke'   },
    speed:  { c: '#c08cff', icon: 'speed'  },
  };

  function makeCrate(type, size) {
    const def = CRATE_DEFS[type];
    const pad = Math.max(4, size * 0.18);
    const S = size + pad * 2;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const x = pad, y = pad, w = size, h = size;

    // ground shadow
    ctx.save(); ctx.globalAlpha = 0.32; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(S / 2, S - pad * 0.6, w * 0.52, Math.max(3, size * 0.12), 0, 0, TAU); ctx.fill();
    ctx.restore();

    // wooden body with vertical planks
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#7a6238'); g.addColorStop(0.5, '#5c4824'); g.addColorStop(1, '#3a2c14');
    ctx.fillStyle = g;
    roundRect(ctx, x, y, w, h, 3); ctx.fill();
    // plank seams
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = Math.max(1, size * 0.03);
    const planks = 3;
    for (let i = 1; i < planks; i++) {
      const px = x + (i * w) / planks;
      ctx.beginPath(); ctx.moveTo(px, y + 2); ctx.lineTo(px, y + h - 2); ctx.stroke();
    }
    // wood grain hint
    ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 1;
    for (let i = 1; i < planks; i++) {
      const px = x + (i * w) / planks - size * 0.04;
      ctx.beginPath(); ctx.moveTo(px, y + 2); ctx.lineTo(px, y + h - 2); ctx.stroke();
    }
    // steel corner brackets
    ctx.strokeStyle = '#23170a'; ctx.lineWidth = Math.max(1.5, size * 0.06);
    const b = size * 0.26;
    const corner = (px, py, sx, sy) => {
      ctx.beginPath();
      ctx.moveTo(px, py + sy * b); ctx.lineTo(px, py); ctx.lineTo(px + sx * b, py);
      ctx.stroke();
    };
    corner(x + 1, y + 1, 1, 1); corner(x + w - 1, y + 1, -1, 1);
    corner(x + 1, y + h - 1, 1, -1); corner(x + w - 1, y + h - 1, -1, -1);
    // corner bolts
    const br = Math.max(1.2, size * 0.05);
    [[x + 3, y + 3], [x + w - 3, y + 3], [x + 3, y + h - 3], [x + w - 3, y + h - 3]]
      .forEach(([bx, by]) => rivet(ctx, bx, by, br, '#c8b080', '#1a1206'));
    // outer frame
    ctx.strokeStyle = '#1c1206'; ctx.lineWidth = Math.max(1.4, size * 0.05);
    roundRect(ctx, x, y, w, h, 3); ctx.stroke();

    // stencilled face plate holding the glyph
    const plate = size * 0.62;
    const plx = x + w / 2 - plate / 2, ply = y + h / 2 - plate / 2;
    ctx.fillStyle = 'rgba(10,12,8,0.55)';
    roundRect(ctx, plx, ply, plate, plate, 3); ctx.fill();
    ctx.strokeStyle = def.c; ctx.globalAlpha = 0.5; ctx.lineWidth = 1;
    roundRect(ctx, plx, ply, plate, plate, 3); ctx.stroke(); ctx.globalAlpha = 1;

    // glowing icon
    ctx.save();
    ctx.shadowColor = def.c; ctx.shadowBlur = size * 0.28;
    drawIcon(ctx, def.icon, x + w / 2, y + h / 2, plate * 0.42, def.c);
    ctx.restore();

    return c;
  }

  // Vector glyphs for each power-up (used on crates AND the sidebar legend).
  function drawIcon(ctx, name, x, y, r, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color; ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, r * 0.22);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    switch (name) {
      case 'rapid':
        for (let i = -1; i <= 1; i += 2) {
          ctx.beginPath();
          ctx.moveTo(-r * 0.6, i * r * 0.5 + r * 0.12);
          ctx.lineTo(0, i * r * 0.5 - r * 0.38);
          ctx.lineTo(r * 0.6, i * r * 0.5 + r * 0.12);
          ctx.stroke();
        }
        break;
      case 'spread':
        for (let a = -0.5; a <= 0.5; a += 0.5) {
          ctx.beginPath(); ctx.moveTo(0, r * 0.6); ctx.lineTo(Math.sin(a) * r, -r * 0.7); ctx.stroke();
          ctx.beginPath(); ctx.arc(Math.sin(a) * r, -r * 0.7, r * 0.16, 0, TAU); ctx.fill();
        }
        break;
      case 'shield':
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.82); ctx.lineTo(r * 0.72, -r * 0.4);
        ctx.lineTo(r * 0.56, r * 0.5); ctx.lineTo(0, r * 0.86);
        ctx.lineTo(-r * 0.56, r * 0.5); ctx.lineTo(-r * 0.72, -r * 0.4);
        ctx.closePath();
        ctx.globalAlpha = 0.4; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
        break;
      case 'repair':
        ctx.lineWidth = r * 0.46;
        ctx.beginPath(); ctx.moveTo(0, -r * 0.72); ctx.lineTo(0, r * 0.72);
        ctx.moveTo(-r * 0.72, 0); ctx.lineTo(r * 0.72, 0); ctx.stroke();
        break;
      case 'ore':
        for (const [dx, dy, s] of [[0, -0.1, 0.55], [-0.42, 0.32, 0.4], [0.42, 0.32, 0.4]]) {
          ctx.beginPath();
          ctx.moveTo(dx * r, (dy - s) * r); ctx.lineTo((dx + s * 0.7) * r, dy * r);
          ctx.lineTo(dx * r, (dy + s) * r); ctx.lineTo((dx - s * 0.7) * r, dy * r);
          ctx.closePath(); ctx.fill();
        }
        break;
      case 'nuke':
        ctx.beginPath(); ctx.arc(0, 0, r * 0.18, 0, TAU); ctx.fill();
        for (let i = 0; i < 3; i++) {
          ctx.save(); ctx.rotate((i * TAU) / 3 - Math.PI / 2);
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r * 0.82, -0.5, 0.5); ctx.closePath(); ctx.fill();
          ctx.restore();
        }
        break;
      case 'speed':
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.moveTo(i * r * 0.42 - r * 0.2, -r * 0.58);
          ctx.lineTo(i * r * 0.42 + r * 0.26, 0);
          ctx.lineTo(i * r * 0.42 - r * 0.2, r * 0.58);
          ctx.stroke();
        }
        break;
    }
    ctx.restore();
  }

  // --------------------------------------------------------------------
  const Sprites = {
    crateDefs: CRATE_DEFS,
    drawIcon,
    build() {
      // NOTE: hull is taller than wide (front-to-back) so the top-down
      // silhouette reads as a forward-facing tank (director note #1/#2).
      this.player = makeTank({
        sw: 106, sh: 128, hullW: 44, hullH: 54, turretR: 16,
        barrelLen: 36, barrelW: 8, insignia: 'allied',
        col: { base: PALETTE.allied, light: PALETTE.alliedLight, dark: PALETTE.alliedDark, tread: '#3a4420' },
      });
      this.grunt = makeTank({
        sw: 92, sh: 110, hullW: 38, hullH: 46, turretR: 14,
        barrelLen: 28, barrelW: 7, insignia: 'soviet',
        col: { base: PALETTE.soviet, light: PALETTE.sovietLight, dark: PALETTE.sovietDark, tread: '#451008' },
      });
      this.heavy = makeTank({
        sw: 114, sh: 132, hullW: 50, hullH: 60, turretR: 18,
        barrelLen: 32, barrelW: 9, insignia: 'soviet',
        col: { base: PALETTE.heavy, light: PALETTE.heavyLight, dark: PALETTE.heavyDark, tread: '#451008' },
      });
      this.elite = makeTank({
        sw: 122, sh: 144, hullW: 54, hullH: 64, turretR: 20,
        barrelLen: 34, barrelW: 8, twin: true, insignia: 'soviet',
        col: { base: '#7a2a8a', light: '#c060d0', dark: '#3e123e', tread: '#250a28' },
      });
      this.boss = makeTank({
        sw: 250, sh: 210, hullW: 156, hullH: 116, turretR: 40,
        barrelLen: 56, barrelW: 14, twin: true, insignia: 'soviet', extra: bossExtra,
        col: { base: '#7a1d14', light: '#e0584a', dark: '#3a0c08', tread: '#260604' },
      });

      this.crates = {};
      this.crateLegend = {};
      for (const k in CRATE_DEFS) {
        this.crates[k] = makeCrate(k, 34);
        this.crateLegend[k] = makeCrate(k, 20);
      }
    },
  };

  global.Sprites = Sprites;
})(typeof window !== 'undefined' ? window : globalThis);
