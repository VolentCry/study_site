/**
 * Тренажёр по математике · 5 класс
 * «Прямоугольный параллелепипед и куб: площадь всей поверхности и объём»
 *
 * Включает:
 * - Задачи на площадь полной поверхности и боковую/открытую поверхность куба и параллелепипеда
 * - Задачи на объём и нахождение неизвестного измерения
 * - Задачи на параллелепипед с вырезанным куском (угловой вырез, ступенька, П-образный паз, передняя ниша)
 *   с точными 3D-чертежами и подписанными размерами всех сторон
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ParallelepipedCubeTrainer = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const COLORS = {
    ink: '#19273c',
    stroke: '#263f61',
    accent: '#b7464e',
    emerald: '#0f766e',
    gold: '#b45309',
    muted: '#64748b',
    topFace: '#f7ead7',
    frontFace: '#dce7f3',
    rightFace: '#c2d3e8',
    cutTop: '#fbe0be',
    cutFront: '#f6d1d5',
    cutRight: '#ebbcc2'
  };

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

  function formatNum(n) {
    const parts = String(Math.round(n * 1e5) / 1e5).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return parts.join(',');
  }

  // =========================================================================
  // 3D AXONOMETRIC SVG RENDERER
  // =========================================================================
  function createProjector(A, B, C, svgW = 440, svgH = 285) {
    const raw = (x, y, z) => [
      x * 0.92 + z * 0.56,
      x * 0.16 - y * 0.96 - z * 0.34
    ];
    const corners = [
      [0, 0, 0], [A, 0, 0], [A, C, 0], [0, C, 0],
      [0, 0, B], [A, 0, B], [A, C, B], [0, C, B]
    ].map(([x, y, z]) => raw(x, y, z));

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [px, py] of corners) {
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }

    const scale = Math.min((svgW - 118) / Math.max(1, maxX - minX), (svgH - 96) / Math.max(1, maxY - minY));
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;

    return function proj(x, y, z) {
      const [rx, ry] = raw(x, y, z);
      return [
        svgW / 2 + (rx - cx) * scale,
        svgH / 2 + (ry - cy) * scale + 4
      ];
    };
  }

  function polySvg(pts, fill, opts = {}) {
    const d = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
    const stroke = opts.stroke || COLORS.stroke;
    const sw = opts.strokeWidth || 1.8;
    const dash = opts.dash ? ` stroke-dasharray="${opts.dash}"` : '';
    const op = opts.opacity !== undefined ? ` fill-opacity="${opts.opacity}"` : '';
    return `<polygon points="${d}" fill="${fill}"${op} stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"${dash}/>`;
  }

  function lineSvg(p1, p2, opts = {}) {
    const stroke = opts.stroke || COLORS.stroke;
    const sw = opts.strokeWidth || 1.3;
    const dash = opts.dash ? ` stroke-dasharray="${opts.dash}"` : '';
    const op = opts.opacity !== undefined ? ` opacity="${opts.opacity}"` : '';
    return `<line x1="${p1[0].toFixed(1)}" y1="${p1[1].toFixed(1)}" x2="${p2[0].toFixed(1)}" y2="${p2[1].toFixed(1)}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"${dash}${op}/>`;
  }

  function dimPill(x, y, label, borderCol = COLORS.stroke) {
    const text = String(label);
    const w = Math.max(30, text.length * 7.1 + 14);
    const h = 21;
    return `
      <g>
        <rect x="${(x - w / 2).toFixed(1)}" y="${(y - h / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${h}" rx="6"
              fill="#ffffff" fill-opacity="0.95" stroke="${borderCol}" stroke-width="1.25"/>
        <text x="${x.toFixed(1)}" y="${(y + 1).toFixed(1)}" fill="${COLORS.ink}"
              font-family="DM Sans, sans-serif" font-size="11.5" font-weight="800"
              text-anchor="middle" dominant-baseline="middle">${text}</text>
      </g>
    `;
  }

  function mid2(p1, p2, dx = 0, dy = 0) {
    return [(p1[0] + p2[0]) / 2 + dx, (p1[1] + p2[1]) / 2 + dy];
  }

  function wrapSvg(inner, w = 440, h = 285) {
    return `
      <div class="pc-svg-wrap" style="display:flex; justify-content:center; margin:14px 0 4px;">
        <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"
             style="background:#ffffff; border-radius:14px; border:1px solid rgba(38,63,97,0.2); box-shadow:0 4px 16px rgba(0,0,0,0.06); max-width:100%; height:auto;">
          ${inner}
        </svg>
      </div>
    `.trim();
  }

  // Standard full box / cube SVG
  function renderSimpleBoxSvg(a, b, c, labelA, labelB, labelC, opts = {}) {
    // Visual proportions capped gently so thin boxes remain clearly readable
    const va = opts.isCube ? 5 : Math.max(3.2, Math.min(9, a));
    const vb = opts.isCube ? 5 : Math.max(2.6, Math.min(7, b));
    const vc = opts.isCube ? 5 : Math.max(2.6, Math.min(7, c));
    const P = createProjector(va, vb, vc);

    const p000 = P(0, 0, 0), pA00 = P(va, 0, 0), pAC0 = P(va, vc, 0), p0C0 = P(0, vc, 0);
    const p00B = P(0, 0, vb), pA0B = P(va, 0, vb), pACB = P(va, vc, vb), p0CB = P(0, vc, vb);

    let s = '';
    // Hidden back edges
    s += lineSvg(p000, p00B, { dash: '5 4', opacity: 0.32 });
    s += lineSvg(p00B, pA0B, { dash: '5 4', opacity: 0.32 });
    s += lineSvg(p00B, p0CB, { dash: '5 4', opacity: 0.32 });

    // 3 visible faces
    if (opts.openTop) {
      // Open-top aquarium: draw inner back & left walls first, then front & right semi-tinted
      s += polySvg([p00B, pA0B, pACB, p0CB], '#e9eff6', { opacity: 0.95 });
      s += polySvg([p000, p00B, p0CB, p0C0], '#eef3f9', { opacity: 0.95 });
      s += polySvg([p000, pA00, pA0B, p00B], '#d8e4f0', { opacity: 0.9 });
      s += polySvg([pA00, pA0B, pACB, pAC0], COLORS.rightFace, { opacity: 0.65 });
      s += polySvg([p000, pA00, pAC0, p0C0], COLORS.frontFace, { opacity: 0.65 });
      s += lineSvg(p0C0, pAC0, { stroke: COLORS.accent, strokeWidth: 2.2 });
      s += lineSvg(pAC0, pACB, { stroke: COLORS.accent, strokeWidth: 2.2 });
      s += lineSvg(pACB, p0CB, { stroke: COLORS.accent, strokeWidth: 2.2 });
      s += lineSvg(p0CB, p0C0, { stroke: COLORS.accent, strokeWidth: 2.2 });
    } else {
      s += polySvg([p0C0, pAC0, pACB, p0CB], COLORS.topFace);
      s += polySvg([pA00, pA0B, pACB, pAC0], COLORS.rightFace);
      s += polySvg([p000, pA00, pAC0, p0C0], COLORS.frontFace);
    }

    // Labels
    const mA = mid2(p000, pA00, 0, 17);
    const mB = mid2(pA00, pA0B, 22, 13);
    const mC = mid2(p000, p0C0, -25, 0);
    s += dimPill(mA[0], mA[1], labelA, COLORS.accent);
    if (!opts.isCube || opts.showAllCubeEdges) {
      s += dimPill(mB[0], mB[1], labelB, COLORS.stroke);
      s += dimPill(mC[0], mC[1], labelC, COLORS.gold);
    }

    return wrapSvg(s);
  }

  // =========================================================================
  // 4 CUTOUT SHAPES WITH COMPLETE DIMENSION LABELS
  // =========================================================================

  // Shape A: Corner cutout [A-dx..A] x [C-dy..C] x [0..dz]
  function renderCornerCutoutSvg({ A, B, C, dx, dy, dz, unit }) {
    const P = createProjector(A, B, C);
    let s = '';

    // Subtle full bounding box ghost edges for the missing corner
    s += lineSvg(P(A - dx, C, 0), P(A, C, 0), { stroke: COLORS.accent, dash: '4 4', opacity: 0.55 });
    s += lineSvg(P(A, C, 0), P(A, C, dz), { stroke: COLORS.accent, dash: '4 4', opacity: 0.55 });
    s += lineSvg(P(A, C - dy, 0), P(A, C, 0), { stroke: COLORS.accent, dash: '4 4', opacity: 0.55 });

    // 3 inner cutout faces
    s += polySvg([P(A - dx, C - dy, 0), P(A, C - dy, 0), P(A, C - dy, dz), P(A - dx, C - dy, dz)], COLORS.cutTop);
    s += polySvg([P(A - dx, C - dy, dz), P(A, C - dy, dz), P(A, C, dz), P(A - dx, C, dz)], COLORS.cutFront);
    s += polySvg([P(A - dx, C - dy, 0), P(A - dx, C - dy, dz), P(A - dx, C, dz), P(A - dx, C, 0)], COLORS.cutRight);

    // 3 outer L-faces
    s += polySvg([P(0, C, 0), P(A - dx, C, 0), P(A - dx, C, dz), P(A, C, dz), P(A, C, B), P(0, C, B)], COLORS.topFace);
    s += polySvg([P(A, 0, 0), P(A, 0, B), P(A, C, B), P(A, C, dz), P(A, C - dy, dz), P(A, C - dy, 0)], COLORS.rightFace);
    s += polySvg([P(0, 0, 0), P(A, 0, 0), P(A, C - dy, 0), P(A - dx, C - dy, 0), P(A - dx, C, 0), P(0, C, 0)], COLORS.frontFace);

    // Dimension pills for ALL dimensions
    const mA = mid2(P(0, 0, 0), P(A, 0, 0), 0, 18);
    const mB = mid2(P(A, 0, 0), P(A, 0, B), 24, 13);
    const mC = mid2(P(0, 0, 0), P(0, C, 0), -26, 0);
    const mdx = mid2(P(A - dx, C - dy, 0), P(A, C - dy, 0), -2, 15);
    const mdy = mid2(P(A - dx, C - dy, 0), P(A - dx, C, 0), -23, -2);
    const mdz = mid2(P(A, C - dy, 0), P(A, C - dy, dz), 24, 10);

    s += dimPill(mA[0], mA[1], `${A} ${unit}`, COLORS.stroke);
    s += dimPill(mB[0], mB[1], `${B} ${unit}`, COLORS.stroke);
    s += dimPill(mC[0], mC[1], `${C} ${unit}`, COLORS.stroke);
    s += dimPill(mdx[0], mdx[1], `${dx} ${unit}`, COLORS.accent);
    s += dimPill(mdy[0], mdy[1], `${dy} ${unit}`, COLORS.accent);
    s += dimPill(mdz[0], mdz[1], `${dz} ${unit}`, COLORS.accent);

    return wrapSvg(s);
  }

  // Shape B: L-shaped step across full depth B: [A-dx..A] x [C-dy..C] x [0..B]
  function renderStepCutoutSvg({ A, B, C, dx, dy, unit }) {
    const P = createProjector(A, B, C);
    let s = '';

    // Ghost outline of removed piece
    s += lineSvg(P(A - dx, C, 0), P(A, C, 0), { stroke: COLORS.accent, dash: '4 4', opacity: 0.5 });
    s += lineSvg(P(A, C - dy, 0), P(A, C, 0), { stroke: COLORS.accent, dash: '4 4', opacity: 0.5 });
    s += lineSvg(P(A, C, 0), P(A, C, B), { stroke: COLORS.accent, dash: '4 4', opacity: 0.5 });
    s += lineSvg(P(A - dx, C, B), P(A, C, B), { stroke: COLORS.accent, dash: '4 4', opacity: 0.5 });

    // Faces in clean painter order
    s += polySvg([P(0, C, 0), P(A - dx, C, 0), P(A - dx, C, B), P(0, C, B)], COLORS.topFace);
    s += polySvg([P(A - dx, C - dy, 0), P(A - dx, C - dy, B), P(A - dx, C, B), P(A - dx, C, 0)], COLORS.cutRight);
    s += polySvg([P(A - dx, C - dy, 0), P(A, C - dy, 0), P(A, C - dy, B), P(A - dx, C - dy, B)], COLORS.cutTop);
    s += polySvg([P(A, 0, 0), P(A, 0, B), P(A, C - dy, B), P(A, C - dy, 0)], COLORS.rightFace);
    s += polySvg([P(0, 0, 0), P(A, 0, 0), P(A, C - dy, 0), P(A - dx, C - dy, 0), P(A - dx, C, 0), P(0, C, 0)], COLORS.frontFace);

    // Labels for all sides
    const mA = mid2(P(0, 0, 0), P(A, 0, 0), 0, 18);
    const mB = mid2(P(A, 0, 0), P(A, 0, B), 24, 13);
    const mC = mid2(P(0, 0, 0), P(0, C, 0), -26, 0);
    const mdx = mid2(P(A - dx, C - dy, 0), P(A, C - dy, 0), 0, 15);
    const mdy = mid2(P(A - dx, C - dy, 0), P(A - dx, C, 0), -23, 0);
    const mw1 = mid2(P(0, C, B), P(A - dx, C, B), -4, -15);
    const mh2 = mid2(P(A, 0, B), P(A, C - dy, B), 26, 0);

    s += dimPill(mA[0], mA[1], `${A} ${unit}`, COLORS.stroke);
    s += dimPill(mB[0], mB[1], `${B} ${unit}`, COLORS.stroke);
    s += dimPill(mC[0], mC[1], `${C} ${unit}`, COLORS.stroke);
    s += dimPill(mdx[0], mdx[1], `${dx} ${unit}`, COLORS.accent);
    s += dimPill(mdy[0], mdy[1], `${dy} ${unit}`, COLORS.accent);
    s += dimPill(mw1[0], mw1[1], `${A - dx} ${unit}`, COLORS.gold);
    s += dimPill(mh2[0], mh2[1], `${C - dy} ${unit}`, COLORS.gold);

    return wrapSvg(s);
  }

  // Shape C: U-groove through full depth B: x in [w1..w1+gx], y in [C-dy..C], z in [0..B]
  function renderGrooveCutoutSvg({ A, B, C, w1, gx, dy, unit }) {
    const P = createProjector(A, B, C);
    const w2 = A - w1 - gx;
    let s = '';

    // Groove inner faces first
    s += polySvg([P(w1, C - dy, 0), P(w1, C - dy, B), P(w1, C, B), P(w1, C, 0)], COLORS.cutRight);
    s += polySvg([P(w1, C - dy, 0), P(w1 + gx, C - dy, 0), P(w1 + gx, C - dy, B), P(w1, C - dy, B)], COLORS.cutTop);

    // Outer top, right, front U-face
    s += polySvg([P(0, C, 0), P(w1, C, 0), P(w1, C, B), P(0, C, B)], COLORS.topFace);
    s += polySvg([P(w1 + gx, C, 0), P(A, C, 0), P(A, C, B), P(w1 + gx, C, B)], COLORS.topFace);
    s += polySvg([P(A, 0, 0), P(A, 0, B), P(A, C, B), P(A, C, 0)], COLORS.rightFace);
    s += polySvg([
      P(0, 0, 0), P(A, 0, 0), P(A, C, 0),
      P(w1 + gx, C, 0), P(w1 + gx, C - dy, 0),
      P(w1, C - dy, 0), P(w1, C, 0), P(0, C, 0)
    ], COLORS.frontFace);

    // Ghost top edges across groove
    s += lineSvg(P(w1, C, 0), P(w1 + gx, C, 0), { stroke: COLORS.accent, dash: '4 4', opacity: 0.45 });
    s += lineSvg(P(w1, C, B), P(w1 + gx, C, B), { stroke: COLORS.accent, dash: '4 4', opacity: 0.45 });

    const mA = mid2(P(0, 0, 0), P(A, 0, 0), 0, 18);
    const mB = mid2(P(A, 0, 0), P(A, 0, B), 24, 13);
    const mC = mid2(P(0, 0, 0), P(0, C, 0), -26, 0);
    const mw1 = mid2(P(0, C, B), P(w1, C, B), -8, -15);
    const mw2 = mid2(P(w1 + gx, C, B), P(A, C, B), 10, -15);
    const mgx = mid2(P(w1, C - dy, 0), P(w1 + gx, C - dy, 0), 0, 15);
    const mdy = mid2(P(w1, C - dy, 0), P(w1, C, 0), -21, 0);

    s += dimPill(mA[0], mA[1], `${A} ${unit}`, COLORS.stroke);
    s += dimPill(mB[0], mB[1], `${B} ${unit}`, COLORS.stroke);
    s += dimPill(mC[0], mC[1], `${C} ${unit}`, COLORS.stroke);
    s += dimPill(mw1[0], mw1[1], `${w1} ${unit}`, COLORS.gold);
    s += dimPill(mw2[0], mw2[1], `${w2} ${unit}`, COLORS.gold);
    s += dimPill(mgx[0], mgx[1], `${gx} ${unit}`, COLORS.accent);
    s += dimPill(mdy[0], mdy[1], `${dy} ${unit}`, COLORS.accent);

    return wrapSvg(s);
  }

  // Shape D: Front-top notch x in [w1..w1+gx], y in [C-dy..C], z in [0..dz] (dz < B)
  function renderFrontNotchSvg({ A, B, C, w1, gx, dy, dz, unit }) {
    const P = createProjector(A, B, C);
    const w2 = A - w1 - gx;
    let s = '';

    // 3 inner notch faces first
    s += polySvg([P(w1, C - dy, dz), P(w1 + gx, C - dy, dz), P(w1 + gx, C, dz), P(w1, C, dz)], COLORS.cutFront);
    s += polySvg([P(w1, C - dy, 0), P(w1, C - dy, dz), P(w1, C, dz), P(w1, C, 0)], COLORS.cutRight);
    s += polySvg([P(w1, C - dy, 0), P(w1 + gx, C - dy, 0), P(w1 + gx, C - dy, dz), P(w1, C - dy, dz)], COLORS.cutTop);

    // Outer Top U-face, Right face, Front U-face
    s += polySvg([
      P(0, C, 0), P(w1, C, 0), P(w1, C, dz), P(w1 + gx, C, dz),
      P(w1 + gx, C, 0), P(A, C, 0), P(A, C, B), P(0, C, B)
    ], COLORS.topFace);
    s += polySvg([P(A, 0, 0), P(A, 0, B), P(A, C, B), P(A, C, 0)], COLORS.rightFace);
    s += polySvg([
      P(0, 0, 0), P(A, 0, 0), P(A, C, 0),
      P(w1 + gx, C, 0), P(w1 + gx, C - dy, 0),
      P(w1, C - dy, 0), P(w1, C, 0), P(0, C, 0)
    ], COLORS.frontFace);

    // Ghost edge on front top
    s += lineSvg(P(w1, C, 0), P(w1 + gx, C, 0), { stroke: COLORS.accent, dash: '4 4', opacity: 0.45 });

    const mA = mid2(P(0, 0, 0), P(A, 0, 0), 0, 18);
    const mB = mid2(P(A, 0, 0), P(A, 0, B), 24, 13);
    const mC = mid2(P(0, 0, 0), P(0, C, 0), -26, 0);
    const mw1 = mid2(P(0, C, B), P(w1, C, B), -8, -15);
    const mw2 = mid2(P(w1 + gx, C, B), P(A, C, B), 10, -15);
    const mgx = mid2(P(w1, C - dy, 0), P(w1 + gx, C - dy, 0), 0, 15);
    const mdy = mid2(P(w1, C - dy, 0), P(w1, C, 0), -21, 0);
    const mdz = mid2(P(w1 + gx, C, 0), P(w1 + gx, C, dz), 21, 2);

    s += dimPill(mA[0], mA[1], `${A} ${unit}`, COLORS.stroke);
    s += dimPill(mB[0], mB[1], `${B} ${unit}`, COLORS.stroke);
    s += dimPill(mC[0], mC[1], `${C} ${unit}`, COLORS.stroke);
    s += dimPill(mw1[0], mw1[1], `${w1} ${unit}`, COLORS.gold);
    s += dimPill(mw2[0], mw2[1], `${w2} ${unit}`, COLORS.gold);
    s += dimPill(mgx[0], mgx[1], `${gx} ${unit}`, COLORS.accent);
    s += dimPill(mdy[0], mdy[1], `${dy} ${unit}`, COLORS.accent);
    s += dimPill(mdz[0], mdz[1], `${dz} ${unit}`, COLORS.accent);

    return wrapSvg(s);
  }

  // =========================================================================
  // OPTIONS & TASK FACTORY
  // =========================================================================
  function buildNumericOptions(correctVal, unitSuffix, customDistractors = []) {
    const c = Math.round(correctVal * 1e5) / 1e5;
    const pool = new Set();

    for (const d of customDistractors) {
      if (pool.size >= 3) break;
      if (Number.isFinite(d) && d > 0 && Math.abs(d - c) > 1e-5) pool.add(Math.round(d * 1e5) / 1e5);
    }

    const fallback = [
      c + 4, c - 4, c + 6, c - 6, c + 10, c - 10,
      c + 12, c - 12, c + 20, c - 20, Math.round(c * 1.5), Math.round(c / 2), c + 2, c - 2
    ];
    for (const cand of shuffle(fallback)) {
      if (pool.size >= 3) break;
      if (cand > 0 && Math.abs(cand - c) > 1e-5) pool.add(cand);
    }

    let guard = 0;
    while (pool.size < 3 && guard < 30) {
      guard++;
      const cand = c + randInt(1, 25);
      if (cand > 0 && Math.abs(cand - c) > 1e-5) pool.add(cand);
    }

    const raw = shuffle([c, ...Array.from(pool).slice(0, 3)]);
    const correctIndex = raw.findIndex((v) => Math.abs(v - c) < 1e-5);
    const suffix = unitSuffix ? ` ${unitSuffix}` : '';
    const options = raw.map((v) => ({
      value: String(v),
      text: `${formatNum(v)}${suffix}`,
      html: `${formatNum(v)}${suffix}`
    }));
    return { options, correctIndex };
  }

  function makeTask({ category, catName, prompt, questionText, svgHtml, answerNum, unitSuffix, distractors, hint, solutionSteps }) {
    const ansCanonical = String(answerNum);
    const ansDisplay = formatNum(answerNum);
    const { options, correctIndex } = buildNumericOptions(answerNum, unitSuffix, distractors);
    return {
      category,
      catName,
      prompt,
      questionHtml: `<div class="pc-q-text">${questionText}</div>${svgHtml}`,
      answer: ansCanonical,
      displayAnswer: ansDisplay,
      unitSuffix: unitSuffix || '',
      acceptedAnswers: [
        ansCanonical,
        ansDisplay,
        ansDisplay.replace(/\s+/g, ''),
        unitSuffix ? `${ansDisplay}${unitSuffix}` : ansDisplay,
        unitSuffix ? `${ansDisplay} ${unitSuffix}` : ansDisplay
      ],
      options,
      correctOptionIndex: correctIndex,
      forceChoice: false,
      hint,
      solutionSteps
    };
  }

  // =========================================================================
  // 1. ПЛОЩАДЬ ПОВЕРХНОСТИ (КУБ И ПАРАЛЛЕЛЕПИПЕД)
  // =========================================================================
  function genSurfaceTask() {
    const kind = pickRandom(['box_full', 'box_full', 'cube_full', 'open_box', 'cube_edge_from_surf']);
    const unit = pickRandom(['см', 'дм']);

    if (kind === 'cube_full') {
      const a = randInt(2, 11);
      const s = 6 * a * a;
      const svg = renderSimpleBoxSvg(a, a, a, `${a} ${unit}`, `${a} ${unit}`, `${a} ${unit}`, { isCube: true, showAllCubeEdges: true });
      return makeTask({
        category: 'surface',
        catName: 'Площадь поверхности куба',
        prompt: 'Найдите площадь всей поверхности куба:',
        questionText: `Ребро куба равно <strong>${a} ${unit}</strong>. Найдите площадь полной поверхности куба (в ${unit}²).`,
        svgHtml: svg,
        answerNum: s,
        unitSuffix: `${unit}²`,
        distractors: [a * a * a, 4 * a * a, 12 * a, 6 * a],
        hint: 'У куба 6 одинаковых квадратных граней. Площадь одной грани равна a · a = a².',
        solutionSteps: [
          `Площадь одной грани куба: ${a} · ${a} = ${a * a} ${unit}².`,
          `У куба 6 равных граней: S = 6 · ${a * a} = <strong>${s} ${unit}²</strong>.`
        ]
      });
    }

    if (kind === 'cube_edge_from_surf') {
      const a = randInt(2, 9);
      const s = 6 * a * a;
      const svg = renderSimpleBoxSvg(a, a, a, `? ${unit}`, `? ${unit}`, `? ${unit}`, { isCube: true });
      return makeTask({
        category: 'surface',
        catName: 'Ребро по площади куба',
        prompt: 'Найдите длину ребра куба:',
        questionText: `Площадь всей поверхности куба равна <strong>${s} ${unit}²</strong>. Найдите длину ребра этого куба (в ${unit}).`,
        svgHtml: svg,
        answerNum: a,
        unitSuffix: unit,
        distractors: [a * a, a + 2, Math.max(1, a - 1), s / 12],
        hint: 'Сначала разделите общую площадь на 6 граней — получите площадь одного квадрата.',
        solutionSteps: [
          `Площадь одной грани куба: ${s} : 6 = ${a * a} ${unit}².`,
          `Так как грань — квадрат со стороной a, то a · a = ${a * a}, откуда a = <strong>${a} ${unit}</strong>.`
        ]
      });
    }

    const a = randInt(4, 12);
    const b = randInt(2, 8);
    const c = randInt(2, 7);

    if (kind === 'open_box') {
      const s = a * b + 2 * (a * c + b * c);
      const svg = renderSimpleBoxSvg(a, b, c, `${a} ${unit}`, `${b} ${unit}`, `${c} ${unit}`, { openTop: true });
      return makeTask({
        category: 'surface',
        catName: 'Коробка без крышки',
        prompt: 'Найдите площадь поверхности открытого сверху параллелепипеда:',
        questionText: `Открытую сверху коробку в форме прямоугольного параллелепипеда с измерениями <strong>${a} ${unit}, ${b} ${unit} и ${c} ${unit}</strong> нужно обклеить бумагой снаружи (дно и 4 стенки, без крышки). Какая площадь бумаги нужна (в ${unit}²)?`,
        svgHtml: svg,
        answerNum: s,
        unitSuffix: `${unit}²`,
        distractors: [2 * (a * b + b * c + a * c), a * b * c, 2 * (a * c + b * c), a * b + a * c + b * c],
        hint: 'Здесь 5 граней: 1 дно (a · b), 2 передние/задние стенки (2 · a · c) и 2 боковые (2 · b · c).',
        solutionSteps: [
          `Дно (верхней крышки нет): ${a} · ${b} = ${a * b} ${unit}².`,
          `Передняя и задняя стенки: 2 · (${a} · ${c}) = ${2 * a * c} ${unit}².`,
          `Левая и правая стенки: 2 · (${b} · ${c}) = ${2 * b * c} ${unit}².`,
          `Итого: ${a * b} + ${2 * a * c} + ${2 * b * c} = <strong>${s} ${unit}²</strong>.`
        ]
      });
    }

    const s = 2 * (a * b + b * c + a * c);
    const svg = renderSimpleBoxSvg(a, b, c, `${a} ${unit}`, `${b} ${unit}`, `${c} ${unit}`);
    return makeTask({
      category: 'surface',
      catName: 'Площадь поверхности параллелепипеда',
      prompt: 'Найдите площадь всей поверхности прямоугольного параллелепипеда:',
      questionText: `Измерения прямоугольного параллелепипеда равны <strong>${a} ${unit}, ${b} ${unit} и ${c} ${unit}</strong>. Найдите площадь его полной поверхности (в ${unit}²).`,
      svgHtml: svg,
      answerNum: s,
      unitSuffix: `${unit}²`,
      distractors: [a * b + b * c + a * c, a * b * c, 4 * (a + b + c), 2 * (a * b + a * c)],
      hint: 'Используйте формулу площади полной поверхности: S = 2(ab + bc + ac).',
      solutionSteps: [
        `Площадь трёх разных граней: ${a}·${b} = ${a * b}, ${b}·${c} = ${b * c}, ${a}·${c} = ${a * c} ${unit}².`,
        `Сумма трёх граней: ${a * b} + ${b * c} + ${a * c} = ${a * b + b * c + a * c} ${unit}².`,
        `Каждая грань встречается дважды: S = 2 · ${a * b + b * c + a * c} = <strong>${s} ${unit}²</strong>.`
      ]
    });
  }

  // =========================================================================
  // 2. ОБЪЁМ (КУБ И ПАРАЛЛЕЛЕПИПЕД)
  // =========================================================================
  function genVolumeTask() {
    const kind = pickRandom(['box_vol', 'box_vol', 'cube_vol', 'missing_dim', 'cube_from_vol']);
    const unit = pickRandom(['см', 'дм']);

    if (kind === 'cube_vol') {
      const a = randInt(2, 10);
      const v = a * a * a;
      const svg = renderSimpleBoxSvg(a, a, a, `${a} ${unit}`, `${a} ${unit}`, `${a} ${unit}`, { isCube: true, showAllCubeEdges: true });
      return makeTask({
        category: 'volume',
        catName: 'Объём куба',
        prompt: 'Найдите объём куба:',
        questionText: `Ребро куба равно <strong>${a} ${unit}</strong>. Найдите объём куба (в ${unit}³).`,
        svgHtml: svg,
        answerNum: v,
        unitSuffix: `${unit}³`,
        distractors: [6 * a * a, a * a, 12 * a, 3 * a],
        hint: 'Объём куба равен V = a³ = a · a · a.',
        solutionSteps: [
          `У куба длина, ширина и высота равны ${a} ${unit}.`,
          `V = ${a} · ${a} · ${a} = <strong>${v} ${unit}³</strong>.`
        ]
      });
    }

    if (kind === 'cube_from_vol') {
      const a = randInt(2, 6);
      const v = a * a * a;
      const surf = 6 * a * a;
      const svg = renderSimpleBoxSvg(a, a, a, `? ${unit}`, `? ${unit}`, `? ${unit}`, { isCube: true });
      return makeTask({
        category: 'volume',
        catName: 'Поверхность куба по объёму',
        prompt: 'Найдите площадь поверхности куба по его объёму:',
        questionText: `Объём куба равен <strong>${v} ${unit}³</strong>. Найдите площадь всей поверхности этого куба (в ${unit}²).`,
        svgHtml: svg,
        answerNum: surf,
        unitSuffix: `${unit}²`,
        distractors: [4 * a * a, 12 * a, a * a, v],
        hint: 'Сначала подберите ребро куба a (такое, что a · a · a = V), затем вычислите S = 6 · a².',
        solutionSteps: [
          `Находим ребро куба: ${a} · ${a} · ${a} = ${v}, значит a = ${a} ${unit}.`,
          `Площадь одной грани: ${a} · ${a} = ${a * a} ${unit}².`,
          `Площадь всех 6 граней: S = 6 · ${a * a} = <strong>${surf} ${unit}²</strong>.`
        ]
      });
    }

    const a = randInt(4, 12);
    const b = randInt(2, 8);
    const c = randInt(2, 7);
    const v = a * b * c;

    if (kind === 'missing_dim') {
      const svg = renderSimpleBoxSvg(a, b, c, `${a} ${unit}`, `${b} ${unit}`, `? ${unit}`);
      return makeTask({
        category: 'volume',
        catName: 'Неизвестная высота по объёму',
        prompt: 'Найдите неизвестное измерение параллелепипеда:',
        questionText: `Объём прямоугольного параллелепипеда равен <strong>${v} ${unit}³</strong>, длина — ${a} ${unit}, ширина — ${b} ${unit}. Найдите высоту параллелепипеда (в ${unit}).`,
        svgHtml: svg,
        answerNum: c,
        unitSuffix: unit,
        distractors: [c + 2, Math.max(1, c - 1), a * b, Math.round(v / a)],
        hint: 'Разделите объём на площадь основания (произведение длины и ширины): c = V : (a · b).',
        solutionSteps: [
          `Площадь основания: S = ${a} · ${b} = ${a * b} ${unit}².`,
          `Высота: c = ${v} : ${a * b} = <strong>${c} ${unit}</strong>.`
        ]
      });
    }

    const svg = renderSimpleBoxSvg(a, b, c, `${a} ${unit}`, `${b} ${unit}`, `${c} ${unit}`);
    return makeTask({
      category: 'volume',
      catName: 'Объём параллелепипеда',
      prompt: 'Найдите объём прямоугольного параллелепипеда:',
      questionText: `Найдите объём прямоугольного параллелепипеда с измерениями <strong>${a} ${unit}, ${b} ${unit} и ${c} ${unit}</strong> (в ${unit}³).`,
      svgHtml: svg,
      answerNum: v,
      unitSuffix: `${unit}³`,
      distractors: [2 * (a * b + b * c + a * c), a * b + c, 4 * (a + b + c), 2 * a * b * c],
      hint: 'Умножьте все три измерения: V = a · b · c.',
      solutionSteps: [
        `Площадь одного слоя (основания): ${a} · ${b} = ${a * b} ${unit}².`,
        `Умножаем на высоту ${c} ${unit}: V = ${a * b} · ${c} = <strong>${v} ${unit}³</strong>.`
      ]
    });
  }

  // =========================================================================
  // 3. ПАРАМЕТРЫ ВЫРЕЗАННЫХ ФИГУР (ОБЩИЙ ГЕНЕРАТОР РАЗМЕРОВ)
  // =========================================================================
  function buildCutoutShape(shapeType) {
    const unit = 'см';
    if (shapeType === 'corner') {
      const A = randInt(6, 10);
      const dx = randInt(2, Math.min(4, A - 3));
      const B = randInt(5, 8);
      const dz = randInt(2, Math.min(3, B - 2));
      const C = randInt(5, 8);
      const dy = randInt(2, Math.min(3, C - 2));
      const fullV = A * B * C;
      const cutV = dx * dy * dz;
      const fullS = 2 * (A * B + B * C + A * C);
      return {
        type: 'corner',
        dims: { A, B, C, dx, dy, dz, unit },
        svg: renderCornerCutoutSvg({ A, B, C, dx, dy, dz, unit }),
        volume: fullV - cutV,
        surface: fullS,
        fullV, cutV, fullS,
        title: 'Параллелепипед с угловым вырезом',
        volSteps: [
          `Объём целого параллелепипеда: V<sub>цел</sub> = ${A} · ${B} · ${C} = ${fullV} ${unit}³.`,
          `Объём вырезанного углового бруска: V<sub>выр</sub> = ${dx} · ${dz} · ${dy} = ${cutV} ${unit}³.`,
          `Объём оставшейся фигуры: V = ${fullV} − ${cutV} = <strong>${fullV - cutV} ${unit}³</strong>.`
        ],
        surfSteps: [
          `При вырезании угла вместо трёх отрезанных кусочков граней появляются 3 точно таких же новых внутренних грани (дно выреза ${dx}·${dz}, задняя стенка ${dx}·${dy} и боковая стенка ${dz}·${dy}).`,
          `Значит, площадь всей поверхности не меняется и равна площади полного параллелепипеда!`,
          `S = 2 · (${A}·${B} + ${B}·${C} + ${A}·${C}) = 2 · (${A * B} + ${B * C} + ${A * C}) = <strong>${fullS} ${unit}²</strong>.`
        ],
        volDistractors: [fullV, fullV + cutV, fullV - dx * dy],
        surfDistractors: [fullS - 2 * (dx * dy + dz * dy), fullS + 2 * dx * dy, fullS - dx * dz]
      };
    }

    if (shapeType === 'step') {
      const A = randInt(6, 10);
      const dx = randInt(2, Math.min(4, A - 3));
      const B = randInt(4, 7);
      const C = randInt(5, 8);
      const dy = randInt(2, Math.min(3, C - 2));
      const fullV = A * B * C;
      const cutV = dx * dy * B;
      const fullS = 2 * (A * B + B * C + A * C);
      const surf = fullS - 2 * dx * dy;
      return {
        type: 'step',
        dims: { A, B, C, dx, dy, unit },
        svg: renderStepCutoutSvg({ A, B, C, dx, dy, unit }),
        volume: fullV - cutV,
        surface: surf,
        fullV, cutV, fullS,
        title: 'Ступенчатый вырез на всю глубину',
        volSteps: [
          `Объём целого параллелепипеда: V<sub>цел</sub> = ${A} · ${B} · ${C} = ${fullV} ${unit}³.`,
          `Вырезана ступенька шириной ${dx} ${unit}, высотой ${dy} ${unit} на всю глубину ${B} ${unit}: V<sub>выр</sub> = ${dx} · ${B} · ${dy} = ${cutV} ${unit}³.`,
          `Объём фигуры: V = ${fullV} − ${cutV} = <strong>${fullV - cutV} ${unit}³</strong>.`
        ],
        surfSteps: [
          `Сверху и справа площадь граней сохраняется (сумма ступенек равна ${A}·${B} и ${C}·${B}).`,
          `Спереди и сзади пропали два прямоугольника размером ${dx} × ${dy}: 2 · (${dx} · ${dy}) = ${2 * dx * dy} ${unit}².`,
          `Полная поверхность целого параллелепипеда: 2(${A}·${B} + ${B}·${C} + ${A}·${C}) = ${fullS} ${unit}².`,
          `Вычитаем пропавшие участки спереди и сзади: S = ${fullS} − ${2 * dx * dy} = <strong>${surf} ${unit}²</strong>.`
        ],
        volDistractors: [fullV, fullV - dx * dy, (A - dx) * B * C],
        surfDistractors: [fullS, fullS - dx * dy, fullS + 2 * dx * dy]
      };
    }

    if (shapeType === 'groove') {
      const w1 = randInt(2, 3);
      const gx = randInt(3, 4);
      const w2 = randInt(2, 3);
      const A = w1 + gx + w2;
      const B = randInt(4, 6);
      const C = randInt(5, 8);
      const dy = randInt(2, Math.min(3, C - 2));
      const fullV = A * B * C;
      const cutV = gx * dy * B;
      const fullS = 2 * (A * B + B * C + A * C);
      const innerWalls = 2 * dy * B;
      const frontLoss = 2 * gx * dy;
      const surf = fullS - frontLoss + innerWalls;
      return {
        type: 'groove',
        dims: { A, B, C, w1, gx, dy, unit },
        svg: renderGrooveCutoutSvg({ A, B, C, w1, gx, dy, unit }),
        volume: fullV - cutV,
        surface: surf,
        fullV, cutV, fullS,
        title: 'Сквозной П-образный паз сверху',
        volSteps: [
          `Объём целого параллелепипеда: V<sub>цел</sub> = ${A} · ${B} · ${C} = ${fullV} ${unit}³.`,
          `Вырезанный паз имеет ширину ${gx} ${unit}, глубину ${dy} ${unit} и длину вдоль ребра ${B} ${unit}: V<sub>выр</sub> = ${gx} · ${B} · ${dy} = ${cutV} ${unit}³.`,
          `Объём фигуры: V = ${fullV} − ${cutV} = <strong>${fullV - cutV} ${unit}³</strong>.`
        ],
        surfSteps: [
          `Площадь целого параллелепипеда: S<sub>цел</sub> = 2(${A}·${B} + ${B}·${C} + ${A}·${C}) = ${fullS} ${unit}².`,
          `Дно паза компенсирует вырез сверху (${gx}·${B}), но спереди и сзади вырезаны два прямоугольника ${gx}×${dy}: −${frontLoss} ${unit}².`,
          `Зато внутри паза появились 2 новые вертикальные стенки размером ${dy} × ${B}: +2 · (${dy} · ${B}) = +${innerWalls} ${unit}².`,
          `Итого: S = ${fullS} − ${frontLoss} + ${innerWalls} = <strong>${surf} ${unit}²</strong>.`
        ],
        volDistractors: [fullV, fullV - gx * dy, fullV + cutV],
        surfDistractors: [fullS, fullS - frontLoss, fullS + innerWalls]
      };
    }

    // shapeType === 'notch' (Front-top notch)
    const w1 = randInt(2, 3);
    const gx = randInt(3, 4);
    const w2 = randInt(2, 3);
    const A = w1 + gx + w2;
    const B = randInt(5, 7);
    const dz = randInt(2, Math.min(3, B - 2));
    const C = randInt(5, 8);
    const dy = randInt(2, Math.min(3, C - 2));
    const fullV = A * B * C;
    const cutV = gx * dy * dz;
    const fullS = 2 * (A * B + B * C + A * C);
    const sideWalls = 2 * dy * dz;
    const surf = fullS + sideWalls;
    return {
      type: 'notch',
      dims: { A, B, C, w1, gx, dy, dz, unit },
      svg: renderFrontNotchSvg({ A, B, C, w1, gx, dy, dz, unit }),
      volume: fullV - cutV,
      surface: surf,
      fullV, cutV, fullS,
      title: 'Прямоугольная ниша с переднего края',
      volSteps: [
        `Объём целого параллелепипеда: V<sub>цел</sub> = ${A} · ${B} · ${C} = ${fullV} ${unit}³.`,
        `Вырезанный брусок-ниша имеет размеры ${gx} × ${dz} × ${dy}: V<sub>выр</sub> = ${gx} · ${dz} · ${dy} = ${cutV} ${unit}³.`,
        `Объём фигуры: V = ${fullV} − ${cutV} = <strong>${fullV - cutV} ${unit}³</strong>.`
      ],
      surfSteps: [
        `Площадь целого параллелепипеда: S<sub>цел</sub> = 2(${A}·${B} + ${B}·${C} + ${A}·${C}) = ${fullS} ${unit}².`,
        `Задняя стенка ниши (${gx}·${dy}) компенсирует вырез на передней грани, а дно ниши (${gx}·${dz}) — вырез сверху.`,
        `Кроме этого, внутри ниши добавились 2 новые боковые стенки размером ${dy} × ${dz}: +2 · (${dy} · ${dz}) = +${sideWalls} ${unit}².`,
        `Итого: S = ${fullS} + ${sideWalls} = <strong>${surf} ${unit}²</strong>.`
      ],
      volDistractors: [fullV, fullV - gx * dy * B, fullV + cutV],
      surfDistractors: [fullS, fullS - sideWalls, fullS + 2 * gx * dy]
    };
  }

  function genCutoutVolumeTask() {
    const shape = buildCutoutShape(pickRandom(['corner', 'step', 'groove', 'notch']));
    const unit = shape.dims.unit;
    return makeTask({
      category: 'cutout_volume',
      catName: `Вырезанный кусок · Объём (${shape.title})`,
      prompt: 'Найдите объём фигуры, полученной после выреза:',
      questionText: `Из прямоугольного параллелепипеда вырезали прямоугольный кусок (размеры всех сторон указаны на чертеже в ${unit}). Найдите <strong>объём</strong> получившейся фигуры (в ${unit}³).`,
      svgHtml: shape.svg,
      answerNum: shape.volume,
      unitSuffix: `${unit}³`,
      distractors: shape.volDistractors,
      hint: 'Найдите объём целого параллелепипеда (V = a·b·c) и вычтите объём вырезанного куска.',
      solutionSteps: shape.volSteps
    });
  }

  function genCutoutSurfaceTask() {
    const shape = buildCutoutShape(pickRandom(['corner', 'step', 'groove', 'notch']));
    const unit = shape.dims.unit;
    return makeTask({
      category: 'cutout_surface',
      catName: `Вырезанный кусок · Поверхность (${shape.title})`,
      prompt: 'Найдите площадь всей поверхности фигуры с вырезом:',
      questionText: `Из прямоугольного параллелепипеда вырезали прямоугольный кусок (размеры всех сторон указаны на чертеже в ${unit}). Найдите <strong>площадь всей поверхности</strong> получившейся фигуры (в ${unit}²).`,
      svgHtml: shape.svg,
      answerNum: shape.surface,
      unitSuffix: `${unit}²`,
      distractors: shape.surfDistractors,
      hint: 'Сравните грани с целым параллелепипедом: какие участки исчезли, какие сдвинулись внутрь без потери площади, а какие новые боковые стенки появились внутри выреза.',
      solutionSteps: shape.surfSteps
    });
  }

  // =========================================================================
  // REGISTRY & CHECKER
  // =========================================================================
  const poolMap = {
    surface: [genSurfaceTask],
    volume: [genVolumeTask],
    cutout_volume: [genCutoutVolumeTask],
    cutout_surface: [genCutoutSurfaceTask]
  };

  function generateTask(category = 'all') {
    if (category && category !== 'all' && poolMap[category]) {
      return pickRandom(poolMap[category])();
    }
    const weighted = [
      genSurfaceTask,
      genVolumeTask,
      genCutoutVolumeTask,
      genCutoutSurfaceTask
    ];
    return pickRandom(weighted)();
  }

  function normalizeStr(s) {
    return String(s || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '')
      .replace(/−|—/g, '-')
      .replace(/,/g, '.')
      .replace(/[°а-яёa-z²³]+$/i, '');
  }

  function checkAnswer(task, rawUserAnswer) {
    if (!task || rawUserAnswer === undefined || rawUserAnswer === null) {
      return { isCorrect: false, error: 'Ответ не указан' };
    }

    if (typeof rawUserAnswer === 'number' && rawUserAnswer >= 0 && rawUserAnswer < (task.options ? task.options.length : 4)) {
      const isCorrect = rawUserAnswer === task.correctOptionIndex;
      return {
        isCorrect,
        correctIndex: task.correctOptionIndex,
        displayAnswer: `${task.displayAnswer}${task.unitSuffix ? ' ' + task.unitSuffix : ''}`.trim()
      };
    }

    const rawStr = String(rawUserAnswer).trim();
    if (!rawStr) {
      return { isCorrect: false, error: 'Введите ответ' };
    }

    const uNorm = normalizeStr(rawStr);
    const cNorm = normalizeStr(task.answer);
    const uNum = Number(uNorm);
    const cNum = Number(cNorm);

    if (uNorm !== '' && !Number.isNaN(uNum) && !Number.isNaN(cNum) && Math.abs(uNum - cNum) < 1e-4) {
      return {
        isCorrect: true,
        displayAnswer: `${task.displayAnswer}${task.unitSuffix ? ' ' + task.unitSuffix : ''}`.trim()
      };
    }

    if (Array.isArray(task.acceptedAnswers)) {
      const rawLower = rawStr.toLowerCase().replace(/\s+/g, '');
      for (const acc of task.acceptedAnswers) {
        if (String(acc).toLowerCase().replace(/\s+/g, '') === rawLower) {
          return {
            isCorrect: true,
            displayAnswer: `${task.displayAnswer}${task.unitSuffix ? ' ' + task.unitSuffix : ''}`.trim()
          };
        }
      }
    }

    return {
      isCorrect: false,
      displayAnswer: `${task.displayAnswer}${task.unitSuffix ? ' ' + task.unitSuffix : ''}`.trim()
    };
  }

  return {
    generateTask,
    checkAnswer,
    buildCutoutShape
  };
}));
