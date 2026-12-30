/**
 * Activity Widgets:
 * - Card 3 (Ricerca scientifica): dynamic mini citation spark-bars from data/scholar-stats.json
 * - Card 4 (Novita in medicina del sonno): interactive 24h Circadian Rhythm Curve canvas
 */
(function () {
  // === Card 3: Mini Citation Bars ===
  window.addEventListener('site:research-data', (e) => {
    const detail = e.detail || {};
    const pubEl = document.getElementById('mini-pub-count');
    const citEl = document.getElementById('mini-cit-count');
    const svg = document.getElementById('research-mini-svg');

    if (pubEl && detail.pubCount != null) {
      pubEl.textContent = String(detail.pubCount);
    }
    if (citEl && detail.citationsAll != null) {
      citEl.textContent = String(detail.citationsAll);
    }
    if (svg && Array.isArray(detail.years) && detail.years.length > 0) {
      const years = detail.years.slice(-5);
      const maxVal = Math.max(...years.map((d) => Number(d.citations) || 0), 1);
      const w = 175;
      const h = 76;
      const padL = 8;
      const padR = 8;
      const padT = 16;
      const padB = 18;
      const plotW = w - padL - padR;
      const plotH = h - padT - padB;
      const slot = plotW / years.length;
      const barW = Math.min(30, Math.max(14, slot * 0.52));

      const bars = years
        .map((d, idx) => {
          const val = Number(d.citations) || 0;
          const bh = Math.max(4, (val / maxVal) * plotH);
          const cx = padL + slot * idx + slot / 2;
          const x = cx - barW / 2;
          const y = padT + plotH - bh;
          return `
            <rect class="research-mini-bar" x="${x.toFixed(1)}" y="${y.toFixed(1)}"
                  width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="3"
                  fill="url(#miniBarGrad)" />
            <text x="${cx.toFixed(1)}" y="${(y - 4).toFixed(1)}" text-anchor="middle"
                  fill="#a8c0d6" font-family="var(--font-mono)" font-size="9" font-weight="700">${val}</text>
            <text x="${cx.toFixed(1)}" y="${(h - 4).toFixed(1)}" text-anchor="middle"
                  fill="#a8c0d6" font-family="var(--font-mono)" font-size="8.5">${d.year}</text>
          `;
        })
        .join('');

      svg.innerHTML = `
        <defs>
          <linearGradient id="miniBarGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#a8c0d6" />
            <stop offset="100%" stop-color="rgba(168, 192, 214, 0.5)" />
          </linearGradient>
        </defs>
        <line x1="${padL}" y1="${padT + plotH}" x2="${w - padR}" y2="${padT + plotH}"
              stroke="rgba(130,174,206,0.25)" stroke-width="1" />
        ${bars}
      `;
    }
  });

  // === Card 4: 24h Circadian Rhythm Curve (Process C alertness / core temp) ===
  const canvas = document.getElementById('circadian-canvas');
  const card = document.getElementById('news-activity-card');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let inViewport = true;
  let hovered = false;
  let rafId = null;
  let hourPos = 21.0; // starts in evening sleep-onset phase
  let lastTime = 0;
  let width = 320;
  let height = 66;

  function isPaused() {
    return reducedMotionQuery.matches || document.hidden || !inViewport;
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
    draw(hourPos);
  }

  /**
   * Realistic 24h circadian alertness curve in [-1, 1]:
   * - Deep nocturnal nadir around 04:00
   * - Morning rise, gentle post-prandial dip around 14:30
   * - Evening wake-maintenance zone peak around 19:00
   * - Melatonin onset decline after 21:30
   */
  function circadianValue(h) {
    const rad = (2 * Math.PI * (h - 10.2)) / 24;
    const base = Math.sin(rad);
    // Subtle post-prandial dip (~14:30) and evening peak (~19:30)
    const dip = -0.22 * Math.exp(-Math.pow((h - 14.4) / 1.7, 2));
    const evePeak = 0.24 * Math.exp(-Math.pow((h - 19.2) / 2.2, 2));
    return Math.max(-1, Math.min(1, base * 0.78 + dip + evePeak));
  }

  function hourToXY(h) {
    const padX = 6;
    const x = padX + (h / 24) * (width - padX * 2);
    const midY = height * 0.52;
    const amp = height * 0.36;
    const y = midY - circadianValue(h) * amp;
    return { x, y };
  }

  function draw(currentHour) {
    ctx.clearRect(0, 0, width, height);

    const padX = 6;
    const plotW = width - padX * 2;

    // Subtle night shading bands (00h-06h and 22h-24h)
    ctx.fillStyle = 'rgba(18, 52, 88, 0.26)';
    ctx.fillRect(padX, 2, plotW * (6 / 24), height - 4);
    ctx.fillRect(padX + plotW * (22 / 24), 2, plotW * (2 / 24), height - 4);

    // Subtle dashed horizontal midline
    ctx.save();
    ctx.strokeStyle = 'rgba(130, 174, 206, 0.14)';
    ctx.setLineDash([3, 5]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, height * 0.52);
    ctx.lineTo(width - padX, height * 0.52);
    ctx.stroke();
    ctx.restore();

    // Soft area fill under circadian curve
    const areaGrad = ctx.createLinearGradient(0, 4, 0, height);
    areaGrad.addColorStop(0, 'rgba(73, 197, 182, 0.16)');
    areaGrad.addColorStop(1, 'rgba(56, 163, 209, 0.0)');

    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const h = (i / 120) * 24;
      const pt = hourToXY(h);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.lineTo(width - padX, height - 2);
    ctx.lineTo(padX, height - 2);
    ctx.closePath();
    ctx.fillStyle = areaGrad;
    ctx.fill();

    // Main circadian curve stroke (night cerulean -> day teal/gold -> night cerulean)
    const strokeGrad = ctx.createLinearGradient(padX, 0, width - padX, 0);
    strokeGrad.addColorStop(0, '#38a3d1');
    strokeGrad.addColorStop(0.28, '#49c5b6');
    strokeGrad.addColorStop(0.55, '#e6d24c');
    strokeGrad.addColorStop(0.8, '#49c5b6');
    strokeGrad.addColorStop(1, '#38a3d1');

    ctx.strokeStyle = strokeGrad;
    ctx.lineWidth = hovered ? 2.2 : 1.8;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const h = (i / 120) * 24;
      const pt = hourToXY(h);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();

    // Moving minimalist Sun (day: 06h-20h) and Crescent Moon (night: 20h-06h) with smooth dawn/dusk crossfade
    const pos = hourToXY(currentHour);

    // Smooth day weight in [0, 1] transitioning around 06:00 and 20:00
    let dayAlpha = 0;
    if (currentHour >= 5.2 && currentHour <= 6.8) {
      dayAlpha = (currentHour - 5.2) / 1.6;
    } else if (currentHour > 6.8 && currentHour < 19.2) {
      dayAlpha = 1;
    } else if (currentHour >= 19.2 && currentHour <= 20.8) {
      dayAlpha = 1 - (currentHour - 19.2) / 1.6;
    }
    const nightAlpha = 1 - dayAlpha;

    // Soft glow halo behind the celestial icon
    const haloR = hovered ? 16 : 13;
    const halo = ctx.createRadialGradient(pos.x, pos.y, 1, pos.x, pos.y, haloR);
    if (dayAlpha >= 0.5) {
      halo.addColorStop(0, `rgba(230, 210, 76, ${(0.45 * dayAlpha).toFixed(3)})`);
    } else {
      halo.addColorStop(0, `rgba(124, 230, 217, ${(0.42 * nightAlpha).toFixed(3)})`);
    }
    halo.addColorStop(1, 'rgba(56, 163, 209, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, haloR, 0, Math.PI * 2);
    ctx.fill();

    // Draw minimalist Sun icon (golden circle + 8 tiny rays)
    if (dayAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = dayAlpha;
      ctx.translate(pos.x, pos.y);
      const rSun = hovered ? 4.4 : 3.9;
      ctx.fillStyle = '#e6d24c';
      ctx.beginPath();
      ctx.arc(0, 0, rSun, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#e6d24c';
      ctx.lineWidth = 1.25;
      ctx.lineCap = 'round';
      for (let k = 0; k < 8; k++) {
        const ang = (k * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * (rSun + 2.1), Math.sin(ang) * (rSun + 2.1));
        ctx.lineTo(Math.cos(ang) * (rSun + 4.2), Math.sin(ang) * (rSun + 4.2));
        ctx.stroke();
      }
      ctx.restore();
    }

    // Draw minimalist Crescent Moon icon (using two overlapping arcs)
    if (nightAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = nightAlpha;
      ctx.translate(pos.x, pos.y);
      const rMoon = hovered ? 6.2 : 5.5;
      ctx.fillStyle = '#cdebf7';
      ctx.beginPath();
      ctx.arc(0, 0, rMoon, 0.35 * Math.PI, 1.75 * Math.PI, false);
      ctx.arc(rMoon * 0.48, -rMoon * 0.22, rMoon * 0.82, 1.55 * Math.PI, 0.55 * Math.PI, true);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function tick(now) {
    if (isPaused()) {
      rafId = null;
      return;
    }
    const dt = Math.min((now - (lastTime || now)) * 0.001, 0.05);
    lastTime = now;
    hourPos = (hourPos + dt * (hovered ? 3.6 : 1.6)) % 24;
    draw(hourPos);
    rafId = window.requestAnimationFrame(tick);
  }

  function start() {
    if (isPaused()) {
      draw(19.2);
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
    draw(19.2);
  }

  if (card) {
    card.addEventListener('mouseenter', () => {
      hovered = true;
      if (isPaused()) draw(19.2);
    });
    card.addEventListener('mouseleave', () => {
      hovered = false;
      if (isPaused()) draw(19.2);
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

  resize();
  start();
})();
