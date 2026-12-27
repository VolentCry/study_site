/**
 * Тренажёр по математике · 1–3 класс
 * «Устный счёт, текстовые задачи и периметр/площадь»
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) define([], factory);
  else if (typeof module === 'object' && module.exports) {
    const e = factory(); module.exports = e; if (root) root.MentalMath13Trainer = e;
  } else root.MentalMath13Trainer = factory();
}(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this), function () {
  'use strict';

  const randInt = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = arr => {
    const c = [...arr];
    for (let i = c.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [c[i], c[j]] = [c[j], c[i]];
    }
    return c;
  };

  function buildTask({ category, categoryName, prompt, htmlExtra, answerNum, rawDistractors, hint, solutionSteps }) {
    const canonical = String(answerNum);
    const seen = new Set([canonical]);
    const dist = [];
    for (const d of rawDistractors) {
      if (d <= 0) continue;
      const s = String(d);
      if (!seen.has(s)) { seen.add(s); dist.push(s); }
      if (dist.length >= 3) break;
    }
    for (const delta of [1, 2, 10, -1, -2, 5, 3]) {
      if (dist.length >= 3) break;
      const v = answerNum + delta;
      if (v <= 0) continue;
      const s = String(v);
      if (!seen.has(s)) { seen.add(s); dist.push(s); }
    }
    const opts = shuffle([canonical, ...dist.slice(0, 3)]);
    return {
      id: `mm13_${category}_${Date.now()}_${randInt(100, 999)}`,
      category,
      categoryName,
      prompt,
      questionHtml: `<div style="margin-bottom:8px;">${prompt}</div>${htmlExtra || ''}`,
      answer: canonical,
      displayAnswer: canonical,
      acceptedAnswers: [canonical],
      options: opts,
      correctOptionIndex: opts.indexOf(canonical),
      hint,
      solutionSteps
    };
  }

  function genCarryTen() {
    if (Math.random() < 0.5) {
      const a = randInt(14, 78);
      const b = randInt(6, 19);
      const ans = a + b;
      return buildTask({
        category: 'carry_ten',
        categoryName: 'Счёт через десяток',
        prompt: 'Вычислите сумму:',
        htmlExtra: `<div style="text-align:center;"><span style="display:inline-block;padding:12px 24px;background:#fff;border:1.5px solid #cbd5e1;border-radius:12px;color:#1e293b;font-size:1.4rem;font-weight:800;">${a} + ${b} = ?</span></div>`,
        answerNum: ans,
        rawDistractors: [ans + 10, ans - 1, ans + 1],
        hint: `Дополните число ${a} до круглого десятка, а потом прибавьте остаток.`,
        solutionSteps: [`${a} + ${b} = ${ans}.`]
      });
    }
    const b = randInt(6, 19);
    const ans = randInt(12, 65);
    const a = ans + b;
    return buildTask({
      category: 'carry_ten',
      categoryName: 'Счёт через десяток',
      prompt: 'Вычислите разность:',
      htmlExtra: `<div style="text-align:center;"><span style="display:inline-block;padding:12px 24px;background:#fff;border:1.5px solid #cbd5e1;border-radius:12px;color:#1e293b;font-size:1.4rem;font-weight:800;">${a} − ${b} = ?</span></div>`,
      answerNum: ans,
      rawDistractors: [ans + 10, ans - 1, ans + 1],
      hint: `Сначала вычтите единицы до круглого десятка, потом оставшуюся часть.`,
      solutionSteps: [`${a} − ${b} = ${ans}.`]
    });
  }

  function genWordProblems() {
    if (Math.random() < 0.5) {
      const price = randInt(12, 45);
      const qty = randInt(3, 8);
      const cost = price * qty;
      return buildTask({
        category: 'word_problems',
        categoryName: 'Задачи: цена и движение',
        prompt: `Один карандаш стоит <strong>${price} руб.</strong> Сколько рублей стоят <strong>${qty}</strong> таких карандашей?`,
        answerNum: cost,
        rawDistractors: [price + qty, cost + price, Math.max(1, cost - price)],
        hint: 'Стоимость = Цена × Количество.',
        solutionSteps: [`${price} · ${qty} = ${cost} руб.`]
      });
    }
    const speed = pick([4, 5, 6, 40, 50, 60]);
    const hours = randInt(2, 5);
    const dist = speed * hours;
    return buildTask({
      category: 'word_problems',
      categoryName: 'Задачи: цена и движение',
      prompt: `Путешественник двигался со скоростью <strong>${speed} км/ч</strong> в течение <strong>${hours} ч</strong>. Какое расстояние (в км) он прошёл?`,
      answerNum: dist,
      rawDistractors: [speed + hours, dist + speed, Math.max(1, dist - speed)],
      hint: 'Расстояние = Скорость × Время.',
      solutionSteps: [`S = v · t = ${speed} · ${hours} = ${dist} км.`]
    });
  }

  function genPerimeterArea() {
    const w = randInt(3, 12);
    const h = randInt(2, 9);
    const isPerim = Math.random() < 0.5;
    const ans = isPerim ? 2 * (w + h) : w * h;
    const svg = `<svg viewBox="0 0 240 130" width="240" height="130" style="background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;display:block;margin:8px auto;">
      <rect x="45" y="25" width="150" height="75" rx="3" fill="#dbeafe" stroke="#263f61" stroke-width="2.5"/>
      <text x="120" y="18" text-anchor="middle" font-size="13" font-weight="700" fill="#1e293b" font-family="sans-serif">${w} см</text>
      <text x="205" y="67" text-anchor="start" font-size="13" font-weight="700" fill="#1e293b" font-family="sans-serif">${h} см</text>
    </svg>`;
    return buildTask({
      category: 'perimeter_area',
      categoryName: 'Периметр и площадь',
      prompt: isPerim
        ? `Найдите <strong>периметр</strong> прямоугольника со сторонами <strong>${w} см</strong> и <strong>${h} см</strong> (в см):`
        : `Найдите <strong>площадь</strong> прямоугольника со сторонами <strong>${w} см</strong> и <strong>${h} см</strong> (в см²):`,
      htmlExtra: svg,
      answerNum: ans,
      rawDistractors: [isPerim ? w * h : 2 * (w + h), w + h, ans + 2],
      hint: isPerim ? 'Периметр P = (a + b) × 2.' : 'Площадь S = a × b.',
      solutionSteps: [isPerim ? `P = 2 · (${w} + ${h}) = ${ans} см.` : `S = ${w} · ${h} = ${ans} см².`]
    });
  }

  function generateTask(category = 'mixed_all') {
    switch (String(category || 'mixed_all').trim()) {
      case 'carry_ten': return genCarryTen();
      case 'word_problems': return genWordProblems();
      case 'perimeter_area': return genPerimeterArea();
      default: return pick([genCarryTen, genWordProblems, genPerimeterArea])();
    }
  }

  function checkAnswer(task, ans) {
    if (!task) return false;
    const u = String(ans ?? '').trim().replace(/\s+/g, '');
    return u !== '' && u === String(task.answer);
  }

  return {
    generateTask,
    checkAnswer,
    categories: [
      { id: 'mixed_all', title: 'Все темы' },
      { id: 'carry_ten', title: 'Счёт через десяток' },
      { id: 'word_problems', title: 'Задачи' },
      { id: 'perimeter_area', title: 'Периметр и площадь' }
    ]
  };
}));
