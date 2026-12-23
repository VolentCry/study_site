/**
 * Тренажёр ОГЭ по математике · Задание №9
 * «Уравнения, системы уравнений»
 * Согласовано с открытым банком ФИПИ и Решу ОГЭ (sdamgia.ru, Темы 7 и 43)
 *
 * Поддерживает режим пошагового inner-loop:
 * - subType: устойчивый идентификатор прототипа для закрепления
 * - commonErrors: детерминированная диагностика типичных ошибок по ответу ученика
 * - hintLadder: 3 уровня подсказок (стратегическая → концептуальная → интерактивный шаг)
 * - reflectionCheck: мини-проверка понимания при полном разборе (bottom-out)
 * - successStrategy: атрибуционная обратная связь, связанная со стратегией решения
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.OgeTask9Trainer = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {

  function gcd(a, b) {
    a = Math.abs(a);
    b = Math.abs(b);
    while (b) {
      const t = b;
      b = a % b;
      a = t;
    }
    return a || 1;
  }

  function lcm(a, b) {
    if (!a || !b) return 0;
    return Math.abs(a * b) / gcd(a, b);
  }

  function formatNum(n) {
    const rounded = Math.round(n * 1000000) / 1000000;
    const normalized = Object.is(rounded, -0) ? 0 : rounded;
    return String(normalized).replace('.', ',');
  }

  function formatNumParen(n) {
    return n < 0 ? `(${formatNum(n)})` : formatNum(n);
  }

  function fracHtml(num, den) {
    return `<span class="fraction"><span class="num">${num}</span><span class="den">${den}</span></span>`;
  }

  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function formatSigned(num) {
    if (num > 0) return `+ ${num}`;
    if (num < 0) return `− ${Math.abs(num)}`;
    return '';
  }

  function formatLinearTerm(coeff, variable) {
    if (coeff === 1) return variable;
    if (coeff === -1) return `−${variable}`;
    return `${coeff < 0 ? `−${Math.abs(coeff)}` : coeff}${variable}`;
  }

  function formatAxPlusB(a, b, variable = 'x') {
    const first = formatLinearTerm(a, variable);
    if (b === 0) return first;
    return `${first} ${formatSigned(b)}`;
  }

  function formatSignedTerm(coeff, variable = 'x') {
    if (coeff === 0) return '';
    if (coeff === 1) return `+ ${variable}`;
    if (coeff === -1) return `− ${variable}`;
    return coeff > 0 ? `+ ${coeff}${variable}` : `− ${Math.abs(coeff)}${variable}`;
  }

  function parseUserNumber(raw) {
    if (raw === null || raw === undefined) return NaN;
    const normalized = String(raw).trim()
      .replace(/\s+/g, '')
      .replace(/−|—/g, '-')
      .replace(',', '.');
    if (!normalized) return NaN;
    if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(normalized)) return NaN;
    return parseFloat(normalized);
  }

  /**
   * Очищает список типичных ошибок: оставляет только конечные числа,
   * не совпадающие с правильным ответом и без дубликатов.
   */
  function finalizeCommonErrors(candidates, correctAnswer) {
    const seen = [];
    const result = [];
    for (const item of candidates) {
      if (!item || typeof item.value !== 'number' || !Number.isFinite(item.value)) continue;
      if (Math.abs(item.value - correctAnswer) < 0.0001) continue;
      if (seen.some(v => Math.abs(v - item.value) < 0.0001)) continue;
      seen.push(item.value);
      result.push({
        value: Math.round(item.value * 1000000) / 1000000,
        tag: item.tag,
        label: item.label || '',
        feedback: item.feedback
      });
    }
    return result;
  }

  /**
   * Создаёт интерактивный шаг-проверку с уникальными перемешанными вариантами.
   */
  function buildStepCheck(prompt, correctOption, distractors, afterSuccess, wrongFeedback) {
    const uniqueOptions = [String(correctOption)];
    for (const d of distractors) {
      const s = String(d);
      if (!uniqueOptions.includes(s)) uniqueOptions.push(s);
    }
    return {
      level: 3,
      type: 'step_check',
      title: 'Промежуточный шаг',
      prompt,
      options: shuffleArray(uniqueOptions),
      correctOption: String(correctOption),
      afterSuccess,
      wrongFeedback
    };
  }

  function buildReflection(prompt, correctOption, distractors, explanation) {
    const uniqueOptions = [String(correctOption)];
    for (const d of distractors) {
      const s = String(d);
      if (!uniqueOptions.includes(s)) uniqueOptions.push(s);
    }
    return {
      prompt,
      options: shuffleArray(uniqueOptions),
      correctOption: String(correctOption),
      explanation
    };
  }

  // --- 1. ЛИНЕЙНЫЕ УРАВНЕНИЯ (ТЕМА 7) ---

  // 1.1 Базовое линейное: ax + b = cx + d
  function genLinearSimple() {
    const x = randInt(-12, 12);
    let a = pickRandom([-7, -6, -5, -4, -3, -2, 2, 3, 4, 5, 6, 7, 8]);
    let c = pickRandom([-5, -4, -3, -2, 2, 3, 4, 5]);
    while (a === c) {
      c = pickRandom([-5, -4, -3, -2, 2, 3, 4, 5]);
    }
    let b = randInt(-20, 20);
    if (b === 0) b = pickRandom([-7, -5, 4, 6, 9]);
    let d = (a - c) * x + b;
    if (d === 0) {
      b += 3;
      d = (a - c) * x + b;
    }

    const leftPart = formatAxPlusB(a, b);
    const rightPart = formatAxPlusB(c, d);
    const questionHtml = `<div class="math-expr"><span class="expr-line">${leftPart} = ${rightPart}</span></div>`;

    const diffCoeff = a - c;
    const diffConst = d - b;

    const movedLine = `${formatLinearTerm(a, 'x')} ${formatSignedTerm(-c, 'x')} = ${d} ${formatSigned(-b)}`.replace(/\s+/g, ' ').trim();
    const solutionSteps = [
      `Переносим слагаемые с переменной <em>x</em> в левую часть, а числа — в правую, меняя их знаки на противоположные:<br>${movedLine}`,
      `Приводим подобные слагаемые:<br><strong>${formatLinearTerm(diffCoeff, 'x')} = ${diffConst}</strong>`,
      `Делим обе части уравнения на коэффициент при <em>x</em> (${diffCoeff}):<br>` +
      `$x = ${diffConst} : ${formatNumParen(diffCoeff)} = $ <strong>${formatNum(x)}</strong>`
    ];

    const cMovedWrong = a + c;
    const bMovedWrong = d + b;
    const commonErrors = finalizeCommonErrors([
      {
        value: cMovedWrong !== 0 ? diffConst / cMovedWrong : NaN,
        tag: 'sign_on_move_x',
        label: 'Знак при переносе x',
        feedback: `При переносе <strong>${formatLinearTerm(c, 'x')}</strong> через знак «=» его знак нужно поменять на противоположный (${formatSignedTerm(-c, 'x')}).`
      },
      {
        value: bMovedWrong / diffCoeff,
        tag: 'sign_on_move_const',
        label: 'Знак при переносе числа',
        feedback: `Коэффициент при <em>x</em> получается верным, но при переносе числа <strong>${b > 0 ? `+${b}` : b}</strong> в правую часть знак должен поменяться на противоположный.`
      },
      {
        value: -x,
        tag: 'final_sign',
        label: 'Знак при делении',
        feedback: `Модуль ответа верный! Перепроверь знак при делении <strong>${diffConst}</strong> на <strong>${formatNumParen(diffCoeff)}</strong>.`
      },
      {
        value: diffCoeff !== 0 ? diffCoeff / diffConst : NaN,
        tag: 'inverted_division',
        label: 'Перевёрнутое деление',
        feedback: `Чтобы найти <em>x</em> из <strong>${diffCoeff}x = ${diffConst}</strong>, нужно делить правую часть на коэффициент при <em>x</em>, а не наоборот.`
      }
    ], x);

    const hintLadder = [
      {
        level: 1,
        type: 'strategic',
        title: 'Стратегия',
        text: 'Собери все слагаемые с <em>x</em> в левой части уравнения, а все числа — в правой.'
      },
      {
        level: 2,
        type: 'conceptual',
        title: 'Идея / ловушка',
        text: `Когда переносишь слагаемое через знак «=», меняй его знак: ${formatLinearTerm(c, 'x')} станет <strong>${formatSignedTerm(-c, 'x')}</strong>, а ${b > 0 ? `+${b}` : `−${Math.abs(b)}`} станет <strong>${formatSigned(-b)}</strong>.`
      },
      buildStepCheck(
        `Что получится после переноса слагаемых и приведения подобных?`,
        `${formatLinearTerm(diffCoeff, 'x')} = ${diffConst}`,
        [
          `${formatLinearTerm(a + c, 'x')} = ${diffConst}`,
          `${formatLinearTerm(diffCoeff, 'x')} = ${d + b}`,
          `${formatLinearTerm(a + c, 'x')} = ${d + b}`
        ],
        `Точно! Из <strong>${formatLinearTerm(diffCoeff, 'x')} = ${diffConst}</strong> осталось разделить правую часть на <strong>${diffCoeff}</strong>.`,
        `Проверь знаки при переносе через «=»: коэффициент при <em>x</em> равен ${a} − (${c}), а число справа — ${d} − (${b}).`
      )
    ];

    const reflectionCheck = buildReflection(
      `Если в уравнении перенести слагаемое <strong>${formatLinearTerm(c, 'x')}</strong> через знак «=», как оно запишется?`,
      formatSignedTerm(-c, 'x'),
      [formatSignedTerm(c, 'x'), formatSignedTerm(-c, '') || '0'],
      'При переносе через знак равенства знак слагаемого всегда меняется на противоположный.'
    );

    return {
      category: 'linear_equations',
      subType: 'linear_simple',
      catName: 'Линейные уравнения',
      questionHtml,
      answer: x,
      displayAnswer: formatNum(x),
      solutionSteps,
      hint: 'Собери все слагаемые с x слева, а числа справа, после чего раздели правую часть на коэффициент при x.',
      commonErrors,
      hintLadder,
      reflectionCheck,
      successStrategy: 'Перенос слагаемых со сменой знака и аккуратное деление на коэффициент сработали точно.'
    };
  }

  // 1.2 Линейное со скобками (3 подвида)
  function genLinearBrackets(forcedSubType) {
    let type = pickRandom([1, 2, 3]);
    if (forcedSubType === 'linear_brackets_simple') type = 1;
    else if (forcedSubType === 'linear_brackets_minus') type = 2;
    else if (forcedSubType === 'linear_brackets_both') type = 3;

    if (type === 1) {
      // k(x - m) = right (конечная десятичная дробь)
      const k = pickRandom([2, 4, 5, 8]);
      const m = randInt(1, 10);
      let right = randInt(-15, 15);
      while (right + k * m === 0) right = randInt(-15, 15);
      const answer = (right + k * m) / k;

      const questionHtml = `<div class="math-expr"><span class="expr-line">${k}(x − ${m}) = ${right}</span></div>`;
      const solutionSteps = [
        `Раскрываем скобки в левой части уравнения:<br>${k}x − ${k * m} = ${right}`,
        `Переносим свободный член в правую часть со сменой знака:<br>${k}x = ${right} + ${k * m} = ${right + k * m}`,
        `Находим неизвестный множитель <em>x</em>:<br>$x = ${right + k * m} : ${k} = $ <strong>${formatNum(answer)}</strong>`
      ];

      const commonErrors = finalizeCommonErrors([
        {
          value: (right + m) / k,
          tag: 'partial_distribute',
          label: 'Не умножил число в скобке',
          feedback: `Кажется, множитель <strong>${k}</strong> умножился только на <em>x</em>, а про <strong>−${m}</strong> забыли. Проверь: ${k} · (${m}) = ${k * m}.`
        },
        {
          value: (right - k * m) / k,
          tag: 'sign_on_move_const',
          label: 'Знак при переносе числа',
          feedback: `Скобки раскрыты верно! Но при переносе <strong>−${k * m}</strong> в правую часть знак должен стать «+».`
        },
        {
          value: -answer,
          tag: 'final_sign',
          label: 'Знак ответа',
          feedback: 'Модуль верный — перепроверь знак в последнем делении.'
        }
      ], answer);

      const hintLadder = [
        {
          level: 1,
          type: 'strategic',
          title: 'Стратегия',
          text: `Можно либо раскрыть скобки, умножив ${k} на оба слагаемых, либо сразу разделить обе части на ${k}.`
        },
        {
          level: 2,
          type: 'conceptual',
          title: 'Идея / ловушка',
          text: `Если раскрываешь скобки, умножь <strong>${k}</strong> и на <em>x</em>, и на <strong>−${m}</strong>: получишь <strong>${k}x − ${k * m} = ${right}</strong>.`
        },
        buildStepCheck(
          `Чему равно выражение <strong>${k}x</strong> после переноса числа вправо?`,
          `${k}x = ${right + k * m}`,
          [
            `${k}x = ${right - k * m}`,
            `${k}x = ${right + m}`,
            `${k}x = ${right - m}`
          ],
          `Верно! Осталось разделить <strong>${right + k * m}</strong> на <strong>${k}</strong> (ответ можно записать десятичной дробью).`,
          `Проверь: ${k} · (−${m}) = −${k * m}, а при переносе через «=» минус меняется на плюс.`
        )
      ];

      const reflectionCheck = buildReflection(
        `В уравнении <strong>${k}(x − ${m}) = ${right}</strong> какое слагаемое получится при раскрытии скобок вместо «?» в записи <em>${k}x − ? = ${right}</em>?`,
        String(k * m),
        [String(m), String(k + m)],
        `Множитель ${k} умножается на каждое слагаемое внутри скобки: ${k} · ${m} = ${k * m}.`
      );

      return {
        category: 'linear_equations',
        subType: 'linear_brackets_simple',
        catName: 'Линейные уравнения',
        questionHtml,
        answer,
        displayAnswer: formatNum(answer),
        solutionSteps,
        hint: 'Раскрой скобки, умножив коэффициент на каждое слагаемое внутри.',
        commonErrors,
        hintLadder,
        reflectionCheck,
        successStrategy: 'Ты не забыл распределить множитель на оба слагаемых в скобке и аккуратно разделил.'
      };
    }

    if (type === 2) {
      // x - a(b - cx) = leftVal (классическая ловушка со знаком минус перед скобкой)
      const x = randInt(-8, 8);
      const a = pickRandom([2, 3, 4, 5]);
      const b = randInt(1, 6);
      const c = pickRandom([2, 3, 4, 5]);
      const leftVal = x - a * (b - c * x);

      const questionHtml = `<div class="math-expr"><span class="expr-line">x − ${a}(${b} − ${c}x) = ${leftVal}</span></div>`;
      const coeffX = 1 + a * c;

      const solutionSteps = [
        `Раскрываем скобки, учитывая знак минус перед множителем ${a}:<br>` +
        `x − ${a * b} + ${a * c}x = ${leftVal}`,
        `Приводим подобные слагаемые в левой части:<br>` +
        `${coeffX}x − ${a * b} = ${leftVal}`,
        `Переносим число в правую часть со сменой знака:<br>${coeffX}x = ${leftVal} + ${a * b} = ${leftVal + a * b}`,
        `Делим на ${coeffX}:<br>$x = ${leftVal + a * b} : ${coeffX} = $ <strong>${formatNum(x)}</strong>`
      ];

      const commonErrors = finalizeCommonErrors([
        {
          value: (leftVal + a * b) / (1 - a * c),
          tag: 'sign_in_brackets',
          label: 'Минус на минус при раскрытии',
          feedback: `Частая ловушка! Проверь знак при раскрытии скобок: <strong>−${a} · (−${c}x)</strong> даёт <strong>+${a * c}x</strong>, а не минус.`
        },
        {
          value: (leftVal - a * b) / coeffX,
          tag: 'sign_on_move_const',
          label: 'Знак при переносе числа',
          feedback: `Скобки раскрыты верно! Проверь перенос <strong>−${a * b}</strong> в правую часть: знак должен поменяться на «+».`
        },
        {
          value: (leftVal + a * b) / (1 + c),
          tag: 'partial_distribute',
          label: 'Не умножил второе слагаемое',
          feedback: `Множитель <strong>−${a}</strong> нужно умножить на <em>каждое</em> слагаемое внутри скобок, включая <strong>−${c}x</strong>.`
        },
        {
          value: (leftVal + b) / coeffX,
          tag: 'partial_distribute_const',
          label: 'Не умножил первое слагаемое',
          feedback: `Не забудь умножить <strong>−${a}</strong> и на первое слагаемое <strong>${b}</strong>: получится <strong>−${a * b}</strong>.`
        },
        {
          value: -x,
          tag: 'final_sign',
          label: 'Знак ответа',
          feedback: 'Модуль верный — перепроверь знак при последнем делении.'
        }
      ], x);

      const hintLadder = [
        {
          level: 1,
          type: 'strategic',
          title: 'Стратегия',
          text: 'Сначала раскрой скобки (особое внимание знаку перед ними!), затем приведи подобные с <em>x</em> слева и перенеси число вправо.'
        },
        {
          level: 2,
          type: 'conceptual',
          title: 'Идея / ловушка',
          text: `Перед скобкой стоит <strong>−${a}</strong>. При умножении <strong>−${a}</strong> на <strong>−${c}x</strong> срабатывает правило: «минус на минус даёт плюс».`
        },
        buildStepCheck(
          `Что получится после раскрытия скобок: <strong>x − ${a * b} [ ? ] = ${leftVal}</strong>?`,
          `+ ${a * c}x`,
          [`− ${a * c}x`, `+ ${c}x`],
          `Отлично! Получилось <strong>${coeffX}x − ${a * b} = ${leftVal}</strong>. Перенеси число вправо и найди <em>x</em>.`,
          `Умножь −${a} на (−${c}x): два минуса дают плюс, а коэффициенты перемножаются.`
        )
      ];

      const reflectionCheck = buildReflection(
        `Если в похожем уравнении встретится <strong>−${a + 1}(2 − ${c}x)</strong>, какое слагаемое с <em>x</em> получится после раскрытия?`,
        `+${(a + 1) * c}x`,
        [`−${(a + 1) * c}x`, `+${c}x`],
        `При умножении −${a + 1} на (−${c}x) знаки «−» и «−» дают «+», а ${a + 1} · ${c} = ${(a + 1) * c}.`
      );

      return {
        category: 'linear_equations',
        subType: 'linear_brackets_minus',
        catName: 'Линейные уравнения',
        questionHtml,
        answer: x,
        displayAnswer: formatNum(x),
        solutionSteps,
        hint: 'Осторожно со знаками при раскрытии скобок: минус на минус даёт плюс.',
        commonErrors,
        hintLadder,
        reflectionCheck,
        successStrategy: 'Ты не попался в ловушку со знаком «минус перед скобкой» и точно привёл подобные.'
      };
    }

    // type === 3: a(x + b) = c(x + d), с гарантированно точным целым корнем x!
    const x = randInt(-10, 10);
    let a = pickRandom([2, 3, 4, 5]);
    let c = pickRandom([2, 3, 4, 5, 6]);
    while (a === c) c = pickRandom([2, 3, 4, 5, 6]);
    // Подбираем b так, чтобы (x + b) делилось на c => d = a*(x+b)/c - x всегда целое!
    const m = pickRandom([-3, -2, -1, 1, 2, 3]);
    const b = m * c - x;
    const d = a * m - x;
    // Проверка: a*(x+b) = a*m*c, c*(x+d) = c*a*m. Всегда точное равенство!

    const leftExpr = b === 0 ? `${a}x` : `${a}(x ${formatSigned(b)})`;
    const rightExpr = d === 0 ? `${c}x` : `${c}(x ${formatSigned(d)})`;
    const questionHtml = `<div class="math-expr"><span class="expr-line">${leftExpr} = ${rightExpr}</span></div>`;

    const leftExpanded = formatAxPlusB(a, a * b);
    const rightExpanded = formatAxPlusB(c, c * d);
    const diffCoeff = a - c;
    const diffConst = c * d - a * b;

    const solutionSteps = [
      `Раскрываем скобки с обеих сторон уравнения:<br>${leftExpanded} = ${rightExpanded}`,
      `Группируем слагаемые с <em>x</em> слева, а числа справа:<br>${a}x − ${c}x = ${c * d} ${formatSigned(-a * b)}`,
      `Приводим подобные:<br><strong>${formatLinearTerm(diffCoeff, 'x')} = ${diffConst}</strong>`,
      `Находим корень:<br>$x = ${diffConst} : ${formatNumParen(diffCoeff)} = $ <strong>${formatNum(x)}</strong>`
    ];

    const commonErrors = finalizeCommonErrors([
      {
        value: diffConst / (a + c),
        tag: 'sign_on_move_x',
        label: 'Знак при переносе x',
        feedback: `Скобки раскрыты верно! Проверь перенос <strong>${c}x</strong> влево: должно быть <strong>${a}x − ${c}x</strong>.`
      },
      {
        value: (c * d + a * b) / diffCoeff,
        tag: 'sign_on_move_const',
        label: 'Знак при переносе числа',
        feedback: `Проверь знак числа <strong>${formatNum(a * b)}</strong> при переносе из левой части в правую.`
      },
      {
        value: (d - b) / diffCoeff,
        tag: 'partial_distribute',
        label: 'Не раскрыл коэффициенты на числа',
        feedback: `При раскрытии скобок умножай коэффициенты <strong>${a}</strong> и <strong>${c}</strong> не только на <em>x</em>, но и на числа внутри скобок.`
      },
      {
        value: -x,
        tag: 'final_sign',
        label: 'Знак ответа',
        feedback: 'Модуль верный — перепроверь знак в последнем делении.'
      }
    ], x);

    const hintLadder = [
      {
        level: 1,
        type: 'strategic',
        title: 'Стратегия',
        text: 'Раскрой скобки в обеих частях уравнения — так оно сведётся к обычному линейному уравнению.'
      },
      {
        level: 2,
        type: 'conceptual',
        title: 'Идея / ловушка',
        text: `Умножь <strong>${a}</strong> на оба слагаемых слева и <strong>${c}</strong> на оба слагаемых справа, следя за знаками при переносе через «=».`
      },
      buildStepCheck(
        `Какое уравнение получится после раскрытия скобок?`,
        `${leftExpanded} = ${rightExpanded}`,
        [
          `${formatAxPlusB(a, b)} = ${formatAxPlusB(c, d)}`,
          `${leftExpanded} = ${formatAxPlusB(c, -c * d)}`,
          `${formatAxPlusB(a, -a * b)} = ${rightExpanded}`
        ],
        `Точно! Теперь перенеси <strong>${c}x</strong> влево, а число <strong>${a * b}</strong> вправо.`,
        `Проверь умножение каждого коэффициента на оба слагаемых внутри своей скобки.`
      )
    ];

    const reflectionCheck = buildReflection(
      `После раскрытия скобок <strong>${leftExpr} = ${rightExpr}</strong> какое число останется справа от <em>${c}x</em>?`,
      formatNum(c * d),
      [
        d !== 0 ? formatNum(d) : formatNum(c),
        (d !== 0 && a * d !== c * d) ? formatNum(a * d) : formatNum(-c * d || c + a)
      ],
      `Коэффициент ${c} умножается на ${formatNumParen(d)}, получаем ${formatNum(c * d)}.`
    );

    return {
      category: 'linear_equations',
      subType: 'linear_brackets_both',
      catName: 'Линейные уравнения',
      questionHtml,
      answer: x,
      displayAnswer: formatNum(x),
      solutionSteps,
      hint: 'Раскрой скобки слева и справа, затем перенеси неизвестные влево, а числа вправо.',
      commonErrors,
      hintLadder,
      reflectionCheck,
      successStrategy: 'Ты точно раскрыл скобки с обеих сторон и без ошибок свёл уравнение к виду Ax = B.'
    };
  }

  // 1.3 Линейное с дробными коэффициентами: x/d1 ± x/d2 = rightSide
  function genLinearFractions() {
    const denoms = [[2, 3], [3, 4], [2, 5], [3, 5], [4, 5], [2, 7], [3, 7]];
    const [d1, d2] = pickRandom(denoms);
    const commonDen = lcm(d1, d2);
    const m1 = commonDen / d1;
    const m2 = commonDen / d2;
    const isAdd = Math.random() > 0.4;
    const op = isAdd ? '+' : '−';
    const numCoeff = isAdd ? (m1 + m2) : (m1 - m2);

    const k = randInt(1, 5) * (Math.random() > 0.5 ? 1 : -1);
    const x = k * (commonDen / gcd(commonDen, Math.abs(numCoeff)));
    const rightSide = Math.round((numCoeff * x) / commonDen);
    const rhsScaled = commonDen * rightSide;

    const questionHtml = `<div class="math-expr"><span class="expr-line">${fracHtml('x', d1)} ${op} ${fracHtml('x', d2)} = ${rightSide}</span></div>`;

    const solutionSteps = [
      `Умножаем обе части уравнения на наименьший общий знаменатель дробей (${commonDen}):<br>` +
      `${commonDen} · (${fracHtml('x', d1)} ${op} ${fracHtml('x', d2)}) = ${commonDen} · ${rightSide}`,
      `Сокращаем знаменатели:<br>${m1}x ${op} ${m2}x = ${rhsScaled}`,
      `Приводим подобные:<br><strong>${numCoeff}x = ${rhsScaled}</strong>`,
      `Делим обе части на ${numCoeff}:<br>$x = ${rhsScaled} : ${numCoeff} = $ <strong>${formatNum(x)}</strong>`
    ];

    const wrongOpCoeff = isAdd ? (m1 - m2) : (m1 + m2);
    const commonErrors = finalizeCommonErrors([
      {
        value: rightSide / numCoeff,
        tag: 'forgot_rhs_multiply',
        label: 'Не умножил правую часть',
        feedback: `Ты привёл дроби к общему знаменателю <strong>${commonDen}</strong>, но забыл умножить на него <strong>правую часть (${rightSide})</strong>!`
      },
      {
        value: wrongOpCoeff !== 0 ? rhsScaled / wrongOpCoeff : NaN,
        tag: 'wrong_op_sign',
        label: 'Перепутал + и −',
        feedback: `Перепроверь знак между дробями: здесь стоит «<strong>${op}</strong>», поэтому коэффициенты дают <strong>${m1} ${op} ${m2} = ${numCoeff}</strong>.`
      },
      {
        value: -x,
        tag: 'final_sign',
        label: 'Знак ответа',
        feedback: 'Модуль верный — перепроверь знак при делении.'
      }
    ], x);

    const hintLadder = [
      {
        level: 1,
        type: 'strategic',
        title: 'Стратегия',
        text: 'Избавься от знаменателей: умножь <em>обе части</em> уравнения на общий знаменатель дробей.'
      },
      {
        level: 2,
        type: 'conceptual',
        title: 'Идея / ловушка',
        text: `Общий знаменатель для ${d1} и ${d2} — это <strong>${commonDen}</strong>. Главная ловушка: не забудь умножить на ${commonDen} не только дроби, но и число <strong>${rightSide}</strong> справа.`
      },
      buildStepCheck(
        `Какое целое уравнение получится после умножения обеих частей на <strong>${commonDen}</strong>?`,
        `${m1}x ${op} ${m2}x = ${rhsScaled}`,
        [
          `${m1}x ${op} ${m2}x = ${rightSide}`,
          `${d1}x ${op} ${d2}x = ${rhsScaled}`,
          `${m1}x ${isAdd ? '−' : '+'} ${m2}x = ${rhsScaled}`
        ],
        `Точно! Приведи <strong>${m1}x ${op} ${m2}x</strong> и раздели <strong>${rhsScaled}</strong> на коэффициент при <em>x</em>.`,
        `Дели ${commonDen} на каждый знаменатель (${commonDen}/${d1} = ${m1}, ${commonDen}/${d2} = ${m2}) и умножь правую часть ${rightSide} на ${commonDen}.`
      )
    ];

    const reflectionCheck = buildReflection(
      `Почему при умножении уравнения на <strong>${commonDen}</strong> справа получается <strong>${rhsScaled}</strong>, а не ${rightSide}?`,
      'Умножать нужно обе части уравнения, чтобы сохранить равенство',
      ['Правая часть всегда больше левой', 'Так проще делить на знаменатель'],
      'Если умножить только левую часть на общий знаменатель, равенство нарушится.'
    );

    return {
      category: 'linear_equations',
      subType: 'linear_fractions',
      catName: 'Линейные уравнения',
      questionHtml,
      answer: x,
      displayAnswer: formatNum(x),
      solutionSteps,
      hint: `Умножь обе части уравнения на общий знаменатель (${commonDen}), чтобы избавиться от дробей.`,
      commonErrors,
      hintLadder,
      reflectionCheck,
      successStrategy: 'Домножение обеих частей на общий знаменатель сразу убрало дроби и упростило счёт.'
    };
  }

  // --- 2. КВАДРАТНЫЕ УРАВНЕНИЯ (ТЕМА 7) ---

  // 2.1 Неполное квадратное вида: ax^2 - c = 0
  function genIncompleteQuadC() {
    const k = randInt(2, 12);
    const a = pickRandom([1, 2, 3, 4, 5]);
    const c = a * k * k;
    const askSmaller = Math.random() > 0.5;

    const questionText = askSmaller
      ? 'Если уравнение имеет более одного корня, в ответ запишите меньший из корней.'
      : 'Если уравнение имеет более одного корня, в ответ запишите больший из корней.';

    const expr = a === 1 ? `x<sup>2</sup> − ${c} = 0` : `${a}x<sup>2</sup> − ${c} = 0`;
    const questionHtml = `
      <div class="math-expr"><span class="expr-line">${expr}</span></div>
      <div class="task-instruction">${questionText}</div>
    `;

    const answer = askSmaller ? -k : k;
    const solutionSteps = [
      `Переносим свободный член в правую часть уравнения:<br>${a === 1 ? 'x<sup>2</sup>' : `${a}x<sup>2</sup>`} = ${c}`,
      a !== 1 ? `Делим обе части уравнения на ${a}:<br>x<sup>2</sup> = ${k * k}` : '',
      `Извлекаем квадратный корень:<br>x = ±√${k * k} → <strong>x<sub>1</sub> = −${k}</strong>, <strong>x<sub>2</sub> = ${k}</strong>`,
      askSmaller
        ? `По условию требуется записать <em>меньший</em> из корней: <strong>${formatNum(answer)}</strong>.`
        : `По условию требуется записать <em>больший</em> из корней: <strong>${formatNum(answer)}</strong>.`
    ].filter(Boolean);

    const commonErrors = finalizeCommonErrors([
      {
        value: -answer,
        tag: 'wrong_root_choice',
        label: 'Не тот из двух корней',
        feedback: `Ты нашёл правильный корень, но перечитай условие: требуется записать <strong>${askSmaller ? 'меньший' : 'больший'}</strong> из корней!`
      },
      {
        value: a > 1 ? Math.sqrt(c) : NaN,
        tag: 'forgot_divide_a',
        label: 'Не разделил на коэффициент a',
        feedback: `Прежде чем извлекать корень, раздели обе части уравнения на коэффициент <strong>${a}</strong> при <em>x²</em>.`
      },
      {
        value: k * k,
        tag: 'forgot_sqrt',
        label: 'Забыл извлечь корень',
        feedback: `<strong>${k * k}</strong> — это значение <em>x²</em>, а не <em>x</em>. Извлеки квадратный корень (не забудь оба знака: ±).`
      }
    ], answer);

    const hintLadder = [
      {
        level: 1,
        type: 'strategic',
        title: 'Стратегия',
        text: 'Вырази <em>x²</em> в левой части уравнения, а затем извлеки квадратный корень — помни, что корней будет <strong>два</strong> (плюс и минус).'
      },
      {
        level: 2,
        type: 'conceptual',
        title: 'Идея / ловушка',
        text: `Квадрат любого числа неотрицателен, поэтому <strong>x² = ${k * k}</strong> даёт два противоположных корня. В конце обязательно проверь, какой просят в ответе: <strong>${askSmaller ? 'меньший' : 'больший'}</strong>.`
      },
      buildStepCheck(
        `Какие два корня имеет уравнение <strong>x² = ${k * k}</strong>?`,
        `−${k} и ${k}`,
        [
          `только ${k}`,
          `−${k * k} и ${k * k}`,
          `0 и ${k}`
        ],
        `Точно! Теперь выбери <strong>${askSmaller ? 'меньший' : 'больший'}</strong> из них и запиши в поле ответа.`,
        `Помни: и (${k})², и (−${k})² равны ${k * k}.`
      )
    ];

    const reflectionCheck = buildReflection(
      `Почему у уравнения <strong>x² = ${k * k}</strong> два корня, а не один?`,
      `Потому что и (−${k})², и ${k}² равны ${k * k}`,
      ['Потому что коэффициент перед x² положительный', 'Так всегда в ОГЭ, даже для x² = 0'],
      'Отрицательное число в чётной степени даёт положительный результат, поэтому подходят оба знака ±.'
    );

    return {
      category: 'quadratic_equations',
      subType: 'quad_incomplete_c',
      catName: 'Квадратные уравнения',
      questionHtml,
      answer,
      displayAnswer: formatNum(answer),
      solutionSteps,
      hint: 'Вырази x² и извлеки квадратный корень с двумя знаками: ±.',
      commonErrors,
      hintLadder,
      reflectionCheck,
      successStrategy: 'Ты не потерял отрицательный корень и внимательно выбрал именно нужный по условию.'
    };
  }

  // 2.2 Неполное квадратное вида: ax^2 + bx = 0
  function genIncompleteQuadB() {
    let root2 = randInt(-12, 12);
    while (root2 === 0) root2 = randInt(-12, 12);
    const a = pickRandom([1, 2, 3, 4, 5]);
    const b = -a * root2;
    const askSmaller = Math.random() > 0.5;

    const questionText = askSmaller
      ? 'Если уравнение имеет более одного корня, в ответ запишите меньший из корней.'
      : 'Если уравнение имеет более одного корня, в ответ запишите больший из корней.';

    const aStr = a === 1 ? '' : `${a}`;
    const bStr = formatSigned(b);
    const expr = `${aStr}x<sup>2</sup> ${bStr}x = 0`;

    const questionHtml = `
      <div class="math-expr"><span class="expr-line">${expr}</span></div>
      <div class="task-instruction">${questionText}</div>
    `;

    const minRoot = Math.min(0, root2);
    const maxRoot = Math.max(0, root2);
    const answer = askSmaller ? minRoot : maxRoot;
    const wrongRoot = askSmaller ? maxRoot : minRoot;

    const solutionSteps = [
      `Выносим общий множитель <em>x</em> за скобки:<br>x · (${aStr}x ${bStr}) = 0`,
      `Произведение равно нулю, когда хотя бы один из множителей равен нулю:<br>` +
      `<strong>x<sub>1</sub> = 0</strong> или ${aStr}x ${bStr} = 0`,
      `${aStr}x = ${-b} → <strong>x<sub>2</sub> = ${formatNum(root2)}</strong>`,
      askSmaller
        ? `Корни уравнения: 0 и ${formatNum(root2)}. Меньший из корней равен <strong>${formatNum(answer)}</strong>.`
        : `Корни уравнения: 0 и ${formatNum(root2)}. Больший из корней равен <strong>${formatNum(answer)}</strong>.`
    ];

    const commonErrors = finalizeCommonErrors([
      {
        value: wrongRoot,
        tag: 'wrong_root_choice',
        label: 'Не тот из двух корней',
        feedback: `Оба корня верны (<strong>${minRoot}</strong> и <strong>${maxRoot}</strong>), но в ответ нужно записать <strong>${askSmaller ? 'меньший' : 'больший'}</strong>!`
      },
      {
        value: -root2,
        tag: 'sign_in_factor',
        label: 'Знак второго корня',
        feedback: `Проверь решение уравнения <strong>${aStr}x ${bStr} = 0</strong>: при переносе <strong>${b > 0 ? `+${b}` : b}</strong> вправо знак меняется.`
      },
      {
        value: a > 1 ? -b : NaN,
        tag: 'forgot_divide_a',
        label: 'Забыл разделить на коэффициент a',
        feedback: `Из <strong>${a}x = ${-b}</strong> нужно разделить <strong>${-b}</strong> на <strong>${a}</strong>.`
      }
    ], answer);

    const hintLadder = [
      {
        level: 1,
        type: 'strategic',
        title: 'Стратегия',
        text: 'Здесь нет свободного числа — не дели обе части на <em>x</em> (иначе потеряешь корень 0)! Вынеси <em>x</em> за скобки.'
      },
      {
        level: 2,
        type: 'conceptual',
        title: 'Идея / ловушка',
        text: 'После вынесения получится произведение <strong>x · (...) = 0</strong>. Оно равно нулю, когда либо первый множитель 0, либо скобка равна 0.'
      },
      buildStepCheck(
        `Какое разложение на множители верно для <strong>${expr}</strong>?`,
        `x(${aStr}x ${bStr}) = 0`,
        [
          `x(${aStr}x ${formatSigned(-b)}) = 0`,
          `${aStr}x(x ${bStr}) = 0`,
          `x(${aStr}x² ${bStr}) = 0`
        ],
        `Верно! Приравняй оба множителя к нулю (один корень сразу <strong>0</strong>) и выбери <strong>${askSmaller ? 'меньший' : 'больший'}</strong>.`,
        `За скобки выносится ровно одна степень <em>x</em>, а знаки внутри скобок не меняются.`
      )
    ];

    const reflectionCheck = buildReflection(
      `Почему нельзя просто «разделить обе части» уравнения <strong>${expr}</strong> на <em>x</em>?`,
      'Потеряется корень x = 0',
      ['Потому что x может быть отрицательным', 'Делить на x нельзя только в дробях'],
      'Если x = 0, деление на x недопустимо, и мы потеряем один из двух корней уравнения.'
    );

    return {
      category: 'quadratic_equations',
      subType: 'quad_incomplete_b',
      catName: 'Квадратные уравнения',
      questionHtml,
      answer,
      displayAnswer: formatNum(answer),
      solutionSteps,
      hint: 'Вынеси общий множитель x за скобки: x(ax + b) = 0.',
      commonErrors,
      hintLadder,
      reflectionCheck,
      successStrategy: 'Вынесение x за скобки сохранило корень 0 и дало быстрое решение без дискриминанта.'
    };
  }

  // 2.3 Полное приведённое квадратное: x^2 + px + q = 0
  function genFullQuad() {
    let x1 = randInt(-9, 9);
    while (x1 === 0) x1 = randInt(-9, 9);
    let x2 = randInt(-9, 9);
    while (x2 === 0 || x1 === x2 || x1 === -x2) {
      x2 = randInt(-9, 9);
    }

    const p = -(x1 + x2);
    const q = x1 * x2;
    const minRoot = Math.min(x1, x2);
    const maxRoot = Math.max(x1, x2);
    const askSmaller = Math.random() > 0.5;

    const questionText = askSmaller
      ? 'Если уравнение имеет более одного корня, в ответ запишите меньший из корней.'
      : 'Если уравнение имеет более одного корня, в ответ запишите больший из корней.';

    const pStr = p === 1 ? '+ x' : p === -1 ? '− x' : `${formatSigned(p)}x`;
    const qStr = formatSigned(q);
    const expr = `x<sup>2</sup> ${pStr} ${qStr} = 0`.replace(/\s+/g, ' ').trim();

    const questionHtml = `
      <div class="math-expr"><span class="expr-line">${expr}</span></div>
      <div class="task-instruction">${questionText}</div>
    `;

    const D = p * p - 4 * q;
    const sqrtD = Math.round(Math.sqrt(D));
    const answer = askSmaller ? minRoot : maxRoot;
    const wrongRoot = askSmaller ? maxRoot : minRoot;

    const solutionSteps = [
      `Вычисляем дискриминант уравнения $D = b^2 − 4ac$:<br>` +
      `$D = (${p})^2 − 4 · 1 · (${q}) = ${p * p} − (${4 * q}) = ${D}$ (√D = ${sqrtD})`,
      `Находим корни по формуле $x = \\frac{-b \\pm \\sqrt{D}}{2a}$:<br>` +
      `$x_1 = \\frac{${-p} − ${sqrtD}}{2} = $ <strong>${minRoot}</strong><br>` +
      `$x_2 = \\frac{${-p} + ${sqrtD}}{2} = $ <strong>${maxRoot}</strong>`,
      askSmaller
        ? `По требованию задачи записываем <em>меньший</em> из корней: <strong>${formatNum(answer)}</strong>.`
        : `По требованию задачи записываем <em>больший</em> из корней: <strong>${formatNum(answer)}</strong>.`
    ];

    const commonErrors = finalizeCommonErrors([
      {
        value: wrongRoot,
        tag: 'wrong_root_choice',
        label: 'Не тот из двух корней',
        feedback: `Оба корня (<strong>${minRoot}</strong> и <strong>${maxRoot}</strong>) найдены верно! Но в задаче просят записать <strong>${askSmaller ? 'меньший' : 'больший'}</strong> из них.`
      },
      {
        value: askSmaller ? -maxRoot : -minRoot,
        tag: 'vieta_or_b_sign',
        label: 'Ошибка со знаком −b',
        feedback: `В формуле корней стоит <strong>−b</strong> (противоположное к ${p}, то есть <strong>${-p}</strong>), а по теореме Виета сумма корней равна <strong>−p = ${-p}</strong>.`
      },
      {
        value: askSmaller ? -minRoot : -maxRoot,
        tag: 'vieta_or_b_sign',
        label: 'Перепутан знак корней',
        feedback: `Похоже, знаки обоих корней перепутаны. Проверь теорему Виета: x₁ + x₂ = <strong>${-p}</strong>, x₁ · x₂ = <strong>${q}</strong>.`
      },
      {
        value: askSmaller ? minRoot * 2 : maxRoot * 2,
        tag: 'forgot_divide_2',
        label: 'Забыл разделить на 2a',
        feedback: `В знаменателе формулы корней стоит <strong>2a = 2</strong> — не забудь разделить числитель на 2.`
      }
    ], answer);

    const hintLadder = [
      {
        level: 1,
        type: 'strategic',
        title: 'Стратегия',
        text: 'Реши через дискриминант <em>D = b² − 4ac</em> или подбери два числа по теореме Виета.'
      },
      {
        level: 2,
        type: 'conceptual',
        title: 'Идея / ловушка',
        text: `Здесь <strong>b = ${p}</strong>, <strong>c = ${q}</strong>. Следи за знаком в выражении <strong>−4ac</strong> (если <em>c</em> отрицательное, получается «+»). По Виету: сумма корней равна <strong>${-p}</strong>, произведение — <strong>${q}</strong>.`
      },
      buildStepCheck(
        `Чему равен дискриминант <strong>D = b² − 4ac</strong> этого уравнения?`,
        String(D),
        [
          String((p * p + 4 * q) !== D ? p * p + 4 * q : D + 8),
          String((p * p - q) !== D ? p * p - q : D + 4)
        ],
        `Точно! √${D} = <strong>${sqrtD}</strong>. Теперь найди x = (${-p} ± ${sqrtD}) / 2 и выбери <strong>${askSmaller ? 'меньший' : 'больший'}</strong> корень.`,
        `Подставь аккуратно: (${p})² − 4 · 1 · (${q}) = ${p * p} ${q < 0 ? `+ ${Math.abs(4 * q)}` : `− ${4 * q}`}.`
      )
    ];

    const reflectionCheck = buildReflection(
      `Как быстро проверить, что корни <strong>${minRoot}</strong> и <strong>${maxRoot}</strong> найдены верно?`,
      `Проверить: сумма равна ${-p}, а произведение равно ${q}`,
      [`Проверить: сумма равна ${p}, а произведение равно ${-q}`, `Просто подставить b = ${p}`],
      'По теореме Виета для x² + px + q = 0 сумма корней равна −p, а произведение равно q.'
    );

    return {
      category: 'quadratic_equations',
      subType: 'quad_full',
      catName: 'Квадратные уравнения',
      questionHtml,
      answer,
      displayAnswer: formatNum(answer),
      solutionSteps,
      hint: 'Воспользуйся формулой дискриминанта D = b² − 4ac или теоремой Виета.',
      commonErrors,
      hintLadder,
      reflectionCheck,
      successStrategy: 'Чёткая проверка дискриминанта (или Виета) и внимательный выбор меньшего/большего корня!'
    };
  }

  // 2.4 Квадратное со скобками (2 подвида)
  function genQuadBrackets(forcedSubType) {
    let isDifference = Math.random() > 0.5;
    if (forcedSubType === 'quad_brackets_diff') isDifference = true;
    else if (forcedSubType === 'quad_brackets_sq') isDifference = false;

    if (isDifference) {
      // (x + a)^2 = (x + b)^2 -> x = -(a + b) / 2
      let a = randInt(-8, 8);
      let b = randInt(-8, 8);
      while (Math.abs(a) === Math.abs(b) || a === 0 || b === 0) {
        a = randInt(-8, 8);
        b = randInt(-8, 8);
      }

      const questionHtml = `<div class="math-expr"><span class="expr-line">(x ${formatSigned(a)})<sup>2</sup> = (x ${formatSigned(b)})<sup>2</sup></span></div>`;
      const answer = -(a + b) / 2;

      const solutionSteps = [
        `Раскрываем квадраты суммы/разности с обеих сторон уравнения:<br>` +
        `x<sup>2</sup> ${formatSigned(2 * a)}x + ${a * a} = x<sup>2</sup> ${formatSigned(2 * b)}x + ${b * b}`,
        `Вычитаем x<sup>2</sup> из обеих частей (квадраты взаимно уничтожаются):<br>` +
        `${2 * a}x + ${a * a} = ${2 * b}x + ${b * b}`,
        `Переносим слагаемые с <em>x</em> влево, а числа вправо:<br>` +
        `${2 * (a - b)}x = ${b * b - a * a}`,
        `Находим <em>x</em>:<br>$x = ${b * b - a * a} : ${formatNumParen(2 * (a - b))} = $ <strong>${formatNum(answer)}</strong>`
      ];

      const commonErrors = finalizeCommonErrors([
        {
          value: -answer,
          tag: 'final_sign',
          label: 'Знак ответа',
          feedback: `Модуль верный! Проверь знак при переносе или последнем делении <strong>${b * b - a * a} : ${formatNumParen(2 * (a - b))}</strong>.`
        },
        {
          value: (b * b - a * a) / (a - b),
          tag: 'forgot_double_product',
          label: 'Потерял удвоенное произведение 2ab',
          feedback: `В формуле <strong>(x ± a)² = x² ± 2ax + a²</strong> есть коэффициент <strong>2</strong> перед средним слагаемым!`
        },
        {
          value: -(a + b),
          tag: 'forgot_divide_2',
          label: 'Забыл разделить на 2',
          feedback: `Похоже, в ответе потерялось деление на <strong>2</strong>.`
        }
      ], answer);

      const hintLadder = [
        {
          level: 1,
          type: 'strategic',
          title: 'Стратегия',
          text: 'Раскрой оба квадрата по ФСУ — <em>x²</em> сократится, и уравнение станет простым линейным (либо рассуждай: x + a = −(x + b)).'
        },
        {
          level: 2,
          type: 'conceptual',
          title: 'Идея / ловушка',
          text: 'Не забудь удвоенное произведение в формуле <strong>(x + a)² = x² + 2ax + a²</strong>. А ещё можно помнить: равные числа не подходят (так как a ≠ b), значит выражения в скобках противоположны!'
        },
        buildStepCheck(
          `Что получится после раскрытия скобок и сокращения <strong>x²</strong>?`,
          `${2 * a}x + ${a * a} = ${2 * b}x + ${b * b}`,
          [
            `${a}x + ${a * a} = ${b}x + ${b * b}`,
            `${2 * a}x − ${a * a} = ${2 * b}x − ${b * b}`,
            `${2 * a}x + ${a * a} = ${-2 * b}x + ${b * b}`
          ],
          `Верно! Перенеси слагаемые с <em>x</em> влево, числа вправо и найди <em>x</em>.`,
          `Квадрат числа всегда со знаком «+» (+a² и +b²), а среднее слагаемое равно 2ax и 2bx.`
        )
      ];

      const reflectionCheck = buildReflection(
        `Почему в уравнении <strong>(x ${formatSigned(a)})² = (x ${formatSigned(b)})²</strong> только один корень?`,
        'Слагаемые x² взаимно уничтожаются, остаётся линейное уравнение',
        ['Потому что квадраты всегда положительные', 'На самом деле корня два, но берём меньший'],
        'После вычитания x² из обеих частей получается линейное уравнение с единственным корнем.'
      );

      return {
        category: 'quadratic_equations',
        subType: 'quad_brackets_diff',
        catName: 'Квадратные уравнения',
        questionHtml,
        answer,
        displayAnswer: formatNum(answer),
        solutionSteps,
        hint: 'Раскрой квадраты двучленов по формулам (a ± b)² = a² ± 2ab + b².',
        commonErrors,
        hintLadder,
        reflectionCheck,
        successStrategy: 'Ты точно раскрыл квадраты (не потеряв 2ab!) и аккуратно довёл линейное уравнение до ответа.'
      };
    }

    // (x + a)^2 = k^2
    let a = randInt(-7, 7);
    if (a === 0) a = pickRandom([-4, -3, 2, 5]);
    const k = randInt(2, 9);
    const askSmaller = Math.random() > 0.5;

    const questionText = askSmaller
      ? 'Если уравнение имеет более одного корня, в ответ запишите меньший из корней.'
      : 'Если уравнение имеет более одного корня, в ответ запишите больший из корней.';

    const questionHtml = `
      <div class="math-expr"><span class="expr-line">(x ${formatSigned(a)})<sup>2</sup> = ${k * k}</span></div>
      <div class="task-instruction">${questionText}</div>
    `;

    const x1 = -a - k;
    const x2 = -a + k;
    const answer = askSmaller ? x1 : x2;
    const wrongRoot = askSmaller ? x2 : x1;

    const solutionSteps = [
      `Извлекаем квадратный корень из обеих частей уравнения:<br>` +
      `x ${formatSigned(a)} = ${k} &nbsp;или&nbsp; x ${formatSigned(a)} = −${k}`,
      `Решаем каждое простое уравнение:<br>` +
      `x<sub>1</sub> = ${k} − (${a}) = <strong>${x2}</strong><br>` +
      `x<sub>2</sub> = −${k} − (${a}) = <strong>${x1}</strong>`,
      askSmaller
        ? `Меньший из корней равен <strong>${formatNum(answer)}</strong>.`
        : `Больший из корней равен <strong>${formatNum(answer)}</strong>.`
    ];

    const commonErrors = finalizeCommonErrors([
      {
        value: wrongRoot,
        tag: 'wrong_root_choice',
        label: 'Не тот из двух корней',
        feedback: `Оба корня (<strong>${x1}</strong> и <strong>${x2}</strong>) найдены верно! Но в ответ нужно записать <strong>${askSmaller ? 'меньший' : 'больший'}</strong>.`
      },
      {
        value: askSmaller ? a - k : a + k,
        tag: 'sign_on_move_const',
        label: 'Знак при переносе числа a',
        feedback: `При переносе <strong>${formatSigned(a)}</strong> из скобки в правую часть не забудь поменять его знак!`
      }
    ], answer);

    const hintLadder = [
      {
        level: 1,
        type: 'strategic',
        title: 'Стратегия',
        text: 'Не обязательно раскрывать скобки! Сразу извлеки квадратный корень из обеих частей: выражение в скобке может быть равно и +k, и −k.'
      },
      {
        level: 2,
        type: 'conceptual',
        title: 'Идея / ловушка',
        text: `Получится два случая: <strong>x ${formatSigned(a)} = ${k}</strong> и <strong>x ${formatSigned(a)} = −${k}</strong>. Оба дорешай и выбери <strong>${askSmaller ? 'меньший' : 'больший'}</strong>.`
      },
      buildStepCheck(
        `Какая пара уравнений равносильна <strong>(x ${formatSigned(a)})² = ${k * k}</strong>?`,
        `x ${formatSigned(a)} = ${k} или x ${formatSigned(a)} = −${k}`,
        [
          `только x ${formatSigned(a)} = ${k}`,
          `x ${formatSigned(a)} = ${k * k} или x ${formatSigned(a)} = −${k * k}`
        ],
        `Верно! Найди оба корня и запиши <strong>${askSmaller ? 'меньший' : 'больший'}</strong>.`,
        `Нужно извлечь корень из правой части (√${k * k} = ${k}) и взять оба знака ±.`
      )
    ];

    const reflectionCheck = buildReflection(
      `Чтобы решить <strong>(x ${formatSigned(a)})² = ${k * k}</strong> быстрее всего, что лучше сделать первым шагом?`,
      `Извлечь корень: x ${formatSigned(a)} = ±${k}`,
      ['Раскрыть скобки и считать дискриминант', `Записать x = ${k}`],
      'Извлечение корня с двумя знаками ± сразу даёт два простых линейных уравнения без риска ошибки в дискриминанте.'
    );

    return {
      category: 'quadratic_equations',
      subType: 'quad_brackets_sq',
      catName: 'Квадратные уравнения',
      questionHtml,
      answer,
      displayAnswer: formatNum(answer),
      solutionSteps,
      hint: 'Извлеки квадратный корень из правой части: x + a = ±k.',
      commonErrors,
      hintLadder,
      reflectionCheck,
      successStrategy: 'Ты сразу извлёк корень с двумя знаками и не потерял ни одного случая!'
    };
  }

  // --- 3. ДРОБНО-РАЦИОНАЛЬНЫЕ УРАВНЕНИЯ (ТЕМА 7) ---

  // 3.1 Пропорция a / (x + b) = c
  function genRationalSimple() {
    const isNegative = Math.random() > 0.5;
    const a = pickRandom([6, 8, 9, 12, 15, 18, 20, 24]);
    const divisors = [];
    for (let i = 2; i <= a; i++) {
      if (a % i === 0 && a / i <= 10) divisors.push(i);
    }
    const denomVal = pickRandom(divisors);
    const rightVal = (a / denomVal) * (isNegative ? -1 : 1);
    let b = randInt(-10, 10);
    if (b === 0) b = pickRandom([-5, -3, 4, 6]);
    const targetDenom = denomVal * (isNegative ? -1 : 1);
    const x = targetDenom - b;

    const denomStr = `x ${formatSigned(b)}`;
    const questionHtml = `<div class="math-expr"><span class="expr-line">${fracHtml(a, denomStr)} = ${rightVal}</span></div>`;

    const solutionSteps = [
      `ОДЗ (область допустимых значений): знаменатель не равен нулю:<br>${denomStr} ≠ 0 → x ≠ ${-b}`,
      `Находим неизвестный делитель (${denomStr}):<br>${denomStr} = ${a} : ${formatNumParen(rightVal)} = ${targetDenom}`,
      `Переносим число в правую часть:<br>x = ${targetDenom} ${formatSigned(-b)} = <strong>${formatNum(x)}</strong>`,
      `Проверяем ОДЗ: ${formatNum(x)} ≠ ${-b}. Корень подходит.`
    ];

    const commonErrors = finalizeCommonErrors([
      {
        value: targetDenom + b,
        tag: 'sign_on_move_const',
        label: 'Знак при переносе числа',
        feedback: `Значение знаменателя (${targetDenom}) найдено верно! Но при переносе <strong>${formatSigned(b)}</strong> вправо знак должен поменяться.`
      },
      {
        value: a * rightVal - b,
        tag: 'multiplied_instead_of_div',
        label: 'Умножил вместо деления',
        feedback: `Чтобы найти делитель в <strong>${a} : (${denomStr}) = ${rightVal}</strong>, нужно делимое <strong>${a}</strong> <em>разделить</em> на частное <strong>${rightVal}</strong>.`
      },
      {
        value: -x,
        tag: 'final_sign',
        label: 'Знак ответа',
        feedback: 'Модуль верный — перепроверь знак в последнем шаге.'
      }
    ], x);

    const hintLadder = [
      {
        level: 1,
        type: 'strategic',
        title: 'Стратегия',
        text: 'Воспринимай всю скобку знаменателя как неизвестный делитель: <em>a / (□) = c → □ = a / c</em>.'
      },
      {
        level: 2,
        type: 'conceptual',
        title: 'Идея / ловушка',
        text: `Не забудь про ОДЗ (<em>x ≠ ${-b}</em>) и следи за знаком, когда делишь <strong>${a}</strong> на <strong>${formatNumParen(rightVal)}</strong>.`
      },
      buildStepCheck(
        `Чему равен знаменатель <strong>${denomStr}</strong>?`,
        String(targetDenom),
        [
          String(-targetDenom),
          String(a * rightVal)
        ],
        `Точно! Осталось решить <strong>${denomStr} = ${targetDenom}</strong>.`,
        `Раздели числитель ${a} на правую часть ${formatNumParen(rightVal)}.`
      )
    ];

    const reflectionCheck = buildReflection(
      `Какое значение <strong>x</strong> запрещено областью допустимых значений (ОДЗ) для <strong>${a} / (${denomStr})</strong>?`,
      `x = ${-b}`,
      [`x = ${b}`, `x = ${targetDenom}`],
      `Знаменатель не может равняться нулю: ${denomStr} = 0 при x = ${-b}.`
    );

    return {
      category: 'rational_equations',
      subType: 'rational_simple',
      catName: 'Дробно-рациональные',
      questionHtml,
      answer: x,
      displayAnswer: formatNum(x),
      solutionSteps,
      hint: 'Вспомни основное свойство пропорции: a/b = c → b = a/c (при условии b ≠ 0).',
      commonErrors,
      hintLadder,
      reflectionCheck,
      successStrategy: 'Ты правильно выразил знаменатель, учёл знаки и проверил ОДЗ!'
    };
  }

  // 3.2 Пропорция вида: (x - a) / (x + b) = c / d (строго гарантированное решение, d !== c!)
  function genRationalProportion() {
    let attempts = 0;
    while (attempts < 40) {
      attempts++;
      const x = randInt(-8, 8);
      const d = pickRandom([2, 3, 5, 7]);
      const cChoices = [1, 2, 3, 4].filter(v => v !== d);
      const c = pickRandom(cChoices);
      const a = randInt(-6, 6);
      if (x === a) continue;
      const targetB_num = (d - c) * x - d * a;
      if (targetB_num % c !== 0) continue;
      const b = targetB_num / c;
      if (b === 0 || Math.abs(b) > 20) continue;
      if (x + b === 0) continue;

      const numStr = a === 0 ? 'x' : `x ${formatSigned(-a)}`;
      const denStr = `x ${formatSigned(b)}`;
      const questionHtml = `<div class="math-expr"><span class="expr-line">${fracHtml(numStr, denStr)} = ${fracHtml(c, d)}</span></div>`;

      const diffCoeff = d - c;
      const diffConst = c * b + d * a;

      const solutionSteps = [
        `ОДЗ: ${denStr} ≠ 0 → <em>x</em> ≠ ${-b}.`,
        `Применяем правило пропорции «крест-накрест»:<br>` +
        `${d} · (${numStr}) = ${c} · (${denStr})`,
        `Раскрываем скобки:<br>` +
        `${formatAxPlusB(d, -d * a)} = ${formatAxPlusB(c, c * b)}`,
        `Переносим неизвестные влево, числа — вправо:<br>` +
        `${d}x − ${c}x = ${c * b} ${formatSigned(d * a)}<br>` +
        `<strong>${formatLinearTerm(diffCoeff, 'x')} = ${diffConst}</strong>`,
        `$x = ${diffConst} : ${formatNumParen(diffCoeff)} = $ <strong>${formatNum(x)}</strong> (удовлетворяет ОДЗ: x ≠ ${-b}).`
      ];

      const commonErrors = finalizeCommonErrors([
        {
          value: diffConst / (d + c),
          tag: 'sign_on_move_x',
          label: 'Знак при переносе x',
          feedback: `Проверь перенос <strong>${c}x</strong> влево: должно получиться <strong>${d}x − ${c}x</strong>, а не сумма.`
        },
        {
          value: (c * b - d * a) / diffCoeff,
          tag: 'sign_on_move_const',
          label: 'Знак при переносе числа',
          feedback: `Проверь знак числа <strong>${formatNum(-d * a)}</strong> при переносе через знак «=» в правую часть.`
        },
        {
          value: (b + a) / diffCoeff,
          tag: 'partial_distribute',
          label: 'Не умножил числа внутри скобок',
          feedback: `В пропорции «крест-накрест» умножать <strong>${d}</strong> и <strong>${c}</strong> нужно на <em>весь</em> числитель и знаменатель целиком.`
        },
        {
          value: -x,
          tag: 'final_sign',
          label: 'Знак ответа',
          feedback: 'Модуль верный — перепроверь знак в последнем делении.'
        }
      ], x);

      const hintLadder = [
        {
          level: 1,
          type: 'strategic',
          title: 'Стратегия',
          text: 'Запиши ОДЗ (знаменатель ≠ 0), затем перемножь члены пропорции «крест-накрест».'
        },
        {
          level: 2,
          type: 'conceptual',
          title: 'Идея / ловушка',
          text: `Обязательно бери числитель и знаменатель в скобки: <strong>${d} · (${numStr}) = ${c} · (${denStr})</strong>.`
        },
        buildStepCheck(
          `Какое уравнение получится после раскрытия скобок в пропорции?`,
          `${formatAxPlusB(d, -d * a)} = ${formatAxPlusB(c, c * b)}`,
          [
            `${formatAxPlusB(d, -a)} = ${formatAxPlusB(c, b)}`,
            `${formatAxPlusB(c, -c * a)} = ${formatAxPlusB(d, d * b)}`
          ],
          `Верно! Теперь перенеси <em>x</em> влево, числа вправо и проверь ответ по ОДЗ (x ≠ ${-b}).`,
          `Умножай ${d} на весь числитель (${numStr}), а ${c} — на весь знаменатель (${denStr}).`
        )
      ];

      const reflectionCheck = buildReflection(
        `В пропорции <strong>(${numStr}) / (${denStr}) = ${c}/${d}</strong> на что нужно умножить <strong>${d}</strong>?`,
        `На весь числитель (${numStr})`,
        ['Только на x', `На знаменатель (${denStr})`],
        'По основному свойству пропорции произведение крайних членов равно произведению средних.'
      );

      return {
        category: 'rational_equations',
        subType: 'rational_proportion',
        catName: 'Дробно-рациональные',
        questionHtml,
        answer: x,
        displayAnswer: formatNum(x),
        solutionSteps,
        hint: 'Умножь крайние и средние члены пропорции крест-накрест.',
        commonErrors,
        hintLadder,
        reflectionCheck,
        successStrategy: 'Перекрёстное умножение в скобках и проверка ОДЗ привели к точному ответу!'
      };
    }

    return genRationalSimple();
  }

  // --- 4. СИСТЕМЫ УРАВНЕНИЙ (ТЕМА 43) ---

  // 4.1 Линейная система: { a1*x + b1*y = c1; a2*x + b2*y = c2 }
  function genLinearSystem() {
    let x = randInt(-5, 6);
    let y = randInt(-5, 6);
    while (x === 0 && y === 0) {
      x = randInt(-5, 6);
      y = randInt(-5, 6);
    }

    const a1 = pickRandom([1, 2, 3, -1, -2]);
    const b1 = pickRandom([1, 2, 3, -1, -2, -3]);
    const a2 = pickRandom([1, 2, 3, -1, -2]);
    let b2 = pickRandom([1, 2, 3, -1, -2, -3]);

    let det = a1 * b2 - a2 * b1;
    while (det === 0) {
      b2 = pickRandom([1, 2, 4, -1, -2, -4]);
      det = a1 * b2 - a2 * b1;
    }

    const c1 = a1 * x + b1 * y;
    const c2 = a2 * x + b2 * y;

    const askType = pickRandom(['x', 'y', 'sum', 'diff']);
    let questionInstruction = '';
    let answer = 0;

    if (askType === 'x') {
      questionInstruction = 'В ответе запишите значение <strong>x</strong>.';
      answer = x;
    } else if (askType === 'y') {
      questionInstruction = 'В ответе запишите значение <strong>y</strong>.';
      answer = y;
    } else if (askType === 'sum') {
      questionInstruction = 'В ответе запишите сумму корней <strong>x + y</strong>.';
      answer = x + y;
    } else {
      questionInstruction = 'В ответе запишите разность <strong>x − y</strong>.';
      answer = x - y;
    }

    function formatLinearEq(a, b, c) {
      const aTerm = formatLinearTerm(a, 'x');
      const bTerm = formatSignedTerm(b, 'y');
      return `${aTerm} ${bTerm} = ${c}`.replace(/\s+/g, ' ').trim();
    }

    const eq1Str = formatLinearEq(a1, b1, c1);
    const eq2Str = formatLinearEq(a2, b2, c2);

    const questionHtml = `
      <div class="math-expr">
        <div class="system-bracket">
          <span class="system-brace">{</span>
          <div class="system-equations">
            <div>${eq1Str}</div>
            <div>${eq2Str}</div>
          </div>
        </div>
      </div>
      <div class="task-instruction">${questionInstruction}</div>
    `;

    // Настоящее пошаговое решение методом исключения y:
    const g = gcd(Math.abs(b1), Math.abs(b2));
    const m1 = b2 / g;
    const m2 = -b1 / g;
    const elimXCoeff = a1 * m1 + a2 * m2;
    const elimRhs = c1 * m1 + c2 * m2;

    const solutionSteps = [
      `Исключим переменную <em>y</em> методом алгебраического сложения:<br>` +
      `умножим 1-е уравнение на <strong>${formatNumParen(m1)}</strong>, а 2-е — на <strong>${formatNumParen(m2)}</strong> и сложим их:`,
      `(${m1 * a1}x + ${m1 * b1}y) + (${m2 * a2}x + ${m2 * b2}y) = ${m1 * c1} + (${m2 * c2})<br>` +
      `<strong>${formatLinearTerm(elimXCoeff, 'x')} = ${elimRhs}</strong> → <strong>x = ${x}</strong>`,
      `Подставим x = ${x} в первое уравнение (${eq1Str}):<br>` +
      `${a1 * x} ${formatSignedTerm(b1, 'y')} = ${c1} → <strong>y = ${y}</strong>`,
      askType === 'x' ? `По условию записываем <em>x</em> = <strong>${formatNum(x)}</strong>.` :
      askType === 'y' ? `По условию записываем <em>y</em> = <strong>${formatNum(y)}</strong>.` :
      askType === 'sum' ? `По условию записываем сумму: x + y = ${x} + (${y}) = <strong>${formatNum(answer)}</strong>.` :
      `По условию записываем разность: x − y = ${x} − (${y}) = <strong>${formatNum(answer)}</strong>.`
    ];

    const commonErrors = [];
    if (askType === 'x') {
      commonErrors.push({
        value: y,
        tag: 'answered_wrong_var',
        label: 'Записал y вместо x',
        feedback: `Внимание! <strong>${y}</strong> — это значение <em>y</em>, а в вопросе просят записать <strong>x</strong>.`
      });
      commonErrors.push({
        value: x + y,
        tag: 'answered_sum_instead',
        label: 'Записал сумму x + y',
        feedback: 'В условии просят только значение <strong>x</strong>, не сумму корней.'
      });
    } else if (askType === 'y') {
      commonErrors.push({
        value: x,
        tag: 'answered_wrong_var',
        label: 'Записал x вместо y',
        feedback: `Внимание! <strong>${x}</strong> — это значение <em>x</em>, а в вопросе просят записать <strong>y</strong>.`
      });
      commonErrors.push({
        value: x + y,
        tag: 'answered_sum_instead',
        label: 'Записал сумму x + y',
        feedback: 'В условии просят только значение <strong>y</strong>, не сумму корней.'
      });
    } else if (askType === 'sum') {
      commonErrors.push({
        value: x,
        tag: 'answered_only_x',
        label: 'Записал только x',
        feedback: 'Ты нашёл <strong>x</strong> — теперь найди <strong>y</strong> и сложи их (в ответ нужна сумма <strong>x + y</strong>)!'
      });
      commonErrors.push({
        value: y,
        tag: 'answered_only_y',
        label: 'Записал только y',
        feedback: 'Ты нашёл <strong>y</strong> — не забудь прибавить к нему <strong>x</strong> (в ответ нужна сумма <strong>x + y</strong>)!'
      });
      commonErrors.push({
        value: x - y,
        tag: 'wrong_final_op',
        label: 'Вычел вместо сложения',
        feedback: 'В условии просят <strong>сумму x + y</strong>, а не разность.'
      });
    } else {
      commonErrors.push({
        value: y - x,
        tag: 'reversed_diff',
        label: 'Перепутал порядок вычитания',
        feedback: 'Оба корня верны, но проверь порядок вычитания: нужно <strong>x − y</strong>, а не <em>y − x</em>!'
      });
      commonErrors.push({
        value: x + y,
        tag: 'wrong_final_op',
        label: 'Сложил вместо вычитания',
        feedback: 'В условии просят <strong>разность x − y</strong>, а не сумму.'
      });
      commonErrors.push({
        value: x,
        tag: 'answered_only_x',
        label: 'Записал только x',
        feedback: 'Не забудь найти <strong>y</strong> и вычислить разность <strong>x − y</strong>.'
      });
    }
    commonErrors.push({
      value: -answer,
      tag: 'final_sign',
      label: 'Знак ответа',
      feedback: 'Перепроверь знаки при подстановке или финальном вычислении.'
    });

    const askLabel = askType === 'x' ? 'x' : askType === 'y' ? 'y' : askType === 'sum' ? 'x + y' : 'x − y';
    const hintLadder = [
      {
        level: 1,
        type: 'strategic',
        title: 'Стратегия',
        text: 'Используй метод сложения (домножь уравнения так, чтобы одна переменная сократилась) или подстановку.'
      },
      {
        level: 2,
        type: 'conceptual',
        title: 'Идея / ловушка',
        text: `Чтобы исключить <em>y</em>, умножь 1-е уравнение на <strong>${formatNumParen(m1)}</strong>, а 2-е — на <strong>${formatNumParen(m2)}</strong>. И в самом конце обязательно проверь, что просят записать: <strong>${askLabel}</strong>!`
      },
      buildStepCheck(
        `Какое уравнение получится после исключения переменной <em>y</em>?`,
        `${formatLinearTerm(elimXCoeff, 'x')} = ${elimRhs}`,
        [
          `${formatLinearTerm(a1 + a2, 'x')} = ${c1 + c2}`,
          `${formatLinearTerm(elimXCoeff, 'x')} = ${elimRhs + (elimRhs === 0 ? 4 : -elimRhs * 2)}`
        ],
        `Точно! Отсюда <strong>x = ${x}</strong>. Подставь <em>x</em> в первое уравнение, найди <em>y</em> и вычисли <strong>${askLabel}</strong>.`,
        `Умножь все слагаемые 1-го уравнения на ${formatNumParen(m1)}, а 2-го — на ${formatNumParen(m2)}, затем сложи почленно.`
      )
    ];

    const reflectionCheck = buildReflection(
      `Найдя пару корней <strong>(${x}; ${y})</strong>, что именно нужно записать в бланк в этой задаче?`,
      askLabel,
      ['x', 'y', 'x + y', 'x − y'].filter(v => v !== askLabel).slice(0, 2),
      `В задачах на системы ОГЭ всегда сверяйся с последней строкой условия: здесь спрашивают ${askLabel}.`
    );

    return {
      category: 'equation_systems',
      subType: 'system_linear',
      catName: 'Системы уравнений',
      questionHtml,
      answer,
      displayAnswer: formatNum(answer),
      solutionSteps,
      hint: 'Используй метод сложения: домножь одно из уравнений, чтобы коэффициенты при одной из переменных стали противоположными.',
      commonErrors: finalizeCommonErrors(commonErrors, answer),
      hintLadder,
      reflectionCheck,
      successStrategy: `Ты правильно исключил переменную и не забыл проверить, что спрашивалось в условии (${askLabel}).`
    };
  }

  // 4.2 Нелинейная система с разностью квадратов: { x - y = diff; x^2 - y^2 = productDiff }
  function genDifferenceOfSquaresSystem() {
    const diff = randInt(2, 6);
    let sum = randInt(diff + 2, 16);
    if ((sum + diff) % 2 !== 0) sum += 1;

    const x = (sum + diff) / 2;
    const y = (sum - diff) / 2;
    const productDiff = diff * sum;

    const askSum = Math.random() > 0.5;
    const questionInstruction = askSum
      ? 'В ответе запишите сумму <strong>x + y</strong>.'
      : 'В ответе запишите значение <strong>xy</strong> (произведение x на y).';
    const answer = askSum ? sum : (x * y);

    const questionHtml = `
      <div class="math-expr">
        <div class="system-bracket">
          <span class="system-brace">{</span>
          <div class="system-equations">
            <div>x − y = ${diff}</div>
            <div>x<sup>2</sup> − y<sup>2</sup> = ${productDiff}</div>
          </div>
        </div>
      </div>
      <div class="task-instruction">${questionInstruction}</div>
    `;

    const solutionSteps = [
      `Раскладываем второе уравнение по формуле разности квадратов:<br>` +
      `x<sup>2</sup> − y<sup>2</sup> = (x − y)(x + y) = ${productDiff}`,
      `Подставляем известное значение (x − y = ${diff}) из первого уравнения:<br>` +
      `${diff} · (x + y) = ${productDiff}`,
      `Отсюда находим сумму корней:<br>` +
      `x + y = ${productDiff} : ${diff} = <strong>${sum}</strong>`,
      !askSum ? `Складываем (x − y = ${diff}) и (x + y = ${sum}): 2x = ${diff + sum} → x = ${x}, y = ${y}.<br>` +
      `Произведение: xy = ${x} · ${y} = <strong>${answer}</strong>.` : ''
    ].filter(Boolean);

    const commonErrors = finalizeCommonErrors([
      {
        value: askSum ? x * y : sum,
        tag: 'answered_wrong_expr',
        label: askSum ? 'Записал xy вместо x + y' : 'Записал x + y вместо xy',
        feedback: askSum
          ? 'В условии просят именно сумму <strong>x + y</strong> (дальше вычислять не нужно!).'
          : `Ты уже нашёл сумму <strong>x + y = ${sum}</strong>! Теперь найди сами <em>x</em> и <em>y</em> и перемножь их.`
      },
      {
        value: x,
        tag: 'answered_only_x',
        label: 'Записал только x',
        feedback: askSum
          ? 'В ответ нужно записать не <em>x</em>, а сумму <strong>x + y</strong>.'
          : 'Ты нашёл <em>x</em> — теперь найди <em>y</em> и вычисли их произведение <strong>xy</strong>.'
      },
      {
        value: y,
        tag: 'answered_only_y',
        label: 'Записал только y',
        feedback: askSum
          ? 'В ответ нужно записать не <em>y</em>, а сумму <strong>x + y</strong>.'
          : 'Ты нашёл <em>y</em> — теперь вычисли произведение <strong>xy</strong>.'
      },
      {
        value: productDiff,
        tag: 'forgot_divide_diff',
        label: 'Забыл разделить на (x − y)',
        feedback: `<strong>${productDiff}</strong> равно <em>(x − y)(x + y)</em>, поэтому сначала раздели на <strong>${diff}</strong>.`
      }
    ], answer);

    const hintLadder = [
      {
        level: 1,
        type: 'strategic',
        title: 'Стратегия',
        text: 'Разложи левую часть второго уравнения по формуле разности квадратов — подставлять ничего громоздкого не придётся.'
      },
      {
        level: 2,
        type: 'conceptual',
        title: 'Идея / ловушка',
        text: `Замени <strong>x² − y²</strong> на <strong>(x − y)(x + y)</strong>, а вместо <strong>(x − y)</strong> подставь <strong>${diff}</strong>.`
      },
      buildStepCheck(
        `Чему равна сумма <strong>x + y</strong>?`,
        String(sum),
        [String(productDiff), String(productDiff - diff)],
        askSum
          ? `Точно! Это и есть искомый ответ — запиши <strong>${sum}</strong>.`
          : `Верно! Теперь из системы x − y = ${diff} и x + y = ${sum} найди x и y, а затем вычисли <strong>xy</strong>.`,
        `Раздели ${productDiff} на ${diff}, потому что ${diff} · (x + y) = ${productDiff}.`
      )
    ];

    const reflectionCheck = buildReflection(
      'По какой формуле раскладывается <strong>x² − y²</strong>?',
      '(x − y)(x + y)',
      ['(x − y)²', 'x² − 2xy + y²'],
      'Формула разности квадратов сразу использует известное значение (x − y) из первого уравнения.'
    );

    return {
      category: 'equation_systems',
      subType: 'system_diff_sq',
      catName: 'Системы уравнений',
      questionHtml,
      answer,
      displayAnswer: formatNum(answer),
      solutionSteps,
      hint: 'Разложи x² − y² на множители: (x − y)(x + y).',
      commonErrors,
      hintLadder,
      reflectionCheck,
      successStrategy: 'Формула разности квадратов превратила нелинейную систему в два устных шага!'
    };
  }

  // --- БАНК РЕАЛЬНЫХ ПРОТОТИПОВ РЕШУ ОГЭ №9 (все проверены математически!) ---
  const CURATED_OGE_TASKS = [
    {
      category: 'linear_equations',
      subType: 'linear_brackets_minus',
      catName: 'Линейные уравнения',
      questionHtml: `<div class="math-expr"><span class="expr-line">x − 3(1 − 7x) = 8</span></div>`,
      answer: 0.5,
      displayAnswer: '0,5',
      hint: 'Осторожно со знаками при раскрытии скобок: −3 · (−7x) = +21x.',
      solutionSteps: [
        'Раскрываем скобки, учитывая знак минус перед 3:<br>x − 3 + 21x = 8',
        'Приводим подобные слагаемые:<br>22x − 3 = 8',
        'Переносим −3 в правую часть со сменой знака:<br>22x = 8 + 3 = 11',
        'Находим корень:<br>x = 11 : 22 = <strong>0,5</strong>'
      ],
      commonErrors: finalizeCommonErrors([
        {
          value: -0.55,
          tag: 'sign_in_brackets',
          label: 'Минус на минус',
          feedback: 'Проверь знак при раскрытии скобок: <strong>−3 · (−7x)</strong> даёт <strong>+21x</strong>, а не минус.'
        },
        {
          value: -0.5,
          tag: 'final_sign',
          label: 'Знак ответа',
          feedback: 'Модуль верный — перепроверь знак при переносе или делении.'
        },
        {
          value: 2,
          tag: 'inverted_division',
          label: 'Перевёрнутое деление',
          feedback: 'В уравнении <strong>22x = 11</strong> нужно делить 11 на 22, а не 22 на 11!'
        }
      ], 0.5),
      hintLadder: [
        { level: 1, type: 'strategic', title: 'Стратегия', text: 'Раскрой скобки (внимательно со знаком минус!), приведи подобные с <em>x</em> слева и перенеси число вправо.' },
        { level: 2, type: 'conceptual', title: 'Идея / ловушка', text: 'Правило «минус на минус даёт плюс»: <strong>−3 · (−7x) = +21x</strong>.' },
        buildStepCheck(
          'Что получится после раскрытия скобок: <strong>x − 3 [ ? ] = 8</strong>?',
          '+ 21x',
          ['− 21x', '+ 7x'],
          'Верно! 22x − 3 = 8 → 22x = 11. Внимательно раздели 11 на 22!',
          'Умножь −3 на (−7x): получится +21x.'
        )
      ],
      reflectionCheck: buildReflection(
        'Почему <strong>11 : 22</strong> равно <strong>0,5</strong>, а не 2?',
        'Потому что 11 — половина от 22 (11/22 = 1/2)',
        ['Потому что делитель всегда больше', 'Потому что перед скобкой стоял минус'],
        'Из уравнения 22x = 11 мы делим правую часть на коэффициент при x: 11 / 22 = 1/2 = 0,5.'
      ),
      successStrategy: 'Ты не попался ни на «минус на минус», ни на делении 11 : 22!'
    },
    {
      category: 'linear_equations',
      subType: 'linear_brackets_simple',
      catName: 'Линейные уравнения',
      questionHtml: `<div class="math-expr"><span class="expr-line">4(x − 8) = −5</span></div>`,
      answer: 6.75,
      displayAnswer: '6,75',
      hint: 'Раскрой скобки, умножив 4 на x и на −8.',
      solutionSteps: [
        'Раскрываем скобки: 4x − 32 = −5.',
        'Переносим −32 в правую часть: 4x = −5 + 32 = 27.',
        'Находим неизвестный множитель: x = 27 : 4 = <strong>6,75</strong>.'
      ],
      commonErrors: finalizeCommonErrors([
        {
          value: -9.25,
          tag: 'sign_on_move_const',
          label: 'Знак при переносе числа',
          feedback: 'Скобки раскрыты верно! Но при переносе <strong>−32</strong> вправо знак должен стать «+»: −5 + 32 = 27.'
        },
        {
          value: 0.75,
          tag: 'partial_distribute',
          label: 'Не умножил число в скобке',
          feedback: 'Не забудь умножить <strong>4</strong> на <strong>−8</strong>: получится −32, а не −8.'
        }
      ], 6.75),
      hintLadder: [
        { level: 1, type: 'strategic', title: 'Стратегия', text: 'Раскрой скобки в левой части и перенеси число вправо.' },
        { level: 2, type: 'conceptual', title: 'Идея / ловушка', text: '4 · (−8) = −32. При переносе через «=» получится <strong>−5 + 32 = 27</strong>.' },
        buildStepCheck(
          'Чему равно выражение <strong>4x</strong>?',
          '27',
          ['−37', '3', '−27'],
          'Верно! Осталось разделить 27 на 4 и записать десятичную дробь.',
          'Вычисли −5 + 32.'
        )
      ],
      reflectionCheck: buildReflection(
        'Чему равна дробь <strong>27/4</strong> в десятичном виде?',
        '6,75',
        ['6,25', '6,5'],
        '27 = 24 + 3, значит 27/4 = 6 + 3/4 = 6,75.'
      ),
      successStrategy: 'Чёткое раскрытие скобок и перевод дроби 27/4 в 6,75!'
    },
    {
      category: 'quadratic_equations',
      subType: 'quad_incomplete_c',
      catName: 'Квадратные уравнения',
      questionHtml: `
        <div class="math-expr"><span class="expr-line">x<sup>2</sup> − 64 = 0</span></div>
        <div class="task-instruction">Если уравнение имеет более одного корня, в ответ запишите меньший из корней.</div>
      `,
      answer: -8,
      displayAnswer: '-8',
      hint: 'У уравнения x² = 64 два противоположных корня: ±8.',
      solutionSteps: [
        'x² = 64.',
        'x = ±√64 → x₁ = −8, x₂ = 8.',
        'Меньший из корней равен <strong>−8</strong>.'
      ],
      commonErrors: finalizeCommonErrors([
        {
          value: 8,
          tag: 'wrong_root_choice',
          label: 'Не тот из двух корней',
          feedback: 'В условии просят записать <strong>меньший</strong> из корней — не забудь про отрицательный корень!'
        }
      ], -8),
      hintLadder: [
        { level: 1, type: 'strategic', title: 'Стратегия', text: 'Перенеси −64 вправо и найди оба числа, квадрат которых равен 64.' },
        { level: 2, type: 'conceptual', title: 'Идея / ловушка', text: 'Вспомни: (−8)² = 64 и 8² = 64. Перечитай условие — нужен <strong>меньший</strong> корень.' },
        buildStepCheck(
          'Какие корни у уравнения <strong>x² = 64</strong>?',
          '−8 и 8',
          ['только 8', '−32 и 32'],
          'Верно! Теперь выбери меньший из них.',
          'Проверь: (−8) · (−8) = 64 и 8 · 8 = 64.'
        )
      ],
      reflectionCheck: buildReflection(
        'Какой из корней уравнения <strong>x² = 64</strong> меньше?',
        '−8',
        ['8', 'Корни равны'],
        'Отрицательное число всегда меньше положительного: −8 < 8.'
      ),
      successStrategy: 'Ты не забыл отрицательный корень и внимательно прочитал вопрос!'
    },
    {
      category: 'quadratic_equations',
      subType: 'quad_full',
      catName: 'Квадратные уравнения',
      questionHtml: `
        <div class="math-expr"><span class="expr-line">x<sup>2</sup> + 7x + 12 = 0</span></div>
        <div class="task-instruction">Если уравнение имеет более одного корня, в ответ запишите больший из корней.</div>
      `,
      answer: -3,
      displayAnswer: '-3',
      hint: 'Подбери корни по теореме Виета (сумма −7, произведение 12) или найди дискриминант.',
      solutionSteps: [
        'D = 7² − 4 · 1 · 12 = 49 − 48 = 1.',
        'x₁ = (−7 − 1)/2 = −4.',
        'x₂ = (−7 + 1)/2 = −3.',
        'Сравниваем отрицательные корни: −4 < −3. Больший из корней равен <strong>−3</strong>.'
      ],
      commonErrors: finalizeCommonErrors([
        {
          value: -4,
          tag: 'wrong_root_choice',
          label: 'Сравнение отрицательных чисел',
          feedback: 'Корни (−4 и −3) верны! Но помни: среди отрицательных чисел <strong>больше</strong> то, которое ближе к нулю (−3 > −4).'
        },
        {
          value: 4,
          tag: 'vieta_or_b_sign',
          label: 'Знак корней по Виету',
          feedback: 'По теореме Виета сумма корней равна <strong>−7</strong>, поэтому оба корня отрицательные.'
        },
        {
          value: 3,
          tag: 'vieta_or_b_sign',
          label: 'Знак корней по Виету',
          feedback: 'Сумма корней равна <strong>−7</strong>, значит корни отрицательные.'
        }
      ], -3),
      hintLadder: [
        { level: 1, type: 'strategic', title: 'Стратегия', text: 'Используй дискриминант D = b² − 4ac или теорему Виета.' },
        { level: 2, type: 'conceptual', title: 'Идея / ловушка', text: 'Оба корня отрицательные! Осторожно при сравнении: ближе к нулю — значит <strong>больше</strong>.' },
        buildStepCheck(
          'Чему равен дискриминант уравнения <strong>x² + 7x + 12 = 0</strong>?',
          '1',
          ['97', '25'],
          'Верно! √1 = 1, значит x = (−7 ± 1) / 2. Выбери больший из корней!',
          'D = 49 − 48 = 1.'
        )
      ],
      reflectionCheck: buildReflection(
        'Какое из отрицательных чисел <strong>−4</strong> и <strong>−3</strong> больше?',
        '−3',
        ['−4', 'Они равны'],
        'На числовой прямой −3 лежит правее, чем −4 (ближе к нулю), значит −3 > −4.'
      ),
      successStrategy: 'Ты точно нашёл корни и правильно сравнил отрицательные числа!'
    },
    {
      category: 'rational_equations',
      subType: 'rational_simple',
      catName: 'Дробно-рациональные',
      questionHtml: `<div class="math-expr"><span class="expr-line">${fracHtml(12, 'x + 5')} = −${fracHtml(12, 5)}</span></div>`,
      answer: -10,
      displayAnswer: '-10',
      hint: 'Раздели обе части на 12 (числители равны!) и приравняй знаменатели с учётом минуса.',
      solutionSteps: [
        'ОДЗ: x + 5 ≠ 0 → x ≠ −5.',
        'Делим обе части уравнения на 12:<br>1 / (x + 5) = −1 / 5.',
        'Приравниваем знаменатели (с минусом): x + 5 = −5 → x = −5 − 5 = <strong>−10</strong>.',
        'Проверка ОДЗ: −10 ≠ −5.'
      ],
      commonErrors: finalizeCommonErrors([
        {
          value: 0,
          tag: 'lost_minus',
          label: 'Потерял минус',
          feedback: 'Похоже, потерялся знак <strong>минус</strong> перед правой дробью: должно быть <strong>x + 5 = −5</strong>.'
        },
        {
          value: 10,
          tag: 'final_sign',
          label: 'Знак ответа',
          feedback: 'Модуль верный — перепроверь знак: −5 − 5 = −10.'
        }
      ], -10),
      hintLadder: [
        { level: 1, type: 'strategic', title: 'Стратегия', text: 'Числители обеих дробей одинаковые (12) — сократи на 12 и учти минус справа.' },
        { level: 2, type: 'conceptual', title: 'Идея / ловушка', text: 'Обязательно отнеси минус к знаменателю (или числителю): <strong>x + 5 = −5</strong>.' },
        buildStepCheck(
          'Какое простое уравнение получается после деления обеих частей на 12?',
          'x + 5 = −5',
          ['x + 5 = 5', 'x − 5 = −5'],
          'Верно! Теперь перенеси +5 вправо.',
          'Не потеряй минус перед правой дробью!'
        )
      ],
      reflectionCheck: buildReflection(
        'Почему <strong>x + 5 = −5</strong> даёт <strong>−10</strong>, а не 0?',
        'При переносе +5 меняется на −5: −5 − 5 = −10',
        ['Потому что делим на 5', 'Потому что x = −5 исключено по ОДЗ'],
        'Перенос +5 через «=» меняет знак на минус, поэтому складываются два отрицательных числа.'
      ),
      successStrategy: 'Красивое упрощение за счёт равных числителей и точная работа с минусом!'
    },
    {
      category: 'equation_systems',
      subType: 'system_linear',
      catName: 'Системы уравнений',
      questionHtml: `
        <div class="math-expr">
          <div class="system-bracket">
            <span class="system-brace">{</span>
            <div class="system-equations">
              <div>2x + y = 7</div>
              <div>x − y = 2</div>
            </div>
          </div>
        </div>
        <div class="task-instruction">В ответе запишите сумму корней <strong>x + y</strong>.</div>
      `,
      answer: 4,
      displayAnswer: '4',
      hint: 'Сложи оба уравнения почленно — переменные +y и −y сразу уничтожатся!',
      solutionSteps: [
        'Складываем два уравнения системы почленно:<br>(2x + y) + (x − y) = 7 + 2 → 3x = 9 → x = 3.',
        'Подставляем x = 3 во второе уравнение: 3 − y = 2 → y = 1.',
        'Находим сумму: x + y = 3 + 1 = <strong>4</strong>.'
      ],
      commonErrors: finalizeCommonErrors([
        {
          value: 3,
          tag: 'answered_only_x',
          label: 'Записал только x',
          feedback: 'Ты нашёл <strong>x = 3</strong> — теперь найди <em>y</em> и сложи их (нужна сумма <strong>x + y</strong>)!'
        },
        {
          value: 1,
          tag: 'answered_only_y',
          label: 'Записал только y',
          feedback: 'Ты нашёл <strong>y = 1</strong> — прибавь к нему <em>x</em> (нужна сумма <strong>x + y</strong>)!'
        },
        {
          value: 2,
          tag: 'wrong_final_op',
          label: 'Вычел вместо сложения',
          feedback: 'В условии просят <strong>сумму x + y</strong>, а не разность.'
        }
      ], 4),
      hintLadder: [
        { level: 1, type: 'strategic', title: 'Стратегия', text: 'Коэффициенты при <em>y</em> уже противоположные (+1 и −1) — просто сложи уравнения!' },
        { level: 2, type: 'conceptual', title: 'Идея / ловушка', text: 'После сложения найдёшь <em>x</em>, затем <em>y</em>, а в ответ нужно записать <strong>их сумму x + y</strong>.' },
        buildStepCheck(
          'Что получится при почленном сложении двух уравнений?',
          '3x = 9',
          ['x = 5', '3x + 2y = 9'],
          'Верно! Значит x = 3. Подставь x во второе уравнение, найди y и вычисли x + y.',
          '+y + (−y) = 0, поэтому y исчезает, а 2x + x = 3x.'
        )
      ],
      reflectionCheck: buildReflection(
        'Почему эту систему выгоднее решать именно <strong>сложением</strong>?',
        'Коэффициенты +y и −y сразу взаимно уничтожаются',
        ['Потому что в ней нет дробей', 'Сложение всегда быстрее'],
        'Противоположные коэффициенты при y дают уравнение с одной переменной за 1 секунду.'
      ),
      successStrategy: 'Ты сразу заметил противоположные коэффициенты +y и −y и проверил, что нужна сумма!'
    }
  ];

  // Генерация по конкретному подтипу (для закрепления сразу после разбора)
  function generateTaskBySubType(subType) {
    switch (subType) {
      case 'linear_simple': return genLinearSimple();
      case 'linear_brackets_simple': return genLinearBrackets('linear_brackets_simple');
      case 'linear_brackets_minus': return genLinearBrackets('linear_brackets_minus');
      case 'linear_brackets_both': return genLinearBrackets('linear_brackets_both');
      case 'linear_fractions': return genLinearFractions();
      case 'quad_incomplete_c': return genIncompleteQuadC();
      case 'quad_incomplete_b': return genIncompleteQuadB();
      case 'quad_full': return genFullQuad();
      case 'quad_brackets_diff': return genQuadBrackets('quad_brackets_diff');
      case 'quad_brackets_sq': return genQuadBrackets('quad_brackets_sq');
      case 'rational_simple': return genRationalSimple();
      case 'rational_proportion': return genRationalProportion();
      case 'system_linear': return genLinearSystem();
      case 'system_diff_sq': return genDifferenceOfSquaresSystem();
      default: return generateTask('mixed_all');
    }
  }

  // Главная функция генерации задачи по фильтру
  function generateTask(category, options) {
    if (options && options.subType) {
      return generateTaskBySubType(options.subType);
    }

    // С 15% вероятностью берем реальный канонический прототип
    if (Math.random() < 0.15 && (category === 'mixed_all' || !category)) {
      return pickRandom(CURATED_OGE_TASKS);
    }

    switch (category) {
      case 'linear_equations': {
        const gen = pickRandom([genLinearSimple, genLinearBrackets, genLinearFractions]);
        return gen();
      }
      case 'quadratic_equations': {
        const gen = pickRandom([genIncompleteQuadC, genIncompleteQuadB, genFullQuad, genQuadBrackets]);
        return gen();
      }
      case 'rational_equations': {
        const gen = pickRandom([genRationalSimple, genRationalProportion]);
        return gen();
      }
      case 'equation_systems': {
        const gen = pickRandom([genLinearSystem, genDifferenceOfSquaresSystem]);
        return gen();
      }
      case 'mixed_all':
      default: {
        const allGenerators = [
          genLinearSimple,
          genLinearBrackets,
          genLinearFractions,
          genIncompleteQuadC,
          genIncompleteQuadB,
          genFullQuad,
          genQuadBrackets,
          genRationalSimple,
          genRationalProportion,
          genLinearSystem,
          genDifferenceOfSquaresSystem
        ];
        return pickRandom(allGenerators)();
      }
    }
  }

  // Проверка ответа пользователя
  function checkAnswer(userRaw, correctAnswer) {
    const parsed = parseUserNumber(userRaw);
    if (isNaN(parsed)) return false;
    return Math.abs(parsed - correctAnswer) < 0.0001;
  }

  // Диагностика типичной ошибки (для пошаговой обратной связи в inner-loop)
  function diagnoseError(userRaw, task) {
    if (!task || !Array.isArray(task.commonErrors)) return null;
    const parsed = parseUserNumber(userRaw);
    if (isNaN(parsed)) {
      return {
        tag: 'invalid_format',
        label: 'Формат ответа',
        feedback: 'Введи одно число (например: <strong>−3</strong> или <strong>0,5</strong>). Можно использовать запятую или точку.'
      };
    }
    for (const err of task.commonErrors) {
      if (Math.abs(parsed - err.value) < 0.0001) {
        return err;
      }
    }
    return null;
  }

  return {
    generateTask,
    generateTaskBySubType,
    checkAnswer,
    diagnoseError,
    parseUserNumber,
    formatNum,
    fracHtml
  };
}));
