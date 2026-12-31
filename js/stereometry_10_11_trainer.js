/**
 * stereometry_10_11_trainer.js
 * Расширенный тренажёр · 10–11 класс и ЕГЭ: Стереометрия
 * Категории:
 * - prism_cube: куб и призма
 * - pyramid_cone: пирамида и конус
 * - similarity: коэффициент подобия (k² и k³), задачи формата ЕГЭ №3
 * - solids_combo: тела вращения и комбинации тел (шар в кубе/цилиндре, конус и цилиндр, цилиндр в призме)
 * - diagonals_sections: диагональ параллелепипеда (пифагоровы четвёрки), диагональное сечение, апофема и S_бок
 * - coords_3d: расстояния, длины, скалярное произведение и угол между векторами в 3D
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) define([], factory);
  else if (typeof module === 'object' && module.exports) {
    const e = factory(); module.exports = e; if (root) root.Stereometry1011Trainer = e;
  } else root.Stereometry1011Trainer = factory();
}(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this), function () {
  'use strict';

  const randInt = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = arr => {
    const c = [...arr];
    for (let i = c.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [c[i], c[j]] = [c[j], c[i]];
    }
    return c;
  };
  const fmtNum = n => String(Number.isInteger(n) ? n : Number(n.toFixed(4))).replace('.', ',');

  function buildTask({ category, categoryName, prompt, svg, answer, answerNum, rawDistractors, acceptedAnswers, hint, steps }) {
    const canonical = answer !== undefined ? String(answer) : String(answerNum);
    const seen = new Set([canonical]);
    const dist = [];
    for (const d of (rawDistractors || [])) {
      const s = String(d);
      if (!s || (typeof d === 'number' && d < 0 && !canonical.startsWith('-') && !canonical.startsWith('−'))) continue;
      if (!seen.has(s)) { seen.add(s); dist.push(s); }
      if (dist.length >= 3) break;
    }
    const baseNum = typeof answerNum === 'number' ? answerNum : Number(String(canonical).replace(',', '.').replace('−', '-'));
    if (Number.isFinite(baseNum)) {
      for (const delta of [1, 2, 4, 6, 10, -1, -2, 3]) {
        if (dist.length >= 3) break;
        const v = baseNum + delta;
        if (baseNum >= 0 && v <= 0) continue;
        const s = fmtNum(v);
        if (!seen.has(s)) { seen.add(s); dist.push(s); }
      }
    }
    const fallbackStrings = ['0', '1', '2', '3', '1/2', '1/3', '2/3'];
    for (const f of fallbackStrings) {
      if (dist.length >= 3) break;
      if (!seen.has(f)) { seen.add(f); dist.push(f); }
    }
    const opts = shuffle([canonical, ...dist.slice(0, 3)]);
    const acc = Array.from(new Set([
      canonical,
      canonical.replace('−', '-'),
      canonical.replace(',', '.'),
      ...(Array.isArray(acceptedAnswers) ? acceptedAnswers.map(String) : [])
    ]));
    return {
      id: `stereo_${category}_${Date.now()}_${randInt(100, 999)}`,
      category,
      categoryName,
      prompt,
      questionHtml: `<div style="margin-bottom:6px;">${prompt}</div>${svg || ''}`,
      answer: canonical,
      displayAnswer: canonical,
      acceptedAnswers: acc,
      options: opts,
      correctOptionIndex: opts.indexOf(canonical),
      hint,
      solutionSteps: steps
    };
  }

  // --- SVG Helpers (explicit high-contrast colors per AGENTS.md) ---
  function svgCube(label) {
    return `<svg viewBox="0 0 210 148" width="300" height="211" style="background:#ffffff;border:1px solid #cbd5e1;border-radius:12px;display:block;margin:10px auto;max-width:100%;height:auto;">
      <line x1="52" y1="126" x2="88" y2="96" stroke="#94a3b8" stroke-width="1.4" stroke-dasharray="4,3"/>
      <line x1="88" y1="24" x2="88" y2="96" stroke="#94a3b8" stroke-width="1.4" stroke-dasharray="4,3"/>
      <line x1="88" y1="96" x2="160" y2="96" stroke="#94a3b8" stroke-width="1.4" stroke-dasharray="4,3"/>
      <polygon points="52,54 124,54 124,126 52,126" fill="rgba(38,63,97,0.08)" stroke="#263f61" stroke-width="2"/>
      <polygon points="52,54 88,24 160,24 124,54" fill="rgba(38,63,97,0.12)" stroke="#263f61" stroke-width="2"/>
      <polygon points="124,54 160,24 160,96 124,126" fill="rgba(38,63,97,0.16)" stroke="#263f61" stroke-width="2"/>
      <text x="88" y="141" text-anchor="middle" font-size="11.5" font-weight="700" fill="#1e293b">${label}</text>
    </svg>`;
  }

  function svgBoxDiag(a, b, c, d, showDiagSection = false) {
    const diagOverlay = showDiagSection
      ? `<polygon points="48,124 168,94 168,26 48,56" fill="rgba(183,70,78,0.20)" stroke="#b7464e" stroke-width="2"/>`
      : `<line x1="48" y1="124" x2="168" y2="26" stroke="#b7464e" stroke-width="2.3" stroke-dasharray="5,3"/>`;
    return `<svg viewBox="0 0 220 148" width="310" height="209" style="background:#ffffff;border:1px solid #cbd5e1;border-radius:12px;display:block;margin:10px auto;max-width:100%;height:auto;">
      <line x1="48" y1="124" x2="84" y2="94" stroke="#94a3b8" stroke-width="1.4" stroke-dasharray="4,3"/>
      <line x1="84" y1="26" x2="84" y2="94" stroke="#94a3b8" stroke-width="1.4" stroke-dasharray="4,3"/>
      <line x1="84" y1="94" x2="168" y2="94" stroke="#94a3b8" stroke-width="1.4" stroke-dasharray="4,3"/>
      <polygon points="48,56 132,56 132,124 48,124" fill="rgba(38,63,97,0.06)" stroke="#263f61" stroke-width="1.9"/>
      <polygon points="48,56 84,26 168,26 132,56" fill="rgba(38,63,97,0.10)" stroke="#263f61" stroke-width="1.9"/>
      <polygon points="132,56 168,26 168,94 132,124" fill="rgba(38,63,97,0.12)" stroke="#263f61" stroke-width="1.9"/>
      ${diagOverlay}
      <text x="90" y="139" text-anchor="middle" font-size="11" font-weight="700" fill="#1e293b">${a}</text>
      <text x="155" y="116" font-size="11" font-weight="700" fill="#1e293b">${b}</text>
      <text x="174" y="64" font-size="11" font-weight="700" fill="#1e293b">${c}</text>
      ${d ? `<text x="96" y="70" font-size="11" font-weight="800" fill="#b7464e">${d}</text>` : ''}
    </svg>`;
  }

  function svgPyramid(aLabel, hLabel, apothemLabel) {
    return `<svg viewBox="0 0 210 148" width="300" height="211" style="background:#ffffff;border:1px solid #cbd5e1;border-radius:12px;display:block;margin:10px auto;max-width:100%;height:auto;">
      <polygon points="42,118 134,126 170,96 78,88" fill="rgba(38,63,97,0.07)" stroke="#263f61" stroke-width="1.8"/>
      <line x1="106" y1="20" x2="42" y2="118" stroke="#263f61" stroke-width="2"/>
      <line x1="106" y1="20" x2="134" y2="126" stroke="#263f61" stroke-width="2"/>
      <line x1="106" y1="20" x2="170" y2="96" stroke="#263f61" stroke-width="2"/>
      <line x1="106" y1="20" x2="78" y2="88" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4,3"/>
      <line x1="106" y1="20" x2="106" y2="107" stroke="#b7464e" stroke-width="2" stroke-dasharray="4,3"/>
      ${apothemLabel ? `<line x1="106" y1="20" x2="152" y2="111" stroke="#2563eb" stroke-width="2.1"/>` : ''}
      <text x="86" y="138" text-anchor="middle" font-size="11" font-weight="700" fill="#1e293b">${aLabel}</text>
      <text x="98" y="68" text-anchor="end" font-size="11" font-weight="700" fill="#b7464e">${hLabel}</text>
      ${apothemLabel ? `<text x="142" y="66" font-size="11" font-weight="700" fill="#2563eb">${apothemLabel}</text>` : ''}
    </svg>`;
  }

  function svgConeInCylinder(label) {
    return `<svg viewBox="0 0 210 148" width="300" height="211" style="background:#ffffff;border:1px solid #cbd5e1;border-radius:12px;display:block;margin:10px auto;max-width:100%;height:auto;">
      <ellipse cx="105" cy="30" rx="52" ry="13" fill="rgba(38,63,97,0.08)" stroke="#263f61" stroke-width="1.9"/>
      <path d="M53,30 L53,116 A52,13 0 0,0 157,116 L157,30" fill="rgba(38,63,97,0.04)" stroke="#263f61" stroke-width="1.9"/>
      <path d="M53,116 A52,13 0 0,1 157,116" fill="none" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4,3"/>
      <polygon points="105,30 53,116 157,116" fill="rgba(183,70,78,0.16)" stroke="#b7464e" stroke-width="2"/>
      <line x1="105" y1="30" x2="105" y2="116" stroke="#b7464e" stroke-width="1.6" stroke-dasharray="4,3"/>
      <text x="105" y="141" text-anchor="middle" font-size="10.5" font-weight="700" fill="#1e293b">${label}</text>
    </svg>`;
  }

  function svgSphereInCylinder(label) {
    return `<svg viewBox="0 0 210 148" width="300" height="211" style="background:#ffffff;border:1px solid #cbd5e1;border-radius:12px;display:block;margin:10px auto;max-width:100%;height:auto;">
      <ellipse cx="105" cy="24" rx="46" ry="11" fill="rgba(38,63,97,0.08)" stroke="#263f61" stroke-width="1.9"/>
      <path d="M59,24 L59,116 A46,11 0 0,0 151,116 L151,24" fill="rgba(38,63,97,0.03)" stroke="#263f61" stroke-width="1.9"/>
      <path d="M59,116 A46,11 0 0,1 151,116" fill="none" stroke="#94a3b8" stroke-width="1.4" stroke-dasharray="4,3"/>
      <circle cx="105" cy="70" r="46" fill="rgba(183,70,78,0.16)" stroke="#b7464e" stroke-width="2.1"/>
      <path d="M59,70 A46,11 0 0,0 151,70" fill="none" stroke="#b7464e" stroke-width="1.5"/>
      <line x1="105" y1="70" x2="151" y2="70" stroke="#2563eb" stroke-width="1.8"/>
      <text x="128" y="65" text-anchor="middle" font-size="10.5" font-weight="700" fill="#2563eb">R</text>
      <text x="105" y="140" text-anchor="middle" font-size="10.5" font-weight="700" fill="#1e293b">${label}</text>
    </svg>`;
  }

  function svgSphereInCube(label) {
    return `<svg viewBox="0 0 210 148" width="300" height="211" style="background:#ffffff;border:1px solid #cbd5e1;border-radius:12px;display:block;margin:10px auto;max-width:100%;height:auto;">
      <polygon points="56,42 132,42 132,118 56,118" fill="rgba(38,63,97,0.05)" stroke="#263f61" stroke-width="1.9"/>
      <polygon points="56,42 86,20 162,20 132,42" fill="rgba(38,63,97,0.09)" stroke="#263f61" stroke-width="1.9"/>
      <polygon points="132,42 162,20 162,96 132,118" fill="rgba(38,63,97,0.11)" stroke="#263f61" stroke-width="1.9"/>
      <circle cx="109" cy="69" r="36" fill="rgba(183,70,78,0.18)" stroke="#b7464e" stroke-width="2.1"/>
      <line x1="109" y1="69" x2="145" y2="69" stroke="#2563eb" stroke-width="1.9"/>
      <text x="127" y="64" text-anchor="middle" font-size="10.5" font-weight="700" fill="#2563eb">R</text>
      <text x="109" y="140" text-anchor="middle" font-size="10.5" font-weight="700" fill="#1e293b">${label}</text>
    </svg>`;
  }

  function svgAxes3D(label) {
    return `<svg viewBox="0 0 210 140" width="300" height="200" style="background:#ffffff;border:1px solid #cbd5e1;border-radius:12px;display:block;margin:10px auto;max-width:100%;height:auto;">
      <line x1="64" y1="96" x2="192" y2="96" stroke="#334155" stroke-width="1.6"/>
      <line x1="64" y1="96" x2="64" y2="14" stroke="#334155" stroke-width="1.6"/>
      <line x1="64" y1="96" x2="20" y2="128" stroke="#334155" stroke-width="1.6"/>
      <line x1="64" y1="96" x2="154" y2="38" stroke="#b7464e" stroke-width="2.3"/>
      <line x1="154" y1="38" x2="154" y2="96" stroke="#94a3b8" stroke-width="1.3" stroke-dasharray="3,3"/>
      <line x1="154" y1="96" x2="124" y2="118" stroke="#94a3b8" stroke-width="1.3" stroke-dasharray="3,3"/>
      <line x1="64" y1="96" x2="124" y2="118" stroke="#2563eb" stroke-width="1.3" stroke-dasharray="3,3"/>
      <circle cx="154" cy="38" r="3.6" fill="#b7464e"/>
      <text x="190" y="89" text-anchor="end" font-size="11" font-weight="700" fill="#1e293b">y</text>
      <text x="70" y="22" font-size="11" font-weight="700" fill="#1e293b">z</text>
      <text x="18" y="118" font-size="11" font-weight="700" fill="#1e293b">x</text>
      <text x="115" y="135" text-anchor="middle" font-size="10" font-weight="700" fill="#475569">${label}</text>
    </svg>`;
  }

  // --- 1. Куб и призма ---
  function genPrismCube() {
    const a = randInt(2, 7);
    const isSurface = Math.random() < 0.5;
    const ans = isSurface ? 6 * a * a : a * a * a;
    return buildTask({
      category: 'prism_cube',
      categoryName: 'Куб и призма',
      prompt: isSurface
        ? `Ребро куба равно <strong>${a}</strong>. Найдите площадь его полной поверхности:`
        : `Ребро куба равно <strong>${a}</strong>. Найдите его объём:`,
      svg: svgCube(`a = ${a}`),
      answerNum: ans,
      rawDistractors: [isSurface ? a * a * a : 6 * a * a, 4 * a * a, a * a],
      hint: isSurface
        ? 'У куба 6 одинаковых квадратных граней: <span class="k-math">S = 6a^2</span>.'
        : 'Объём куба: <span class="k-math">V = a^3</span>.',
      steps: [
        isSurface
          ? `Площадь одной грани: <span class="k-math">S_1 = ${a}^2 = ${a * a}</span>.`
          : `Объём куба вычисляется по формуле <span class="k-math">V = a^3</span>.`,
        isSurface
          ? `Полная поверхность: <span class="k-math">S = 6 \\cdot ${a * a} = ${ans}</span>.`
          : `<span class="k-math">V = ${a}^3 = ${ans}</span>.`
      ]
    });
  }

  // --- 2. Пирамида и конус ---
  function genPyramidCone() {
    const sBase = pick([9, 12, 15, 18, 24, 30, 36]);
    const h = randInt(4, 12);
    const v = (sBase * h) / 3;
    return buildTask({
      category: 'pyramid_cone',
      categoryName: 'Пирамида и конус',
      prompt: `Площадь основания пирамиды равна <strong>${sBase}</strong>, а её высота равна <strong>${h}</strong>. Найдите объём пирамиды:`,
      svg: svgPyramid(`S = ${sBase}`, `h = ${h}`),
      answerNum: v,
      rawDistractors: [sBase * h, Math.round((sBase * h) / 2), v + h],
      hint: 'Объём любой пирамиды (и конуса): <span class="k-math">V = \\tfrac{1}{3} S_{\\text{осн}} \\cdot h</span>.',
      steps: [
        'Используем формулу объёма пирамиды: <span class="k-math">V = \\tfrac{1}{3} S_{\\text{осн}} \\cdot h</span>.',
        `<span class="k-math">V = \\tfrac{1}{3} \\cdot ${sBase} \\cdot ${h} = ${v}</span>.`
      ]
    });
  }

  // --- 3. Коэффициент подобия (k² и k³, формат ЕГЭ №3) ---
  function genSimilarity() {
    const variant = pick(['cube_scale', 'sphere_scale', 'cylinder_rm', 'cone_cut']);
    if (variant === 'cube_scale') {
      const k = pick([2, 3, 4, 5]);
      const isVol = Math.random() < 0.5;
      const ans = isVol ? k * k * k : k * k;
      return buildTask({
        category: 'similarity',
        categoryName: 'Подобие (k² и k³)',
        prompt: isVol
          ? `Все рёбра куба увеличили в <strong>${k} раза</strong>. Во сколько раз увеличился его <strong>объём</strong>?`
          : `Все рёбра куба увеличили в <strong>${k} раза</strong>. Во сколько раз увеличилась <strong>площадь поверхности</strong>?`,
        svg: svgCube(`k = ${k}`),
        answerNum: ans,
        rawDistractors: [k, isVol ? k * k : k * k * k, 2 * k],
        hint: isVol
          ? 'Объёмы подобных тел относятся как <span class="k-math">k^3</span>.'
          : 'Площади подобных тел относятся как <span class="k-math">k^2</span>.',
        steps: [
          `Коэффициент подобия <span class="k-math">k = ${k}</span>.`,
          isVol
            ? `<span class="k-math">\\dfrac{V_2}{V_1} = k^3 = ${k}^3 = ${ans}</span>.`
            : `<span class="k-math">\\dfrac{S_2}{S_1} = k^2 = ${k}^2 = ${ans}</span>.`
        ]
      });
    }
    if (variant === 'sphere_scale') {
      const k = pick([2, 3, 4]);
      const isVol = Math.random() < 0.5;
      const ans = isVol ? k * k * k : k * k;
      return buildTask({
        category: 'similarity',
        categoryName: 'Подобие (k² и k³)',
        prompt: isVol
          ? `Радиус шара увеличили в <strong>${k} раза</strong>. Во сколько раз увеличился его <strong>объём</strong>?`
          : `Радиус шара увеличили в <strong>${k} раза</strong>. Во сколько раз увеличилась <strong>площадь поверхности</strong> шара?`,
        svg: svgSphereInCube(`R → ${k}R`),
        answerNum: ans,
        rawDistractors: [k, isVol ? k * k : k * k * k, 4 * k],
        hint: isVol
          ? '<span class="k-math">V \\sim R^3</span>, поэтому отношение объёмов равно <span class="k-math">k^3</span>.'
          : '<span class="k-math">S \\sim R^2</span>, поэтому отношение площадей равно <span class="k-math">k^2</span>.',
        steps: [
          isVol
            ? `<span class="k-math">V = \\tfrac{4}{3}\\pi R^3</span> → при росте <span class="k-math">R</span> в ${k} раз объём вырастет в <span class="k-math">${k}^3 = ${ans}</span> раз.`
            : `<span class="k-math">S = 4\\pi R^2</span> → при росте <span class="k-math">R</span> в ${k} раз площадь вырастет в <span class="k-math">${k}^2 = ${ans}</span> раз.`
        ]
      });
    }
    if (variant === 'cylinder_rm') {
      const pairs = [
        { k: 2, m: 2, ans: 2 },
        { k: 3, m: 3, ans: 3 },
        { k: 4, m: 2, ans: 8 },
        { k: 4, m: 4, ans: 4 },
        { k: 6, m: 4, ans: 9 },
        { k: 6, m: 3, ans: 12 }
      ];
      const { k, m, ans } = pick(pairs);
      return buildTask({
        category: 'similarity',
        categoryName: 'Подобие (k² и k³)',
        prompt: `Радиус основания цилиндра увеличили в <strong>${k} раз(а)</strong>, а высоту уменьшили в <strong>${m} раз(а)</strong>. Во сколько раз увеличился <strong>объём</strong> цилиндра?`,
        svg: svgConeInCylinder(`R · ${k}, h / ${m}`),
        answerNum: ans,
        rawDistractors: [k * m, k, k * k],
        hint: 'Подставьте новые размеры в формулу <span class="k-math">V = \\pi R^2 h</span>: радиус возводится в квадрат!',
        steps: [
          `<span class="k-math">V_1 = \\pi R^2 h</span>.`,
          `<span class="k-math">V_2 = \\pi (${k}R)^2 \\cdot \\dfrac{h}{${m}} = \\dfrac{${k * k}}{${m}} \\pi R^2 h = ${ans} V_1</span>.`,
          `Ответ: в <span class="k-math">${ans}</span> раз.`
        ]
      });
    }
    // cone_cut
    const k = pick([2, 3]);
    const vSmall = pick([4, 5, 6, 8, 10]);
    const vFull = vSmall * k * k * k;
    return buildTask({
      category: 'similarity',
      categoryName: 'Подобие (k² и k³)',
      prompt: `Конус пересекли плоскостью, параллельной основанию, делящей высоту в отношении <strong>1 : ${k - 1}</strong> (от вершины). Объём отсечённого конуса равен <strong>${vSmall}</strong>. Найдите объём <strong>всего конуса</strong>:`,
      svg: svgConeInCylinder(`1 : ${k - 1}, V_мал = ${vSmall}`),
      answerNum: vFull,
      rawDistractors: [vSmall * k, vSmall * k * k, vSmall * (k * k + 1)],
      hint: `Весь конус и отсечённый подобны с коэффициентом <span class="k-math">k = ${k}</span>. Их объёмы относятся как <span class="k-math">k^3</span>.`,
      steps: [
        `Высота всего конуса в ${k} раз больше высоты отсечённого (<span class="k-math">k = ${k}</span>).`,
        `<span class="k-math">V_{\\text{полн}} = V_{\\text{мал}} \\cdot k^3 = ${vSmall} \\cdot ${k}^3 = ${vSmall} \\cdot ${k * k * k} = ${vFull}</span>.`
      ]
    });
  }

  // --- 4. Тела вращения и комбинации тел ---
  function genSolidsCombo() {
    const variant = pick(['cone_cyl', 'sphere_cyl', 'sphere_cube', 'cyl_prism']);
    if (variant === 'cone_cyl') {
      const vCone = pick([12, 18, 24, 30, 35, 42]);
      const vCyl = vCone * 3;
      const findCyl = Math.random() < 0.5;
      return buildTask({
        category: 'solids_combo',
        categoryName: 'Комбинации тел',
        prompt: findCyl
          ? `Цилиндр и конус имеют общее основание и общую высоту. Объём конуса равен <strong>${vCone}</strong>. Найдите <strong>объём цилиндра</strong>:`
          : `Цилиндр и конус имеют общее основание и общую высоту. Объём цилиндра равен <strong>${vCyl}</strong>. Найдите <strong>объём конуса</strong>:`,
        svg: svgConeInCylinder('Общее основание и h'),
        answerNum: findCyl ? vCyl : vCone,
        rawDistractors: findCyl ? [vCone * 2, vCone * 4, vCone * 9] : [Math.round(vCyl / 2), vCyl * 3, Math.round(vCyl / 4)],
        hint: 'При одинаковых <span class="k-math">R</span> и <span class="k-math">h</span>: <span class="k-math">V_{\\text{цил}} = 3 V_{\\text{кон}}</span>.',
        steps: [
          `<span class="k-math">V_{\\text{цил}} = \\pi R^2 h</span>, а <span class="k-math">V_{\\text{кон}} = \\tfrac{1}{3}\\pi R^2 h = \\dfrac{V_{\\text{цил}}}{3}</span>.`,
          findCyl
            ? `<span class="k-math">V_{\\text{цил}} = 3 \\cdot ${vCone} = ${vCyl}</span>.`
            : `<span class="k-math">V_{\\text{кон}} = \\dfrac{${vCyl}}{3} = ${vCone}</span>.`
        ]
      });
    }
    if (variant === 'sphere_cyl') {
      const base = pick([6, 8, 10, 12, 14, 16, 20]);
      const vSphere = 2 * base;
      const vCyl = 3 * base;
      const findCyl = Math.random() < 0.5;
      return buildTask({
        category: 'solids_combo',
        categoryName: 'Комбинации тел',
        prompt: findCyl
          ? `Шар вписан в цилиндр. Объём шара равен <strong>${vSphere}</strong>. Найдите <strong>объём цилиндра</strong>:`
          : `Шар вписан в цилиндр. Объём цилиндра равен <strong>${vCyl}</strong>. Найдите <strong>объём шара</strong>:`,
        svg: svgSphereInCylinder('h = 2R'),
        answerNum: findCyl ? vCyl : vSphere,
        rawDistractors: findCyl ? [vSphere * 2, Math.round(vSphere * 4 / 3), vSphere + base * 2] : [Math.round(vCyl / 2), Math.round(vCyl / 3), vCyl - 2],
        hint: 'Если шар вписан в цилиндр, то <span class="k-math">h = 2R</span>, и отношение объёмов <span class="k-math">V_{\\text{шар}} : V_{\\text{цил}} = 2 : 3</span>.',
        steps: [
          `<span class="k-math">V_{\\text{цил}} = \\pi R^2 \\cdot 2R = 2\\pi R^3</span>, <span class="k-math">V_{\\text{шар}} = \\tfrac{4}{3}\\pi R^3</span>.`,
          `Значит, <span class="k-math">V_{\\text{шар}} = \\tfrac{2}{3} V_{\\text{цил}}</span>.`,
          findCyl
            ? `<span class="k-math">V_{\\text{цил}} = \\tfrac{3}{2} \\cdot ${vSphere} = ${vCyl}</span>.`
            : `<span class="k-math">V_{\\text{шар}} = \\tfrac{2}{3} \\cdot ${vCyl} = ${vSphere}</span>.`
        ]
      });
    }
    if (variant === 'sphere_cube') {
      const r = randInt(2, 6);
      const a = 2 * r;
      const isVol = Math.random() < 0.5;
      const ans = isVol ? a * a * a : 6 * a * a;
      return buildTask({
        category: 'solids_combo',
        categoryName: 'Комбинации тел',
        prompt: isVol
          ? `Шар радиуса <strong>${r}</strong> вписан в куб. Найдите <strong>объём куба</strong>:`
          : `Шар радиуса <strong>${r}</strong> вписан в куб. Найдите <strong>площадь полной поверхности куба</strong>:`,
        svg: svgSphereInCube(`R = ${r}`),
        answerNum: ans,
        rawDistractors: [isVol ? r * r * r : 6 * r * r, isVol ? 4 * r * r * r : 4 * a * a, isVol ? 6 * a * a : a * a * a],
        hint: 'Диаметр вписанного шара равен ребру куба: <span class="k-math">a = 2R</span>.',
        steps: [
          `Ребро куба равно диаметру шара: <span class="k-math">a = 2 \\cdot ${r} = ${a}</span>.`,
          isVol
            ? `<span class="k-math">V = a^3 = ${a}^3 = ${ans}</span>.`
            : `<span class="k-math">S = 6a^2 = 6 \\cdot ${a}^2 = ${ans}</span>.`
        ]
      });
    }
    // cyl_prism: цилиндр вписан в правильную четырёхугольную призму (a = 2R)
    const r = randInt(2, 5);
    const h = randInt(3, 8);
    const a = 2 * r;
    const v = a * a * h;
    return buildTask({
      category: 'solids_combo',
      categoryName: 'Комбинации тел',
      prompt: `Цилиндр с радиусом основания <strong>${r}</strong> и высотой <strong>${h}</strong> вписан в правильную четырёхугольную призму. Найдите <strong>объём призмы</strong>:`,
      svg: svgCube(`R = ${r}, h = ${h}`),
      answerNum: v,
      rawDistractors: [r * r * h, 4 * a * h, 2 * a * a * h],
      hint: 'В основании правильной 4-угольной призмы — квадрат со стороной <span class="k-math">a = 2R</span>.',
      steps: [
        `Сторона квадрата в основании равна диаметру цилиндра: <span class="k-math">a = 2 \\cdot ${r} = ${a}</span>.`,
        `<span class="k-math">V_{\\text{призмы}} = a^2 \\cdot h = ${a}^2 \\cdot ${h} = ${a * a} \\cdot ${h} = ${v}</span>.`
      ]
    });
  }

  // --- 5. Диагонали и сечения ---
  function genDiagonalsSections() {
    const variant = pick(['box_diag', 'box_find_edge', 'pyramid_apothem', 'diag_section']);
    const PYTH_QUADS = [
      [1, 2, 2, 3],
      [2, 3, 6, 7],
      [2, 4, 4, 6],
      [3, 4, 12, 13],
      [4, 4, 7, 9],
      [1, 4, 8, 9],
      [2, 6, 9, 11]
    ];
    if (variant === 'box_diag') {
      const [a, b, c, d] = pick(PYTH_QUADS);
      return buildTask({
        category: 'diagonals_sections',
        categoryName: 'Диагонали и сечения',
        prompt: `Измерения прямоугольного параллелепипеда равны <strong>${a}</strong>, <strong>${b}</strong> и <strong>${c}</strong>. Найдите длину его <strong>диагонали</strong>:`,
        svg: svgBoxDiag(`a=${a}`, `b=${b}`, `c=${c}`, 'd=?'),
        answerNum: d,
        rawDistractors: [a + b + c, d * d, Math.max(a, b, c) + 1],
        hint: 'Пространственная теорема Пифагора: <span class="k-math">d^2 = a^2 + b^2 + c^2</span>.',
        steps: [
          `<span class="k-math">d^2 = ${a}^2 + ${b}^2 + ${c}^2 = ${a * a} + ${b * b} + ${c * c} = ${d * d}</span>.`,
          `<span class="k-math">d = \\sqrt{${d * d}} = ${d}</span>.`
        ]
      });
    }
    if (variant === 'box_find_edge') {
      const [a, b, c, d] = pick(PYTH_QUADS);
      return buildTask({
        category: 'diagonals_sections',
        categoryName: 'Диагонали и сечения',
        prompt: `Два измерения прямоугольного параллелепипеда равны <strong>${a}</strong> и <strong>${b}</strong>, а его диагональ равна <strong>${d}</strong>. Найдите <strong>третье измерение</strong>:`,
        svg: svgBoxDiag(`a=${a}`, `b=${b}`, 'c=?', `d=${d}`),
        answerNum: c,
        rawDistractors: [d - a, d - b, a + b],
        hint: 'Выразите <span class="k-math">c^2</span> из формулы <span class="k-math">d^2 = a^2 + b^2 + c^2</span>.',
        steps: [
          `<span class="k-math">c^2 = d^2 - a^2 - b^2 = ${d * d} - ${a * a} - ${b * b} = ${c * c}</span>.`,
          `<span class="k-math">c = \\sqrt{${c * c}} = ${c}</span>.`
        ]
      });
    }
    if (variant === 'pyramid_apothem') {
      // (a/2, h, apothem) — пифагорова тройка
      const triples = [
        [3, 4, 5],
        [6, 8, 10],
        [5, 12, 13],
        [8, 15, 17]
      ];
      const [halfA, h, ap] = pick(triples);
      const a = 2 * halfA;
      const askLat = Math.random() < 0.5;
      const sLat = 2 * a * ap; // (1/2) * (4a) * ap
      return buildTask({
        category: 'diagonals_sections',
        categoryName: 'Диагонали и сечения',
        prompt: askLat
          ? `В правильной четырёхугольной пирамиде сторона основания равна <strong>${a}</strong>, а высота равна <strong>${h}</strong>. Найдите <strong>площадь боковой поверхности</strong>:`
          : `В правильной четырёхугольной пирамиде сторона основания равна <strong>${a}</strong>, а высота равна <strong>${h}</strong>. Найдите <strong>апофему</strong> (высоту боковой грани):`,
        svg: svgPyramid(`a = ${a}`, `h = ${h}`, 'ℓ = ?'),
        answerNum: askLat ? sLat : ap,
        rawDistractors: askLat ? [a * ap, 4 * a * ap, a * a + 2 * a * h] : [h + 1, Math.round(Math.hypot(a, h)), a],
        hint: 'Апофема <span class="k-math">\\ell</span>, высота <span class="k-math">h</span> и половина стороны основания <span class="k-math">\\tfrac{a}{2}</span> образуют прямоугольный треугольник: <span class="k-math">\\ell^2 = \\left(\\tfrac{a}{2}\\right)^2 + h^2</span>.',
        steps: [
          `Половина стороны основания: <span class="k-math">\\tfrac{a}{2} = ${halfA}</span>.`,
          `По теореме Пифагора: <span class="k-math">\\ell = \\sqrt{${halfA}^2 + ${h}^2} = \\sqrt{${halfA * halfA + h * h}} = ${ap}</span>.`,
          ...(askLat
            ? [`<span class="k-math">S_{\\text{бок}} = \\tfrac{1}{2} P_{\\text{осн}} \\cdot \\ell = \\tfrac{1}{2} \\cdot ${4 * a} \\cdot ${ap} = ${sLat}</span>.`]
            : [`Ответ: <span class="k-math">\\ell = ${ap}</span>.`])
        ]
      });
    }
    // diag_section: диагональное сечение прямоугольного параллелепипеда
    const triples = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17]];
    const [a, b, diagBase] = pick(triples);
    const h = randInt(3, 10);
    const sSec = diagBase * h;
    return buildTask({
      category: 'diagonals_sections',
      categoryName: 'Диагонали и сечения',
      prompt: `Стороны основания прямоугольного параллелепипеда равны <strong>${a}</strong> и <strong>${b}</strong>, а высота равна <strong>${h}</strong>. Найдите площадь его <strong>диагонального сечения</strong>:`,
      svg: svgBoxDiag(`a=${a}`, `b=${b}`, `h=${h}`, '', true),
      answerNum: sSec,
      rawDistractors: [a * h, b * h, (a + b) * h],
      hint: 'Диагональное сечение — прямоугольник со сторонами <span class="k-math">d_{\\text{осн}} = \\sqrt{a^2 + b^2}</span> и <span class="k-math">h</span>.',
      steps: [
        `Диагональ основания: <span class="k-math">d_{\\text{осн}} = \\sqrt{${a}^2 + ${b}^2} = ${diagBase}</span>.`,
        `Площадь диагонального сечения: <span class="k-math">S = d_{\\text{осн}} \\cdot h = ${diagBase} \\cdot ${h} = ${sSec}</span>.`
      ]
    });
  }

  // --- 6. Углы и расстояния по координатам 3D ---
  function genCoords3D() {
    const variant = pick(['dist_points', 'vec_len', 'dot_prod', 'cos_angle']);
    const PYTH_QUADS = [
      [1, 2, 2, 3],
      [2, 3, 6, 7],
      [2, 4, 4, 6],
      [3, 4, 12, 13],
      [4, 4, 7, 9],
      [1, 4, 8, 9]
    ];
    if (variant === 'dist_points') {
      const [dx, dy, dz, dist] = pick(PYTH_QUADS);
      const x1 = randInt(-3, 3), y1 = randInt(-3, 3), z1 = randInt(-3, 3);
      const sx = pick([-1, 1]), sy = pick([-1, 1]), sz = pick([-1, 1]);
      const x2 = x1 + sx * dx, y2 = y1 + sy * dy, z2 = z1 + sz * dz;
      return buildTask({
        category: 'coords_3d',
        categoryName: 'Координаты и векторы 3D',
        prompt: `Найдите расстояние между точками <strong>A(${x1}; ${y1}; ${z1})</strong> и <strong>B(${x2}; ${y2}; ${z2})</strong>:`,
        svg: svgAxes3D(`A → B`),
        answerNum: dist,
        rawDistractors: [dist * dist, dx + dy + dz, Math.max(dx, dy, dz) + 1],
        hint: '<span class="k-math">AB = \\sqrt{(x_2 - x_1)^2 + (y_2 - y_1)^2 + (z_2 - z_1)^2}</span>.',
        steps: [
          `Вектор <span class="k-math">\\overrightarrow{AB} = (${x2 - x1};\\, ${y2 - y1};\\, ${z2 - z1})</span>.`,
          `<span class="k-math">AB = \\sqrt{(${x2 - x1})^2 + (${y2 - y1})^2 + (${z2 - z1})^2} = \\sqrt{${dx * dx} + ${dy * dy} + ${dz * dz}} = \\sqrt{${dist * dist}} = ${dist}</span>.`
        ]
      });
    }
    if (variant === 'vec_len') {
      const [dx, dy, dz, len] = pick(PYTH_QUADS);
      const ax = pick([-1, 1]) * dx, ay = pick([-1, 1]) * dy, az = pick([-1, 1]) * dz;
      return buildTask({
        category: 'coords_3d',
        categoryName: 'Координаты и векторы 3D',
        prompt: `Найдите длину вектора <strong>a(${ax}; ${ay}; ${az})</strong>:`,
        svg: svgAxes3D(`a(${ax}; ${ay}; ${az})`),
        answerNum: len,
        rawDistractors: [len * len, Math.abs(ax) + Math.abs(ay) + Math.abs(az), len + 2],
        hint: '<span class="k-math">|\\vec{a}| = \\sqrt{x^2 + y^2 + z^2}</span>. Знаки минус при возведении в квадрат исчезают.',
        steps: [
          `<span class="k-math">|\\vec{a}| = \\sqrt{(${ax})^2 + (${ay})^2 + (${az})^2} = \\sqrt{${dx * dx} + ${dy * dy} + ${dz * dz}} = \\sqrt{${len * len}} = ${len}</span>.`
        ]
      });
    }
    if (variant === 'dot_prod') {
      const a = [randInt(-4, 5), randInt(-4, 5), randInt(-4, 5)];
      const b = [randInt(-4, 5), randInt(-4, 5), randInt(-4, 5)];
      const prod = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      return buildTask({
        category: 'coords_3d',
        categoryName: 'Координаты и векторы 3D',
        prompt: `Найдите скалярное произведение векторов <strong>a(${a.join('; ')})</strong> и <strong>b(${b.join('; ')})</strong>:`,
        svg: svgAxes3D('a · b'),
        answer: String(prod).replace('-', '−'),
        answerNum: prod,
        rawDistractors: [prod + 4, -prod, a[0] * b[0] + a[1] * b[1]],
        hint: '<span class="k-math">\\vec{a} \\cdot \\vec{b} = x_1 x_2 + y_1 y_2 + z_1 z_2</span>.',
        steps: [
          `<span class="k-math">\\vec{a} \\cdot \\vec{b} = (${a[0]})\\cdot(${b[0]}) + (${a[1]})\\cdot(${b[1]}) + (${a[2]})\\cdot(${b[2]}) = ${a[0] * b[0]} + (${a[1] * b[1]}) + (${a[2] * b[2]}) = ${prod}</span>.`
        ]
      });
    }
    // cos_angle: пары с точным красивым косинусом
    const cosBank = [
      { a: [1, 2, 2], b: [2, 1, 2], dot: 8, la: 3, lb: 3, ans: '8/9', acc: ['8/9'] },
      { a: [1, 2, 2], b: [2, 2, 1], dot: 8, la: 3, lb: 3, ans: '8/9', acc: ['8/9'] },
      { a: [1, 2, 2], b: [-2, 1, 0], dot: 0, la: 3, lb: Math.sqrt(5), ans: '0', acc: ['0'], skip: true },
      { a: [3, 4, 0], b: [0, 3, 4], dot: 12, la: 5, lb: 5, ans: '0,48', acc: ['0,48', '0.48', '12/25'] },
      { a: [1, 2, 2], b: [0, 3, 4], dot: 14, la: 3, lb: 5, ans: '14/15', acc: ['14/15'] },
      { a: [2, 3, 6], b: [6, 2, 3], dot: 36, la: 7, lb: 7, ans: '36/49', acc: ['36/49'] },
      { a: [3, 0, 4], b: [4, 0, 3], dot: 24, la: 5, lb: 5, ans: '0,96', acc: ['0,96', '0.96', '24/25'] },
      { a: [1, 2, 2], b: [0, 0, 3], dot: 6, la: 3, lb: 3, ans: '2/3', acc: ['2/3'] },
      { a: [1, 2, 2], b: [1, -2, 2], dot: 1, la: 3, lb: 3, ans: '1/9', acc: ['1/9'] }
    ].filter(x => !x.skip);
    const item = pick(cosBank);
    return buildTask({
      category: 'coords_3d',
      categoryName: 'Координаты и векторы 3D',
      prompt: `Найдите <strong>косинус угла</strong> между векторами <strong>a(${item.a.join('; ')})</strong> и <strong>b(${item.b.join('; ')})</strong>:`,
      svg: svgAxes3D('cos φ = (a·b)/(|a|·|b|)'),
      answer: item.ans,
      acceptedAnswers: item.acc,
      rawDistractors: ['1/2', '1/3', '3/5', '4/5'].filter(x => x !== item.ans),
      hint: '<span class="k-math">\\cos\\varphi = \\dfrac{\\vec{a} \\cdot \\vec{b}}{|\\vec{a}| \\cdot |\\vec{b}|}</span>.',
      steps: [
        `<span class="k-math">\\vec{a} \\cdot \\vec{b} = ${item.a[0]}\\cdot(${item.b[0]}) + ${item.a[1]}\\cdot(${item.b[1]}) + ${item.a[2]}\\cdot(${item.b[2]}) = ${item.dot}</span>.`,
        `<span class="k-math">|\\vec{a}| = ${item.la},\\quad |\\vec{b}| = ${item.lb}</span>.`,
        `<span class="k-math">\\cos\\varphi = \\dfrac{${item.dot}}{${item.la} \\cdot ${item.lb}} = \\dfrac{${item.dot}}{${item.la * item.lb}}${item.ans !== `${item.dot}/${item.la * item.lb}` ? ` = ${item.ans.replace(',', '{,}')}` : ''}</span>.`
      ]
    });
  }

  function generateTask(category = 'mixed_all') {
    switch (String(category || 'mixed_all').trim()) {
      case 'prism_cube': return genPrismCube();
      case 'pyramid_cone': return genPyramidCone();
      case 'similarity':
      case 'cylinder_sphere': return genSimilarity();
      case 'solids_combo': return genSolidsCombo();
      case 'diagonals_sections': return genDiagonalsSections();
      case 'coords_3d': return genCoords3D();
      default: return pick([genPrismCube, genPyramidCone, genSimilarity, genSolidsCombo, genDiagonalsSections, genCoords3D])();
    }
  }

  function normFrac(s) {
    return String(s ?? '').trim().toLowerCase().replace(/−/g, '-').replace(/,/g, '.').replace(/\s+/g, '');
  }

  function parseVal(s) {
    const clean = normFrac(s);
    if (!clean) return NaN;
    if (/^-?\d+(\.\d+)?\/-?\d+(\.\d+)?$/.test(clean)) {
      const [num, den] = clean.split('/').map(Number);
      return den === 0 ? NaN : num / den;
    }
    return Number(clean);
  }

  function checkAnswer(task, ans) {
    if (!task) return false;
    const raw = normFrac(ans);
    if (!raw) return false;
    if (raw === normFrac(task.answer)) return true;
    if (Array.isArray(task.acceptedAnswers) && task.acceptedAnswers.map(normFrac).includes(raw)) return true;
    const uVal = parseVal(raw);
    const tVal = parseVal(task.answer);
    return Number.isFinite(uVal) && Number.isFinite(tVal) && Math.abs(uVal - tVal) < 1e-4;
  }

  return {
    generateTask,
    checkAnswer,
    categories: [
      { id: 'mixed_all', title: 'Вся стереометрия' },
      { id: 'prism_cube', title: 'Куб и призма' },
      { id: 'pyramid_cone', title: 'Пирамида и конус' },
      { id: 'similarity', title: 'Подобие (k² и k³)' },
      { id: 'solids_combo', title: 'Комбинации тел' },
      { id: 'diagonals_sections', title: 'Диагонали и сечения' },
      { id: 'coords_3d', title: 'Координаты 3D' }
    ]
  };
}));
