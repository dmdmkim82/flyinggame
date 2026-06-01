/* =========================================================================
 * RED FRONT — Procedural Sprites
 * Every tank / crate / icon is drawn into an offscreen canvas once at boot.
 * No external image assets => works fully offline and screenshots cleanly.
 * Visual language: Command & Conquer: Red Alert (gunmetal armour, brass
 * detailing, Soviet red enemies, Allied olive player, riveted plating).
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

  // -- soft drop shadow baked under a tank -------------------------------
  function bakeShadow(ctx, cx, cy, w, h) {
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(cx, cy + h * 0.08, w * 0.58, h * 0.5, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // -- one continuous-track tread, drawn vertically ----------------------
  function tread(ctx, x, y, w, h, dark, mid) {
    const r = w * 0.42;
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, dark);
    g.addColorStop(0.5, mid);
    g.addColorStop(1, dark);
    ctx.fillStyle = g;
    roundRect(ctx, x, y, w, h, r);
    ctx.fill();
    // tread links
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 1.5;
    const links = Math.floor(h / 7);
    for (let i = 1; i < links; i++) {
      const ly = y + (i * h) / links;
      ctx.beginPath();
      ctx.moveTo(x + 1, ly);
      ctx.lineTo(x + w - 1, ly);
      ctx.stroke();
    }
    // top highlight rail
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.5, y + 2);
    ctx.lineTo(x + w * 0.5, y + h - 2);
    ctx.stroke();
  }

  /* Build a top-down tank facing UP (barrel toward top of canvas).
   * opts: { sw, sh, hullW, hullH, col, insignia, barrelLen, barrelW,
   *         turretR, twin, antenna } */
  function makeTank(opts) {
    const o = Object.assign({
      sw: 96, sh: 96, hullW: 46, hullH: 42,
      barrelLen: 26, barrelW: 7, turretR: 15,
      insignia: 'allied', twin: false, antenna: true,
    }, opts);
    const c = makeCanvas(o.sw, o.sh);
    const ctx = c.getContext('2d');
    const cx = o.sw / 2;
    const cy = o.sh / 2 + o.barrelLen * 0.28; // shift body down so barrel fits
    const col = o.col;

    bakeShadow(ctx, cx, cy, o.hullW, o.hullH);

    const treadW = o.hullW * 0.30;
    const treadH = o.hullH * 1.12;
    const treadGap = o.hullW * 0.5 - treadW * 0.5 + treadW * 0.18;
    // left & right treads
    tread(ctx, cx - treadGap - treadW / 2, cy - treadH / 2, treadW, treadH, col.tread, '#4a4f44');
    tread(ctx, cx + treadGap - treadW / 2, cy - treadH / 2, treadW, treadH, col.tread, '#4a4f44');

    // ---- hull ----
    const hx = cx - o.hullW / 2, hy = cy - o.hullH / 2;
    const hg = ctx.createLinearGradient(hx, 0, hx + o.hullW, 0);
    hg.addColorStop(0, col.dark);
    hg.addColorStop(0.45, col.base);
    hg.addColorStop(0.55, col.light);
    hg.addColorStop(1, col.dark);
    ctx.fillStyle = hg;
    roundRect(ctx, hx, hy, o.hullW, o.hullH, 7);
    ctx.fill();
    // hull outline
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // front glacis plate (toward barrel = top)
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    roundRect(ctx, hx + 4, hy + 3, o.hullW - 8, o.hullH * 0.22, 4);
    ctx.fill();
    // panel seam
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(hx + 4, hy + o.hullH * 0.62);
    ctx.lineTo(hx + o.hullW - 4, hy + o.hullH * 0.62);
    ctx.stroke();
    // corner rivets
    const rr = 1.8;
    rivet(ctx, hx + 5, hy + 5, rr, col.light, col.dark);
    rivet(ctx, hx + o.hullW - 5, hy + 5, rr, col.light, col.dark);
    rivet(ctx, hx + 5, hy + o.hullH - 5, rr, col.light, col.dark);
    rivet(ctx, hx + o.hullW - 5, hy + o.hullH - 5, rr, col.light, col.dark);

    // ---- turret ring ----
    ctx.fillStyle = '#1a1d18';
    ctx.beginPath();
    ctx.arc(cx, cy, o.turretR + 3, 0, TAU);
    ctx.fill();

    // ---- barrel(s) ---- (drawn before turret so turret overlaps base)
    const drawBarrel = (bx) => {
      const by = cy - o.turretR - o.barrelLen;
      const bg = ctx.createLinearGradient(bx - o.barrelW / 2, 0, bx + o.barrelW / 2, 0);
      bg.addColorStop(0, '#0e1012');
      bg.addColorStop(0.5, '#52585f');
      bg.addColorStop(1, '#0e1012');
      ctx.fillStyle = bg;
      roundRect(ctx, bx - o.barrelW / 2, by, o.barrelW, o.barrelLen + o.turretR, 2);
      ctx.fill();
      // muzzle brake
      ctx.fillStyle = '#26292d';
      roundRect(ctx, bx - o.barrelW * 0.75, by - 2, o.barrelW * 1.5, 6, 2);
      ctx.fill();
      ctx.fillStyle = '#000';
      roundRect(ctx, bx - o.barrelW * 0.28, by - 3, o.barrelW * 0.56, 5, 1);
      ctx.fill();
    };
    if (o.twin) { drawBarrel(cx - o.barrelW); drawBarrel(cx + o.barrelW); }
    else drawBarrel(cx);

    // ---- turret ----
    const tg = ctx.createRadialGradient(cx - o.turretR * 0.4, cy - o.turretR * 0.4, 2, cx, cy, o.turretR);
    tg.addColorStop(0, col.light);
    tg.addColorStop(0.7, col.base);
    tg.addColorStop(1, col.dark);
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.arc(cx, cy, o.turretR, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // mantlet block at barrel base
    ctx.fillStyle = col.dark;
    roundRect(ctx, cx - o.barrelW * (o.twin ? 1.8 : 0.9), cy - o.turretR - 4, o.barrelW * (o.twin ? 3.6 : 1.8), 8, 2);
    ctx.fill();
    // commander hatch
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.arc(cx + o.turretR * 0.18, cy + o.turretR * 0.18, o.turretR * 0.42, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // ---- insignia ----
    if (o.insignia === 'soviet') {
      ctx.fillStyle = '#ffd23a';
      star(ctx, cx, cy, o.turretR * 0.52, o.turretR * 0.22);
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,10,0,0.7)';
      ctx.lineWidth = 0.8; ctx.stroke();
    } else if (o.insignia === 'allied') {
      ctx.fillStyle = '#e9e2c4';
      star(ctx, cx, cy, o.turretR * 0.5, o.turretR * 0.2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(40,60,20,0.8)';
      ctx.lineWidth = 0.8; ctx.stroke();
    }

    // ---- antenna ----
    if (o.antenna) {
      ctx.strokeStyle = 'rgba(20,24,18,0.85)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(hx + o.hullW - 7, hy + o.hullH - 6);
      ctx.lineTo(hx + o.hullW + 2, hy + o.hullH + 6);
      ctx.stroke();
      ctx.fillStyle = col.light;
      ctx.beginPath(); ctx.arc(hx + o.hullW + 2, hy + o.hullH + 6, 1.4, 0, TAU); ctx.fill();
    }

    return c;
  }

  // --------------------------------------------------------------------
  // Supply crate (Red Alert style) with a tinted icon per power-up type.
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
    const pad = 8;
    const S = size + pad * 2;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const x = pad, y = pad, w = size, h = size;

    // shadow
    ctx.save(); ctx.globalAlpha = 0.3; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(S / 2, S - 5, w * 0.5, 5, 0, 0, TAU); ctx.fill();
    ctx.restore();

    // wooden/steel crate body
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#6e5a32');
    g.addColorStop(1, '#3e3018');
    ctx.fillStyle = g;
    roundRect(ctx, x, y, w, h, 4);
    ctx.fill();
    // metal banding
    ctx.strokeStyle = '#241a0c';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y + 6); ctx.lineTo(x + w, y + 6);
    ctx.moveTo(x, y + h - 6); ctx.lineTo(x + w, y + h - 6);
    ctx.stroke();
    // corner bolts
    [[x + 4, y + 4], [x + w - 4, y + 4], [x + 4, y + h - 4], [x + w - 4, y + h - 4]]
      .forEach(([bx, by]) => rivet(ctx, bx, by, 1.8, '#b9a070', '#1a1206'));

    // glowing icon plate
    const icx = x + w / 2, icy = y + h / 2;
    ctx.save();
    ctx.shadowColor = def.c;
    ctx.shadowBlur = 8;
    ctx.fillStyle = def.c;
    ctx.strokeStyle = '#1a1206';
    ctx.lineWidth = 1.5;
    drawIcon(ctx, def.icon, icx, icy, w * 0.42, def.c);
    ctx.restore();

    return c;
  }

  // Vector glyphs for each power-up.
  function drawIcon(ctx, name, x, y, r, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, r * 0.18);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    switch (name) {
      case 'rapid': // lightning-fast double chevrons
        for (let i = -1; i <= 1; i += 2) {
          ctx.beginPath();
          ctx.moveTo(-r * 0.6, i * r * 0.55 + r * 0.1);
          ctx.lineTo(0, i * r * 0.55 - r * 0.35);
          ctx.lineTo(r * 0.6, i * r * 0.55 + r * 0.1);
          ctx.stroke();
        }
        break;
      case 'spread': // three diverging shells
        for (let a = -0.5; a <= 0.5; a += 0.5) {
          ctx.beginPath();
          ctx.moveTo(0, r * 0.6);
          ctx.lineTo(Math.sin(a) * r, -r * 0.7);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(Math.sin(a) * r, -r * 0.7, r * 0.14, 0, TAU);
          ctx.fill();
        }
        break;
      case 'shield': { // Iron Curtain shield
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.8);
        ctx.lineTo(r * 0.7, -r * 0.4);
        ctx.lineTo(r * 0.55, r * 0.5);
        ctx.lineTo(0, r * 0.85);
        ctx.lineTo(-r * 0.55, r * 0.5);
        ctx.lineTo(-r * 0.7, -r * 0.4);
        ctx.closePath();
        ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
        break;
      }
      case 'repair': // plus / red cross
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.75); ctx.lineTo(0, r * 0.75);
        ctx.moveTo(-r * 0.75, 0); ctx.lineTo(r * 0.75, 0);
        ctx.lineWidth = r * 0.5; ctx.stroke();
        break;
      case 'ore': { // ore gem cluster
        for (const [dx, dy, s] of [[0, -0.1, 0.55], [-0.4, 0.3, 0.4], [0.4, 0.3, 0.4]]) {
          ctx.beginPath();
          ctx.moveTo(dx * r, (dy - s) * r);
          ctx.lineTo((dx + s * 0.7) * r, dy * r);
          ctx.lineTo(dx * r, (dy + s) * r);
          ctx.lineTo((dx - s * 0.7) * r, dy * r);
          ctx.closePath();
          ctx.fill();
        }
        break;
      }
      case 'nuke': // radiation trefoil
        ctx.beginPath(); ctx.arc(0, 0, r * 0.18, 0, TAU); ctx.fill();
        for (let i = 0; i < 3; i++) {
          ctx.save();
          ctx.rotate((i * TAU) / 3 - Math.PI / 2);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, r * 0.85, -0.5, 0.5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        break;
      case 'speed': // forward arrows
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.moveTo(i * r * 0.45 - r * 0.2, -r * 0.6);
          ctx.lineTo(i * r * 0.45 + r * 0.25, 0);
          ctx.lineTo(i * r * 0.45 - r * 0.2, r * 0.6);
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
      this.player = makeTank({
        sw: 100, sh: 100, hullW: 48, hullH: 44, turretR: 15,
        barrelLen: 28, barrelW: 7, insignia: 'allied',
        col: { base: PALETTE.allied, light: PALETTE.alliedLight, dark: PALETTE.alliedDark, tread: PALETTE.alliedTread },
      });
      this.grunt = makeTank({
        sw: 92, sh: 92, hullW: 40, hullH: 40, turretR: 13,
        barrelLen: 22, barrelW: 6, insignia: 'soviet',
        col: { base: PALETTE.soviet, light: PALETTE.sovietLight, dark: PALETTE.sovietDark, tread: PALETTE.sovietTread },
      });
      this.heavy = makeTank({
        sw: 108, sh: 108, hullW: 52, hullH: 50, turretR: 17,
        barrelLen: 26, barrelW: 8, insignia: 'soviet',
        col: { base: PALETTE.heavy, light: PALETTE.heavyLight, dark: PALETTE.heavyDark, tread: PALETTE.sovietTread },
      });
      this.elite = makeTank({
        sw: 120, sh: 120, hullW: 58, hullH: 54, turretR: 19,
        barrelLen: 30, barrelW: 8, twin: true, insignia: 'soviet',
        col: { base: '#7a2a8a', light: '#c060d0', dark: '#3e123e', tread: '#220a26' },
      });
      this.boss = makeTank({
        sw: 240, sh: 200, hullW: 150, hullH: 110, turretR: 38,
        barrelLen: 52, barrelW: 13, twin: true, insignia: 'soviet',
        col: { base: '#7a1d14', light: '#d8463a', dark: '#3a0c08', tread: '#240604' },
      });

      this.crates = {};
      for (const k in CRATE_DEFS) this.crates[k] = makeCrate(k, 30);

      this.crateBig = {};
      for (const k in CRATE_DEFS) this.crateBig[k] = makeCrate(k, 44);
    },
  };

  global.Sprites = Sprites;
})(typeof window !== 'undefined' ? window : globalThis);
