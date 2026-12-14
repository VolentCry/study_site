/**
 * Тренажёр по геометрии · 7 класс
 * «Три признака равенства треугольников (СУС, УСУ, ССС)»
 *
 * Содержит генераторы задач с параметрическими SVG-чертежами
 * (штрихи равных сторон, дуги равных углов, общая сторона, вертикальные углы),
 * пошаговые решения и поддержку конструктора ДЗ.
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

  /* =========================================================================
   * SVG ПОМОЩНИКИ ДЛЯ ЧЕРТЕЖЕЙ ТРЕУГОЛЬНИКОВ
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
      const r = 16 + i * 4.5;
      const sx = vx + r * Math.cos(a1);
      const sy = vy + r * Math.sin(a1);
      const ex = vx + r * Math.cos(a1 + diff);
      const ey = vy + r * Math.sin(a1 + diff);
      const largeArc = diff > Math.PI ? 1 : 0;
      out += `<path d="M ${sx.toFixed(1)} ${sy.toFixed(1)} A ${r} ${r} 0 ${largeArc} 1 ${ex.toFixed(1)} ${ey.toFixed(1)}" fill="none" stroke="${color}" stroke-width="1.8"/>`;
    }
    return out;
  }

  function wrapSvg(inner, w = 380, h = 195) {
    return `
      <div class="tc-svg-wrap" style="display:flex; justify-content:center; margin:14px 0 4px;">
        <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="max-width:100%; height:auto; border-radius:12px;">
          <rect x="0" y="0" width="${w}" height="${h}" rx="12" fill="var(--stage-bg, #f8f6f0)" stroke="var(--line, rgba(38,63,97,0.18))" stroke-width="1"/>
          ${inner}
        </svg>
      </div>
    `.trim();
  }

  /**
   * Рисует два отдельных треугольника ABC и A1B1C1 с отметками равных сторон и углов.
   * ticks1 / ticks2: { ab, bc, ac } (0, 1, 2, 3)
   * arcs1 / arcs2: { a, b, c } (0, 1, 2)
   */
  function svgTwoTriangles(opts = {}) {
    const t1 = opts.ticks1 || {};
    const t2 = opts.ticks2 || {};
    const a1 = opts.arcs1 || {};
    const a2 = opts.arcs2 || {};
    const labels1 = opts.labels1 || ['A', 'B', 'C'];
    const labels2 = opts.labels2 || ['A₁', 'B₁', 'C₁'];

    const A = [35, 152], B = [95, 42], C = [165, 152];
    const D = [215, 152], E = [275, 42], F = [345, 152];

    const cBlue = 'var(--indigo, #263f61)';
    const cRed = 'var(--vermilion, #b7464e)';
    const cInk = 'var(--ink, #202a3a)';

    const inner = `
      <polygon points="${A[0]},${A[1]} ${B[0]},${B[1]} ${C[0]},${C[1]}" fill="rgba(38,63,97,0.07)" stroke="${cBlue}" stroke-width="2.2" stroke-linejoin="round"/>
      <polygon points="${D[0]},${D[1]} ${E[0]},${E[1]} ${F[0]},${F[1]}" fill="rgba(183,70,78,0.07)" stroke="${cRed}" stroke-width="2.2" stroke-linejoin="round"/>

      ${drawTick(A[0], A[1], B[0], B[1], t1.ab || 0, cBlue)}
      ${drawTick(B[0], B[1], C[0], C[1], t1.bc || 0, cBlue)}
      ${drawTick(A[0], A[1], C[0], C[1], t1.ac || 0, cBlue)}

      ${drawTick(D[0], D[1], E[0], E[1], t2.ab || 0, cRed)}
      ${drawTick(E[0], E[1], F[0], F[1], t2.bc || 0, cRed)}
      ${drawTick(D[0], D[1], F[0], F[1], t2.ac || 0, cRed)}

      ${drawAngleArc(A[0], A[1], B[0], B[1], C[0], C[1], a1.a || 0, cRed)}
      ${drawAngleArc(B[0], B[1], A[0], A[1], C[0], C[1], a1.b || 0, cRed)}
      ${drawAngleArc(C[0], C[1], A[0], A[1], B[0], B[1], a1.c || 0, cRed)}

      ${drawAngleArc(D[0], D[1], E[0], E[1], F[0], F[1], a2.a || 0, cBlue)}
      ${drawAngleArc(E[0], E[1], D[0], D[1], F[0], F[1], a2.b || 0, cBlue)}
      ${drawAngleArc(F[0], F[1], D[0], D[1], E[0], E[1], a2.c || 0, cBlue)}

      <text x="${A[0] - 12}" y="${A[1] + 15}" fill="${cInk}" font-family="Onest, sans-serif" font-size="13" font-weight="800">${labels1[0]}</text>
      <text x="${B[0]}" y="${B[1] - 10}" fill="${cInk}" font-family="Onest, sans-serif" font-size="13" font-weight="800" text-anchor="middle">${labels1[1]}</text>
      <text x="${C[0] + 8}" y="${C[1] + 15}" fill="${cInk}" font-family="Onest, sans-serif" font-size="13" font-weight="800">${labels1[2]}</text>

      <text x="${D[0] - 12}" y="${D[1] + 15}" fill="${cInk}" font-family="Onest, sans-serif" font-size="13" font-weight="800">${labels2[0]}</text>
      <text x="${E[0]}" y="${E[1] - 10}" fill="${cInk}" font-family="Onest, sans-serif" font-size="13" font-weight="800" text-anchor="middle">${labels2[1]}</text>
      <text x="${F[0] + 8}" y="${F[1] + 15}" fill="${cInk}" font-family="Onest, sans-serif" font-size="13" font-weight="800">${labels2[2]}</text>
    `;
    return wrapSvg(inner, 380, 190);
  }

  /**
   * Рисует фигуру «бабочка / песочные часы» (два треугольника AOB и COD с вертикальным углом O).
   */
  function svgBowtie(opts = {}) {
    const A = [65, 42], B = [65, 152], O = [190, 97], C = [315, 42], D = [315, 152];
    const cBlue = 'var(--indigo, #263f61)';
    const cRed = 'var(--vermilion, #b7464e)';
    const cInk = 'var(--ink, #202a3a)';

    const inner = `
      <polygon points="${A[0]},${A[1]} ${B[0]},${B[1]} ${O[0]},${O[1]}" fill="rgba(38,63,97,0.08)" stroke="${cBlue}" stroke-width="2.2" stroke-linejoin="round"/>
      <polygon points="${C[0]},${C[1]} ${D[0]},${D[1]} ${O[0]},${O[1]}" fill="rgba(183,70,78,0.08)" stroke="${cRed}" stroke-width="2.2" stroke-linejoin="round"/>

      ${drawTick(A[0], A[1], O[0], O[1], opts.ao || 0, cBlue)}
      ${drawTick(O[0], O[1], D[0], D[1], opts.od || 0, cRed)}
      ${drawTick(B[0], B[1], O[0], O[1], opts.bo || 0, cBlue)}
      ${drawTick(O[0], O[1], C[0], C[1], opts.oc || 0, cRed)}
      ${drawTick(A[0], A[1], B[0], B[1], opts.ab || 0, cBlue)}
      ${drawTick(C[0], C[1], D[0], D[1], opts.cd || 0, cRed)}

      ${drawAngleArc(O[0], O[1], A[0], A[1], B[0], B[1], opts.oLeft || 1, cRed)}
      ${drawAngleArc(O[0], O[1], C[0], C[1], D[0], D[1], opts.oRight || 1, cRed)}
      ${drawAngleArc(A[0], A[1], B[0], B[1], O[0], O[1], opts.angA || 0, cBlue)}
      ${drawAngleArc(D[0], D[1], C[0], C[1], O[0], O[1], opts.angD || 0, cBlue)}

      <text x="${A[0] - 14}" y="${A[1] - 4}" fill="${cInk}" font-family="Onest, sans-serif" font-size="13" font-weight="800">A</text>
      <text x="${B[0] - 14}" y="${B[1] + 14}" fill="${cInk}" font-family="Onest, sans-serif" font-size="13" font-weight="800">B</text>
      <text x="${O[0]}" y="${O[1] - 16}" fill="${cInk}" font-family="Onest, sans-serif" font-size="13" font-weight="800" text-anchor="middle">O</text>
      <text x="${C[0] + 8}" y="${C[1] - 4}" fill="${cInk}" font-family="Onest, sans-serif" font-size="13" font-weight="800">C</text>
      <text x="${D[0] + 8}" y="${D[1] + 14}" fill="${cInk}" font-family="Onest, sans-serif" font-size="13" font-weight="800">D</text>
    `;
    return wrapSvg(inner, 380, 190);
  }

  /**
   * Рисует два треугольника с общей стороной AC (четырёхугольник ABCD с диагональю AC).
   */
  function svgSharedSide(opts = {}) {
    const A = [65, 100], C = [315, 100], B = [180, 32], D = [200, 168];
    const cBlue = 'var(--indigo, #263f61)';
    const cRed = 'var(--vermilion, #b7464e)';
    const cInk = 'var(--ink, #202a3a)';

    const inner = `
      <polygon points="${A[0]},${A[1]} ${B[0]},${B[1]} ${C[0]},${C[1]}" fill="rgba(38,63,97,0.08)" stroke="${cBlue}" stroke-width="2.2" stroke-linejoin="round"/>
      <polygon points="${A[0]},${A[1]} ${D[0]},${D[1]} ${C[0]},${C[1]}" fill="rgba(183,70,78,0.08)" stroke="${cRed}" stroke-width="2.2" stroke-linejoin="round"/>
      <line x1="${A[0]}" y1="${A[1]}" x2="${C[0]}" y2="${C[1]}" stroke="${cInk}" stroke-width="2.6"/>

      ${drawTick(A[0], A[1], B[0], B[1], opts.ab || 0, cBlue)}
      ${drawTick(B[0], B[1], C[0], C[1], opts.bc || 0, cBlue)}
      ${drawTick(A[0], A[1], D[0], D[1], opts.ad || 0, cRed)}
      ${drawTick(D[0], D[1], C[0], C[1], opts.dc || 0, cRed)}

      ${drawAngleArc(A[0], A[1], B[0], B[1], C[0], C[1], opts.angBAC || 0, cRed)}
      ${drawAngleArc(A[0], A[1], C[0], C[1], D[0], D[1], opts.angDAC || 0, cBlue)}
      ${drawAngleArc(C[0], C[1], A[0], A[1], B[0], B[1], opts.angBCA || 0, cRed)}
      ${drawAngleArc(C[0], C[1], A[0], A[1], D[0], D[1], opts.angDCA || 0, cBlue)}

      <text x="${A[0] - 16}" y="${A[1] + 4}" fill="${cInk}" font-family="Onest, sans-serif" font-size="13" font-weight="800">A</text>
      <text x="${B[0]}" y="${B[1] - 10}" fill="${cInk}" font-family="Onest, sans-serif" font-size="13" font-weight="800" text-anchor="middle">B</text>
      <text x="${C[0] + 10}" y="${C[1] + 4}" fill="${cInk}" font-family="Onest, sans-serif" font-size="13" font-weight="800">C</text>
      <text x="${D[0]}" y="${D[1] + 18}" fill="${cInk}" font-family="Onest, sans-serif" font-size="13" font-weight="800" text-anchor="middle">D</text>
    `;
    return wrapSvg(inner, 380, 195);
  }

  function makeChoiceTask({ category, catName, prompt, questionText, svgHtml = '', options, correctIndex, hint, solutionSteps }) {
    const questionHtml = svgHtml ? `${questionText}${svgHtml}` : questionText;
    return {
      category,
      catName,
      prompt,
      questionText,
      questionHtml,
      svgHtml,
      options: options.map(o => typeof o === 'string' ? { text: o, html: o } : o),
      correctOptionIndex: correctIndex,
      answer: options[correctIndex]?.text ?? options[correctIndex],
      displayAnswer: options[correctIndex]?.text ?? options[correctIndex],
      forceChoice: true,
      hint,
      solutionSteps
    };
  }

  function makeNumericTask({ category, catName, prompt, questionText, svgHtml = '', answerNum, unitSuffix = '', hint, solutionSteps }) {
    const distractors = new Set([answerNum]);
    const offsets = [-8, -5, -4, -3, -2, 2, 3, 4, 5, 8, 10, -10];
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
   * 1. ПЕРВЫЙ ПРИЗНАК (СУС: две стороны и угол между ними)
   * ========================================================================= */

  function genSasIdentify() {
    const variant = pickRandom(['valid_base', 'valid_bowtie', 'trap_not_between']);
    if (variant === 'valid_base') {
      const svgHtml = svgTwoTriangles({
        ticks1: { ab: 1, ac: 2 },
        ticks2: { ab: 1, ac: 2 },
        arcs1: { a: 1 },
        arcs2: { a: 1 }
      });
      const opts = shuffle([
        'По 1-му признаку (две стороны и угол между ними)',
        'По 2-му признаку (сторона и два прилежащих угла)',
        'По 3-му признаку (по трём сторонам)',
        'Данных недостаточно'
      ]);
      const ans = 'По 1-му признаку (две стороны и угол между ними)';
      return makeChoiceTask({
        category: 'sas',
        catName: '1-й признак (СУС)',
        prompt: 'Определите, равны ли треугольники и по какому признаку:',
        questionText: 'На рисунке <strong>AB = A₁B₁</strong>, <strong>AC = A₁C₁</strong> и <strong>∠A = ∠A₁</strong>.',
        svgHtml,
        options: opts,
        correctIndex: opts.indexOf(ans),
        hint: 'Проверьте, где расположен равный угол по отношению к равным сторонам.',
        solutionSteps: [
          'У треугольников равны две пары сторон: AB = A₁B₁ и AC = A₁C₁.',
          'Углы A и A₁ заключены как раз между этими сторонами.',
          'Следовательно, треугольники равны <strong>по 1-му признаку (СУС)</strong>.'
        ]
      });
    }

    if (variant === 'valid_bowtie') {
      const svgHtml = svgBowtie({ ao: 1, od: 1, bo: 2, oc: 2, oLeft: 1, oRight: 1 });
      const opts = shuffle([
        'По 1-му признаку (СУС)',
        'По 2-му признаку (УСУ)',
        'По 3-му признаку (ССС)',
        'Треугольники не равны'
      ]);
      const ans = 'По 1-му признаку (СУС)';
      return makeChoiceTask({
        category: 'sas',
        catName: '1-й признак (вертикальные углы)',
        prompt: 'По какому признаку равны треугольники AOB и DOC?',
        questionText: 'Отрезки AD и BC пересекаются в точке O так, что <strong>AO = OD</strong> и <strong>BO = OC</strong>.',
        svgHtml,
        options: opts,
        correctIndex: opts.indexOf(ans),
        hint: 'Вспомните свойство вертикальных углов при точке пересечения O.',
        solutionSteps: [
          'По условию AO = OD и BO = OC.',
          'Углы ∠AOB и ∠DOC — вертикальные, поэтому ∠AOB = ∠DOC.',
          'Две стороны и угол между ними равны → треугольники равны <strong>по 1-му признаку (СУС)</strong>.'
        ]
      });
    }

    // Ловушка: две стороны и угол НЕ между ними
    const svgHtml = svgTwoTriangles({
      ticks1: { ab: 1, bc: 2 },
      ticks2: { ab: 1, bc: 2 },
      arcs1: { a: 1 },
      arcs2: { a: 1 }
    });
    const opts = shuffle([
      'Нельзя утверждать: угол не между этими сторонами',
      'Равны по 1-му признаку (СУС)',
      'Равны по 2-му признаку (УСУ)',
      'Равны по 3-му признаку (ССС)'
    ]);
    const ans = 'Нельзя утверждать: угол не между этими сторонами';
    return makeChoiceTask({
      category: 'sas',
      catName: 'Ловушка 1-го признака',
      prompt: 'Можно ли утверждать, что треугольники равны?',
      questionText: 'Дано: <strong>AB = A₁B₁</strong>, <strong>BC = B₁C₁</strong> и <strong>∠A = ∠A₁</strong>.',
      svgHtml,
      options: opts,
      correctIndex: opts.indexOf(ans),
      hint: 'Для 1-го признака равенства угол обязательно должен лежать МЕЖДУ двумя равными сторонами!',
      solutionSteps: [
        'Стороны AB и BC образуют угол ∠B (а не ∠A).',
        'Угол ∠A не лежит между сторонами AB и BC.',
        'Поэтому <strong>утверждать равенство треугольников нельзя</strong> (ловушка ССУ).'
      ]
    });
  }

  function genSasMissingElement() {
    const pairs = [
      {
        s1: 'AB = A₁B₁', s2: 'AC = A₁C₁', need: '∠A = ∠A₁',
        wrongs: ['∠B = ∠B₁', '∠C = ∠C₁', '∠B = ∠C₁'],
        svg: svgTwoTriangles({ ticks1: { ab: 1, ac: 2 }, ticks2: { ab: 1, ac: 2 } })
      },
      {
        s1: 'AB = A₁B₁', s2: 'BC = B₁C₁', need: '∠B = ∠B₁',
        wrongs: ['∠A = ∠A₁', '∠C = ∠C₁', '∠A = ∠C₁'],
        svg: svgTwoTriangles({ ticks1: { ab: 1, bc: 2 }, ticks2: { ab: 1, bc: 2 } })
      },
      {
        s1: 'AC = A₁C₁', s2: 'BC = B₁C₁', need: '∠C = ∠C₁',
        wrongs: ['∠A = ∠A₁', '∠B = ∠B₁', '∠A = ∠B₁'],
        svg: svgTwoTriangles({ ticks1: { ac: 1, bc: 2 }, ticks2: { ac: 1, bc: 2 } })
      }
    ];
    const p = pickRandom(pairs);
    const opts = shuffle([p.need, ...p.wrongs]);

    return makeChoiceTask({
      category: 'sas',
      catName: '1-й признак (СУС)',
      prompt: 'Какого условия не хватает для равенства треугольников по 1-му признаку?',
      questionText: `Известно, что <strong>${p.s1}</strong> и <strong>${p.s2}</strong>.`,
      svgHtml: p.svg,
      options: opts,
      correctIndex: opts.indexOf(p.need),
      hint: 'Назовите угол, вершина которого является общей для двух данных сторон.',
      solutionSteps: [
        `Данные стороны (${p.s1.split('=')[0].trim()} и ${p.s2.split('=')[0].trim()}) сходятся в одной вершине.`,
        `Угол между ними: <strong>${p.need}</strong>.`
      ]
    });
  }

  /* =========================================================================
   * 2. ВТОРОЙ ПРИЗНАК (УСУ: сторона и два прилежащих к ней угла)
   * ========================================================================= */

  function genAsaIdentify() {
    const variant = pickRandom(['valid_base', 'valid_shared', 'trap_not_adjacent']);
    if (variant === 'valid_base') {
      const svgHtml = svgTwoTriangles({
        ticks1: { ac: 1 },
        ticks2: { ac: 1 },
        arcs1: { a: 1, c: 2 },
        arcs2: { a: 1, c: 2 }
      });
      const opts = shuffle([
        'По 2-му признаку (сторона и два прилежащих угла)',
        'По 1-му признаку (две стороны и угол между ними)',
        'По 3-му признаку (по трём сторонам)',
        'Данных недостаточно'
      ]);
      const ans = 'По 2-му признаку (сторона и два прилежащих угла)';
      return makeChoiceTask({
        category: 'asa',
        catName: '2-й признак (УСУ)',
        prompt: 'По какому признаку равны треугольники ABC и A₁B₁C₁?',
        questionText: 'На рисунке <strong>AC = A₁C₁</strong>, <strong>∠A = ∠A₁</strong> и <strong>∠C = ∠C₁</strong>.',
        svgHtml,
        options: opts,
        correctIndex: opts.indexOf(ans),
        hint: 'Посмотрите, прилежат ли оба равных угла к равной стороне AC.',
        solutionSteps: [
          'Стороны AC и A₁C₁ равны.',
          'Углы ∠A и ∠C прилежат к стороне AC (и соответственно ∠A₁, ∠C₁ к A₁C₁).',
          'Следовательно, треугольники равны <strong>по 2-му признаку (УСУ)</strong>.'
        ]
      });
    }

    if (variant === 'valid_shared') {
      const svgHtml = svgSharedSide({ angBAC: 1, angDAC: 1, angBCA: 2, angDCA: 2 });
      const opts = shuffle([
        'По 2-му признаку (УСУ), так как AC — общая сторона',
        'По 1-му признаку (СУС)',
        'По 3-му признаку (ССС)',
        'Треугольники не равны'
      ]);
      const ans = 'По 2-му признаку (УСУ), так как AC — общая сторона';
      return makeChoiceTask({
        category: 'asa',
        catName: '2-й признак (общая сторона)',
        prompt: 'Почему равны треугольники ABC и ADC?',
        questionText: 'В четырёхугольнике проведена диагональ AC так, что <strong>∠BAC = ∠DAC</strong> и <strong>∠BCA = ∠DCA</strong>.',
        svgHtml,
        options: opts,
        correctIndex: opts.indexOf(ans),
        hint: 'Какая сторона принадлежит сразу обоим треугольникам ABC и ADC?',
        solutionSteps: [
          'Сторона AC — общая для обоих треугольников.',
          'К ней прилежат равные пары углов: ∠BAC = ∠DAC и ∠BCA = ∠DCA.',
          'Треугольники равны <strong>по 2-му признаку (УСУ)</strong>.'
        ]
      });
    }

    // Ловушка: сторона AB и углы A и C (C не прилежит к AB)
    const svgHtml = svgTwoTriangles({
      ticks1: { ab: 1 },
      ticks2: { ab: 1 },
      arcs1: { a: 1, c: 2 },
      arcs2: { a: 1, c: 2 }
    });
    const opts = shuffle([
      'Не по 2-му признаку напрямую: ∠C не прилежит к AB',
      'По 1-му признаку (СУС)',
      'По 3-му признаку (ССС)',
      'По гипотенузе и катету'
    ]);
    // Примечание: в 7 классе 2-й признак требует именно ПРИЛЕЖАЩИХ углов (хотя через сумму углов 180° углы B тоже равны).
    // Чтобы не было двусмысленности, спрашиваем: какое условие нужно ДЛЯ 2-го признака (УСУ) без лишних выкладок:
    return makeChoiceTask({
      category: 'asa',
      catName: '2-й признак (УСУ)',
      prompt: 'Какой угол должен быть равен ∠B₁, чтобы применить 2-й признак со стороной AB = A₁B₁ и ∠A = ∠A₁?',
      questionText: 'Дано: <strong>AB = A₁B₁</strong> и <strong>∠A = ∠A₁</strong>. Какое условие дополнит набор до 2-го признака (УСУ)?',
      svgHtml: svgTwoTriangles({ ticks1: { ab: 1 }, ticks2: { ab: 1 }, arcs1: { a: 1 }, arcs2: { a: 1 } }),
      options: shuffle(['∠B = ∠B₁', '∠C = ∠C₁', 'BC = B₁C₁', 'AC = A₁C₁']),
      correctIndex: 0, // перезапишем ниже
      hint: 'К стороне AB прилежат два угла: ∠A и ∠B.',
      solutionSteps: [
        'К стороне AB прилежат углы ∠A и ∠B.',
        'Угол ∠A = ∠A₁ уже дан, значит не хватает <strong>∠B = ∠B₁</strong>.'
      ]
    });
  }

  function genAsaMissingElement() {
    const cases = [
      {
        given: 'BC = B₁C₁ и ∠B = ∠B₁',
        need: '∠C = ∠C₁',
        wrongs: ['∠A = ∠A₁', 'AB = A₁B₁', 'AC = A₁C₁'],
        svg: svgTwoTriangles({ ticks1: { bc: 1 }, ticks2: { bc: 1 }, arcs1: { b: 1 }, arcs2: { b: 1 } })
      },
      {
        given: 'AC = A₁C₁ и ∠C = ∠C₁',
        need: '∠A = ∠A₁',
        wrongs: ['∠B = ∠B₁', 'AB = A₁B₁', 'BC = B₁C₁'],
        svg: svgTwoTriangles({ ticks1: { ac: 1 }, ticks2: { ac: 1 }, arcs1: { c: 1 }, arcs2: { c: 1 } })
      }
    ];
    const c = pickRandom(cases);
    const opts = shuffle([c.need, ...c.wrongs]);
    return makeChoiceTask({
      category: 'asa',
      catName: '2-й признак (УСУ)',
      prompt: 'Какого условия не хватает для равенства треугольников по 2-му признаку (УСУ)?',
      questionText: `Известно, что <strong>${c.given}</strong>.`,
      svgHtml: c.svg,
      options: opts,
      correctIndex: opts.indexOf(c.need),
      hint: 'Выберите второй угол, который прилежит к заданной стороне.',
      solutionSteps: [
        `По 2-му признаку нужны сторона и два прилежащих к ней угла.`,
        `Недостающий прилежащий угол: <strong>${c.need}</strong>.`
      ]
    });
  }

  /* =========================================================================
   * 3. ТРЕТИЙ ПРИЗНАК (ССС: три стороны)
   * ========================================================================= */

  function genSssIdentify() {
    const useShared = Math.random() < 0.55;
    if (useShared) {
      const svgHtml = svgSharedSide({ ab: 1, ad: 1, bc: 2, dc: 2 });
      const opts = shuffle([
        'По 3-му признаку (ССС), так как AC — общая сторона',
        'По 1-му признаку (СУС)',
        'По 2-му признаку (УСУ)',
        'Данных недостаточно'
      ]);
      const ans = 'По 3-му признаку (ССС), так как AC — общая сторона';
      return makeChoiceTask({
        category: 'sss',
        catName: '3-й признак (ССС)',
        prompt: 'По какому признаку равны треугольники ABC и ADC?',
        questionText: 'В четырёхугольнике ABCD известно, что <strong>AB = AD</strong> и <strong>BC = DC</strong>. Проведена диагональ AC.',
        svgHtml,
        options: opts,
        correctIndex: opts.indexOf(ans),
        hint: 'У треугольников ABC и ADC есть третья, общая сторона.',
        solutionSteps: [
          'AB = AD и BC = DC по условию.',
          'Сторона AC — общая для обоих треугольников.',
          'Все три стороны равны → треугольники равны <strong>по 3-му признаку (ССС)</strong>.'
        ]
      });
    }

    const svgHtml = svgTwoTriangles({
      ticks1: { ab: 1, bc: 2, ac: 3 },
      ticks2: { ab: 1, bc: 2, ac: 3 }
    });
    const opts = shuffle([
      'По 3-му признаку (по трём сторонам)',
      'По 1-му признаку (две стороны и угол между ними)',
      'По 2-му признаку (сторона и два угла)',
      'Данных недостаточно'
    ]);
    const ans = 'По 3-му признаку (по трём сторонам)';
    return makeChoiceTask({
      category: 'sss',
      catName: '3-й признак (ССС)',
      prompt: 'По какому признаку равны треугольники на рисунке?',
      questionText: 'Известно, что <strong>AB = A₁B₁</strong>, <strong>BC = B₁C₁</strong> и <strong>AC = A₁C₁</strong>.',
      svgHtml,
      options: opts,
      correctIndex: opts.indexOf(ans),
      hint: 'Посчитайте, сколько пар равных сторон отмечено на чертеже.',
      solutionSteps: [
        'Три стороны одного треугольника соответственно равны трём сторонам другого.',
        'Это <strong>3-й признак равенства треугольников (ССС)</strong>.'
      ]
    });
  }

  function genSssMissingElement() {
    const svgHtml = svgTwoTriangles({
      ticks1: { ab: 1, bc: 2 },
      ticks2: { ab: 1, bc: 2 }
    });
    const opts = shuffle(['AC = A₁C₁', '∠A = ∠A₁', '∠C = ∠C₁', 'P(ABC) = 20']);
    return makeChoiceTask({
      category: 'sss',
      catName: '3-й признак (ССС)',
      prompt: 'Какого условия не хватает для равенства треугольников по 3-му признаку (ССС)?',
      questionText: 'Дано: <strong>AB = A₁B₁</strong> и <strong>BC = B₁C₁</strong>.',
      svgHtml,
      options: opts,
      correctIndex: opts.indexOf('AC = A₁C₁'),
      hint: 'Для 3-го признака должны быть равны все три пары сторон.',
      solutionSteps: [
        'Две пары сторон уже равны: AB = A₁B₁ и BC = B₁C₁.',
        'Не хватает третьей пары сторон: <strong>AC = A₁C₁</strong>.'
      ]
    });
  }

  /* =========================================================================
   * 4. ЗАДАЧИ НА ВЫЧИСЛЕНИЕ СТОРОН, УГЛОВ И ПЕРИМЕТРОВ
   * ========================================================================= */

  function genBowtieSideCalc() {
    const ab = randInt(5, 16);
    const ao = randInt(4, 12);
    const bo = randInt(4, 12);
    const askPerim = Math.random() < 0.45;

    const svgHtml = svgBowtie({ ao: 1, od: 1, bo: 2, oc: 2, oLeft: 1, oRight: 1 });

    if (askPerim) {
      const perim = ab + ao + bo;
      return makeNumericTask({
        category: 'problems',
        catName: 'Задача · 1-й признак',
        prompt: 'Найдите периметр треугольника DOC:',
        questionText: `Отрезки AD и BC пересекаются в точке O, причём <strong>AO = OD = ${ao} см</strong>, <strong>BO = OC = ${bo} см</strong>, а сторона <strong>AB = ${ab} см</strong>.<br>Найдите периметр треугольника <strong>DOC</strong> (в см).`,
        svgHtml,
        answerNum: perim,
        unitSuffix: 'см',
        hint: 'Докажите равенство △AOB = △DOC по 1-му признаку (вертикальные углы), тогда CD = AB.',
        solutionSteps: [
          '△AOB = △DOC по 1-му признаку (AO = OD, BO = OC, ∠AOB = ∠DOC как вертикальные).',
          `Из равенства треугольников следует, что CD = AB = ${ab} см.`,
          `Периметр △DOC: ${ao} + ${bo} + ${ab} = <strong>${perim} см</strong>.`
        ]
      });
    }

    return makeNumericTask({
      category: 'problems',
      catName: 'Задача · 1-й признак',
      prompt: 'Найдите длину стороны CD:',
      questionText: `Отрезки AD и BC пересекаются в точке O. Известно, что <strong>AO = OD</strong>, <strong>BO = OC</strong> и <strong>AB = ${ab} см</strong>.<br>Чему равна длина стороны <strong>CD</strong> (в см)?`,
      svgHtml,
      answerNum: ab,
      unitSuffix: 'см',
      hint: 'Равные треугольники имеют равные соответственные стороны.',
      solutionSteps: [
        '△AOB = △DOC по 1-му признаку (AO = OD, BO = OC, ∠AOB = ∠DOC — вертикальные).',
        `Значит, соответственные стороны равны: CD = AB = <strong>${ab} см</strong>.`
      ]
    });
  }

  function genSharedSideAngleCalc() {
    const angB = randInt(48, 118);
    const svgHtml = svgSharedSide({ ab: 1, ad: 1, bc: 2, dc: 2 });

    return makeNumericTask({
      category: 'problems',
      catName: 'Задача · 3-й признак',
      prompt: 'Найдите величину угла ∠ADC:',
      questionText: `В четырёхугольнике ABCD стороны <strong>AB = AD</strong> и <strong>BC = DC</strong>. Известно, что <strong>∠ABC = ${angB}°</strong>.<br>Найдите угол <strong>∠ADC</strong> (в градусах).`,
      svgHtml,
      answerNum: angB,
      unitSuffix: '°',
      hint: 'Проведите мысленно диагональ AC и докажите равенство △ABC = △ADC по 3-му признаку.',
      solutionSteps: [
        'Рассмотрим △ABC и △ADC: AB = AD, BC = DC, а сторона AC — общая.',
        'По 3-му признаку (ССС) треугольники △ABC и △ADC равны.',
        `В равных треугольниках против общей стороны AC лежат равные углы: ∠ADC = ∠ABC = <strong>${angB}°</strong>.`
      ]
    });
  }

  function genAsaBowtieCalc() {
    const cd = randInt(7, 19);
    const svgHtml = svgBowtie({ ao: 1, od: 1, angA: 2, angD: 2, oLeft: 1, oRight: 1 });

    return makeNumericTask({
      category: 'problems',
      catName: 'Задача · 2-й признак',
      prompt: 'Найдите длину стороны AB:',
      questionText: `Отрезки AD и BC пересекаются в точке O так, что <strong>AO = OD</strong> и <strong>∠BAO = ∠CDO</strong>. Известно, что <strong>CD = ${cd} см</strong>.<br>Найдите <strong>AB</strong> (в см).`,
      svgHtml,
      answerNum: cd,
      unitSuffix: 'см',
      hint: 'Обратите внимание на сторону AO = OD и прилежащие углы: один дан по условию, а второй — вертикальный при точке O.',
      solutionSteps: [
        'В △AOB и △DOC: AO = OD, ∠BAO = ∠CDO (по условию), ∠AOB = ∠DOC (вертикальные).',
        'Треугольники равны по 2-му признаку (УСУ).',
        `Следовательно, AB = CD = <strong>${cd} см</strong>.`
      ]
    });
  }

  function genPerimeterFromCongruence() {
    const a = randInt(5, 11);
    const b = randInt(6, 12);
    const c = randInt(Math.abs(a - b) + 2, a + b - 2);
    const perim = a + b + c;
    const svgHtml = svgTwoTriangles({
      ticks1: { ab: 1, bc: 2, ac: 3 },
      ticks2: { ab: 1, bc: 2, ac: 3 }
    });

    return makeNumericTask({
      category: 'problems',
      catName: 'Периметр равных треугольников',
      prompt: 'Найдите периметр треугольника A₁B₁C₁:',
      questionText: `Известно, что <strong>△ABC = △A₁B₁C₁</strong>. Стороны треугольника ABC равны <strong>${a} см</strong>, <strong>${b} см</strong> и <strong>${c} см</strong>.<br>Чему равен периметр треугольника <strong>A₁B₁C₁</strong> (в см)?`,
      svgHtml,
      answerNum: perim,
      unitSuffix: 'см',
      hint: 'У равных треугольников равны все соответственные стороны, значит равны и их периметры.',
      solutionSteps: [
        `Периметр △ABC: ${a} + ${b} + ${c} = ${perim} см.`,
        `Так как △ABC = △A₁B₁C₁, то P(A₁B₁C₁) = P(ABC) = <strong>${perim} см</strong>.`
      ]
    });
  }

  // Исправление индекса в genAsaIdentify (3-й вариант со shuffle)
  function genAsaIdentifySafe() {
    const res = genAsaIdentify();
    if (res.correctOptionIndex === 0 && res.options[0].text !== '∠B = ∠B₁' && res.catName === '2-й признак (УСУ)' && res.questionText.includes('дополнит набор')) {
      const idx = res.options.findIndex(o => o.text === '∠B = ∠B₁');
      if (idx !== -1) {
        res.correctOptionIndex = idx;
        res.answer = '∠B = ∠B₁';
        res.displayAnswer = '∠B = ∠B₁';
      }
    }
    return res;
  }

  const GENERATORS = {
    sas: [genSasIdentify, genSasMissingElement],
    asa: [genAsaIdentifySafe, genAsaMissingElement],
    sss: [genSssIdentify, genSssMissingElement],
    problems: [genBowtieSideCalc, genSharedSideAngleCalc, genAsaBowtieCalc, genPerimeterFromCongruence]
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

  function normalizeStr(s) {
    return String(s || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '');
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

    if (task.forceChoice) {
      const isCorrect = normalizeStr(rawStr) === normalizeStr(task.answer);
      return { isCorrect, displayAnswer: task.displayAnswer };
    }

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
