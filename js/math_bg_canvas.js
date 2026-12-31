/**
 * math_bg_canvas.js
 * Лёгкий фоновый математический canvas (в стиле Physics / Informatics):
 * - плавные полупрозрачные тригонометрические кривые и тонкая координатная сетка
 * - медленно дрейфующие символы и формулы (π, ∫, ∑, √, ∞, sin, cos, log, α, Δ)
 * - автоматическая адаптация под светлую и тёмную тему (палитра #7a4854 / #f4edda)
 * - уважает prefers-reduced-motion и ставится на паузу при скрытой вкладке
 */
(function () {
  'use strict';

  const SYMBOLS = [
    'π', '∑', '∫', '√', '∞', 'Δ', 'φ', 'α', 'β', 'θ', '∂', '≈', '≠', '∈',
    'sin x', 'cos x', 'tg α', 'logₐb', 'a²+b²=c²', 'eⁱπ = −1', "f'(x₀)", 'πR²h'
  ];

  function isDark() {
    return document.documentElement.getAttribute('data-theme') === 'dark';
  }

  function initCanvas(canvas) {
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 1200, height = 600, dpr = 1;
    let animId = null;
    let visible = true;
    let t = 0;

    const particles = Array.from({ length: 28 }, (_, i) => ({
      text: SYMBOLS[i % SYMBOLS.length],
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.00018,
      vy: -0.00008 - Math.random() * 0.00018,
      size: 13 + (i % 5) * 4.5,
      alpha: 0.08 + Math.random() * 0.14,
      phase: Math.random() * Math.PI * 2,
      mono: i % 3 === 0
    }));

    function resize() {
      const rect = canvas.parentElement.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(320, Math.round(rect.width));
      height = Math.max(260, Math.round(rect.height));
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function drawWave(color, amp, freq, phase, yRatio, lineW) {
      ctx.beginPath();
      const baseY = height * yRatio;
      for (let x = 0; x <= width; x += 6) {
        const y = baseY + Math.sin(x * freq + phase) * amp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = lineW;
      ctx.stroke();
    }

    function render() {
      ctx.clearRect(0, 0, width, height);
      const dark = isDark();

      // Subtle breathing waves (sin & cos vibe)
      drawWave(dark ? 'rgba(244, 237, 218, 0.09)' : 'rgba(122, 72, 84, 0.09)', 42, 0.0046, t * 0.55, 0.52, 1.6);
      drawWave(dark ? 'rgba(217, 164, 176, 0.08)' : 'rgba(111, 94, 62, 0.08)', 30, 0.0062, -t * 0.42 + 1.4, 0.60, 1.3);
      drawWave(dark ? 'rgba(122, 72, 84, 0.16)' : 'rgba(122, 72, 84, 0.06)', 54, 0.0034, t * 0.3 + 2.8, 0.44, 1.2);

      // Subtle floating unit-circle geometry accent on the right
      const cx = width * 0.80;
      const cy = height * 0.48;
      const r = Math.min(width, height) * 0.28;
      if (width > 720 && r > 48) {
        ctx.save();
        ctx.strokeStyle = dark ? 'rgba(244, 237, 218, 0.08)' : 'rgba(122, 72, 84, 0.08)';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx - r * 1.25, cy); ctx.lineTo(cx + r * 1.25, cy); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx, cy - r * 1.25); ctx.lineTo(cx, cy + r * 1.25); ctx.stroke();

        const ang = t * 0.35;
        const px = cx + r * Math.cos(ang);
        const py = cy - r * Math.sin(ang);
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = dark ? 'rgba(217, 164, 176, 0.18)' : 'rgba(122, 72, 84, 0.18)';
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, cy); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(cx, py); ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = dark ? 'rgba(244, 237, 218, 0.16)' : 'rgba(122, 72, 84, 0.16)';
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(px, py); ctx.stroke();
        ctx.fillStyle = dark ? 'rgba(217, 164, 176, 0.38)' : 'rgba(122, 72, 84, 0.32)';
        ctx.beginPath(); ctx.arc(px, py, 3.6, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // Drifting mathematical symbols
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const p of particles) {
        if (!reduced) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.y < -0.08) { p.y = 1.08; p.x = Math.random(); }
          if (p.x < -0.06) p.x = 1.06;
          if (p.x > 1.06) p.x = -0.06;
        }
        const pulse = 0.8 + 0.2 * Math.sin(t * 0.9 + p.phase);
        const a = p.alpha * pulse * (dark ? 1.15 : 0.95);
        ctx.font = `${p.mono ? '600' : '700'} ${p.size}px ${p.mono ? "'JetBrains Mono', monospace" : "'Unbounded', 'Onest', sans-serif"}`;
        ctx.fillStyle = dark
          ? (p.mono ? `rgba(244, 237, 218, ${a.toFixed(3)})` : `rgba(217, 164, 176, ${a.toFixed(3)})`)
          : `rgba(122, 72, 84, ${(a * 0.82).toFixed(3)})`;
        ctx.fillText(p.text, p.x * width, p.y * height);
      }

      t += 0.016;
      if (visible && !reduced && !document.hidden) {
        animId = requestAnimationFrame(render);
      } else {
        animId = null;
      }
    }

    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && visible && !reduced && !animId) animId = requestAnimationFrame(render);
      else if (document.hidden && animId) { cancelAnimationFrame(animId); animId = null; }
    });
    if (typeof MutationObserver !== 'undefined') {
      new MutationObserver(() => { if (reduced) render(); })
        .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }
    if (typeof IntersectionObserver !== 'undefined') {
      new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          visible = e.isIntersecting;
          if (visible && !reduced && !document.hidden && !animId) animId = requestAnimationFrame(render);
          else if (!visible && animId) { cancelAnimationFrame(animId); animId = null; }
        });
      }, { threshold: 0.05 }).observe(canvas);
    }

    resize();
    render();
  }

  window.addEventListener('DOMContentLoaded', function () {
    const el = document.getElementById('math-bg-stage');
    if (el) initCanvas(el);
  });
})();
