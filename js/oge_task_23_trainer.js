/**
 * ==============================================================================
 * ТРЕНАЖЁР ОГЭ ПО МАТЕМАТИКЕ · ЗАДАНИЕ №23 (ЧАСТЬ 2 · 2 БАЛЛА)
 * «Геометрические задачи на вычисление»
 * Опора на прототипы открытого банка ФИПИ и РЕШУ ОГЭ (Вариант № 84671817)
 * ==============================================================================
 */

(function (root, factory) {
  const exported = factory();
  if (typeof define === 'function' && define.amd) {
    define([], function () { return exported; });
  }
  if (typeof module === 'object' && module.exports) {
    module.exports = exported;
  }
  if (typeof window !== 'undefined') {
    window.OgeTask23Trainer = exported;
  }
  if (root) {
    root.OgeTask23Trainer = exported;
  }
}(typeof self !== 'undefined' ? self : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function cleanFloat(n) {
    return Math.round(n * 1e6) / 1e6;
  }

  function formatNum(n) {
    return String(cleanFloat(n)).replace('.', ',');
  }

  function fracHtml(num, den) {
    return `<span class="fraction"><span class="num">${num}</span><span class="den">${den}</span></span>`;
  }

  function sqrtHtml(val) {
    return `√<span style="border-top:1.5px solid currentColor; padding:0 2px;">${val}</span>`;
  }

  const C = {
    ink: '#19273c',
    stroke: '#263f61',
    accent: '#b7464e',
    gold: '#b45309',
    emerald: '#0f766e',
    fillSoft: 'rgba(38,63,97,0.06)',
    fillAccent: 'rgba(183,70,78,0.10)'
  };

  function wrapSvg(inner, w = 340, h = 200) {
    return `
      <div class="grid-canvas-wrap" style="display:flex; justify-content:center; margin:14px 0;">
        <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="background:#ffffff; border-radius:10px; border:1px solid rgba(38,63,97,0.22); box-shadow:0 4px 16px rgba(0,0,0,0.06); max-width:100%; height:auto;">
          ${inner}
        </svg>
      </div>
    `.trim();
  }

  function svgLabel(x, y, text, opts = {}) {
    const fill = opts.fill || C.ink;
    const size = opts.size || 13;
    const weight = opts.weight || 700;
    const anchor = opts.anchor || 'middle';
    const baseline = opts.baseline || 'auto';
    return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" fill="${fill}" font-family="DM Sans, sans-serif" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" dominant-baseline="${baseline}">${text}</text>`;
  }

  function svgRightAngle(vx, vy, dx, dy, s = 10) {
    return `<polyline points="${(vx + dx * s).toFixed(1)},${vy.toFixed(1)} ${(vx + dx * s).toFixed(1)},${(vy + dy * s).toFixed(1)} ${vx.toFixed(1)},${(vy + dy * s).toFixed(1)}" fill="none" stroke="${C.accent}" stroke-width="1.6"/>`;
  }

  function projectPointToSegment(px, py, ax, ay, bx, by) {
    const abx = bx - ax;
    const aby = by - ay;
    const len2 = abx * abx + aby * aby;
    if (!len2) return { x: ax, y: ay };
    const t = ((px - ax) * abx + (py - ay) * aby) / len2;
    return { x: ax + t * abx, y: ay + t * aby };
  }

  function makeRadicalAccepted(coeff, rad) {
    return [
      `${coeff}√${rad}`,
      `${coeff}sqrt(${rad})`,
      `${coeff}*sqrt(${rad})`,
      `${coeff}√(${rad})`,
      `${coeff}*√${rad}`
    ];
  }

  function makeCriteria() {
    return '<strong>2 балла:</strong> ход решения верный, все его шаги выполнены правильно и обоснованы ссылками на теоремы/свойства, получен верный ответ. <strong>1 балл:</strong> ход решения верный, но допущена одна вычислительная ошибка, либо решение недостаточно обосновано. <strong>0 баллов:</strong> решение не соответствует критериям на 1 или 2 балла.';
  }

  const DEFAULT_PROMPT = 'Решите геометрическую задачу (Часть 2 · ОГЭ №23) с подробным обоснованием в тетради и запишите ответ:';

  // =========================================================================
  // КАТЕГОРИЯ 1: ТРЕУГОЛЬНИКИ И ПОДОБИЕ (triangles)
  // =========================================================================

  // 1. Угол между высотой BH и биссектрисой BD (№7, 11, 18, 26 из PDF)
  function genAngleHeightBisector() {
    const aAngle = pickRandom([16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40]);
    const halfDiff = randInt(5, 22);
    const cAngle = aAngle + 2 * halfDiff;
    const bAngle = 180 - aAngle - cAngle;
    const halfB = cleanFloat(bAngle / 2);
    const cbh = 90 - cAngle;
    const ans = halfDiff;

    const ax = 44, ay = 156;
    const cx = 296, cy = 156;
    const bx = 226, by = 40;

    // Биссектриса BD: точка D делит AC в отношении AB : BC
    const abLen = Math.hypot(bx - ax, by - ay);
    const bcLen = Math.hypot(cx - bx, cy - by);
    const dx = ax + (cx - ax) * (abLen / (abLen + bcLen));
    const hx = bx;

    const svg = wrapSvg(`
      <polygon points="${ax},${ay} ${cx},${cy} ${bx},${by}" fill="${C.fillSoft}" stroke="${C.stroke}" stroke-width="2.4" stroke-linejoin="round"/>
      <line x1="${bx}" y1="${by}" x2="${dx.toFixed(1)}" y2="${ay}" stroke="${C.gold}" stroke-width="2.1"/>
      <line x1="${bx}" y1="${by}" x2="${hx}" y2="${ay}" stroke="${C.accent}" stroke-width="2.1"/>
      ${svgRightAngle(hx, ay, 1, -1, 10)}
      ${svgLabel(ax - 10, ay + 6, 'A', { anchor: 'end' })}
      ${svgLabel(bx, by - 11, 'B')}
      ${svgLabel(cx + 10, cy + 6, 'C', { anchor: 'start' })}
      ${svgLabel(dx, ay + 16, 'D', { fill: C.gold })}
      ${svgLabel(hx, ay + 16, 'H', { fill: C.accent })}
    `);

    return {
      id: 'oge23_tri_hb_' + Date.now() + '_' + randInt(100, 999),
      category: 'triangles',
      catName: 'Высота и биссектриса треугольника',
      promptText: DEFAULT_PROMPT,
      questionHtml: `
        <div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">
          В треугольнике <i>ABC</i> углы <i>A</i> и <i>C</i> равны <strong>${aAngle}°</strong> и <strong>${cAngle}°</strong> соответственно. Найдите угол между высотой <i>BH</i> и биссектрисой <i>BD</i>. Ответ дайте в градусах.
        </div>
        ${svg}
      `.trim(),
      answer: ans,
      displayAnswer: `${ans}`,
      canonicalAnswerStr: `${ans}`,
      criteriaInfo: makeCriteria(),
      mistakeHint: 'Проверьте расположение высоты BH и биссектрисы BD: для остроугольного и тупоугольного треугольника при ∠C > ∠A угол ∠HBD = ∠CBD − ∠CBH.',
      solutionSteps: [
        `По теореме о сумме углов треугольника в △<i>ABC</i>:<br>∠<i>ABC</i> = 180° − ∠<i>A</i> − ∠<i>C</i> = 180° − ${aAngle}° − ${cAngle}° = ${bAngle}°.`,
        `Так как <i>BD</i> — биссектриса угла <i>ABC</i>, то:<br>∠<i>CBD</i> = ${fracHtml('∠<i>ABC</i>', '2')} = ${fracHtml(bAngle + '°', '2')} = ${formatNum(halfB)}°.`,
        `Рассмотрим прямоугольный △<i>BHC</i> (<i>BH</i> — высота, ∠<i>BHC</i> = 90°):<br>∠<i>CBH</i> = 90° − ∠<i>C</i> = 90° − ${cAngle}° = ${cbh}°.`,
        `Так как ∠<i>C</i> &gt; ∠<i>A</i>, высота <i>BH</i> проходит ближе к стороне <i>BC</i>, поэтому:<br>∠<i>HBD</i> = ∠<i>CBD</i> − ∠<i>CBH</i> = ${formatNum(halfB)}° − ${cbh}° = <strong>${ans}°</strong>.`
      ]
    };
  }

  // 2. Прямая MN || AC в треугольнике ABC (№9 из PDF)
  function genParallelLineTriangle() {
    const ratios = [
      [1, 5], [1, 4], [1, 3], [2, 5], [2, 3], [3, 5], [3, 4], [1, 6], [2, 7]
    ];
    const [q, p] = pickRandom(ratios);
    const m = randInt(4, 15);
    const mn = q * m;
    const ac = p * m;
    const t = randInt(3, 10);
    const bn = q * t;
    const nc = (p - q) * t;

    const ax = 48, ay = 160;
    const cx = 292, cy = 160;
    const bx = 175, by = 34;
    const kPos = 0.42;
    const mx = bx + (ax - bx) * kPos;
    const my = by + (ay - by) * kPos;
    const nx = bx + (cx - bx) * kPos;
    const ny = by + (cy - by) * kPos;

    const svg = wrapSvg(`
      <polygon points="${ax},${ay} ${cx},${cy} ${bx},${by}" fill="${C.fillSoft}" stroke="${C.stroke}" stroke-width="2.4" stroke-linejoin="round"/>
      <line x1="${(mx - 20).toFixed(1)}" y1="${my.toFixed(1)}" x2="${(nx + 20).toFixed(1)}" y2="${ny.toFixed(1)}" stroke="${C.accent}" stroke-width="2.1"/>
      <circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="3.5" fill="${C.accent}"/>
      <circle cx="${nx.toFixed(1)}" cy="${ny.toFixed(1)}" r="3.5" fill="${C.accent}"/>
      ${svgLabel(ax - 10, ay + 6, 'A', { anchor: 'end' })}
      ${svgLabel(bx, by - 11, 'B')}
      ${svgLabel(cx + 10, cy + 6, 'C', { anchor: 'start' })}
      ${svgLabel(mx - 12, my - 4, 'M', { anchor: 'end', fill: C.accent })}
      ${svgLabel(nx + 12, ny - 4, 'N', { anchor: 'start', fill: C.accent })}
    `);

    return {
      id: 'oge23_tri_mn_' + Date.now() + '_' + randInt(100, 999),
      category: 'triangles',
      catName: 'Подобие треугольников (MN ∥ AC)',
      promptText: DEFAULT_PROMPT,
      questionHtml: `
        <div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">
          Прямая, параллельная стороне <i>AC</i> треугольника <i>ABC</i>, пересекает стороны <i>AB</i> и <i>BC</i> в точках <i>M</i> и <i>N</i> соответственно. Найдите <i>BN</i>, если <i>MN</i> = <strong>${mn}</strong>, <i>AC</i> = <strong>${ac}</strong>, <i>NC</i> = <strong>${nc}</strong>.
        </div>
        ${svg}
      `.trim(),
      answer: bn,
      displayAnswer: `${bn}`,
      canonicalAnswerStr: `${bn}`,
      criteriaInfo: makeCriteria(),
      mistakeHint: 'Составьте пропорцию из подобия △MBN ∼ △ABC: BN / BC = MN / AC, где BC = BN + NC.',
      solutionSteps: [
        `Рассмотрим треугольники <i>MBN</i> и <i>ABC</i>: ∠<i>B</i> — общий, ∠<i>BMN</i> = ∠<i>BAC</i> как соответственные углы при параллельных прямых <i>MN</i> ∥ <i>AC</i> и секущей <i>AB</i>.`,
        `Следовательно, △<i>MBN</i> ∼ △<i>ABC</i> по двум углам (первый признак подобия треугольников).`,
        `Из подобия следует равенство отношений сходственных сторон:<br>${fracHtml('<i>BN</i>', '<i>BC</i>')} = ${fracHtml('<i>MN</i>', '<i>AC</i>')}.`,
        `Обозначим <i>BN</i> = <i>x</i>, тогда <i>BC</i> = <i>x</i> + ${nc}. Получаем уравнение:<br>${fracHtml('<i>x</i>', `<i>x</i> + ${nc}`)} = ${fracHtml(mn, ac)} = ${fracHtml(q, p)}.`,
        `Решая пропорцию: ${p}<i>x</i> = ${q}(<i>x</i> + ${nc}) ⟹ ${p - q}<i>x</i> = ${q * nc} ⟹ <i>x</i> = <strong>${bn}</strong>.`
      ]
    };
  }

  // 3. Медиана к гипотенузе прямоугольного треугольника (№17, 20 из PDF)
  function genRightTriangleMedian() {
    const triples = [
      [6, 8, 10], [8, 6, 10], [5, 12, 13], [12, 16, 20],
      [8, 15, 17], [9, 12, 15], [10, 24, 26], [15, 20, 25],
      [18, 24, 30], [7, 24, 25], [16, 30, 34], [14, 48, 50]
    ];
    const [ac, bc, ab] = pickRandom(triples);
    const ck = cleanFloat(ab / 2);

    const cx = 64, cy = 156;
    const ax = 64, ay = 40;
    const bx = 276, by = 156;
    const kx = (ax + bx) / 2;
    const ky = (ay + by) / 2;

    const svg = wrapSvg(`
      <polygon points="${cx},${cy} ${bx},${by} ${ax},${ay}" fill="${C.fillSoft}" stroke="${C.stroke}" stroke-width="2.4" stroke-linejoin="round"/>
      <line x1="${cx}" y1="${cy}" x2="${kx}" y2="${ky}" stroke="${C.accent}" stroke-width="2.2"/>
      <circle cx="${kx}" cy="${ky}" r="3.5" fill="${C.accent}"/>
      ${svgRightAngle(cx, cy, 1, -1, 11)}
      ${svgLabel(cx - 10, cy + 6, 'C', { anchor: 'end' })}
      ${svgLabel(ax - 10, ay - 4, 'A', { anchor: 'end' })}
      ${svgLabel(bx + 10, by + 6, 'B', { anchor: 'start' })}
      ${svgLabel(kx + 12, ky - 8, 'K', { anchor: 'start', fill: C.accent })}
    `);

    return {
      id: 'oge23_tri_med_' + Date.now() + '_' + randInt(100, 999),
      category: 'triangles',
      catName: 'Медиана прямоугольного треугольника',
      promptText: DEFAULT_PROMPT,
      questionHtml: `
        <div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">
          В прямоугольном треугольнике <i>ABC</i> с прямым углом <i>C</i> известны катеты: <i>AC</i> = <strong>${ac}</strong>, <i>BC</i> = <strong>${bc}</strong>. Найдите медиану <i>CK</i> этого треугольника.
        </div>
        ${svg}
      `.trim(),
      answer: ck,
      displayAnswer: formatNum(ck),
      canonicalAnswerStr: formatNum(ck),
      criteriaInfo: makeCriteria(),
      mistakeHint: 'Сначала найдите гипотенузу AB по теореме Пифагора, а затем вспомните свойство медианы прямоугольного треугольника, проведённой к гипотенузе.',
      solutionSteps: [
        `По теореме Пифагора в прямоугольном △<i>ABC</i> (∠<i>C</i> = 90°) найдём гипотенузу <i>AB</i>:<br><i>AB</i> = √(<i>AC</i><sup>2</sup> + <i>BC</i><sup>2</sup>) = √(${ac}<sup>2</sup> + ${bc}<sup>2</sup>) = √(${ac * ac} + ${bc * bc}) = √${ab * ab} = ${ab}.`,
        `Медиана, проведённая из вершины прямого угла к гипотенузе, равна половине гипотенузы (как радиус описанной окружности):<br><i>CK</i> = ${fracHtml('<i>AB</i>', '2')} = ${fracHtml(ab, 2)} = <strong>${formatNum(ck)}</strong>.`
      ]
    };
  }

  // 4. Высота к гипотенузе: найти AB по AH и AC (№23 из PDF)
  function genRightTriangleHeightLeg() {
    const sets = [
      { k: 2, m: 2, n: 4 }, // AH=8, AC=32, AB=16
      { k: 1, m: 2, n: 3 }, // AH=4, AC=9, AB=6
      { k: 2, m: 1, n: 3 }, // AH=2, AC=18, AB=6
      { k: 3, m: 1, n: 3 }, // AH=3, AC=27, AB=9
      { k: 3, m: 2, n: 3 }, // AH=12, AC=27, AB=18
      { k: 1, m: 3, n: 4 }, // AH=9, AC=16, AB=12
      { k: 2, m: 2, n: 5 }, // AH=8, AC=50, AB=20
      { k: 1, m: 2, n: 5 }, // AH=4, AC=25, AB=10
      { k: 4, m: 1, n: 2 }, // AH=4, AC=16, AB=8
      { k: 5, m: 1, n: 2 }  // AH=5, AC=20, AB=10
    ];
    const { k, m, n } = pickRandom(sets);
    const ah = k * m * m;
    const ac = k * n * n;
    const ab = k * m * n;

    const ax = 48, ay = 152;
    const cx = 292, cy = 152;
    const hx = 124, hy = 152;
    const bhLen = Math.sqrt((hx - ax) * (cx - hx));
    const bx = hx, by = ay - bhLen;

    const svg = wrapSvg(`
      <polygon points="${ax},${ay} ${cx},${cy} ${bx.toFixed(1)},${by.toFixed(1)}" fill="${C.fillSoft}" stroke="${C.stroke}" stroke-width="2.4" stroke-linejoin="round"/>
      <line x1="${bx.toFixed(1)}" y1="${by.toFixed(1)}" x2="${hx}" y2="${hy}" stroke="${C.accent}" stroke-width="2.2"/>
      ${svgRightAngle(hx, hy, 1, -1, 10)}
      <text x="${(bx + 12).toFixed(1)}" y="${(by + 20).toFixed(1)}" fill="${C.stroke}" font-size="11" font-weight="700">90°</text>
      ${svgLabel(ax - 10, ay + 6, 'A', { anchor: 'end' })}
      ${svgLabel(bx, by - 10, 'B')}
      ${svgLabel(cx + 10, cy + 6, 'C', { anchor: 'start' })}
      ${svgLabel(hx, hy + 16, 'H', { fill: C.accent })}
    `);

    return {
      id: 'oge23_tri_proj_' + Date.now() + '_' + randInt(100, 999),
      category: 'triangles',
      catName: 'Пропорциональные отрезки в прямоугольном △',
      promptText: DEFAULT_PROMPT,
      questionHtml: `
        <div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">
          Точка <i>H</i> является основанием высоты, проведённой из вершины прямого угла <i>B</i> треугольника <i>ABC</i> к гипотенузе <i>AC</i>. Найдите <i>AB</i>, если <i>AH</i> = <strong>${ah}</strong>, <i>AC</i> = <strong>${ac}</strong>.
        </div>
        ${svg}
      `.trim(),
      answer: ab,
      displayAnswer: `${ab}`,
      canonicalAnswerStr: `${ab}`,
      criteriaInfo: makeCriteria(),
      mistakeHint: 'Из подобия прямоугольных треугольников △AHB ∼ △ABC следует AB² = AH · AC. Не забудьте извлечь квадратный корень!',
      solutionSteps: [
        `Рассмотрим прямоугольные треугольники <i>AHB</i> (∠<i>AHB</i> = 90°) и <i>ABC</i> (∠<i>ABC</i> = 90°).`,
        `Угол <i>A</i> у них общий, следовательно △<i>AHB</i> ∼ △<i>ABC</i> по острому углу (по двум углам).`,
        `Запишем отношение сходственных сторон:<br>${fracHtml('<i>AB</i>', '<i>AC</i>')} = ${fracHtml('<i>AH</i>', '<i>AB</i>')} &ensp;⟹&ensp; <i>AB</i><sup>2</sup> = <i>AH</i> · <i>AC</i>.`,
        `Подставим известные значения: <i>AB</i><sup>2</sup> = ${ah} · ${ac} = ${ah * ac} ⟹ <i>AB</i> = √${ah * ac} = <strong>${ab}</strong>.`
      ]
    };
  }

  // 5. Параллельные отрезки AB и DC, пересечение диагоналей в M (№6, 14, 25 из PDF)
  function genParallelSegmentsHourglass() {
    const ratios = [
      [2, 3], [1, 2], [1, 3], [3, 4], [2, 5], [3, 5], [1, 4], [4, 5]
    ];
    const [p, q] = pickRandom(ratios);
    const s = randInt(5, 12);
    const ab = p * s;
    const dc = q * s;
    const t = randInt(4, 11);
    const ac = (p + q) * t;
    const mc = q * t;

    const ax = 90, ay = 44;
    const bx = 230, by = 44;
    const dx = 46, dy = 158;
    const cx = 294, cy = 158;
    // Пересечение AC (90,44 -> 294,158) и BD (230,44 -> 46,158)
    const denom = (ax - cx) * (by - dy) - (ay - cy) * (bx - dx);
    const mx = ((ax * cy - ay * cx) * (bx - dx) - (ax - cx) * (bx * dy - by * dx)) / denom;
    const my = ((ax * cy - ay * cx) * (by - dy) - (ay - cy) * (bx * dy - by * dx)) / denom;

    const svg = wrapSvg(`
      <line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" stroke="${C.stroke}" stroke-width="2.5"/>
      <line x1="${dx}" y1="${dy}" x2="${cx}" y2="${cy}" stroke="${C.stroke}" stroke-width="2.5"/>
      <line x1="${ax}" y1="${ay}" x2="${cx}" y2="${cy}" stroke="${C.accent}" stroke-width="2"/>
      <line x1="${bx}" y1="${by}" x2="${dx}" y2="${dy}" stroke="${C.stroke}" stroke-width="2"/>
      <circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="3.8" fill="${C.accent}"/>
      ${svgLabel(ax - 10, ay - 4, 'A', { anchor: 'end' })}
      ${svgLabel(bx + 10, by - 4, 'B', { anchor: 'start' })}
      ${svgLabel(dx - 10, dy + 8, 'D', { anchor: 'end' })}
      ${svgLabel(cx + 10, cy + 8, 'C', { anchor: 'start' })}
      ${svgLabel(mx, my - 12, 'M', { fill: C.accent })}
    `);

    return {
      id: 'oge23_tri_hg_' + Date.now() + '_' + randInt(100, 999),
      category: 'triangles',
      catName: 'Подобие треугольников на параллельных прямых',
      promptText: DEFAULT_PROMPT,
      questionHtml: `
        <div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">
          Отрезки <i>AB</i> и <i>DC</i> лежат на параллельных прямых, а отрезки <i>AC</i> и <i>BD</i> пересекаются в точке <i>M</i>. Найдите <i>MC</i>, если <i>AB</i> = <strong>${ab}</strong>, <i>DC</i> = <strong>${dc}</strong>, <i>AC</i> = <strong>${ac}</strong>.
        </div>
        ${svg}
      `.trim(),
      answer: mc,
      displayAnswer: `${mc}`,
      canonicalAnswerStr: `${mc}`,
      criteriaInfo: makeCriteria(),
      mistakeHint: 'Докажите подобие △AMB ∼ △CMD (вертикальные и накрест лежащие углы), затем запишите MC / (AC − MC) = DC / AB.',
      solutionSteps: [
        `Рассмотрим △<i>AMB</i> и △<i>CMD</i>: ∠<i>AMB</i> = ∠<i>CMD</i> как вертикальные; ∠<i>MAB</i> = ∠<i>MCD</i> как накрест лежащие при параллельных прямых <i>AB</i> ∥ <i>DC</i> и секущей <i>AC</i>.`,
        `Следовательно, △<i>AMB</i> ∼ △<i>CMD</i> по двум углам.`,
        `Из подобия: ${fracHtml('<i>MC</i>', '<i>AM</i>')} = ${fracHtml('<i>DC</i>', '<i>AB</i>')} = ${fracHtml(dc, ab)} = ${fracHtml(q, p)}.`,
        `Пусть <i>MC</i> = <i>x</i>, тогда <i>AM</i> = ${ac} − <i>x</i>. Решим уравнение:<br>${fracHtml('<i>x</i>', `${ac} − <i>x</i>`)} = ${fracHtml(q, p)} &ensp;⟹&ensp; ${p}<i>x</i> = ${q}(${ac} − <i>x</i>) &ensp;⟹&ensp; ${p + q}<i>x</i> = ${q * ac} &ensp;⟹&ensp; <i>x</i> = <strong>${mc}</strong>.`
      ]
    };
  }

  // =========================================================================
  // КАТЕГОРИЯ 2: ЧЕТЫРЁХУГОЛЬНИКИ (quadrilaterals)
  // =========================================================================

  // 6. Высота ромба AH делит сторону CD на DH и CH (№2 из PDF)
  function genRhombusHeightSplit() {
    const triples = [
      [6, 8, 10],   // DH=8, CH=2, AH=6 (как в PDF)
      [5, 12, 13],  // DH=12, CH=1, AH=5
      [8, 15, 17],  // DH=15, CH=2, AH=8
      [7, 24, 25],  // DH=24, CH=1, AH=7
      [9, 12, 15],  // DH=12, CH=3, AH=9
      [12, 16, 20], // DH=16, CH=4, AH=12
      [10, 24, 26], // DH=24, CH=2, AH=10
      [12, 5, 13],  // DH=5, CH=8, AH=12
      [15, 8, 17],  // DH=8, CH=9, AH=15
      [15, 20, 25], // DH=20, CH=5, AH=15
      [20, 15, 25], // DH=15, CH=10, AH=20
      [24, 18, 30]  // DH=18, CH=12, AH=24
    ];
    const [ah, dh, ad] = pickRandom(triples);
    const ch = ad - dh;

    // Ромб: A сверху-слева, B справа-сверху, C справа-снизу, D снизу-слева
    const dx = 58, dy = 158;
    const cx = 224, cy = 158;
    const ax = 128, ay = 42;
    const bx = 294, by = 42;
    const hx = ax, hy = cy;

    const svg = wrapSvg(`
      <polygon points="${ax},${ay} ${bx},${by} ${cx},${cy} ${dx},${dy}" fill="${C.fillSoft}" stroke="${C.stroke}" stroke-width="2.4" stroke-linejoin="round"/>
      <line x1="${ax}" y1="${ay}" x2="${hx}" y2="${hy}" stroke="${C.accent}" stroke-width="2.2"/>
      ${svgRightAngle(hx, hy, 1, -1, 10)}
      ${svgLabel(ax - 8, ay - 6, 'A', { anchor: 'end' })}
      ${svgLabel(bx + 10, by - 6, 'B', { anchor: 'start' })}
      ${svgLabel(cx + 10, cy + 8, 'C', { anchor: 'start' })}
      ${svgLabel(dx - 10, dy + 8, 'D', { anchor: 'end' })}
      ${svgLabel(hx, hy + 16, 'H', { fill: C.accent })}
    `);

    return {
      id: 'oge23_quad_rhomb_h_' + Date.now() + '_' + randInt(100, 999),
      category: 'quadrilaterals',
      catName: 'Высота ромба (теорема Пифагора)',
      promptText: DEFAULT_PROMPT,
      questionHtml: `
        <div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">
          Высота <i>AH</i> ромба <i>ABCD</i> делит сторону <i>CD</i> на отрезки <i>DH</i> = <strong>${dh}</strong> и <i>CH</i> = <strong>${ch}</strong>. Найдите высоту ромба.
        </div>
        ${svg}
      `.trim(),
      answer: ah,
      displayAnswer: `${ah}`,
      canonicalAnswerStr: `${ah}`,
      criteriaInfo: makeCriteria(),
      mistakeHint: 'У ромба все стороны равны, поэтому AD = CD = DH + CH. Далее примените теорему Пифагора к прямоугольному △AHD.',
      solutionSteps: [
        `Так как все стороны ромба равны, сторона <i>AD</i> = <i>CD</i> = <i>DH</i> + <i>CH</i> = ${dh} + ${ch} = ${ad}.`,
        `Рассмотрим прямоугольный треугольник <i>AHD</i> (<i>AH</i> — высота, ∠<i>AHD</i> = 90°).`,
        `По теореме Пифагора: <i>AH</i> = √(<i>AD</i><sup>2</sup> − <i>DH</i><sup>2</sup>) = √(${ad}<sup>2</sup> − ${dh}<sup>2</sup>) = √(${ad * ad} − ${dh * dh}) = √${ah * ah} = <strong>${ah}</strong>.`
      ]
    };
  }

  // 7. Трапеция ABCD с углами ABC = 45° и BCD = 150° (№5 из PDF)
  function genTrapezoidAngles45_150() {
    const cd = pickRandom([14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 36, 40]);
    const h = cd / 2;
    const ansStr = `${h}√2`;

    // Трапеция с B=(62, 54), C=(176, 54), h=66 => A=(128, 120), D=(290, 120)
    const bx = 68, by = 52;
    const cx = 178, cy = 52;
    const hPx = 68;
    const ax = bx + hPx, ay = by + hPx;
    const dx = cx + Math.round(hPx * 1.732), dy = cy + hPx;

    const svg = wrapSvg(`
      <line x1="36" y1="${ay}" x2="${dx + 18}" y2="${ay}" stroke="rgba(38,63,97,0.35)" stroke-width="1.4" stroke-dasharray="4 3"/>
      <polygon points="${ax},${ay} ${bx},${by} ${cx},${cy} ${dx},${dy}" fill="${C.fillSoft}" stroke="${C.stroke}" stroke-width="2.4" stroke-linejoin="round"/>
      <line x1="${bx}" y1="${by}" x2="${bx}" y2="${ay}" stroke="${C.accent}" stroke-width="1.8" stroke-dasharray="4 3"/>
      <line x1="${cx}" y1="${cy}" x2="${cx}" y2="${dy}" stroke="${C.accent}" stroke-width="1.8" stroke-dasharray="4 3"/>
      ${svgRightAngle(bx, ay, 1, -1, 9)}
      ${svgRightAngle(cx, dy, 1, -1, 9)}
      ${svgLabel(bx - 10, by - 6, 'B', { anchor: 'end' })}
      ${svgLabel(cx + 4, cy - 10, 'C')}
      ${svgLabel(ax + 2, ay + 16, 'A')}
      ${svgLabel(dx + 10, dy + 10, 'D', { anchor: 'start' })}
      ${svgLabel(bx, ay + 16, 'H', { fill: C.accent })}
      ${svgLabel(cx, dy + 16, 'K', { fill: C.accent })}
    `, 350, 165);

    return {
      id: 'oge23_quad_trap_45_150_' + Date.now() + '_' + randInt(100, 999),
      category: 'quadrilaterals',
      catName: 'Трапеция (высоты и углы 45° и 150°)',
      promptText: DEFAULT_PROMPT,
      questionHtml: `
        <div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">
          Найдите боковую сторону <i>AB</i> трапеции <i>ABCD</i>, если углы <i>ABC</i> и <i>BCD</i> равны соответственно <strong>45°</strong> и <strong>150°</strong>, а <i>CD</i> = <strong>${cd}</strong>.
        </div>
        ${svg}
      `.trim(),
      answer: ansStr,
      displayAnswer: ansStr,
      canonicalAnswerStr: ansStr,
      acceptedAnswers: makeRadicalAccepted(h, 2),
      criteriaInfo: makeCriteria(),
      mistakeHint: 'Опустите высоты BH и CK на прямую AD. Из △CKD с углом 30° найдите высоту CK = BH, затем из равнобедренного прямоугольного △ABH найдите AB = BH√2.',
      solutionSteps: [
        `Проведём высоты <i>BH</i> и <i>CK</i> к прямой <i>AD</i> (<i>BH</i> = <i>CK</i>, так как основания <i>BC</i> ∥ <i>AD</i>).`,
        `Так как ∠<i>BCD</i> + ∠<i>CDA</i> = 180° (односторонние углы при параллельных <i>BC</i> и <i>AD</i>), то ∠<i>CDA</i> = 180° − 150° = 30°.`,
        `В прямоугольном △<i>CKD</i> (∠<i>K</i> = 90°) катет <i>CK</i> лежит напротив угла 30°, значит:<br><i>CK</i> = ${fracHtml('<i>CD</i>', '2')} = ${fracHtml(cd, 2)} = ${h} &ensp;⟹&ensp; <i>BH</i> = ${h}.`,
        `Из параллельности прямых <i>BC</i> ∥ <i>AD</i> накрест лежащий угол ∠<i>BAH</i> = ∠<i>ABC</i> = 45° (или через смежный с ∠<i>BAD</i> = 180° − 45° = 135°).`,
        `В прямоугольном △<i>ABH</i> (∠<i>H</i> = 90°) острый угол 45°, значит <i>AB</i> = ${fracHtml('<i>BH</i>', 'sin 45°')} = ${h} · √2 = <strong>${ansStr}</strong>.`
      ]
    };
  }

  // 8. Углы ромба по расстоянию от точки пересечения диагоналей (№10 из PDF)
  function genRhombusDiagDistanceAngles() {
    const oh = randInt(6, 22);
    const diag = 4 * oh;
    const halfDiag = 2 * oh;

    const dx = 180, dy = 160;
    const ax = 54, ay = 160;
    const bx = 114, by = 46;
    const cx = 240, cy = 46;
    const ox = (ax + cx) / 2;
    const oy = (ay + cy) / 2;
    const hx = ox, hy = dy;

    const svg = wrapSvg(`
      <polygon points="${ax},${ay} ${dx},${dy} ${cx},${cy} ${bx},${by}" fill="${C.fillSoft}" stroke="${C.stroke}" stroke-width="2.4" stroke-linejoin="round"/>
      <line x1="${ax}" y1="${ay}" x2="${cx}" y2="${cy}" stroke="${C.stroke}" stroke-width="1.7"/>
      <line x1="${bx}" y1="${by}" x2="${dx}" y2="${dy}" stroke="${C.stroke}" stroke-width="1.7"/>
      <line x1="${ox}" y1="${oy}" x2="${hx}" y2="${hy}" stroke="${C.accent}" stroke-width="2.2"/>
      <circle cx="${ox}" cy="${oy}" r="3.6" fill="${C.accent}"/>
      ${svgRightAngle(hx, hy, 1, -1, 9)}
      ${svgLabel(ax - 10, ay + 6, 'A', { anchor: 'end' })}
      ${svgLabel(bx - 6, by - 8, 'B')}
      ${svgLabel(cx + 8, cy - 8, 'C', { anchor: 'start' })}
      ${svgLabel(dx + 10, dy + 6, 'D', { anchor: 'start' })}
      ${svgLabel(ox - 12, oy - 8, 'O', { fill: C.accent })}
      ${svgLabel(hx, hy + 16, 'H', { fill: C.accent })}
    `, 300, 190);

    return {
      id: 'oge23_quad_rhomb_ang_' + Date.now() + '_' + randInt(100, 999),
      category: 'quadrilaterals',
      catName: 'Углы ромба (расстояние до стороны)',
      promptText: DEFAULT_PROMPT,
      questionHtml: `
        <div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">
          Расстояние от точки пересечения диагоналей ромба до одной из его сторон равно <strong>${oh}</strong>, а одна из диагоналей ромба равна <strong>${diag}</strong>. Найдите углы ромба. <span style="color:var(--muted); font-size:0.9em;">(В ответ запишите оба угла через точку с запятой, например: 60; 120)</span>
        </div>
        ${svg}
      `.trim(),
      answer: '60; 120',
      displayAnswer: '60°; 120°',
      canonicalAnswerStr: '60; 120',
      acceptedAnswers: ['60; 120', '120; 60', '60, 120', '120, 60', '60 120', '60°; 120°', '120°; 60°'],
      criteriaInfo: makeCriteria(),
      mistakeHint: 'Нужно указать оба угла ромба (острый и тупой) через точку с запятой. Диагонали делятся точкой O пополам и являются биссектрисами углов ромба.',
      solutionSteps: [
        `Пусть <i>O</i> — точка пересечения диагоналей ромба <i>ABCD</i>, <i>OH</i> ⊥ <i>AD</i>, <i>OH</i> = ${oh}.`,
        `Диагонали ромба точкой пересечения делятся пополам, поэтому половина данной диагонали (например, <i>OD</i>) равна ${fracHtml(diag, 2)} = ${halfDiag}.`,
        `В прямоугольном △<i>OHD</i> (∠<i>OHD</i> = 90°) катет <i>OH</i> = ${oh} равен половине гипотенузы <i>OD</i> = ${halfDiag}, следовательно ∠<i>ODH</i> = 30°.`,
        `Диагонали ромба являются биссектрисами его углов, значит ∠<i>ADC</i> = 2 · 30° = 60°.`,
        `Сумма соседних углов ромба равна 180°, поэтому второй угол равен 180° − 60° = 120°. Ответ: <strong>60°; 120°</strong>.`
      ]
    };
  }

  // 9. Биссектрисы углов при боковой стороне трапеции (№13, 24 из PDF)
  function genTrapezoidBisectors() {
    const triples = [
      [20, 15, 25], [15, 20, 25], [12, 16, 20], [16, 12, 20],
      [8, 15, 17], [15, 8, 17], [5, 12, 13], [12, 5, 13],
      [24, 7, 25], [24, 10, 26], [18, 24, 30], [9, 12, 15], [6, 8, 10]
    ];
    const [af, bf, ab] = pickRandom(triples);

    const ax = 48, ay = 158;
    const dx = 286, dy = 158;
    const bx = 92, by = 44;
    const cx = 236, cy = 44;
    const fx = 144, fy = 104;

    const svg = wrapSvg(`
      <polygon points="${ax},${ay} ${dx},${dy} ${cx},${cy} ${bx},${by}" fill="${C.fillSoft}" stroke="${C.stroke}" stroke-width="2.4" stroke-linejoin="round"/>
      <line x1="${ax}" y1="${ay}" x2="${fx}" y2="${fy}" stroke="${C.accent}" stroke-width="2.2"/>
      <line x1="${bx}" y1="${by}" x2="${fx}" y2="${fy}" stroke="${C.accent}" stroke-width="2.2"/>
      <circle cx="${fx}" cy="${fy}" r="3.8" fill="${C.accent}"/>
      <text x="${fx + 10}" y="${fy + 4}" fill="${C.accent}" font-size="13" font-weight="700">F</text>
      <text x="${fx - 18}" y="${fy + 4}" fill="${C.accent}" font-size="10" font-weight="700">90°</text>
      ${svgLabel(ax - 10, ay + 6, 'A', { anchor: 'end' })}
      ${svgLabel(bx - 8, by - 6, 'B', { anchor: 'end' })}
      ${svgLabel(cx + 8, cy - 6, 'C', { anchor: 'start' })}
      ${svgLabel(dx + 10, dy + 6, 'D', { anchor: 'start' })}
    `);

    return {
      id: 'oge23_quad_trap_bis_' + Date.now() + '_' + randInt(100, 999),
      category: 'quadrilaterals',
      catName: 'Биссектрисы углов трапеции',
      promptText: DEFAULT_PROMPT,
      questionHtml: `
        <div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">
          Биссектрисы углов <i>A</i> и <i>B</i> при боковой стороне <i>AB</i> трапеции <i>ABCD</i> пересекаются в точке <i>F</i>. Найдите <i>AB</i>, если <i>AF</i> = <strong>${af}</strong>, <i>BF</i> = <strong>${bf}</strong>.
        </div>
        ${svg}
      `.trim(),
      answer: ab,
      displayAnswer: `${ab}`,
      canonicalAnswerStr: `${ab}`,
      criteriaInfo: makeCriteria(),
      mistakeHint: 'Сумма односторонних углов ∠A + ∠B = 180°, значит сумма их половин ∠FAB + ∠FBA = 90°, то есть △ABF — прямоугольный!',
      solutionSteps: [
        `Углы <i>A</i> и <i>B</i> являются односторонними при параллельных основаниях трапеции <i>AD</i> ∥ <i>BC</i> и секущей <i>AB</i>, поэтому ∠<i>A</i> + ∠<i>B</i> = 180°.`,
        `Так как <i>AF</i> и <i>BF</i> — биссектрисы, сумма углов треугольника <i>ABF</i> при стороне <i>AB</i> равна:<br>∠<i>FAB</i> + ∠<i>FBA</i> = ${fracHtml('∠<i>A</i> + ∠<i>B</i>', '2')} = ${fracHtml('180°', '2')} = 90°.`,
        `Следовательно, ∠<i>AFB</i> = 180° − 90° = 90°, то есть △<i>ABF</i> — прямоугольный с гипотенузой <i>AB</i>.`,
        `По теореме Пифагора: <i>AB</i> = √(<i>AF</i><sup>2</sup> + <i>BF</i><sup>2</sup>) = √(${af}<sup>2</sup> + ${bf}<sup>2</sup>) = √(${af * af} + ${bf * bf}) = √${ab * ab} = <strong>${ab}</strong>.`
      ]
    };
  }

  // 10. Площадь равнобедренной трапеции по основаниям и периметру (№15 из PDF)
  function genIsoscelesTrapezoidArea() {
    const configs = [
      // Из PDF: a=8, b=18, P=56 -> бок=15, d=5, h=10√2, S=130√2
      { a: 8, b: 18, side: 15, d: 5, hInt: 10, rad: 2 },
      { a: 6, b: 12, side: 9, d: 3, hInt: 6, rad: 2 },
      { a: 10, b: 22, side: 18, d: 6, hInt: 12, rad: 2 },
      { a: 4, b: 10, side: 9, d: 3, hInt: 6, rad: 2 },
      // Пифагоровы наборы (целые ответы)
      { a: 8, b: 18, side: 13, d: 5, hInt: 12, rad: 1 },
      { a: 7, b: 17, side: 13, d: 5, hInt: 12, rad: 1 },
      { a: 5, b: 17, side: 10, d: 6, hInt: 8, rad: 1 },
      { a: 9, b: 21, side: 10, d: 6, hInt: 8, rad: 1 },
      { a: 10, b: 26, side: 17, d: 8, hInt: 15, rad: 1 },
      { a: 6, b: 30, side: 15, d: 12, hInt: 9, rad: 1 }
    ];
    const cfg = pickRandom(configs);
    const P = cfg.a + cfg.b + 2 * cfg.side;
    const mid = (cfg.a + cfg.b) / 2;

    const ax = 54, ay = 156;
    const dx = 286, dy = 156;
    const bx = 104, by = 48;
    const cx = 236, cy = 48;

    const svg = wrapSvg(`
      <polygon points="${ax},${ay} ${dx},${dy} ${cx},${cy} ${bx},${by}" fill="${C.fillSoft}" stroke="${C.stroke}" stroke-width="2.4" stroke-linejoin="round"/>
      <line x1="${bx}" y1="${by}" x2="${bx}" y2="${ay}" stroke="${C.accent}" stroke-width="1.9" stroke-dasharray="4 3"/>
      <line x1="${cx}" y1="${cy}" x2="${cx}" y2="${dy}" stroke="${C.accent}" stroke-width="1.9" stroke-dasharray="4 3"/>
      ${svgRightAngle(bx, ay, 1, -1, 9)}
      ${svgRightAngle(cx, dy, -1, -1, 9)}
      ${svgLabel(ax - 10, ay + 6, 'A', { anchor: 'end' })}
      ${svgLabel(bx - 6, by - 8, 'B', { anchor: 'end' })}
      ${svgLabel(cx + 6, cy - 8, 'C', { anchor: 'start' })}
      ${svgLabel(dx + 10, dy + 6, 'D', { anchor: 'start' })}
      ${svgLabel(bx, ay + 16, 'H', { fill: C.accent })}
      ${svgLabel(cx, dy + 16, 'K', { fill: C.accent })}
    `);

    const hText = cfg.rad === 1 ? `${cfg.hInt}` : `${cfg.hInt}√${cfg.rad}`;
    const sAns = cfg.rad === 1 ? (mid * cfg.hInt) : `${mid * cfg.hInt}√${cfg.rad}`;
    const accepted = cfg.rad === 1 ? undefined : makeRadicalAccepted(mid * cfg.hInt, cfg.rad);

    return {
      id: 'oge23_quad_isotrap_s_' + Date.now() + '_' + randInt(100, 999),
      category: 'quadrilaterals',
      catName: 'Площадь равнобедренной трапеции',
      promptText: DEFAULT_PROMPT,
      questionHtml: `
        <div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">
          Основания равнобедренной трапеции равны <strong>${cfg.a}</strong> и <strong>${cfg.b}</strong>, а периметр равен <strong>${P}</strong>. Найдите площадь трапеции.
        </div>
        ${svg}
      `.trim(),
      answer: sAns,
      displayAnswer: `${sAns}`,
      canonicalAnswerStr: `${sAns}`,
      ...(accepted ? { acceptedAnswers: accepted } : {}),
      criteriaInfo: makeCriteria(),
      mistakeHint: 'Найдите боковую сторону: (P − a − b)/2, затем отрезок AH = (b − a)/2, высоту h по теореме Пифагора и площадь S = (a + b)/2 · h.',
      solutionSteps: [
        `Найдём боковую сторону равнобедренной трапеции (<i>AB</i> = <i>CD</i>):<br><i>AB</i> = ${fracHtml(`${P} − (${cfg.a} + ${cfg.b})`, 2)} = ${fracHtml(P - cfg.a - cfg.b, 2)} = ${cfg.side}.`,
        `Опустим высоты <i>BH</i> и <i>CK</i> на большее основание <i>AD</i>. Так как трапеция равнобедренная, <i>AH</i> = <i>KD</i> = ${fracHtml(`${cfg.b} − ${cfg.a}`, 2)} = ${cfg.d}.`,
        `Из прямоугольного △<i>ABH</i> по теореме Пифагора:<br><i>BH</i> = √(${cfg.side}<sup>2</sup> − ${cfg.d}<sup>2</sup>) = √(${cfg.side * cfg.side} − ${cfg.d * cfg.d}) = √${cfg.side * cfg.side - cfg.d * cfg.d} = ${hText}.`,
        `Площадь трапеции: <i>S</i> = ${fracHtml(`${cfg.a} + ${cfg.b}`, 2)} · <i>BH</i> = ${mid} · ${hText} = <strong>${sAns}</strong>.`
      ]
    };
  }

  // 11. Биссектриса в параллелограмме — периметр (№19 из PDF)
  function genParallelogramBisectorPerimeter() {
    const bk = randInt(3, 18);
    const ck = randInt(4, 24);
    const bc = bk + ck;
    const perim = 2 * (bk + bc);

    const ax = 46, ay = 156;
    const dx = 248, dy = 156;
    const bx = 98, by = 44;
    const cx = 300, cy = 44;
    const kx = bx + 84, ky = by;

    const svg = wrapSvg(`
      <polygon points="${ax},${ay} ${dx},${dy} ${cx},${cy} ${bx},${by}" fill="${C.fillSoft}" stroke="${C.stroke}" stroke-width="2.4" stroke-linejoin="round"/>
      <line x1="${ax}" y1="${ay}" x2="${kx}" y2="${ky}" stroke="${C.accent}" stroke-width="2.2"/>
      <circle cx="${kx}" cy="${ky}" r="3.5" fill="${C.accent}"/>
      ${svgLabel(ax - 10, ay + 6, 'A', { anchor: 'end' })}
      ${svgLabel(bx - 6, by - 8, 'B', { anchor: 'end' })}
      ${svgLabel(cx + 8, cy - 8, 'C', { anchor: 'start' })}
      ${svgLabel(dx + 10, dy + 6, 'D', { anchor: 'start' })}
      ${svgLabel(kx, ky - 11, 'K', { fill: C.accent })}
    `);

    return {
      id: 'oge23_quad_par_p_' + Date.now() + '_' + randInt(100, 999),
      category: 'quadrilaterals',
      catName: 'Периметр параллелограмма с биссектрисой',
      promptText: DEFAULT_PROMPT,
      questionHtml: `
        <div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">
          Биссектриса угла <i>A</i> параллелограмма <i>ABCD</i> пересекает сторону <i>BC</i> в точке <i>K</i>. Найдите периметр параллелограмма, если <i>BK</i> = <strong>${bk}</strong>, <i>CK</i> = <strong>${ck}</strong>.
        </div>
        ${svg}
      `.trim(),
      answer: perim,
      displayAnswer: `${perim}`,
      canonicalAnswerStr: `${perim}`,
      criteriaInfo: makeCriteria(),
      mistakeHint: 'Докажите, что △ABK равнобедренный (AB = BK) через равенство накрест лежащих углов, и не забудьте удвоить полупериметр P = 2(AB + BC).',
      solutionSteps: [
        `Сторона <i>BC</i> = <i>BK</i> + <i>CK</i> = ${bk} + ${ck} = ${bc}.`,
        `Так как <i>BC</i> ∥ <i>AD</i>, накрест лежащие углы равны: ∠<i>BKA</i> = ∠<i>KAD</i>. По условию <i>AK</i> — биссектриса угла <i>A</i>, значит ∠<i>BAK</i> = ∠<i>KAD</i>.`,
        `Следовательно, ∠<i>BAK</i> = ∠<i>BKA</i>, и △<i>ABK</i> равнобедренный с основанием <i>AK</i> ⟹ <i>AB</i> = <i>BK</i> = ${bk}.`,
        `Периметр параллелограмма: <i>P</i> = 2 · (<i>AB</i> + <i>BC</i>) = 2 · (${bk} + ${bc}) = <strong>${perim}</strong>.`
      ]
    };
  }

  // 12. Биссектриса в параллелограмме и угол 150°/30° — площадь (№21 из PDF)
  function genParallelogramBisectorArea() {
    let be = randInt(4, 16);
    let ec = randInt(3, 14);
    if ((be * (be + ec)) % 2 !== 0) {
      ec += 1;
    }
    const bc = be + ec;
    const angleB = pickRandom([150, 30]);
    const area = (be * bc) / 2;

    const ax = 46, ay = 156;
    const dx = 248, dy = 156;
    const bx = 98, by = 44;
    const cx = 300, cy = 44;
    const ex = bx + 94, ey = by;

    const svg = wrapSvg(`
      <polygon points="${ax},${ay} ${dx},${dy} ${cx},${cy} ${bx},${by}" fill="${C.fillSoft}" stroke="${C.stroke}" stroke-width="2.4" stroke-linejoin="round"/>
      <line x1="${ax}" y1="${ay}" x2="${ex}" y2="${ey}" stroke="${C.accent}" stroke-width="2.2"/>
      <circle cx="${ex}" cy="${ey}" r="3.5" fill="${C.accent}"/>
      ${svgLabel(ax - 10, ay + 6, 'A', { anchor: 'end' })}
      ${svgLabel(bx - 6, by - 8, 'B', { anchor: 'end' })}
      ${svgLabel(cx + 8, cy - 8, 'C', { anchor: 'start' })}
      ${svgLabel(dx + 10, dy + 6, 'D', { anchor: 'start' })}
      ${svgLabel(ex, ey - 11, 'E', { fill: C.accent })}
    `);

    return {
      id: 'oge23_quad_par_s_' + Date.now() + '_' + randInt(100, 999),
      category: 'quadrilaterals',
      catName: 'Площадь параллелограмма с биссектрисой',
      promptText: DEFAULT_PROMPT,
      questionHtml: `
        <div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">
          Биссектриса угла <i>A</i> параллелограмма <i>ABCD</i> пересекает его сторону <i>BC</i> в точке <i>E</i>. Найдите площадь параллелограмма <i>ABCD</i>, если <i>BE</i> = <strong>${be}</strong>, <i>EC</i> = <strong>${ec}</strong>, а ∠<i>ABC</i> = <strong>${angleB}°</strong>.
        </div>
        ${svg}
      `.trim(),
      answer: area,
      displayAnswer: `${area}`,
      canonicalAnswerStr: `${area}`,
      criteriaInfo: makeCriteria(),
      mistakeHint: 'Из равнобедренного △ABE получаем AB = BE, затем находим площадь по формуле S = AB · BC · sin ∠ABC (sin 150° = sin 30° = 0,5).',
      solutionSteps: [
        `Найдём сторону <i>BC</i> = <i>BE</i> + <i>EC</i> = ${be} + ${ec} = ${bc}.`,
        `Так как <i>BC</i> ∥ <i>AD</i>, углы ∠<i>BEA</i> = ∠<i>EAD</i> (накрест лежащие) и ∠<i>BAE</i> = ∠<i>EAD</i> (биссектриса). Значит, ∠<i>BAE</i> = ∠<i>BEA</i>, и △<i>ABE</i> равнобедренный: <i>AB</i> = <i>BE</i> = ${be}.`,
        `Площадь параллелограмма равна произведению смежных сторон на синус угла между ними:<br><i>S</i> = <i>AB</i> · <i>BC</i> · sin ${angleB}° = ${be} · ${bc} · ${fracHtml(1, 2)} = <strong>${area}</strong>.`
      ]
    };
  }

  // =========================================================================
  // КАТЕГОРИЯ 3: ОКРУЖНОСТИ И ТЕОРЕМА СИНУСОВ (circles)
  // =========================================================================

  // 13. Окружность с диаметром BH (высотой прямоугольного △ABC) (№1 из PDF)
  function genCircleDiameterHeightChord() {
    const bh = randInt(8, 36);

    // Строим точный прямоугольный треугольник ABC с ∠B = 90° и высотой BH на горизонтальную AC
    const ax = 48, ay = 166;
    const cx = 292, cy = 166;
    const hx = 132, hy = 166;
    const bhPx = Math.sqrt((hx - ax) * (cx - hx)); // ~ 115.9
    const bx = hx, by = ay - bhPx;

    const ox = (bx + hx) / 2;
    const oy = (by + hy) / 2;
    const rPx = bhPx / 2;

    const pPt = projectPointToSegment(hx, hy, ax, ay, bx, by);
    const kPt = projectPointToSegment(hx, hy, cx, cy, bx, by);

    const svg = wrapSvg(`
      <polygon points="${ax},${ay} ${cx},${cy} ${bx.toFixed(1)},${by.toFixed(1)}" fill="${C.fillSoft}" stroke="${C.stroke}" stroke-width="2.3" stroke-linejoin="round"/>
      <circle cx="${ox.toFixed(1)}" cy="${oy.toFixed(1)}" r="${rPx.toFixed(1)}" fill="rgba(183,70,78,0.06)" stroke="${C.stroke}" stroke-width="2"/>
      <line x1="${bx.toFixed(1)}" y1="${by.toFixed(1)}" x2="${hx}" y2="${hy}" stroke="${C.stroke}" stroke-width="1.9" stroke-dasharray="4 3"/>
      <line x1="${pPt.x.toFixed(1)}" y1="${pPt.y.toFixed(1)}" x2="${kPt.x.toFixed(1)}" y2="${kPt.y.toFixed(1)}" stroke="${C.accent}" stroke-width="2.4"/>
      ${svgRightAngle(hx, hy, 1, -1, 9)}
      <circle cx="${pPt.x.toFixed(1)}" cy="${pPt.y.toFixed(1)}" r="3.4" fill="${C.accent}"/>
      <circle cx="${kPt.x.toFixed(1)}" cy="${kPt.y.toFixed(1)}" r="3.4" fill="${C.accent}"/>
      ${svgLabel(ax - 10, ay + 6, 'A', { anchor: 'end' })}
      ${svgLabel(bx, by - 10, 'B')}
      ${svgLabel(cx + 10, cy + 6, 'C', { anchor: 'start' })}
      ${svgLabel(hx, hy + 16, 'H')}
      ${svgLabel(pPt.x - 12, pPt.y - 4, 'P', { anchor: 'end', fill: C.accent })}
      ${svgLabel(kPt.x + 12, kPt.y - 4, 'K', { anchor: 'start', fill: C.accent })}
    `, 340, 200);

    return {
      id: 'oge23_circ_diam_bh_' + Date.now() + '_' + randInt(100, 999),
      category: 'circles',
      catName: 'Окружность на высоте прямоугольного △',
      promptText: DEFAULT_PROMPT,
      questionHtml: `
        <div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">
          Точка <i>H</i> является основанием высоты <i>BH</i>, проведённой из вершины прямого угла <i>B</i> прямоугольного треугольника <i>ABC</i>. Окружность с диаметром <i>BH</i> пересекает стороны <i>AB</i> и <i>CB</i> в точках <i>P</i> и <i>K</i> соответственно. Найдите <i>PK</i>, если <i>BH</i> = <strong>${bh}</strong>.
        </div>
        ${svg}
      `.trim(),
      answer: bh,
      displayAnswer: `${bh}`,
      canonicalAnswerStr: `${bh}`,
      criteriaInfo: makeCriteria(),
      mistakeHint: 'Вписанный угол ∠PBK = ∠ABC = 90°, поэтому хорда PK, на которую он опирается, является диаметром окружности!',
      solutionSteps: [
        `По условию треугольник <i>ABC</i> прямоугольный с прямым углом <i>B</i>, значит вписанный в окружность угол ∠<i>PBK</i> = 90°.`,
        `Прямой вписанный угол всегда опирается на диаметр окружности. Следовательно, отрезок <i>PK</i> является диаметром данной окружности.`,
        `Все диаметры одной окружности равны, а по условию диаметр равен <i>BH</i> = ${bh}. Значит, <i>PK</i> = <i>BH</i> = <strong>${bh}</strong>.`
      ]
    };
  }

  // 14. Угол ACO с касательной CA и дугой AD (№3, 16, 22 из PDF)
  function genCircleTangentArcAngle() {
    const arc = pickRandom([98, 100, 104, 108, 110, 114, 118, 120, 124, 128, 130, 134, 138, 140, 144, 148, 152]);
    const aoc = 180 - arc;
    const aco = arc - 90;

    // Чертёж: окружность с центром O, горизонтальный диаметр D-O-C_edge, точка C правее, касательная CA
    const ox = 128, oy = 104, r = 56;
    // Для наглядности фиксируем аккуратный угол для A (около 48° от оси Ox к C)
    const theta = 48 * Math.PI / 180;
    const ax = ox + r * Math.cos(theta);
    const ay = oy - r * Math.sin(theta);
    const cx = ox + r / Math.cos(theta);
    const cy = oy;
    const dx = ox - r;
    const dy = oy;

    // Точка на продолжении CA чуть за A (для красивого луча)
    const dirX = ax - cx, dirY = ay - cy;
    const dirLen = Math.hypot(dirX, dirY);
    const extX = ax + (dirX / dirLen) * 34;
    const extY = ay + (dirY / dirLen) * 34;

    const svg = wrapSvg(`
      <circle cx="${ox}" cy="${oy}" r="${r}" fill="${C.fillSoft}" stroke="${C.stroke}" stroke-width="2.2"/>
      <line x1="${dx - 16}" y1="${oy}" x2="${cx + 16}" y2="${cy}" stroke="${C.stroke}" stroke-width="2"/>
      <line x1="${cx}" y1="${cy}" x2="${extX.toFixed(1)}" y2="${extY.toFixed(1)}" stroke="${C.accent}" stroke-width="2.2"/>
      <line x1="${ox}" y1="${oy}" x2="${ax.toFixed(1)}" y2="${ay.toFixed(1)}" stroke="${C.stroke}" stroke-width="1.8" stroke-dasharray="4 3"/>
      <circle cx="${ox}" cy="${oy}" r="3.4" fill="${C.ink}"/>
      <circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="3.2" fill="${C.accent}"/>
      ${svgLabel(dx - 8, dy + 16, 'D')}
      ${svgLabel(ox, oy + 16, 'O')}
      ${svgLabel(cx + 8, cy + 16, 'C')}
      ${svgLabel(ax + 6, ay - 12, 'A', { fill: C.accent })}
    `, 300, 190);

    return {
      id: 'oge23_circ_tang_arc_' + Date.now() + '_' + randInt(100, 999),
      category: 'circles',
      catName: 'Касательная к окружности и градусная мера дуги',
      promptText: DEFAULT_PROMPT,
      questionHtml: `
        <div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">
          Найдите угол <i>ACO</i>, если его сторона <i>CA</i> касается окружности, <i>O</i> — центр окружности, а дуга <i>AD</i> окружности, заключённая внутри этого угла, равна <strong>${arc}°</strong>. Ответ дайте в градусах.
        </div>
        ${svg}
      `.trim(),
      answer: aco,
      displayAnswer: `${aco}`,
      canonicalAnswerStr: `${aco}`,
      criteriaInfo: makeCriteria(),
      mistakeHint: 'Проведите радиус OA в точку касания: OA ⊥ AC (∠OAC = 90°). Смежный центральный угол ∠AOC = 180° − дуга AD.',
      solutionSteps: [
        `Проведём радиус <i>OA</i> в точку касания <i>A</i>. По свойству касательной <i>OA</i> ⊥ <i>AC</i>, то есть ∠<i>OAC</i> = 90°.`,
        `Центральный угол <i>AOD</i> равен градусной мере дуги <i>AD</i>, на которую он опирается: ∠<i>AOD</i> = ${arc}°.`,
        `Угол <i>AOC</i> смежен с углом <i>AOD</i>: ∠<i>AOC</i> = 180° − ${arc}° = ${aoc}°.`,
        `В прямоугольном △<i>OAC</i> сумма острых углов равна 90°, поэтому:<br>∠<i>ACO</i> = 90° − ∠<i>AOC</i> = 90° − ${aoc}° = <strong>${aco}°</strong>.`
      ]
    };
  }

  // 15. Теорема синусов: радиус описанной окружности / сторона BC (№4, 8, 12 из PDF)
  function genSineTheoremCircle() {
    const mode = pickRandom(['find_r_45', 'find_r_60', 'find_bc_30']);

    const cx = 160, cy = 100, r = 68;
    const ax = cx - 42, ay = cy - 53;
    const bx = cx - 56, by = cy + 39;
    const cpx = cx + 62, cpy = cy + 28;

    const svg = wrapSvg(`
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="${C.fillSoft}" stroke="${C.stroke}" stroke-width="2"/>
      <polygon points="${ax},${ay} ${bx},${by} ${cpx},${cpy}" fill="rgba(38,63,97,0.05)" stroke="${C.stroke}" stroke-width="2.3" stroke-linejoin="round"/>
      <circle cx="${cx}" cy="${cy}" r="3.4" fill="${C.accent}"/>
      ${svgLabel(ax - 8, ay - 8, 'A', { anchor: 'end' })}
      ${svgLabel(bx - 10, by + 10, 'B', { anchor: 'end' })}
      ${svgLabel(cpx + 10, cpy + 10, 'C', { anchor: 'start' })}
      ${svgLabel(cx + 10, cy - 4, 'O', { fill: C.accent })}
    `, 320, 195);

    if (mode === 'find_r_45') {
      const bAngle = randInt(52, 82);
      const cAngle = 135 - bAngle; // тогда ∠A = 45°
      const rad = randInt(2, 12);
      const bcHtml = `${rad}${sqrtHtml(2)}`;

      return {
        id: 'oge23_circ_sin45_' + Date.now() + '_' + randInt(100, 999),
        category: 'circles',
        catName: 'Теорема синусов (поиск радиуса R)',
        promptText: DEFAULT_PROMPT,
        questionHtml: `
          <div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">
            В треугольнике <i>ABC</i> угол <i>B</i> равен <strong>${bAngle}°</strong>, угол <i>C</i> равен <strong>${cAngle}°</strong>, <i>BC</i> = <strong>${bcHtml}</strong>. Найдите радиус описанной около этого треугольника окружности.
          </div>
          ${svg}
        `.trim(),
        answer: rad,
        displayAnswer: `${rad}`,
        canonicalAnswerStr: `${rad}`,
        criteriaInfo: makeCriteria(),
        mistakeHint: 'Найдите ∠A = 180° − ∠B − ∠C = 45°. По теореме синусов BC / sin A = 2R — не забудьте разделить на 2, чтобы получить R!',
        solutionSteps: [
          `Найдём угол <i>A</i> треугольника <i>ABC</i>:<br>∠<i>A</i> = 180° − ∠<i>B</i> − ∠<i>C</i> = 180° − ${bAngle}° − ${cAngle}° = 45°.`,
          `По следствию из теоремы синусов отношение стороны треугольника к синусу противолежащего угла равно удвоенному радиусу описанной окружности:<br>${fracHtml('<i>BC</i>', 'sin <i>A</i>')} = 2<i>R</i>.`,
          `Подставим значения: 2<i>R</i> = ${fracHtml(bcHtml, 'sin 45°')} = ${fracHtml(bcHtml, `${fracHtml('√2', 2)}`)} = ${2 * rad} &ensp;⟹&ensp; <i>R</i> = <strong>${rad}</strong>.`
        ]
      };
    }

    if (mode === 'find_r_60') {
      const bAngle = randInt(44, 74);
      const cAngle = 120 - bAngle; // тогда ∠A = 60°
      const rad = randInt(2, 12);
      const bcHtml = `${rad}${sqrtHtml(3)}`;

      return {
        id: 'oge23_circ_sin60_' + Date.now() + '_' + randInt(100, 999),
        category: 'circles',
        catName: 'Теорема синусов (поиск радиуса R)',
        promptText: DEFAULT_PROMPT,
        questionHtml: `
          <div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">
            В треугольнике <i>ABC</i> угол <i>B</i> равен <strong>${bAngle}°</strong>, угол <i>C</i> равен <strong>${cAngle}°</strong>, <i>BC</i> = <strong>${bcHtml}</strong>. Найдите радиус описанной около этого треугольника окружности.
          </div>
          ${svg}
        `.trim(),
        answer: rad,
        displayAnswer: `${rad}`,
        canonicalAnswerStr: `${rad}`,
        criteriaInfo: makeCriteria(),
        mistakeHint: 'Найдите ∠A = 180° − ∠B − ∠C = 60°. По теореме синусов BC / sin 60° = 2R, где sin 60° = √3 / 2.',
        solutionSteps: [
          `Найдём угол <i>A</i> треугольника <i>ABC</i>:<br>∠<i>A</i> = 180° − ∠<i>B</i> − ∠<i>C</i> = 180° − ${bAngle}° − ${cAngle}° = 60°.`,
          `По теореме синусов для треугольника <i>ABC</i>:<br>${fracHtml('<i>BC</i>', 'sin <i>A</i>')} = 2<i>R</i>.`,
          `Подставим данные: 2<i>R</i> = ${fracHtml(bcHtml, 'sin 60°')} = ${fracHtml(bcHtml, `${fracHtml('√3', 2)}`)} = ${2 * rad} &ensp;⟹&ensp; <i>R</i> = <strong>${rad}</strong>.`
        ]
      };
    }

    // find_bc_30 (как №12 из PDF)
    const bAngle = randInt(58, 86);
    const cAngle = 150 - bAngle; // ∠A = 30°
    const rad = randInt(6, 26);

    return {
      id: 'oge23_circ_sin30_' + Date.now() + '_' + randInt(100, 999),
      category: 'circles',
      catName: 'Теорема синусов (поиск стороны BC)',
      promptText: DEFAULT_PROMPT,
      questionHtml: `
        <div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">
          Углы <i>B</i> и <i>C</i> треугольника <i>ABC</i> равны соответственно <strong>${bAngle}°</strong> и <strong>${cAngle}°</strong>. Найдите <i>BC</i>, если радиус окружности, описанной около треугольника <i>ABC</i>, равен <strong>${rad}</strong>.
        </div>
        ${svg}
      `.trim(),
      answer: rad,
      displayAnswer: `${rad}`,
      canonicalAnswerStr: `${rad}`,
      criteriaInfo: makeCriteria(),
      mistakeHint: 'Угол A = 180° − ∠B − ∠C = 30°. По теореме синусов BC = 2R · sin 30°.',
      solutionSteps: [
        `Найдём третий угол треугольника <i>ABC</i>:<br>∠<i>A</i> = 180° − ${bAngle}° − ${cAngle}° = 30°.`,
        `По теореме синусов: ${fracHtml('<i>BC</i>', 'sin <i>A</i>')} = 2<i>R</i> &ensp;⟹&ensp; <i>BC</i> = 2<i>R</i> · sin 30°.`,
        `Так как sin 30° = ${fracHtml(1, 2)}, получаем: <i>BC</i> = 2 · ${rad} · ${fracHtml(1, 2)} = <strong>${rad}</strong>.`
      ]
    };
  }

  // =========================================================================
  // ГЛАВНЫЙ ПУЛ И ГЕНЕРАТОР
  // =========================================================================

  const GENERATORS = {
    triangles: [
      genAngleHeightBisector,
      genParallelLineTriangle,
      genRightTriangleMedian,
      genRightTriangleHeightLeg,
      genParallelSegmentsHourglass
    ],
    quadrilaterals: [
      genRhombusHeightSplit,
      genTrapezoidAngles45_150,
      genRhombusDiagDistanceAngles,
      genTrapezoidBisectors,
      genIsoscelesTrapezoidArea,
      genParallelogramBisectorPerimeter,
      genParallelogramBisectorArea
    ],
    circles: [
      genCircleDiameterHeightChord,
      genCircleTangentArcAngle,
      genSineTheoremCircle
    ]
  };

  function generateTask(category = 'mixed_all') {
    const cat = String(category || 'mixed_all').trim();
    if (GENERATORS[cat]) {
      return pickRandom(GENERATORS[cat])();
    }
    const allGens = [
      ...GENERATORS.triangles,
      ...GENERATORS.quadrilaterals,
      ...GENERATORS.circles
    ];
    return pickRandom(allGens)();
  }

  // =========================================================================
  // ПРОВЕРКА ОТВЕТА И ДИАГНОСТИКА ОШИБОК
  // =========================================================================

  function normalizeRadicalStr(s) {
    let str = String(s || '').trim().toLowerCase();
    str = str.replace(/−|—/g, '-')
      .replace(/°/g, '')
      .replace(/\s+/g, '')
      .replace(/\*/g, '')
      .replace(/,/g, '.')
      .replace(/sqrt\(([^)]+)\)/g, '√$1')
      .replace(/√\(([^)]+)\)/g, '√$1');
    return str;
  }

  function parseMultiNumbers(s) {
    const cleaned = String(s || '')
      .replace(/°/g, '')
      .replace(/−|—/g, '-')
      .replace(/;/g, ' ')
      .replace(/и/gi, ' ')
      .trim();
    // Разбиваем по пробелам или запятой-разделителю (если запятая не десятичная, либо оба элемента целые)
    let parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length === 1 && cleaned.includes(',')) {
      const commaParts = cleaned.split(',').map(p => p.trim()).filter(Boolean);
      if (commaParts.length >= 2 && commaParts.every(p => /^-?\d+$/.test(p))) {
        parts = commaParts;
      }
    }
    const nums = parts.map(p => Number(p.replace(',', '.')));
    if (nums.length > 0 && nums.every(n => !Number.isNaN(n) && Number.isFinite(n))) {
      return nums;
    }
    return null;
  }

  function checkAnswer(userRaw, taskOrAnswer) {
    const isTaskObj = taskOrAnswer && typeof taskOrAnswer === 'object';
    const expectedRaw = isTaskObj
      ? (taskOrAnswer.canonicalAnswerStr || taskOrAnswer.answer || taskOrAnswer.displayAnswer)
      : taskOrAnswer;

    const strUser = String(userRaw !== undefined && userRaw !== null ? userRaw : '').trim();
    if (!strUser) {
      return { isCorrect: false, message: 'Пожалуйста, введите ответ перед проверкой.' };
    }

    // 1. Проверка списка явно допустимых ответов
    if (isTaskObj && Array.isArray(taskOrAnswer.acceptedAnswers)) {
      const nu = normalizeRadicalStr(strUser);
      const matchedAcc = taskOrAnswer.acceptedAnswers.some(acc => normalizeRadicalStr(acc) === nu);
      if (matchedAcc) {
        return {
          isCorrect: true,
          message: 'Верно! Отличная работа по критериям Задания №23 ОГЭ (+5 XP).'
        };
      }
    }

    const expStr = String(expectedRaw !== undefined && expectedRaw !== null ? expectedRaw : '').trim();

    // 2. Если ответ с радикалом (например 16√2)
    if (expStr.includes('√')) {
      const nu = normalizeRadicalStr(strUser);
      const ne = normalizeRadicalStr(expStr);
      const ok = nu === ne;
      return {
        isCorrect: ok,
        message: ok
          ? 'Верно! Точное значение с корнем записано правильно (+5 XP).'
          : (isTaskObj && taskOrAnswer.mistakeHint) || 'Неверно. Проверьте расчёты и не забудьте знак корня √ (например: 16√2).'
      };
    }

    // 3. Если ответ содержит несколько чисел (например 60; 120)
    const expMulti = parseMultiNumbers(expStr);
    if (expMulti && expMulti.length >= 2) {
      const userMulti = parseMultiNumbers(strUser);
      if (!userMulti || userMulti.length !== expMulti.length) {
        return {
          isCorrect: false,
          message: (isTaskObj && taskOrAnswer.mistakeHint) || `Ожидалось ${expMulti.length} значения (через «;», например: ${expStr}).`
        };
      }
      const sExp = expMulti.slice().sort((a, b) => a - b);
      const sUser = userMulti.slice().sort((a, b) => a - b);
      const ok = sExp.every((val, i) => Math.abs(val - sUser[i]) < 1e-4);
      return {
        isCorrect: ok,
        message: ok
          ? 'Верно! Оба угла найдены совершенно точно (+5 XP).'
          : (isTaskObj && taskOrAnswer.mistakeHint) || 'Неверные значения. Проверьте вычисления и запишите углы через точку с запятой.'
      };
    }

    // 4. Обычный числовой ответ
    const numUser = Number(strUser.replace(/°/g, '').replace(/\s+/g, '').replace(/−|—/g, '-').replace(',', '.'));
    const numExp = Number(expStr.replace(/°/g, '').replace(/\s+/g, '').replace(/−|—/g, '-').replace(',', '.'));

    if (!Number.isNaN(numUser) && !Number.isNaN(numExp) && Math.abs(numUser - numExp) < 1e-4) {
      return {
        isCorrect: true,
        message: 'Верно! Итоговый ответ полностью совпадает (+5 XP).'
      };
    }

    return {
      isCorrect: false,
      message: (isTaskObj && taskOrAnswer.mistakeHint) || 'Пока неверно. Проверьте чертёж, примените нужную теорему и пересчитайте.'
    };
  }

  return {
    generateTask,
    checkAnswer,
    GENERATORS,
    formatNum
  };
}));
