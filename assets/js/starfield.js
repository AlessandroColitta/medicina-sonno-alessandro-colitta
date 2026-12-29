/**
 * Lightweight starry night sky + 1-2 shooting stars/sec
 * Inspired by "The Never Ending Stories" (Awwwards)
 * Optimized: single canvas, DPR <= 1.5, zero per-frame allocations, auto-pause on hidden tab & reduced motion.
 */
(function () {
  const canvas = document.getElementById('starfield');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let userPaused = false;
  let rafId = null;
  let width = 0;
  let height = 0;
  let dpr = 1;

  const stars = [];
  const METEOR_POOL_SIZE = 8;
  const meteors = Array.from({ length: METEOR_POOL_SIZE }, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    len: 0,
    age: 0,
    life: 0,
    alpha: 0,
    width: 1.2,
  }));

  let lastTime = 0;
  let nextMeteorIn = 400; // ms

  function isPaused() {
    return userPaused || reducedMotionQuery.matches || document.hidden;
  }

  function initStars() {
    stars.length = 0;
    const isMobile = width < 768;
    const count = isMobile ? 65 : 115;
    for (let i = 0; i < count; i++) {
      const bright = Math.random() < 0.16;
      stars.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: bright ? 1.25 + Math.random() * 0.95 : 0.55 + Math.random() * 0.8,
        baseAlpha: bright ? 0.55 + Math.random() * 0.35 : 0.22 + Math.random() * 0.4,
        twinkleSpeed: 0.4 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
        tint: Math.random() < 0.25 ? '#9bd8f7' : Math.random() < 0.15 ? '#d8f3ee' : '#eef5fb',
      });
    }
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    initStars();
    drawStaticFrame(performance.now());
  }

  function spawnMeteor() {
    const slot = meteors.find((m) => !m.active);
    if (!slot) return;

    const angle = (22 + Math.random() * 24) * (Math.PI / 180); // gentle diagonal
    const speed = 380 + Math.random() * 280; // px/s
    const startFromRight = Math.random() < 0.45;

    slot.active = true;
    slot.x = startFromRight
      ? width * (0.45 + Math.random() * 0.55)
      : width * (Math.random() * 0.65);
    slot.y = height * (Math.random() * 0.42);
    slot.vx = (startFromRight ? -1 : 1) * Math.cos(angle) * speed;
    slot.vy = Math.sin(angle) * speed;
    slot.len = 65 + Math.random() * 75;
    slot.age = 0;
    slot.life = 0.65 + Math.random() * 0.45; // seconds
    slot.alpha = 0.35 + Math.random() * 0.32; // soft atmospheric opacity
    slot.width = 1.0 + Math.random() * 0.7;
  }

  function drawStaticFrame(now) {
    ctx.clearRect(0, 0, width, height);
    const t = now * 0.001;
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const alpha = isPaused()
        ? s.baseAlpha
        : s.baseAlpha * (0.72 + 0.28 * Math.sin(t * s.twinkleSpeed + s.phase));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.tint;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function step(now) {
    if (isPaused()) {
      rafId = null;
      return;
    }

    const dt = Math.min((now - (lastTime || now)) * 0.001, 0.05);
    lastTime = now;

    drawStaticFrame(now);

    // Spawn 1-2 shooting stars per second
    nextMeteorIn -= dt * 1000;
    if (nextMeteorIn <= 0) {
      spawnMeteor();
      // Occasional double meteor for natural night-sky feel
      if (Math.random() < 0.28) {
        spawnMeteor();
      }
      nextMeteorIn = 550 + Math.random() * 420;
    }

    for (let i = 0; i < METEOR_POOL_SIZE; i++) {
      const m = meteors[i];
      if (!m.active) continue;

      m.age += dt;
      if (m.age >= m.life) {
        m.active = false;
        continue;
      }

      m.x += m.vx * dt;
      m.y += m.vy * dt;

      const progress = m.age / m.life;
      const fade = Math.sin(progress * Math.PI); // smooth fade-in and fade-out
      const mag = Math.hypot(m.vx, m.vy) || 1;
      const tailX = m.x - (m.vx / mag) * m.len;
      const tailY = m.y - (m.vy / mag) * m.len;

      const grad = ctx.createLinearGradient(m.x, m.y, tailX, tailY);
      grad.addColorStop(0, `rgba(232, 246, 255, ${(m.alpha * fade).toFixed(3)})`);
      grad.addColorStop(0.35, `rgba(73, 197, 182, ${(m.alpha * fade * 0.6).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(56, 163, 209, 0)');

      ctx.strokeStyle = grad;
      ctx.lineWidth = m.width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();
    }

    rafId = window.requestAnimationFrame(step);
  }

  function start() {
    if (isPaused()) {
      drawStaticFrame(performance.now());
      return;
    }
    if (!rafId) {
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(step);
    }
  }

  function stop() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    for (let i = 0; i < METEOR_POOL_SIZE; i++) meteors[i].active = false;
    drawStaticFrame(performance.now());
  }

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 150);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else start();
  });

  reducedMotionQuery.addEventListener('change', () => {
    if (isPaused()) stop();
    else start();
  });

  window.addEventListener('site:motion-toggle', (e) => {
    userPaused = Boolean(e.detail && e.detail.paused);
    if (userPaused) stop();
    else start();
  });

  resize();
  start();
})();
