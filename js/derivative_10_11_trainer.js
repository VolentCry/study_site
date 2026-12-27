/**
 * derivative_10_11_trainer.js
 * Тренажёр · 10–11 класс: Производная, касательная и точки экстремума
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) define([], factory);
  else if (typeof module === 'object' && module.exports) {
    const e = factory(); module.exports = e; if (root) root.Derivative1011Trainer = e;
  } else root.Derivative1011Trainer = factory();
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
  const box = html => `<div style="text-align:center;"><div style="display:inline-block;padding:12px 22px;background:#fff;border:1.5px solid #cbd5e1;border-radius:12px;color:#1e293b;font-size:1.25rem;font-weight:700;margin:6px 0;">${html}</div></div>`;

  function buildTask({ category, categoryName, prompt, exprHtml, answerNum, rawDistractors, hint, steps }) {
    const canonical = String(answerNum);
    const seen = new Set([canonical]);
    const dist = [];
    for (const d of rawDistractors) { const s = String(d); if (!seen.has(s)) { seen.add(s); dist.push(s); } if (dist.length >= 3) break; }
    for (const delta of [1, -1, 2, -2, 3, -3]) { if (dist.length >= 3) break; const s = String(answerNum + delta); if (!seen.has(s)) { seen.add(s); dist.push(s); } }
    const opts = shuffle([canonical, ...dist.slice(0, 3)]);
    return {
      id: `der1011_${category}_${Date.now()}_${randInt(100, 999)}`,
      category, categoryName, prompt,
      questionHtml: `<div>${prompt}</div>${box(exprHtml)}`,
      answer: canonical, displayAnswer: fmt(answerNum),
      acceptedAnswers: [canonical, fmt(answerNum)],
      options: opts.map(o => fmt(Number(o))), correctOptionIndex: opts.indexOf(canonical),
      hint, solutionSteps: steps
    };
  }

  function genPowerDeriv() {
    const a = pick([1, 2, 3, -1, -2]);
    const b = randInt(-6, 6);
    const c = randInt(-5, 9);
    const x0 = randInt(-2, 4);
    const ans = 2 * a * x0 + b;
    const fStr = `${a === 1 ? '' : (a === -1 ? '−' : fmt(a))}x² ${b >= 0 ? '+ ' + b : '− ' + Math.abs(b)}x ${c >= 0 ? '+ ' + c : '− ' + Math.abs(c)}`;
    return buildTask({
      category: 'power_deriv', categoryName: 'Значение производной',
      prompt: `Найдите значение производной функции <strong>f'(x₀)</strong> в точке <strong>x₀ = ${fmt(x0)}</strong>:`,
      exprHtml: `f(x) = ${fStr}`,
      answerNum: ans, rawDistractors: [a * x0 * x0 + b * x0 + c, -ans, ans + b],
      hint: `Продифференцируйте почленно: (x²)' = 2x, (bx)' = b, (c)' = 0, затем подставьте x₀ = ${fmt(x0)}.`,
      steps: [`f'(x) = ${fmt(2 * a)}x ${b >= 0 ? '+ ' + b : '− ' + Math.abs(b)}.`, `f'(${fmt(x0)}) = ${fmt(2 * a)}·(${fmt(x0)}) ${b >= 0 ? '+ ' + b : '− ' + Math.abs(b)} = ${fmt(ans)}.`]
    });
  }

  function genTangentSlope() {
    const a = pick([1, 2, 3]);
    const b = randInt(-5, 5);
    const x0 = randInt(1, 4);
    const k = 3 * a * x0 * x0 + b;
    return buildTask({
      category: 'tangent_slope', categoryName: 'Касательная к графику',
      prompt: `Найдите <strong>угловой коэффициент касательной k</strong> к графику функции в точке <strong>x₀ = ${x0}</strong>:`,
      exprHtml: `y = ${a === 1 ? '' : a}x³ ${b >= 0 ? '+ ' + b : '− ' + Math.abs(b)}x + 7`,
      answerNum: k, rawDistractors: [a * x0 * x0 + b, k + 2, 3 * a * x0 + b],
      hint: 'Геометрический смысл производной: k = f\'(x₀).',
      steps: [`f'(x) = ${3 * a}x² ${b >= 0 ? '+ ' + b : '− ' + Math.abs(b)}.`, `k = f'(${x0}) = ${3 * a}·${x0 * x0} ${b >= 0 ? '+ ' + b : '− ' + Math.abs(b)} = ${fmt(k)}.`]
    });
  }

  function genCriticalPoint() {
    const xExt = randInt(-5, 6);
    const a = pick([1, 2, -1, -2]);
    const b = -2 * a * xExt;
    const c = randInt(-9, 9);
    const kind = a > 0 ? 'минимума' : 'максимума';
    return buildTask({
      category: 'critical_points', categoryName: 'Точки экстремума',
      prompt: `Найдите точку <strong>${kind}</strong> функции:`,
      exprHtml: `y = ${a === 1 ? '' : (a === -1 ? '−' : fmt(a))}x² ${b >= 0 ? '+ ' + b : '− ' + Math.abs(b)}x ${c >= 0 ? '+ ' + c : '− ' + Math.abs(c)}`,
      answerNum: xExt, rawDistractors: [-xExt, xExt + 1, b],
      hint: 'Найдите производную y\' и приравняйте её к нулю: y\' = 0.',
      steps: [`y' = ${fmt(2 * a)}x ${b >= 0 ? '+ ' + b : '− ' + Math.abs(b)} = 0.`, `x = ${fmt(xExt)}.`]
    });
  }

  function generateTask(category = 'mixed_all') {
    switch (String(category || 'mixed_all').trim()) {
      case 'power_deriv': return genPowerDeriv();
      case 'tangent_slope': return genTangentSlope();
      case 'critical_points': return genCriticalPoint();
      default: return pick([genPowerDeriv, genTangentSlope, genCriticalPoint])();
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
      { id: 'power_deriv', title: 'Производная в точке' },
      { id: 'tangent_slope', title: 'Касательная' },
      { id: 'critical_points', title: 'Экстремумы' }
    ]
  };
}));
