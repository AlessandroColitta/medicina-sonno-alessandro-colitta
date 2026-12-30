/**
 * Realistic Single-Channel Sleep EEG Widget (C3-M2, 15-second epoch)
 * Features:
 * - Organic 1/f mixed-frequency N2 background (theta 4-7 Hz, low-amp delta, subtle alpha/beta micro-ripples)
 * - Unmistakable clinical K-complexes (negative deflection UP, followed by positive deflection DOWN)
 * - Fusiform sleep spindles (12-14 Hz sigma bursts, often following K-complexes)
 * - Subtle 1-second polysomnography vertical grid ticks
 */
(function () {
  const canvas = document.getElementById('eeg-canvas');
  const card = document.getElementById('eeg-cv-card');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let userPaused = false;
  let inViewport = true;
  let hovered = false;
  let rafId = null;
  let phase = 0;
  let lastTime = 0;
  let width = 320;
  let height = 66;

  // Pre-computed broadband 1/f background oscillators (deterministic phases for organic clinical texture)
  const BG_COMPONENTS = [
    { f: 0.9, a: 0.085, p: 0.4 },
    { f: 1.6, a: 0.075, p: 2.1 },
    { f: 2.4, a: 0.068, p: 4.5 },
    { f: 3.3, a: 0.062, p: 1.2 },
    { f: 4.4, a: 0.068, p: 3.8 }, // theta band
    { f: 5.3, a: 0.064, p: 5.1 },
    { f: 6.2, a: 0.055, p: 0.9 },
    { f: 7.4, a: 0.044, p: 2.7 },
    { f: 9.1, a: 0.032, p: 4.1 }, // mild alpha
    { f: 11.4, a: 0.024, p: 1.8 },
    { f: 15.8, a: 0.018, p: 3.3 }, // low beta micro-texture
    { f: 21.3, a: 0.014, p: 0.6 },
    { f: 27.9, a: 0.011, p: 5.5 },
  ];

  // Repeating 24-second neurophysiological template containing distinct K-complexes and Sleep Spindles
  const CYCLE_SEC = 24.0;
  const K_EVENTS = [
    { t: 4.2, amp: 1.0, width: 1.0 },
    { t: 13.6, amp: 0.92, width: 1.08 },
    { t: 20.8, amp: 0.86, width: 0.95 },
  ];
  const SPINDLE_EVENTS = [
    { t: 5.55, dur: 0.95, freq: 13.2, amp: 0.34 }, // classic post-K-complex spindle
    { t: 9.8, dur: 0.85, freq: 12.6, amp: 0.28 },
    { t: 15.1, dur: 1.05, freq: 13.6, amp: 0.33 },
    { t: 22.1, dur: 0.78, freq: 12.9, amp: 0.27 },
  ];

  function isPaused() {
    return userPaused || reducedMotionQuery.matches || document.hidden || !inViewport;
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    width = rect.width;
    height = rect.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderWave(phase);
  }

  function cyclicDelta(t, center) {
    let d = ((t - center) % CYCLE_SEC + CYCLE_SEC) % CYCLE_SEC;
    if (d > CYCLE_SEC * 0.5) d -= CYCLE_SEC;
    return d;
  }

  /**
   * Returns clinical EEG voltage in normalized units where NEGATIVE is UP (y decreases).
   */
  function sampleClinicalEEG(t, boost) {
    // 1. Mixed-frequency 1/f background activity
    let v = 0;
    const twoPi = Math.PI * 2;
    for (let i = 0; i < BG_COMPONENTS.length; i++) {
      const c = BG_COMPONENTS[i];
      v += c.a * Math.sin(twoPi * c.f * t + c.p);
    }

    // 2. K-Complexes: sharp negative (UP -> negative screen Y) followed by broader positive (DOWN)
    for (let i = 0; i < K_EVENTS.length; i++) {
      const k = K_EVENTS[i];
      const dt = cyclicDelta(t, k.t);
      if (Math.abs(dt) < 1.6) {
        const w = k.width;
        // Sharp upward negative peak (~0.18s width) + broader downward positive trough (~0.32s width)
        const negUp = -0.82 * k.amp * Math.exp(-Math.pow(dt / (0.14 * w), 2));
        const posDown = 0.56 * k.amp * Math.exp(-Math.pow((dt - 0.34 * w) / (0.24 * w), 2));
        v += negUp + posDown;
      }
    }

    // 3. Sleep Spindles: 12-14 Hz fusiform sigma bursts
    for (let i = 0; i < SPINDLE_EVENTS.length; i++) {
      const sp = SPINDLE_EVENTS[i];
      const dt = cyclicDelta(t, sp.t);
      if (Math.abs(dt) < sp.dur * 1.4) {
        const env = Math.exp(-Math.pow(dt / (sp.dur * 0.42), 2));
        const amp = boost ? sp.amp * 1.25 : sp.amp;
        v += amp * env * Math.sin(twoPi * sp.freq * dt);
      }
    }

    return v;
  }

  function renderWave(tOffset) {
    ctx.clearRect(0, 0, width, height);

    const timeSpan = 15.0; // 15-second clinical epoch
    const midY = height * 0.54;
    const ampScale = height * 0.38;

    // Subtle 1-second PSG grid lines + isoelectric baseline
    ctx.save();
    ctx.strokeStyle = 'rgba(130, 174, 206, 0.09)';
    ctx.lineWidth = 1;
    for (let s = 1; s < 15; s++) {
      const gx = (s / timeSpan) * width;
      ctx.beginPath();
      ctx.moveTo(gx, 2);
      ctx.lineTo(gx, height - 2);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(130, 174, 206, 0.14)';
    ctx.setLineDash([3, 5]);
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(width, midY);
    ctx.stroke();
    ctx.restore();

    // Main clinical EEG trace (matching normal text color #a8c0d6)
    const grad = ctx.createLinearGradient(0, 0, width, 0);
    grad.addColorStop(0, 'rgba(168, 192, 214, 0.48)');
    grad.addColorStop(0.2, '#a8c0d6');
    grad.addColorStop(0.85, hovered ? '#d0e0ee' : '#a8c0d6');
    grad.addColorStop(1, '#dce9f4');

    ctx.strokeStyle = grad;
    ctx.lineWidth = hovered ? 1.65 : 1.45;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Dense horizontal sampling (1px) so 13 Hz sleep spindles render crisply across 15s
    let lastX = 0;
    let lastY = midY;
    ctx.beginPath();
    for (let x = 0; x <= width; x += 1) {
      const t = tOffset + (x / width) * timeSpan;
      const y = Math.max(4, Math.min(height - 4, midY + sampleClinicalEEG(t, hovered) * ampScale));
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      lastX = x;
      lastY = y;
    }
    ctx.stroke();

    // Subtle live leading stylus dot
    ctx.fillStyle = hovered ? '#eef5fb' : '#a8c0d6';
    ctx.beginPath();
    ctx.arc(lastX - 1, lastY, hovered ? 2.6 : 2.1, 0, Math.PI * 2);
    ctx.fill();
  }

  function tick(now) {
    if (isPaused()) {
      rafId = null;
      return;
    }
    const dt = Math.min((now - (lastTime || now)) * 0.001, 0.05);
    lastTime = now;
    phase += dt * (hovered ? 1.25 : 0.95); // near real-time 1s/s sweep
    renderWave(phase);
    rafId = window.requestAnimationFrame(tick);
  }

  function start() {
    if (isPaused()) {
      renderWave(0.8); // static frame clearly displaying 2 K-complexes + 2 spindles
      return;
    }
    if (!rafId) {
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(tick);
    }
  }

  function stop() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    renderWave(0.8);
  }

  if (card) {
    card.addEventListener('mouseenter', () => {
      hovered = true;
      if (isPaused()) renderWave(0.8);
    });
    card.addEventListener('mouseleave', () => {
      hovered = false;
      if (isPaused()) renderWave(0.8);
    });
    card.addEventListener('focus', () => {
      hovered = true;
    });
    card.addEventListener('blur', () => {
      hovered = false;
    });
  }

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        inViewport = Boolean(entries[0] && entries[0].isIntersecting);
        if (inViewport) start();
        else stop();
      },
      { threshold: 0.05 }
    );
    io.observe(canvas);
  }

  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  reducedMotionQuery.addEventListener('change', () => (isPaused() ? stop() : start()));
  window.addEventListener('site:motion-toggle', (e) => {
    userPaused = Boolean(e.detail && e.detail.paused);
    if (userPaused) stop();
    else start();
  });

  resize();
  start();
})();
