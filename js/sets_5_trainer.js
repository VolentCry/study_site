/**
 * Тренажёр по математике · 5 класс
 * «Множества и операции над ними: множества, подмножества,
 * принадлежность (∈, ∉), пересечение (∩), объединение (∪),
 * разность (\), симметрическая разность (△), дополнение (Ā) и смешанные выражения»
 *
 * Содержит генераторы задач с SVG-диаграммами Эйлера–Венна,
 * пошаговые объяснения и модуль проверки ответов.
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.Sets5Trainer = factory();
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

  function uniqueSorted(arr) {
    return Array.from(new Set(arr)).sort((a, b) => a - b);
  }

  function formatSet(arr) {
    if (!arr || arr.length === 0) return '∅';
    return `{${arr.join(', ')}}`;
  }

  function intersectSets(a, b) {
    const setB = new Set(b);
    return uniqueSorted(a.filter(x => setB.has(x)));
  }

  function unionSets(a, b) {
    return uniqueSorted([...a, ...b]);
  }

  function diffSets(a, b) {
    const setB = new Set(b);
    return uniqueSorted(a.filter(x => !setB.has(x)));
  }

  function isSubset(sub, sup) {
    const supSet = new Set(sup);
    return sub.every(x => supSet.has(x));
  }

  function getDivisors(n) {
    const res = [];
    for (let i = 1; i <= n; i++) {
      if (n % i === 0) res.push(i);
    }
    return res;
  }

  function pickDistinctPool(min, max, count) {
    const pool = [];
    for (let i = min; i <= max; i++) pool.push(i);
    return shuffle(pool).slice(0, count);
  }

  function symDiffSets(a, b) {
    return unionSets(diffSets(a, b), diffSets(b, a));
  }

  /**
   * Строит компактную SVG-диаграмму Эйлера–Венна для двух множеств A и B.
   * Использует явные высококонтрастные цвета (#ffffff фон, #1e293b текст) для читаемости в любых темах.
   * Поддерживает режим подсветки: 'none', 'intersection', 'union', 'onlyA', 'onlyB', 'sym'.
   */
  function buildVennSvg(onlyA, both, onlyB, opts = {}) {
    const labelA = opts.labelA || 'A';
    const labelB = opts.labelB || 'B';
    const highlight = opts.highlight || 'none';
    const hideItems = Boolean(opts.hideItems);

    const w = 380;
    const h = 224;
    const cxA = 148;
    const cxB = 232;
    const cy = 122;
    const r = 76;

    const cA = '#263f61';
    const cB = '#b7464e';
    const cBoth = '#6d28d9';
    const cGreen = '#047857';
    const cGold = '#b45309';

    let fillA = 'rgba(38, 63, 97, 0.10)';
    let fillB = 'rgba(183, 70, 78, 0.10)';
    let strokeA = cA;
    let strokeB = cB;
    let strokeWidthA = 2.4;
    let strokeWidthB = 2.4;

    if (highlight === 'union') {
      fillA = 'rgba(16, 185, 129, 0.22)';
      fillB = 'rgba(16, 185, 129, 0.22)';
      strokeA = cGreen;
      strokeB = cGreen;
      strokeWidthA = 2.8;
      strokeWidthB = 2.8;
    } else if (highlight === 'intersection') {
      fillA = 'rgba(38, 63, 97, 0.05)';
      fillB = 'rgba(183, 70, 78, 0.05)';
    } else if (highlight === 'onlyA') {
      fillA = 'rgba(38, 63, 97, 0.20)';
      fillB = 'rgba(183, 70, 78, 0.04)';
      strokeA = cA;
      strokeB = 'rgba(183, 70, 78, 0.45)';
      strokeWidthA = 2.8;
    } else if (highlight === 'onlyB') {
      fillA = 'rgba(38, 63, 97, 0.04)';
      fillB = 'rgba(183, 70, 78, 0.20)';
      strokeA = 'rgba(38, 63, 97, 0.45)';
      strokeB = cB;
      strokeWidthB = 2.8;
    } else if (highlight === 'sym') {
      fillA = 'rgba(217, 119, 6, 0.18)';
      fillB = 'rgba(217, 119, 6, 0.18)';
      strokeA = cGold;
      strokeB = cGold;
      strokeWidthA = 2.6;
      strokeWidthB = 2.6;
    }

    let overlaySvg = '';
    if (highlight === 'intersection') {
      overlaySvg = `
        <defs><clipPath id="clipA_venn"><circle cx="${cxA}" cy="${cy}" r="${r}"/></clipPath></defs>
        <circle cx="${cxB}" cy="${cy}" r="${r}" fill="rgba(109, 40, 217, 0.28)" clip-path="url(#clipA_venn)"/>
      `;
    } else if (highlight === 'onlyA') {
      // Перекрытие круга B маскируем белым фоном, чтобы светилась только левая часть A \ B
      overlaySvg = `
        <defs><clipPath id="clipB_mask"><circle cx="${cxB}" cy="${cy}" r="${r}"/></clipPath></defs>
        <circle cx="${cxA}" cy="${cy}" r="${r}" fill="#ffffff" clip-path="url(#clipB_mask)"/>
      `;
    } else if (highlight === 'onlyB') {
      overlaySvg = `
        <defs><clipPath id="clipA_mask"><circle cx="${cxA}" cy="${cy}" r="${r}"/></clipPath></defs>
        <circle cx="${cxB}" cy="${cy}" r="${r}" fill="#ffffff" clip-path="url(#clipA_mask)"/>
      `;
    } else if (highlight === 'sym') {
      overlaySvg = `
        <defs><clipPath id="clipA_sym"><circle cx="${cxA}" cy="${cy}" r="${r}"/></clipPath></defs>
        <circle cx="${cxB}" cy="${cy}" r="${r}" fill="#ffffff" clip-path="url(#clipA_sym)"/>
      `;
    }

    function renderZone(items, x, centerY, color, opacity = 1) {
      if (hideItems || !items || items.length === 0) return '';
      const shown = items.slice(0, 6);
      const stepY = shown.length > 4 ? 19 : 23;
      const startY = centerY - ((shown.length - 1) * stepY) / 2;
      return shown.map((val, idx) => {
        const y = startY + idx * stepY;
        return `<text x="${x}" y="${y}" dominant-baseline="central" fill="${color}" fill-opacity="${opacity}" font-family="Onest, sans-serif" font-size="13.5" font-weight="800" text-anchor="middle">${val}</text>`;
      }).join('');
    }

    const opA = (highlight === 'intersection' || highlight === 'onlyB') ? 0.35 : 1;
    const opBoth = (highlight === 'onlyA' || highlight === 'onlyB' || highlight === 'sym') ? 0.3 : 1;
    const opB = (highlight === 'intersection' || highlight === 'onlyA') ? 0.35 : 1;

    return `
      <div class="sets-svg-wrap" style="display:flex; justify-content:center; margin:14px 0 4px;">
        <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" class="sets-venn-svg" style="max-width:100%; height:auto; border-radius:12px;">
          <rect x="0" y="0" width="${w}" height="${h}" rx="12" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>
          <circle cx="${cxA}" cy="${cy}" r="${r}" fill="${fillA}" stroke="${strokeA}" stroke-width="${strokeWidthA}"/>
          <circle cx="${cxB}" cy="${cy}" r="${r}" fill="${fillB}" stroke="${strokeB}" stroke-width="${strokeWidthB}"/>
          ${overlaySvg}
          <circle cx="${cxA}" cy="${cy}" r="${r}" fill="none" stroke="${strokeA}" stroke-width="${strokeWidthA}"/>
          <circle cx="${cxB}" cy="${cy}" r="${r}" fill="none" stroke="${strokeB}" stroke-width="${strokeWidthB}"/>
          <rect x="${cxA - 44}" y="12" width="52" height="22" rx="11" fill="#f1f5f9" stroke="${cA}" stroke-width="1.3"/>
          <text x="${cxA - 18}" y="23" dominant-baseline="central" fill="${cA}" font-family="Unbounded, Onest, sans-serif" font-size="12" font-weight="800" text-anchor="middle">${labelA}</text>
          <rect x="${cxB - 8}" y="12" width="52" height="22" rx="11" fill="#f1f5f9" stroke="${cB}" stroke-width="1.3"/>
          <text x="${cxB + 18}" y="23" dominant-baseline="central" fill="${cB}" font-family="Unbounded, Onest, sans-serif" font-size="12" font-weight="800" text-anchor="middle">${labelB}</text>
          ${renderZone(onlyA, 110, cy, '#1e293b', opA)}
          ${renderZone(both, 190, cy, cBoth, opBoth)}
          ${renderZone(onlyB, 270, cy, '#1e293b', opB)}
        </svg>
      </div>
    `.trim();
  }

  /**
   * Строит SVG-диаграмму для дополнения подмножества (sub ⊂ sup):
   * внешний овал sup и внутренний овал sub с подсветкой области дополнения (sup \ sub).
   */
  function buildSubsetComplementSvg(outerOnly, innerItems, opts = {}) {
    const labelSup = opts.labelSup || 'U';
    const labelSub = opts.labelSub || 'A';
    const w = 380;
    const h = 224;

    function renderGrid(items, cx, cy, maxCols, color, opacity = 1) {
      if (!items || items.length === 0) return '';
      const shown = items.slice(0, 6);
      const cols = Math.min(maxCols, shown.length);
      const rows = Math.ceil(shown.length / cols);
      const gx = 28;
      const gy = 24;
      let out = '';
      let idx = 0;
      for (let r = 0; r < rows; r++) {
        const countInRow = (r === rows - 1) ? (shown.length - r * cols) : cols;
        const startX = cx - ((countInRow - 1) * gx) / 2;
        const y = cy - ((rows - 1) * gy) / 2 + r * gy;
        for (let c = 0; c < countInRow && idx < shown.length; c++) {
          out += `<text x="${startX + c * gx}" y="${y}" dominant-baseline="central" fill="${color}" fill-opacity="${opacity}" font-family="Onest, sans-serif" font-size="13.5" font-weight="800" text-anchor="middle">${shown[idx]}</text>`;
          idx++;
        }
      }
      return out;
    }

    return `
      <div class="sets-svg-wrap" style="display:flex; justify-content:center; margin:14px 0 4px;">
        <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" class="sets-venn-svg" style="max-width:100%; height:auto; border-radius:12px;">
          <rect x="0" y="0" width="${w}" height="${h}" rx="12" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>
          <ellipse cx="190" cy="126" rx="156" ry="78" fill="rgba(16, 185, 129, 0.16)" stroke="#047857" stroke-width="2.5"/>
          <ellipse cx="242" cy="132" rx="88" ry="52" fill="#ffffff" stroke="#263f61" stroke-width="2.2"/>
          <rect x="78" y="14" width="70" height="22" rx="11" fill="#ecfdf5" stroke="#047857" stroke-width="1.3"/>
          <text x="113" y="25" dominant-baseline="central" fill="#047857" font-family="Unbounded, Onest, sans-serif" font-size="11.5" font-weight="800" text-anchor="middle">${labelSup}</text>
          <rect x="206" y="88" width="72" height="20" rx="10" fill="#f1f5f9" stroke="#263f61" stroke-width="1.2"/>
          <text x="242" y="98" dominant-baseline="central" fill="#263f61" font-family="Unbounded, Onest, sans-serif" font-size="11" font-weight="800" text-anchor="middle">${labelSub}</text>
          ${renderGrid(outerOnly, 100, 128, 2, '#047857', 1)}
          ${renderGrid(innerItems, 242, 142, 3, '#64748b', 0.65)}
        </svg>
      </div>
    `.trim();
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
    const offsets = [-3, -2, -1, 1, 2, 3, 4, -4, 5, 6];
    let guard = 0;
    while (distractors.size < 4 && guard < 40) {
      guard++;
      const cand = answerNum + pickRandom(offsets);
      if (cand >= 0 && cand !== answerNum) distractors.add(cand);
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

  function buildSetOptions(correctArr, distractorArrays) {
    const correctStr = formatSet(correctArr);
    const unique = new Map();
    unique.set(correctStr, correctArr);

    for (const d of distractorArrays) {
      const s = formatSet(d);
      if (!unique.has(s)) unique.set(s, d);
      if (unique.size >= 4) break;
    }

    // Если дистракторов не хватило, добавим безопасные варианты
    let fallbackStep = 1;
    while (unique.size < 4 && fallbackStep < 25) {
      const cand = correctArr.length > 0
        ? uniqueSorted([...correctArr, (correctArr[correctArr.length - 1] || 1) + fallbackStep])
        : [fallbackStep];
      const s = formatSet(cand);
      if (!unique.has(s)) unique.set(s, cand);
      fallbackStep++;
    }

    const list = shuffle(Array.from(unique.keys()).slice(0, 4));
    return {
      options: list,
      correctIndex: list.indexOf(correctStr)
    };
  }

  /* =========================================================================
   * 1. МНОЖЕСТВА И ПРИНАДЛЕЖНОСТЬ (∈, ∉)
   * ========================================================================= */

  function genMembershipSign() {
    const elems = uniqueSorted(pickDistinctPool(1, 20, randInt(4, 6)));
    const isIn = Math.random() < 0.55;
    let x;
    if (isIn) {
      x = pickRandom(elems);
    } else {
      const outside = [];
      for (let i = 1; i <= 22; i++) {
        if (!elems.includes(i)) outside.push(i);
      }
      x = pickRandom(outside);
    }

    const correctSign = isIn ? '∈' : '∉';
    const options = [
      { text: '∈', html: '<strong>∈</strong> (принадлежит)' },
      { text: '∉', html: '<strong>∉</strong> (не принадлежит)' },
      { text: '⊂', html: '<strong>⊂</strong> (подмножество)' },
      { text: '⊄', html: '<strong>⊄</strong> (не подмножество)' }
    ];

    return makeChoiceTask({
      category: 'elements',
      catName: 'Принадлежность (∈, ∉)',
      prompt: 'Выберите верный знак между элементом и множеством:',
      questionText: `Дано множество <strong>A = ${formatSet(elems)}</strong>.<br>Какой знак нужно поставить в запись: <strong>${x} … A</strong>?`,
      options,
      correctIndex: isIn ? 0 : 1,
      hint: 'Знаки ∈ и ∉ ставят между элементом (без фигурных скобок) и множеством. Знаки ⊂ и ⊄ — только между двумя множествами.',
      solutionSteps: [
        `${x} — это отдельный элемент (число без фигурных скобок).`,
        isIn
          ? `Число ${x} входит в множество A = ${formatSet(elems)}, поэтому <strong>${x} ∈ A</strong>.`
          : `Числа ${x} нет среди элементов множества A = ${formatSet(elems)}, поэтому <strong>${x} ∉ A</strong>.`
      ]
    });
  }

  function genMembershipDescriptor() {
    const presets = [
      {
        desc: 'D(12) — множество всех делителей числа 12',
        elems: getDivisors(12),
        inSample: [1, 2, 3, 4, 6, 12],
        outSample: [5, 7, 8, 9, 24]
      },
      {
        desc: 'D(18) — множество всех делителей числа 18',
        elems: getDivisors(18),
        inSample: [1, 2, 3, 6, 9, 18],
        outSample: [4, 5, 8, 12, 36]
      },
      {
        desc: 'K(4) — множество чисел, кратных 4',
        elems: [4, 8, 12, 16, 20, 24],
        inSample: [8, 12, 16, 20, 24],
        outSample: [6, 10, 14, 18, 22]
      },
      {
        desc: 'K(7) — множество чисел, кратных 7',
        elems: [7, 14, 21, 28, 35],
        inSample: [14, 21, 28, 35],
        outSample: [12, 17, 24, 30]
      },
      {
        desc: 'P — множество простых чисел меньше 15',
        elems: [2, 3, 5, 7, 11, 13],
        inSample: [2, 3, 5, 7, 11, 13],
        outSample: [1, 4, 6, 9, 15]
      }
    ];

    const p = pickRandom(presets);
    const askIn = Math.random() < 0.55;
    const correctNum = askIn ? pickRandom(p.inSample) : pickRandom(p.outSample);
    const otherPool = askIn ? p.outSample : p.inSample;
    const wrongNums = shuffle(otherPool).slice(0, 3);
    const allOpts = shuffle([correctNum, ...wrongNums]);
    const correctIndex = allOpts.indexOf(correctNum);

    return makeChoiceTask({
      category: 'elements',
      catName: 'Принадлежность (∈, ∉)',
      prompt: askIn ? 'Какое из чисел ПРИНАДЛЕЖИТ заданному множеству?' : 'Какое из чисел НЕ ПРИНАДЛЕЖИТ заданному множеству?',
      questionText: `Пусть <strong>${p.desc}</strong>.<br>Выберите число, для которого верно: <strong>x ${askIn ? '∈' : '∉'} ${p.desc.split(' ')[0]}</strong>.`,
      options: allOpts.map(String),
      correctIndex,
      hint: 'Проверьте каждое число по правилу, которое задаёт множество (делитель, кратное или простое число).',
      solutionSteps: [
        `Элементы этого множества: ${formatSet(p.elems)}${p.desc.startsWith('K(') ? ' и т.д.' : ''}.`,
        askIn
          ? `Из предложенных чисел только <strong>${correctNum}</strong> подходит под условие.`
          : `Из предложенных чисел только <strong>${correctNum}</strong> не подходит под условие.`
      ]
    });
  }

  function genWordLettersCount() {
    const words = [
      { word: 'МАТЕМАТИКА', unique: ['М', 'А', 'Т', 'Е', 'И', 'К'] },
      { word: 'ПРОГРАММА', unique: ['П', 'Р', 'О', 'Г', 'А', 'М'] },
      { word: 'ГЕОМЕТРИЯ', unique: ['Г', 'Е', 'О', 'М', 'Т', 'Р', 'И', 'Я'] },
      { word: 'КООРДИНАТА', unique: ['К', 'О', 'Р', 'Д', 'И', 'Н', 'А', 'Т'] },
      { word: 'КВАДРАТ', unique: ['К', 'В', 'А', 'Д', 'Р', 'Т'] },
      { word: 'МНОЖЕСТВО', unique: ['М', 'Н', 'О', 'Ж', 'Е', 'С', 'Т', 'В'] }
    ];
    const item = pickRandom(words);
    const ans = item.unique.length;

    return makeNumericTask({
      category: 'elements',
      catName: 'Мощность множества',
      prompt: 'Сколько элементов содержит множество?',
      questionText: `Составлено множество букв слова <strong>«${item.word}»</strong>.<br>Сколько элементов в этом множестве?`,
      answerNum: ans,
      hint: 'В множестве одинаковые элементы не повторяются! Посчитайте только различные буквы.',
      solutionSteps: [
        `Выпишем каждую букву слова «${item.word}» без повторений:`,
        `Получим множество {${item.unique.join(', ')}}.`,
        `Всего в нём <strong>${ans}</strong> элементов.`
      ]
    });
  }

  function genDivisorsSet() {
    const targets = [
      { n: 10, divs: [1, 2, 5, 10] },
      { n: 12, divs: [1, 2, 3, 4, 6, 12] },
      { n: 15, divs: [1, 3, 5, 15] },
      { n: 16, divs: [1, 2, 4, 8, 16] },
      { n: 20, divs: [1, 2, 4, 5, 10, 20] }
    ];
    const t = pickRandom(targets);
    const d1 = t.divs.filter(x => x !== 1);
    const d2 = t.divs.filter(x => x !== t.n);
    const d3 = uniqueSorted([...t.divs, t.n === 12 ? 8 : 3]);

    const { options, correctIndex } = buildSetOptions(t.divs, [d1, d2, d3]);

    return makeChoiceTask({
      category: 'elements',
      catName: 'Запись множества',
      prompt: 'Выберите верную запись множества:',
      questionText: `Задайте перечислением элементов множество <strong>D(${t.n})</strong> всех делителей числа <strong>${t.n}</strong>.`,
      options,
      correctIndex,
      hint: 'Не забудьте про 1 и само число — они всегда являются делителями!',
      solutionSteps: [
        `Найдём все натуральные числа, на которые ${t.n} делится без остатка:`,
        `D(${t.n}) = <strong>${formatSet(t.divs)}</strong>.`
      ]
    });
  }

  /* =========================================================================
   * 2. ПОДМНОЖЕСТВА (⊂, ⊄)
   * ========================================================================= */

  function genSubsetSign() {
    const sup = uniqueSorted(pickDistinctPool(1, 18, randInt(5, 7)));
    const isSub = Math.random() < 0.55;
    let sub;
    if (isSub) {
      sub = uniqueSorted(shuffle(sup).slice(0, randInt(2, 3)));
    } else {
      const keep = shuffle(sup).slice(0, 2);
      const outside = [];
      for (let i = 1; i <= 20; i++) {
        if (!sup.includes(i)) outside.push(i);
      }
      sub = uniqueSorted([...keep, pickRandom(outside)]);
    }

    const extra = diffSets(sub, sup);
    const options = [
      { text: '⊂', html: '<strong>⊂</strong> (подмножество)' },
      { text: '⊄', html: '<strong>⊄</strong> (не подмножество)' },
      { text: '∈', html: '<strong>∈</strong> (принадлежит)' },
      { text: '∉', html: '<strong>∉</strong> (не принадлежит)' }
    ];

    return makeChoiceTask({
      category: 'subsets',
      catName: 'Подмножества (⊂, ⊄)',
      prompt: 'Выберите верный знак между двумя множествами:',
      questionText: `Даны множества <strong>A = ${formatSet(sup)}</strong> и <strong>B = ${formatSet(sub)}</strong>.<br>Какой знак нужно поставить: <strong>B … A</strong>?`,
      options,
      correctIndex: isSub ? 0 : 1,
      hint: 'B ⊂ A означает, что КАЖДЫЙ элемент множества B входит в множество A.',
      solutionSteps: [
        `Проверим каждый элемент множества B = ${formatSet(sub)}.`,
        isSub
          ? `Все элементы B есть в множестве A = ${formatSet(sup)}, поэтому <strong>B ⊂ A</strong>.`
          : `Элемент ${extra[0]} входит в B, но ${extra[0]} ∉ A, поэтому <strong>B ⊄ A</strong>.`
      ]
    });
  }

  function genPickSubset() {
    const sup = uniqueSorted(pickDistinctPool(1, 20, 6));
    const askValid = Math.random() < 0.6;

    const outside = [];
    for (let i = 1; i <= 22; i++) {
      if (!sup.includes(i)) outside.push(i);
    }

    const valid1 = uniqueSorted(shuffle(sup).slice(0, 3));
    const valid2 = uniqueSorted(shuffle(sup).slice(0, 2));
    const valid3 = uniqueSorted(shuffle(sup).slice(0, 4));

    const bad1 = uniqueSorted([...shuffle(sup).slice(0, 2), pickRandom(outside)]);
    const bad2 = uniqueSorted([...shuffle(sup).slice(0, 1), ...shuffle(outside).slice(0, 2)]);
    const bad3 = uniqueSorted([...shuffle(sup).slice(0, 3), pickRandom(outside)]);

    let correctArr;
    let distractors;
    if (askValid) {
      correctArr = valid1;
      distractors = [bad1, bad2, bad3];
    } else {
      correctArr = bad1;
      distractors = [valid1, valid2, valid3];
    }

    const { options, correctIndex } = buildSetOptions(correctArr, distractors);

    return makeChoiceTask({
      category: 'subsets',
      catName: 'Подмножества (⊂, ⊄)',
      prompt: askValid
        ? 'Какое множество ЯВЛЯЕТСЯ подмножеством A (B ⊂ A)?'
        : 'Какое множество НЕ ЯВЛЯЕТСЯ подмножеством A (B ⊄ A)?',
      questionText: `Дано множество <strong>A = ${formatSet(sup)}</strong>.`,
      options,
      correctIndex,
      hint: 'Множество является подмножеством A, если в нём нет ни одного «лишнего» элемента, отсутствующего в A.',
      solutionSteps: [
        `Сравним элементы каждого варианта с множеством A = ${formatSet(sup)}.`,
        askValid
          ? `Только в множестве <strong>${formatSet(correctArr)}</strong> все элементы принадлежат A.`
          : `В множестве <strong>${formatSet(correctArr)}</strong> есть элемент, которого нет в A.`
      ]
    });
  }

  function genElementVsSubsetTrap() {
    const elems = uniqueSorted(pickDistinctPool(2, 16, 4));
    const x = pickRandom(elems);
    const statements = [
      { text: `${x} ∈ A`, valid: true, why: `${x} — элемент множества A, поэтому пишем ${x} ∈ A.` },
      { text: `{${x}} ⊂ A`, valid: true, why: `{${x}} — одноэлементное множество, все его элементы есть в A, поэтому {${x}} ⊂ A.` },
      { text: `${x} ⊂ A`, valid: false, why: `Неверно: ${x} — это число (элемент), а знак ⊂ ставится только между множествами.` },
      { text: `{${x}} ∈ A`, valid: false, why: `Неверно: элементами A являются числа, а {${x}} — это множество. Нужно писать {${x}} ⊂ A.` },
      { text: `∅ ⊂ A`, valid: true, why: `Пустое множество ∅ является подмножеством любого множества.` },
      { text: `${x} ∉ A`, valid: false, why: `Неверно: число ${x} входит в множество A.` }
    ];

    const trues = statements.filter(s => s.valid);
    const falses = statements.filter(s => !s.valid);
    const correct = pickRandom(trues);
    const wrongs = shuffle(falses).slice(0, 3);
    const all = shuffle([correct, ...wrongs]);
    const correctIndex = all.indexOf(correct);

    return makeChoiceTask({
      category: 'subsets',
      catName: 'Элемент и подмножество',
      prompt: 'Какое утверждение является ВЕРНЫМ?',
      questionText: `Дано множество <strong>A = ${formatSet(elems)}</strong>.`,
      options: all.map(s => s.text),
      correctIndex,
      hint: 'Помните разницу: элемент ∈ множество, а подмножество ⊂ множество. Пустое множество ∅ — подмножество любого множества.',
      solutionSteps: [
        correct.why
      ]
    });
  }

  /* =========================================================================
   * 3. ПЕРЕСЕЧЕНИЕ МНОЖЕСТВ (∩)
   * ========================================================================= */

  function genIntersectionSets() {
    const pool = pickDistinctPool(1, 18, 8);
    const both = uniqueSorted(pool.slice(0, randInt(2, 3)));
    const onlyA = uniqueSorted(pool.slice(3, 5));
    const onlyB = uniqueSorted(pool.slice(5, 8));

    const setA = uniqueSorted([...onlyA, ...both]);
    const setB = uniqueSorted([...onlyB, ...both]);
    const union = unionSets(setA, setB);

    const { options, correctIndex } = buildSetOptions(both, [
      union,
      onlyA,
      uniqueSorted([...both, onlyB[0]])
    ]);

    const useVenn = Math.random() < 0.5;
    const svgHtml = useVenn ? buildVennSvg(onlyA, both, onlyB, { highlight: 'intersection' }) : '';

    return makeChoiceTask({
      category: 'intersection',
      catName: 'Пересечение множеств (∩)',
      prompt: 'Найдите пересечение множеств A ∩ B:',
      questionText: `Даны множества <strong>A = ${formatSet(setA)}</strong> и <strong>B = ${formatSet(setB)}</strong>.<br>Чему равно <strong>A ∩ B</strong>?`,
      svgHtml,
      options,
      correctIndex,
      hint: 'Пересечение A ∩ B — это множество, состоящее только из ОБЩИХ элементов A и B.',
      solutionSteps: [
        `Найдём элементы, которые одновременно есть и в A = ${formatSet(setA)}, и в B = ${formatSet(setB)}.`,
        `Общие элементы: <strong>${formatSet(both)}</strong>.`
      ]
    });
  }

  function genIntersectionDivisors() {
    const pairs = [
      { a: 12, b: 18 },
      { a: 12, b: 16 },
      { a: 15, b: 20 },
      { a: 18, b: 24 },
      { a: 10, b: 15 },
      { a: 16, b: 24 }
    ];
    const p = pickRandom(pairs);
    const dA = getDivisors(p.a);
    const dB = getDivisors(p.b);
    const inter = intersectSets(dA, dB);
    const union = unionSets(dA, dB);

    const { options, correctIndex } = buildSetOptions(inter, [
      union,
      diffSets(dA, dB),
      inter.filter(x => x !== 1)
    ]);

    return makeChoiceTask({
      category: 'intersection',
      catName: 'Пересечение делителей',
      prompt: 'Найдите пересечение множеств делителей:',
      questionText: `Пусть D(${p.a}) — множество делителей числа ${p.a}, а D(${p.b}) — множество делителей числа ${p.b}.<br>Чему равно <strong>D(${p.a}) ∩ D(${p.b})</strong>?`,
      options,
      correctIndex,
      hint: 'Выпишите делители каждого числа и выберите те, которые встречаются в обоих списках (общие делители).',
      solutionSteps: [
        `D(${p.a}) = ${formatSet(dA)}.`,
        `D(${p.b}) = ${formatSet(dB)}.`,
        `Общие делители: D(${p.a}) ∩ D(${p.b}) = <strong>${formatSet(inter)}</strong>.`
      ]
    });
  }

  function genIntersectionCountOrEmpty() {
    const isDisjoint = Math.random() < 0.35;
    if (isDisjoint) {
      const pool = pickDistinctPool(1, 16, 6);
      const setA = uniqueSorted(pool.slice(0, 3));
      const setB = uniqueSorted(pool.slice(3, 6));
      const union = unionSets(setA, setB);

      const { options, correctIndex } = buildSetOptions([], [
        union,
        [setA[0]],
        [setB[0]]
      ]);

      return makeChoiceTask({
        category: 'intersection',
        catName: 'Пересечение множеств (∩)',
        prompt: 'Найдите пересечение множеств A ∩ B:',
        questionText: `Даны множества <strong>A = ${formatSet(setA)}</strong> и <strong>B = ${formatSet(setB)}</strong>.<br>Чему равно <strong>A ∩ B</strong>?`,
        svgHtml: buildVennSvg(setA, [], setB, { highlight: 'intersection' }),
        options,
        correctIndex,
        hint: 'Если у двух множеств нет ни одного общего элемента, их пересечение — пустое множество (∅).',
        solutionSteps: [
          `Сравним элементы A = ${formatSet(setA)} и B = ${formatSet(setB)}.`,
          `Общих элементов нет, значит пересечение пусто: <strong>A ∩ B = ∅</strong>.`
        ]
      });
    }

    const pool = pickDistinctPool(1, 20, 9);
    const both = uniqueSorted(pool.slice(0, randInt(2, 4)));
    const onlyA = uniqueSorted(pool.slice(4, 6));
    const onlyB = uniqueSorted(pool.slice(6, 9));
    const setA = uniqueSorted([...onlyA, ...both]);
    const setB = uniqueSorted([...onlyB, ...both]);

    return makeNumericTask({
      category: 'intersection',
      catName: 'Пересечение на диаграмме',
      prompt: 'Сколько элементов в пересечении A ∩ B?',
      questionText: `По диаграмме Эйлера–Венна определите, сколько элементов принадлежит пересечению <strong>A ∩ B</strong>.`,
      svgHtml: buildVennSvg(onlyA, both, onlyB, { highlight: 'intersection' }),
      answerNum: both.length,
      hint: 'Пересечение A ∩ B находится в общей центральной части, где круги A и B накладываются друг на друга.',
      solutionSteps: [
        `Множество A = ${formatSet(setA)}, множество B = ${formatSet(setB)}.`,
        `В общей области пересечения лежат элементы ${formatSet(both)}.`,
        `Всего в пересечении <strong>${both.length}</strong> элементов.`
      ]
    });
  }

  /* =========================================================================
   * 4. ОБЪЕДИНЕНИЕ МНОЖЕСТВ (∪) И ФОРМУЛА ВКЛЮЧЕНИЙ-ИСКЛЮЧЕНИЙ
   * ========================================================================= */

  function genUnionSets() {
    const pool = pickDistinctPool(1, 18, 8);
    const both = uniqueSorted(pool.slice(0, 2));
    const onlyA = uniqueSorted(pool.slice(2, 4));
    const onlyB = uniqueSorted(pool.slice(4, 6));

    const setA = uniqueSorted([...onlyA, ...both]);
    const setB = uniqueSorted([...onlyB, ...both]);
    const union = unionSets(setA, setB);

    const { options, correctIndex } = buildSetOptions(union, [
      both,
      uniqueSorted([...onlyA, ...onlyB]),
      diffSets(union, [both[0]])
    ]);

    const useVenn = Math.random() < 0.5;
    const svgHtml = useVenn ? buildVennSvg(onlyA, both, onlyB, { highlight: 'union' }) : '';

    return makeChoiceTask({
      category: 'union',
      catName: 'Объединение множеств (∪)',
      prompt: 'Найдите объединение множеств A ∪ B:',
      questionText: `Даны множества <strong>A = ${formatSet(setA)}</strong> и <strong>B = ${formatSet(setB)}</strong>.<br>Чему равно <strong>A ∪ B</strong>?`,
      svgHtml,
      options,
      correctIndex,
      hint: 'Объединение A ∪ B собирает ВСЕ элементы из обоих множеств, но повторяющиеся элементы записываются только один раз!',
      solutionSteps: [
        `Возьмём все элементы из A = ${formatSet(setA)} и добавим недостающие элементы из B = ${formatSet(setB)}.`,
        `Общие элементы (${formatSet(both)}) не дублируем.`,
        `Получаем: A ∪ B = <strong>${formatSet(union)}</strong>.`
      ]
    });
  }

  function genUnionCount() {
    const pool = pickDistinctPool(1, 20, 9);
    const both = uniqueSorted(pool.slice(0, randInt(1, 3)));
    const onlyA = uniqueSorted(pool.slice(3, 6));
    const onlyB = uniqueSorted(pool.slice(6, 9));
    const setA = uniqueSorted([...onlyA, ...both]);
    const setB = uniqueSorted([...onlyB, ...both]);
    const union = unionSets(setA, setB);

    return makeNumericTask({
      category: 'union',
      catName: 'Мощность объединения',
      prompt: 'Сколько элементов в объединении A ∪ B?',
      questionText: `Даны множества <strong>A = ${formatSet(setA)}</strong> и <strong>B = ${formatSet(setB)}</strong>.<br>Сколько элементов содержит их объединение <strong>A ∪ B</strong>?`,
      svgHtml: buildVennSvg(onlyA, both, onlyB, { highlight: 'union' }),
      answerNum: union.length,
      hint: 'Можно посчитать все уникальные элементы на диаграмме или воспользоваться формулой: n(A) + n(B) − n(A ∩ B).',
      solutionSteps: [
        `В множестве A элементов: ${setA.length}, в B: ${setB.length}, общих: ${both.length}.`,
        `По формуле: ${setA.length} + ${setB.length} − ${both.length} = <strong>${union.length}</strong>.`,
        `Проверка по списку: A ∪ B = ${formatSet(union)}.`
      ]
    });
  }

  function genVennWordProblem() {
    const scenarios = [
      { aName: 'математику', bName: 'информатику', item: 'школьников' },
      { aName: 'футбол', bName: 'плавание', item: 'ребят' },
      { aName: 'английский', bName: 'робототехнику', item: 'учеников' },
      { aName: 'шахматы', bName: 'рисование', item: 'детей' }
    ];
    const sc = pickRandom(scenarios);
    const onlyA = randInt(4, 11);
    const onlyB = randInt(4, 11);
    const both = randInt(2, 6);
    const nA = onlyA + both;
    const nB = onlyB + both;
    const total = nA + nB - both;

    const svgHtml = buildVennSvg(
      [`только ${onlyA}`],
      [`оба: ${both}`],
      [`только ${onlyB}`],
      { labelA: `A (${nA})`, labelB: `B (${nB})`, highlight: 'union' }
    );

    return makeNumericTask({
      category: 'union',
      catName: 'Задача на круги Эйлера',
      prompt: 'Решите задачу с помощью объединения множеств:',
      questionText: `На кружок по ${sc.aName} ходят <strong>${nA}</strong> ${sc.item}, на кружок по ${sc.bName} — <strong>${nB}</strong> ${sc.item}, а на оба кружка сразу — <strong>${both}</strong>.<br>Сколько всего ${sc.item} посещают хотя бы один из этих кружков?`,
      svgHtml,
      answerNum: total,
      hint: 'Если просто сложить оба кружка, те, кто ходит на оба, посчитаются дважды! Вычтите их один раз.',
      solutionSteps: [
        `Сложим участников обоих кружков: ${nA} + ${nB} = ${nA + nB}.`,
        `Вычтем ${both} ${sc.item}, которые ходят на оба кружка (их посчитали дважды):`,
        `${nA + nB} − ${both} = <strong>${total}</strong>.`
      ]
    });
  }

  /* =========================================================================
   * 5. РАЗНОСТЬ МНОЖЕСТВ (\)
   * ========================================================================= */

  function genDifferenceSets() {
    const pool = pickDistinctPool(1, 18, 8);
    const both = uniqueSorted(pool.slice(0, randInt(2, 3)));
    const onlyA = uniqueSorted(pool.slice(3, 5));
    const onlyB = uniqueSorted(pool.slice(5, 8));

    const setA = uniqueSorted([...onlyA, ...both]);
    const setB = uniqueSorted([...onlyB, ...both]);
    const askAminusB = Math.random() < 0.55;

    const correct = askAminusB ? onlyA : onlyB;
    const otherDiff = askAminusB ? onlyB : onlyA;
    const expr = askAminusB ? 'A \\ B' : 'B \\ A';
    const first = askAminusB ? 'A' : 'B';
    const second = askAminusB ? 'B' : 'A';

    const { options, correctIndex } = buildSetOptions(correct, [
      otherDiff,
      both,
      symDiffSets(setA, setB),
      unionSets(setA, setB)
    ]);

    const useVenn = Math.random() < 0.55;
    const svgHtml = useVenn
      ? buildVennSvg(onlyA, both, onlyB, { highlight: askAminusB ? 'onlyA' : 'onlyB' })
      : '';

    return makeChoiceTask({
      category: 'difference',
      catName: 'Разность множеств (\\)',
      prompt: `Найдите разность множеств ${expr}:`,
      questionText: `Даны множества <strong>A = ${formatSet(setA)}</strong> и <strong>B = ${formatSet(setB)}</strong>.<br>Чему равна разность <strong>${expr}</strong>?`,
      svgHtml,
      options,
      correctIndex,
      hint: `Разность ${expr} содержит элементы, которые есть в ${first}, но отсутствуют в ${second}.`,
      solutionSteps: [
        `Возьмём все элементы множества ${first} = ${formatSet(askAminusB ? setA : setB)}.`,
        `Удалим из них общие элементы из ${first} ∩ ${second} = ${formatSet(both)}, так как они входят в ${second}.`,
        `Остаётся разность: ${expr} = <strong>${formatSet(correct)}</strong>.`
      ]
    });
  }

  function genDifferenceVennCount() {
    const pool = pickDistinctPool(1, 20, 9);
    const both = uniqueSorted(pool.slice(0, randInt(2, 3)));
    const onlyA = uniqueSorted(pool.slice(3, 6));
    const onlyB = uniqueSorted(pool.slice(6, 9));
    const setA = uniqueSorted([...onlyA, ...both]);
    const setB = uniqueSorted([...onlyB, ...both]);

    const askAminusB = Math.random() < 0.5;
    const target = askAminusB ? onlyA : onlyB;
    const expr = askAminusB ? 'A \\ B' : 'B \\ A';

    return makeNumericTask({
      category: 'difference',
      catName: 'Разность на диаграмме',
      prompt: `Сколько элементов в разности ${expr}?`,
      questionText: `По диаграмме Эйлера–Венна определите, сколько элементов содержит разность <strong>${expr}</strong>.`,
      svgHtml: buildVennSvg(onlyA, both, onlyB, { highlight: askAminusB ? 'onlyA' : 'onlyB' }),
      answerNum: target.length,
      hint: `Разность ${expr} — это элементы, лежащие только в ${askAminusB ? 'A' : 'B'} (без центральной общей части).`,
      solutionSteps: [
        `Множество A = ${formatSet(setA)}, множество B = ${formatSet(setB)}.`,
        `В области ${expr} (вне пересечения) лежат элементы ${formatSet(target)}.`,
        `Их количество равно <strong>${target.length}</strong>.`
      ]
    });
  }

  function genDifferenceDivisors() {
    const pairs = [
      { a: 12, b: 18 },
      { a: 16, b: 12 },
      { a: 20, b: 15 },
      { a: 24, b: 18 },
      { a: 18, b: 12 }
    ];
    const p = pickRandom(pairs);
    const dA = getDivisors(p.a);
    const dB = getDivisors(p.b);
    const diff = diffSets(dA, dB);
    const inter = intersectSets(dA, dB);

    const { options, correctIndex } = buildSetOptions(diff, [
      diffSets(dB, dA),
      inter,
      symDiffSets(dA, dB)
    ]);

    return makeChoiceTask({
      category: 'difference',
      catName: 'Разность делителей',
      prompt: 'Найдите разность множеств делителей:',
      questionText: `Пусть D(${p.a}) и D(${p.b}) — множества делителей чисел ${p.a} и ${p.b}.<br>Чему равна разность <strong>D(${p.a}) \\ D(${p.b})</strong>?`,
      options,
      correctIndex,
      hint: `Выпишите все делители числа ${p.a} и вычеркните те, на которые делится ${p.b}.`,
      solutionSteps: [
        `D(${p.a}) = ${formatSet(dA)}.`,
        `D(${p.b}) = ${formatSet(dB)}.`,
        `Убираем общие делители ${formatSet(inter)} из D(${p.a}) и получаем: <strong>${formatSet(diff)}</strong>.`
      ]
    });
  }

  /* =========================================================================
   * 6. СИММЕТРИЧЕСКАЯ РАЗНОСТЬ (△)
   * ========================================================================= */

  function genSymDifferenceSets() {
    const pool = pickDistinctPool(1, 18, 8);
    const both = uniqueSorted(pool.slice(0, randInt(2, 3)));
    const onlyA = uniqueSorted(pool.slice(3, 5));
    const onlyB = uniqueSorted(pool.slice(5, 8));

    const setA = uniqueSorted([...onlyA, ...both]);
    const setB = uniqueSorted([...onlyB, ...both]);
    const sym = symDiffSets(setA, setB);

    const { options, correctIndex } = buildSetOptions(sym, [
      both,
      unionSets(setA, setB),
      onlyA,
      onlyB
    ]);

    const useVenn = Math.random() < 0.55;
    const svgHtml = useVenn ? buildVennSvg(onlyA, both, onlyB, { highlight: 'sym' }) : '';

    return makeChoiceTask({
      category: 'sym_difference',
      catName: 'Симметрическая разность (△)',
      prompt: 'Найдите симметрическую разность A △ B:',
      questionText: `Даны множества <strong>A = ${formatSet(setA)}</strong> и <strong>B = ${formatSet(setB)}</strong>.<br>Чему равна симметрическая разность <strong>A △ B</strong>?`,
      svgHtml,
      options,
      correctIndex,
      hint: 'A △ B = (A \\ B) ∪ (B \\ A) — это элементы, которые входят ровно в одно из множеств (без пересечения).',
      solutionSteps: [
        `Только в A: A \\ B = ${formatSet(onlyA)}.`,
        `Только в B: B \\ A = ${formatSet(onlyB)}.`,
        `Объединяем эти части (без пересечения ${formatSet(both)}): A △ B = <strong>${formatSet(sym)}</strong>.`
      ]
    });
  }

  function genSymDifferenceVennCount() {
    const pool = pickDistinctPool(1, 20, 9);
    const both = uniqueSorted(pool.slice(0, randInt(2, 3)));
    const onlyA = uniqueSorted(pool.slice(3, 6));
    const onlyB = uniqueSorted(pool.slice(6, 9));
    const sym = uniqueSorted([...onlyA, ...onlyB]);

    return makeNumericTask({
      category: 'sym_difference',
      catName: 'Симм. разность на диаграмме',
      prompt: 'Сколько элементов в симметрической разности A △ B?',
      questionText: `По диаграмме Эйлера–Венна найдите количество элементов в симметрической разности <strong>A △ B</strong>.`,
      svgHtml: buildVennSvg(onlyA, both, onlyB, { highlight: 'sym' }),
      answerNum: sym.length,
      hint: 'Посчитайте все элементы в A и B, кроме тех, которые лежат в центральном пересечении A ∩ B.',
      solutionSteps: [
        `В области A \\ B элементов: ${onlyA.length} (${formatSet(onlyA)}).`,
        `В области B \\ A элементов: ${onlyB.length} (${formatSet(onlyB)}).`,
        `Всего в A △ B: ${onlyA.length} + ${onlyB.length} = <strong>${sym.length}</strong>.`
      ]
    });
  }

  function genSymDifferenceCardinality() {
    const onlyA = randInt(3, 9);
    const onlyB = randInt(3, 9);
    const both = randInt(2, 5);
    const nA = onlyA + both;
    const nB = onlyB + both;
    const ans = onlyA + onlyB;

    return makeNumericTask({
      category: 'sym_difference',
      catName: 'Мощность симм. разности',
      prompt: 'Найдите количество элементов в A △ B:',
      questionText: `В множестве A всего <strong>${nA}</strong> элементов, в множестве B — <strong>${nB}</strong> элементов, а в их пересечении A ∩ B — <strong>${both}</strong> элемента.<br>Сколько элементов содержит симметрическая разность <strong>A △ B</strong>?`,
      answerNum: ans,
      hint: 'Вычтите общие элементы (A ∩ B) из каждого множества: n(A △ B) = (n(A) − n(A ∩ B)) + (n(B) − n(A ∩ B)).',
      solutionSteps: [
        `Найдём число элементов только в A: ${nA} − ${both} = ${onlyA}.`,
        `Найдём число элементов только в B: ${nB} − ${both} = ${onlyB}.`,
        `Сложим эти части: ${onlyA} + ${onlyB} = <strong>${ans}</strong>.`
      ]
    });
  }

  /* =========================================================================
   * 7. ДОПОЛНЕНИЕ ПОДМНОЖЕСТВА (Ā = U \ A)
   * ========================================================================= */

  function genComplementSubset() {
    const pool = uniqueSorted(pickDistinctPool(1, 16, randInt(6, 8)));
    const subSize = randInt(2, 4);
    const sub = uniqueSorted(shuffle(pool).slice(0, subSize));
    const comp = diffSets(pool, sub);

    const { options, correctIndex } = buildSetOptions(comp, [
      sub,
      pool,
      uniqueSorted([...comp, sub[0]]),
      comp.slice(1)
    ]);

    const useSvg = Math.random() < 0.6;
    const svgHtml = useSvg
      ? buildSubsetComplementSvg(comp, sub, { labelSup: 'U', labelSub: 'A ⊂ U' })
      : '';

    return makeChoiceTask({
      category: 'complement',
      catName: 'Дополнение множества (Ā)',
      prompt: 'Найдите дополнение подмножества A до множества U:',
      questionText: `Дано множество <strong>U = ${formatSet(pool)}</strong> и его подмножество <strong>A = ${formatSet(sub)}</strong> (A ⊂ U).<br>Чему равно дополнение <strong>Ā = U \\ A</strong>?`,
      svgHtml,
      options,
      correctIndex,
      hint: 'Дополнение Ā состоит из всех элементов множества U, которые НЕ входят в подмножество A.',
      solutionSteps: [
        `Уберём из множества U = ${formatSet(pool)} все элементы подмножества A = ${formatSet(sub)}.`,
        `Остаются элементы снаружи от A: Ā = <strong>${formatSet(comp)}</strong>.`
      ]
    });
  }

  function genComplementDivisors() {
    const pairs = [
      { sup: 12, sub: 4 },
      { sup: 12, sub: 6 },
      { sup: 18, sub: 6 },
      { sup: 18, sub: 9 },
      { sup: 20, sub: 10 },
      { sup: 24, sub: 8 },
      { sup: 16, sub: 4 }
    ];
    const p = pickRandom(pairs);
    const dSup = getDivisors(p.sup);
    const dSub = getDivisors(p.sub);
    const comp = diffSets(dSup, dSub);

    const { options, correctIndex } = buildSetOptions(comp, [
      dSub,
      dSup,
      comp.filter(x => x !== p.sup)
    ]);

    return makeChoiceTask({
      category: 'complement',
      catName: 'Дополнение подмножества',
      prompt: `Найдите дополнение D(${p.sub}) до D(${p.sup}):`,
      questionText: `Известно, что множество делителей <strong>D(${p.sub}) ⊂ D(${p.sup})</strong>.<br>Найдите дополнение подмножества D(${p.sub}) до множества D(${p.sup}) (то есть <strong>D(${p.sup}) \\ D(${p.sub})</strong>).`,
      svgHtml: buildSubsetComplementSvg(comp, dSub, { labelSup: `D(${p.sup})`, labelSub: `D(${p.sub})` }),
      options,
      correctIndex,
      hint: `Выпишите все делители числа ${p.sup} и исключите из них делители числа ${p.sub}.`,
      solutionSteps: [
        `D(${p.sup}) = ${formatSet(dSup)}.`,
        `D(${p.sub}) = ${formatSet(dSub)}.`,
        `Дополнение: D(${p.sup}) \\ D(${p.sub}) = <strong>${formatSet(comp)}</strong>.`
      ]
    });
  }

  function genComplementCount() {
    const total = randInt(8, 12);
    const universe = Array.from({ length: total }, (_, i) => i + 1);
    const subSize = randInt(3, 5);
    const sub = uniqueSorted(shuffle(universe).slice(0, subSize));
    const comp = diffSets(universe, sub);

    return makeNumericTask({
      category: 'complement',
      catName: 'Мощность дополнения',
      prompt: 'Сколько элементов содержит дополнение Ā?',
      questionText: `Дано множество <strong>U = {1, 2, …, ${total}}</strong> и его подмножество <strong>A = ${formatSet(sub)}</strong>.<br>Сколько элементов входит в дополнение <strong>Ā</strong>?`,
      svgHtml: buildSubsetComplementSvg(comp, sub, { labelSup: `U (1..${total})`, labelSub: 'A ⊂ U' }),
      answerNum: comp.length,
      hint: 'Так как A ⊂ U, число элементов дополнения равно разности размеров: n(Ā) = n(U) − n(A).',
      solutionSteps: [
        `Во множестве U всего ${total} элементов, в подмножестве A — ${sub.length} элементов.`,
        `Найдём число элементов вне A: ${total} − ${sub.length} = <strong>${comp.length}</strong>.`,
        `Элементы дополнения: Ā = ${formatSet(comp)}.`
      ]
    });
  }

  /* =========================================================================
   * 8. СМЕШАННЫЕ ВЫРАЖЕНИЯ
   * ========================================================================= */

  function genMixedThreeSetsExpr() {
    const pool = pickDistinctPool(1, 12, 9);
    const A = uniqueSorted(pool.slice(0, 4));
    const B = uniqueSorted([pool[1], pool[2], pool[4], pool[5]]);
    const C = uniqueSorted([pool[0], pool[2], pool[4], pool[6], pool[7]]);

    const templates = [
      {
        expr: '(A ∪ B) ∩ C',
        step1Label: 'A ∪ B',
        step1Val: unionSets(A, B),
        ans: intersectSets(unionSets(A, B), C),
        wrong1: unionSets(intersectSets(A, B), C),
        wrong2: diffSets(unionSets(A, B), C),
        wrong3: intersectSets(A, C)
      },
      {
        expr: '(A ∩ B) ∪ C',
        step1Label: 'A ∩ B',
        step1Val: intersectSets(A, B),
        ans: unionSets(intersectSets(A, B), C),
        wrong1: intersectSets(unionSets(A, B), C),
        wrong2: diffSets(C, intersectSets(A, B)),
        wrong3: intersectSets(A, B)
      },
      {
        expr: '(A ∪ B) \\ C',
        step1Label: 'A ∪ B',
        step1Val: unionSets(A, B),
        ans: diffSets(unionSets(A, B), C),
        wrong1: diffSets(C, unionSets(A, B)),
        wrong2: intersectSets(unionSets(A, B), C),
        wrong3: symDiffSets(unionSets(A, B), C)
      },
      {
        expr: '(A \\ B) ∪ C',
        step1Label: 'A \\ B',
        step1Val: diffSets(A, B),
        ans: unionSets(diffSets(A, B), C),
        wrong1: unionSets(diffSets(B, A), C),
        wrong2: intersectSets(diffSets(A, B), C),
        wrong3: diffSets(A, unionSets(B, C))
      },
      {
        expr: '(A △ B) ∩ C',
        step1Label: 'A △ B',
        step1Val: symDiffSets(A, B),
        ans: intersectSets(symDiffSets(A, B), C),
        wrong1: intersectSets(unionSets(A, B), C),
        wrong2: symDiffSets(A, B),
        wrong3: diffSets(C, symDiffSets(A, B))
      }
    ];

    const t = pickRandom(templates);
    const { options, correctIndex } = buildSetOptions(t.ans, [t.wrong1, t.wrong2, t.wrong3]);

    return makeChoiceTask({
      category: 'mixed',
      catName: 'Смешанные выражения',
      prompt: 'Вычислите значение выражения со множествами:',
      questionText: `Даны множества:<br><strong>A = ${formatSet(A)}</strong>, <strong>B = ${formatSet(B)}</strong>, <strong>C = ${formatSet(C)}</strong>.<br>Найдите <strong>${t.expr}</strong>.`,
      options,
      correctIndex,
      hint: 'Сначала выполните действие внутри скобок, а затем примените вторую операцию к полученному множеству.',
      solutionSteps: [
        `Шаг 1 (в скобках): ${t.step1Label} = ${formatSet(t.step1Val)}.`,
        `Шаг 2: вычисляем ${t.expr} = <strong>${formatSet(t.ans)}</strong>.`
      ]
    });
  }

  function genMixedWithComplement() {
    const uMax = randInt(7, 9);
    const U = Array.from({ length: uMax }, (_, i) => i + 1);
    const A = uniqueSorted(shuffle(U).slice(0, 4));
    const B = uniqueSorted(shuffle(U).slice(0, 4));

    const unionAB = unionSets(A, B);
    const interAB = intersectSets(A, B);
    const compA = diffSets(U, A);
    const compB = diffSets(U, B);

    const templates = [
      {
        expr: 'U \\ (A ∪ B)',
        step1: `A ∪ B = ${formatSet(unionAB)}`,
        ans: diffSets(U, unionAB),
        wrongs: [diffSets(U, interAB), unionAB, compA]
      },
      {
        expr: 'U \\ (A ∩ B)',
        step1: `A ∩ B = ${formatSet(interAB)}`,
        ans: diffSets(U, interAB),
        wrongs: [diffSets(U, unionAB), interAB, symDiffSets(A, B)]
      },
      {
        expr: '(U \\ A) ∩ B',
        step1: `Ā = U \\ A = ${formatSet(compA)}`,
        ans: intersectSets(compA, B),
        wrongs: [diffSets(A, B), interAB, unionSets(compA, B)]
      },
      {
        expr: '(U \\ B) ∪ A',
        step1: `B̄ = U \\ B = ${formatSet(compB)}`,
        ans: unionSets(compB, A),
        wrongs: [diffSets(B, A), unionAB, intersectSets(compB, A)]
      }
    ];

    const t = pickRandom(templates);
    const { options, correctIndex } = buildSetOptions(t.ans, t.wrongs);

    return makeChoiceTask({
      category: 'mixed',
      catName: 'Смешанные выражения с дополнением',
      prompt: 'Вычислите выражение в универсальном множестве U:',
      questionText: `Пусть <strong>U = ${formatSet(U)}</strong>, а его подмножества <strong>A = ${formatSet(A)}</strong> и <strong>B = ${formatSet(B)}</strong>.<br>Найдите <strong>${t.expr}</strong>.`,
      options,
      correctIndex,
      hint: 'Сначала найдите множество в скобках (или дополнение до U), а затем выполните оставшееся действие.',
      solutionSteps: [
        `Шаг 1: ${t.step1}.`,
        `Шаг 2: получаем ${t.expr} = <strong>${formatSet(t.ans)}</strong>.`
      ]
    });
  }

  function genMixedCardinality() {
    const uMax = randInt(10, 14);
    const U = Array.from({ length: uMax }, (_, i) => i + 1);
    const pool = shuffle(U);
    const both = uniqueSorted(pool.slice(0, 2));
    const onlyA = uniqueSorted(pool.slice(2, 5));
    const onlyB = uniqueSorted(pool.slice(5, 7));
    const A = uniqueSorted([...onlyA, ...both]);
    const B = uniqueSorted([...onlyB, ...both]);
    const unionAB = unionSets(A, B);
    const outsideCount = U.length - unionAB.length;

    const askComplementUnion = Math.random() < 0.5;
    if (askComplementUnion) {
      return makeNumericTask({
        category: 'mixed',
        catName: 'Смешанная задача',
        prompt: 'Сколько элементов в множестве U \\ (A ∪ B)?',
        questionText: `В универсальном множестве <strong>U = {1, 2, …, ${uMax}}</strong> выбраны подмножества <strong>A = ${formatSet(A)}</strong> и <strong>B = ${formatSet(B)}</strong>.<br>Сколько элементов не входят ни в A, ни в B — то есть содержатся в <strong>U \\ (A ∪ B)</strong>?`,
        answerNum: outsideCount,
        hint: 'Найдите размер объединения A ∪ B (без повторного учёта общих элементов) и вычтите его из размера U.',
        solutionSteps: [
          `Объединение A ∪ B = ${formatSet(unionAB)} содержит ${unionAB.length} элементов.`,
          `Всего в U элементов: ${uMax}.`,
          `Вне A ∪ B остаётся: ${uMax} − ${unionAB.length} = <strong>${outsideCount}</strong>.`
        ]
      });
    }

    const C = uniqueSorted(pool.slice(1, 5));
    const exprRes = diffSets(unionAB, C);
    return makeNumericTask({
      category: 'mixed',
      catName: 'Мощность выражения',
      prompt: 'Сколько элементов в множестве (A ∪ B) \\ C?',
      questionText: `Даны множества <strong>A = ${formatSet(A)}</strong>, <strong>B = ${formatSet(B)}</strong> и <strong>C = ${formatSet(C)}</strong>.<br>Сколько элементов содержит множество <strong>(A ∪ B) \\ C</strong>?`,
      answerNum: exprRes.length,
      hint: 'Сначала объедините A и B, затем уберите из результата все элементы, которые встречаются в C.',
      solutionSteps: [
        `Объединение A ∪ B = ${formatSet(unionAB)}.`,
        `Удаляем элементы множества C = ${formatSet(C)}: остаётся ${formatSet(exprRes)}.`,
        `Количество элементов равно <strong>${exprRes.length}</strong>.`
      ]
    });
  }

  const GENERATORS = {
    elements: [genMembershipSign, genMembershipDescriptor, genWordLettersCount, genDivisorsSet],
    subsets: [genSubsetSign, genPickSubset, genElementVsSubsetTrap],
    intersection: [genIntersectionSets, genIntersectionDivisors, genIntersectionCountOrEmpty],
    union: [genUnionSets, genUnionCount, genVennWordProblem],
    difference: [genDifferenceSets, genDifferenceVennCount, genDifferenceDivisors],
    sym_difference: [genSymDifferenceSets, genSymDifferenceVennCount, genSymDifferenceCardinality],
    complement: [genComplementSubset, genComplementDivisors, genComplementCount],
    mixed: [genMixedThreeSetsExpr, genMixedWithComplement, genMixedCardinality]
  };

  function generateTask(category = 'all') {
    const keys = Object.keys(GENERATORS);
    const normalized = String(category || 'all').replace(/^sets5_/, '');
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
        displayAnswer: task.displayAnswer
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
      return { isCorrect: true, displayAnswer: task.displayAnswer };
    }

    return { isCorrect: false, displayAnswer: task.displayAnswer };
  }

  return {
    generateTask,
    checkAnswer,
    GENERATORS,
    formatSet,
    intersectSets,
    unionSets,
    diffSets,
    symDiffSets
  };
}));
