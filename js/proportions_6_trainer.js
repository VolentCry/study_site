/**
 * Тренажёр по математике · 6 класс
 * «Пропорции и проценты»
 *
 * Категории:
 * - proportion_solve: решение пропорций крест-накрест (a/b = x/d, a/x = c/d)
 * - percent_of_num: нахождение p% от числа
 * - find_total: нахождение целого по его проценту
 * - percent_change: задачи на повышение/снижение цены и величины на p%
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    const exported = factory();
    module.exports = exported;
    if (root) root.Proportions6Trainer = exported;
  } else {
    root.Proportions6Trainer = factory();
  }
}(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : (typeof self !== 'undefined' ? self : this)), function () {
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

  function fmtNum(n) {
    const r = Math.round(n * 1000) / 1000;
    return r < 0 ? `−${Math.abs(r)}` : String(r);
  }

  function makeBox(html) {
    return `<div style="display:inline-block;padding:12px 22px;background:#ffffff;border:1.5px solid #cbd5e1;border-radius:12px;color:#1e293b;font-size:1.25rem;font-weight:700;box-shadow:0 2px 6px rgba(15,23,42,0.06);margin:6px 0;">${html}</div>`;
  }

  function frac(num, den) {
    return `<span style="display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;margin:0 4px;line-height:1.15;">` +
      `<span style="border-bottom:2px solid #1e293b;padding:0 6px 2px;">${num}</span>` +
      `<span style="padding:2px 6px 0;">${den}</span></span>`;
  }

  function buildTask({ category, categoryName, prompt, formulaHtml, answerNum, rawDistractors, hint, solutionSteps, unit }) {
    const ansVal = Math.round(Number(answerNum) * 1000) / 1000;
    const canonical = String(ansVal);
    const display = fmtNum(ansVal);

    const seen = new Set([canonical]);
    const dist = [];
    for (const d of (rawDistractors || [])) {
      const v = Math.round(Number(d) * 1000) / 1000;
      if (!Number.isFinite(v) || v <= 0) continue;
      const key = String(v);
      if (!seen.has(key)) {
        seen.add(key);
        dist.push(key);
      }
      if (dist.length >= 3) break;
    }

    for (const delta of [1, 2, 5, 10, -1, -2, -5, -10, 15, 20, 25]) {
      if (dist.length >= 3) break;
      const v = ansVal + delta;
      if (v <= 0) continue;
      const key = String(v);
      if (!seen.has(key)) {
        seen.add(key);
        dist.push(key);
      }
    }

    const optionKeys = shuffle([canonical, ...dist.slice(0, 3)]);
    const options = optionKeys.map(k => fmtNum(Number(k)));
    const correctOptionIndex = optionKeys.indexOf(canonical);

    const questionHtml = `<div style="margin-bottom:8px;">${prompt}</div>` +
      (formulaHtml ? `<div style="text-align:center;">${makeBox(formulaHtml)}</div>` : '') +
      (unit ? `<div style="font-size:0.88rem;color:#475569;margin-top:4px;">В ответ запишите только число (${unit}).</div>` : '');

    return {
      id: `prop6_${category}_${Date.now()}_${randInt(100, 999)}`,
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

  // 1. Решение пропорций (proportion_solve)
  function genProportionSolve() {
    const mode = pickRandom(['num_right', 'den_left', 'colon_form', 'word_scale']);
    const k = randInt(2, 6);
    const p = randInt(2, 9);
    let q = randInt(2, 9);
    while (q === p) q = randInt(2, 9);

    if (mode === 'num_right') {
      // p / q = x / (q * k) -> x = p * k
      const d = q * k;
      const x = p * k;
      return buildTask({
        category: 'proportion_solve',
        categoryName: 'Решение пропорций',
        prompt: 'Найдите неизвестный член пропорции <strong>x</strong>:',
        formulaHtml: `${frac(p, q)} = ${frac('x', d)}`,
        answerNum: x,
        rawDistractors: [q * k, p + k, x + p],
        hint: 'Используйте основное свойство пропорции (правило «крест-накрест»): q · x = p · d.',
        solutionSteps: [
          `Перемножим крест-накрест: ${q} · x = ${p} · ${d}.`,
          `Выразим x: x = (${p} · ${d}) : ${q} = ${p * d} : ${q} = ${x}.`,
          `Ответ: ${x}.`
        ]
      });
    }

    if (mode === 'den_left') {
      // (p * k) / x = p / q -> x = q * k
      const a = p * k;
      const x = q * k;
      return buildTask({
        category: 'proportion_solve',
        categoryName: 'Решение пропорций',
        prompt: 'Найдите неизвестный член пропорции <strong>x</strong>:',
        formulaHtml: `${frac(a, 'x')} = ${frac(p, q)}`,
        answerNum: x,
        rawDistractors: [p * k, Math.round(a / q), x + q],
        hint: 'Умножьте крест-накрест: a · q = p · x, затем разделите на p.',
        solutionSteps: [
          `По основному свойству пропорции: ${p} · x = ${a} · ${q}.`,
          `Отсюда x = (${a} · ${q}) : ${p} = ${a * q} : ${p} = ${x}.`,
          `Ответ: ${x}.`
        ]
      });
    }

    if (mode === 'colon_form') {
      // (p*k) : (q*k) = p : x -> x = q
      const a = p * k;
      const b = q * k;
      return buildTask({
        category: 'proportion_solve',
        categoryName: 'Решение пропорций',
        prompt: 'Решите пропорцию и найдите <strong>x</strong>:',
        formulaHtml: `${a} : ${b} = ${p} : x`,
        answerNum: q,
        rawDistractors: [q * k, p * k, q + k],
        hint: 'Произведение крайних членов равно произведению средних: a · x = b · p.',
        solutionSteps: [
          `Произведение крайних равно произведению средних: ${a} · x = ${b} · ${p}.`,
          `Отсюда x = (${b} · ${p}) : ${a} = ${b * p} : ${a} = ${q}.`,
          `Ответ: ${q}.`
        ]
      });
    }

    // word_scale: текстовая задача на прямую пропорциональность
    const count1 = pickRandom([3, 4, 5, 6]);
    const unitPrice = randInt(25, 90);
    const count2 = pickRandom([2, 3, 4, 5, 7, 8, 9].filter(n => n !== count1));
    const cost1 = count1 * unitPrice;
    const ans = count2 * unitPrice;
    return buildTask({
      category: 'proportion_solve',
      categoryName: 'Решение пропорций',
      prompt: `За <strong>${count1}</strong> одинаковые тетради заплатили <strong>${cost1} руб.</strong> Сколько рублей будут стоить <strong>${count2}</strong> таких же тетрадей?`,
      formulaHtml: `${count1} тетр. — ${cost1} руб. &nbsp;|&nbsp; ${count2} тетр. — x руб.`,
      answerNum: ans,
      rawDistractors: [unitPrice, ans + unitPrice, Math.abs(ans - unitPrice)],
      hint: 'Сначала найдите цену 1 тетради или составьте пропорцию: cost₁ / count₁ = x / count₂.',
      solutionSteps: [
        `Составим пропорцию: ${count1} / ${count2} = ${cost1} / x.`,
        `Найдём цену одной тетради: ${cost1} : ${count1} = ${unitPrice} руб.`,
        `Умножим на ${count2}: ${unitPrice} · ${count2} = ${ans} руб.`,
        `Ответ: ${ans}.`
      ],
      unit: 'руб.'
    });
  }

  // 2. Процент от числа (percent_of_num)
  function genPercentOfNum() {
    const pct = pickRandom([5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 80]);
    const step = (pct % 25 === 0) ? 4 : (pct % 20 === 0 ? 5 : (pct % 10 === 0 ? 10 : 20));
    const base = step * randInt(4, 25);
    const ans = (base * pct) / 100;

    return buildTask({
      category: 'percent_of_num',
      categoryName: 'Процент от числа',
      prompt: `Найдите <strong>${pct}%</strong> от числа <strong>${base}</strong>:`,
      formulaHtml: `${pct}% от ${base} = ?`,
      answerNum: ans,
      rawDistractors: [base - ans, ans + pct, Math.round(base / pct)],
      hint: `Переведите ${pct}% в десятичную дробь (${String(pct / 100).replace('.', ',')}) и умножьте на ${base}.`,
      solutionSteps: [
        `Переведём проценты в десятичную дробь: ${pct}% = ${pct} / 100 = ${String(pct / 100).replace('.', ',')}.`,
        `Умножим число на дробь: ${base} · ${String(pct / 100).replace('.', ',')} = ${ans}.`,
        `Ответ: ${ans}.`
      ]
    });
  }

  // 3. Нахождение числа по его проценту (find_total)
  function genFindTotal() {
    const pct = pickRandom([10, 20, 25, 30, 40, 50, 60, 75, 80]);
    const step = (pct % 25 === 0) ? 4 : (pct % 20 === 0 ? 5 : 10);
    const total = step * randInt(4, 20);
    const part = (total * pct) / 100;
    const item = pickRandom([
      { p: `В классе <strong>${part}</strong> учеников — это <strong>${pct}%</strong> от всех учеников. Сколько всего учеников в классе?`, unit: 'уч.' },
      { p: `Турист прошёл <strong>${part} км</strong>, что составляет <strong>${pct}%</strong> всего маршрута. Найдите длину всего маршрута:`, unit: 'км' },
      { p: `Скидка составила <strong>${part} руб.</strong> — это <strong>${pct}%</strong> от цены товара. Сколько стоил товар до скидки?`, unit: 'руб.' }
    ]);

    return buildTask({
      category: 'find_total',
      categoryName: 'Число по его проценту',
      prompt: item.p,
      formulaHtml: `${pct}% числа = ${part} &nbsp;⇒&nbsp; 100% = ?`,
      answerNum: total,
      rawDistractors: [Math.round((part * pct) / 100), total - part, total + part],
      hint: `Сначала найдите 1% (разделите ${part} на ${pct}), а затем умножьте на 100.`,
      solutionSteps: [
        `Если ${pct}% равно ${part}, то всё число (100%) равно ${part} : ${String(pct / 100).replace('.', ',')}.`,
        `Вычислим: (${part} : ${pct}) · 100 = ${total}.`,
        `Ответ: ${total}.`
      ],
      unit: item.unit
    });
  }

  // 4. Увеличение и уменьшение на процент (percent_change)
  function genPercentChange() {
    const isDiscount = Math.random() < 0.5;
    const pct = pickRandom([10, 15, 20, 25, 30, 40, 50]);
    const base = 20 * randInt(5, 45);
    const delta = (base * pct) / 100;
    const ans = isDiscount ? base - delta : base + delta;

    return buildTask({
      category: 'percent_change',
      categoryName: 'Изменение на процент',
      prompt: isDiscount
        ? `Товар стоил <strong>${base} руб.</strong> Его цену снизили на <strong>${pct}%</strong>. Сколько рублей стал стоить товар?`
        : `Билет стоил <strong>${base} руб.</strong> Его цену повысили на <strong>${pct}%</strong>. Сколько рублей стал стоить билет?`,
      formulaHtml: isDiscount ? `${base} − ${pct}% = ?` : `${base} + ${pct}% = ?`,
      answerNum: ans,
      rawDistractors: [delta, isDiscount ? base + delta : base - delta, base - pct],
      hint: isDiscount
        ? `Сначала найдите скидку (${pct}% от ${base}), затем вычтите её из ${base}.`
        : `Сначала найдите надбавку (${pct}% от ${base}), затем прибавьте её к ${base}.`,
      solutionSteps: [
        `Найдём ${pct}% от ${base}: ${base} · ${pct} / 100 = ${delta} руб.`,
        isDiscount
          ? `Вычтем скидку: ${base} − ${delta} = ${ans} руб.`
          : `Прибавим повышение: ${base} + ${delta} = ${ans} руб.`,
        `Ответ: ${ans}.`
      ],
      unit: 'руб.'
    });
  }

  function generateTask(category = 'mixed_all') {
    const cat = String(category || 'mixed_all').trim();
    switch (cat) {
      case 'proportion_solve': return genProportionSolve();
      case 'percent_of_num': return genPercentOfNum();
      case 'find_total': return genFindTotal();
      case 'percent_change': return genPercentChange();
      case 'mixed_all':
      default:
        return pickRandom([genProportionSolve, genPercentOfNum, genFindTotal, genPercentChange])();
    }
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
    categories: [
      { id: 'mixed_all', title: 'Все темы' },
      { id: 'proportion_solve', title: 'Решение пропорций' },
      { id: 'percent_of_num', title: 'Процент от числа' },
      { id: 'find_total', title: 'Число по проценту' },
      { id: 'percent_change', title: 'Скидки и надбавки' }
    ]
  };
}));
