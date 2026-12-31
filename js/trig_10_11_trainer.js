/**
 * trig_10_11_trainer.js
 * Флагманский тренажёр по тригонометрии · 10–11 класс
 * Категории:
 * - radians_deg: перевод между градусами и радианами
 * - table_values: значения sin/cos/tg/ctg (включая тупые и отрицательные углы) с SVG единичной окружности
 * - quadrant_sign: четверть угла и знак тригонометрической функции
 * - basic_identity: основное тождество sin²α + cos²α = 1 (пифагоровы тройки)
 * - reduction_double: формулы приведения и двойной угол
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) define([], factory);
  else if (typeof module === 'object' && module.exports) {
    const e = factory(); module.exports = e; if (root) root.Trig1011Trainer = e;
  } else root.Trig1011Trainer = factory();
}(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this), function () {
  'use strict';

  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = arr => {
    const c = [...arr];
    for (let i = c.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [c[i], c[j]] = [c[j], c[i]];
    }
    return c;
  };
  const randInt = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;

  const DEG_RAD_PAIRS = [
    { deg: 30, rad: 'π/6' },
    { deg: 45, rad: 'π/4' },
    { deg: 60, rad: 'π/3' },
    { deg: 90, rad: 'π/2' },
    { deg: 120, rad: '2π/3' },
    { deg: 135, rad: '3π/4' },
    { deg: 150, rad: '5π/6' },
    { deg: 180, rad: 'π' },
    { deg: 210, rad: '7π/6' },
    { deg: 225, rad: '5π/4' },
    { deg: 240, rad: '4π/3' },
    { deg: 270, rad: '3π/2' },
    { deg: 300, rad: '5π/3' },
    { deg: 315, rad: '7π/4' },
    { deg: 330, rad: '11π/6' },
    { deg: 360, rad: '2π' }
  ];

  // Высококонтрастная SVG единичной окружности с явными цветами
  function renderUnitCircleSvg(deg, showProj = true) {
    const size = 220, cx = 110, cy = 110, r = 74;
    const rad = (deg * Math.PI) / 180;
    const px = cx + r * Math.cos(rad);
    const py = cy - r * Math.sin(rad);
    const proj = showProj
      ? `<line x1="${px.toFixed(1)}" y1="${py.toFixed(1)}" x2="${px.toFixed(1)}" y2="${cy}" stroke="#b7464e" stroke-width="2" stroke-dasharray="4,3"/>
         <line x1="${px.toFixed(1)}" y1="${py.toFixed(1)}" x2="${cx}" y2="${py.toFixed(1)}" stroke="#2563eb" stroke-width="2" stroke-dasharray="4,3"/>
         <text x="${(px + (Math.cos(rad) >= 0 ? 8 : -28)).toFixed(1)}" y="${(py + (Math.sin(rad) >= 0 ? -8 : 16)).toFixed(1)}" font-size="11" font-weight="700" fill="#1e293b">${deg}°</text>`
      : '';
    return `<svg viewBox="0 0 ${size} ${size}" width="210" height="210" style="background:#ffffff;border:1px solid #cbd5e1;border-radius:12px;display:block;margin:8px auto;">
      <line x1="16" y1="${cy}" x2="${size - 16}" y2="${cy}" stroke="#64748b" stroke-width="1.3"/>
      <line x1="${cx}" y1="${size - 16}" x2="${cx}" y2="16" stroke="#64748b" stroke-width="1.3"/>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="rgba(38,63,97,0.05)" stroke="#263f61" stroke-width="2"/>
      <line x1="${cx}" y1="${cy}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="#263f61" stroke-width="2.2"/>
      ${proj}
      <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="5" fill="#b7464e" stroke="#ffffff" stroke-width="1.5"/>
      <text x="${size - 14}" y="${cy - 6}" font-size="10" font-weight="700" fill="#1e293b" text-anchor="end">cos</text>
      <text x="${cx + 6}" y="22" font-size="10" font-weight="700" fill="#1e293b">sin</text>
      <text x="${cx + r + 5}" y="${cy + 13}" font-size="9.5" fill="#475569">1</text>
      <text x="${cx - r - 12}" y="${cy + 13}" font-size="9.5" fill="#475569">−1</text>
    </svg>`;
  }

  function makeBox(html) {
    return `<div style="display:inline-block;padding:12px 22px;background:#ffffff;border:1.5px solid #cbd5e1;border-radius:12px;color:#1e293b;font-size:1.25rem;font-weight:700;margin:6px 0;">${html}</div>`;
  }

  function buildTask({ category, categoryName, prompt, htmlExtra, answer, acceptedAnswers, distractors, hint, steps, solutionSteps }) {
    const ansStr = String(answer);
    const seen = new Set([ansStr]);
    const dist = [];
    for (const d of distractors) {
      const s = String(d);
      if (s && !seen.has(s)) { seen.add(s); dist.push(s); }
      if (dist.length >= 3) break;
    }
    const fallbacks = ['0', '1', '−1', '1/2', '−1/2', '√2/2', '√3/2', 'π/3', 'π/6'];
    for (const f of fallbacks) {
      if (dist.length >= 3) break;
      if (!seen.has(f)) { seen.add(f); dist.push(f); }
    }
    const opts = shuffle([ansStr, ...dist.slice(0, 3)]);
    const autoEquiv = [];
    const key = ansStr.replace('−', '-');
    if (key === '1/2') autoEquiv.push('0,5', '0.5');
    else if (key === '-1/2') autoEquiv.push('−0,5', '-0.5');
    else if (key === '√3/3') autoEquiv.push('1/√3');
    else if (key === '-√3/3') autoEquiv.push('−1/√3', '-1/√3');
    else if (key === '√2/2') autoEquiv.push('1/√2');
    else if (key === '-√2/2') autoEquiv.push('−1/√2', '-1/√2');

    return {
      id: `trig_${category}_${Date.now()}_${randInt(100, 999)}`,
      category,
      categoryName,
      prompt,
      questionHtml: `<div style="margin-bottom:6px;">${prompt}</div>${htmlExtra || ''}`,
      answer: ansStr,
      displayAnswer: ansStr,
      acceptedAnswers: Array.from(new Set([
        ansStr,
        ansStr.replace('−', '-'),
        ansStr.replace(',', '.'),
        ...autoEquiv,
        ...(Array.isArray(acceptedAnswers) ? acceptedAnswers.map(String) : [])
      ])),
      options: opts,
      correctOptionIndex: opts.indexOf(ansStr),
      hint,
      solutionSteps: Array.isArray(solutionSteps) && solutionSteps.length ? solutionSteps : (Array.isArray(steps) ? steps : [])
    };
  }

  // 1. Градусы ↔ радианы
  function genRadiansDeg() {
    const pair = pick(DEG_RAD_PAIRS);
    const degToRad = Math.random() < 0.5;
    if (degToRad) {
      const wrongs = shuffle(DEG_RAD_PAIRS.filter(p => p.rad !== pair.rad).map(p => p.rad)).slice(0, 3);
      return buildTask({
        category: 'radians_deg',
        categoryName: 'Градусы и радианы',
        prompt: `Переведите угол <strong>${pair.deg}°</strong> в радианы:`,
        htmlExtra: renderUnitCircleSvg(pair.deg),
        answer: pair.rad,
        distractors: wrongs,
        hint: 'Используйте пропорцию: π рад = 180°, значит α(рад) = α° · π / 180°.',
        solutionSteps: [
          `Подставим в формулу: ${pair.deg}° · π / 180°.`,
          `Сократим дробь ${pair.deg}/180.`,
          `Ответ: ${pair.rad}.`
        ]
      });
    }
    const wrongs = shuffle(DEG_RAD_PAIRS.filter(p => p.deg !== pair.deg).map(p => `${p.deg}°`)).slice(0, 3);
    return buildTask({
      category: 'radians_deg',
      categoryName: 'Градусы и радианы',
      prompt: `Переведите угол <strong>${pair.rad}</strong> радиан в градусы:`,
      htmlExtra: renderUnitCircleSvg(pair.deg),
      answer: `${pair.deg}°`,
      acceptedAnswers: [`${pair.deg}°`, `${pair.deg}`],
      distractors: wrongs,
      hint: 'Просто замените символ π на 180° и вычислите.',
      solutionSteps: [
        `Заменим π на 180° в выражении ${pair.rad}.`,
        `Вычислим: получаем ${pair.deg}°.`,
        `Ответ: ${pair.deg}°.`
      ]
    });
  }

  // 2. Табличные значения
  const TABLE_BANK = [
    { expr: 'sin 30°', deg: 30, ans: '1/2', d: ['√3/2', '√2/2', '−1/2'] },
    { expr: 'cos 60°', deg: 60, ans: '1/2', d: ['√3/2', '0', '−1/2'] },
    { expr: 'sin 60°', deg: 60, ans: '√3/2', d: ['1/2', '√2/2', '−√3/2'] },
    { expr: 'cos 30°', deg: 30, ans: '√3/2', d: ['1/2', '√2/2', '1'] },
    { expr: 'sin 45°', deg: 45, ans: '√2/2', d: ['1/2', '√3/2', '1'] },
    { expr: 'cos 45°', deg: 45, ans: '√2/2', d: ['1/2', '√3/2', '−√2/2'] },
    { expr: 'tg 45°', deg: 45, ans: '1', d: ['0', '√3', '√3/3'] },
    { expr: 'tg 60°', deg: 60, ans: '√3', d: ['√3/3', '1', '√2'] },
    { expr: 'tg 30°', deg: 30, ans: '√3/3', d: ['√3', '1', '1/2'] },
    { expr: 'cos 120°', deg: 120, ans: '−1/2', d: ['1/2', '−√3/2', '√3/2'] },
    { expr: 'sin 150°', deg: 150, ans: '1/2', d: ['−1/2', '√3/2', '−√3/2'] },
    { expr: 'cos 180°', deg: 180, ans: '−1', d: ['1', '0', '−1/2'] },
    { expr: 'sin 270°', deg: 270, ans: '−1', d: ['1', '0', '−1/2'] },
    { expr: 'cos 270°', deg: 270, ans: '0', d: ['1', '−1', '1/2'] },
    { expr: 'sin 210°', deg: 210, ans: '−1/2', d: ['1/2', '−√3/2', '√3/2'] },
    { expr: 'cos 150°', deg: 150, ans: '−√3/2', d: ['√3/2', '−1/2', '1/2'] },
    { expr: 'tg 135°', deg: 135, ans: '−1', d: ['1', '−√3', '√3/3'] },
    { expr: 'sin(−30°)', deg: 330, ans: '−1/2', d: ['1/2', '−√3/2', '√3/2'] },
    { expr: 'cos(−60°)', deg: 300, ans: '1/2', d: ['−1/2', '√3/2', '−√3/2'] },
    { expr: 'sin(π/3)', deg: 60, ans: '√3/2', d: ['1/2', '√2/2', '−√3/2'] },
    { expr: 'cos(2π/3)', deg: 120, ans: '−1/2', d: ['1/2', '−√3/2', '√3/2'] },
    { expr: 'tg(3π/4)', deg: 135, ans: '−1', d: ['1', '0', '−√3'] }
  ];

  function genTableValues() {
    const item = pick(TABLE_BANK);
    return buildTask({
      category: 'table_values',
      categoryName: 'Табличные значения',
      prompt: `Найдите точное значение выражения:`,
      htmlExtra: `<div style="text-align:center;">${makeBox(item.expr)}</div>${renderUnitCircleSvg(item.deg)}`,
      answer: item.ans,
      distractors: item.d,
      hint: 'Найдите точку угла на единичной окружности: координата x — это cos, координата y — это sin.',
      solutionSteps: [
        `Отметим угол ${item.deg}° на единичной окружности.`,
        `Определим знак функции в нужной четверти и табличное значение опорного угла.`,
        `Ответ: ${item.expr} = ${item.ans}.`
      ]
    });
  }

  // 3. Знак и четверть
  function genQuadrantSign() {
    const funcs = [
      { name: 'sin', sign: q => (q === 1 || q === 2 ? '+' : '−') },
      { name: 'cos', sign: q => (q === 1 || q === 4 ? '+' : '−') },
      { name: 'tg',  sign: q => (q === 1 || q === 3 ? '+' : '−') },
      { name: 'ctg', sign: q => (q === 1 || q === 3 ? '+' : '−') }
    ];
    const fn = pick(funcs);
    const deg = pick([40, 75, 115, 145, 200, 235, 295, 340]);
    const q = deg < 90 ? 1 : (deg < 180 ? 2 : (deg < 270 ? 3 : 4));
    const s = fn.sign(q);
    return buildTask({
      category: 'quadrant_sign',
      categoryName: 'Знак и четверть',
      prompt: `Определите знак значения <strong>${fn.name}(${deg}°)</strong>:`,
      htmlExtra: renderUnitCircleSvg(deg),
      answer: s,
      distractors: [s === '+' ? '−' : '+', '0', 'не существует'],
      hint: 'I: все (+). II: sin (+), остальные (−). III: tg/ctg (+), sin/cos (−). IV: cos (+), остальные (−).',
      solutionSteps: [
        `Угол ${deg}° лежит в ${q}-й координатной четверти.`,
        `В ${q}-й четверти функция ${fn.name} имеет знак «${s}».`,
        `Ответ: ${s}.`
      ]
    });
  }

  // 4. Основное тригонометрическое тождество (пифагоровы тройки -> точные десятичные!)
  function genBasicIdentity() {
    const triples = [
      { a: 3, b: 4, c: 5, aStr: '0,6', bStr: '0,8' },
      { a: 4, b: 3, c: 5, aStr: '0,8', bStr: '0,6' }
    ];
    const tr = pick(triples);
    const giveSin = Math.random() < 0.5;
    const isQ2 = Math.random() < 0.5; // I (0; π/2) или II (π/2; π)
    const givenFn = giveSin ? 'sin α' : 'cos α';
    const findFn = giveSin ? 'cos α' : 'sin α';
    const givenVal = giveSin ? tr.aStr : (isQ2 ? `−${tr.aStr}` : tr.aStr);
    const ansSign = (!giveSin ? '' : (isQ2 ? '−' : ''));
    const ansVal = `${ansSign}${tr.bStr}`;
    const interval = isQ2 ? 'α ∈ (π/2; π)' : 'α ∈ (0; π/2)';

    return buildTask({
      category: 'basic_identity',
      categoryName: 'Основное тождество',
      prompt: `Известно, что <strong>${givenFn} = ${givenVal}</strong> и <strong>${interval}</strong>. Найдите <strong>${findFn}</strong>:`,
      htmlExtra: `<div style="text-align:center;">${makeBox(`${givenFn} = ${givenVal}, &nbsp; ${interval}`)}</div>`,
      answer: ansVal,
      distractors: [ansSign ? tr.bStr : `−${tr.bStr}`, tr.aStr, `−${tr.aStr}`],
      hint: 'Используйте sin²α + cos²α = 1 и обязательно проверьте знак искомой функции в заданной четверти!',
      solutionSteps: [
        `Из основного тождества: ${findFn} = ±√(1 − (${givenVal})²) = ±√(1 − ${((tr.a / tr.c) ** 2).toFixed(2).replace('.', ',')}) = ±${tr.bStr}.`,
        `По условию ${interval} (${isQ2 ? 'II четверть' : 'I четверть'}), поэтому знак ${findFn}: ${ansSign ? '«−»' : '«+»'}.`,
        `Ответ: ${ansVal}.`
      ]
    });
  }

  // 5. Формулы приведения и двойной угол
  const RED_BANK = [
    { q: 'Упростите выражение: <strong>sin(π − α)</strong>', ans: 'sin α', d: ['−sin α', 'cos α', '−cos α'], h: 'На π функция не меняется; π − α — II четверть, sin > 0.' },
    { q: 'Упростите выражение: <strong>cos(π − α)</strong>', ans: '−cos α', d: ['cos α', 'sin α', '−sin α'], h: 'На π функция не меняется; π − α — II четверть, cos < 0.' },
    { q: 'Упростите выражение: <strong>sin(π/2 − α)</strong>', ans: 'cos α', d: ['−cos α', 'sin α', '−sin α'], h: 'На π/2 функция меняется (sin → cos); I четверть (+).' },
    { q: 'Упростите выражение: <strong>cos(π/2 + α)</strong>', ans: '−sin α', d: ['sin α', 'cos α', '−cos α'], h: 'На π/2 функция меняется (cos → sin); II четверть, исходный cos < 0.' },
    { q: 'Упростите выражение: <strong>tg(π + α)</strong>', ans: 'tg α', d: ['−tg α', 'ctg α', '−ctg α'], h: 'На π функция не меняется; III четверть, tg > 0.' },
    { q: 'Запишите формулу синуса двойного угла <strong>sin(2α)</strong>:', ans: '2 sin α cos α', d: ['cos²α − sin²α', 'sin α + cos α', '2 sin α'], h: 'sin(α + α) = sin α cos α + cos α sin α = 2 sin α cos α.' },
    { q: 'Запишите формулу косинуса двойного угла <strong>cos(2α)</strong>:', ans: 'cos²α − sin²α', accepted: ['cos²α − sin²α', '2cos²α − 1', '1 − 2sin²α'], d: ['2 sin α cos α', 'sin²α − cos²α', 'cos²α + sin²α'], h: 'cos(α + α) = cos²α − sin²α = 2cos²α − 1 = 1 − 2sin²α.' },
    { q: 'Вычислите <strong>2 · sin 15° · cos 15°</strong>:', ans: '1/2', d: ['√3/2', '√2/2', '1'], h: 'Сверните по формуле двойного угла: 2 sin 15° cos 15° = sin 30°.' }
  ];

  function genReductionDouble() {
    const item = pick(RED_BANK);
    return buildTask({
      category: 'reduction_double',
      categoryName: 'Формулы приведения и 2α',
      prompt: item.q,
      answer: item.ans,
      acceptedAnswers: item.accepted,
      distractors: item.d,
      hint: item.h,
      solutionSteps: [item.h, `Ответ: ${item.ans}.`]
    });
  }

  function generateTask(category = 'mixed_all') {
    switch (String(category || 'mixed_all').trim()) {
      case 'radians_deg': return genRadiansDeg();
      case 'table_values': return genTableValues();
      case 'quadrant_sign': return genQuadrantSign();
      case 'basic_identity': return genBasicIdentity();
      case 'reduction_double': return genReductionDouble();
      default: return pick([genRadiansDeg, genTableValues, genQuadrantSign, genBasicIdentity, genReductionDouble])();
    }
  }

  function norm(s) {
    return String(s ?? '')
      .trim()
      .toLowerCase()
      .replace(/−/g, '-')
      .replace(/,/g, '.')
      .replace(/\s+/g, '')
      .replace(/pi|пи/g, 'π')
      .replace(/\^2/g, '²')
      .replace(/[aа]/g, 'α');
  }

  function checkAnswer(task, ans) {
    if (!task) return false;
    const u = norm(ans);
    return u !== '' && (u === norm(task.answer) || (Array.isArray(task.acceptedAnswers) && task.acceptedAnswers.map(norm).includes(u)));
  }

  return {
    generateTask,
    checkAnswer,
    categories: [
      { id: 'mixed_all', title: 'Вся тригонометрия' },
      { id: 'radians_deg', title: 'Градусы ↔ радианы' },
      { id: 'table_values', title: 'Табличные значения' },
      { id: 'quadrant_sign', title: 'Знак и четверть' },
      { id: 'basic_identity', title: 'Основное тождество' },
      { id: 'reduction_double', title: 'Приведение и двойной угол' }
    ]
  };
}));
