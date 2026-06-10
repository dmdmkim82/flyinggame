/* =========================================================================
 * RED FRONT — Procedural Sprites  (v3 — director round-2 notes #1,#2,#5)
 * Tanks are now built from an unmistakable top-down vocabulary:
 *   [chunky caterpillar track] [hex hull, angled front] [chunky track]
 *   + a raised turret (with cast shadow) carrying a long muzzle-braked gun.
 * Crates are weathered wooden/steel ammo boxes with faction stencils.
 * No external assets => fully offline, screenshots cleanly.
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
    ctx.globalAlpha = 0.42; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(cx, cy + h * 0.12, w * 0.66, h * 0.54, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // Caterpillar track: dark band + bright chunky road-wheel blocks (the single
  // strongest "this is a tank" cue when viewed from above).
  function track(ctx, x, y, w, h) {
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#05060a'); g.addColorStop(0.5, '#2a2e34'); g.addColorStop(1, '#05060a');
    ctx.fillStyle = g;
    roundRect(ctx, x, y, w, h, w * 0.34); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 1.2;
    roundRect(ctx, x, y, w, h, w * 0.34); ctx.stroke();
    // chunky tread blocks
    const n = Math.max(5, Math.round(h / 7));
    const bh = (h - 4) / n;
    for (let i = 0; i < n; i++) {
      const by = y + 2 + i * bh;
      ctx.fillStyle = i % 2 ? '#3a4047' : '#4a525a';
      roundRect(ctx, x + 1.5, by + bh * 0.16, w - 3, bh * 0.66, 1.5); ctx.fill();
    }
    // centre rail highlight
    ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x + w / 2, y + 3); ctx.lineTo(x + w / 2, y + h - 3); ctx.stroke();
  }

  /* Top-down tank facing UP (barrel toward top). */
  function makeTank(opts) {
    const o = Object.assign({
      sw: 110, sh: 130, hullW: 40, hullH: 56, turretR: 16,
      barrelLen: 40, barrelW: 8, trackW: 16,
      insignia: 'allied', twin: false, antenna: true, extra: null,
    }, opts);
    const c = makeCanvas(o.sw, o.sh);
    const ctx = c.getContext('2d');
    const cx = o.sw / 2;
    const cy = o.sh * 0.6;              // body low so the long gun fits up top
    const col = o.col;

    bakeShadow(ctx, cx, cy, o.hullW + o.trackW * 2, o.hullH);

    // ---- caterpillar tracks (left & right, slightly longer than hull) ----
    const trH = o.hullH * 1.16;
    const trX = o.hullW / 2 + o.trackW / 2 - 2;
    track(ctx, cx - trX - o.trackW / 2, cy - trH / 2, o.trackW, trH);
    track(ctx, cx + trX - o.trackW / 2, cy - trH / 2, o.trackW, trH);

    // ---- hex hull with angled (narrower) front ----
    const hw = o.hullW, hh = o.hullH;
    const hx = cx - hw / 2, hy = cy - hh / 2;
    const slope = hw * 0.2, shoulder = hh * 0.26;
    ctx.beginPath();
    ctx.moveTo(hx + slope, hy);
    ctx.lineTo(hx + hw - slope, hy);
    ctx.lineTo(hx + hw, hy + shoulder);
    ctx.lineTo(hx + hw, hy + hh - 3);
    ctx.quadraticCurveTo(hx + hw, hy + hh, hx + hw - 3, hy + hh);
    ctx.lineTo(hx + 3, hy + hh);
    ctx.quadraticCurveTo(hx, hy + hh, hx, hy + hh - 3);
    ctx.lineTo(hx, hy + shoulder);
    ctx.closePath();
    const hg = ctx.createLinearGradient(hx, 0, hx + hw, 0);
    hg.addColorStop(0, col.dark); hg.addColorStop(0.45, col.base);
    hg.addColorStop(0.55, col.light); hg.addColorStop(1, col.dark);
    ctx.fillStyle = hg; ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
    // front glacis (lighter sloped plate)
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.moveTo(hx + slope, hy); ctx.lineTo(hx + hw - slope, hy);
    ctx.lineTo(hx + hw - slope - 3, hy + shoulder * 0.8); ctx.lineTo(hx + slope + 3, hy + shoulder * 0.8);
    ctx.closePath(); ctx.fill();
    // rear engine deck louvres
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const ly = hy + hh - 4 - i * 4;
      ctx.beginPath(); ctx.moveTo(hx + 6, ly); ctx.lineTo(hx + hw - 6, ly); ctx.stroke();
    }
    // small faction star on the rear deck
    if (o.insignia === 'soviet' || o.insignia === 'allied') {
      ctx.fillStyle = o.insignia === 'soviet' ? '#ffd23a' : '#e9e2c4';
      star(ctx, cx, hy + hh - 9, 3.6, 1.6); ctx.fill();
    }

    // ---- turret cast shadow (lifts the turret off the hull) ----
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(cx + 2, cy + 3, o.turretR * 1.05, o.turretR * 0.98, 0, 0, TAU); ctx.fill();

    // ---- gun barrel(s) (drawn before dome so the base tucks under) ----
    const drawBarrel = (bx, len, w) => {
      const top = cy - o.turretR - len;
      const bg = ctx.createLinearGradient(bx - w / 2, 0, bx + w / 2, 0);
      bg.addColorStop(0, '#05070a'); bg.addColorStop(0.5, '#646c76'); bg.addColorStop(1, '#05070a');
      ctx.fillStyle = bg;
      roundRect(ctx, bx - w / 2, top, w, len + o.turretR, 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1;
      roundRect(ctx, bx - w / 2, top, w, len + o.turretR, 2); ctx.stroke();
      // muzzle brake (two-chamber)
      ctx.fillStyle = '#23262b';
      roundRect(ctx, bx - w * 0.9, top - 1, w * 1.8, 4, 1.5); ctx.fill();
      roundRect(ctx, bx - w * 0.9, top + 4, w * 1.8, 3, 1.5); ctx.fill();
      ctx.fillStyle = '#000';
      roundRect(ctx, bx - w * 0.22, top - 2, w * 0.44, 5, 1); ctx.fill();
    };
    if (o.twin) { drawBarrel(cx - o.barrelW * 1.05, o.barrelLen, o.barrelW * 0.9); drawBarrel(cx + o.barrelW * 1.05, o.barrelLen, o.barrelW * 0.9); }
    else drawBarrel(cx, o.barrelLen, o.barrelW);

    // ---- turret dome (clearly lighter & raised) ----
    const tg = ctx.createRadialGradient(cx - o.turretR * 0.45, cy - o.turretR * 0.5, 2, cx, cy, o.turretR);
    tg.addColorStop(0, col.light); tg.addColorStop(0.6, col.base); tg.addColorStop(1, col.dark);
    ctx.fillStyle = tg;
    ctx.beginPath(); ctx.arc(cx, cy, o.turretR, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
    // turret rim highlight (top-left)
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(cx, cy, o.turretR - 1.5, Math.PI * 0.9, Math.PI * 1.6); ctx.stroke();
    // mantlet
    ctx.fillStyle = col.dark;
    roundRect(ctx, cx - o.barrelW * (o.twin ? 2.1 : 1.1), cy - o.turretR - 2, o.barrelW * (o.twin ? 4.2 : 2.2), 7, 2); ctx.fill();
    // hatch
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath(); ctx.arc(cx + o.turretR * 0.2, cy + o.turretR * 0.24, o.turretR * 0.34, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1; ctx.stroke();

    // ---- antenna ----
    if (o.antenna) {
      ctx.strokeStyle = 'rgba(14,16,12,0.9)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(hx + hw - 5, hy + hh - 6); ctx.lineTo(hx + hw + 4, hy + hh + 8); ctx.stroke();
    }

    if (o.extra) o.extra(ctx, o, cx, cy);
    return c;
  }

  // Boss: side sponson guns + welded armour + hazard chevrons + corner rivets.
  function bossExtra(ctx, o, cx, cy) {
    const hx = cx - o.hullW / 2, hy = cy - o.hullH / 2;
    [-1, 1].forEach((s) => {
      const bx = cx + s * (o.hullW * 0.5 + 6);
      const top = hy + 4, w = 6, len = 26;
      // housing
      ctx.fillStyle = o.col.dark;
      roundRect(ctx, bx - 10, hy + o.hullH * 0.22, 20, 24, 4); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1; ctx.stroke();
      // sponson barrel
      const bg = ctx.createLinearGradient(bx - w / 2, 0, bx + w / 2, 0);
      bg.addColorStop(0, '#05070a'); bg.addColorStop(0.5, '#646c76'); bg.addColorStop(1, '#05070a');
      ctx.fillStyle = bg; roundRect(ctx, bx - w / 2, top, w, len, 2); ctx.fill();
      ctx.fillStyle = '#23262b'; roundRect(ctx, bx - w * 0.85, top - 1, w * 1.7, 5, 2); ctx.fill();
    });
    // welded plate
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 2;
    roundRect(ctx, hx + 16, hy + 18, o.hullW - 32, o.hullH - 36, 5); ctx.stroke();
    // hazard chevrons on glacis
    ctx.save();
    ctx.beginPath(); roundRect(ctx, hx + 18, hy + 20, o.hullW - 36, o.hullH * 0.2, 3); ctx.clip();
    ctx.fillStyle = 'rgba(255,210,80,0.16)';
    for (let i = -2; i < 9; i++) {
      ctx.beginPath();
      ctx.moveTo(hx + 18 + i * 16, hy + 20); ctx.lineTo(hx + 18 + i * 16 + 8, hy + 20);
      ctx.lineTo(hx + 18 + i * 16 - 8, hy + 20 + o.hullH * 0.2); ctx.lineTo(hx + 18 + i * 16 - 16, hy + 20 + o.hullH * 0.2);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      rivet(ctx, cx + Math.cos(a) * o.hullW * 0.34, cy + Math.sin(a) * o.hullH * 0.32, 2.4, o.col.light, '#0c0e0a');
    }
  }

  // --------------------------------------------------------------------
  // Supply crate — weathered wooden ammo box, steel corner brackets, an
  // embossed glyph and a faction stencil (notes #5).
  // --------------------------------------------------------------------
  const CRATE_DEFS = {
    rapid:  { c: '#ffce3a', icon: 'rapid'  },
    spread: { c: '#7fd6ff', icon: 'spread' },
    shield: { c: '#46e8c0', icon: 'shield' },
    repair: { c: '#5ce85c', icon: 'repair' },
    ore:    { c: '#ecc233', icon: 'ore'    },
    nuke:   { c: '#ff5a3a', icon: 'nuke'   },
    speed:  { c: '#c08cff', icon: 'speed'  },
  };

  function makeCrate(type, size) {
    const def = CRATE_DEFS[type];
    const pad = Math.max(4, size * 0.16);
    const S = size + pad * 2;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const x = pad, y = pad, w = size, h = size;

    // ground shadow
    ctx.save(); ctx.globalAlpha = 0.34; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(S / 2, S - pad * 0.5, w * 0.54, Math.max(3, size * 0.12), 0, 0, TAU); ctx.fill();
    ctx.restore();

    // wooden body
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#8a6d3c'); g.addColorStop(0.5, '#634d28'); g.addColorStop(1, '#3c2d16');
    ctx.fillStyle = g; roundRect(ctx, x, y, w, h, 3); ctx.fill();
    // horizontal plank seams + grain
    ctx.lineWidth = 1;
    for (let i = 1; i < 3; i++) {
      const py = y + (i * h) / 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.moveTo(x + 2, py); ctx.lineTo(x + w - 2, py); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,235,180,0.06)'; ctx.beginPath(); ctx.moveTo(x + 2, py + 1); ctx.lineTo(x + w - 2, py + 1); ctx.stroke();
    }
    // wood grain streaks
    ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 0.7;
    for (let i = 0; i < 3; i++) {
      const gy = y + 4 + i * (h / 3) + 2;
      ctx.beginPath(); ctx.moveTo(x + 3, gy); ctx.bezierCurveTo(x + w * 0.4, gy + 1.5, x + w * 0.6, gy - 1.5, x + w - 3, gy); ctx.stroke();
    }
    // steel corner brackets
    ctx.strokeStyle = '#23170a'; ctx.lineWidth = Math.max(1.6, size * 0.07);
    const b = size * 0.28;
    const corner = (px, py, sx, sy) => { ctx.beginPath(); ctx.moveTo(px, py + sy * b); ctx.lineTo(px, py); ctx.lineTo(px + sx * b, py); ctx.stroke(); };
    corner(x + 1.5, y + 1.5, 1, 1); corner(x + w - 1.5, y + 1.5, -1, 1);
    corner(x + 1.5, y + h - 1.5, 1, -1); corner(x + w - 1.5, y + h - 1.5, -1, -1);
    const br = Math.max(1.3, size * 0.055);
    [[x + 3.5, y + 3.5], [x + w - 3.5, y + 3.5], [x + 3.5, y + h - 3.5], [x + w - 3.5, y + h - 3.5]]
      .forEach(([bx, by]) => rivet(ctx, bx, by, br, '#cbb486', '#1a1206'));
    ctx.strokeStyle = '#1a1206'; ctx.lineWidth = Math.max(1.4, size * 0.05);
    roundRect(ctx, x, y, w, h, 3); ctx.fill && ctx.stroke();

    // recessed stencil panel + embossed glyph (no flat "button" border)
    ctx.save();
    ctx.shadowColor = def.c; ctx.shadowBlur = size * 0.3;
    drawIcon(ctx, def.icon, x + w / 2, y + h / 2, size * 0.27, def.c);
    ctx.restore();

    return c;
  }

  function drawIcon(ctx, name, x, y, r, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color; ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, r * 0.24);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    switch (name) {
      case 'rapid':
        for (let i = -1; i <= 1; i += 2) {
          ctx.beginPath();
          ctx.moveTo(-r * 0.6, i * r * 0.5 + r * 0.12); ctx.lineTo(0, i * r * 0.5 - r * 0.38); ctx.lineTo(r * 0.6, i * r * 0.5 + r * 0.12);
          ctx.stroke();
        } break;
      case 'spread':
        for (let a = -0.5; a <= 0.5; a += 0.5) {
          ctx.beginPath(); ctx.moveTo(0, r * 0.6); ctx.lineTo(Math.sin(a) * r, -r * 0.7); ctx.stroke();
          ctx.beginPath(); ctx.arc(Math.sin(a) * r, -r * 0.7, r * 0.16, 0, TAU); ctx.fill();
        } break;
      case 'shield':
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.82); ctx.lineTo(r * 0.72, -r * 0.4); ctx.lineTo(r * 0.56, r * 0.5);
        ctx.lineTo(0, r * 0.86); ctx.lineTo(-r * 0.56, r * 0.5); ctx.lineTo(-r * 0.72, -r * 0.4); ctx.closePath();
        ctx.globalAlpha = 0.4; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke(); break;
      case 'repair':
        ctx.lineWidth = r * 0.48;
        ctx.beginPath(); ctx.moveTo(0, -r * 0.72); ctx.lineTo(0, r * 0.72); ctx.moveTo(-r * 0.72, 0); ctx.lineTo(r * 0.72, 0); ctx.stroke(); break;
      case 'ore':
        for (const [dx, dy, s] of [[0, -0.1, 0.55], [-0.42, 0.32, 0.4], [0.42, 0.32, 0.4]]) {
          ctx.beginPath(); ctx.moveTo(dx * r, (dy - s) * r); ctx.lineTo((dx + s * 0.7) * r, dy * r);
          ctx.lineTo(dx * r, (dy + s) * r); ctx.lineTo((dx - s * 0.7) * r, dy * r); ctx.closePath(); ctx.fill();
        } break;
      case 'nuke':
        ctx.beginPath(); ctx.arc(0, 0, r * 0.18, 0, TAU); ctx.fill();
        for (let i = 0; i < 3; i++) { ctx.save(); ctx.rotate((i * TAU) / 3 - Math.PI / 2);
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r * 0.82, -0.5, 0.5); ctx.closePath(); ctx.fill(); ctx.restore(); } break;
      case 'speed':
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath(); ctx.moveTo(i * r * 0.42 - r * 0.2, -r * 0.58); ctx.lineTo(i * r * 0.42 + r * 0.26, 0); ctx.lineTo(i * r * 0.42 - r * 0.2, r * 0.58); ctx.stroke();
        } break;
    }
    ctx.restore();
  }

  // --------------------------------------------------------------------
  const Sprites = {
    crateDefs: CRATE_DEFS,
    drawIcon,
    build() {
      this.player = makeTank({
        sw: 112, sh: 134, hullW: 40, hullH: 58, turretR: 17, trackW: 17,
        barrelLen: 42, barrelW: 8, insignia: 'allied',
        col: { base: PALETTE.allied, light: PALETTE.alliedLight, dark: PALETTE.alliedDark },
      });
      this.grunt = makeTank({
        sw: 96, sh: 116, hullW: 32, hullH: 48, turretR: 13, trackW: 14,
        barrelLen: 34, barrelW: 7, insignia: 'soviet',
        col: { base: PALETTE.soviet, light: PALETTE.sovietLight, dark: PALETTE.sovietDark },
      });
      this.heavy = makeTank({
        sw: 118, sh: 138, hullW: 44, hullH: 62, turretR: 17, trackW: 18,
        barrelLen: 38, barrelW: 9, insignia: 'soviet',
        col: { base: PALETTE.heavy, light: PALETTE.heavyLight, dark: PALETTE.heavyDark },
      });
      this.elite = makeTank({
        sw: 126, sh: 150, hullW: 50, hullH: 66, turretR: 19, trackW: 18,
        barrelLen: 40, barrelW: 8, twin: true, insignia: 'soviet',
        col: { base: '#7a2a8a', light: '#c878d8', dark: '#3e123e' },
      });
      this.boss = makeTank({
        sw: 256, sh: 220, hullW: 130, hullH: 124, turretR: 40, trackW: 34,
        barrelLen: 60, barrelW: 14, twin: true, insignia: 'soviet', extra: bossExtra,
        col: { base: '#86241a', light: '#e85a48', dark: '#3a0c08' },
      });

      this.crates = {};
      this.crateLegend = {};
      for (const k in CRATE_DEFS) {
        this.crates[k] = makeCrate(k, 36);
        this.crateLegend[k] = makeCrate(k, 22);
      }
    },
  };

  global.Sprites = Sprites;
})(typeof window !== 'undefined' ? window : globalThis);
