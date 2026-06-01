/* =========================================================================
 * RED FRONT — Config & Palette
 * Central tuning values and the Red Alert inspired colour palette.
 * Everything that designers might want to tweak lives here.
 * ====================================================================== */
(function (global) {
  'use strict';

  // ---- Playfield dimensions (logical pixels; canvas is scaled to fit) ----
  const FIELD = {
    W: 620,
    H: 780,
  };

  // ---- Red Alert inspired colour palette --------------------------------
  // Soviet red + Allied olive + brass/gold metallic sidebar + radar green.
  const PALETTE = {
    // Battlefield backdrop
    bgTop:       '#10160f',
    bgBottom:    '#05080a',
    terrain:     '#16210f',
    terrainAlt:  '#1c2a12',
    grid:        'rgba(86,140,72,0.10)',
    gridStrong:  'rgba(86,140,72,0.18)',
    scanline:    'rgba(70,232,106,0.04)',

    // Brass / gold metallic UI (the iconic RA sidebar)
    brass:       '#c79a30',
    brassLight:  '#f0d070',
    brassMid:    '#9a7420',
    brassDark:   '#5e4612',
    brassEdge:   '#3a2c0c',

    // Gunmetal
    metal:       '#3c434b',
    metalLight:  '#646d78',
    metalDark:   '#20252b',
    metalBlack:  '#0e1114',
    rivet:       '#15181c',
    rivetHi:     '#586068',

    // Allied (player) — olive drab
    allied:      '#7e9a3c',
    alliedLight: '#b6d268',
    alliedDark:  '#4c5e22',
    alliedTread: '#2c3416',

    // Soviet (enemies) — communist red
    soviet:      '#b32a1c',
    sovietLight: '#ec5a44',
    sovietDark:  '#6c1810',
    sovietTread: '#350c08',

    // Heavy / elite enemy — dark steel red
    heavy:       '#8a2f3a',
    heavyLight:  '#c8525e',
    heavyDark:   '#4a141c',

    // Accents
    radar:       '#46e86a',
    radarDim:    '#1f7a36',
    amber:       '#f0a824',
    amberLight:  '#ffd060',
    warning:     '#ff3a24',
    ore:         '#ecc233',     // gold ore / credits
    oreLight:    '#fff0a0',
    plasma:      '#7fd6ff',     // allied shell tracer
    plasmaCore:  '#ffffff',

    // Text
    text:        '#f2ead2',
    textDim:     '#b6a878',
    textGold:    '#ffd970',
  };

  // ---- Player tuning ----------------------------------------------------
  const PLAYER = {
    w: 46,
    h: 54,
    speed: 320,            // px / sec
    fireCooldown: 0.28,    // sec between shots (base)
    bulletSpeed: 620,
    startLives: 3,
    maxLives: 6,
    invulnAfterHit: 1.8,   // sec of mercy invulnerability after losing a life
    spawnY: FIELD.H - 90,
  };

  // ---- Enemy tuning -----------------------------------------------------
  const ENEMY = {
    w: 42,
    h: 46,
    formationCols: 8,
    formationRows: 5,
    gapX: 62,
    gapY: 58,
    marginTop: 92,
    bulletSpeed: 240,
    breatheSpeed: 0.9,     // formation sway speed
    breatheAmp: 18,        // formation sway amplitude (px)
    diveChanceBase: 0.0010,// per-enemy per-frame chance to start a dive
    fireChanceBase: 0.0016,
  };

  // ---- Power-up / crate tuning -----------------------------------------
  const CRATE = {
    size: 34,
    fallSpeed: 95,
    dropChance: 0.20,      // chance an enemy drops a crate on death
    spinSpeed: 1.6,
  };

  // Power-up durations (seconds). 0 == instant / one-shot.
  const POWERUP_DURATION = {
    rapid:  9,
    spread: 11,
    shield: 7,    // "Iron Curtain"
    repair: 0,    // instant +1 life
    ore:    0,    // instant score
    nuke:   0,    // instant screen clear
    speed:  10,
  };

  const SCORE = {
    grunt:   100,
    heavy:   250,
    elite:   400,
    boss:    5000,
    crate:   50,
    oreCrate: 750,
    waveClear: 1000,
  };

  global.CONFIG = { FIELD, PALETTE, PLAYER, ENEMY, CRATE, POWERUP_DURATION, SCORE };
})(typeof window !== 'undefined' ? window : globalThis);
