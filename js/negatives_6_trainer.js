/**
 * Тренажёр по математике · 6 класс
 * «Отрицательные числа, модуль и раскрытие скобок»
 *
 * Категории:
 * - add_sub: сложение и вычитание чисел с разными и одинаковыми знаками
 * - mul_div: умножение и деление отрицательных чисел
 * - module: модуль числа |a|, выражения с модулем и уравнения |x| = c
 * - brackets: раскрытие скобок со знаками и вычисление выражений
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    const exported = factory();
    module.exports = exported;
    if (root) root.Negatives6Trainer = exported;
  } else {
    root.Negatives6Trainer = factory();
  }
}(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : (typeof self !== 'undefined' ? self : this)), function () {
  'use strict';

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function randNonZero(min, max) {
    let val = 0;
    while (val === 0) val = randInt(min, max);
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
    const r = Math.round(n * 1000) / 1000;
    return r < 0 ? `−${Math.abs(r)}` : String(r);
  }

  function wrapNeg(n) {
    return n < 0 ? `(${fmtNum(n)})` : fmtNum(n);
  }

  function makeFormulaBox(html) {
    return `<div style="display:inline-block;padding:12px 22px;background:#ffffff;border:1.5px solid #cbd5e1;border-radius:12px;color:#1e293b;font-size:1.3rem;font-weight:700;box-shadow:0 2px 6px rgba(15,23,42,0.06);margin:6px 0;">${html}</div>`;
  }

  function buildTask({ category, categoryName, prompt, formulaHtml, answerNum, rawDistractors, hint, solutionSteps, svgHtml }) {
    const ansVal = Math.round(Number(answerNum) * 1000) / 1000;
    const canonical = String(ansVal);
    const display = fmtNum(ansVal);

    const seen = new Set([canonical]);
    const dist = [];
    for (const d of (rawDistractors || [])) {
      const v = Math.round(Number(d) * 1000) / 1000;
      if (!Number.isFinite(v)) continue;
      const key = String(v);
      if (!seen.has(key)) {
        seen.add(key);
        dist.push(key);
      }
      if (dist.length >= 3) break;
    }

    for (const delta of [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 10, -10]) {
      if (dist.length >= 3) break;
      const key = String(ansVal + delta);
      if (!seen.has(key)) {
        seen.add(key);
        dist.push(key);
      }
    }

    const optionKeys = shuffle([canonical, ...dist.slice(0, 3)]);
    const options = optionKeys.map(k => fmtNum(Number(k)));
    const correctOptionIndex = optionKeys.indexOf(canonical);

    const questionHtml = `<div style="margin-bottom:8px;">${prompt}</div>` +
      (formulaHtml ? `<div style="text-align:center;">${makeFormulaBox(formulaHtml)}</div>` : '') +
      (svgHtml ? `<div style="text-align:center;margin-top:8px;">${svgHtml}</div>` : '');

    return {
      id: `neg6_${category}_${Date.now()}_${randInt(100, 999)}`,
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

  // Наглядная числовая ось для части задач (явные контрастные цвета!)
  function renderNumberLineSvg(start, delta) {
    const end = start + delta;
    const minVal = Math.min(start, end, 0) - 2;
    const maxVal = Math.max(start, end, 0) + 2;
    const span = Math.max(6, maxVal - minVal);
    const w = 420;
    const h = 84;
    const pad = 28;
    const scale = (w - 2 * pad) / span;
    const toX = v => pad + (v - minVal) * scale;
    const axisY = 52;

    let ticks = '';
    const step = span > 18 ? 2 : 1;
    for (let v = minVal; v <= maxVal; v++) {
      if (v !== 0 && v !== start && v !== end && v % step !== 0) continue;
      const x = toX(v).toFixed(1);
      ticks += `<line x1="${x}" y1="${axisY - 4}" x2="${x}" y2="${axisY + 4}" stroke="#475569" stroke-width="1.2"/>`;
      ticks += `<text x="${x}" y="${axisY + 18}" text-anchor="middle" font-size="11" fill="#1e293b" font-family="sans-serif">${fmtNum(v)}</text>`;
    }

    const xStart = toX(start);
    const xEnd = toX(end);
    const midX = (xStart + xEnd) / 2;
    const arrowColor = delta >= 0 ? '#059669' : '#b7464e';
    const jumpLabel = delta >= 0 ? `+${delta}` : `−${Math.abs(delta)}`;

    return `<svg viewBox="0 0 ${w} ${h}" width="100%" style="max-width:420px;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;display:block;margin:0 auto;">
      <line x1="12" y1="${axisY}" x2="${w - 14}" y2="${axisY}" stroke="#263f61" stroke-width="2"/>
      <polygon points="${w - 10},${axisY} ${w - 18},${axisY - 4} ${w - 18},${axisY + 4}" fill="#263f61"/>
      ${ticks}
      <path d="M ${xStart.toFixed(1)} ${axisY - 4} Q ${midX.toFixed(1)} 10 ${xEnd.toFixed(1)} ${axisY - 4}" fill="none" stroke="${arrowColor}" stroke-width="2.2" stroke-dasharray="4,3"/>
      <circle cx="${xStart.toFixed(1)}" cy="${axisY}" r="4.5" fill="#263f61"/>
      <text x="${midX.toFixed(1)}" y="21" text-anchor="middle" font-size="12" font-weight="700" fill="${arrowColor}" font-family="sans-serif">${jumpLabel}</text>
    </svg>`;
  }

  // 1. Сложение и вычитание (add_sub)
  function genAddSub() {
    const mode = pickRandom(['same_neg', 'diff_sign', 'sub_neg', 'chain_3', 'axis_jump']);

    if (mode === 'axis_jump') {
      const a = randInt(-7, 5);
      const b = randNonZero(-8, 8);
      const ans = a + b;
      const expr = b > 0 ? `${fmtNum(a)} + ${b}` : `${fmtNum(a)} − ${Math.abs(b)}`;
      return buildTask({
        category: 'add_sub',
        categoryName: 'Сложение и вычитание',
        prompt: 'Найдите значение выражения по числовой прямой:',
        formulaHtml: `${expr} = ?`,
        answerNum: ans,
        rawDistractors: [-ans, a - b, Math.abs(a) + Math.abs(b)],
        hint: b > 0 ? `Сдвиньтесь от точки ${fmtNum(a)} вправо на ${b}.` : `Сдвиньтесь от точки ${fmtNum(a)} влево на ${Math.abs(b)}.`,
        solutionSteps: [
          `Старт в точке ${fmtNum(a)}.`,
          b > 0 ? `Прибавление ${b} — это шаг вправо на ${b} единиц.` : `Вычитание ${Math.abs(b)} — это шаг влево на ${Math.abs(b)} единиц.`,
          `${expr} = ${fmtNum(ans)}.`,
          `Ответ: ${fmtNum(ans)}.`
        ],
        svgHtml: renderNumberLineSvg(a, b)
      });
    }

    if (mode === 'same_neg') {
      const a = -randInt(4, 25);
      const b = -randInt(4, 25);
      const ans = a + b;
      return buildTask({
        category: 'add_sub',
        categoryName: 'Сложение и вычитание',
        prompt: 'Вычислите сумму двух отрицательных чисел:',
        formulaHtml: `${fmtNum(a)} + ${wrapNeg(b)}`,
        answerNum: ans,
        rawDistractors: [-ans, Math.abs(a) - Math.abs(b), a - b],
        hint: 'Сложите модули чисел и поставьте перед результатом знак «−».',
        solutionSteps: [
          `Оба числа отрицательные: складываем их модули ${Math.abs(a)} + ${Math.abs(b)} = ${Math.abs(ans)}.`,
          `Ставим общий знак «−»: ${fmtNum(ans)}.`,
          `Ответ: ${fmtNum(ans)}.`
        ]
      });
    }

    if (mode === 'diff_sign') {
      const a = randNonZero(-30, 30);
      let b = a > 0 ? -randInt(4, 30) : randInt(4, 30);
      if (Math.abs(a) === Math.abs(b)) b += b > 0 ? 3 : -3;
      const ans = a + b;
      return buildTask({
        category: 'add_sub',
        categoryName: 'Сложение и вычитание',
        prompt: 'Вычислите значение выражения:',
        formulaHtml: `${fmtNum(a)} + ${wrapNeg(b)}`,
        answerNum: ans,
        rawDistractors: [-ans, Math.abs(a) + Math.abs(b), -(Math.abs(a) + Math.abs(b))],
        hint: 'Из большего модуля вычтите меньший и поставьте знак того числа, чей модуль больше.',
        solutionSteps: [
          `Сравним модули: |${fmtNum(a)}| = ${Math.abs(a)} и |${fmtNum(b)}| = ${Math.abs(b)}.`,
          `Вычтем из большего меньший: ${Math.max(Math.abs(a), Math.abs(b))} − ${Math.min(Math.abs(a), Math.abs(b))} = ${Math.abs(ans)}.`,
          `Знак результата совпадает со знаком числа с большим модулем: ${fmtNum(ans)}.`,
          `Ответ: ${fmtNum(ans)}.`
        ]
      });
    }

    if (mode === 'sub_neg') {
      const a = randInt(-25, 25);
      const b = -randInt(3, 25);
      const ans = a - b;
      return buildTask({
        category: 'add_sub',
        categoryName: 'Сложение и вычитание',
        prompt: 'Вычислите разность (обратите внимание на два минуса подряд):',
        formulaHtml: `${fmtNum(a)} − ${wrapNeg(b)}`,
        answerNum: ans,
        rawDistractors: [a + b, -ans, Math.abs(a) - Math.abs(b)],
        hint: 'Вычитание отрицательного числа равно прибавлению противоположного: a − (−b) = a + b.',
        solutionSteps: [
          `Заменим −(${fmtNum(b)}) на + ${Math.abs(b)}.`,
          `Получим: ${fmtNum(a)} + ${Math.abs(b)} = ${fmtNum(ans)}.`,
          `Ответ: ${fmtNum(ans)}.`
        ]
      });
    }

    // chain_3
    const a = randNonZero(-15, 15);
    const b = randNonZero(-15, 15);
    const c = randNonZero(-15, 15);
    const ans = a - b + c;
    return buildTask({
      category: 'add_sub',
      categoryName: 'Сложение и вычитание',
      prompt: 'Вычислите значение выражения по шагам:',
      formulaHtml: `${fmtNum(a)} − ${wrapNeg(b)} + ${wrapNeg(c)}`,
      answerNum: ans,
      rawDistractors: [a + b + c, a - b - c, -ans],
      hint: 'Сначала аккуратно раскройте скобки: минус на минус даёт плюс, плюс на минус даёт минус.',
      solutionSteps: [
        `Первый шаг: ${fmtNum(a)} − ${wrapNeg(b)} = ${fmtNum(a - b)}.`,
        `Второй шаг: ${fmtNum(a - b)} + ${wrapNeg(c)} = ${fmtNum(ans)}.`,
        `Ответ: ${fmtNum(ans)}.`
      ]
    });
  }

  // 2. Умножение и деление (mul_div)
  function genMulDiv() {
    const mode = pickRandom(['mul_neg', 'div_neg', 'mul_chain', 'power_neg']);

    if (mode === 'mul_neg') {
      const a = randNonZero(-14, 14);
      const b = randNonZero(-12, 12);
      const ans = a * b;
      return buildTask({
        category: 'mul_div',
        categoryName: 'Умножение и деление',
        prompt: 'Вычислите произведение:',
        formulaHtml: `${wrapNeg(a)} · ${wrapNeg(b)}`,
        answerNum: ans,
        rawDistractors: [-ans, a + b, Math.abs(a) + Math.abs(b)],
        hint: 'Одинаковые знаки дают «+», разные знаки дают «−».',
        solutionSteps: [
          `Перемножим модули: ${Math.abs(a)} · ${Math.abs(b)} = ${Math.abs(ans)}.`,
          a * b > 0 ? 'Оба множителя одного знака — результат положительный.' : 'Множители разных знаков — результат отрицательный.',
          `Ответ: ${fmtNum(ans)}.`
        ]
      });
    }

    if (mode === 'div_neg') {
      const b = randNonZero(-12, 12);
      const ans = randNonZero(-12, 12);
      const a = b * ans;
      return buildTask({
        category: 'mul_div',
        categoryName: 'Умножение и деление',
        prompt: 'Вычислите частное:',
        formulaHtml: `${wrapNeg(a)} : ${wrapNeg(b)}`,
        answerNum: ans,
        rawDistractors: [-ans, ans + (ans > 0 ? 1 : -1), Math.abs(b)],
        hint: 'Правило знаков при делении такое же, как при умножении: (−) : (−) = (+), (−) : (+) = (−).',
        solutionSteps: [
          `Разделим модули: ${Math.abs(a)} : ${Math.abs(b)} = ${Math.abs(ans)}.`,
          ans > 0 ? 'Знаки одинаковые, значит знак «+».' : 'Знаки разные, значит знак «−».',
          `Ответ: ${fmtNum(ans)}.`
        ]
      });
    }

    if (mode === 'power_neg') {
      const base = -randInt(2, 6);
      const exp = pickRandom([2, 3]);
      const withParens = Math.random() < 0.65;
      const ans = withParens ? Math.pow(base, exp) : -Math.pow(Math.abs(base), exp);
      const expr = withParens ? `(${fmtNum(base)})${exp === 2 ? '²' : '³'}` : `${fmtNum(base)}${exp === 2 ? '²' : '³'}`;
      return buildTask({
        category: 'mul_div',
        categoryName: 'Умножение и деление',
        prompt: 'Осторожно со скобками! Вычислите значение выражения:',
        formulaHtml: expr,
        answerNum: ans,
        rawDistractors: [-ans, base * exp, Math.abs(base) * exp],
        hint: withParens
          ? 'Минус стоит ВНУТРИ скобок — он тоже возводится в степень!'
          : 'Минус стоит ПЕРЕД степенью без скобок: сначала возводим число в степень, потом ставим минус!',
        solutionSteps: [
          withParens
            ? `Возводим всё число ${fmtNum(base)} в ${exp === 2 ? 'квадрат' : 'куб'}.`
            : `Сначала вычисляем ${Math.abs(base)}${exp === 2 ? '²' : '³'} = ${Math.pow(Math.abs(base), exp)}, затем приписываем знак «−».`,
          `Ответ: ${fmtNum(ans)}.`
        ]
      });
    }

    // mul_chain: (-a) * (-b) * c
    const a = randNonZero(-6, 6);
    const b = randNonZero(-6, 6);
    const c = -randInt(2, 5);
    const ans = a * b * c;
    return buildTask({
      category: 'mul_div',
      categoryName: 'Умножение и деление',
      prompt: 'Вычислите произведение трёх множителей:',
      formulaHtml: `${wrapNeg(a)} · ${wrapNeg(b)} · ${wrapNeg(c)}`,
      answerNum: ans,
      rawDistractors: [-ans, a * b + c, a + b + c],
      hint: 'Посчитайте количество минусов: чётное число минусов даёт «+», нечётное — «−».',
      solutionSteps: [
        `Первый шаг: ${wrapNeg(a)} · ${wrapNeg(b)} = ${fmtNum(a * b)}.`,
        `Второй шаг: ${wrapNeg(a * b)} · ${wrapNeg(c)} = ${fmtNum(ans)}.`,
        `Ответ: ${fmtNum(ans)}.`
      ]
    });
  }

  // 3. Модуль числа (module)
  function genModule() {
    const mode = pickRandom(['mod_sum', 'mod_sub', 'mod_expr', 'mod_eq_count', 'mod_eq_max']);

    if (mode === 'mod_sum') {
      const a = -randInt(3, 25);
      const b = -randInt(3, 25);
      const ans = Math.abs(a) + Math.abs(b);
      return buildTask({
        category: 'module',
        categoryName: 'Модуль числа',
        prompt: 'Вычислите значение выражения с модулями:',
        formulaHtml: `|${fmtNum(a)}| + |${fmtNum(b)}|`,
        answerNum: ans,
        rawDistractors: [a + b, Math.abs(Math.abs(a) - Math.abs(b)), -ans],
        hint: 'Модуль любого числа — это расстояние до нуля, оно всегда неотрицательное: |−a| = a.',
        solutionSteps: [
          `Раскроем модули: |${fmtNum(a)}| = ${Math.abs(a)}, |${fmtNum(b)}| = ${Math.abs(b)}.`,
          `Сложим результаты: ${Math.abs(a)} + ${Math.abs(b)} = ${ans}.`,
          `Ответ: ${ans}.`
        ]
      });
    }

    if (mode === 'mod_sub') {
      const a = -randInt(5, 25);
      const b = -randInt(3, 20);
      const ans = Math.abs(a) - Math.abs(b);
      return buildTask({
        category: 'module',
        categoryName: 'Модуль числа',
        prompt: 'Вычислите значение выражения:',
        formulaHtml: `|${fmtNum(a)}| − |${fmtNum(b)}|`,
        answerNum: ans,
        rawDistractors: [Math.abs(a) + Math.abs(b), a - b, -ans],
        hint: 'Сначала замените каждый модуль положительным числом, затем выполните вычитание.',
        solutionSteps: [
          `|${fmtNum(a)}| = ${Math.abs(a)}, |${fmtNum(b)}| = ${Math.abs(b)}.`,
          `${Math.abs(a)} − ${Math.abs(b)} = ${fmtNum(ans)}.`,
          `Ответ: ${fmtNum(ans)}.`
        ]
      });
    }

    if (mode === 'mod_expr') {
      const a = randInt(-15, 10);
      const b = randInt(5, 20);
      const ans = Math.abs(a - b) - Math.abs(a);
      return buildTask({
        category: 'module',
        categoryName: 'Модуль числа',
        prompt: 'Вычислите значение выражения (сначала считайте внутри модуля!):',
        formulaHtml: `|${fmtNum(a)} − ${b}| − |${fmtNum(a)}|`,
        answerNum: ans,
        rawDistractors: [Math.abs(a - b) + Math.abs(a), (a - b) - a, -ans],
        hint: 'Сначала вычислите разность внутри первого модуля, затем возьмите модуль от полученного числа.',
        solutionSteps: [
          `Внутри первого модуля: ${fmtNum(a)} − ${b} = ${fmtNum(a - b)}.`,
          `Модули: |${fmtNum(a - b)}| = ${Math.abs(a - b)}, |${fmtNum(a)}| = ${Math.abs(a)}.`,
          `Разность: ${Math.abs(a - b)} − ${Math.abs(a)} = ${fmtNum(ans)}.`,
          `Ответ: ${fmtNum(ans)}.`
        ]
      });
    }

    if (mode === 'mod_eq_count') {
      const c = pickRandom([-7, -3, 0, 5, 9, -12, 4]);
      const ans = c < 0 ? 0 : (c === 0 ? 1 : 2);
      return buildTask({
        category: 'module',
        categoryName: 'Модуль числа',
        prompt: 'Сколько корней имеет уравнение?',
        formulaHtml: `|x| = ${fmtNum(c)}`,
        answerNum: ans,
        rawDistractors: [0, 1, 2, 3].filter(v => v !== ans),
        hint: 'Модуль не может быть отрицательным. При c > 0 — два противоположных корня, при c = 0 — один, при c < 0 — нет корней.',
        solutionSteps: [
          c < 0
            ? `Так как |x| ≥ 0 для любого x, а справа отрицательное число ${fmtNum(c)}, корней нет (0).`
            : c === 0
              ? `Единственное число с модулем 0 — это x = 0 (1 корень).`
              : `Модуль равен ${c} для двух чисел: x = ${c} и x = −${c} (2 корня).`,
          `Ответ: ${ans}.`
        ]
      });
    }

    // mod_eq_max: |x| + k = m -> найдите больший корень
    const xPos = randInt(3, 18);
    const k = randInt(2, 12);
    const m = xPos + k;
    return buildTask({
      category: 'module',
      categoryName: 'Модуль числа',
      prompt: 'Решите уравнение и запишите в ответ <strong>больший</strong> корень:',
      formulaHtml: `|x| + ${k} = ${m}`,
      answerNum: xPos,
      rawDistractors: [-xPos, m + k, xPos - 1],
      hint: 'Сначала найдите |x|, перенеся слагаемое k в правую часть с противоположным знаком.',
      solutionSteps: [
        `|x| = ${m} − ${k} = ${xPos}.`,
        `Корни уравнения: x₁ = −${xPos} и x₂ = ${xPos}.`,
        `Больший корень: ${xPos}.`,
        `Ответ: ${xPos}.`
      ]
    });
  }

  // 4. Раскрытие скобок со знаками (brackets)
  function genBrackets() {
    const mode = pickRandom(['minus_paren', 'num_minus_paren', 'dist_neg', 'two_parens']);

    if (mode === 'minus_paren') {
      const a = randNonZero(-15, 15);
      const b = randInt(3, 18);
      const ans = -(a - b);
      return buildTask({
        category: 'brackets',
        categoryName: 'Раскрытие скобок',
        prompt: 'Раскройте скобки и вычислите значение выражения:',
        formulaHtml: `−(${fmtNum(a)} − ${b})`,
        answerNum: ans,
        rawDistractors: [-a - b, a - b, a + b],
        hint: 'Если перед скобками стоит знак «−», при раскрытии все знаки внутри скобок меняются на противоположные.',
        solutionSteps: [
          `Меняем знаки внутри скобок: −(${fmtNum(a)} − ${b}) = ${fmtNum(-a)} + ${b}.`,
          `Вычисляем: ${fmtNum(-a)} + ${b} = ${fmtNum(ans)}.`,
          `Ответ: ${fmtNum(ans)}.`
        ]
      });
    }

    if (mode === 'num_minus_paren') {
      const x = randInt(-10, 15);
      const a = randInt(4, 18);
      const b = randInt(3, 16);
      const ans = x - (a - b);
      return buildTask({
        category: 'brackets',
        categoryName: 'Раскрытие скобок',
        prompt: 'Раскройте скобки и найдите значение выражения:',
        formulaHtml: `${fmtNum(x)} − (${a} − ${b})`,
        answerNum: ans,
        rawDistractors: [x - a - b, x + a - b, -ans],
        hint: 'x − (a − b) = x − a + b. Не забудьте поменять знак перед b!',
        solutionSteps: [
          `Раскроем скобки: ${fmtNum(x)} − ${a} + ${b}.`,
          `Посчитаем слева направо: ${fmtNum(x - a)} + ${b} = ${fmtNum(ans)}.`,
          `Ответ: ${fmtNum(ans)}.`
        ]
      });
    }

    if (mode === 'dist_neg') {
      const k = -randInt(2, 5);
      const a = randInt(-6, 8);
      const b = randInt(2, 9);
      const ans = k * (a - b);
      return buildTask({
        category: 'brackets',
        categoryName: 'Раскрытие скобок',
        prompt: 'Раскройте скобки по распределительному закону и вычислите:',
        formulaHtml: `${fmtNum(k)} · (${fmtNum(a)} − ${b})`,
        answerNum: ans,
        rawDistractors: [k * a - b, -ans, k * (a + b)],
        hint: 'Умножьте отрицательное число k на КАЖДОЕ слагаемое в скобках, следя за знаками.',
        solutionSteps: [
          `Раскроем скобки: ${fmtNum(k)}·${wrapNeg(a)} − ${fmtNum(k)}·${b} = ${fmtNum(k * a)} + ${Math.abs(k * b)}.`,
          `Вычислим: ${fmtNum(ans)}.`,
          `Ответ: ${fmtNum(ans)}.`
        ]
      });
    }

    // two_parens: (a - b) - (c - d)
    const a = randInt(-8, 12);
    const b = randInt(2, 12);
    const c = randInt(-6, 10);
    const d = randInt(2, 14);
    const ans = (a - b) - (c - d);
    return buildTask({
      category: 'brackets',
      categoryName: 'Раскрытие скобок',
      prompt: 'Раскройте обе скобки и найдите значение выражения:',
      formulaHtml: `(${fmtNum(a)} − ${b}) − (${fmtNum(c)} − ${d})`,
      answerNum: ans,
      rawDistractors: [a - b - c - d, (a - b) + (c - d), -ans],
      hint: 'Перед второй скобкой минус — поменяйте знаки у обоих чисел внутри неё.',
      solutionSteps: [
        `Раскроем скобки: ${fmtNum(a)} − ${b} − ${wrapNeg(c)} + ${d}.`,
        `Первая часть: ${fmtNum(a - b)}. Вторая часть: −(${fmtNum(c - d)}) = ${fmtNum(-(c - d))}.`,
        `Итого: ${fmtNum(a - b)} + ${wrapNeg(-(c - d))} = ${fmtNum(ans)}.`,
        `Ответ: ${fmtNum(ans)}.`
      ]
    });
  }

  const SUCCESS_STRATEGIES = {
    add_sub: 'Правило сложения и вычитания чисел с разными знаками применено точно.',
    mul_div: 'Правило знаков при умножении/делении («минус на минус даёт плюс») сработало верно.',
    module: 'Модуль числа всегда неотрицателен — порядок снятия модуля выполнен без ошибок.',
    brackets: 'Раскрытие скобок с учётом знака «−» перед скобкой выполнено безошибочно.'
  };

  function enrichTask(task) {
    if (!task) return task;
    if (!task.successStrategy) {
      task.successStrategy = SUCCESS_STRATEGIES[task.category] || 'Знаки и действия с отрицательными числами выполнены верно.';
    }
    if (!Array.isArray(task.hintLadder) || !task.hintLadder.length) {
      const ladder = [];
      if (task.hint) ladder.push({ level: 1, type: 'strategic', title: 'Правило знаков', text: task.hint });
      if (Array.isArray(task.solutionSteps) && task.solutionSteps.length > 1) {
        ladder.push({ level: 2, type: 'conceptual', title: 'Первый шаг', text: task.solutionSteps[0] });
      }
      task.hintLadder = ladder;
    }
    if (!Array.isArray(task.commonErrors)) {
      task.commonErrors = [];
    }
    const ansNum = Number(String(task.answer).replace('−', '-').replace(',', '.'));
    if (Number.isFinite(ansNum) && ansNum !== 0) {
      const signMsg = task.category === 'mul_div'
        ? 'Число по модулю найдено верно, но перепутан знак: «−» на «−» даёт «+», а разные знаки дают «−».'
        : task.category === 'brackets'
          ? 'Значение по модулю верное, но потерян или лишний знак при раскрытии скобок с минусом перед ними.'
          : 'Число по модулю верное, но знак результата противоположный — проверь, какое слагаемое больше по модулю.';
      task.commonErrors.push({
        value: -ansNum,
        tag: 'sign_error',
        label: 'Ошибка в знаке',
        feedback: signMsg
      });
    }
    return task;
  }

  function diagnoseError(studentVal, task) {
    if (typeof root !== 'undefined' && root.TrainerFeedbackEngine && typeof root.TrainerFeedbackEngine.diagnoseError === 'function') {
      return root.TrainerFeedbackEngine.diagnoseError(studentVal, task);
    }
    if (!task || !Array.isArray(task.commonErrors)) return null;
    const parsed = Number(normalizeAnswer(studentVal));
    if (!Number.isFinite(parsed)) return null;
    return task.commonErrors.find(e => typeof e.value === 'number' && Math.abs(parsed - e.value) < 0.0001) || null;
  }

  function generateTask(category = 'mixed_all') {
    const cat = String(category || 'mixed_all').trim();
    let task;
    switch (cat) {
      case 'add_sub': task = genAddSub(); break;
      case 'mul_div': task = genMulDiv(); break;
      case 'module': task = genModule(); break;
      case 'brackets': task = genBrackets(); break;
      case 'mixed_all':
      default:
        task = pickRandom([genAddSub, genMulDiv, genModule, genBrackets])();
        break;
    }
    return enrichTask(task);
  }

  function normalizeAnswer(raw) {
    if (raw === null || raw === undefined) return '';
    return String(raw).trim().toLowerCase().replace(/−/g, '-').replace(/–/g, '-').replace(/,/g, '.').replace(/\s+/g, '');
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
    return Number.isFinite(uNum) && Number.isFinite(tNum) && Math.abs(uNum - tNum) < 1e-6;
  }

  return {
    generateTask,
    checkAnswer,
    diagnoseError,
    categories: [
      { id: 'mixed_all', title: 'Все темы' },
      { id: 'add_sub', title: 'Сложение и вычитание' },
      { id: 'mul_div', title: 'Умножение и деление' },
      { id: 'module', title: 'Модуль числа' },
      { id: 'brackets', title: 'Раскрытие скобок' }
    ]
  };
}));
