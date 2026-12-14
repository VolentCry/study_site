/**
 * Тренажёр по геометрии · 7 класс
 * «Три признака равенства треугольников (СУС, УСУ, ССС)»
 *
 * Полноценные геометрические задачи (13 различных конфигураций и SVG-чертежей):
 * 1-й признак (СУС), 2-й признак (УСУ), 3-й признак (ССС) и комбинированные задачи.
 * В каждом генераторе строго проверяются неравенство треугольника,
 * сумма углов треугольника и геометрическая осуществимость фигуры.
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TriangleCongruenceTrainer = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const C = {
    bg: '#ffffff',
    border: 'rgba(38, 63, 97, 0.22)',
    ink: '#1e293b',
    blue: '#263f61',
    red: '#b7464e',
    emerald: '#0f766e',
    purple: '#6d28d9',
    muted: '#64748b',
    fillBlue: 'rgba(38, 63, 97, 0.08)',
    fillRed: 'rgba(183, 70, 78, 0.08)',
    fillEmerald: 'rgba(15, 118, 110, 0.09)'
  };

  // Пифагоровы тройки (катет1, катет2, гипотенуза) для геометрически точных прямоугольных задач
  const PYTH_TRIPLES = [
    [3, 4, 5],
    [6, 8, 10],
    [5, 12, 13],
    [9, 12, 15],
    [8, 15, 17],
    [12, 16, 20]
  ];

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function shuffle(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  /**
   * Генерирует три целые стороны треугольника (a, b, c), строго удовлетворяющие
   * неравенству треугольника (a + b > c, a + c > b, b + c > a).
   */
  function randomValidTriangleSides(minA = 5, maxA = 13, minB = 6, maxB = 14) {
    const a = randInt(minA, maxA);
    const b = randInt(minB, maxB);
    const minC = Math.abs(a - b) + 2;
    const maxC = a + b - 2;
    const c = randInt(minC, Math.max(minC, maxC));
    return [a, b, c];
  }

  /* =========================================================================
   * SVG ПОМОЩНИКИ (ЯВНЫЙ КОНТРАСТ ДЛЯ СВЕТЛОЙ И ТЁМНОЙ ТЕМ)
   * ========================================================================= */

  function drawTick(x1, y1, x2, y2, count, color) {
    if (!count) return '';
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;
    const tickHalf = 5.5;
    const spacing = 4.2;
    let out = '';
    for (let i = 0; i < count; i++) {
      const offset = (i - (count - 1) / 2) * spacing;
      const cx = mx + ux * offset;
      const cy = my + uy * offset;
      out += `<line x1="${(cx - nx * tickHalf).toFixed(1)}" y1="${(cy - ny * tickHalf).toFixed(1)}" x2="${(cx + nx * tickHalf).toFixed(1)}" y2="${(cy + ny * tickHalf).toFixed(1)}" stroke="${color}" stroke-width="2" stroke-linecap="round"/>`;
    }
    return out;
  }

  function drawAngleArc(vx, vy, p1x, p1y, p2x, p2y, count, color) {
    if (!count) return '';
    let a1 = Math.atan2(p1y - vy, p1x - vx);
    let a2 = Math.atan2(p2y - vy, p2x - vx);
    let diff = a2 - a1;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    if (diff < 0) {
      const tmp = a1;
      a1 = a2;
      a2 = tmp;
      diff = -diff;
    }
    let out = '';
    for (let i = 0; i < count; i++) {
      const r = 15 + i * 4.5;
      const sx = vx + r * Math.cos(a1);
      const sy = vy + r * Math.sin(a1);
      const ex = vx + r * Math.cos(a1 + diff);
      const ey = vy + r * Math.sin(a1 + diff);
      const largeArc = diff > Math.PI ? 1 : 0;
      out += `<path d="M ${sx.toFixed(1)} ${sy.toFixed(1)} A ${r} ${r} 0 ${largeArc} 1 ${ex.toFixed(1)} ${ey.toFixed(1)}" fill="none" stroke="${color}" stroke-width="1.9"/>`;
    }
    return out;
  }

  function drawRightAngle(vx, vy, dirX, dirY, size = 10) {
    return `<polyline points="${vx + dirX * size},${vy} ${vx + dirX * size},${vy + dirY * size} ${vx},${vy + dirY * size}" fill="none" stroke="${C.blue}" stroke-width="1.7"/>`;
  }

  function txt(x, y, s, opts = {}) {
    const fill = opts.fill || C.ink;
    const anchor = opts.anchor || 'middle';
    const size = opts.size || 13;
    return `<text x="${x}" y="${y}" fill="${fill}" font-family="Onest, sans-serif" font-size="${size}" font-weight="800" text-anchor="${anchor}">${s}</text>`;
  }

  function wrapSvg(inner, w = 380, h = 196) {
    return `
      <div class="tc-svg-wrap" style="display:flex; justify-content:center; margin:14px 0 4px;">
        <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="background:${C.bg}; border:1px solid ${C.border}; border-radius:12px; box-shadow:0 4px 14px rgba(0,0,0,0.08); max-width:100%; height:auto;">
          ${inner}
        </svg>
      </div>
    `.trim();
  }

  /* ---- 13 РАЗЛИЧНЫХ ЧЕРТЕЖЕЙ ---- */

  // 1. «Песочные часы / Бабочка» (наклонная или прямая)
  function svgBowtie(opts = {}) {
    const tilted = Boolean(opts.tilted);
    const A = tilted ? [74, 34] : [68, 42];
    const B = tilted ? [58, 148] : [68, 152];
    const O = [190, 96];
    const Cpt = tilted ? [322, 44] : [312, 42];
    const D = tilted ? [306, 158] : [312, 152];

    const inner = `
      <polygon points="${A} ${B} ${O}" fill="${C.fillBlue}" stroke="${C.blue}" stroke-width="2.2" stroke-linejoin="round"/>
      <polygon points="${Cpt} ${D} ${O}" fill="${C.fillRed}" stroke="${C.red}" stroke-width="2.2" stroke-linejoin="round"/>
      ${drawTick(A[0], A[1], O[0], O[1], opts.ao || 0, C.blue)}
      ${drawTick(O[0], O[1], D[0], D[1], opts.od || 0, C.red)}
      ${drawTick(B[0], B[1], O[0], O[1], opts.bo || 0, C.blue)}
      ${drawTick(O[0], O[1], Cpt[0], Cpt[1], opts.oc || 0, C.red)}
      ${drawAngleArc(O[0], O[1], A[0], A[1], B[0], B[1], opts.oLeft || 1, C.red)}
      ${drawAngleArc(O[0], O[1], Cpt[0], Cpt[1], D[0], D[1], opts.oRight || 1, C.red)}
      ${drawAngleArc(A[0], A[1], B[0], B[1], O[0], O[1], opts.angA || 0, C.blue)}
      ${drawAngleArc(D[0], D[1], Cpt[0], Cpt[1], O[0], O[1], opts.angD || 0, C.blue)}
      ${txt(A[0] - 12, A[1] - 4, 'A')}
      ${txt(B[0] - 12, B[1] + 14, 'B')}
      ${txt(O[0], O[1] - 17, 'O')}
      ${txt(Cpt[0] + 12, Cpt[1] - 4, 'C')}
      ${txt(D[0] + 12, D[1] + 14, 'D')}
    `;
    return wrapSvg(inner, 380, 192);
  }

  // 2. Наклонный параллелограмм с диагональю (для СУС и ССС)
  function svgParallelogram(opts = {}) {
    const labels = opts.labels || ['A', 'B', 'C', 'D'];
    const A = [68, 152], B = [122, 42], Cpt = [312, 42], D = [258, 152];
    const inner = `
      <polygon points="${A} ${B} ${Cpt}" fill="${C.fillBlue}" stroke="${C.blue}" stroke-width="2.2" stroke-linejoin="round"/>
      <polygon points="${A} ${Cpt} ${D}" fill="${C.fillRed}" stroke="${C.red}" stroke-width="2.2" stroke-linejoin="round"/>
      <line x1="${A[0]}" y1="${A[1]}" x2="${Cpt[0]}" y2="${Cpt[1]}" stroke="${C.ink}" stroke-width="2.5"/>
      ${drawTick(A[0], A[1], B[0], B[1], opts.ab || 0, C.blue)}
      ${drawTick(Cpt[0], Cpt[1], D[0], D[1], opts.cd || 0, C.red)}
      ${drawTick(B[0], B[1], Cpt[0], Cpt[1], opts.bc || 0, C.blue)}
      ${drawTick(A[0], A[1], D[0], D[1], opts.ad || 0, C.red)}
      ${drawAngleArc(A[0], A[1], B[0], B[1], Cpt[0], Cpt[1], opts.angBAC || 0, C.red)}
      ${drawAngleArc(Cpt[0], Cpt[1], A[0], A[1], D[0], D[1], opts.angDCA || 0, C.blue)}
      ${txt(A[0] - 14, A[1] + 10, labels[0])}
      ${txt(B[0] - 10, B[1] - 8, labels[1])}
      ${txt(Cpt[0] + 12, Cpt[1] - 8, labels[2])}
      ${txt(D[0] + 12, D[1] + 10, labels[3])}
    `;
    return wrapSvg(inner, 380, 192);
  }

  // 3. Равные отрезки на сторонах угла O (пересекающиеся хорды AD и BC)
  function svgAngleSides() {
    const O = [54, 98], A = [168, 60], Cpt = [298, 34], B = [168, 136], D = [298, 162];
    const inner = `
      <line x1="${O[0]}" y1="${O[1]}" x2="${Cpt[0] + 24}" y2="${Cpt[1] - 4}" stroke="${C.blue}" stroke-width="2.2"/>
      <line x1="${O[0]}" y1="${O[1]}" x2="${D[0] + 24}" y2="${D[1] + 4}" stroke="${C.blue}" stroke-width="2.2"/>
      <line x1="${A[0]}" y1="${A[1]}" x2="${D[0]}" y2="${D[1]}" stroke="${C.red}" stroke-width="2.1"/>
      <line x1="${B[0]}" y1="${B[1]}" x2="${Cpt[0]}" y2="${Cpt[1]}" stroke="${C.emerald}" stroke-width="2.1"/>
      ${drawTick(O[0], O[1], A[0], A[1], 1, C.blue)}
      ${drawTick(O[0], O[1], B[0], B[1], 1, C.blue)}
      ${drawTick(A[0], A[1], Cpt[0], Cpt[1], 2, C.red)}
      ${drawTick(B[0], B[1], D[0], D[1], 2, C.red)}
      ${drawAngleArc(O[0], O[1], Cpt[0], Cpt[1], D[0], D[1], 1, C.red)}
      <circle cx="${A[0]}" cy="${A[1]}" r="3" fill="${C.ink}"/>
      <circle cx="${B[0]}" cy="${B[1]}" r="3" fill="${C.ink}"/>
      <circle cx="${Cpt[0]}" cy="${Cpt[1]}" r="3" fill="${C.ink}"/>
      <circle cx="${D[0]}" cy="${D[1]}" r="3" fill="${C.ink}"/>
      ${txt(O[0] - 14, O[1] + 5, 'O')}
      ${txt(A[0] - 4, A[1] - 11, 'A')}
      ${txt(B[0] - 4, B[1] + 19, 'B')}
      ${txt(Cpt[0] + 4, Cpt[1] - 11, 'C')}
      ${txt(D[0] + 4, D[1] + 19, 'D')}
    `;
    return wrapSvg(inner, 380, 196);
  }

  // 4. Серединный перпендикуляр PM к отрезку KL
  function svgPerpBisector() {
    const P = [190, 30], K = [84, 154], L = [296, 154], M = [190, 154];
    const inner = `
      <polygon points="${K} ${P} ${M}" fill="${C.fillBlue}" stroke="${C.blue}" stroke-width="2.2" stroke-linejoin="round"/>
      <polygon points="${M} ${P} ${L}" fill="${C.fillRed}" stroke="${C.red}" stroke-width="2.2" stroke-linejoin="round"/>
      <line x1="${P[0]}" y1="14" x2="${M[0]}" y2="176" stroke="${C.ink}" stroke-width="2" stroke-dasharray="5,4"/>
      <line x1="${P[0]}" y1="${P[1]}" x2="${M[0]}" y2="${M[1]}" stroke="${C.ink}" stroke-width="2.4"/>
      ${drawTick(K[0], K[1], M[0], M[1], 1, C.blue)}
      ${drawTick(M[0], M[1], L[0], L[1], 1, C.red)}
      ${drawRightAngle(M[0], M[1], -1, -1, 10)}
      ${drawRightAngle(M[0], M[1], 1, -1, 10)}
      ${txt(K[0] - 14, K[1] + 10, 'K')}
      ${txt(L[0] + 14, L[1] + 10, 'L')}
      ${txt(P[0] + 14, P[1] - 2, 'P')}
      ${txt(M[0] + 14, M[1] + 16, 'M', { fill: C.red })}
    `;
    return wrapSvg(inner, 380, 192);
  }

  // 5. Треугольник с медианой или биссектрисой/высотой к основанию
  function svgTriangleSplit(opts = {}) {
    const labels = opts.labels || ['A', 'B', 'C', 'M'];
    const B = [190, 32], A = [74, 156], Cpt = [306, 156], M = [190, 156];
    const inner = `
      <polygon points="${A} ${B} ${M}" fill="${C.fillBlue}" stroke="${C.blue}" stroke-width="2.2" stroke-linejoin="round"/>
      <polygon points="${M} ${B} ${Cpt}" fill="${C.fillEmerald}" stroke="${C.emerald}" stroke-width="2.2" stroke-linejoin="round"/>
      <line x1="${B[0]}" y1="${B[1]}" x2="${M[0]}" y2="${M[1]}" stroke="${C.red}" stroke-width="2.4"/>
      ${drawTick(A[0], A[1], B[0], B[1], opts.ab || 0, C.blue)}
      ${drawTick(B[0], B[1], Cpt[0], Cpt[1], opts.bc || 0, C.emerald)}
      ${drawTick(A[0], A[1], M[0], M[1], opts.am || 0, C.blue)}
      ${drawTick(M[0], M[1], Cpt[0], Cpt[1], opts.mc || 0, C.emerald)}
      ${drawAngleArc(B[0], B[1], A[0], A[1], M[0], M[1], opts.angABM || 0, C.red)}
      ${drawAngleArc(B[0], B[1], M[0], M[1], Cpt[0], Cpt[1], opts.angCBM || 0, C.red)}
      ${opts.rightAtM ? drawRightAngle(M[0], M[1], -1, -1, 10) : ''}
      ${opts.rightAtM ? drawRightAngle(M[0], M[1], 1, -1, 10) : ''}
      ${txt(A[0] - 14, A[1] + 10, labels[0])}
      ${txt(B[0], B[1] - 10, labels[1])}
      ${txt(Cpt[0] + 14, Cpt[1] + 10, labels[2])}
      ${txt(M[0], M[1] + 18, labels[3], { fill: C.red })}
    `;
    return wrapSvg(inner, 380, 192);
  }

  // 6. Перекрывающиеся треугольники на одной прямой A-B-C-D («Две крыши»)
  function svgTwinPeaks() {
    const A = [52, 154], B = [128, 154], Cpt = [252, 154], D = [328, 154];
    const E = [152, 44], F = [228, 44];
    const inner = `
      <line x1="28" y1="154" x2="352" y2="154" stroke="${C.muted}" stroke-width="1.5"/>
      <polygon points="${A} ${E} ${Cpt}" fill="${C.fillBlue}" stroke="${C.blue}" stroke-width="2.2" stroke-linejoin="round"/>
      <polygon points="${B} ${F} ${D}" fill="${C.fillRed}" stroke="${C.red}" stroke-width="2.2" stroke-linejoin="round"/>
      ${drawTick(A[0], A[1], B[0], B[1], 1, C.blue)}
      ${drawTick(Cpt[0], Cpt[1], D[0], D[1], 1, C.red)}
      ${drawAngleArc(A[0], A[1], E[0], E[1], Cpt[0], Cpt[1], 1, C.blue)}
      ${drawAngleArc(D[0], D[1], F[0], F[1], B[0], B[1], 1, C.red)}
      ${drawAngleArc(Cpt[0], Cpt[1], A[0], A[1], E[0], E[1], 2, C.blue)}
      ${drawAngleArc(B[0], B[1], F[0], F[1], D[0], D[1], 2, C.red)}
      <circle cx="${B[0]}" cy="${B[1]}" r="3" fill="${C.ink}"/>
      <circle cx="${Cpt[0]}" cy="${Cpt[1]}" r="3" fill="${C.ink}"/>
      ${txt(A[0], A[1] + 18, 'A')}
      ${txt(B[0], B[1] + 18, 'B')}
      ${txt(Cpt[0], Cpt[1] + 18, 'C')}
      ${txt(D[0], D[1] + 18, 'D')}
      ${txt(E[0] - 8, E[1] - 8, 'E', { fill: C.blue })}
      ${txt(F[0] + 8, F[1] - 8, 'F', { fill: C.red })}
    `;
    return wrapSvg(inner, 380, 192);
  }

  // 7. Вертикальный дельтоид с вертикальной диагональю BD (для 2-го признака)
  function svgVerticalKite(opts = {}) {
    const B = [190, 26], D = [190, 172], A = [94, 88], Cpt = [286, 88];
    const inner = `
      <polygon points="${B} ${A} ${D}" fill="${C.fillBlue}" stroke="${C.blue}" stroke-width="2.2" stroke-linejoin="round"/>
      <polygon points="${B} ${Cpt} ${D}" fill="${C.fillRed}" stroke="${C.red}" stroke-width="2.2" stroke-linejoin="round"/>
      <line x1="${B[0]}" y1="${B[1]}" x2="${D[0]}" y2="${D[1]}" stroke="${C.ink}" stroke-width="2.5"/>
      ${drawAngleArc(B[0], B[1], A[0], A[1], D[0], D[1], opts.angB || 1, C.blue)}
      ${drawAngleArc(B[0], B[1], D[0], D[1], Cpt[0], Cpt[1], opts.angB || 1, C.red)}
      ${drawAngleArc(D[0], D[1], A[0], A[1], B[0], B[1], opts.angD || 2, C.blue)}
      ${drawAngleArc(D[0], D[1], B[0], B[1], Cpt[0], Cpt[1], opts.angD || 2, C.red)}
      ${txt(A[0] - 14, A[1] + 4, 'A')}
      ${txt(B[0], B[1] - 8, 'B')}
      ${txt(Cpt[0] + 14, Cpt[1] + 4, 'C')}
      ${txt(D[0], D[1] + 15, 'D')}
    `;
    return wrapSvg(inner, 380, 196);
  }

  // 8. Вытянутый горизонтальный дельтоид (стрела/змей) для 3-го признака
  function svgHorizontalKite() {
    const A = [56, 98], B = [148, 32], Cpt = [328, 98], D = [148, 164];
    const inner = `
      <polygon points="${A} ${B} ${Cpt}" fill="${C.fillBlue}" stroke="${C.blue}" stroke-width="2.2" stroke-linejoin="round"/>
      <polygon points="${A} ${D} ${Cpt}" fill="${C.fillRed}" stroke="${C.red}" stroke-width="2.2" stroke-linejoin="round"/>
      <line x1="${A[0]}" y1="${A[1]}" x2="${Cpt[0]}" y2="${Cpt[1]}" stroke="${C.ink}" stroke-width="2.5"/>
      ${drawTick(A[0], A[1], B[0], B[1], 1, C.blue)}
      ${drawTick(A[0], A[1], D[0], D[1], 1, C.red)}
      ${drawTick(B[0], B[1], Cpt[0], Cpt[1], 2, C.blue)}
      ${drawTick(D[0], D[1], Cpt[0], Cpt[1], 2, C.red)}
      ${txt(A[0] - 14, A[1] + 5, 'A')}
      ${txt(B[0], B[1] - 10, 'B')}
      ${txt(Cpt[0] + 14, Cpt[1] + 5, 'C')}
      ${txt(D[0], D[1] + 18, 'D')}
    `;
    return wrapSvg(inner, 380, 196);
  }

  // 9. Две реально пересекающиеся окружности с центрами O1 и O2
  function svgTwoCirclesReal() {
    const O1 = [132, 98], O2 = [244, 98];
    const r1 = 70, r2 = 82;
    // Пересечение (x-132)^2 + y^2 = 70^2, (x-244)^2 + y^2 = 82^2
    const d = O2[0] - O1[0]; // 112
    const dx = (d * d + r1 * r1 - r2 * r2) / (2 * d);
    const dy = Math.sqrt(Math.max(1, r1 * r1 - dx * dx));
    const Ax = +(O1[0] + dx).toFixed(1);
    const Ay = +(O1[1] - dy).toFixed(1);
    const By = +(O1[1] + dy).toFixed(1);

    const inner = `
      <circle cx="${O1[0]}" cy="${O1[1]}" r="${r1}" fill="none" stroke="rgba(38,63,97,0.28)" stroke-width="1.5" stroke-dasharray="5,4"/>
      <circle cx="${O2[0]}" cy="${O2[1]}" r="${r2}" fill="none" stroke="rgba(183,70,78,0.28)" stroke-width="1.5" stroke-dasharray="5,4"/>
      <polygon points="${O1[0]},${O1[1]} ${Ax},${Ay} ${O2[0]},${O2[1]}" fill="${C.fillBlue}" stroke="${C.blue}" stroke-width="2.1" stroke-linejoin="round"/>
      <polygon points="${O1[0]},${O1[1]} ${Ax},${By} ${O2[0]},${O2[1]}" fill="${C.fillRed}" stroke="${C.red}" stroke-width="2.1" stroke-linejoin="round"/>
      <line x1="${O1[0]}" y1="${O1[1]}" x2="${O2[0]}" y2="${O2[1]}" stroke="${C.ink}" stroke-width="2.3"/>
      ${drawTick(O1[0], O1[1], Ax, Ay, 1, C.blue)}
      ${drawTick(O1[0], O1[1], Ax, By, 1, C.red)}
      ${drawTick(O2[0], O2[1], Ax, Ay, 2, C.blue)}
      ${drawTick(O2[0], O2[1], Ax, By, 2, C.red)}
      <circle cx="${O1[0]}" cy="${O1[1]}" r="3" fill="${C.ink}"/>
      <circle cx="${O2[0]}" cy="${O2[1]}" r="3" fill="${C.ink}"/>
      ${txt(O1[0] - 18, O1[1] + 5, 'O₁')}
      ${txt(O2[0] + 18, O2[1] + 5, 'O₂')}
      ${txt(Ax, Ay - 9, 'A')}
      ${txt(Ax, By + 17, 'B')}
    `;
    return wrapSvg(inner, 380, 196);
  }

  // 10. «Конверт / Перекрестье» (два треугольника ABD и DCA над общим основанием AD)
  function svgEnvelopeCross(opts = {}) {
    const A = [68, 156], D = [312, 156], B = [118, 44], Cpt = [262, 44];
    const inner = `
      <polygon points="${A} ${B} ${D}" fill="${C.fillBlue}" stroke="${C.blue}" stroke-width="2.1" stroke-linejoin="round"/>
      <polygon points="${A} ${Cpt} ${D}" fill="${C.fillRed}" stroke="${C.red}" stroke-width="2.1" stroke-linejoin="round"/>
      <line x1="${A[0]}" y1="${A[1]}" x2="${D[0]}" y2="${D[1]}" stroke="${C.ink}" stroke-width="2.6"/>
      ${drawTick(A[0], A[1], B[0], B[1], opts.sides || 1, C.blue)}
      ${drawTick(D[0], D[1], Cpt[0], Cpt[1], opts.sides || 1, C.red)}
      ${opts.diags ? drawTick(B[0], B[1], D[0], D[1], 2, C.blue) : ''}
      ${opts.diags ? drawTick(A[0], A[1], Cpt[0], Cpt[1], 2, C.red) : ''}
      ${opts.baseAngles ? drawAngleArc(A[0], A[1], B[0], B[1], D[0], D[1], 1, C.blue) : ''}
      ${opts.baseAngles ? drawAngleArc(D[0], D[1], Cpt[0], Cpt[1], A[0], A[1], 1, C.red) : ''}
      ${txt(A[0] - 14, A[1] + 10, 'A')}
      ${txt(B[0] - 10, B[1] - 8, 'B')}
      ${txt(Cpt[0] + 10, Cpt[1] - 8, 'C')}
      ${txt(D[0] + 14, D[1] + 10, 'D')}
    `;
    return wrapSvg(inner, 380, 192);
  }

  function makeNumericTask({ category, catName, prompt, questionText, svgHtml = '', answerNum, unitSuffix = '', hint, solutionSteps }) {
    const distractors = new Set([answerNum]);
    const offsets = [-8, -6, -4, -3, -2, 2, 3, 4, 6, 8, 10, -10];
    let guard = 0;
    while (distractors.size < 4 && guard < 40) {
      guard++;
      const cand = answerNum + pickRandom(offsets);
      if (cand > 0 && cand !== answerNum) distractors.add(cand);
    }
    const optsRaw = shuffle(Array.from(distractors)).slice(0, 4);
    const correctIndex = optsRaw.indexOf(answerNum);
    const options = optsRaw.map(v => ({
      text: String(v),
      html: unitSuffix ? `${v} <span class="opt-unit">${unitSuffix}</span>` : String(v)
    }));

    const questionHtml = svgHtml ? `${questionText}${svgHtml}` : questionText;
    return {
      category,
      catName,
      prompt,
      questionText,
      questionHtml,
      svgHtml,
      options,
      correctOptionIndex: correctIndex,
      answer: String(answerNum),
      displayAnswer: String(answerNum),
      unitSuffix,
      forceChoice: false,
      hint,
      solutionSteps
    };
  }

  /* =========================================================================
   * 1. ПЕРВЫЙ ПРИЗНАК (СУС) — 4 РАЗНЫХ ЧЕРТЕЖА
   * ========================================================================= */

  // 1.1 Песочные часы (вертикальные углы)
  function genSasBowtie() {
    const [ao, bo, ab] = randomValidTriangleSides(4, 11, 5, 12);
    const mode = pickRandom(['perim', 'angle', 'side']);
    const svgHtml = svgBowtie({ ao: 1, od: 1, bo: 2, oc: 2, oLeft: 1, oRight: 1, tilted: Math.random() < 0.5 });

    if (mode === 'angle') {
      const angA = randInt(36, 78);
      const angO = randInt(38, 74);
      const angC = 180 - angA - angO;
      return makeNumericTask({
        category: 'sas',
        catName: '1-й признак (СУС)',
        prompt: 'Докажите равенство треугольников и найдите угол:',
        questionText: `Отрезки AD и BC пересекаются в точке O так, что <strong>AO = OD</strong> и <strong>BO = OC</strong>. Известно, что <strong>∠BAO = ${angA}°</strong> и <strong>∠AOB = ${angO}°</strong>.<br>Найдите величину угла <strong>∠DCO</strong> (в градусах).`,
        svgHtml,
        answerNum: angC,
        unitSuffix: '°',
        hint: 'Докажите △AOB = △DOC по 1-му признаку (вертикальные углы), найдите ∠ABO из суммы углов △AOB и используйте ∠DCO = ∠ABO.',
        solutionSteps: [
          'В △AOB и △DOC: AO = OD, BO = OC, ∠AOB = ∠DOC (вертикальные).',
          'По 1-му признаку (СУС) △AOB = △DOC.',
          `Из △AOB: ∠ABO = 180° − ${angA}° − ${angO}° = ${angC}°.`,
          `В равных треугольниках соответственные углы равны: ∠DCO = ∠ABO = <strong>${angC}°</strong>.`
        ]
      });
    }

    if (mode === 'perim') {
      const perim = ao + bo + ab;
      return makeNumericTask({
        category: 'sas',
        catName: '1-й признак (СУС)',
        prompt: 'Докажите равенство треугольников и найдите периметр:',
        questionText: `Отрезки AD и BC пересекаются в точке O и делятся ею пополам. Известно, что <strong>AD = ${2 * ao} см</strong>, <strong>BC = ${2 * bo} см</strong> и <strong>AB = ${ab} см</strong>.<br>Найдите периметр треугольника <strong>DOC</strong> (в см).`,
        svgHtml,
        answerNum: perim,
        unitSuffix: 'см',
        hint: 'Из середины отрезков найдите OD = AD/2 и OC = BC/2, затем докажите △AOB = △DOC по 1-му признаку (вертикальные углы).',
        solutionSteps: [
          `OD = AO = ${2 * ao} : 2 = ${ao} см, OC = BO = ${2 * bo} : 2 = ${bo} см.`,
          '∠AOB = ∠DOC как вертикальные → △AOB = △DOC по 1-му признаку (СУС).',
          `Значит, CD = AB = ${ab} см.`,
          `Периметр △DOC = ${ao} + ${bo} + ${ab} = <strong>${perim} см</strong>.`
        ]
      });
    }

    return makeNumericTask({
      category: 'sas',
      catName: '1-й признак (СУС)',
      prompt: 'Найдите длину отрезка CD:',
      questionText: `Отрезки AD и BC пересекаются в точке O так, что <strong>AO = OD</strong> и <strong>BO = OC</strong>. Периметр треугольника AOB равен <strong>${ao + bo + ab} см</strong>, причём <strong>AO = ${ao} см</strong>, <strong>OC = ${bo} см</strong>.<br>Найдите длину стороны <strong>CD</strong> (в см).`,
      svgHtml,
      answerNum: ab,
      unitSuffix: 'см',
      hint: 'Учтите, что BO = OC, найдите AB из периметра △AOB, затем докажите △AOB = △DOC.',
      solutionSteps: [
        `Так как BO = OC = ${bo} см, в △AOB сторона AB = ${ao + bo + ab} − ${ao} − ${bo} = ${ab} см.`,
        '△AOB = △DOC по 1-му признаку (AO = OD, BO = OC, ∠AOB = ∠DOC).',
        `Следовательно, CD = AB = <strong>${ab} см</strong>.`
      ]
    });
  }

  // 1.2 Параллелограмм с диагональю (AB = CD, ∠BAC = ∠DCA)
  function genSasParallelogram() {
    const [ab, bc, ac] = randomValidTriangleSides(6, 13, 7, 15);
    const svgHtml = svgParallelogram({ ab: 1, cd: 1, angBAC: 1, angDCA: 1 });

    if (Math.random() < 0.5) {
      const angBAC = randInt(28, 56);
      const angB = randInt(62, 118);
      // Проверяем, что угол BCA = 180 - angBAC - angB строго положительный (>= 18°)
      const angBCA = 180 - angBAC - angB;
      if (angBCA >= 18) {
        const angBAD = angBAC + angBCA; // = 180 - angB
        return makeNumericTask({
          category: 'sas',
          catName: '1-й признак (СУС)',
          prompt: 'Докажите равенство треугольников и найдите угол четырёхугольника:',
          questionText: `В четырёхугольнике ABCD проведена диагональ AC так, что <strong>AB = CD</strong> и <strong>∠BAC = ∠DCA</strong>. Известно, что <strong>∠BAC = ${angBAC}°</strong> и <strong>∠ABC = ${angB}°</strong>.<br>Найдите полный угол <strong>∠BAD</strong> (в градусах).`,
          svgHtml,
          answerNum: angBAD,
          unitSuffix: '°',
          hint: 'Докажите △ABC = △CDA по 1-му признаку (AC — общая). Найдите ∠BCA в △ABC и заметьте, что ∠DAC = ∠BCA.',
          solutionSteps: [
            'В △ABC и △CDA: AB = CD, AC — общая сторона, ∠BAC = ∠DCA.',
            'По 1-му признаку (СУС) △ABC = △CDA, поэтому ∠DAC = ∠BCA.',
            `В △ABC: ∠BCA = 180° − ${angBAC}° − ${angB}° = ${angBCA}°.`,
            `Полный угол ∠BAD = ∠BAC + ∠DAC = ${angBAC}° + ${angBCA}° = <strong>${angBAD}°</strong>.`
          ]
        });
      }
    }

    const perimQuad = 2 * (ab + bc);
    return makeNumericTask({
      category: 'sas',
      catName: '1-й признак (СУС)',
      prompt: 'Найдите периметр четырёхугольника ABCD:',
      questionText: `В четырёхугольнике ABCD диагональ AC образует равные углы со сторонами AB и CD: <strong>∠BAC = ∠DCA</strong>, причём <strong>AB = CD = ${ab} см</strong> и <strong>BC = ${bc} см</strong>.<br>Найдите периметр четырёхугольника <strong>ABCD</strong> (в см).`,
      svgHtml,
      answerNum: perimQuad,
      unitSuffix: 'см',
      hint: 'Докажите △ABC = △CDA по 1-му признаку (AC — общая). Из равенства треугольников следует AD = BC.',
      solutionSteps: [
        'В △ABC и △CDA: AB = CD, ∠BAC = ∠DCA, сторона AC — общая.',
        'По 1-му признаку (СУС) △ABC = △CDA.',
        `Следовательно, AD = BC = ${bc} см.`,
        `Периметр ABCD = 2 · (${ab} + ${bc}) = <strong>${perimQuad} см</strong>.`
      ]
    });
  }

  // 1.3 Равные отрезки на сторонах угла O
  function genSasAngleSides() {
    const svgHtml = svgAngleSides();
    if (Math.random() < 0.5) {
      const angO = randInt(30, 56);
      // Так как OD = OA + BD > OA, угол ∠OAD против большей стороны OD строго больше ∠ODA
      const minOAD = Math.floor(90 - angO / 2) + 8;
      const angOAD = randInt(minOAD, 118);
      const angOCB = 180 - angO - angOAD;
      return makeNumericTask({
        category: 'sas',
        catName: '1-й признак (СУС)',
        prompt: 'Найдите угол на чертеже со сторонами угла O:',
        questionText: `На сторонах угла O отложены отрезки <strong>OA = OB</strong> и <strong>AC = BD</strong> (A лежит между O и C, B лежит между O и D). Известно, что <strong>∠O = ${angO}°</strong> и <strong>∠OAD = ${angOAD}°</strong>.<br>Найдите угол <strong>∠OCB</strong> (в градусах).`,
        svgHtml,
        answerNum: angOCB,
        unitSuffix: '°',
        hint: 'Докажите △OAD = △OBC по 1-му признаку (∠O — общий, OA = OB, OD = OC). Тогда ∠OCB = ∠ODA.',
        solutionSteps: [
          'OC = OA + AC = OB + BD = OD.',
          'В △OAD и △OBC: OA = OB, OD = OC, угол ∠O — общий → △OAD = △OBC по 1-му признаку (СУС).',
          `В △OAD: ∠ODA = 180° − ${angO}° − ${angOAD}° = ${angOCB}°.`,
          `Из равенства треугольников ∠OCB = ∠ODA = <strong>${angOCB}°</strong>.`
        ]
      });
    }

    const oa = randInt(5, 10);
    const ac = randInt(4, 9);
    const od = oa + ac;
    const bc = randInt(ac + 2, oa + od - 2);
    const perim = oa + od + bc;
    return makeNumericTask({
      category: 'sas',
      catName: '1-й признак (СУС)',
      prompt: 'Найдите периметр треугольника OAD:',
      questionText: `На сторонах угла O отложены равные отрезки <strong>OA = OB = ${oa} см</strong> и <strong>AC = BD = ${ac} см</strong>. Известно, что <strong>BC = ${bc} см</strong>.<br>Найдите периметр треугольника <strong>OAD</strong> (в см).`,
      svgHtml,
      answerNum: perim,
      unitSuffix: 'см',
      hint: 'Сравните △OAD и △OBC по 1-му признаку (СУС): тогда AD = BC и OD = OB + BD.',
      solutionSteps: [
        `OD = OB + BD = ${oa} + ${ac} = ${od} см, аналогично OC = ${od} см.`,
        'В △OAD и △OBC: OA = OB, OD = OC, ∠O — общий → △OAD = △OBC (СУС).',
        `Отсюда AD = BC = ${bc} см.`,
        `Периметр △OAD = ${oa} + ${od} + ${bc} = <strong>${perim} см</strong>.`
      ]
    });
  }

  // 1.4 Серединный перпендикуляр PM к отрезку KL
  function genSasPerpBisector() {
    const svgHtml = svgPerpBisector();
    if (Math.random() < 0.5) {
      const angK = randInt(32, 74);
      const angKPL = 2 * (90 - angK);
      return makeNumericTask({
        category: 'sas',
        catName: '1-й признак (СУС)',
        prompt: 'Решите задачу на серединный перпендикуляр:',
        questionText: `К отрезку KL в его середине M проведён перпендикуляр PM (<strong>KM = ML</strong>, <strong>PM ⊥ KL</strong>). Известно, что <strong>∠PKM = ${angK}°</strong>.<br>Найдите величину угла <strong>∠KPL</strong> (в градусах).`,
        svgHtml,
        answerNum: angKPL,
        unitSuffix: '°',
        hint: 'Докажите △KMP = △LMP по 1-му признаку (KM = ML, PM — общая, углы при M равны 90°). Найдите ∠KPM и удвойте его.',
        solutionSteps: [
          'В △KMP и △LMP: KM = ML, PM — общая, ∠KMP = ∠LMP = 90°.',
          'По 1-му признаку (СУС) △KMP = △LMP, значит ∠LPM = ∠KPM.',
          `Из прямоугольного △KMP: ∠KPM = 90° − ${angK}° = ${90 - angK}°.`,
          `Полный угол ∠KPL = 2 · ${90 - angK}° = <strong>${angKPL}°</strong>.`
        ]
      });
    }

    const [b, h, a] = pickRandom(PYTH_TRIPLES);
    const perimKLP = 2 * a + 2 * b;
    return makeNumericTask({
      category: 'sas',
      catName: '1-й признак (СУС)',
      prompt: 'Найдите периметр треугольника KLP:',
      questionText: `Прямая PM перпендикулярна отрезку KL и проходит через его середину M. Известно, что <strong>KP = ${a} см</strong> и <strong>ML = ${b} см</strong>.<br>Найдите периметр треугольника <strong>KLP</strong> (в см).`,
      svgHtml,
      answerNum: perimKLP,
      unitSuffix: 'см',
      hint: 'Докажите △KMP = △LMP по 1-му признаку (СУС): тогда LP = KP и KM = ML.',
      solutionSteps: [
        '△KMP = △LMP по 1-му признаку (KM = ML, PM — общая, ∠KMP = ∠LMP = 90°).',
        `Из равенства следует LP = KP = ${a} см, а основание KL = 2 · ${b} = ${2 * b} см.`,
        `Периметр △KLP = ${a} + ${a} + ${2 * b} = <strong>${perimKLP} см</strong>.`
      ]
    });
  }

  /* =========================================================================
   * 2. ВТОРОЙ ПРИЗНАК (УСУ) — 4 РАЗНЫХ ЧЕРТЕЖА
   * ========================================================================= */

  // 2.1 Песочные часы (AO = OD, ∠BAO = ∠CDO, вертикальные)
  function genAsaBowtie() {
    const [ao, bo, ab] = randomValidTriangleSides(5, 12, 4, 11);
    const svgHtml = svgBowtie({ ao: 1, od: 1, angA: 2, angD: 2, oLeft: 1, oRight: 1, tilted: Math.random() < 0.5 });

    if (Math.random() < 0.55) {
      const perim = ao + bo + ab;
      return makeNumericTask({
        category: 'asa',
        catName: '2-й признак (УСУ)',
        prompt: 'Докажите равенство треугольников и найдите периметр:',
        questionText: `Отрезки AD и BC пересекаются в точке O, являющейся серединой AD (<strong>AD = ${2 * ao} см</strong>), причём <strong>∠BAO = ∠CDO</strong>. Известно, что <strong>CD = ${ab} см</strong> и <strong>BC = ${2 * bo} см</strong>.<br>Найдите периметр треугольника <strong>AOB</strong> (в см).`,
        svgHtml,
        answerNum: perim,
        unitSuffix: 'см',
        hint: 'Докажите △AOB = △DOC по 2-му признаку (AO = OD, ∠BAO = ∠CDO, ∠AOB = ∠DOC — вертикальные). Тогда AB = CD и BO = OC = BC/2.',
        solutionSteps: [
          `AO = OD = ${2 * ao} : 2 = ${ao} см.`,
          'В △AOB и △DOC: AO = OD, ∠BAO = ∠CDO, ∠AOB = ∠DOC (вертикальные).',
          'По 2-му признаку (УСУ) △AOB = △DOC.',
          `Отсюда AB = CD = ${ab} см и BO = OC = ${2 * bo} : 2 = ${bo} см.`,
          `Периметр △AOB = ${ao} + ${bo} + ${ab} = <strong>${perim} см</strong>.`
        ]
      });
    }

    const angA = randInt(34, 72);
    const angO = randInt(36, 76);
    const angB = 180 - angA - angO;
    return makeNumericTask({
      category: 'asa',
      catName: '2-й признак (УСУ)',
      prompt: 'Найдите угол ∠DCO:',
      questionText: `Отрезки AD и BC пересекаются в точке O так, что <strong>AO = OD</strong> и <strong>∠BAO = ∠CDO = ${angA}°</strong>. Известно, что <strong>∠AOB = ${angO}°</strong>.<br>Найдите градусную меру угла <strong>∠DCO</strong>.`,
      svgHtml,
      answerNum: angB,
      unitSuffix: '°',
      hint: 'Докажите △AOB = △DOC по 2-му признаку (УСУ) с вертикальными углами, а затем найдите третий угол треугольника.',
      solutionSteps: [
        'В △AOB и △DOC: AO = OD, ∠BAO = ∠CDO, ∠AOB = ∠DOC (вертикальные).',
        'По 2-му признаку (УСУ) △AOB = △DOC.',
        `В △DOC: ∠DCO = 180° − ${angA}° − ${angO}° = <strong>${angB}°</strong>.`
      ]
    });
  }

  // 2.2 Перекрывающиеся треугольники на прямой A-B-C-D («Две крыши»)
  function genAsaTwinPeaks() {
    const svgHtml = svgTwinPeaks();
    if (Math.random() < 0.5) {
      const angA = randInt(35, 68);
      const angB = randInt(38, 72);
      const angE = 180 - angA - angB;
      return makeNumericTask({
        category: 'asa',
        catName: '2-й признак (УСУ)',
        prompt: 'Решите задачу с треугольниками на одной прямой:',
        questionText: `На прямой в указанном порядке лежат точки A, B, C, D, причём <strong>AB = CD</strong>. По одну сторону от прямой построены треугольники EAC и FDB так, что <strong>∠EAC = ∠FDB = ${angA}°</strong> и <strong>∠ECA = ∠FBD = ${angB}°</strong>.<br>Найдите угол <strong>∠DFB</strong> (в градусах).`,
        svgHtml,
        answerNum: angE,
        unitSuffix: '°',
        hint: 'Прибавьте общий отрезок BC к равным отрезкам AB и CD, чтобы получить AC = BD, затем примените 2-й признак.',
        solutionSteps: [
          'Так как AB = CD, прибавим общий отрезок BC: AC = AB + BC = BC + CD = BD.',
          'В △EAC и △FDB: AC = BD, ∠EAC = ∠FDB, ∠ECA = ∠FBD → треугольники равны по 2-му признаку (УСУ).',
          `В △FDB: ∠DFB = 180° − ${angA}° − ${angB}° = <strong>${angE}°</strong>.`
        ]
      });
    }

    const ab = randInt(3, 7);
    const bc = randInt(4, 8);
    const ac = ab + bc;
    const ea = randInt(Math.floor(ac / 2) + 2, ac + 4);
    const minFb = Math.abs(ac - ea) + 2;
    const maxFb = ac + ea - 2;
    const fb = randInt(minFb, Math.max(minFb, maxFb));
    const perim = ac + ea + fb;

    return makeNumericTask({
      category: 'asa',
      catName: '2-й признак (УСУ)',
      prompt: 'Найдите периметр треугольника EAC:',
      questionText: `На прямой лежат точки A, B, C, D, причём <strong>AB = CD = ${ab} см</strong> и <strong>BC = ${bc} см</strong>. Известно, что <strong>∠EAC = ∠FDB</strong>, <strong>∠ECA = ∠FBD</strong>, <strong>DF = ${ea} см</strong> и <strong>FB = ${fb} см</strong>.<br>Найдите периметр треугольника <strong>EAC</strong> (в см).`,
      svgHtml,
      answerNum: perim,
      unitSuffix: 'см',
      hint: 'Докажите AC = BD = AB + BC, затем △EAC = △FDB по 2-му признаку (УСУ). Тогда EA = DF и EC = FB.',
      solutionSteps: [
        `AC = AB + BC = ${ab} + ${bc} = ${ac} см, аналогично BD = ${ac} см.`,
        '△EAC = △FDB по 2-му признаку (AC = BD, ∠EAC = ∠FDB, ∠ECA = ∠FBD).',
        `Значит, EA = DF = ${ea} см и EC = FB = ${fb} см.`,
        `Периметр △EAC = ${ac} + ${ea} + ${fb} = <strong>${perim} см</strong>.`
      ]
    });
  }

  // 2.3 Высота = биссектриса в треугольнике MNK (пифагоровы тройки)
  function genAsaHeightBisector() {
    const svgHtml = svgTriangleSplit({
      labels: ['M', 'N', 'K', 'H'],
      angABM: 1,
      angCBM: 1,
      rightAtM: true
    });

    if (Math.random() < 0.5) {
      const [b, h, a] = pickRandom(PYTH_TRIPLES);
      const perimMNK = 2 * a + 2 * b;
      return makeNumericTask({
        category: 'asa',
        catName: '2-й признак (УСУ)',
        prompt: 'Решите задачу на высоту и биссектрису треугольника:',
        questionText: `В треугольнике MNK отрезок NH является одновременно биссектрисой и высотой (<strong>∠MNH = ∠KNH</strong>, <strong>NH ⊥ MK</strong>). Известно, что <strong>MN = ${a} см</strong> и <strong>MH = ${b} см</strong>.<br>Найдите периметр треугольника <strong>MNK</strong> (в см).`,
        svgHtml,
        answerNum: perimMNK,
        unitSuffix: 'см',
        hint: 'Докажите △MNH = △KNH по 2-му признаку (NH — общая, углы при N равны, углы при H по 90°). Тогда KN = MN и KH = MH.',
        solutionSteps: [
          'В △MNH и △KNH: NH — общая сторона, ∠MNH = ∠KNH, ∠NHM = ∠NHK = 90°.',
          'По 2-му признаку (УСУ) △MNH = △KNH.',
          `Следовательно, KN = MN = ${a} см и MK = 2 · MH = ${2 * b} см.`,
          `Периметр △MNK = ${a} + ${a} + ${2 * b} = <strong>${perimMNK} см</strong>.`
        ]
      });
    }

    const angHalf = randInt(18, 66);
    const angK = 90 - angHalf;
    return makeNumericTask({
      category: 'asa',
      catName: '2-й признак (УСУ)',
      prompt: 'Найдите угол при основании треугольника:',
      questionText: `В треугольнике MNK высота NH делит угол ∠MNK пополам, причём <strong>∠MNH = ${angHalf}°</strong>.<br>Найдите величину угла <strong>∠NKM</strong> (в градусах).`,
      svgHtml,
      answerNum: angK,
      unitSuffix: '°',
      hint: 'Докажите △MNH = △KNH по 2-му признаку (УСУ), затем найдите острый угол в прямоугольном △KNH.',
      solutionSteps: [
        '△MNH = △KNH по 2-му признаку (NH — общая, ∠MNH = ∠KNH, ∠NHM = ∠NHK = 90°).',
        `Значит, ∠KNH = ${angHalf}° и ∠NHK = 90°.`,
        `В прямоугольном △KNH: ∠NKM = 90° − ${angHalf}° = <strong>${angK}°</strong>.`
      ]
    });
  }

  // 2.4 Вертикальный дельтоид с диагональю BD
  function genAsaVerticalKite() {
    const [ab, cd, bd] = randomValidTriangleSides(6, 13, 7, 15);
    const svgHtml = svgVerticalKite({ angB: 1, angD: 2 });

    if (Math.random() < 0.5) {
      const perimABD = ab + cd + bd;
      return makeNumericTask({
        category: 'asa',
        catName: '2-й признак (УСУ)',
        prompt: 'Найдите длину диагонали BD:',
        questionText: `В четырёхугольнике ABCD диагональ BD делит углы B и D пополам: <strong>∠ABD = ∠CBD</strong> и <strong>∠ADB = ∠CDB</strong>. Периметр треугольника ABD равен <strong>${perimABD} см</strong>, причём <strong>CB = ${ab} см</strong> и <strong>CD = ${cd} см</strong>.<br>Найдите длину диагонали <strong>BD</strong> (в см).`,
        svgHtml,
        answerNum: bd,
        unitSuffix: 'см',
        hint: 'Докажите △ABD = △CBD по 2-му признаку (BD — общая). Тогда AB = CB и AD = CD.',
        solutionSteps: [
          '△ABD = △CBD по 2-му признаку (BD — общая, ∠ABD = ∠CBD, ∠ADB = ∠CDB).',
          `Поэтому AB = CB = ${ab} см и AD = CD = ${cd} см.`,
          `BD = P(ABD) − AB − AD = ${perimABD} − ${ab} − ${cd} = <strong>${bd} см</strong>.`
        ]
      });
    }

    const perimQuad = 2 * (ab + cd);
    return makeNumericTask({
      category: 'asa',
      catName: '2-й признак (УСУ)',
      prompt: 'Найдите периметр четырёхугольника ABCD:',
      questionText: `В четырёхугольнике ABCD проведена диагональ BD так, что <strong>∠ABD = ∠CBD</strong> и <strong>∠ADB = ∠CDB</strong>. Известно, что <strong>AB = ${ab} см</strong> и <strong>CD = ${cd} см</strong>.<br>Найдите периметр четырёхугольника <strong>ABCD</strong> (в см).`,
      svgHtml,
      answerNum: perimQuad,
      unitSuffix: 'см',
      hint: 'Из равенства △ABD = △CBD (2-й признак) следует BC = AB и AD = CD.',
      solutionSteps: [
        '△ABD = △CBD по 2-му признаку (BD — общая, прилежащие углы равны).',
        `Значит, BC = AB = ${ab} см и AD = CD = ${cd} см.`,
        `Периметр ABCD = 2 · (${ab} + ${cd}) = <strong>${perimQuad} см</strong>.`
      ]
    });
  }

  /* =========================================================================
   * 3. ТРЕТИЙ ПРИЗНАК (ССС) — 4 РАЗНЫХ ЧЕРТЕЖА
   * ========================================================================= */

  // 3.1 Параллелограмм PQRS (PQ = RS, QR = PS, диагональ PR)
  function genSssParallelogram() {
    const svgHtml = svgParallelogram({ labels: ['P', 'Q', 'R', 'S'], ab: 1, cd: 1, bc: 2, ad: 2 });

    if (Math.random() < 0.55) {
      const angQPR = randInt(26, 54);
      const angSPR = randInt(28, 62);
      const angS = 180 - angQPR - angSPR;
      return makeNumericTask({
        category: 'sss',
        catName: '3-й признак (ССС)',
        prompt: 'Докажите равенство треугольников и найдите угол:',
        questionText: `В четырёхугольнике PQRS противоположные стороны попарно равны: <strong>PQ = RS</strong> и <strong>QR = PS</strong>. Проведена диагональ PR, причём <strong>∠QPR = ${angQPR}°</strong> и <strong>∠SPR = ${angSPR}°</strong>.<br>Найдите угол <strong>∠PSR</strong> (в градусах).`,
        svgHtml,
        answerNum: angS,
        unitSuffix: '°',
        hint: 'Докажите △PQR = △RSP по 3-му признаку (PR — общая). Тогда ∠SRP = ∠QPR, и угол ∠PSR находится из суммы углов △RSP.',
        solutionSteps: [
          'В △PQR и △RSP: PQ = RS, QR = PS, сторона PR — общая.',
          'По 3-му признаку (ССС) △PQR = △RSP.',
          `Следовательно, ∠SRP = ∠QPR = ${angQPR}° (лежат против равных сторон PS и QR).`,
          `В △RSP: ∠PSR = 180° − ${angSPR}° − ${angQPR}° = <strong>${angS}°</strong>.`
        ]
      });
    }

    const [pq, qr, pr] = randomValidTriangleSides(6, 13, 7, 15);
    const perimPQR = pq + qr + pr;
    const perimQuad = 2 * (pq + qr);
    return makeNumericTask({
      category: 'sss',
      catName: '3-й признак (ССС)',
      prompt: 'Найдите периметр четырёхугольника PQRS:',
      questionText: `В четырёхугольнике PQRS стороны <strong>PQ = RS</strong> и <strong>QR = PS</strong>. Периметр треугольника PQR равен <strong>${perimPQR} см</strong>, а диагональ <strong>PR = ${pr} см</strong>.<br>Найдите периметр четырёхугольника <strong>PQRS</strong> (в см).`,
      svgHtml,
      answerNum: perimQuad,
      unitSuffix: 'см',
      hint: 'Найдите сумму PQ + QR = P(PQR) − PR, а затем используйте равенство △PQR = △RSP по 3-му признаку.',
      solutionSteps: [
        `Из △PQR: PQ + QR = ${perimPQR} − ${pr} = ${pq + qr} см.`,
        'По 3-му признаку △PQR = △RSP, значит RS + PS = PQ + QR.',
        `Периметр PQRS = 2 · ${pq + qr} = <strong>${perimQuad} см</strong>.`
      ]
    });
  }

  // 3.2 Треугольник с медианой к основанию (AB = BC, AM = MC)
  function genSssMedian() {
    const svgHtml = svgTriangleSplit({ labels: ['A', 'B', 'C', 'M'], ab: 1, bc: 1, am: 2, mc: 2 });

    if (Math.random() < 0.5) {
      const [am, bm, ab] = pickRandom(PYTH_TRIPLES);
      const perimABM = ab + am + bm;
      const perimABC = 2 * (ab + am);
      return makeNumericTask({
        category: 'sss',
        catName: '3-й признак (ССС)',
        prompt: 'Найдите периметр треугольника ABC:',
        questionText: `В треугольнике ABC стороны <strong>AB = BC</strong>, а <strong>BM</strong> — медиана к стороне AC. Периметр треугольника ABM равен <strong>${perimABM} см</strong>, а длина медианы <strong>BM = ${bm} см</strong>.<br>Найдите периметр треугольника <strong>ABC</strong> (в см).`,
        svgHtml,
        answerNum: perimABC,
        unitSuffix: 'см',
        hint: 'Докажите △ABM = △CBM по 3-му признаку (BM — общая). Тогда P(ABC) = 2 · (AB + AM) = 2 · (P(ABM) − BM).',
        solutionSteps: [
          'В △ABM и △CBM: AB = BC, AM = MC (медиана), BM — общая → △ABM = △CBM (ССС).',
          `AB + AM = P(ABM) − BM = ${perimABM} − ${bm} = ${ab + am} см.`,
          `Периметр △ABC = (AB + AM) + (BC + MC) = 2 · ${ab + am} = <strong>${perimABC} см</strong>.`
        ]
      });
    }

    const angABM = randInt(18, 65);
    const angC = 90 - angABM;
    return makeNumericTask({
      category: 'sss',
      catName: '3-й признак (ССС)',
      prompt: 'Найдите угол при основании треугольника:',
      questionText: `В треугольнике ABC стороны <strong>AB = BC</strong>, проведена медиана BM. Известно, что <strong>∠ABM = ${angABM}°</strong>.<br>Найдите угол <strong>∠ACB</strong> (в градусах).`,
      svgHtml,
      answerNum: angC,
      unitSuffix: '°',
      hint: 'Из равенства △ABM = △CBM (по 3-му признаку) углы ∠AMB и ∠CMB равны и смежные — значит они по 90°!',
      solutionSteps: [
        '△ABM = △CBM по 3-му признаку (AB = BC, AM = MC, BM — общая).',
        'Значит ∠CBM = ∠ABM = ' + angABM + '°, а смежные равные углы ∠AMB = ∠CMB = 180° : 2 = 90°.',
        `В прямоугольном △CBM: ∠ACB = 90° − ${angABM}° = <strong>${angC}°</strong>.`
      ]
    });
  }

  // 3.3 Две пересекающиеся окружности (с реальными дугами!)
  function genSssCircles() {
    const svgHtml = svgTwoCirclesReal();
    if (Math.random() < 0.5) {
      const [r1, r2, d] = randomValidTriangleSides(5, 11, 6, 12);
      const perimQuad = 2 * (r1 + r2);
      return makeNumericTask({
        category: 'sss',
        catName: '3-й признак (ССС)',
        prompt: 'Решите задачу о пересекающихся окружностях:',
        questionText: `Две окружности с центрами O₁ и O₂ и радиусами <strong>${r1} см</strong> и <strong>${r2} см</strong> пересекаются в точках A и B (расстояние между центрами <strong>O₁O₂ = ${d} см</strong>).<br>Найдите периметр четырёхугольника <strong>O₁AO₂B</strong> (в см).`,
        svgHtml,
        answerNum: perimQuad,
        unitSuffix: 'см',
        hint: 'Отрезки O₁A и O₁B — радиусы первой окружности, O₂A и O₂B — радиусы второй. Треугольники O₁AO₂ и O₁BO₂ равны по 3-му признаку.',
        solutionSteps: [
          `O₁A = O₁B = ${r1} см (радиусы первой окружности), O₂A = O₂B = ${r2} см (радиусы второй).`,
          '△O₁AO₂ = △O₁BO₂ по 3-му признаку (O₁O₂ — общая).',
          `Периметр O₁AO₂B = ${r1} + ${r2} + ${r2} + ${r1} = <strong>${perimQuad} см</strong>.`
        ]
      });
    }

    const a1 = randInt(32, 62);
    const a2 = randInt(28, 58);
    const angB = 180 - a1 - a2;
    return makeNumericTask({
      category: 'sss',
      catName: '3-й признак (ССС)',
      prompt: 'Найдите угол между радиусами окружностей:',
      questionText: `Две окружности с центрами O₁ и O₂ пересекаются в точках A и B. Известно, что <strong>∠AO₁O₂ = ${a1}°</strong> и <strong>∠AO₂O₁ = ${a2}°</strong>.<br>Найдите угол <strong>∠O₁BO₂</strong> (в градусах).`,
      svgHtml,
      answerNum: angB,
      unitSuffix: '°',
      hint: 'Докажите △O₁AO₂ = △O₁BO₂ по 3-му признаку (равные радиусы + общая линия центров), тогда ∠O₁BO₂ = ∠O₁AO₂.',
      solutionSteps: [
        'O₁A = O₁B (радиусы 1-й окружности), O₂A = O₂B (радиусы 2-й), O₁O₂ — общая.',
        'По 3-му признаку (ССС) △O₁AO₂ = △O₁BO₂, значит ∠O₁BO₂ = ∠O₁AO₂.',
        `В △O₁AO₂: ∠O₁AO₂ = 180° − ${a1}° − ${a2}° = <strong>${angB}°</strong>.`
      ]
    });
  }

  // 3.4 Горизонтальный вытянутый дельтоид
  function genSssKite() {
    const svgHtml = svgHorizontalKite();
    // ∠BAC > ∠BCA, чтобы AB < BC соответствовало вытянутому чертежу и 2·∠BAC < 180° (выпуклый дельтоид)
    const angBAC = randInt(44, 66);
    const angBCA = randInt(20, 38);
    const angB = 180 - angBAC - angBCA;
    const mode = pickRandom(['angD', 'fullBAD']);

    if (mode === 'angD') {
      return makeNumericTask({
        category: 'sss',
        catName: '3-й признак (ССС)',
        prompt: 'Найдите угол дельтоида ABCD:',
        questionText: `В четырёхугольнике ABCD стороны <strong>AB = AD</strong> и <strong>BC = DC</strong>. Известно, что <strong>∠BAC = ${angBAC}°</strong> и <strong>∠BCA = ${angBCA}°</strong>.<br>Найдите величину угла <strong>∠ADC</strong> (в градусах).`,
        svgHtml,
        answerNum: angB,
        unitSuffix: '°',
        hint: 'Проведите диагональ AC и докажите △ABC = △ADC по 3-му признаку (ССС), затем найдите ∠ABC = ∠ADC.',
        solutionSteps: [
          'В △ABC и △ADC: AB = AD, BC = DC, сторона AC — общая.',
          'По 3-му признаку (ССС) △ABC = △ADC, значит ∠ADC = ∠ABC.',
          `Из △ABC: ∠ABC = 180° − ${angBAC}° − ${angBCA}° = <strong>${angB}°</strong>.`
        ]
      });
    }

    return makeNumericTask({
      category: 'sss',
      catName: '3-й признак (ССС)',
      prompt: 'Найдите полный угол ∠BAD:',
      questionText: `В четырёхугольнике ABCD стороны <strong>AB = AD</strong> и <strong>BC = DC</strong>. Известно, что <strong>∠ABC = ${angB}°</strong> и <strong>∠BCA = ${angBCA}°</strong>.<br>Найдите величину угла <strong>∠BAD</strong> (в градусах).`,
      svgHtml,
      answerNum: 2 * angBAC,
      unitSuffix: '°',
      hint: 'Найдите ∠BAC из △ABC, затем используйте равенство △ABC = △ADC по 3-му признаку (∠DAC = ∠BAC).',
      solutionSteps: [
        `Из △ABC: ∠BAC = 180° − ${angB}° − ${angBCA}° = ${angBAC}°.`,
        '△ABC = △ADC по 3-му признаку (ССС), значит ∠DAC = ∠BAC = ' + angBAC + '°.',
        `Полный угол ∠BAD = 2 · ${angBAC}° = <strong>${2 * angBAC}°</strong>.`
      ]
    });
  }

  /* =========================================================================
   * 4. КОМБИНИРОВАННЫЕ ЗАДАЧИ (problems) — ВКЛЮЧАЯ ЧЕРТЁЖ «КОНВЕРТ»
   * ========================================================================= */

  // 4.1 Конверт / Перекрестье (два треугольника ABD и DCA над общим основанием AD)
  function genEnvelopeProblem() {
    if (Math.random() < 0.5) {
      // По 1-му признаку (AB = DC, ∠BAD = ∠CDA, AD — общая); гарантируем ab !== bd, чтобы точки B и C не совпадали
      let [ab, ad, bd] = randomValidTriangleSides(6, 12, 8, 15);
      while (ab === bd) {
        [ab, ad, bd] = randomValidTriangleSides(6, 12, 8, 15);
      }
      const perimABD = ab + ad + bd;
      const svgHtml = svgEnvelopeCross({ sides: 1, baseAngles: true });
      return makeNumericTask({
        category: 'problems',
        catName: 'Задача · «Конверт» (СУС)',
        prompt: 'Найдите длину отрезка AC:',
        questionText: `На рисунке точки B и C лежат по одну сторону от отрезка AD, причём <strong>AB = DC = ${ab} см</strong> и <strong>∠BAD = ∠CDA</strong>. Периметр треугольника ABD равен <strong>${perimABD} см</strong>, а <strong>AD = ${ad} см</strong>.<br>Найдите длину отрезка <strong>AC</strong> (в см).`,
        svgHtml,
        answerNum: bd,
        unitSuffix: 'см',
        hint: 'Докажите △ABD = △DCA по 1-му признаку (AB = DC, AD — общая, ∠BAD = ∠CDA). Тогда AC = BD.',
        solutionSteps: [
          'В △ABD и △DCA: AB = DC, ∠BAD = ∠CDA, сторона AD — общая.',
          'По 1-му признаку (СУС) △ABD = △DCA, значит AC = BD.',
          `Из периметра △ABD: BD = ${perimABD} − ${ab} − ${ad} = ${bd} см.`,
          `Следовательно, AC = <strong>${bd} см</strong>.`
        ]
      });
    }

    // По 3-му признаку (AB = DC, AC = DB, AD — общая); гарантируем ∠CDA > ∠ADB, чтобы B и C не совпадали
    const angABD = randInt(48, 76);
    const angADB = randInt(24, 44);
    const angCDA = 180 - angABD - angADB;
    const svgHtml = svgEnvelopeCross({ sides: 1, diags: true });
    return makeNumericTask({
      category: 'problems',
      catName: 'Задача · «Конверт» (ССС)',
      prompt: 'Найдите угол ∠CDA:',
      questionText: `На рисунке точки B и C лежат по одну сторону от отрезка AD, причём <strong>AB = DC</strong> и <strong>AC = DB</strong>. Известно, что <strong>∠ABD = ${angABD}°</strong> и <strong>∠ADB = ${angADB}°</strong>.<br>Найдите градусную меру угла <strong>∠CDA</strong>.`,
      svgHtml,
      answerNum: angCDA,
      unitSuffix: '°',
      hint: 'Докажите △ABD = △DCA по 3-му признаку (AB = DC, DB = AC, AD — общая). Тогда ∠CDA = ∠BAD.',
      solutionSteps: [
        'В △ABD и △DCA: AB = DC, BD = CA, сторона AD — общая.',
        'По 3-му признаку (ССС) △ABD = △DCA, значит ∠CDA = ∠BAD.',
        `Из △ABD: ∠BAD = 180° − ${angABD}° − ${angADB}° = ${angCDA}°.`,
        `Следовательно, ∠CDA = <strong>${angCDA}°</strong>.`
      ]
    });
  }

  const GENERATORS = {
    sas: [genSasBowtie, genSasParallelogram, genSasAngleSides, genSasPerpBisector],
    asa: [genAsaBowtie, genAsaTwinPeaks, genAsaHeightBisector, genAsaVerticalKite],
    sss: [genSssParallelogram, genSssMedian, genSssCircles, genSssKite],
    problems: [genEnvelopeProblem, genSasParallelogram, genAsaTwinPeaks, genSssParallelogram, genSssCircles, genSssMedian]
  };

  function generateTask(category = 'all') {
    const keys = Object.keys(GENERATORS);
    const normalized = String(category || 'all').replace(/^tc_/, '');
    const targetCat = (normalized && normalized !== 'all' && GENERATORS[normalized])
      ? normalized
      : pickRandom(keys);
    const fn = pickRandom(GENERATORS[targetCat]);
    return fn();
  }

  function checkAnswer(task, rawUserAnswer) {
    if (!task) return { isCorrect: false, error: 'Задание не найдено' };

    if (typeof rawUserAnswer === 'number' && rawUserAnswer >= 0 && rawUserAnswer < (task.options ? task.options.length : 4)) {
      const isCorrect = rawUserAnswer === task.correctOptionIndex;
      return {
        isCorrect,
        correctIndex: task.correctOptionIndex,
        displayAnswer: `${task.displayAnswer}${task.unitSuffix ? ' ' + task.unitSuffix : ''}`.trim()
      };
    }

    const rawStr = String(rawUserAnswer || '').trim();
    if (!rawStr) return { isCorrect: false, error: 'Введите ответ' };

    const uNum = Number(rawStr.replace(',', '.'));
    const cNum = Number(String(task.answer).replace(',', '.'));
    if (!Number.isNaN(uNum) && !Number.isNaN(cNum) && Math.abs(uNum - cNum) < 1e-6) {
      return {
        isCorrect: true,
        displayAnswer: `${task.displayAnswer}${task.unitSuffix ? ' ' + task.unitSuffix : ''}`.trim()
      };
    }

    return {
      isCorrect: false,
      displayAnswer: `${task.displayAnswer}${task.unitSuffix ? ' ' + task.unitSuffix : ''}`.trim()
    };
  }

  return {
    generateTask,
    checkAnswer,
    GENERATORS
  };
}));
