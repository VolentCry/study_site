/**
 * Тренажёр по математике · 1–3 класс
 * «Перевод единиц измерения (целые числа, без десятичных дробей)»
 *
 * Соответствует программе ФГОС НОО (1–3 класс):
 * длина, масса, время и площадь.
 * Все задания и варианты ответов — только в целых числах.
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.UnitsConversion14Trainer = factory();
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

  function formatDisplayNum(n) {
    const val = Math.round(Number(n));
    return String(val).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }

  function formatCanonical(n) {
    return String(Math.round(Number(n)));
  }

  function normalizeUserInput(raw) {
    if (raw === undefined || raw === null) return '';
    return String(raw)
      .trim()
      .replace(/\s+/g, '')
      .replace(/−|—/g, '-')
      .replace(',', '.');
  }

  /**
   * Генерация 4 уникальных целочисленных вариантов ответа
   * (без десятичных дробей: учитываем типичные ошибки разрядов 10×, 100×, 60×, 24×)
   */
  function buildIntegerOptions(correctVal, targetUnit, extraCandidates) {
    const c = Math.round(Number(correctVal));
    const distractors = new Set();

    const tryAdd = (cand) => {
      if (typeof cand !== 'number' || !Number.isFinite(cand)) return;
      const rounded = Math.round(cand);
      if (Math.abs(cand - rounded) > 1e-9) return; // строго целые числа
      if (rounded > 0 && rounded !== c && rounded <= 1e8) {
        distractors.add(rounded);
      }
    };

    if (Array.isArray(extraCandidates)) {
      for (const cand of shuffle(extraCandidates)) {
        if (distractors.size >= 3) break;
        tryAdd(cand);
      }
    }

    const multFactors = shuffle([10, 100, 1000, 2, 5]);
    for (const f of multFactors) {
      if (distractors.size >= 3) break;
      tryAdd(c * f);
      if (distractors.size < 3 && c % f === 0) {
        tryAdd(c / f);
      }
    }

    // Небольшие целочисленные смещения для надёжного добора 3 дистракторов
    let guard = 0;
    while (distractors.size < 3 && guard < 60) {
      guard++;
      let offset;
      if (c >= 1000) {
        offset = pickRandom([-1000, -100, -10, 10, 100, 1000, -50, 50]);
      } else if (c >= 100) {
        offset = pickRandom([-100, -10, -20, 10, 20, 100, -5, 5]);
      } else if (c >= 10) {
        offset = pickRandom([-10, -5, -2, -1, 1, 2, 5, 10]);
      } else {
        offset = pickRandom([-3, -2, -1, 1, 2, 3, 4, 5]);
      }
      tryAdd(c + offset);
    }

    const rawOpts = shuffle([c, ...Array.from(distractors).slice(0, 3)]);
    const correctIndex = rawOpts.indexOf(c);

    const options = rawOpts.map(v => ({
      value: v,
      text: `${formatDisplayNum(v)} ${targetUnit}`,
      html: `<span class="opt-num">${formatDisplayNum(v)}</span> <span class="opt-unit">${targetUnit}</span>`
    }));

    return { options, correctIndex };
  }

  function makeTask({ category, catName, prompt, exprHtml, answerNum, targetUnit, hint, solutionSteps, extraCandidates }) {
    const intAns = Math.round(Number(answerNum));
    const ansCanonical = formatCanonical(intAns);
    const ansDisplay = formatDisplayNum(intAns);
    const { options, correctIndex } = buildIntegerOptions(intAns, targetUnit, extraCandidates);

    return {
      category,
      catName,
      prompt: prompt || 'Переведите величину в указанные единицы измерения:',
      questionHtml: `<div class="convert-expr">${exprHtml}</div>`,
      answer: ansCanonical,
      displayAnswer: ansDisplay,
      targetUnit,
      unit: targetUnit,
      acceptedAnswers: [
        ansCanonical,
        ansDisplay,
        ansDisplay.replace(/\s+/g, ''),
        `${ansDisplay} ${targetUnit}`,
        `${ansCanonical} ${targetUnit}`
      ],
      options,
      correctOptionIndex: correctIndex,
      hint,
      solutionSteps
    };
  }

  // =========================================================================
  // 1. ДЛИНА (мм, см, дм, м, км)
  // =========================================================================
  function genLengthTask() {
    const mode = pickRandom([
      'simple_down',
      'compound_m_cm',
      'compound_km_m',
      'compound_dm_cm_mm',
      'compound_m_dm',
      'to_larger_int'
    ]);

    if (mode === 'simple_down') {
      const pairs = [
        { from: 'см', to: 'мм', mult: 10, val: randInt(2, 45), step: '1 см = 10 мм' },
        { from: 'дм', to: 'см', mult: 10, val: randInt(2, 38), step: '1 дм = 10 см' },
        { from: 'дм', to: 'мм', mult: 100, val: randInt(2, 18), step: '1 дм = 10 см = 100 мм' },
        { from: 'м', to: 'дм', mult: 10, val: randInt(2, 35), step: '1 м = 10 дм' },
        { from: 'м', to: 'см', mult: 100, val: randInt(2, 25), step: '1 м = 100 см' },
        { from: 'м', to: 'мм', mult: 1000, val: randInt(2, 12), step: '1 м = 100 см = 1 000 мм' },
        { from: 'км', to: 'м', mult: 1000, val: randInt(2, 15), step: '1 км = 1 000 м' }
      ];
      const p = pickRandom(pairs);
      const ans = p.val * p.mult;
      return makeTask({
        category: 'length',
        catName: 'Единицы длины',
        exprHtml: `${p.val} ${p.from} = <span class="q-blank">?</span> ${p.to}`,
        answerNum: ans,
        targetUnit: p.to,
        extraCandidates: [p.val * 10, p.val * 100, p.val * 1000, p.val],
        hint: p.step,
        solutionSteps: [
          p.step + '.',
          `${p.val} × ${formatDisplayNum(p.mult)} = <strong>${formatDisplayNum(ans)} ${p.to}</strong>.`
        ]
      });
    }

    if (mode === 'compound_m_cm') {
      const m = randInt(2, 15);
      const cm = pickRandom([randInt(2, 9), randInt(12, 95)]);
      const ans = m * 100 + cm;
      return makeTask({
        category: 'length',
        catName: 'Единицы длины',
        exprHtml: `${m} м ${cm} см = <span class="q-blank">?</span> см`,
        answerNum: ans,
        targetUnit: 'см',
        extraCandidates: [m * 10 + cm, m * 1000 + cm, Number(`${m}${cm}`)],
        hint: 'Вспомните: 1 м = 100 см.',
        solutionSteps: [
          `1 м = 100 см.`,
          `Переводим метры в сантиметры: ${m} м = ${m} × 100 = ${formatDisplayNum(m * 100)} см.`,
          `Прибавляем оставшиеся сантиметры: ${formatDisplayNum(m * 100)} + ${cm} = <strong>${formatDisplayNum(ans)} см</strong>.`
        ]
      });
    }

    if (mode === 'compound_km_m') {
      const km = randInt(1, 12);
      const m = pickRandom([randInt(4, 9), randInt(15, 95), randInt(120, 950)]);
      const ans = km * 1000 + m;
      return makeTask({
        category: 'length',
        catName: 'Единицы длины',
        exprHtml: `${km} км ${m} м = <span class="q-blank">?</span> м`,
        answerNum: ans,
        targetUnit: 'м',
        extraCandidates: [km * 100 + m, km * 10 + m, km * 10000 + m],
        hint: 'В одном километре ровно 1 000 метров.',
        solutionSteps: [
          `1 км = 1 000 м.`,
          `${km} км = ${km} × 1 000 = ${formatDisplayNum(km * 1000)} м.`,
          `${formatDisplayNum(km * 1000)} + ${m} = <strong>${formatDisplayNum(ans)} м</strong>.`
        ]
      });
    }

    if (mode === 'compound_dm_cm_mm') {
      const variant = randInt(1, 3);
      if (variant === 1) {
        const dm = randInt(2, 18);
        const cm = randInt(1, 9);
        const ans = dm * 10 + cm;
        return makeTask({
          category: 'length',
          catName: 'Единицы длины',
          exprHtml: `${dm} дм ${cm} см = <span class="q-blank">?</span> см`,
          answerNum: ans,
          targetUnit: 'см',
          extraCandidates: [dm * 100 + cm, dm + cm],
          hint: '1 дм = 10 см.',
          solutionSteps: [
            `1 дм = 10 см.`,
            `${dm} дм = ${dm} × 10 = ${dm * 10} см.`,
            `${dm * 10} + ${cm} = <strong>${ans} см</strong>.`
          ]
        });
      }
      if (variant === 2) {
        const cm = randInt(2, 24);
        const mm = randInt(1, 9);
        const ans = cm * 10 + mm;
        return makeTask({
          category: 'length',
          catName: 'Единицы длины',
          exprHtml: `${cm} см ${mm} мм = <span class="q-blank">?</span> мм`,
          answerNum: ans,
          targetUnit: 'мм',
          extraCandidates: [cm * 100 + mm, cm + mm],
          hint: '1 см = 10 мм.',
          solutionSteps: [
            `1 см = 10 мм.`,
            `${cm} см = ${cm} × 10 = ${cm * 10} мм.`,
            `${cm * 10} + ${mm} = <strong>${ans} мм</strong>.`
          ]
        });
      }
      const dm = randInt(2, 12);
      const mm = pickRandom([randInt(2, 9), randInt(15, 85)]);
      const ans = dm * 100 + mm;
      return makeTask({
        category: 'length',
        catName: 'Единицы длины',
        exprHtml: `${dm} дм ${mm} мм = <span class="q-blank">?</span> мм`,
        answerNum: ans,
        targetUnit: 'мм',
        extraCandidates: [dm * 10 + mm, dm * 1000 + mm],
        hint: '1 дм = 10 см = 100 мм.',
        solutionSteps: [
          `1 дм = 100 мм.`,
          `${dm} дм = ${dm} × 100 = ${formatDisplayNum(dm * 100)} мм.`,
          `${formatDisplayNum(dm * 100)} + ${mm} = <strong>${formatDisplayNum(ans)} мм</strong>.`
        ]
      });
    }

    if (mode === 'compound_m_dm') {
      const m = randInt(2, 18);
      const dm = randInt(1, 9);
      const ans = m * 10 + dm;
      return makeTask({
        category: 'length',
        catName: 'Единицы длины',
        exprHtml: `${m} м ${dm} дм = <span class="q-blank">?</span> дм`,
        answerNum: ans,
        targetUnit: 'дм',
        extraCandidates: [m * 100 + dm, m + dm],
        hint: '1 м = 10 дм.',
        solutionSteps: [
          `1 м = 10 дм.`,
          `${m} м = ${m} × 10 = ${m * 10} дм.`,
          `${m * 10} + ${dm} = <strong>${ans} дм</strong>.`
        ]
      });
    }

    // to_larger_int (строго без остатка)
    const pairs = [
      { from: 'мм', to: 'см', div: 10, k: randInt(3, 45), step: '1 см = 10 мм' },
      { from: 'см', to: 'дм', div: 10, k: randInt(3, 38), step: '1 дм = 10 см' },
      { from: 'дм', to: 'м', div: 10, k: randInt(2, 28), step: '1 м = 10 дм' },
      { from: 'см', to: 'м', div: 100, k: randInt(2, 25), step: '1 м = 100 см' },
      { from: 'мм', to: 'дм', div: 100, k: randInt(2, 19), step: '1 дм = 100 мм' },
      { from: 'мм', to: 'м', div: 1000, k: randInt(2, 14), step: '1 м = 1 000 мм' },
      { from: 'м', to: 'км', div: 1000, k: randInt(2, 22), step: '1 км = 1 000 м' }
    ];
    const p = pickRandom(pairs);
    const given = p.k * p.div;
    return makeTask({
      category: 'length',
      catName: 'Единицы длины',
      exprHtml: `${formatDisplayNum(given)} ${p.from} = <span class="q-blank">?</span> ${p.to}`,
      answerNum: p.k,
      targetUnit: p.to,
      extraCandidates: [p.k * 10, p.k * 100, Math.round(given / 10)],
      hint: `${p.step}. Разделите на ${formatDisplayNum(p.div)}.`,
      solutionSteps: [
        `${p.step}.`,
        `${formatDisplayNum(given)} : ${formatDisplayNum(p.div)} = <strong>${formatDisplayNum(p.k)} ${p.to}</strong>.`
      ]
    });
  }

  // =========================================================================
  // 2. МАССА (г, кг, ц, т)
  // =========================================================================
  function genMassTask() {
    const mode = pickRandom([
      'simple_down',
      'compound_kg_g',
      'compound_t_c',
      'compound_c_kg',
      'compound_t_kg',
      'to_larger_int'
    ]);

    if (mode === 'simple_down') {
      const pairs = [
        { from: 'кг', to: 'г', mult: 1000, val: randInt(2, 18), step: '1 кг = 1 000 г' },
        { from: 'ц', to: 'кг', mult: 100, val: randInt(2, 25), step: '1 ц = 100 кг' },
        { from: 'т', to: 'ц', mult: 10, val: randInt(2, 32), step: '1 т = 10 ц' },
        { from: 'т', to: 'кг', mult: 1000, val: randInt(2, 14), step: '1 т = 1 000 кг' }
      ];
      const p = pickRandom(pairs);
      const ans = p.val * p.mult;
      return makeTask({
        category: 'mass',
        catName: 'Единицы массы',
        exprHtml: `${p.val} ${p.from} = <span class="q-blank">?</span> ${p.to}`,
        answerNum: ans,
        targetUnit: p.to,
        extraCandidates: [p.val * 10, p.val * 100, p.val * 1000],
        hint: p.step,
        solutionSteps: [
          `${p.step}.`,
          `${p.val} × ${formatDisplayNum(p.mult)} = <strong>${formatDisplayNum(ans)} ${p.to}</strong>.`
        ]
      });
    }

    if (mode === 'compound_kg_g') {
      const kg = randInt(2, 14);
      const g = pickRandom([randInt(5, 9), randInt(15, 95), randInt(120, 950)]);
      const ans = kg * 1000 + g;
      return makeTask({
        category: 'mass',
        catName: 'Единицы массы',
        exprHtml: `${kg} кг ${g} г = <span class="q-blank">?</span> г`,
        answerNum: ans,
        targetUnit: 'г',
        extraCandidates: [kg * 100 + g, kg * 10 + g, kg * 10000 + g],
        hint: '1 кг = 1 000 г.',
        solutionSteps: [
          `1 кг = 1 000 г.`,
          `${kg} кг = ${formatDisplayNum(kg * 1000)} г.`,
          `${formatDisplayNum(kg * 1000)} + ${g} = <strong>${formatDisplayNum(ans)} г</strong>.`
        ]
      });
    }

    if (mode === 'compound_t_c') {
      const t = randInt(2, 15);
      const c = randInt(1, 9);
      const ans = t * 10 + c;
      return makeTask({
        category: 'mass',
        catName: 'Единицы массы',
        exprHtml: `${t} т ${c} ц = <span class="q-blank">?</span> ц`,
        answerNum: ans,
        targetUnit: 'ц',
        extraCandidates: [t * 100 + c, t + c],
        hint: 'В 1 тонне ровно 10 центнеров.',
        solutionSteps: [
          `1 т = 10 ц.`,
          `${t} т = ${t * 10} ц.`,
          `${t * 10} + ${c} = <strong>${ans} ц</strong>.`
        ]
      });
    }

    if (mode === 'compound_c_kg') {
      const c = randInt(2, 16);
      const kg = pickRandom([randInt(2, 9), randInt(12, 95)]);
      const ans = c * 100 + kg;
      return makeTask({
        category: 'mass',
        catName: 'Единицы массы',
        exprHtml: `${c} ц ${kg} кг = <span class="q-blank">?</span> кг`,
        answerNum: ans,
        targetUnit: 'кг',
        extraCandidates: [c * 10 + kg, c * 1000 + kg],
        hint: 'В 1 центнере 100 килограммов.',
        solutionSteps: [
          `1 ц = 100 кг.`,
          `${c} ц = ${formatDisplayNum(c * 100)} кг.`,
          `${formatDisplayNum(c * 100)} + ${kg} = <strong>${formatDisplayNum(ans)} кг</strong>.`
        ]
      });
    }

    if (mode === 'compound_t_kg') {
      const t = randInt(1, 9);
      const kg = pickRandom([randInt(5, 95), randInt(120, 850)]);
      const ans = t * 1000 + kg;
      return makeTask({
        category: 'mass',
        catName: 'Единицы массы',
        exprHtml: `${t} т ${kg} кг = <span class="q-blank">?</span> кг`,
        answerNum: ans,
        targetUnit: 'кг',
        extraCandidates: [t * 100 + kg, t * 10 + kg],
        hint: '1 т = 1 000 кг.',
        solutionSteps: [
          `1 т = 1 000 кг.`,
          `${t} т = ${formatDisplayNum(t * 1000)} кг.`,
          `${formatDisplayNum(t * 1000)} + ${kg} = <strong>${formatDisplayNum(ans)} кг</strong>.`
        ]
      });
    }

    // to_larger_int
    const pairs = [
      { from: 'г', to: 'кг', div: 1000, k: randInt(2, 24), step: '1 кг = 1 000 г' },
      { from: 'кг', to: 'ц', div: 100, k: randInt(2, 30), step: '1 ц = 100 кг' },
      { from: 'кг', to: 'т', div: 1000, k: randInt(2, 16), step: '1 т = 1 000 кг' },
      { from: 'ц', to: 'т', div: 10, k: randInt(2, 25), step: '1 т = 10 ц' }
    ];
    const p = pickRandom(pairs);
    const given = p.k * p.div;
    return makeTask({
      category: 'mass',
      catName: 'Единицы массы',
      exprHtml: `${formatDisplayNum(given)} ${p.from} = <span class="q-blank">?</span> ${p.to}`,
      answerNum: p.k,
      targetUnit: p.to,
      extraCandidates: [p.k * 10, p.k * 100, Math.round(given / 10)],
      hint: `${p.step}. Разделите на ${formatDisplayNum(p.div)}.`,
      solutionSteps: [
        `${p.step}.`,
        `${formatDisplayNum(given)} : ${formatDisplayNum(p.div)} = <strong>${formatDisplayNum(p.k)} ${p.to}</strong>.`
      ]
    });
  }

  // =========================================================================
  // 3. ВРЕМЯ (с, мин, ч, сут, нед, мес, в.) — только целые числа
  // =========================================================================
  function genTimeTask() {
    const mode = pickRandom([
      'simple_down',
      'h_min',
      'min_s',
      'days_h',
      'weeks_days',
      'years_months',
      'to_larger_int'
    ]);

    if (mode === 'simple_down') {
      const pairs = [
        { from: 'мин', to: 'с', mult: 60, val: randInt(2, 9), step: '1 мин = 60 с' },
        { from: 'ч', to: 'мин', mult: 60, val: randInt(2, 9), step: '1 ч = 60 мин' },
        { from: 'сут', to: 'ч', mult: 24, val: randInt(2, 6), step: '1 сут = 24 ч' },
        { from: 'нед', to: 'сут', mult: 7, val: randInt(2, 9), step: '1 нед = 7 сут' },
        { from: 'в.', to: 'лет', mult: 100, val: randInt(2, 12), step: '1 век = 100 лет' }
      ];
      const p = pickRandom(pairs);
      const ans = p.val * p.mult;
      return makeTask({
        category: 'time',
        catName: 'Единицы времени',
        exprHtml: `${p.val} ${p.from} = <span class="q-blank">?</span> ${p.to}`,
        answerNum: ans,
        targetUnit: p.to,
        extraCandidates: [p.val * 100, p.val * 10, p.val * 12, p.val * 24],
        hint: p.step,
        solutionSteps: [
          `${p.step}.`,
          `${p.val} × ${p.mult} = <strong>${formatDisplayNum(ans)} ${p.to}</strong>.`
        ]
      });
    }

    if (mode === 'h_min') {
      const h = randInt(2, 8);
      const min = randInt(5, 55);
      const ans = h * 60 + min;
      return makeTask({
        category: 'time',
        catName: 'Единицы времени',
        exprHtml: `${h} ч ${min} мин = <span class="q-blank">?</span> мин`,
        answerNum: ans,
        targetUnit: 'мин',
        extraCandidates: [h * 100 + min, h * 10 + min, h * 60 + min + 60],
        hint: 'В 1 часе 60 минут (не 100!).',
        solutionSteps: [
          `1 ч = 60 мин.`,
          `${h} ч = ${h} × 60 = ${h * 60} мин.`,
          `${h * 60} + ${min} = <strong>${ans} мин</strong>.`
        ]
      });
    }

    if (mode === 'min_s') {
      const min = randInt(2, 10);
      const s = randInt(5, 55);
      const ans = min * 60 + s;
      return makeTask({
        category: 'time',
        catName: 'Единицы времени',
        exprHtml: `${min} мин ${s} с = <span class="q-blank">?</span> с`,
        answerNum: ans,
        targetUnit: 'с',
        extraCandidates: [min * 100 + s, min * 10 + s],
        hint: '1 мин = 60 с.',
        solutionSteps: [
          `1 мин = 60 с.`,
          `${min} мин = ${min} × 60 = ${min * 60} с.`,
          `${min * 60} + ${s} = <strong>${ans} с</strong>.`
        ]
      });
    }

    if (mode === 'days_h') {
      const d = randInt(2, 5);
      const h = randInt(2, 20);
      const ans = d * 24 + h;
      return makeTask({
        category: 'time',
        catName: 'Единицы времени',
        exprHtml: `${d} сут ${h} ч = <span class="q-blank">?</span> ч`,
        answerNum: ans,
        targetUnit: 'ч',
        extraCandidates: [d * 12 + h, d * 10 + h, d * 24 + h + 12],
        hint: 'В одних сутках 24 часа.',
        solutionSteps: [
          `1 сут = 24 ч.`,
          `${d} сут = ${d} × 24 = ${d * 24} ч.`,
          `${d * 24} + ${h} = <strong>${ans} ч</strong>.`
        ]
      });
    }

    if (mode === 'weeks_days') {
      const w = randInt(2, 7);
      const d = randInt(1, 6);
      const ans = w * 7 + d;
      return makeTask({
        category: 'time',
        catName: 'Единицы времени',
        exprHtml: `${w} нед ${d} сут = <span class="q-blank">?</span> сут`,
        answerNum: ans,
        targetUnit: 'сут',
        extraCandidates: [w * 5 + d, w * 10 + d, w * 7 + d + 7],
        hint: 'В одной неделе 7 суток (дней).',
        solutionSteps: [
          `1 нед = 7 сут.`,
          `${w} нед = ${w} × 7 = ${w * 7} сут.`,
          `${w * 7} + ${d} = <strong>${ans} сут</strong>.`
        ]
      });
    }

    if (mode === 'years_months') {
      const y = randInt(2, 6);
      const m = randInt(1, 11);
      const ans = y * 12 + m;
      return makeTask({
        category: 'time',
        catName: 'Единицы времени',
        exprHtml: `${y} г. ${m} мес = <span class="q-blank">?</span> мес`,
        answerNum: ans,
        targetUnit: 'мес',
        extraCandidates: [y * 10 + m, y * 12 + m + 12],
        hint: 'В 1 году ровно 12 месяцев.',
        solutionSteps: [
          `1 год = 12 мес.`,
          `${y} г. = ${y} × 12 = ${y * 12} мес.`,
          `${y * 12} + ${m} = <strong>${ans} мес</strong>.`
        ]
      });
    }

    // to_larger_int (строго нацело)
    const pairs = [
      { from: 'с', to: 'мин', div: 60, k: randInt(2, 12), step: '1 мин = 60 с' },
      { from: 'мин', to: 'ч', div: 60, k: randInt(2, 10), step: '1 ч = 60 мин' },
      { from: 'ч', to: 'сут', div: 24, k: randInt(2, 6), step: '1 сут = 24 ч' },
      { from: 'сут', to: 'нед', div: 7, k: randInt(2, 9), step: '1 нед = 7 сут' },
      { from: 'лет', to: 'в.', div: 100, k: randInt(2, 15), step: '1 век = 100 лет' }
    ];
    const p = pickRandom(pairs);
    const given = p.k * p.div;
    return makeTask({
      category: 'time',
      catName: 'Единицы времени',
      exprHtml: `${formatDisplayNum(given)} ${p.from} = <span class="q-blank">?</span> ${p.to}`,
      answerNum: p.k,
      targetUnit: p.to,
      extraCandidates: [p.k * 2, p.k * 10, p.k + 2],
      hint: `${p.step}. Разделите на ${p.div}.`,
      solutionSteps: [
        `${p.step}.`,
        `${formatDisplayNum(given)} : ${p.div} = <strong>${p.k} ${p.to}</strong>.`
      ]
    });
  }

  // =========================================================================
  // 4. ПЛОЩАДЬ (мм², см², дм², м², а, га, км²) — только целые числа
  // =========================================================================
  function genAreaTask() {
    const mode = pickRandom([
      'm2_dm2_cm2',
      'a_to_m2',
      'ha_to_m2',
      'km2_to_ha',
      'compound_area',
      'to_larger_area'
    ]);

    if (mode === 'm2_dm2_cm2') {
      const templates = [
        { from: 'см²', to: 'мм²', mult: 100, val: randInt(3, 35), step: '1 см = 10 мм ⇒ 1 см² = 10 × 10 = 100 мм²' },
        { from: 'дм²', to: 'см²', mult: 100, val: randInt(3, 32), step: '1 дм = 10 см ⇒ 1 дм² = 10 × 10 = 100 см²' },
        { from: 'м²', to: 'дм²', mult: 100, val: randInt(2, 28), step: '1 м = 10 дм ⇒ 1 м² = 10 × 10 = 100 дм²' },
        { from: 'м²', to: 'см²', mult: 10000, val: randInt(2, 12), step: '1 м = 100 см ⇒ 1 м² = 100 × 100 = 10 000 см²' }
      ];
      const t = pickRandom(templates);
      const ans = t.val * t.mult;
      return makeTask({
        category: 'area',
        catName: 'Единицы площади',
        exprHtml: `${t.val} ${t.from} = <span class="q-blank">?</span> ${t.to}`,
        answerNum: ans,
        targetUnit: t.to,
        extraCandidates: [t.val * 10, t.val * 1000, t.val * 100],
        hint: 'Для квадратных единиц обычный шаг умножается сам на себя (10 × 10 = 100).',
        solutionSteps: [
          `${t.step}.`,
          `${t.val} × ${formatDisplayNum(t.mult)} = <strong>${formatDisplayNum(ans)} ${t.to}</strong>.`
        ]
      });
    }

    if (mode === 'a_to_m2') {
      const a = randInt(2, 24);
      const ans = a * 100;
      return makeTask({
        category: 'area',
        catName: 'Единицы площади',
        exprHtml: `${a} а = <span class="q-blank">?</span> м²`,
        answerNum: ans,
        targetUnit: 'м²',
        extraCandidates: [a * 10, a * 1000, a * 10000],
        hint: '1 а (ар, или «сотка») = 100 м².',
        solutionSteps: [
          `1 а = 100 м².`,
          `${a} × 100 = <strong>${formatDisplayNum(ans)} м²</strong>.`
        ]
      });
    }

    if (mode === 'ha_to_m2') {
      const ha = randInt(2, 15);
      const ans = ha * 10000;
      return makeTask({
        category: 'area',
        catName: 'Единицы площади',
        exprHtml: `${ha} га = <span class="q-blank">?</span> м²`,
        answerNum: ans,
        targetUnit: 'м²',
        extraCandidates: [ha * 100, ha * 1000, ha * 100000],
        hint: '1 га (гектар) — это квадрат 100 м × 100 м = 10 000 м².',
        solutionSteps: [
          `1 га = 10 000 м².`,
          `${ha} × 10 000 = <strong>${formatDisplayNum(ans)} м²</strong>.`
        ]
      });
    }

    if (mode === 'km2_to_ha') {
      const km2 = randInt(2, 16);
      const ans = km2 * 100;
      return makeTask({
        category: 'area',
        catName: 'Единицы площади',
        exprHtml: `${km2} км² = <span class="q-blank">?</span> га`,
        answerNum: ans,
        targetUnit: 'га',
        extraCandidates: [km2 * 10, km2 * 1000, km2 * 10000],
        hint: '1 км² = 100 га.',
        solutionSteps: [
          `1 км² = 100 га.`,
          `${km2} × 100 = <strong>${formatDisplayNum(ans)} га</strong>.`
        ]
      });
    }

    if (mode === 'compound_area') {
      const templates = [
        { big: 'дм²', small: 'см²', mult: 100, hint: '1 дм² = 100 см².' },
        { big: 'м²', small: 'дм²', mult: 100, hint: '1 м² = 100 дм².' },
        { big: 'а', small: 'м²', mult: 100, hint: '1 а = 100 м².' },
        { big: 'га', small: 'а', mult: 100, hint: '1 га = 100 а.' }
      ];
      const t = pickRandom(templates);
      const v1 = randInt(2, 12);
      const v2 = pickRandom([randInt(3, 9), randInt(12, 95)]);
      const ans = v1 * t.mult + v2;
      return makeTask({
        category: 'area',
        catName: 'Единицы площади',
        exprHtml: `${v1} ${t.big} ${v2} ${t.small} = <span class="q-blank">?</span> ${t.small}`,
        answerNum: ans,
        targetUnit: t.small,
        extraCandidates: [v1 * 10 + v2, v1 * 1000 + v2],
        hint: t.hint,
        solutionSteps: [
          t.hint,
          `${v1} ${t.big} = ${formatDisplayNum(v1 * t.mult)} ${t.small}.`,
          `${formatDisplayNum(v1 * t.mult)} + ${v2} = <strong>${formatDisplayNum(ans)} ${t.small}</strong>.`
        ]
      });
    }

    // to_larger_area (строго целые числа)
    const templates = [
      { from: 'мм²', to: 'см²', div: 100, k: randInt(3, 45), step: '1 см² = 100 мм²' },
      { from: 'см²', to: 'дм²', div: 100, k: randInt(3, 35), step: '1 дм² = 100 см²' },
      { from: 'дм²', to: 'м²', div: 100, k: randInt(2, 28), step: '1 м² = 100 дм²' },
      { from: 'м²', to: 'а', div: 100, k: randInt(3, 40), step: '1 а = 100 м²' },
      { from: 'а', to: 'га', div: 100, k: randInt(2, 25), step: '1 га = 100 а' },
      { from: 'м²', to: 'га', div: 10000, k: randInt(2, 14), step: '1 га = 10 000 м²' },
      { from: 'га', to: 'км²', div: 100, k: randInt(2, 18), step: '1 км² = 100 га' }
    ];
    const t = pickRandom(templates);
    const given = t.k * t.div;
    return makeTask({
      category: 'area',
      catName: 'Единицы площади',
      exprHtml: `${formatDisplayNum(given)} ${t.from} = <span class="q-blank">?</span> ${t.to}`,
      answerNum: t.k,
      targetUnit: t.to,
      extraCandidates: [t.k * 10, t.k * 100, Math.round(given / 10)],
      hint: `${t.step}. Разделите на ${formatDisplayNum(t.div)}.`,
      solutionSteps: [
        `${t.step}.`,
        `${formatDisplayNum(given)} : ${formatDisplayNum(t.div)} = <strong>${formatDisplayNum(t.k)} ${t.to}</strong>.`
      ]
    });
  }

  // =========================================================================
  // СЛОЖНЫЙ РЕЖИМ (3 или 4 единицы измерения, только целые числа)
  // =========================================================================
  function makeCompoundTask({ category, catName, terms, targetUnit, hint }) {
    const exprParts = terms.map(t => `${formatDisplayNum(t.value)} ${t.unit}`).join(' ');
    const ans = terms.reduce((acc, t) => acc + t.value * t.mult, 0);

    const steps = [];
    if (hint) steps.push(hint);
    for (const t of terms) {
      if (t.mult > 1) {
        steps.push(`${formatDisplayNum(t.value)} ${t.unit} = ${formatDisplayNum(t.value)} × ${formatDisplayNum(t.mult)} = ${formatDisplayNum(t.value * t.mult)} ${targetUnit}.`);
      }
    }
    const sumExpr = terms.map(t => formatDisplayNum(t.value * t.mult)).join(' + ');
    steps.push(`Складываем все части: ${sumExpr} = <strong>${formatDisplayNum(ans)} ${targetUnit}</strong>.`);

    // Правдоподобные целочисленные дистракторы (ошибка в разряде первого или второго слагаемого)
    const extraCandidates = [];
    if (terms.length >= 2) {
      const first = terms[0];
      const rest = ans - first.value * first.mult;
      extraCandidates.push(first.value * Math.max(1, Math.round(first.mult / 10)) + rest);
      extraCandidates.push(first.value * first.mult * 10 + rest);
      const second = terms[1];
      const withoutSecond = ans - second.value * second.mult;
      extraCandidates.push(withoutSecond + second.value * Math.max(1, Math.round(second.mult / 10)));
      extraCandidates.push(withoutSecond + second.value * second.mult * 10);
    }

    return makeTask({
      category,
      catName,
      exprHtml: `${exprParts} = <span class="q-blank">?</span> ${targetUnit}`,
      answerNum: ans,
      targetUnit,
      extraCandidates,
      hint,
      solutionSteps: steps
    });
  }

  function genLengthHardTask() {
    const template = pickRandom([
      'm_dm_cm',
      'dm_cm_mm',
      'm_cm_mm',
      'm_dm_mm',
      'km_m_dm',
      'km_m_cm',
      'm_dm_cm_mm',
      'km_m_dm_cm'
    ]);

    if (template === 'm_dm_cm') {
      return makeCompoundTask({
        category: 'length',
        catName: 'Единицы длины · Сложный',
        targetUnit: 'см',
        hint: '1 м = 100 см, 1 дм = 10 см.',
        terms: [
          { value: randInt(2, 12), unit: 'м', mult: 100 },
          { value: randInt(1, 9), unit: 'дм', mult: 10 },
          { value: randInt(1, 9), unit: 'см', mult: 1 }
        ]
      });
    }
    if (template === 'dm_cm_mm') {
      return makeCompoundTask({
        category: 'length',
        catName: 'Единицы длины · Сложный',
        targetUnit: 'мм',
        hint: '1 дм = 100 мм, 1 см = 10 мм.',
        terms: [
          { value: randInt(2, 14), unit: 'дм', mult: 100 },
          { value: randInt(1, 9), unit: 'см', mult: 10 },
          { value: randInt(1, 9), unit: 'мм', mult: 1 }
        ]
      });
    }
    if (template === 'm_cm_mm') {
      return makeCompoundTask({
        category: 'length',
        catName: 'Единицы длины · Сложный',
        targetUnit: 'мм',
        hint: '1 м = 1 000 мм, 1 см = 10 мм.',
        terms: [
          { value: randInt(1, 8), unit: 'м', mult: 1000 },
          { value: pickRandom([randInt(2, 9), randInt(12, 45)]), unit: 'см', mult: 10 },
          { value: randInt(1, 9), unit: 'мм', mult: 1 }
        ]
      });
    }
    if (template === 'm_dm_mm') {
      return makeCompoundTask({
        category: 'length',
        catName: 'Единицы длины · Сложный',
        targetUnit: 'мм',
        hint: '1 м = 1 000 мм, 1 дм = 100 мм.',
        terms: [
          { value: randInt(1, 7), unit: 'м', mult: 1000 },
          { value: randInt(1, 9), unit: 'дм', mult: 100 },
          { value: pickRandom([randInt(2, 9), randInt(12, 65)]), unit: 'мм', mult: 1 }
        ]
      });
    }
    if (template === 'km_m_dm') {
      return makeCompoundTask({
        category: 'length',
        catName: 'Единицы длины · Сложный',
        targetUnit: 'дм',
        hint: '1 км = 1 000 м = 10 000 дм, 1 м = 10 дм.',
        terms: [
          { value: randInt(1, 5), unit: 'км', mult: 10000 },
          { value: pickRandom([randInt(4, 9), randInt(15, 95), randInt(120, 450)]), unit: 'м', mult: 10 },
          { value: randInt(1, 9), unit: 'дм', mult: 1 }
        ]
      });
    }
    if (template === 'km_m_cm') {
      return makeCompoundTask({
        category: 'length',
        catName: 'Единицы длины · Сложный',
        targetUnit: 'см',
        hint: '1 км = 100 000 см, 1 м = 100 см.',
        terms: [
          { value: randInt(1, 4), unit: 'км', mult: 100000 },
          { value: pickRandom([randInt(3, 9), randInt(12, 85)]), unit: 'м', mult: 100 },
          { value: pickRandom([randInt(2, 9), randInt(15, 75)]), unit: 'см', mult: 1 }
        ]
      });
    }
    if (template === 'm_dm_cm_mm') {
      return makeCompoundTask({
        category: 'length',
        catName: 'Единицы длины · Сложный',
        targetUnit: 'мм',
        hint: '1 м = 1 000 мм, 1 дм = 100 мм, 1 см = 10 мм.',
        terms: [
          { value: randInt(1, 8), unit: 'м', mult: 1000 },
          { value: randInt(1, 9), unit: 'дм', mult: 100 },
          { value: randInt(1, 9), unit: 'см', mult: 10 },
          { value: randInt(1, 9), unit: 'мм', mult: 1 }
        ]
      });
    }
    return makeCompoundTask({
      category: 'length',
      catName: 'Единицы длины · Сложный',
      targetUnit: 'см',
      hint: '1 км = 100 000 см, 1 м = 100 см, 1 дм = 10 см.',
      terms: [
        { value: randInt(1, 3), unit: 'км', mult: 100000 },
        { value: randInt(2, 18), unit: 'м', mult: 100 },
        { value: randInt(1, 9), unit: 'дм', mult: 10 },
        { value: randInt(1, 9), unit: 'см', mult: 1 }
      ]
    });
  }

  function genMassHardTask() {
    const template = pickRandom([
      't_c_kg',
      'c_kg_g',
      't_kg_g',
      't_c_kg_g'
    ]);

    if (template === 't_c_kg') {
      return makeCompoundTask({
        category: 'mass',
        catName: 'Единицы массы · Сложный',
        targetUnit: 'кг',
        hint: '1 т = 1 000 кг, 1 ц = 100 кг.',
        terms: [
          { value: randInt(1, 9), unit: 'т', mult: 1000 },
          { value: randInt(1, 9), unit: 'ц', mult: 100 },
          { value: pickRandom([randInt(3, 9), randInt(12, 85)]), unit: 'кг', mult: 1 }
        ]
      });
    }
    if (template === 'c_kg_g') {
      return makeCompoundTask({
        category: 'mass',
        catName: 'Единицы массы · Сложный',
        targetUnit: 'г',
        hint: '1 ц = 100 кг = 100 000 г, 1 кг = 1 000 г.',
        terms: [
          { value: randInt(1, 6), unit: 'ц', mult: 100000 },
          { value: randInt(2, 25), unit: 'кг', mult: 1000 },
          { value: pickRandom([randInt(15, 95), randInt(150, 850)]), unit: 'г', mult: 1 }
        ]
      });
    }
    if (template === 't_kg_g') {
      return makeCompoundTask({
        category: 'mass',
        catName: 'Единицы массы · Сложный',
        targetUnit: 'г',
        hint: '1 т = 1 000 кг = 1 000 000 г, 1 кг = 1 000 г.',
        terms: [
          { value: randInt(1, 4), unit: 'т', mult: 1000000 },
          { value: pickRandom([randInt(4, 9), randInt(15, 95)]), unit: 'кг', mult: 1000 },
          { value: randInt(100, 900), unit: 'г', mult: 1 }
        ]
      });
    }
    return makeCompoundTask({
      category: 'mass',
      catName: 'Единицы массы · Сложный',
      targetUnit: 'г',
      hint: '1 т = 1 000 000 г, 1 ц = 100 000 г, 1 кг = 1 000 г.',
      terms: [
        { value: randInt(1, 3), unit: 'т', mult: 1000000 },
        { value: randInt(1, 9), unit: 'ц', mult: 100000 },
        { value: randInt(2, 25), unit: 'кг', mult: 1000 },
        { value: randInt(100, 800), unit: 'г', mult: 1 }
      ]
    });
  }

  function genTimeHardTask() {
    const template = pickRandom([
      'h_min_s',
      'sut_h_min',
      'ned_sut_h',
      'v_g_mes',
      'sut_h_min_s',
      'ned_sut_h_min'
    ]);

    if (template === 'h_min_s') {
      return makeCompoundTask({
        category: 'time',
        catName: 'Единицы времени · Сложный',
        targetUnit: 'с',
        hint: '1 ч = 3 600 с, 1 мин = 60 с.',
        terms: [
          { value: randInt(1, 3), unit: 'ч', mult: 3600 },
          { value: randInt(2, 25), unit: 'мин', mult: 60 },
          { value: randInt(5, 55), unit: 'с', mult: 1 }
        ]
      });
    }
    if (template === 'sut_h_min') {
      return makeCompoundTask({
        category: 'time',
        catName: 'Единицы времени · Сложный',
        targetUnit: 'мин',
        hint: '1 сут = 24 ч = 1 440 мин, 1 ч = 60 мин.',
        terms: [
          { value: randInt(1, 3), unit: 'сут', mult: 1440 },
          { value: randInt(2, 12), unit: 'ч', mult: 60 },
          { value: randInt(5, 55), unit: 'мин', mult: 1 }
        ]
      });
    }
    if (template === 'ned_sut_h') {
      return makeCompoundTask({
        category: 'time',
        catName: 'Единицы времени · Сложный',
        targetUnit: 'ч',
        hint: '1 нед = 7 сут = 168 ч, 1 сут = 24 ч.',
        terms: [
          { value: randInt(1, 3), unit: 'нед', mult: 168 },
          { value: randInt(1, 6), unit: 'сут', mult: 24 },
          { value: randInt(2, 18), unit: 'ч', mult: 1 }
        ]
      });
    }
    if (template === 'v_g_mes') {
      return makeCompoundTask({
        category: 'time',
        catName: 'Единицы времени · Сложный',
        targetUnit: 'мес',
        hint: '1 век = 100 лет = 1 200 мес, 1 год = 12 мес.',
        terms: [
          { value: randInt(1, 2), unit: 'в.', mult: 1200 },
          { value: randInt(2, 9), unit: 'г.', mult: 12 },
          { value: randInt(1, 11), unit: 'мес', mult: 1 }
        ]
      });
    }
    if (template === 'sut_h_min_s') {
      return makeCompoundTask({
        category: 'time',
        catName: 'Единицы времени · Сложный',
        targetUnit: 'с',
        hint: '1 сут = 86 400 с, 1 ч = 3 600 с, 1 мин = 60 с.',
        terms: [
          { value: 1, unit: 'сут', mult: 86400 },
          { value: randInt(1, 4), unit: 'ч', mult: 3600 },
          { value: randInt(2, 15), unit: 'мин', mult: 60 },
          { value: randInt(5, 50), unit: 'с', mult: 1 }
        ]
      });
    }
    return makeCompoundTask({
      category: 'time',
      catName: 'Единицы времени · Сложный',
      targetUnit: 'мин',
      hint: '1 нед = 10 080 мин, 1 сут = 1 440 мин, 1 ч = 60 мин.',
      terms: [
        { value: 1, unit: 'нед', mult: 10080 },
        { value: randInt(1, 4), unit: 'сут', mult: 1440 },
        { value: randInt(1, 8), unit: 'ч', mult: 60 },
        { value: randInt(5, 50), unit: 'мин', mult: 1 }
      ]
    });
  }

  function genAreaHardTask() {
    const template = pickRandom([
      'm2_dm2_cm2',
      'dm2_cm2_mm2',
      'ha_a_m2',
      'km2_ha_a',
      'm2_dm2_cm2_mm2',
      'km2_ha_a_m2'
    ]);

    if (template === 'm2_dm2_cm2') {
      return makeCompoundTask({
        category: 'area',
        catName: 'Единицы площади · Сложный',
        targetUnit: 'см²',
        hint: '1 м² = 10 000 см², 1 дм² = 100 см².',
        terms: [
          { value: randInt(1, 7), unit: 'м²', mult: 10000 },
          { value: randInt(2, 35), unit: 'дм²', mult: 100 },
          { value: pickRandom([randInt(3, 9), randInt(12, 85)]), unit: 'см²', mult: 1 }
        ]
      });
    }
    if (template === 'dm2_cm2_mm2') {
      return makeCompoundTask({
        category: 'area',
        catName: 'Единицы площади · Сложный',
        targetUnit: 'мм²',
        hint: '1 дм² = 10 000 мм², 1 см² = 100 мм².',
        terms: [
          { value: randInt(1, 8), unit: 'дм²', mult: 10000 },
          { value: randInt(2, 30), unit: 'см²', mult: 100 },
          { value: pickRandom([randInt(4, 9), randInt(15, 80)]), unit: 'мм²', mult: 1 }
        ]
      });
    }
    if (template === 'ha_a_m2') {
      return makeCompoundTask({
        category: 'area',
        catName: 'Единицы площади · Сложный',
        targetUnit: 'м²',
        hint: '1 га = 10 000 м², 1 а = 100 м².',
        terms: [
          { value: randInt(1, 6), unit: 'га', mult: 10000 },
          { value: randInt(2, 35), unit: 'а', mult: 100 },
          { value: pickRandom([randInt(5, 9), randInt(15, 85)]), unit: 'м²', mult: 1 }
        ]
      });
    }
    if (template === 'km2_ha_a') {
      return makeCompoundTask({
        category: 'area',
        catName: 'Единицы площади · Сложный',
        targetUnit: 'а',
        hint: '1 км² = 100 га = 10 000 а, 1 га = 100 а.',
        terms: [
          { value: randInt(1, 5), unit: 'км²', mult: 10000 },
          { value: randInt(2, 25), unit: 'га', mult: 100 },
          { value: randInt(5, 85), unit: 'а', mult: 1 }
        ]
      });
    }
    if (template === 'm2_dm2_cm2_mm2') {
      return makeCompoundTask({
        category: 'area',
        catName: 'Единицы площади · Сложный',
        targetUnit: 'мм²',
        hint: '1 м² = 1 000 000 мм², 1 дм² = 10 000 мм², 1 см² = 100 мм².',
        terms: [
          { value: randInt(1, 3), unit: 'м²', mult: 1000000 },
          { value: randInt(2, 25), unit: 'дм²', mult: 10000 },
          { value: randInt(2, 40), unit: 'см²', mult: 100 },
          { value: randInt(3, 85), unit: 'мм²', mult: 1 }
        ]
      });
    }
    return makeCompoundTask({
      category: 'area',
      catName: 'Единицы площади · Сложный',
      targetUnit: 'м²',
      hint: '1 км² = 1 000 000 м², 1 га = 10 000 м², 1 а = 100 м².',
      terms: [
        { value: randInt(1, 2), unit: 'км²', mult: 1000000 },
        { value: randInt(2, 18), unit: 'га', mult: 10000 },
        { value: randInt(2, 35), unit: 'а', mult: 100 },
        { value: randInt(10, 90), unit: 'м²', mult: 1 }
      ]
    });
  }

  const GENERATORS = {
    length: genLengthTask,
    mass: genMassTask,
    time: genTimeTask,
    area: genAreaTask
  };

  const HARD_GENERATORS = {
    length: genLengthHardTask,
    mass: genMassHardTask,
    time: genTimeHardTask,
    area: genAreaHardTask
  };

  function generateTask(category, difficulty) {
    let cat = String(category || 'all').trim();
    if (cat.startsWith('units14_')) {
      cat = cat.replace('units14_', '');
    }

    let diff = difficulty === 'hard' ? 'hard' : 'easy';
    if (cat.startsWith('hard_')) {
      diff = 'hard';
      cat = cat.replace('hard_', '');
    }

    const pool = diff === 'hard' ? HARD_GENERATORS : GENERATORS;
    if (pool[cat]) {
      return pool[cat]();
    }

    const keys = Object.keys(pool);
    return pool[pickRandom(keys)]();
  }

  function checkAnswer(task, rawUserAnswer) {
    if (!task || rawUserAnswer === undefined || rawUserAnswer === null) {
      return { isCorrect: false, error: 'Ответ не указан' };
    }

    if (typeof rawUserAnswer === 'number' && rawUserAnswer >= 0 && rawUserAnswer <= 3) {
      const isCorrect = rawUserAnswer === task.correctOptionIndex;
      return {
        isCorrect,
        correctIndex: task.correctOptionIndex,
        userIndex: rawUserAnswer,
        displayAnswer: `${task.displayAnswer} ${task.targetUnit || ''}`.trim()
      };
    }

    const rawStr = String(rawUserAnswer).trim();
    if (!rawStr) {
      return { isCorrect: false, error: 'Введите ответ' };
    }

    const stripped = normalizeUserInput(rawStr).replace(/[а-яёa-z².]+$/i, '');
    if (/^\d+$/.test(stripped)) {
      const uNum = Number(stripped);
      const cNum = Number(normalizeUserInput(task.answer));
      if (Number.isInteger(uNum) && uNum === cNum) {
        return { isCorrect: true, displayAnswer: `${task.displayAnswer} ${task.targetUnit || ''}`.trim() };
      }
    }

    if (Array.isArray(task.acceptedAnswers)) {
      const uNorm = normalizeUserInput(rawStr).toLowerCase();
      for (const acc of task.acceptedAnswers) {
        if (normalizeUserInput(acc).toLowerCase() === uNorm) {
          return { isCorrect: true, displayAnswer: `${task.displayAnswer} ${task.targetUnit || ''}`.trim() };
        }
      }
    }

    return {
      isCorrect: false,
      displayAnswer: `${task.displayAnswer} ${task.targetUnit || ''}`.trim()
    };
  }

  return {
    generateTask,
    checkAnswer,
    GENERATORS,
    formatDisplayNum
  };
}));
