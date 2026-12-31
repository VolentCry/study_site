/**
 * trig_circle_widget.js
 * Интерактивная тригонометрическая окружность для уроков и тренажёров 10–11 класса:
 * - перетаскивание точки мышью/пальцем (с прилипанием к табличным углам)
 * - подписи четвертей I–IV и знаков (cos, sin)
 * - основные табличные точки (0, π/6, π/4, π/3, ..., 11π/6) — кликабельные
 * - оси тангенсов (x = 1) и котангенсов (y = 1) с точками пересечения
 * - отображение точных значений sin, cos, tg, ctg в KaTeX (если подключён)
 */
(function (root) {
  'use strict';

  const KEY_ANGLES = [
    { deg: 0, rad: '0', tex: '0', sin: '0', cos: '1', tg: '0', ctg: '\\text{не опр.}' },
    { deg: 30, rad: 'π/6', tex: '\\frac{\\pi}{6}', sin: '\\frac{1}{2}', cos: '\\frac{\\sqrt{3}}{2}', tg: '\\frac{\\sqrt{3}}{3}', ctg: '\\sqrt{3}' },
    { deg: 45, rad: 'π/4', tex: '\\frac{\\pi}{4}', sin: '\\frac{\\sqrt{2}}{2}', cos: '\\frac{\\sqrt{2}}{2}', tg: '1', ctg: '1' },
    { deg: 60, rad: 'π/3', tex: '\\frac{\\pi}{3}', sin: '\\frac{\\sqrt{3}}{2}', cos: '\\frac{1}{2}', tg: '\\sqrt{3}', ctg: '\\frac{\\sqrt{3}}{3}' },
    { deg: 90, rad: 'π/2', tex: '\\frac{\\pi}{2}', sin: '1', cos: '0', tg: '\\text{не опр.}', ctg: '0' },
    { deg: 120, rad: '2π/3', tex: '\\frac{2\\pi}{3}', sin: '\\frac{\\sqrt{3}}{2}', cos: '-\\frac{1}{2}', tg: '-\\sqrt{3}', ctg: '-\\frac{\\sqrt{3}}{3}' },
    { deg: 135, rad: '3π/4', tex: '\\frac{3\\pi}{4}', sin: '\\frac{\\sqrt{2}}{2}', cos: '-\\frac{\\sqrt{2}}{2}', tg: '-1', ctg: '-1' },
    { deg: 150, rad: '5π/6', tex: '\\frac{5\\pi}{6}', sin: '\\frac{1}{2}', cos: '-\\frac{\\sqrt{3}}{2}', tg: '-\\frac{\\sqrt{3}}{3}', ctg: '-\\sqrt{3}' },
    { deg: 180, rad: 'π', tex: '\\pi', sin: '0', cos: '-1', tg: '0', ctg: '\\text{не опр.}' },
    { deg: 210, rad: '7π/6', tex: '\\frac{7\\pi}{6}', sin: '-\\frac{1}{2}', cos: '-\\frac{\\sqrt{3}}{2}', tg: '\\frac{\\sqrt{3}}{3}', ctg: '\\sqrt{3}' },
    { deg: 225, rad: '5π/4', tex: '\\frac{5\\pi}{4}', sin: '-\\frac{\\sqrt{2}}{2}', cos: '-\\frac{\\sqrt{2}}{2}', tg: '1', ctg: '1' },
    { deg: 240, rad: '4π/3', tex: '\\frac{4\\pi}{3}', sin: '-\\frac{\\sqrt{3}}{2}', cos: '-\\frac{1}{2}', tg: '\\sqrt{3}', ctg: '\\frac{\\sqrt{3}}{3}' },
    { deg: 270, rad: '3π/2', tex: '\\frac{3\\pi}{2}', sin: '-1', cos: '0', tg: '\\text{не опр.}', ctg: '0' },
    { deg: 300, rad: '5π/3', tex: '\\frac{5\\pi}{3}', sin: '-\\frac{\\sqrt{3}}{2}', cos: '\\frac{1}{2}', tg: '-\\sqrt{3}', ctg: '-\\frac{\\sqrt{3}}{3}' },
    { deg: 315, rad: '7π/4', tex: '\\frac{7\\pi}{4}', sin: '-\\frac{\\sqrt{2}}{2}', cos: '\\frac{\\sqrt{2}}{2}', tg: '-1', ctg: '-1' },
    { deg: 330, rad: '11π/6', tex: '\\frac{11\\pi}{6}', sin: '-\\frac{1}{2}', cos: '\\frac{\\sqrt{3}}{2}', tg: '-\\frac{\\sqrt{3}}{3}', ctg: '-\\sqrt{3}' }
  ];

  function renderTex(el, tex, fallback) {
    if (!el) return;
    if (root.katex && typeof root.katex.render === 'function') {
      try { root.katex.render(tex, el, { throwOnError: false }); return; } catch (_) {}
    }
    el.textContent = fallback;
  }

  function findKeyAngle(deg) {
    const norm = ((deg % 360) + 360) % 360;
    return KEY_ANGLES.find(a => a.deg === norm) || null;
  }

  root.mountTrigCircleWidget = function (container, opts) {
    if (!container) return null;
    const cfg = opts || {};
    const uid = 'tcw_' + Math.random().toString(36).slice(2, 8);
    const maxPx = cfg.maxWidth || 500;
    const initialDeg = typeof cfg.initialDeg === 'number' ? cfg.initialDeg : 45;
    let deg = initialDeg;
    let showTg = cfg.showTg !== false;
    let showCtg = cfg.showCtg !== false;
    let snapKey = true;
    let dragging = false;

    const SIZE = 520;
    const CX = 250;
    const CY = 270;
    const R = 160;

    container.innerHTML = `
      <div style="display:flex;flex-direction:column;align-items:center;gap:10px;width:100%;">
        <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;justify-content:center;font-size:0.9rem;">
          <label style="font-weight:700;display:inline-flex;align-items:center;gap:6px;">
            Угол α:
            <input type="number" id="${uid}_deg" min="-720" max="720" step="1" value="${deg}" aria-label="Угол в градусах" style="width:68px;padding:4px 8px;border-radius:8px;border:1.5px solid #cbd5e1;background:#ffffff;color:#b7464e;font-weight:800;font-size:0.95rem;text-align:center;" /><span>°</span>
            <input type="range" id="${uid}_slider" min="0" max="360" step="1" value="${deg}" style="width:170px;accent-color:#b7464e;cursor:pointer;margin-left:4px;" />
          </label>
          <span class="ct-badge" id="${uid}_quad" style="margin:0;">—</span>
        </div>
        <div style="display:flex;gap:12px;flex-wrap:wrap;justify-content:center;font-size:0.84rem;">
          <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;user-select:none;">
            <input type="checkbox" id="${uid}_tg" ${showTg ? 'checked' : ''} style="accent-color:#0f766e;" />
            <span style="color:#0f766e;font-weight:700;">Ось tg (x = 1)</span>
          </label>
          <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;user-select:none;">
            <input type="checkbox" id="${uid}_ctg" ${showCtg ? 'checked' : ''} style="accent-color:#7c3aed;" />
            <span style="color:#7c3aed;font-weight:700;">Ось ctg (y = 1)</span>
          </label>
          <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;user-select:none;">
            <input type="checkbox" id="${uid}_snap" checked style="accent-color:#263f61;" />
            <span>Прилипать к табличным</span>
          </label>
        </div>
        <div style="width:100%;max-width:${maxPx}px;">
          <svg id="${uid}_svg" viewBox="0 0 ${SIZE} ${SIZE}" style="width:100%;height:auto;background:#ffffff;border:1.5px solid #cbd5e1;border-radius:14px;display:block;touch-action:none;cursor:grab;"></svg>
        </div>
        <div id="${uid}_readout" style="display:flex;gap:14px;flex-wrap:wrap;justify-content:center;font-size:0.98rem;font-weight:700;padding:8px 14px;border-radius:12px;background:rgba(38,63,97,0.06);border:1px solid rgba(38,63,97,0.14);min-height:42px;align-items:center;">
          <span id="${uid}_r_sin" style="color:#b7464e;"></span>
          <span id="${uid}_r_cos" style="color:#2563eb;"></span>
          <span id="${uid}_r_tg" style="color:#0f766e;"></span>
          <span id="${uid}_r_ctg" style="color:#7c3aed;"></span>
        </div>
        <div style="font-size:0.8rem;color:var(--muted,#64748b);text-align:center;">Перетаскивай красную точку по окружности или нажимай на любую подпись угла (π/6, π/4, …)</div>
      </div>
    `;

    const svg = document.getElementById(`${uid}_svg`);
    const slider = document.getElementById(`${uid}_slider`);
    const elDeg = document.getElementById(`${uid}_deg`);
    const elQuad = document.getElementById(`${uid}_quad`);
    const cbTg = document.getElementById(`${uid}_tg`);
    const cbCtg = document.getElementById(`${uid}_ctg`);
    const cbSnap = document.getElementById(`${uid}_snap`);
    const elSin = document.getElementById(`${uid}_r_sin`);
    const elCos = document.getElementById(`${uid}_r_cos`);
    const elTg = document.getElementById(`${uid}_r_tg`);
    const elCtg = document.getElementById(`${uid}_r_ctg`);

    function buildKeyPointsSvg() {
      let out = '';
      for (const pt of KEY_ANGLES) {
        const rad = pt.deg * Math.PI / 180;
        const x = CX + R * Math.cos(rad);
        const y = CY - R * Math.sin(rad);
        // Push labels neatly outward; nudge slightly at 0/90 so tangent/cotangent lines don't overlap
        let rLbl = R + 25;
        let tx = CX + rLbl * Math.cos(rad);
        let ty = CY - rLbl * Math.sin(rad) + 4;
        if (pt.deg === 0) { tx += 4; ty += 13; }
        if (pt.deg === 90) { tx -= 18; ty -= 2; }
        if (pt.deg === 180) { tx -= 2; ty += 13; }
        if (pt.deg === 270) { tx -= 18; ty += 6; }
        const active = ((deg % 360) + 360) % 360 === pt.deg;
        out += `
          <g class="tcw-pt" data-deg="${pt.deg}" style="cursor:pointer;">
            <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${active ? 5.2 : 3.4}" fill="${active ? '#b7464e' : '#263f61'}" stroke="#ffffff" stroke-width="1.2"/>
            <text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="middle" font-size="${active ? 12.5 : 11}" font-weight="${active ? 800 : 700}" fill="${active ? '#b7464e' : '#334155'}">${pt.rad}</text>
          </g>
        `;
      }
      return out;
    }

    function draw() {
      const norm = ((deg % 360) + 360) % 360;
      const rad = deg * Math.PI / 180;
      const s = Math.sin(rad);
      const c = Math.cos(rad);
      const px = CX + R * c;
      const py = CY - R * s;

      // Axes & quadrant labels
      const tgLineX = CX + R;
      const ctgLineY = CY - R;

      let extraAxes = '';
      if (showTg) {
        extraAxes += `
          <line x1="${tgLineX}" y1="22" x2="${tgLineX}" y2="${SIZE - 18}" stroke="#0f766e" stroke-width="1.8" stroke-dasharray="6,4"/>
          <text x="${tgLineX + 6}" y="36" font-size="12" font-weight="800" fill="#0f766e">tg</text>
        `;
      }
      if (showCtg) {
        extraAxes += `
          <line x1="20" y1="${ctgLineY}" x2="${SIZE - 20}" y2="${ctgLineY}" stroke="#7c3aed" stroke-width="1.8" stroke-dasharray="6,4"/>
          <text x="${SIZE - 28}" y="${ctgLineY - 7}" text-anchor="end" font-size="12" font-weight="800" fill="#7c3aed">ctg</text>
        `;
      }

      // Ray intersections with tg (x = 1) and ctg (y = 1) lines
      let tgRay = '';
      if (showTg && Math.abs(c) > 0.08) {
        const tgVal = s / c;
        const yOnTg = CY - R * tgVal;
        if (yOnTg >= 14 && yOnTg <= SIZE - 14) {
          tgRay = `
            <line x1="${CX}" y1="${CY}" x2="${tgLineX}" y2="${yOnTg.toFixed(1)}" stroke="#0f766e" stroke-width="1.5" stroke-dasharray="4,3" opacity="0.85"/>
            <line x1="${tgLineX}" y1="${CY}" x2="${tgLineX}" y2="${yOnTg.toFixed(1)}" stroke="#0f766e" stroke-width="3.2" opacity="0.9"/>
            <circle cx="${tgLineX}" cy="${yOnTg.toFixed(1)}" r="4.8" fill="#0f766e" stroke="#ffffff" stroke-width="1.4"/>
          `;
        }
      }
      let ctgRay = '';
      if (showCtg && Math.abs(s) > 0.08) {
        const ctgVal = c / s;
        const xOnCtg = CX + R * ctgVal;
        if (xOnCtg >= 14 && xOnCtg <= SIZE - 14) {
          ctgRay = `
            <line x1="${CX}" y1="${CY}" x2="${xOnCtg.toFixed(1)}" y2="${ctgLineY}" stroke="#7c3aed" stroke-width="1.5" stroke-dasharray="4,3" opacity="0.85"/>
            <line x1="${CX}" y1="${ctgLineY}" x2="${xOnCtg.toFixed(1)}" y2="${ctgLineY}" stroke="#7c3aed" stroke-width="3.2" opacity="0.9"/>
            <circle cx="${xOnCtg.toFixed(1)}" cy="${ctgLineY}" r="4.8" fill="#7c3aed" stroke="#ffffff" stroke-width="1.4"/>
          `;
        }
      }

      // Angle arc
      const arcR = 34;
      const arcEndX = CX + arcR * c;
      const arcEndY = CY - arcR * s;
      const largeArc = norm > 180 ? 1 : 0;
      const arcPath = norm === 0
        ? ''
        : `<path d="M ${CX} ${CY} L ${CX + arcR} ${CY} A ${arcR} ${arcR} 0 ${largeArc} 0 ${arcEndX.toFixed(1)} ${arcEndY.toFixed(1)} Z" fill="rgba(183,70,78,0.14)" stroke="none"/>
           <path d="M ${CX + arcR} ${CY} A ${arcR} ${arcR} 0 ${largeArc} 0 ${arcEndX.toFixed(1)} ${arcEndY.toFixed(1)}" fill="none" stroke="#b7464e" stroke-width="1.9"/>`;

      svg.innerHTML = `
        <!-- Quadrant subtle sectors -->
        <path d="M ${CX} ${CY} L ${CX + R} ${CY} A ${R} ${R} 0 0 0 ${CX} ${CY - R} Z" fill="rgba(16,185,129,0.06)"/>
        <path d="M ${CX} ${CY} L ${CX} ${CY - R} A ${R} ${R} 0 0 0 ${CX - R} ${CY} Z" fill="rgba(37,99,235,0.05)"/>
        <path d="M ${CX} ${CY} L ${CX - R} ${CY} A ${R} ${R} 0 0 0 ${CX} ${CY + R} Z" fill="rgba(245,158,11,0.06)"/>
        <path d="M ${CX} ${CY} L ${CX} ${CY + R} A ${R} ${R} 0 0 0 ${CX + R} ${CY} Z" fill="rgba(183,70,78,0.05)"/>

        <!-- Main coordinate axes -->
        <line x1="20" y1="${CY}" x2="${SIZE - 20}" y2="${CY}" stroke="#64748b" stroke-width="1.6"/>
        <line x1="${CX}" y1="20" x2="${CX}" y2="${SIZE - 18}" stroke="#64748b" stroke-width="1.6"/>
        <text x="${SIZE - 18}" y="${CY - 8}" text-anchor="end" font-size="13" font-weight="800" fill="#1e293b">cos</text>
        <text x="${CX + 8}" y="30" font-size="13" font-weight="800" fill="#1e293b">sin</text>

        <!-- Tangent & cotangent lines -->
        ${extraAxes}

        <!-- Unit circle -->
        <circle cx="${CX}" cy="${CY}" r="${R}" fill="none" stroke="#263f61" stroke-width="2.4"/>

        <!-- Quadrant Roman numerals & signs -->
        <text x="${CX + 78}" y="${CY - 68}" text-anchor="middle" font-size="19" font-weight="800" fill="rgba(15,118,110,0.68)">I</text>
        <text x="${CX + 78}" y="${CY - 52}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#475569">(+; +)</text>
        <text x="${CX - 78}" y="${CY - 68}" text-anchor="middle" font-size="19" font-weight="800" fill="rgba(37,99,235,0.65)">II</text>
        <text x="${CX - 78}" y="${CY - 52}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#475569">(−; +)</text>
        <text x="${CX - 78}" y="${CY + 72}" text-anchor="middle" font-size="19" font-weight="800" fill="rgba(180,83,9,0.68)">III</text>
        <text x="${CX - 78}" y="${CY + 88}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#475569">(−; −)</text>
        <text x="${CX + 78}" y="${CY + 72}" text-anchor="middle" font-size="19" font-weight="800" fill="rgba(183,70,78,0.68)">IV</text>
        <text x="${CX + 78}" y="${CY + 88}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#475569">(+; −)</text>

        <!-- Key clickable angles around the circle -->
        ${buildKeyPointsSvg()}

        <!-- Angle arc & projections -->
        ${arcPath}
        <line x1="${px.toFixed(1)}" y1="${py.toFixed(1)}" x2="${px.toFixed(1)}" y2="${CY}" stroke="#b7464e" stroke-width="2.4" stroke-dasharray="5,3"/>
        <line x1="${px.toFixed(1)}" y1="${py.toFixed(1)}" x2="${CX}" y2="${py.toFixed(1)}" stroke="#2563eb" stroke-width="2.4" stroke-dasharray="5,3"/>
        ${tgRay}
        ${ctgRay}

        <!-- Radius vector & draggable point -->
        <line x1="${CX}" y1="${CY}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="#263f61" stroke-width="2.8"/>
        <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="7.5" fill="#b7464e" stroke="#ffffff" stroke-width="2.2" style="cursor:grab;"/>
      `;

      // Bind click on key angles
      svg.querySelectorAll('.tcw-pt').forEach(g => {
        g.addEventListener('click', (e) => {
          e.stopPropagation();
          deg = Number(g.getAttribute('data-deg')) || 0;
          slider.value = String(deg);
          draw();
        });
      });

      // Update readout
      if (document.activeElement !== elDeg) {
        elDeg.value = String(deg);
      }
      const key = findKeyAngle(deg);
      const qLabel = norm % 90 === 0 ? 'на оси' : (norm < 90 ? 'I ч.' : norm < 180 ? 'II ч.' : norm < 270 ? 'III ч.' : 'IV ч.');
      const radStr = key ? key.rad : `${(deg / 180).toFixed(2).replace('.', ',')}π`;
      elQuad.textContent = `${radStr} · ${qLabel}`;

      const fmt = v => v.toFixed(2).replace('.', '{,}');
      const fmtPlain = v => v.toFixed(2).replace('.', ',');

      if (key) {
        renderTex(elSin, `\\sin = ${key.sin}`, `sin = ${fmtPlain(s)}`);
        renderTex(elCos, `\\cos = ${key.cos}`, `cos = ${fmtPlain(c)}`);
        renderTex(elTg, `\\operatorname{tg} = ${key.tg}`, Math.abs(c) < 1e-6 ? 'tg: не опр.' : `tg = ${fmtPlain(s / c)}`);
        renderTex(elCtg, `\\operatorname{ctg} = ${key.ctg}`, Math.abs(s) < 1e-6 ? 'ctg: не опр.' : `ctg = ${fmtPlain(c / s)}`);
      } else {
        renderTex(elSin, `\\sin = ${fmt(s)}`, `sin = ${fmtPlain(s)}`);
        renderTex(elCos, `\\cos = ${fmt(c)}`, `cos = ${fmtPlain(c)}`);
        renderTex(elTg, Math.abs(c) < 1e-4 ? '\\operatorname{tg}: \\text{не опр.}' : `\\operatorname{tg} = ${fmt(s / c)}`, Math.abs(c) < 1e-4 ? 'tg: не опр.' : `tg = ${fmtPlain(s / c)}`);
        renderTex(elCtg, Math.abs(s) < 1e-4 ? '\\operatorname{ctg}: \\text{не опр.}' : `\\operatorname{ctg} = ${fmt(c / s)}`, Math.abs(s) < 1e-4 ? 'ctg: не опр.' : `ctg = ${fmtPlain(c / s)}`);
      }
    }

    function setDegFromPointer(clientX, clientY) {
      const rect = svg.getBoundingClientRect();
      const x = ((clientX - rect.left) / rect.width) * SIZE;
      const y = ((clientY - rect.top) / rect.height) * SIZE;
      let a = Math.atan2(CY - y, x - CX) * 180 / Math.PI;
      if (a < 0) a += 360;
      let rounded = Math.round(a);
      if (snapKey) {
        for (const pt of KEY_ANGLES) {
          if (Math.abs(rounded - pt.deg) <= 5 || Math.abs(rounded - (pt.deg + 360)) <= 5) {
            rounded = pt.deg;
            break;
          }
        }
      }
      deg = rounded === 360 ? 360 : rounded;
      slider.value = String(deg);
      draw();
    }

    svg.addEventListener('pointerdown', (e) => {
      if (e.target && e.target.closest && e.target.closest('.tcw-pt')) return;
      dragging = true;
      svg.style.cursor = 'grabbing';
      try { svg.setPointerCapture(e.pointerId); } catch (_) {}
      setDegFromPointer(e.clientX, e.clientY);
    });
    svg.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      setDegFromPointer(e.clientX, e.clientY);
    });
    const endDrag = () => { dragging = false; svg.style.cursor = 'grab'; };
    svg.addEventListener('pointerup', endDrag);
    svg.addEventListener('pointercancel', endDrag);

    slider.addEventListener('input', () => { deg = Number(slider.value); elDeg.value = String(deg); draw(); });
    elDeg.addEventListener('input', () => {
      const val = parseFloat(elDeg.value);
      if (!Number.isFinite(val)) return;
      deg = Math.max(-720, Math.min(720, Math.round(val)));
      slider.value = String(((deg % 360) + 360) % 360);
      draw();
    });
    elDeg.addEventListener('blur', () => { elDeg.value = String(deg); });
    cbTg.addEventListener('change', () => { showTg = cbTg.checked; draw(); });
    cbCtg.addEventListener('change', () => { showCtg = cbCtg.checked; draw(); });
    cbSnap.addEventListener('change', () => { snapKey = cbSnap.checked; });

    draw();
    return { redraw: draw, setAngle: (d) => { deg = d; slider.value = String(d); draw(); } };
  };
})(window);
