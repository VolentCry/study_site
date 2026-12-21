/**
 * Тренажёр повышенного уровня · 5 класс
 * Разложение на простые множители, решето Эратосфена (включения-исключения)
 * и поиск количества делителей (9 типов задач).
 * UMD-экспорт: window.DivisorsAdvanced5Trainer / module.exports
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.DivisorsAdvanced5Trainer = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CATEGORIES = [
    { id: 'divadv_all', title: 'Все задачи (микс)' },
    { id: 'divadv_count', title: 'Количество делителей' },
    { id: 'divadv_sieve', title: 'Решето и включения-исключения' },
    { id: 'divadv_factor_div', title: 'Делимость по разложению' },
    { id: 'divadv_compare', title: 'Сравнение делителей' },
    { id: 'divadv_inverse', title: 'Обратная задача (число по делителям)' }
  ];

  function randInt(min, max) {
    return min + Math.floor(Math.random() * (max - min + 1));
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function gcd(a, b) {
    a = Math.abs(a);
    b = Math.abs(b);
    while (b) {
      const t = b;
      b = a % b;
      a = t;
    }
    return a;
  }

  function lcm(a, b) {
    return Math.abs(a * b) / gcd(a, b);
  }

  function lcm3(a, b, c) {
    return lcm(lcm(a, b), c);
  }

  function factorize(n) {
    const factors = {};
    let x = n;
    for (let d = 2; d * d <= x; d++) {
      while (x % d === 0) {
        factors[d] = (factors[d] || 0) + 1;
        x = x / d;
      }
    }
    if (x > 1) factors[x] = (factors[x] || 0) + 1;
    return factors;
  }

  function divisorCountFromFactors(factors) {
    return Object.keys(factors).reduce((prod, p) => prod * (factors[p] + 1), 1);
  }

  function divisorCount(n) {
    return divisorCountFromFactors(factorize(n));
  }

  function formatFactorsHtml(factors) {
    const primes = Object.keys(factors).map(Number).sort((a, b) => a - b);
    if (primes.length === 0) return '1';
    return primes
      .map((p) => (factors[p] === 1 ? String(p) : `${p}<sup>${factors[p]}</sup>`))
      .join(' · ');
  }

  function formatFactorsPlain(factors) {
    const primes = Object.keys(factors).map(Number).sort((a, b) => a - b);
    if (primes.length === 0) return '1';
    const sup = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
    return primes
      .map((p) => {
        if (factors[p] === 1) return String(p);
        const eStr = String(factors[p]).split('').map((c) => sup[c] || c).join('');
        return `${p}${eStr}`;
      })
      .join('·');
  }

  function makeNumericOptions(correct, minVal) {
    const minV = minVal === undefined ? 1 : minVal;
    const set = new Set([correct]);
    const deltas = shuffle([
      1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 10, -10, 12, -12,
      Math.max(1, Math.round(correct * 0.2)),
      -Math.max(1, Math.round(correct * 0.2)),
      Math.max(2, Math.round(correct * 0.5))
    ]);
    for (const d of deltas) {
      if (set.size >= 4) break;
      const cand = correct + d;
      if (cand >= minV && cand !== correct) set.add(cand);
    }
    let bump = 1;
    while (set.size < 4) {
      if (!set.has(correct + bump)) set.add(correct + bump);
      bump++;
    }
    const opts = shuffle(Array.from(set).map(String));
    return {
      options: opts,
      correctOptionIndex: opts.indexOf(String(correct))
    };
  }

  // Явные высококонтрастные SVG (без var(--)) для светлой и тёмной темы
  function buildTwoCircleSvg(a, b, l, mode) {
    // mode: 'a_not_b' | 'xor'
    const onlyAFill = mode === 'a_not_b' || mode === 'xor' ? '#bfdbfe' : '#f1f5f9';
    const onlyBFill = mode === 'xor' ? '#fecaca' : '#f1f5f9';
    const bothFill = '#ffffff';
    return (
      '<svg viewBox="0 0 320 140" width="320" height="140" role="img" aria-label="Диаграмма Эйлера" ' +
      'style="display:block;margin:10px auto 4px;max-width:100%;height:auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;">' +
      '<defs>' +
      '<clipPath id="clipA_' + a + '_' + b + '"><circle cx="125" cy="72" r="48"/></clipPath>' +
      '<clipPath id="clipB_' + a + '_' + b + '"><circle cx="195" cy="72" r="48"/></clipPath>' +
      '</defs>' +
      '<circle cx="125" cy="72" r="48" fill="' + onlyAFill + '" stroke="#263f61" stroke-width="2.2"/>' +
      '<circle cx="195" cy="72" r="48" fill="' + onlyBFill + '" stroke="#b7464e" stroke-width="2.2"/>' +
      '<circle cx="195" cy="72" r="48" fill="' + bothFill + '" clip-path="url(#clipA_' + a + '_' + b + ')" opacity="0.96"/>' +
      '<circle cx="125" cy="72" r="48" fill="none" stroke="#263f61" stroke-width="2.2"/>' +
      '<circle cx="195" cy="72" r="48" fill="none" stroke="#b7464e" stroke-width="2.2"/>' +
      '<text x="102" y="70" text-anchor="middle" font-size="13" font-weight="700" fill="#1e293b">⋮ ' + a + '</text>' +
      '<text x="102" y="86" text-anchor="middle" font-size="10" fill="#334155">только</text>' +
      '<text x="218" y="70" text-anchor="middle" font-size="13" font-weight="700" fill="#1e293b">⋮ ' + b + '</text>' +
      '<text x="218" y="86" text-anchor="middle" font-size="10" fill="#334155">' + (mode === 'xor' ? 'только' : 'искл.') + '</text>' +
      '<text x="160" y="70" text-anchor="middle" font-size="12" font-weight="700" fill="#b7464e">⋮ ' + l + '</text>' +
      '<text x="160" y="85" text-anchor="middle" font-size="10" fill="#64748b">убрали</text>' +
      '</svg>'
    );
  }

  function buildThreeCircleSvg(a, b, c) {
    return (
      '<svg viewBox="0 0 320 165" width="320" height="165" role="img" aria-label="Круги Эйлера для трёх делителей" ' +
      'style="display:block;margin:10px auto 4px;max-width:100%;height:auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;">' +
      '<circle cx="132" cy="64" r="44" fill="#dbeafe" fill-opacity="0.72" stroke="#263f61" stroke-width="2"/>' +
      '<circle cx="188" cy="64" r="44" fill="#fee2e2" fill-opacity="0.72" stroke="#b7464e" stroke-width="2"/>' +
      '<circle cx="160" cy="108" r="44" fill="#d1fae5" fill-opacity="0.72" stroke="#059669" stroke-width="2"/>' +
      '<text x="116" y="56" text-anchor="middle" font-size="14" font-weight="700" fill="#1e293b">⋮ ' + a + '</text>' +
      '<text x="204" y="56" text-anchor="middle" font-size="14" font-weight="700" fill="#1e293b">⋮ ' + b + '</text>' +
      '<text x="160" y="130" text-anchor="middle" font-size="14" font-weight="700" fill="#1e293b">⋮ ' + c + '</text>' +
      '<text x="160" y="82" text-anchor="middle" font-size="10" font-weight="700" fill="#1e293b">A∪B∪C</text>' +
      '</svg>'
    );
  }

  // ТИП 1: Найди количество всех натуральных делителей числа N
  function genCountDivisorsSimple() {
    const pool = [
      36, 40, 48, 54, 60, 72, 75, 80, 84, 90, 96, 108, 112, 120,
      126, 135, 140, 144, 150, 160, 168, 180, 192, 200, 210, 216,
      225, 240, 250, 270, 288, 300, 320, 360, 400, 420, 450, 500, 1000
    ];
    const n = pick(pool);
    const f = factorize(n);
    const primes = Object.keys(f).map(Number).sort((a, b) => a - b);
    const ans = divisorCountFromFactors(f);
    const prodFormula = primes.map((p) => `(${f[p]} + 1)`).join(' · ');
    const prodNums = primes.map((p) => f[p] + 1).join(' · ');
    const opt = makeNumericOptions(ans, 2);

    return {
      category: 'divadv_count',
      catName: 'Количество делителей',
      questionHtml: `Найди, сколько всего натуральных делителей у числа <strong>${n}</strong>.`,
      answer: ans,
      displayAnswer: String(ans),
      options: opt.options,
      correctOptionIndex: opt.correctOptionIndex,
      hint: 'Разложи число на простые множители n = p₁ᵃ¹ · p₂ᵃ² · … и вычисли (a₁ + 1)(a₂ + 1)…',
      solutionSteps: [
        `Разложим число на простые множители: ${n} = ${formatFactorsHtml(f)}.`,
        `По формуле количества делителей: d(${n}) = ${prodFormula} = ${prodNums} = ${ans}.`,
        `Ответ: ${ans}.`
      ]
    };
  }

  // ТИП 7: Количество делителей числа в каноническом разложении
  function genCountDivisorsFactored() {
    const primeSets = [
      [2, 3, 5], [2, 3, 7], [2, 3, 11], [2, 5, 7], [2, 5, 11], [3, 5, 7], [2, 3, 5, 7]
    ];
    const chosen = pick(primeSets);
    const factors = {};
    chosen.forEach((p, idx) => {
      factors[p] = chosen.length === 4 ? randInt(1, 3) : (idx === 0 ? randInt(2, 5) : randInt(1, 4));
    });
    const ans = divisorCountFromFactors(factors);
    const exprHtml = formatFactorsHtml(factors);
    const prodFormula = chosen.map((p) => `(${factors[p]} + 1)`).join(' · ');
    const prodNums = chosen.map((p) => factors[p] + 1).join(' · ');
    const opt = makeNumericOptions(ans, 4);

    return {
      category: 'divadv_count',
      catName: 'Количество делителей (по разложению)',
      questionHtml: `Найди количество всех натуральных делителей числа <strong>N = ${exprHtml}</strong>.`,
      answer: ans,
      displayAnswer: String(ans),
      options: opt.options,
      correctOptionIndex: opt.correctOptionIndex,
      hint: 'Не нужно перемножать! Прибавь 1 к каждому показателю степени и перемножь результаты.',
      solutionSteps: [
        `Число уже записано в каноническом виде: N = ${exprHtml}.`,
        `Основания (простые числа) не влияют на количество делителей — важны только показатели степеней.`,
        `d(N) = ${prodFormula} = ${prodNums} = ${ans}.`
      ]
    };
  }

  // ТИП 2: От 1 до L, делятся на a или на b, но НЕ делятся на НОК(a, b)
  function genSieveOrNotLcm() {
    const presets = [
      { L: 300, a: 4, b: 6 },
      { L: 240, a: 4, b: 6 },
      { L: 180, a: 6, b: 9 },
      { L: 210, a: 6, b: 10 },
      { L: 360, a: 6, b: 8 },
      { L: 200, a: 4, b: 10 },
      { L: 270, a: 6, b: 9 },
      { L: 300, a: 6, b: 10 },
      { L: 180, a: 4, b: 9 },
      { L: 250, a: 5, b: 10 }
    ];
    // Исключаем случаи, где одно число делит другое (a|b), чтобы условие «или a, или b, но не НОК» было содержательным
    const validPresets = presets.filter((p) => p.b % p.a !== 0 && p.a % p.b !== 0);
    const p = pick(validPresets);
    const L = p.L;
    const a = p.a;
    const b = p.b;
    const ab = lcm(a, b);
    const cA = Math.floor(L / a);
    const cB = Math.floor(L / b);
    const cAB = Math.floor(L / ab);
    // |A ∪ B| - |A ∩ B| = (|A| + |B| - |A ∩ B|) - |A ∩ B| = |A| + |B| - 2|A ∩ B|
    const ans = cA + cB - 2 * cAB;
    const opt = makeNumericOptions(ans, 1);

    return {
      category: 'divadv_sieve',
      catName: 'Решето Эратосфена · Исключения',
      questionHtml:
        `Среди натуральных чисел от <strong>1</strong> до <strong>${L}</strong> найди количество чисел, которые делятся на <strong>${a}</strong> или на <strong>${b}</strong>, но <strong>не делятся на ${ab}</strong>.` +
        buildTwoCircleSvg(a, b, ab, 'xor'),
      answer: ans,
      displayAnswer: String(ans),
      options: opt.options,
      correctOptionIndex: opt.correctOptionIndex,
      hint: `НОК(${a}, ${b}) = ${ab}. Вычти числа, кратные ${ab}, из обоих списков (кратных ${a} и кратных ${b}).`,
      solutionSteps: [
        `Чисел, делящихся на ${a}: ⌊${L} / ${a}⌋ = ${cA}.`,
        `Чисел, делящихся на ${b}: ⌊${L} / ${b}⌋ = ${cB}.`,
        `Чисел, делящихся одновременно на ${a} и ${b}, то есть на НОК(${a}, ${b}) = ${ab}: ⌊${L} / ${ab}⌋ = ${cAB}.`,
        `Эти ${cAB} чисел входят и в первую, и во вторую группу, поэтому вычитаем их дважды: ${cA} + ${cB} − 2 · ${cAB} = ${ans}.`
      ]
    };
  }

  // ТИП 3: От 1 до L, делятся хотя бы на одно из трёх чисел a, b, c
  function genSieveThree() {
    const presets = [
      { L: 100, a: 2, b: 3, c: 5 },
      { L: 120, a: 2, b: 3, c: 5 },
      { L: 150, a: 2, b: 3, c: 5 },
      { L: 180, a: 2, b: 3, c: 5 },
      { L: 200, a: 2, b: 3, c: 5 },
      { L: 210, a: 2, b: 3, c: 7 },
      { L: 140, a: 2, b: 5, c: 7 },
      { L: 120, a: 2, b: 3, c: 4 },
      { L: 105, a: 3, b: 5, c: 7 }
    ].filter((p) => p.c % p.a !== 0 && p.c % p.b !== 0 && p.b % p.a !== 0);
    const p = pick(presets);
    const { L, a, b, c } = p;
    const ab = lcm(a, b);
    const ac = lcm(a, c);
    const bc = lcm(b, c);
    const abc = lcm3(a, b, c);
    const nA = Math.floor(L / a);
    const nB = Math.floor(L / b);
    const nC = Math.floor(L / c);
    const nAB = Math.floor(L / ab);
    const nAC = Math.floor(L / ac);
    const nBC = Math.floor(L / bc);
    const nABC = Math.floor(L / abc);
    const ans = nA + nB + nC - nAB - nAC - nBC + nABC;
    const opt = makeNumericOptions(ans, 1);

    return {
      category: 'divadv_sieve',
      catName: 'Решето Эратосфена · 3 делителя',
      questionHtml:
        `Сколько натуральных чисел от <strong>1</strong> до <strong>${L}</strong> делятся хотя бы на одно из чисел <strong>${a}</strong>, <strong>${b}</strong> или <strong>${c}</strong>?` +
        buildThreeCircleSvg(a, b, c),
      answer: ans,
      displayAnswer: String(ans),
      options: opt.options,
      correctOptionIndex: opt.correctOptionIndex,
      hint: 'Формула включений-исключений: |A| + |B| + |C| − |A∩B| − |A∩C| − |B∩C| + |A∩B∩C|.',
      solutionSteps: [
        `По одному делителю: ⌊${L}/${a}⌋ = ${nA}, ⌊${L}/${b}⌋ = ${nB}, ⌊${L}/${c}⌋ = ${nC}.`,
        `По парным НОК (${ab}, ${ac}, ${bc}): ${nAB}, ${nAC}, ${nBC}.`,
        `По общему НОК(${a}, ${b}, ${c}) = ${abc}: ⌊${L}/${abc}⌋ = ${nABC}.`,
        `По формуле включений-исключений: ${nA} + ${nB} + ${nC} − ${nAB} − ${nAC} − ${nBC} + ${nABC} = ${ans}.`
      ]
    };
  }

  // ТИП 4: От 1 до L, делятся на a, но не делятся на b
  function genSieveANotB() {
    const presets = [
      { L: 150, a: 3, b: 5 },
      { L: 180, a: 3, b: 4 },
      { L: 200, a: 4, b: 5 },
      { L: 210, a: 3, b: 7 },
      { L: 240, a: 6, b: 5 },
      { L: 160, a: 4, b: 6 },
      { L: 140, a: 2, b: 7 },
      { L: 180, a: 5, b: 6 },
      { L: 225, a: 3, b: 9 },
      { L: 196, a: 4, b: 7 }
    ];
    const p = pick(presets);
    const { L, a, b } = p;
    const ab = lcm(a, b);
    const nA = Math.floor(L / a);
    const nAB = Math.floor(L / ab);
    const ans = nA - nAB;
    const opt = makeNumericOptions(ans, 1);

    return {
      category: 'divadv_sieve',
      catName: 'Решето Эратосфена · Разность',
      questionHtml:
        `Сколько существует натуральных чисел от <strong>1</strong> до <strong>${L}</strong>, которые делятся на <strong>${a}</strong>, но <strong>не делятся на ${b}</strong>?` +
        buildTwoCircleSvg(a, b, ab, 'a_not_b'),
      answer: ans,
      displayAnswer: String(ans),
      options: opt.options,
      correctOptionIndex: opt.correctOptionIndex,
      hint: `Найди количество чисел, кратных ${a}, и вычти количество чисел, кратных НОК(${a}, ${b}) = ${ab}.`,
      solutionSteps: [
        `Чисел, делящихся на ${a}: ⌊${L} / ${a}⌋ = ${nA}.`,
        `Чисел, делящихся и на ${a}, и на ${b}, то есть на НОК(${a}, ${b}) = ${ab}: ⌊${L} / ${ab}⌋ = ${nAB}.`,
        `Вычитаем «лишние»: ${nA} − ${nAB} = ${ans}.`
      ]
    };
  }

  // ТИП 5: От 1 до L, делятся ровно на одно из чисел a или b
  function genSieveExactlyOne() {
    const presets = [
      { L: 180, a: 6, b: 9 },
      { L: 240, a: 6, b: 8 },
      { L: 150, a: 3, b: 5 },
      { L: 210, a: 6, b: 10 },
      { L: 200, a: 4, b: 5 },
      { L: 300, a: 6, b: 15 },
      { L: 168, a: 4, b: 7 },
      { L: 240, a: 8, b: 12 },
      { L: 180, a: 4, b: 9 }
    ].filter((p) => p.b % p.a !== 0 && p.a % p.b !== 0);
    const p = pick(presets);
    const { L, a, b } = p;
    const ab = lcm(a, b);
    const nA = Math.floor(L / a);
    const nB = Math.floor(L / b);
    const nAB = Math.floor(L / ab);
    const ans = nA + nB - 2 * nAB;
    const opt = makeNumericOptions(ans, 1);

    return {
      category: 'divadv_sieve',
      catName: 'Решето Эратосфена · Ровно одно',
      questionHtml:
        `Сколько натуральных чисел от <strong>1</strong> до <strong>${L}</strong> делятся <strong>ровно на одно</strong> из чисел <strong>${a}</strong> или <strong>${b}</strong>?` +
        buildTwoCircleSvg(a, b, ab, 'xor'),
      answer: ans,
      displayAnswer: String(ans),
      options: opt.options,
      correctOptionIndex: opt.correctOptionIndex,
      hint: 'Сложи количество кратных первому и второму числу, а потом вычти удвоенное количество кратных их НОК.',
      solutionSteps: [
        `Чисел, делящихся на ${a}: ⌊${L} / ${a}⌋ = ${nA}.`,
        `Чисел, делящихся на ${b}: ⌊${L} / ${b}⌋ = ${nB}.`,
        `Чисел, делящихся на оба сразу (НОК(${a}, ${b}) = ${ab}): ⌊${L} / ${ab}⌋ = ${nAB}.`,
        `Только на ${a}: ${nA} − ${nAB} = ${nA - nAB}. Только на ${b}: ${nB} − ${nAB} = ${nB - nAB}.`,
        `Всего ровно на одно: (${nA - nAB}) + (${nB - nAB}) = ${ans}.`
      ]
    };
  }

  // ТИП 6: Делимость по разложению на простые множители без умножения
  function genFactorDivisibility() {
    // Генерируем A = 2^e2 * 3^e3 * 5^e5 * 7^e7
    const aFactors = {
      2: randInt(3, 5),
      3: randInt(2, 3),
      5: randInt(2, 3),
      7: randInt(1, 2)
    };
    const isDivisible = (sub) => Object.keys(sub).every((p) => (aFactors[p] || 0) >= sub[p]);

    const makeDivisor = (wantDivisible, asNumber) => {
      const f = {};
      if (asNumber) {
        const candidates = wantDivisible
          ? [12, 18, 20, 24, 28, 30, 35, 36, 40, 42, 45, 50, 60, 70, 75, 84, 90, 100, 105, 120, 126, 140, 150, 175, 180, 200, 210, 250, 300]
          : [11, 22, 33, 55, 66, 77, 110, 130, 165, 250, 320, 375, 400, 500, 540, 625, 640, 750, 81, 162, 243, 343];
        const matching = shuffle(candidates).filter((num) => isDivisible(factorize(num)) === wantDivisible);
        if (matching.length > 0) {
          const num = matching[0];
          return { label: String(num), factors: factorize(num), isNum: true };
        }
      }
      // Факторизованный вид
      const primes = [2, 3, 5, 7];
      const chosen = shuffle(primes).slice(0, randInt(2, 3)).sort((x, y) => x - y);
      chosen.forEach((p) => {
        f[p] = randInt(1, Math.max(1, aFactors[p]));
      });
      if (!wantDivisible) {
        if (Math.random() < 0.3) {
          f[11] = 1; // Лишний простой множитель
        } else {
          const bumpP = pick(chosen);
          f[bumpP] = aFactors[bumpP] + 1;
        }
      }
      return { label: formatFactorsPlain(f), factors: f, isNum: false };
    };

    const askNot = Math.random() > 0.45;
    const targetDiv = makeDivisor(!askNot, Math.random() < 0.5);
    const otherLabels = new Set([targetDiv.label]);
    const distractors = [];
    let guard = 0;
    while (distractors.length < 3 && guard < 40) {
      guard++;
      const d = makeDivisor(askNot, distractors.length === 0 ? true : Math.random() < 0.5);
      if (!otherLabels.has(d.label)) {
        otherLabels.add(d.label);
        distractors.push(d);
      }
    }

    const allChoices = shuffle([targetDiv, ...distractors]);
    const letters = ['а', 'б', 'в', 'г'];
    const options = allChoices.map((c) => c.label);
    const correctOptionIndex = allChoices.indexOf(targetDiv);
    const aHtml = formatFactorsHtml(aFactors);

    const listHtml = allChoices
      .map((c, idx) => `<strong>${letters[idx]})</strong> ${c.isNum ? c.label : formatFactorsHtml(c.factors)}`)
      .join('&nbsp;&nbsp; ');

    const whySteps = allChoices.map((c, idx) => {
      const ok = isDivisible(c.factors);
      const factStr = c.isNum ? `${c.label} = ${formatFactorsHtml(c.factors)}` : formatFactorsHtml(c.factors);
      return `${letters[idx]}) ${factStr} — ${ok ? 'делится (все показатели ≤ показателей A)' : 'НЕ делится (есть лишний простой множитель или показатель больше, чем в A)'}.`;
    });

    return {
      category: 'divadv_factor_div',
      catName: 'Делимость по разложению',
      questionHtml:
        `Не выполняя умножения, определи, на какое из чисел число <strong>A = ${aHtml}</strong> ` +
        (askNot ? '<strong>НЕ делится</strong>:' : '<strong>делится</strong>:') +
        `<div style="margin-top:8px;">${listHtml}</div>`,
      answer: targetDiv.label,
      displayAnswer: targetDiv.label,
      options: options,
      correctOptionIndex: correctOptionIndex,
      forceChoice: true,
      hint: 'Разложи составные числа (если они даны без степеней) на простые множители и сравни показатели с числом A.',
      solutionSteps: [
        `Число A задано разложением: A = ${aHtml}.`,
        ...whySteps,
        `Ответ: ${targetDiv.label}.`
      ]
    };
  }

  // ТИП 8: У какого из чисел больше делителей: у N или у M?
  function genCompareDivisors() {
    const pool = [
      24, 30, 36, 40, 42, 45, 48, 50, 54, 56, 60, 64, 72, 75, 80, 81,
      84, 90, 96, 100, 108, 120, 128, 144, 150, 160, 180, 200, 210, 216
    ];
    const n = pick(pool);
    let m = pick(pool);
    while (m === n) m = pick(pool);

    const fN = factorize(n);
    const fM = factorize(m);
    const dN = divisorCountFromFactors(fN);
    const dM = divisorCountFromFactors(fM);

    const optN = `У ${n}`;
    const optM = `У ${m}`;
    const optEq = 'Одинаково';
    const options = [optN, optM, optEq];
    let correctOptionIndex = 2;
    let ans = optEq;
    if (dN > dM) {
      correctOptionIndex = 0;
      ans = optN;
    } else if (dM > dN) {
      correctOptionIndex = 1;
      ans = optM;
    }

    return {
      category: 'divadv_compare',
      catName: 'Сравнение количества делителей',
      questionHtml: `У какого из чисел больше натуральных делителей: у <strong>${n}</strong> или у <strong>${m}</strong>?`,
      answer: ans,
      displayAnswer: ans,
      options: options,
      correctOptionIndex: correctOptionIndex,
      forceChoice: true,
      hint: 'Разложи оба числа на простые множители и посчитай (a₁ + 1)(a₂ + 1)… для каждого.',
      solutionSteps: [
        `${n} = ${formatFactorsHtml(fN)} → делителей: ${dN}.`,
        `${m} = ${formatFactorsHtml(fM)} → делителей: ${dM}.`,
        dN === dM
          ? `Количество делителей одинаковое (${dN} = ${dM}).`
          : `Сравниваем: ${Math.max(dN, dM)} > ${Math.min(dN, dM)}, поэтому больше делителей ${ans.toLowerCase()}.`
      ]
    };
  }

  // ТИП 9: Наименьшее натуральное число, у которого ровно N делителей
  // Все значения будут дополнительно сверены полным перебором в Node.js!
  const SMALLEST_WITH_DIVISORS = [
    { d: 3, n: 4 },
    { d: 4, n: 6 },
    { d: 5, n: 16 },
    { d: 6, n: 12 },
    { d: 7, n: 64 },
    { d: 8, n: 24 },
    { d: 9, n: 36 },
    { d: 10, n: 48 },
    { d: 12, n: 60 },
    { d: 15, n: 144 },
    { d: 16, n: 120 },
    { d: 18, n: 180 },
    { d: 20, n: 240 },
    { d: 24, n: 360 }
  ];

  function genSmallestWithDivisors() {
    const entry = pick(SMALLEST_WITH_DIVISORS);
    const f = factorize(entry.n);
    const primes = Object.keys(f).map(Number).sort((a, b) => a - b);
    const checkProd = primes.map((p) => `(${f[p]} + 1)`).join(' · ');
    const opt = makeNumericOptions(entry.n, 2);

    return {
      category: 'divadv_inverse',
      catName: 'Обратная задача · Число по делителям',
      questionHtml: `Найди <strong>наименьшее</strong> натуральное число, у которого ровно <strong>${entry.d}</strong> натуральных делителей.`,
      answer: entry.n,
      displayAnswer: String(entry.n),
      options: opt.options,
      correctOptionIndex: opt.correctOptionIndex,
      hint: `Разложи ${entry.d} в произведение множителей вида (aᵢ + 1) и припиши наибольшие показатели к наименьшим простым числам (2, 3, 5…).`,
      solutionSteps: [
        `Чтобы число было наименьшим, нужно распределять большие показатели к меньшим простым основаниям (2, 3, 5, …).`,
        `Перебирая разложения числа ${entry.d} в произведение множителей > 1, получаем оптимальный вариант: ${entry.n} = ${formatFactorsHtml(f)}.`,
        `Проверка количества делителей: d(${entry.n}) = ${checkProd} = ${entry.d}.`
      ]
    };
  }

  function generateTask(category) {
    const cat = category || 'divadv_all';
    switch (cat) {
      case 'divadv_count':
        return Math.random() < 0.55 ? genCountDivisorsSimple() : genCountDivisorsFactored();
      case 'divadv_sieve':
        return pick([genSieveOrNotLcm, genSieveThree, genSieveANotB, genSieveExactlyOne])();
      case 'divadv_factor_div':
        return genFactorDivisibility();
      case 'divadv_compare':
        return genCompareDivisors();
      case 'divadv_inverse':
        return genSmallestWithDivisors();
      case 'divadv_all':
      default:
        return pick([
          genCountDivisorsSimple,
          genCountDivisorsFactored,
          genSieveOrNotLcm,
          genSieveThree,
          genSieveANotB,
          genSieveExactlyOne,
          genFactorDivisibility,
          genCompareDivisors,
          genSmallestWithDivisors
        ])();
    }
  }

  function checkAnswer(task, userRaw) {
    if (!task) return false;
    if (typeof userRaw === 'number' && task.forceChoice && Array.isArray(task.options)) {
      return userRaw === task.correctOptionIndex;
    }
    if (task.forceChoice) {
      return String(userRaw).trim().toLowerCase() === String(task.answer).trim().toLowerCase();
    }
    const parsed = parseInt(String(userRaw).replace(/\s+/g, ''), 10);
    if (isNaN(parsed)) return false;
    return parsed === Number(task.answer);
  }

  return {
    CATEGORIES: CATEGORIES,
    SMALLEST_WITH_DIVISORS: SMALLEST_WITH_DIVISORS,
    factorize: factorize,
    divisorCount: divisorCount,
    generateTask: generateTask,
    checkAnswer: checkAnswer
  };
}));
