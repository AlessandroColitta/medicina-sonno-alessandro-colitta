/**
 * Dynamic Colloquial CV Renderer (from CV Studio data/cv-public.json)
 * + Compact Side-by-Side Research Metrics & Google Scholar SVG Chart
 * + Global Motion Pause Control (WCAG 2.2.2)
 */
(function () {
  // === 1. MOTION PAUSE TOGGLE (WCAG 2.2.2) ===
  const motionBtn = document.getElementById('motion-toggle');
  if (motionBtn) {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let paused = reduced;

    const applyPauseState = () => {
      document.body.classList.toggle('motion-paused', paused);
      motionBtn.textContent = paused ? '▶ Avvia cielo' : '❚❚ Pausa cielo';
    };
    applyPauseState();

    motionBtn.addEventListener('click', () => {
      paused = !paused;
      applyPauseState();
      window.dispatchEvent(new CustomEvent('site:motion-toggle', { detail: { paused } }));
    });
  }

  // === 2. HELPER: SAFE TOKEN RESOLUTION ===
  function resolveMetricsTokens(html, metrics) {
    if (!html || !metrics) return html || '';
    return html
      .replace(/\{\{\s*pub_count\s*\}\}/g, String(metrics.pub_count ?? ''))
      .replace(/\{\{\s*congress_count\s*\}\}/g, String(metrics.congress_count ?? ''))
      .replace(/\{\{\s*first_author_count\s*\}\}/g, String(metrics.first_author_count ?? ''))
      .replace(/\{\{\s*under_review_count\s*\}\}/g, String(metrics.under_review_count ?? ''));
  }

  // === 3. RENDER CV FROM data/cv-public.json ===
  function renderCV(data) {
    const root = document.getElementById('cv-dynamic-root');
    if (!root || !data || !Array.isArray(data.sections)) return;

    const metrics = data.metrics || {};
    const scholarContainer = document.getElementById('scholar-widget-slot');

    const frag = document.createDocumentFragment();

    data.sections.forEach((sec) => {
      const block = document.createElement('div');
      block.className = 'cv-block';
      if (sec.id === 'research') {
        block.id = 'ricerca';
      }

      const h3 = document.createElement('h3');
      h3.className = 'cv-block-title';
      h3.textContent = sec.title || '';
      block.appendChild(h3);

      if (sec.kind === 'research') {
        const prose = document.createElement('div');
        prose.className = 'cv-research-prose';
        prose.innerHTML = resolveMetricsTokens(sec.prose_html || '', metrics);
        block.appendChild(prose);

        // Compact side-by-side dashboard: 2 metrics left + compact Google Scholar chart right
        const dashboard = document.createElement('div');
        dashboard.className = 'research-dashboard';

        const metricsCol = document.createElement('div');
        metricsCol.className = 'cv-metrics-col';
        metricsCol.setAttribute('aria-label', 'Sintesi produzione scientifica');
        metricsCol.innerHTML = `
          <div class="metric-pill">
            <span class="metric-value">${metrics.pub_count ?? '-'}</span>
            <span class="metric-label">Pubblicazioni</span>
          </div>
          <div class="metric-pill">
            <span class="metric-value">${metrics.congress_count ?? '-'}</span>
            <span class="metric-label">Partecipazioni a congressi</span>
          </div>
        `;
        dashboard.appendChild(metricsCol);

        const slot = scholarContainer || document.createElement('div');
        slot.id = 'scholar-widget-slot';
        dashboard.appendChild(slot);

        block.appendChild(dashboard);
      } else {
        const list = document.createElement('div');
        list.className = 'cv-timeline';
        (sec.entries || []).forEach((entry) => {
          const row = document.createElement('div');
          row.className = 'cv-row';

          const dateEl = document.createElement('div');
          dateEl.className = 'cv-date';
          dateEl.textContent = entry.date || '';

          const contentEl = document.createElement('div');
          contentEl.className = 'cv-content';
          contentEl.innerHTML = resolveMetricsTokens(entry.html || '', metrics);

          row.appendChild(dateEl);
          row.appendChild(contentEl);
          list.appendChild(row);
        });
        block.appendChild(list);
      }

      frag.appendChild(block);
    });

    root.innerHTML = '';
    root.appendChild(frag);
  }

  // === 4. RENDER COMPACT GOOGLE SCHOLAR SVG BAR CHART ===
  function renderScholar(data) {
    const slot = document.getElementById('scholar-widget-slot');
    if (!slot || !data) return;

    const m = data.metrics || {};
    const years = Array.isArray(data.citations_per_year) ? data.citations_per_year : [];
    const maxVal = Math.max(...years.map((d) => Number(d.citations) || 0), 1);
    const niceMax = Math.ceil(maxVal / 10) * 10;

    const svgW = 460;
    const svgH = 148;
    const padL = 30;
    const padR = 14;
    const padT = 22;
    const padB = 24;
    const plotW = svgW - padL - padR;
    const plotH = svgH - padT - padB;

    const gridSteps = [0, Math.round(niceMax / 2), niceMax];
    const gridLines = gridSteps
      .map((val) => {
        const y = padT + plotH - (val / niceMax) * plotH;
        return `
          <line x1="${padL}" y1="${y.toFixed(1)}" x2="${svgW - padR}" y2="${y.toFixed(1)}"
                stroke="rgba(168,192,214,0.22)" stroke-dasharray="3 4" stroke-width="1" />
          <text x="${padL - 7}" y="${(y + 3.5).toFixed(1)}" text-anchor="end"
                fill="#a8c0d6" font-family="var(--font-mono)" font-size="10">${val}</text>
        `;
      })
      .join('');

    const barCount = Math.max(years.length, 1);
    const slotW = plotW / barCount;
    const barW = Math.min(50, Math.max(22, slotW * 0.44));

    const barsSvg = years
      .map((item, idx) => {
        const val = Number(item.citations) || 0;
        const h = Math.max(4, (val / niceMax) * plotH);
        const cx = padL + slotW * idx + slotW / 2;
        const x = cx - barW / 2;
        const y = padT + plotH - h;
        return `
          <g class="scholar-bar-group" tabindex="0" role="listitem"
             aria-label="Anno ${item.year}: ${val} citazioni"
             data-year="${item.year}" data-citations="${val}" data-cx="${cx.toFixed(1)}" data-y="${y.toFixed(1)}">
            <rect class="scholar-bar-rect" x="${x.toFixed(1)}" y="${y.toFixed(1)}"
                  width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="4"
                  fill="url(#scholarBarGrad)" />
            <text x="${cx.toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle"
                  fill="#a8c0d6" font-family="var(--font-mono)" font-size="11" font-weight="700">${val}</text>
            <text x="${cx.toFixed(1)}" y="${(svgH - 6).toFixed(1)}" text-anchor="middle"
                  fill="#a8c0d6" font-family="var(--font-mono)" font-size="10.5">${item.year}</text>
          </g>
        `;
      })
      .join('');

    const srRows = years
      .map((item) => `<tr><td>${item.year}</td><td>${item.citations}</td></tr>`)
      .join('');

    const formattedDate = data.updated_at || '';

    slot.innerHTML = `
      <div class="scholar-widget">
        <div class="scholar-header">
          <span class="scholar-title">Citazioni nel tempo</span>
          <div class="scholar-inline-kpis">
            <span>Citazioni <strong>${m.citations_all ?? '-'}</strong></span>
            <span>h-index <strong>${m.h_index_all ?? '-'}</strong></span>
            <span>i10-index <strong>${m.i10_index_all ?? '-'}</strong></span>
          </div>
        </div>

        <figure class="scholar-chart-figure">
          <div class="scholar-chart-wrap">
            <div class="scholar-tooltip" id="scholar-tooltip" role="status" aria-live="polite"></div>
            <svg class="scholar-svg" viewBox="0 0 ${svgW} ${svgH}" role="img"
                 aria-label="Grafico a barre delle citazioni annuali su Google Scholar">
              <title>Citazioni per anno su Google Scholar</title>
              <defs>
                <linearGradient id="scholarBarGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#a8c0d6" />
                  <stop offset="100%" stop-color="rgba(168, 192, 214, 0.5)" />
                </linearGradient>
              </defs>
              ${gridLines}
              <g role="list">${barsSvg}</g>
            </svg>
          </div>
          <figcaption class="visually-hidden">
            Andamento delle citazioni scientifiche su Google Scholar: ${years.map((d) => `${d.year}: ${d.citations}`).join(', ')}.
          </figcaption>
          <table class="visually-hidden">
            <caption>Citazioni annuali su Google Scholar</caption>
            <thead><tr><th scope="col">Anno</th><th scope="col">Citazioni</th></tr></thead>
            <tbody>${srRows}</tbody>
          </table>
        </figure>

        <div class="scholar-footer">
          <span>${formattedDate ? `Google Scholar (${formattedDate})` : 'Google Scholar'}</span>
          <a href="${data.profile_url || 'https://scholar.google.com/citations?user=HKPvho4AAAAJ&hl=en'}"
             target="_blank" rel="noopener noreferrer">
            Profilo completo ↗
          </a>
        </div>
      </div>
    `;

    // Interactive hover & keyboard tooltip
    const tooltip = slot.querySelector('#scholar-tooltip');
    const svgEl = slot.querySelector('.scholar-svg');
    if (tooltip && svgEl) {
      const showTip = (group) => {
        const year = group.getAttribute('data-year');
        const cits = group.getAttribute('data-citations');
        const cx = parseFloat(group.getAttribute('data-cx') || '0');
        const y = parseFloat(group.getAttribute('data-y') || '0');
        const scaleX = svgEl.clientWidth / svgW;
        const scaleY = svgEl.clientHeight / svgH;
        tooltip.textContent = `${year}: ${cits} citazioni`;
        tooltip.style.left = `${(cx * scaleX).toFixed(1)}px`;
        tooltip.style.top = `${Math.max(20, y * scaleY).toFixed(1)}px`;
        tooltip.classList.add('visible');
      };
      const hideTip = () => tooltip.classList.remove('visible');

      slot.querySelectorAll('.scholar-bar-group').forEach((g) => {
        g.addEventListener('mouseenter', () => showTip(g));
        g.addEventListener('mouseleave', hideTip);
        g.addEventListener('focus', () => showTip(g));
        g.addEventListener('blur', hideTip);
      });
    }
  }

  // === 5. LOAD DATA (WITH CACHE-SAFE FETCH) ===
  async function initData() {
    let pubCount = null;
    let citationsAll = null;
    let years = [];

    try {
      const [cvRes, schRes] = await Promise.all([
        fetch('data/cv-public.json', { cache: 'no-cache' }),
        fetch('data/scholar-stats.json', { cache: 'no-cache' }),
      ]);
      if (cvRes.ok) {
        const cvData = await cvRes.json();
        pubCount = cvData.metrics ? cvData.metrics.pub_count : null;
        renderCV(cvData);
      }
      if (schRes.ok) {
        const schData = await schRes.json();
        citationsAll = schData.metrics ? schData.metrics.citations_all : null;
        years = Array.isArray(schData.citations_per_year) ? schData.citations_per_year : [];
        renderScholar(schData);
      }
      window.dispatchEvent(
        new CustomEvent('site:research-data', {
          detail: { pubCount, citationsAll, years },
        })
      );
    } catch (_err) {
      // Static pre-rendered HTML fallback inside index.html remains visible
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initData);
  } else {
    initData();
  }
})();
