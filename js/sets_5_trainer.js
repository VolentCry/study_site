/**
 * Тренажёр по математике · 5 класс
 * «Множества и операции над ними: множества, подмножества,
 * принадлежность (∈, ∉), пересечение (∩), объединение (∪)»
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

  /**
   * Строит компактную SVG-диаграмму Эйлера–Венна для двух множеств A и B.
   * Поддерживает режим подсветки: 'none', 'intersection', 'union'.
   */
  function buildVennSvg(onlyA, both, onlyB, opts = {}) {
    const labelA = opts.labelA || 'A';
    const labelB = opts.labelB || 'B';
    const highlight = opts.highlight || 'none';
    const hideItems = Boolean(opts.hideItems);

    const w = 360;
    const h = 210;
    const cxA = 135;
    const cxB = 225;
    const cy = 110;
    const r = 74;

    const fillA = highlight === 'union'
      ? 'rgba(16, 185, 129, 0.22)'
      : 'rgba(54, 95, 145, 0.14)';
    const fillB = highlight === 'union'
      ? 'rgba(16, 185, 129, 0.22)'
      : 'rgba(183, 70, 78, 0.14)';

    let interFill = '';
    if (highlight === 'intersection') {
      interFill = `
        <defs>
          <clipPath id="clipA_${cxA}"><circle cx="${cxA}" cy="${cy}" r="${r}"/></clipPath>
        </defs>
        <circle cx="${cxB}" cy="${cy}" r="${r}" fill="rgba(126, 87, 194, 0.30)" clip-path="url(#clipA_${cxA})"/>
      `;
    }

    function renderList(items, x, startY, stepY, color) {
      if (hideItems || !items || items.length === 0) return '';
      const shown = items.slice(0, 5);
      return shown.map((val, idx) => {
        const y = startY + idx * stepY;
        return `<text x="${x}" y="${y}" fill="${color}" font-family="Onest, sans-serif" font-size="14" font-weight="700" text-anchor="middle">${val}</text>`;
      }).join('');
    }

    const stepA = onlyA.length > 3 ? 20 : 24;
    const startA = cy - ((Math.min(onlyA.length, 5) - 1) * stepA) / 2 + 5;
    const stepBoth = both.length > 3 ? 20 : 24;
    const startBoth = cy - ((Math.min(both.length, 5) - 1) * stepBoth) / 2 + 5;
    const stepB = onlyB.length > 3 ? 20 : 24;
    const startB = cy - ((Math.min(onlyB.length, 5) - 1) * stepB) / 2 + 5;

    return `
      <div class="sets-svg-wrap" style="display:flex; justify-content:center; margin:14px 0 4px;">
        <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" class="sets-venn-svg" style="max-width:100%; height:auto; border-radius:12px;">
          <rect x="0" y="0" width="${w}" height="${h}" rx="12" fill="var(--stage-bg, #f8f6f0)" stroke="var(--line, rgba(38,63,97,0.18))" stroke-width="1"/>
          <circle cx="${cxA}" cy="${cy}" r="${r}" fill="${fillA}" stroke="var(--set-a, #365f91)" stroke-width="2.5"/>
          <circle cx="${cxB}" cy="${cy}" r="${r}" fill="${fillB}" stroke="var(--set-b, #b7464e)" stroke-width="2.5"/>
          ${interFill}
          <text x="${cxA - 48}" y="30" fill="var(--set-a, #365f91)" font-family="Unbounded, Onest, sans-serif" font-size="15" font-weight="800" text-anchor="middle">${labelA}</text>
          <text x="${cxB + 48}" y="30" fill="var(--set-b, #b7464e)" font-family="Unbounded, Onest, sans-serif" font-size="15" font-weight="800" text-anchor="middle">${labelB}</text>
          ${renderList(onlyA, cxA - 36, startA, stepA, 'var(--ink, #202a3a)')}
          ${renderList(both, 180, startBoth, stepBoth, 'var(--set-both, #6d28d9)')}
          ${renderList(onlyB, cxB + 36, startB, stepB, 'var(--ink, #202a3a)')}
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

  const GENERATORS = {
    elements: [genMembershipSign, genMembershipDescriptor, genWordLettersCount, genDivisorsSet],
    subsets: [genSubsetSign, genPickSubset, genElementVsSubsetTrap],
    intersection: [genIntersectionSets, genIntersectionDivisors, genIntersectionCountOrEmpty],
    union: [genUnionSets, genUnionCount, genVennWordProblem]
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
    unionSets
  };
}));
