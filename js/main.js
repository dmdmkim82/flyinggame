/* =========================================================================
 * RED FRONT — Bootstrap
 * Wires DOM, scales the canvas crisply, starts the loop, and supports the
 * ?scene=… screenshot mode used by the visual-review pipeline.
 * ====================================================================== */
(function () {
  'use strict';
  const { FIELD } = window.CONFIG;

  function $(id) { return document.getElementById(id); }

  function fitCanvas(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = FIELD.W * dpr;
    canvas.height = FIELD.H * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
  }

  function boot() {
    const canvas = $('game');
    fitCanvas(canvas);

    const dom = {
      radar: $('radar'),
      score: $('score'), hiscore: $('hiscore'),
      wave: $('wave'), credits: $('credits'),
      lives: $('lives'), powList: $('pow-list'),
      screenTitle: $('screen-title'), screenPause: $('screen-pause'), screenOver: $('screen-over'),
      finalScore: $('final-score'), finalWave: $('final-wave'),
    };

    const params = new URLSearchParams(location.search);
    const scene = params.get('scene');

    window.Input.bind();
    const game = new window.Game(canvas, { dom, snapshot: !!scene });
    window.__GAME = game;

    // Populate the sidebar legend with the *actual* mini supply-crate sprites
    // so the legend matches the in-game drops 1:1 (director note #6).
    document.querySelectorAll('.legend-list li[data-crate]').forEach((li) => {
      const spr = window.Sprites.crateLegend[li.getAttribute('data-crate')];
      const holder = li.querySelector('.cr-ico');
      if (!spr || !holder) return;
      const cv = document.createElement('canvas');
      cv.width = spr.width; cv.height = spr.height; cv.className = 'cr-ico-cv';
      cv.getContext('2d').drawImage(spr, 0, 0);
      holder.appendChild(cv);
    });

    // Button wiring
    const startBtns = document.querySelectorAll('[data-action="start"]');
    startBtns.forEach((b) => b.addEventListener('click', () => game.startGame()));
    const resumeBtn = $('btn-resume');
    if (resumeBtn) resumeBtn.addEventListener('click', () => game._togglePause());

    if (scene) {
      // Deterministic snapshot for visual review (freeze CSS animations).
      document.documentElement.setAttribute('data-snapshot', '1');
      const render = () => {
        game.setupScene(scene); // re-render now that fonts are guaranteed loaded
        document.documentElement.setAttribute('data-ready', '1');
        window.__READY = true;
      };
      const want = ['700 20px Orbitron', '900 20px Orbitron', '800 20px Orbitron', '600 14px Rajdhani'];
      if (document.fonts && document.fonts.load) {
        Promise.all(want.map((f) => document.fonts.load(f).catch(() => {})))
          .then(() => document.fonts.ready)
          .then(render).catch(render);
      } else { render(); }
    } else {
      game.start();
      // show title overlay initially
      dom.screenTitle && dom.screenTitle.classList.add('show');
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
