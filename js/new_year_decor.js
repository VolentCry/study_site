(function () {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const SYNC_STORAGE_KEY = 'neshkola_site_settings_sync';

  const BULB_PALETTE = [
    { fill: '#fbbf24', halo: 'rgba(251, 191, 36, 0.85)' },   // Gold
    { fill: '#38bdf8', halo: 'rgba(56, 189, 248, 0.85)' },   // Ice cyan
    { fill: '#c084fc', halo: 'rgba(192, 132, 252, 0.85)' },  // Brand lavender
    { fill: '#fb7185', halo: 'rgba(251, 113, 133, 0.85)' },  // Festive coral
    { fill: '#34d399', halo: 'rgba(52, 211, 153, 0.85)' }    // Mint
  ];

  // Three asymmetrical organic snowdrift contours (viewBox 0 0 400 26)
  // Variant 1 keeps the top-left slim (~6px) so .sim-badge (top: 1rem, left: 1rem) stays fully clear
  const SNOWDRIFT_VARIANTS = [
    {
      ice: 'M0,0 L400,0 L400,15 C365,24 318,22 280,14 C242,7 205,19 162,16 C120,13 88,6 48,9 C24,11 10,8 0,6 Z',
      main: 'M0,0 L400,0 L400,12 C365,21 318,19 280,11 C242,4 205,16 162,13 C120,10 88,3.5 48,6.5 C24,8.5 10,5.5 0,4 Z',
      sheen: 'M0,3.5 C10,5 24,8 48,6 C88,3 120,9.5 162,12.5 C205,15.5 242,3.5 280,10.5 C318,18.5 365,20.5 400,11.5',
      sparkles: [
        { cx: 165, cy: 7, r: 1.3 },
        { cx: 335, cy: 11, r: 1.5 }
      ]
    },
    {
      ice: 'M0,0 L400,0 L400,12 C360,9 322,20 278,18 C236,16 206,7 166,11 C124,15 86,23 44,17 C20,14 8,16 0,13 Z',
      main: 'M0,0 L400,0 L400,9.5 C360,6.5 322,17 278,15 C236,13 206,4.5 166,8.5 C124,12.5 86,20 44,14 C20,11 8,13 0,10.5 Z',
      sheen: 'M0,10 C8,12.5 20,10.5 44,13.5 C86,19.5 124,12 166,8 C206,4 236,12.5 278,14.5 C322,16.5 360,6 400,9',
      sparkles: [
        { cx: 68, cy: 9, r: 1.4 },
        { cx: 288, cy: 9, r: 1.2 }
      ]
    },
    {
      ice: 'M0,0 L400,0 L400,18 C362,23 324,12 284,10 C244,8 212,21 170,19 C130,17 94,7 52,13 C26,17 10,14 0,11 Z',
      main: 'M0,0 L400,0 L400,15 C362,20 324,9.5 284,7.5 C244,5.5 212,18 170,16 C130,14 94,4.5 52,10.5 C26,14 10,11.5 0,8.5 Z',
      sheen: 'M0,8 C10,11 26,13.5 52,10 C94,4 130,13.5 170,15.5 C212,17.5 244,5 284,7 C324,9 362,19.5 400,14.5',
      sparkles: [
        { cx: 185, cy: 9.5, r: 1.4 },
        { cx: 365, cy: 10.5, r: 1.3 }
      ]
    }
  ];

  let isDecorEnabled = false;
  let snowCanvas = null;
  let snowCtx = null;
  let snowFlakes = [];
  let snowRafId = null;
  let snowWidth = 0;
  let snowHeight = 0;
  let resizeTimer = null;

  const reducedMotionQuery = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };

  function isLightTheme() {
    return document.documentElement.getAttribute('data-theme') === 'light';
  }

  function ensureSvgDefs() {
    if (document.getElementById('ny-decor-svg-defs')) return;
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.id = 'ny-decor-svg-defs';
    svg.setAttribute('class', 'ny-svg-defs');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = `
      <defs>
        <linearGradient id="ny-snow-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" class="ny-stop-top"></stop>
          <stop offset="55%" class="ny-stop-mid"></stop>
          <stop offset="100%" class="ny-stop-bot"></stop>
        </linearGradient>
      </defs>
    `;
    document.body.prepend(svg);
  }

  // --- 1. GARLANDS ---
  function buildGarlandSvg(containerWidth, colorOffset) {
    const w = Math.max(320, Math.ceil(containerWidth || window.innerWidth));
    const segmentW = 152;
    const count = Math.ceil(w / segmentW);
    const totalW = count * segmentW;

    let wiresMarkup = '';
    let bulbsMarkup = '';

    // Curve: P0(0,2), P1(76,12), P2(152,2)
    // y(t) = (1-t)^2*2 + 2*(1-t)*t*12 + t^2*2
    const tPoints = [0.16, 0.39, 0.61, 0.84];

    for (let seg = 0; seg < count; seg++) {
      const x0 = seg * segmentW;
      const xm = x0 + segmentW / 2;
      const x1 = x0 + segmentW;
      wiresMarkup += `M${x0},2 Q${xm},12 ${x1},2 `;

      tPoints.forEach((t, idx) => {
        const bx = x0 + t * segmentW;
        const by = (1 - t) * (1 - t) * 2 + 2 * (1 - t) * t * 12 + t * t * 2;
        const globalIdx = seg * tPoints.length + idx + colorOffset;
        const palette = BULB_PALETTE[globalIdx % BULB_PALETTE.length];
        const phase = globalIdx % 4;
        const tilt = (t - 0.5) * -14;

        bulbsMarkup += `
          <g transform="translate(${bx.toFixed(1)}, ${by.toFixed(1)}) rotate(${tilt.toFixed(1)})">
            <circle class="ny-bulb-halo" data-phase="${phase}" cx="0" cy="9.5" r="7.5" fill="${palette.halo}" />
            <rect class="ny-bulb-socket" x="-1.8" y="0" width="3.6" height="3.2" rx="0.8" />
            <path class="ny-bulb-glass" data-phase="${phase}" d="M0,3 C2.9,3 4.2,6.2 4.2,8.8 C4.2,11.6 2.3,13.6 0,13.6 C-2.3,13.6 -4.2,11.6 -4.2,8.8 C-4.2,6.2 -2.9,3 0,3 Z" fill="${palette.fill}" />
            <ellipse cx="-1.1" cy="7.4" rx="0.9" ry="1.8" fill="rgba(255,255,255,0.65)" />
          </g>
        `;
      });
    }

    return `<svg viewBox="0 0 ${totalW} 26" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <path class="ny-garland-wire" d="${wiresMarkup.trim()}" />
      ${bulbsMarkup}
    </svg>`;
  }

  function mountGarlands() {
    const targets = [
      { el: document.querySelector('.site-header'), cls: 'ny-garland ny-garland-header', offset: 0 },
      { el: document.querySelector('.vault-banner'), cls: 'ny-garland ny-garland-vault', offset: 2 },
      { el: document.querySelector('.hero-hud-card'), cls: 'ny-garland ny-garland-vault', offset: 1 },
      { el: document.querySelector('.parent-hero-card'), cls: 'ny-garland ny-garland-vault', offset: 1 },
      { el: document.querySelector('.site-footer'), cls: 'ny-garland ny-garland-footer', offset: 3 },
      { el: document.querySelector('.profile-footer'), cls: 'ny-garland ny-garland-footer', offset: 3 }
    ];

    targets.forEach(({ el, cls, offset }) => {
      if (!el) return;
      let garland = el.querySelector(':scope > .ny-garland');
      if (!garland) {
        garland = document.createElement('div');
        garland.className = cls;
        garland.setAttribute('aria-hidden', 'true');
        el.appendChild(garland);
      }
      garland.innerHTML = buildGarlandSvg(el.clientWidth || window.innerWidth, offset);
      requestAnimationFrame(() => garland.classList.add('is-visible'));
    });
  }

  function removeGarlands() {
    document.querySelectorAll('.ny-garland').forEach((g) => g.remove());
  }

  // --- 2. CARD SNOWDRIFTS ("СУГРОБЫ") ---
  function buildSnowdriftSvg(variantIndex) {
    const v = SNOWDRIFT_VARIANTS[variantIndex % SNOWDRIFT_VARIANTS.length];
    const sparkles = v.sparkles
      .map((s) => `<circle class="ny-snowdrift-sparkle" cx="${s.cx}" cy="${s.cy}" r="${s.r}" />`)
      .join('');
    return `<svg viewBox="0 0 400 26" preserveAspectRatio="none" aria-hidden="true">
      <path class="ny-snowdrift-ice" d="${v.ice}" />
      <path class="ny-snowdrift-main" d="${v.main}" />
      <path class="ny-snowdrift-sheen" d="${v.sheen}" />
      ${sparkles}
    </svg>`;
  }

  function mountSnowdrifts() {
    const cardGroups = [
      { selector: '.subject-card', extraClass: '', fixedVariant: null },
      { selector: '.sim-card', extraClass: 'ny-snowdrift--sim', fixedVariant: 0 },
      { selector: '.compare-card', extraClass: '', fixedVariant: null },
      { selector: '.diagnostic-panel', extraClass: '', fixedVariant: 1 }
    ];

    let runningIdx = 0;
    cardGroups.forEach(({ selector, extraClass, fixedVariant }) => {
      document.querySelectorAll(selector).forEach((card) => {
        if (card.querySelector(':scope > .ny-snowdrift')) return;
        const drift = document.createElement('div');
        drift.className = extraClass ? `ny-snowdrift ${extraClass}` : 'ny-snowdrift';
        drift.setAttribute('aria-hidden', 'true');
        const variantIdx = fixedVariant !== null ? fixedVariant : runningIdx;
        drift.innerHTML = buildSnowdriftSvg(variantIdx);
        card.prepend(drift);
        runningIdx++;
        requestAnimationFrame(() => drift.classList.add('is-visible'));
      });
    });
  }

  function removeSnowdrifts() {
    document.querySelectorAll('.ny-snowdrift').forEach((d) => d.remove());
  }

  // --- 3. FALLING SNOW ---
  function createFlake(startTop) {
    const isCrystal = Math.random() < 0.2;
    const radius = isCrystal ? (Math.random() * 1.6 + 2.6) : (Math.random() * 1.9 + 1.1);
    return {
      x: Math.random() * snowWidth,
      y: startTop ? Math.random() * -snowHeight * 0.25 : Math.random() * snowHeight,
      radius,
      speedY: 0.35 + (radius / 4.2) * 0.78 + Math.random() * 0.25,
      driftAmp: 0.22 + Math.random() * 0.45,
      driftFreq: 0.008 + Math.random() * 0.012,
      driftPhase: Math.random() * Math.PI * 2,
      opacity: 0.36 + Math.random() * 0.48,
      isCrystal,
      rotation: Math.random() * Math.PI,
      rotSpeed: (Math.random() - 0.5) * 0.012
    };
  }

  function sizeSnowCanvas() {
    if (!snowCanvas || !snowCtx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    snowWidth = window.innerWidth || document.documentElement.clientWidth || 1280;
    snowHeight = window.innerHeight || 800;
    snowCanvas.width = Math.floor(snowWidth * dpr);
    snowCanvas.height = Math.floor(snowHeight * dpr);
    snowCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const targetCount = Math.min(58, Math.max(24, Math.floor((snowWidth * snowHeight) / 26000)));
    if (snowFlakes.length < targetCount) {
      while (snowFlakes.length < targetCount) {
        snowFlakes.push(createFlake(false));
      }
    } else if (snowFlakes.length > targetCount) {
      snowFlakes.length = targetCount;
    }
  }

  function drawCrystal(x, y, r, rot, color, alpha) {
    snowCtx.save();
    snowCtx.translate(x, y);
    snowCtx.rotate(rot);
    snowCtx.strokeStyle = color;
    snowCtx.globalAlpha = alpha;
    snowCtx.lineWidth = 1.05;
    snowCtx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const ang = (Math.PI / 3) * i;
      const dx = Math.cos(ang) * r;
      const dy = Math.sin(ang) * r;
      snowCtx.beginPath();
      snowCtx.moveTo(-dx, -dy);
      snowCtx.lineTo(dx, dy);
      snowCtx.stroke();
    }
    snowCtx.restore();
  }

  function renderSnowFrame() {
    if (!isDecorEnabled || !snowCanvas || !snowCtx) {
      snowRafId = null;
      return;
    }

    snowCtx.clearRect(0, 0, snowWidth, snowHeight);
    const light = isLightTheme();
    const animate = !reducedMotionQuery.matches && !document.hidden;

    for (let i = 0; i < snowFlakes.length; i++) {
      const f = snowFlakes[i];
      if (animate) {
        f.driftPhase += f.driftFreq;
        f.y += f.speedY;
        f.x += Math.sin(f.driftPhase) * f.driftAmp;
        f.rotation += f.rotSpeed;

        if (f.y > snowHeight + 10) {
          f.y = -10;
          f.x = Math.random() * snowWidth;
        }
        if (f.x > snowWidth + 10) f.x = -10;
        if (f.x < -10) f.x = snowWidth + 10;
      }

      if (f.isCrystal) {
        const strokeColor = light ? '#60a5fa' : '#e0f2fe';
        drawCrystal(f.x, f.y, f.radius, f.rotation, strokeColor, light ? Math.min(0.92, f.opacity * 0.85) : f.opacity * 0.85);
      } else {
        snowCtx.beginPath();
        snowCtx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
        if (light) {
          snowCtx.fillStyle = `rgba(96, 165, 250, ${Math.min(0.78, f.opacity * 0.68).toFixed(3)})`;
          snowCtx.fill();
          if (f.radius > 1.7) {
            snowCtx.beginPath();
            snowCtx.arc(f.x, f.y, f.radius * 0.5, 0, Math.PI * 2);
            snowCtx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.95, f.opacity * 0.9).toFixed(3)})`;
            snowCtx.fill();
          }
        } else {
          snowCtx.fillStyle = `rgba(240, 249, 255, ${f.opacity.toFixed(3)})`;
          snowCtx.fill();
        }
      }
    }

    if (animate) {
      snowRafId = requestAnimationFrame(renderSnowFrame);
    } else {
      snowRafId = null;
    }
  }

  function startSnow() {
    if (!snowCanvas) {
      snowCanvas = document.createElement('canvas');
      snowCanvas.id = 'ny-snow-canvas';
      snowCanvas.className = 'ny-snow-canvas';
      snowCanvas.setAttribute('aria-hidden', 'true');
      document.body.appendChild(snowCanvas);
      snowCtx = snowCanvas.getContext('2d');
    }
    if (!snowCtx) return;

    sizeSnowCanvas();
    requestAnimationFrame(() => {
      if (snowCanvas) snowCanvas.classList.add('is-visible');
    });

    if (snowRafId) cancelAnimationFrame(snowRafId);
    renderSnowFrame();
  }

  function stopSnow() {
    if (snowRafId) {
      cancelAnimationFrame(snowRafId);
      snowRafId = null;
    }
    if (snowCanvas) {
      snowCanvas.remove();
      snowCanvas = null;
      snowCtx = null;
    }
    snowFlakes = [];
  }

  // --- MASTER CONTROLLER ---
  function enableDecor() {
    if (isDecorEnabled) return;
    isDecorEnabled = true;
    document.documentElement.setAttribute('data-ny-decor', 'on');
    ensureSvgDefs();
    mountGarlands();
    mountSnowdrifts();
    startSnow();
  }

  function disableDecor() {
    if (!isDecorEnabled && !document.documentElement.hasAttribute('data-ny-decor')) return;
    isDecorEnabled = false;
    document.documentElement.removeAttribute('data-ny-decor');
    stopSnow();
    removeGarlands();
    removeSnowdrifts();
    const defs = document.getElementById('ny-decor-svg-defs');
    if (defs) defs.remove();
  }

  function applyDecorSetting(enabled) {
    if (enabled) {
      enableDecor();
    } else {
      disableDecor();
    }
  }

  async function syncFromServer() {
    try {
      const res = await fetch('/api/site-settings', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.success && data.settings) {
        applyDecorSetting(data.settings.newYearDecor !== false);
      }
    } catch (e) {
      // If backend is unreachable (e.g. opened statically), stay clean
    }
  }

  window.addEventListener('resize', () => {
    if (!isDecorEnabled) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (!isDecorEnabled) return;
      mountGarlands();
      sizeSnowCanvas();
      if (reducedMotionQuery.matches) renderSnowFrame();
    }, 150);
  }, { passive: true });

  document.addEventListener('visibilitychange', () => {
    if (!isDecorEnabled) return;
    if (!document.hidden && !reducedMotionQuery.matches && !snowRafId) {
      renderSnowFrame();
    } else if (!document.hidden) {
      // Re-check server setting when tab becomes visible again
      syncFromServer();
    }
  });

  window.addEventListener('study-theme-changed', () => {
    if (isDecorEnabled && reducedMotionQuery.matches) {
      renderSnowFrame();
    }
  });

  window.addEventListener('storage', (e) => {
    if (e.key === SYNC_STORAGE_KEY && e.newValue) {
      try {
        const parsed = JSON.parse(e.newValue);
        if (typeof parsed.newYearDecor === 'boolean') {
          applyDecorSetting(parsed.newYearDecor);
        }
      } catch (err) {}
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', syncFromServer);
  } else {
    syncFromServer();
  }
})();
