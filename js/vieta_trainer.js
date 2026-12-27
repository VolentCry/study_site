/**
 * Тренажёр по алгебре · 8 класс
 * «Теорема Виета и квадратный трёхчлен»
 *
 * Категории:
 * - sum_prod: сумма и произведение корней (включая приведённые и неприведённые уравнения)
 * - find_coeffs: восстановление коэффициентов p, q по корням
 * - find_second_root: поиск второго корня и параметра по одному известному корню
 * - symmetric_expr: симметричные выражения x₁² + x₂², (x₁ − x₂)², x₁³ + x₂³, 1/x₁ + 1/x₂
 * - trinomial_factor: разложение квадратного трёхчлена на множители и подбор корней
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    const exported = factory();
    module.exports = exported;
    if (root) root.VietaTrainer = exported;
  } else {
    root.VietaTrainer = factory();
  }
}(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : (typeof self !== 'undefined' ? self : this)), function () {
  'use strict';

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function randNonZero(min, max) {
    let val = 0;
    while (val === 0) {
      val = randInt(min, max);
    }
    return val;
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

  function fmtNum(n) {
    const rounded = Math.round(n * 1000) / 1000;
    return rounded < 0 ? `−${Math.abs(rounded)}` : String(rounded);
  }

  function fmtPlain(n) {
    const rounded = Math.round(n * 1000) / 1000;
    return String(rounded);
  }

  function wrapNeg(n) {
    return n < 0 ? `(${fmtNum(n)})` : fmtNum(n);
  }

  /**
   * Форматирование квадратного трёхчлена ax² + bx + c
   */
  function formatQuadratic(a, b, c) {
    let s = '';
    if (a === 1) s += 'x²';
    else if (a === -1) s += '−x²';
    else s += `${fmtNum(a)}x²`;

    if (b > 0) {
      s += b === 1 ? ' + x' : ` + ${b}x`;
    } else if (b < 0) {
      s += b === -1 ? ' − x' : ` − ${Math.abs(b)}x`;
    }

    if (c > 0) {
      s += ` + ${c}`;
    } else if (c < 0) {
      s += ` − ${Math.abs(c)}`;
    }
    return s;
  }

  function makeFormulaBox(html) {
    return `<div style="display:inline-block;padding:12px 22px;background:#ffffff;border:1.5px solid #cbd5e1;border-radius:12px;color:#1e293b;font-size:1.25rem;font-weight:700;letter-spacing:0.01em;box-shadow:0 2px 6px rgba(15,23,42,0.06);margin:6px 0;">${html}</div>`;
  }

  /**
   * Сборка объекта задачи с 4 уникальными вариантами ответа
   */
  function buildTask({ category, categoryName, prompt, formulaHtml, answerNum, rawDistractors, hint, solutionSteps, extraNote }) {
    const ansVal = Math.round(Number(answerNum) * 1000) / 1000;
    const canonical = fmtPlain(ansVal);
    const display = fmtNum(ansVal);

    const seen = new Set([canonical]);
    const dist = [];
    for (const d of (rawDistractors || [])) {
      const v = Math.round(Number(d) * 1000) / 1000;
      if (!Number.isFinite(v)) continue;
      const key = fmtPlain(v);
      if (!seen.has(key)) {
        seen.add(key);
        dist.push(key);
      }
      if (dist.length >= 3) break;
    }

    const deltas = [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 10, -10];
    for (const d of deltas) {
      if (dist.length >= 3) break;
      const v = ansVal + d;
      const key = fmtPlain(v);
      if (!seen.has(key)) {
        seen.add(key);
        dist.push(key);
      }
    }

    const optionKeys = shuffle([canonical, ...dist.slice(0, 3)]);
    const options = optionKeys.map(k => fmtNum(Number(k)));
    const correctOptionIndex = optionKeys.indexOf(canonical);

    const questionHtml = `<div style="margin-bottom:8px;">${prompt}</div>${formulaHtml ? `<div style="text-align:center;">${makeFormulaBox(formulaHtml)}</div>` : ''}${extraNote ? `<div style="font-size:0.9rem;color:#475569;margin-top:6px;">${extraNote}</div>` : ''}`;

    return {
      id: `vieta_${category}_${Date.now()}_${randInt(100, 999)}`,
      category,
      categoryName,
      prompt,
      questionHtml,
      answer: canonical,
      displayAnswer: display,
      acceptedAnswers: [canonical, display, canonical.replace('.', ',')],
      options,
      correctOptionIndex,
      hint,
      solutionSteps
    };
  }

  // =========================================================================
  // 1. Сумма и произведение корней (sum_prod)
  // =========================================================================
  function genSumProd() {
    const mode = pickRandom(['monic_sum', 'monic_prod', 'monic_combo', 'nonmonic_sum', 'nonmonic_prod']);

    let x1 = randNonZero(-9, 9);
    let x2 = randNonZero(-9, 9);
    while (x1 === x2) x2 = randNonZero(-9, 9);

    if (mode === 'nonmonic_sum' || mode === 'nonmonic_prod') {
      const a = pickRandom([2, 3, 4, 5]);
      // b = -a*(x1 + x2), c = a*x1*x2 — гарантируем целые коэффициенты и реальные корни!
      const b = -a * (x1 + x2);
      const c = a * x1 * x2;
      const eq = `${formatQuadratic(a, b, c)} = 0`;
      const sum = x1 + x2;
      const prod = x1 * x2;

      if (mode === 'nonmonic_sum') {
        return buildTask({
          category: 'sum_prod',
          categoryName: 'Сумма и произведение корней',
          prompt: 'Не решая уравнение, найдите <strong>сумму корней</strong> x₁ + x₂:',
          formulaHtml: eq,
          answerNum: sum,
          rawDistractors: [-sum, b, -b, prod],
          hint: 'Сначала разделите обе части уравнения на старший коэффициент a (или используйте обобщённую теорему Виета: x₁ + x₂ = −b / a).',
          solutionSteps: [
            `Выпишем коэффициенты уравнения: a = ${fmtNum(a)}, b = ${fmtNum(b)}, c = ${fmtNum(c)}.`,
            `По теореме Виета для неприведённого уравнения: x₁ + x₂ = −b / a.`,
            `Подставим значения: x₁ + x₂ = −${wrapNeg(b)} / ${a} = ${fmtNum(sum)}.`,
            `Ответ: ${fmtNum(sum)}.`
          ]
        });
      } else {
        return buildTask({
          category: 'sum_prod',
          categoryName: 'Сумма и произведение корней',
          prompt: 'Не решая уравнение, найдите <strong>произведение корней</strong> x₁ · x₂:',
          formulaHtml: eq,
          answerNum: prod,
          rawDistractors: [-prod, c, -c, sum],
          hint: 'Используйте обобщённую теорему Виета: x₁ · x₂ = c / a.',
          solutionSteps: [
            `Выпишем коэффициенты уравнения: a = ${fmtNum(a)}, b = ${fmtNum(b)}, c = ${fmtNum(c)}.`,
            `По теореме Виета для неприведённого уравнения: x₁ · x₂ = c / a.`,
            `Подставим значения: x₁ · x₂ = ${fmtNum(c)} / ${a} = ${fmtNum(prod)}.`,
            `Ответ: ${fmtNum(prod)}.`
          ]
        });
      }
    }

    const p = -(x1 + x2);
    const q = x1 * x2;
    const eq = `${formatQuadratic(1, p, q)} = 0`;
    const sum = x1 + x2;
    const prod = x1 * x2;

    if (mode === 'monic_sum') {
      return buildTask({
        category: 'sum_prod',
        categoryName: 'Сумма и произведение корней',
        prompt: 'Используя теорему Виета, найдите <strong>сумму корней</strong> x₁ + x₂ уравнения:',
        formulaHtml: eq,
        answerNum: sum,
        rawDistractors: [p, q, -q, prod],
        hint: 'Для приведённого уравнения x² + px + q = 0 сумма корней равна −p (коэффициент при x с противоположным знаком).',
        solutionSteps: [
          `Уравнение приведённое: p = ${fmtNum(p)}, q = ${fmtNum(q)}.`,
          `Проверим, что корни существуют: D = p² − 4q = ${p * p} − 4·${wrapNeg(q)} = ${p * p - 4 * q} ≥ 0.`,
          `По теореме Виета: x₁ + x₂ = −p = −${wrapNeg(p)} = ${fmtNum(sum)}.`,
          `Ответ: ${fmtNum(sum)}.`
        ]
      });
    }

    if (mode === 'monic_prod') {
      return buildTask({
        category: 'sum_prod',
        categoryName: 'Сумма и произведение корней',
        prompt: 'Используя теорему Виета, найдите <strong>произведение корней</strong> x₁ · x₂ уравнения:',
        formulaHtml: eq,
        answerNum: prod,
        rawDistractors: [-q, p, -p, sum],
        hint: 'Для приведённого уравнения x² + px + q = 0 произведение корней равно свободному члену q (со своим знаком).',
        solutionSteps: [
          `Уравнение приведённое: p = ${fmtNum(p)}, q = ${fmtNum(q)}.`,
          `Проверим дискриминант: D = ${p * p - 4 * q} ≥ 0, значит действительные корни существуют.`,
          `По теореме Виета: x₁ · x₂ = q = ${fmtNum(prod)}.`,
          `Ответ: ${fmtNum(prod)}.`
        ]
      });
    }

    // monic_combo: x₁ + x₂ + x₁ · x₂ или (x₁ + x₂) − x₁ · x₂
    const isPlus = Math.random() < 0.5;
    const ans = isPlus ? sum + prod : sum - prod;
    const exprLabel = isPlus ? 'x₁ + x₂ + x₁·x₂' : '(x₁ + x₂) − x₁·x₂';
    return buildTask({
      category: 'sum_prod',
      categoryName: 'Сумма и произведение корней',
      prompt: `Пусть x₁ и x₂ — корни уравнения. Не находя их по отдельности, вычислите <strong>${exprLabel}</strong>:`,
      formulaHtml: eq,
      answerNum: ans,
      rawDistractors: [
        isPlus ? p + q : p - q,
        isPlus ? sum - prod : sum + prod,
        -ans,
        sum + Math.abs(prod)
      ],
      hint: 'Замените сумму x₁ + x₂ на −p, а произведение x₁·x₂ на q.',
      solutionSteps: [
        `По теореме Виета: x₁ + x₂ = −p = ${fmtNum(sum)}, x₁·x₂ = q = ${fmtNum(prod)}.`,
        isPlus
          ? `Вычислим: ${fmtNum(sum)} + ${wrapNeg(prod)} = ${fmtNum(ans)}.`
          : `Вычислим: ${fmtNum(sum)} − ${wrapNeg(prod)} = ${fmtNum(ans)}.`,
        `Ответ: ${fmtNum(ans)}.`
      ]
    });
  }

  // =========================================================================
  // 2. Восстановление коэффициентов (find_coeffs)
  // =========================================================================
  function genFindCoeffs() {
    const mode = pickRandom(['find_p', 'find_q', 'find_p_plus_q', 'find_p_minus_q']);
    let x1 = randNonZero(-10, 10);
    let x2 = randNonZero(-10, 10);
    while (x1 === x2) x2 = randNonZero(-10, 10);

    const p = -(x1 + x2);
    const q = x1 * x2;
    const rootsStr = `x₁ = ${fmtNum(x1)}, &nbsp; x₂ = ${fmtNum(x2)}`;

    if (mode === 'find_p') {
      return buildTask({
        category: 'find_coeffs',
        categoryName: 'Восстановление коэффициентов',
        prompt: 'Числа x₁ и x₂ являются корнями уравнения <strong>x² + px + q = 0</strong>. Найдите коэффициент <strong>p</strong>:',
        formulaHtml: rootsStr,
        answerNum: p,
        rawDistractors: [-p, q, -q, x1 - x2],
        hint: 'Обратная теорема Виета: p = −(x₁ + x₂). Не забудьте знак минус!',
        solutionSteps: [
          `По обратной теореме Виета: x₁ + x₂ = −p.`,
          `Найдём сумму корней: ${fmtNum(x1)} + ${wrapNeg(x2)} = ${fmtNum(x1 + x2)}.`,
          `Тогда p = −(${fmtNum(x1 + x2)}) = ${fmtNum(p)}.`,
          `Ответ: ${fmtNum(p)}.`
        ]
      });
    }

    if (mode === 'find_q') {
      return buildTask({
        category: 'find_coeffs',
        categoryName: 'Восстановление коэффициентов',
        prompt: 'Числа x₁ и x₂ являются корнями уравнения <strong>x² + px + q = 0</strong>. Найдите свободный член <strong>q</strong>:',
        formulaHtml: rootsStr,
        answerNum: q,
        rawDistractors: [-q, p, -p, x1 + x2],
        hint: 'По теореме Виета: q = x₁ · x₂.',
        solutionSteps: [
          `По теореме Виета для x² + px + q = 0: q = x₁ · x₂.`,
          `Перемножим корни: ${wrapNeg(x1)} · ${wrapNeg(x2)} = ${fmtNum(q)}.`,
          `Ответ: ${fmtNum(q)}.`
        ]
      });
    }

    if (mode === 'find_p_plus_q') {
      const ans = p + q;
      return buildTask({
        category: 'find_coeffs',
        categoryName: 'Восстановление коэффициентов',
        prompt: 'Корни уравнения <strong>x² + px + q = 0</strong> даны ниже. Найдите значение суммы коэффициентов <strong>p + q</strong>:',
        formulaHtml: rootsStr,
        answerNum: ans,
        rawDistractors: [-p + q, p - q, -ans, (x1 + x2) + q],
        hint: 'Сначала найдите p = −(x₁ + x₂) и q = x₁ · x₂, затем сложите их.',
        solutionSteps: [
          `Найдём p = −(x₁ + x₂) = −(${fmtNum(x1)} + ${wrapNeg(x2)}) = ${fmtNum(p)}.`,
          `Найдём q = x₁ · x₂ = ${wrapNeg(x1)} · ${wrapNeg(x2)} = ${fmtNum(q)}.`,
          `Сложим коэффициенты: p + q = ${fmtNum(p)} + ${wrapNeg(q)} = ${fmtNum(ans)}.`,
          `Ответ: ${fmtNum(ans)}.`
        ]
      });
    }

    const ans = p - q;
    return buildTask({
      category: 'find_coeffs',
      categoryName: 'Восстановление коэффициентов',
      prompt: 'Корни уравнения <strong>x² + px + q = 0</strong> даны ниже. Найдите разность <strong>p − q</strong>:',
      formulaHtml: rootsStr,
      answerNum: ans,
      rawDistractors: [-p - q, p + q, q - p, (x1 + x2) - q],
      hint: 'Найдите p = −(x₁ + x₂) и q = x₁ · x₂, затем аккуратно вычтите q из p.',
      solutionSteps: [
        `Найдём p = −(x₁ + x₂) = −(${fmtNum(x1)} + ${wrapNeg(x2)}) = ${fmtNum(p)}.`,
        `Найдём q = x₁ · x₂ = ${wrapNeg(x1)} · ${wrapNeg(x2)} = ${fmtNum(q)}.`,
        `Вычислим: p − q = ${fmtNum(p)} − ${wrapNeg(q)} = ${fmtNum(ans)}.`,
        `Ответ: ${fmtNum(ans)}.`
      ]
    });
  }

  // =========================================================================
  // 3. Поиск второго корня и параметра (find_second_root)
  // =========================================================================
  function genFindSecondRoot() {
    const mode = pickRandom(['known_q_find_x2', 'known_p_find_x2', 'known_root_find_q', 'known_root_find_p']);
    let x1 = randNonZero(-8, 8);
    let x2 = randNonZero(-8, 8);
    while (x1 === x2) x2 = randNonZero(-8, 8);

    const p = -(x1 + x2);
    const q = x1 * x2;

    if (mode === 'known_q_find_x2') {
      const pTerm = ' + kx';
      const qTerm = q > 0 ? ` + ${q}` : ` − ${Math.abs(q)}`;
      return buildTask({
        category: 'find_second_root',
        categoryName: 'Второй корень и параметр',
        prompt: `Один из корней уравнения равен <strong>x₁ = ${fmtNum(x1)}</strong>. Найдите <strong>второй корень x₂</strong>:`,
        formulaHtml: `x²${pTerm}${qTerm} = 0`,
        answerNum: x2,
        rawDistractors: [-x2, q - x1, x1 + q, p],
        hint: 'Используйте произведение корней: x₁ · x₂ = q, откуда x₂ = q / x₁.',
        solutionSteps: [
          `По теореме Виета произведение корней равно свободному члену: x₁ · x₂ = ${fmtNum(q)}.`,
          `Подставим известный корень x₁ = ${fmtNum(x1)}: ${wrapNeg(x1)} · x₂ = ${fmtNum(q)}.`,
          `Отсюда x₂ = ${fmtNum(q)} / ${wrapNeg(x1)} = ${fmtNum(x2)}.`,
          `Ответ: ${fmtNum(x2)}.`
        ]
      });
    }

    if (mode === 'known_p_find_x2') {
      const eq = `${formatQuadratic(1, p, 0).replace(/\s*$/, '')} + k = 0`;
      return buildTask({
        category: 'find_second_root',
        categoryName: 'Второй корень и параметр',
        prompt: `Один из корней уравнения равен <strong>x₁ = ${fmtNum(x1)}</strong>. Найдите <strong>второй корень x₂</strong>:`,
        formulaHtml: eq,
        answerNum: x2,
        rawDistractors: [-x2, p - x1, x1 + p, q],
        hint: 'Используйте сумму корней: x₁ + x₂ = −p, откуда x₂ = −p − x₁.',
        solutionSteps: [
          `По теореме Виета сумма корней равна −p: x₁ + x₂ = ${fmtNum(-p)}.`,
          `Подставим x₁ = ${fmtNum(x1)}: ${fmtNum(x1)} + x₂ = ${fmtNum(-p)}.`,
          `Отсюда x₂ = ${fmtNum(-p)} − ${wrapNeg(x1)} = ${fmtNum(x2)}.`,
          `Ответ: ${fmtNum(x2)}.`
        ]
      });
    }

    if (mode === 'known_root_find_q') {
      const eq = `${formatQuadratic(1, p, 0)} + k = 0`;
      return buildTask({
        category: 'find_second_root',
        categoryName: 'Второй корень и параметр',
        prompt: `Один из корней уравнения равен <strong>x₁ = ${fmtNum(x1)}</strong>. Найдите значение параметра <strong>k</strong>:`,
        formulaHtml: eq,
        answerNum: q,
        rawDistractors: [-q, x2, -x2, p],
        hint: 'Сначала из суммы корней найдите второй корень x₂ = −p − x₁, затем найдите k = x₁ · x₂.',
        solutionSteps: [
          `По теореме Виета: x₁ + x₂ = −p = ${fmtNum(-p)}.`,
          `Найдём второй корень: x₂ = ${fmtNum(-p)} − ${wrapNeg(x1)} = ${fmtNum(x2)}.`,
          `Теперь найдём свободный член: k = x₁ · x₂ = ${wrapNeg(x1)} · ${wrapNeg(x2)} = ${fmtNum(q)}.`,
          `Ответ: ${fmtNum(q)}.`
        ]
      });
    }

    // known_root_find_p
    const qTerm = q > 0 ? ` + ${q}` : ` − ${Math.abs(q)}`;
    return buildTask({
      category: 'find_second_root',
      categoryName: 'Второй корень и параметр',
      prompt: `Один из корней уравнения равен <strong>x₁ = ${fmtNum(x1)}</strong>. Найдите значение коэффициента <strong>k</strong>:`,
      formulaHtml: `x² + kx${qTerm} = 0`,
      answerNum: p,
      rawDistractors: [-p, x2, -x2, q],
      hint: 'Сначала найдите второй корень из произведения x₂ = q / x₁, затем k = −(x₁ + x₂).',
      solutionSteps: [
        `По теореме Виета: x₁ · x₂ = ${fmtNum(q)}.`,
        `Найдём второй корень: x₂ = ${fmtNum(q)} / ${wrapNeg(x1)} = ${fmtNum(x2)}.`,
        `Тогда k = −(x₁ + x₂) = −(${fmtNum(x1)} + ${wrapNeg(x2)}) = ${fmtNum(p)}.`,
        `Ответ: ${fmtNum(p)}.`
      ]
    });
  }

  // =========================================================================
  // 4. Симметричные выражения от корней (symmetric_expr)
  // =========================================================================
  function genSymmetricExpr() {
    const mode = pickRandom(['sum_sq', 'diff_sq', 'sum_cubes', 'reciprocals']);

    if (mode === 'reciprocals') {
      // Подбираем такие ненулевые целые x1, x2, чтобы (x1 + x2) / (x1 * x2) было целым!
      // На практике проще брать пары с x1*x2, делящим x1+x2: например (1, -1) -> 0; (2, -2) -> 0; (1, 1); (2, 2); (-1, -1)
      // или (x1 = -x2) либо (2, -1) -> 1/-2 не целое, (1, -2) нет.
      // Поэтому для 1/x1 + 1/x2 отлично работают (x1 + x2)/(x1*x2) при (x1, x2) ∈ {(1,1),(2,2),(-1,-1),(-2,-2),(k,-k)} — либо сдвинем в задачу 2x1x2?
      // Ещё лучше: найдите (x1 + x2) · (x1·x2) или c * (1/x1 + 1/x2) где c = |x1*x2| — но тогда это просто ±(x1+x2).
      // Либо найдите k · (1/x1 + 1/x2), где k кратно x1*x2 — или возьмём x1²·x2 + x1·x2² = x1x2(x1+x2)! Это всегда целое и отличная задача!
      let x1 = randNonZero(-5, 5);
      let x2 = randNonZero(-5, 5);
      while (x1 === x2 || Math.abs(x1 + x2) === 0) x2 = randNonZero(-5, 5);
      const p = -(x1 + x2);
      const q = x1 * x2;
      const sum = x1 + x2;
      const prod = x1 * x2;
      const ans = sum * prod;
      const eq = `${formatQuadratic(1, p, q)} = 0`;

      return buildTask({
        category: 'symmetric_expr',
        categoryName: 'Симметричные выражения',
        prompt: 'Пусть x₁ и x₂ — корни уравнения. Вычислите значение выражения <strong>x₁²·x₂ + x₁·x₂²</strong>:',
        formulaHtml: eq,
        answerNum: ans,
        rawDistractors: [-ans, p * q, sum + prod, sum * sum],
        hint: 'Вынесите общий множитель x₁·x₂ за скобки: x₁²·x₂ + x₁·x₂² = x₁·x₂·(x₁ + x₂).',
        solutionSteps: [
          `Разложим выражение: x₁²·x₂ + x₁·x₂² = (x₁·x₂)·(x₁ + x₂).`,
          `По теореме Виета: x₁ + x₂ = −p = ${fmtNum(sum)}, x₁·x₂ = q = ${fmtNum(prod)}.`,
          `Подставим значения: ${wrapNeg(prod)} · ${wrapNeg(sum)} = ${fmtNum(ans)}.`,
          `Ответ: ${fmtNum(ans)}.`
        ]
      });
    }

    if (mode === 'sum_cubes') {
      let x1 = randNonZero(-4, 4);
      let x2 = randNonZero(-4, 4);
      while (x1 === x2) x2 = randNonZero(-4, 4);
      const p = -(x1 + x2);
      const q = x1 * x2;
      const sum = x1 + x2;
      const prod = x1 * x2;
      const ans = sum * sum * sum - 3 * prod * sum;
      const eq = `${formatQuadratic(1, p, q)} = 0`;

      return buildTask({
        category: 'symmetric_expr',
        categoryName: 'Симметричные выражения',
        prompt: 'Пусть x₁ и x₂ — корни уравнения. Используя теорему Виета, найдите <strong>x₁³ + x₂³</strong>:',
        formulaHtml: eq,
        answerNum: ans,
        rawDistractors: [sum * sum * sum, sum * sum * sum + 3 * prod * sum, -ans, sum * sum - 2 * prod],
        hint: 'Примените тождество: x₁³ + x₂³ = (x₁ + x₂)³ − 3x₁x₂(x₁ + x₂).',
        solutionSteps: [
          `По теореме Виета: x₁ + x₂ = ${fmtNum(sum)}, x₁·x₂ = ${fmtNum(prod)}.`,
          `Используем формулу: x₁³ + x₂³ = (x₁ + x₂)³ − 3·x₁·x₂·(x₁ + x₂).`,
          `Вычислим: ${wrapNeg(sum)}³ − 3·${wrapNeg(prod)}·${wrapNeg(sum)} = ${fmtNum(sum * sum * sum)} − ${wrapNeg(3 * prod * sum)} = ${fmtNum(ans)}.`,
          `Ответ: ${fmtNum(ans)}.`
        ]
      });
    }

    // sum_sq или diff_sq
    let x1 = randNonZero(-7, 7);
    let x2 = randNonZero(-7, 7);
    while (x1 === x2) x2 = randNonZero(-7, 7);
    const p = -(x1 + x2);
    const q = x1 * x2;
    const sum = x1 + x2;
    const prod = x1 * x2;
    const eq = `${formatQuadratic(1, p, q)} = 0`;

    if (mode === 'sum_sq') {
      const ans = sum * sum - 2 * prod;
      return buildTask({
        category: 'symmetric_expr',
        categoryName: 'Симметричные выражения',
        prompt: 'Пусть x₁ и x₂ — корни уравнения. Не решая его, найдите <strong>x₁² + x₂²</strong>:',
        formulaHtml: eq,
        answerNum: ans,
        rawDistractors: [sum * sum, sum * sum + 2 * prod, sum * sum - prod, sum * sum - 4 * prod],
        hint: 'Выделите полный квадрат: x₁² + x₂² = (x₁ + x₂)² − 2x₁x₂.',
        solutionSteps: [
          `По теореме Виета: x₁ + x₂ = −p = ${fmtNum(sum)}, x₁·x₂ = q = ${fmtNum(prod)}.`,
          `Используем тождество: x₁² + x₂² = (x₁ + x₂)² − 2·x₁·x₂.`,
          `Подставим значения: ${wrapNeg(sum)}² − 2·${wrapNeg(prod)} = ${sum * sum} − ${wrapNeg(2 * prod)} = ${fmtNum(ans)}.`,
          `Ответ: ${fmtNum(ans)}.`
        ]
      });
    }

    const ans = sum * sum - 4 * prod;
    return buildTask({
      category: 'symmetric_expr',
      categoryName: 'Симметричные выражения',
      prompt: 'Пусть x₁ и x₂ — корни уравнения. Найдите квадрат разности корней <strong>(x₁ − x₂)²</strong>:',
      formulaHtml: eq,
      answerNum: ans,
      rawDistractors: [sum * sum - 2 * prod, sum * sum + 4 * prod, sum * sum, Math.abs(x1 - x2)],
      hint: 'Замените (x₁ − x₂)² = (x₁ + x₂)² − 4x₁x₂ (кстати, это в точности дискриминант приведённого уравнения!).',
      solutionSteps: [
        `По теореме Виета: x₁ + x₂ = ${fmtNum(sum)}, x₁·x₂ = ${fmtNum(prod)}.`,
        `Преобразуем выражение: (x₁ − x₂)² = (x₁ + x₂)² − 4·x₁·x₂.`,
        `Подставим: ${wrapNeg(sum)}² − 4·${wrapNeg(prod)} = ${sum * sum} − ${wrapNeg(4 * prod)} = ${fmtNum(ans)}.`,
        `Ответ: ${fmtNum(ans)}.`
      ]
    });
  }

  // =========================================================================
  // 5. Разложение трёхчлена и подбор корней (trinomial_factor)
  // =========================================================================
  function genTrinomialFactor() {
    const mode = pickRandom(['smaller_root', 'larger_root', 'factor_find_second']);
    let x1 = randNonZero(-9, 9);
    let x2 = randNonZero(-9, 9);
    while (x1 === x2) x2 = randNonZero(-9, 9);

    const p = -(x1 + x2);
    const q = x1 * x2;
    const trinomial = formatQuadratic(1, p, q);
    const minRoot = Math.min(x1, x2);
    const maxRoot = Math.max(x1, x2);

    if (mode === 'smaller_root') {
      return buildTask({
        category: 'trinomial_factor',
        categoryName: 'Корни и разложение трёхчлена',
        prompt: 'Подберите корни по теореме Виета и запишите в ответ <strong>меньший</strong> корень:',
        formulaHtml: `${trinomial} = 0`,
        answerNum: minRoot,
        rawDistractors: [maxRoot, -minRoot, -maxRoot],
        hint: `Подберите два числа с суммой ${fmtNum(-p)} и произведением ${fmtNum(q)}.`,
        solutionSteps: [
          `По теореме Виета: x₁ + x₂ = ${fmtNum(-p)}, x₁ · x₂ = ${fmtNum(q)}.`,
          `Подберём целую пару: ${fmtNum(x1)} и ${fmtNum(x2)} (проверка: ${fmtNum(x1)} + ${wrapNeg(x2)} = ${fmtNum(-p)}, ${wrapNeg(x1)} · ${wrapNeg(x2)} = ${fmtNum(q)}).`,
          `Сравним корни: меньший из них — ${fmtNum(minRoot)}.`,
          `Ответ: ${fmtNum(minRoot)}.`
        ]
      });
    }

    if (mode === 'larger_root') {
      return buildTask({
        category: 'trinomial_factor',
        categoryName: 'Корни и разложение трёхчлена',
        prompt: 'Подберите корни по теореме Виета и запишите в ответ <strong>больший</strong> корень:',
        formulaHtml: `${trinomial} = 0`,
        answerNum: maxRoot,
        rawDistractors: [minRoot, -maxRoot, -minRoot],
        hint: `Подберите два числа с суммой ${fmtNum(-p)} и произведением ${fmtNum(q)}.`,
        solutionSteps: [
          `По теореме Виета: x₁ + x₂ = ${fmtNum(-p)}, x₁ · x₂ = ${fmtNum(q)}.`,
          `Подберём пару: ${fmtNum(x1)} и ${fmtNum(x2)}.`,
          `Больший корень: ${fmtNum(maxRoot)}.`,
          `Ответ: ${fmtNum(maxRoot)}.`
        ]
      });
    }

    // factor_find_second: x² + px + q = (x − x1)(x − a) -> найдите число a
    const f1 = x1 > 0 ? `(x − ${x1})` : `(x + ${Math.abs(x1)})`;
    return buildTask({
      category: 'trinomial_factor',
      categoryName: 'Корни и разложение трёхчлена',
      prompt: 'Разложите квадратный трёхчлен на множители и найдите значение <strong>a</strong> в равенстве:',
      formulaHtml: `${trinomial} = ${f1}(x − a)`,
      answerNum: x2,
      rawDistractors: [-x2, x1, -x1, p],
      hint: 'Число a является вторым корнем квадратного трёхчлена! Найдите его через произведение x₁ · a = q.',
      solutionSteps: [
        `По формуле разложения квадратного трёхчлена: x² + px + q = (x − x₁)(x − x₂).`,
        `Первый корень равен x₁ = ${fmtNum(x1)}.`,
        `По теореме Виета: x₁ · a = q, то есть ${wrapNeg(x1)} · a = ${fmtNum(q)}.`,
        `Отсюда a = ${fmtNum(q)} / ${wrapNeg(x1)} = ${fmtNum(x2)}.`,
        `Ответ: ${fmtNum(x2)}.`
      ]
    });
  }

  function generateTask(category = 'mixed_all') {
    const cat = String(category || 'mixed_all').trim();
    switch (cat) {
      case 'sum_prod': return genSumProd();
      case 'find_coeffs': return genFindCoeffs();
      case 'find_second_root': return genFindSecondRoot();
      case 'symmetric_expr': return genSymmetricExpr();
      case 'trinomial_factor': return genTrinomialFactor();
      case 'mixed_all':
      default: {
        const gens = [genSumProd, genFindCoeffs, genFindSecondRoot, genSymmetricExpr, genTrinomialFactor];
        return pickRandom(gens)();
      }
    }
  }

  function normalizeAnswer(raw) {
    if (raw === null || raw === undefined) return '';
    return String(raw)
      .trim()
      .toLowerCase()
      .replace(/−/g, '-')
      .replace(/–/g, '-')
      .replace(/,/g, '.')
      .replace(/\s+/g, '');
  }

  function checkAnswer(task, userInput) {
    if (!task) return false;
    const u = normalizeAnswer(userInput);
    if (!u) return false;

    const accepted = Array.isArray(task.acceptedAnswers)
      ? task.acceptedAnswers.map(normalizeAnswer)
      : [normalizeAnswer(task.answer)];

    if (accepted.includes(u)) return true;

    const uNum = Number(u);
    const tNum = Number(normalizeAnswer(task.answer));
    if (Number.isFinite(uNum) && Number.isFinite(tNum)) {
      return Math.abs(uNum - tNum) < 1e-6;
    }
    return false;
  }

  return {
    generateTask,
    checkAnswer,
    categories: [
      { id: 'mixed_all', title: 'Все типы' },
      { id: 'sum_prod', title: 'Сумма и произведение' },
      { id: 'find_coeffs', title: 'Коэффициенты p и q' },
      { id: 'find_second_root', title: 'Второй корень и параметр' },
      { id: 'symmetric_expr', title: 'Симметричные выражения' },
      { id: 'trinomial_factor', title: 'Корни и разложение' }
    ]
  };
}));
