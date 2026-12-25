/* Quacky's Car Wash: the landing page's one button.
 *
 * Each ride has two real pictures from the game, muddy and clean, taken from the same spot.
 * Press the button and a curtain of suds sweeps across, leaving the clean one behind it.
 * Press again and the next muddy ride rolls in. prefers-reduced-motion gets a plain fade.
 */
(() => {
  'use strict';

  const hero = document.querySelector('.hero');
  const button = document.getElementById('wash-button');
  if (!hero || !button) return;

  const RIDES = [
    { id: 'icecream', name: 'ice cream van', before: 'The ice cream van has had quite a week.', after: 'Two scoops of sparkle.' },
    { id: 'monster', name: 'monster truck', before: 'The monster truck found a puddle. All of it.', after: 'So that’s what colour it was.' },
    { id: 'bug', name: 'little bug', before: 'There’s a pink car under there somewhere.', after: 'Told you. Pink.' },
    { id: 'hover', name: 'spaceship', before: 'Even spaceships get muddy.', after: 'Ready for lift-off.' },
  ];
  const SWEEP_MS = 1500;
  const GLINT_MS = 1100;
  const FADE_MS = 350;

  const stage = hero.querySelector('.stage');
  const before = hero.querySelector('.pic--before');
  const after = hero.querySelector('.pic--after');
  const canvas = hero.querySelector('.stage__suds');
  const ctx = canvas.getContext('2d');
  const tag = hero.querySelector('.stage__tag');
  const line = document.getElementById('ride-line');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  let ride = 0;
  let state = 'muddy'; // muddy -> washing -> clean -> rolling -> muddy

  const src = (r, shape, when) => `assets/img/rides/${r.id}-${shape}-${when}.webp`;
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));

  /** Loads and decodes a ride's picture for this screen, so nothing pops in half-drawn. */
  function preload(r, when) {
    const img = new Image();
    img.src = src(r, window.matchMedia('(max-width: 819px), (orientation: portrait)').matches ? 'tall' : 'wide', when);
    return img.decode().catch(() => {});
  }

  function setPicture(pic, r, when) {
    pic.querySelector('source').srcset = src(r, 'tall', when);
    pic.querySelector('img').src = src(r, 'wide', when);
  }

  function describe(r, when) {
    stage.setAttribute('aria-label', when === 'after' ? `The ${r.name}, sparkling clean` : `The ${r.name}, covered in mud`);
    line.textContent = r[when];
    tag.textContent = when === 'after' ? 'After' : 'Before';
    hero.classList.toggle('is-clean', when === 'after');
  }

  /* One puff of suds, drawn once and stamped many times. */
  const puff = document.createElement('canvas');
  puff.width = puff.height = 128;
  {
    const g = puff.getContext('2d');
    const k = g.createRadialGradient(42, 38, 6, 64, 64, 62);
    k.addColorStop(0, '#fff');
    k.addColorStop(0.72, '#f4f9ff');
    k.addColorStop(1, '#c3d9f5');
    g.fillStyle = k;
    g.beginPath();
    g.arc(64, 64, 62, 0, 7);
    g.fill();
  }
  const rand = (a, b) => a + Math.random() * (b - a);
  const PUFFS = Array.from({ length: 74 }, (_, i) => ({ y: i / 73, x: rand(-1, 1), r: rand(0.55, 1.35), wob: rand(0, 6.3) }));
  const DROPS = Array.from({ length: 46 }, () => ({ y: Math.random(), lag: rand(0.02, 0.2), r: rand(0.1, 0.4), wob: rand(0, 6.3) }));

  let W = 0;
  let H = 0;
  function resize() {
    const box = stage.getBoundingClientRect();
    const d = Math.min(window.devicePixelRatio || 1, 2);
    W = box.width;
    H = box.height;
    canvas.width = Math.round(W * d);
    canvas.height = Math.round(H * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
  }

  const lean = () => H * 0.07;
  const size = () => Math.max(20, Math.min(44, H * 0.055));

  function drawCurtain(x, t) {
    ctx.clearRect(0, 0, W, H);
    const s = size();
    ctx.globalAlpha = 0.85;
    for (const p of DROPS) {
      const px = x - p.lag * W * 0.6 + lean() * (1 - 2 * p.y);
      ctx.drawImage(puff, px, p.y * H + Math.sin(t * 5 + p.wob) * 8 + p.lag * 90, p.r * s, p.r * s);
    }
    ctx.globalAlpha = 1;
    for (const p of PUFFS) {
      const r = p.r * s * (1 + 0.1 * Math.sin(t * 9 + p.wob));
      const px = x + lean() * (1 - 2 * p.y) + p.x * s * 0.6;
      ctx.drawImage(puff, px - r, p.y * H - r + Math.cos(t * 6 + p.wob) * 4, r * 2, r * 2);
    }
  }

  function star(x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const k = i % 2 ? r * 0.16 : r;
      ctx.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
    }
    ctx.closePath();
    ctx.fill();
  }

  const GLINTS = [[0.34, 0.34, 0], [0.62, 0.3, 0.12], [0.48, 0.46, 0.22], [0.7, 0.48, 0.32], [0.3, 0.52, 0.4], [0.56, 0.22, 0.46]];
  function drawGlints(t) {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    for (const [gx, gy, at] of GLINTS) {
      const k = (t - at) / 0.5;
      if (k > 0 && k < 1) star(gx * W, gy * H, Math.sin(k * Math.PI) * Math.max(16, H * 0.045));
    }
  }

  function clip(x) {
    const l = lean();
    after.style.clipPath = `polygon(0 0, ${x + l}px 0, ${x - l}px 100%, 0 100%)`;
  }

  function run(ms, step) {
    return new Promise((done) => {
      const t0 = performance.now();
      const tick = (now) => {
        const k = Math.min(1, Math.max(0, (now - t0) / ms));
        step(k, (now - t0) / 1000);
        if (k < 1) requestAnimationFrame(tick);
        else done();
      };
      requestAnimationFrame(tick);
    });
  }

  async function wash() {
    state = 'washing';
    const r = RIDES[ride];
    const next = RIDES[(ride + 1) % RIDES.length];
    await preload(r, 'after');
    after.classList.add('is-shown');
    if (calm.matches) {
      after.style.clipPath = 'none';
      after.style.opacity = '1';
    } else {
      after.style.opacity = '1';
      resize();
      const from = -lean() - size() * 2;
      const to = W + lean() + size() * 2;
      await run(SWEEP_MS, (k, t) => {
        const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        const x = from + (to - from) * e;
        clip(x);
        drawCurtain(x, t);
      });
      after.style.clipPath = 'none';
    }
    describe(r, 'after');
    button.textContent = 'Next muddy ride';
    state = 'clean';
    if (!calm.matches) run(GLINT_MS, (k) => state === 'clean' && drawGlints(k * 1.1)).then(() => ctx.clearRect(0, 0, W, H));
    preload(next, 'before').then(() => preload(next, 'after'));
  }

  async function rollIn() {
    state = 'rolling';
    ride = (ride + 1) % RIDES.length;
    const r = RIDES[ride];
    await preload(r, 'before');
    ctx.clearRect(0, 0, W, H);
    setPicture(before, r, 'before');
    describe(r, 'before');
    after.style.opacity = '0';
    await wait(calm.matches ? 0 : FADE_MS);
    after.classList.remove('is-shown');
    setPicture(after, r, 'after');
    button.textContent = 'Wash it!';
    state = 'muddy';
  }

  button.addEventListener('click', () => {
    if (state === 'muddy') wash();
    else if (state === 'clean') rollIn();
  });
  window.addEventListener('resize', () => { if (state !== 'washing') ctx.clearRect(0, 0, W, H); });
  button.hidden = false;
  if (document.readyState === 'complete') preload(RIDES[0], 'after');
  else window.addEventListener('load', () => preload(RIDES[0], 'after'));
})();
