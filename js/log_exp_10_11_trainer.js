/**
 * log_exp_10_11_trainer.js
 * Тренажёр · 10–11 класс: Логарифмы и показательные уравнения
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) define([], factory);
  else if (typeof module === 'object' && module.exports) {
    const e = factory(); module.exports = e; if (root) root.LogExp1011Trainer = e;
  } else root.LogExp1011Trainer = factory();
}(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this), function () {
  'use strict';
  const randInt = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = arr => {
    const c = [...arr];
    for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; }
    return c;
  };
  const fmt = n => n < 0 ? `−${Math.abs(n)}` : String(n);
  const box = html => `<div style="text-align:center;"><div style="display:inline-block;padding:12px 22px;background:#fff;border:1.5px solid #cbd5e1;border-radius:12px;color:#1e293b;font-size:1.3rem;font-weight:700;margin:6px 0;">${html}</div></div>`;

  function buildTask({ category, categoryName, prompt, exprHtml, answerNum, rawDistractors, hint, steps }) {
    const canonical = String(answerNum);
    const seen = new Set([canonical]);
    const dist = [];
    for (const d of rawDistractors) { const s = String(d); if (!seen.has(s)) { seen.add(s); dist.push(s); } if (dist.length >= 3) break; }
    for (const delta of [1, -1, 2, -2, 3, -3]) { if (dist.length >= 3) break; const s = String(answerNum + delta); if (!seen.has(s)) { seen.add(s); dist.push(s); } }
    const opts = shuffle([canonical, ...dist.slice(0, 3)]);
    return {
      id: `log1011_${category}_${Date.now()}_${randInt(100, 999)}`,
      category, categoryName, prompt,
      questionHtml: `<div>${prompt}</div>${box(exprHtml)}`,
      answer: canonical, displayAnswer: fmt(answerNum),
      acceptedAnswers: [canonical, fmt(answerNum)],
      options: opts.map(o => fmt(Number(o))), correctOptionIndex: opts.indexOf(canonical),
      hint, solutionSteps: steps
    };
  }

  function genLogEval() {
    const base = pick([2, 3, 4, 5, 6, 7]);
    const exp = pick([0, 1, 2, 3, 4, -1, -2]);
    if (exp >= 0) {
      const val = Math.pow(base, exp);
      return buildTask({
        category: 'log_eval', categoryName: 'Вычисление логарифма',
        prompt: 'Вычислите значение логарифма:',
        exprHtml: `log<sub>${base}</sub>(${val})`,
        answerNum: exp, rawDistractors: [exp + 1, exp - 1, base],
        hint: `В какую степень нужно возвести основание ${base}, чтобы получить ${val}?`,
        steps: [`${base}${exp === 2 ? '²' : (exp === 3 ? '³' : '^' + exp)} = ${val}.`, `Ответ: ${exp}.`]
      });
    }
    const den = Math.pow(base, -exp);
    return buildTask({
      category: 'log_eval', categoryName: 'Вычисление логарифма',
      prompt: 'Вычислите значение логарифма:',
      exprHtml: `log<sub>${base}</sub>(1/${den})`,
      answerNum: exp, rawDistractors: [-exp, exp - 1, 0],
      hint: `Вспомните отрицательную степень: 1/${den} = ${base}^(${fmt(exp)}).`,
      steps: [`1/${den} = ${base}^(${fmt(exp)}).`, `Ответ: ${fmt(exp)}.`]
    });
  }

  function genLogProps() {
    const base = pick([2, 3, 5]);
    const k = pick([2, 3, 4]);
    const a = pick([2, 3, 4, 6]);
    const isSum = Math.random() < 0.5;
    if (isSum) {
      const b = Math.pow(base, k) / a;
      if (Number.isInteger(b) && b > 0) {
        return buildTask({
          category: 'log_props', categoryName: 'Свойства логарифмов',
          prompt: 'Вычислите сумму логарифмов:',
          exprHtml: `log<sub>${base}</sub>(${a}) + log<sub>${base}</sub>(${b})`,
          answerNum: k, rawDistractors: [k + 1, k * 2, a + b],
          hint: 'Сумма логарифмов с одинаковым основанием равна логарифму произведения.',
          steps: [`log<sub>${base}</sub>(${a} · ${b}) = log<sub>${base}</sub>(${a * b}) = ${k}.`]
        });
      }
    }
    const c = pick([2, 3, 5]);
    const bVal = c * Math.pow(base, k);
    return buildTask({
      category: 'log_props', categoryName: 'Свойства логарифмов',
      prompt: 'Вычислите разность логарифмов:',
      exprHtml: `log<sub>${base}</sub>(${bVal}) − log<sub>${base}</sub>(${c})`,
      answerNum: k, rawDistractors: [k + 1, k - 1, c],
      hint: 'Разность логарифмов равна логарифму частного: log(b) − log(c) = log(b / c).',
      steps: [`log<sub>${base}</sub>(${bVal} / ${c}) = log<sub>${base}</sub>(${Math.pow(base, k)}) = ${k}.`]
    });
  }

  function genExpEq() {
    const base = pick([2, 3, 5]);
    const x = randInt(-3, 6);
    const shift = randInt(1, 5);
    const rhsExp = x + shift;
    const rhs = Math.pow(base, rhsExp);
    return buildTask({
      category: 'exp_eq', categoryName: 'Показательные уравнения',
      prompt: 'Решите показательное уравнение и найдите <strong>x</strong>:',
      exprHtml: `${base}<sup>x + ${shift}</sup> = ${rhs}`,
      answerNum: x, rawDistractors: [rhsExp, rhsExp + shift, -x],
      hint: `Представьте правую часть ${rhs} как степень числа ${base}.`,
      steps: [`${rhs} = ${base}^${rhsExp}.`, `Приравниваем показатели: x + ${shift} = ${rhsExp}.`, `x = ${fmt(x)}.`]
    });
  }

  function generateTask(category = 'mixed_all') {
    switch (String(category || 'mixed_all').trim()) {
      case 'log_eval': return genLogEval();
      case 'log_props': return genLogProps();
      case 'exp_eq': return genExpEq();
      default: return pick([genLogEval, genLogProps, genExpEq])();
    }
  }

  function checkAnswer(task, ans) {
    if (!task) return false;
    const u = String(ans ?? '').trim().replace(/−/g, '-').replace(/,/g, '.').replace(/\s+/g, '');
    return u !== '' && Number.isFinite(Number(u)) && Math.abs(Number(u) - Number(task.answer)) < 1e-6;
  }

  return {
    generateTask, checkAnswer,
    categories: [
      { id: 'mixed_all', title: 'Все темы' },
      { id: 'log_eval', title: 'Вычисление log' },
      { id: 'log_props', title: 'Свойства логарифмов' },
      { id: 'exp_eq', title: 'Показательные уравнения' }
    ]
  };
}));
