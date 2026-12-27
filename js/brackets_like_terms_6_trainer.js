/**
 * Тренажёр по математике · 6 класс
 * «Раскрытие скобок с переменными и приведение подобных слагаемых»
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) define([], factory);
  else if (typeof module === 'object' && module.exports) {
    const e = factory(); module.exports = e; if (root) root.BracketsLikeTerms6Trainer = e;
  } else root.BracketsLikeTerms6Trainer = factory();
}(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this), function () {
  'use strict';

  const randInt = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
  const randNonZero = (a, b) => { let v = 0; while (v === 0) v = randInt(a, b); return v; };
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = arr => {
    const c = [...arr];
    for (let i = c.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [c[i], c[j]] = [c[j], c[i]];
    }
    return c;
  };
  const fmt = n => n < 0 ? `−${Math.abs(n)}` : String(n);
  const fmtLin = (k, b) => {
    const ks = k === 0 ? '' : (k === 1 ? 'x' : (k === -1 ? '−x' : `${fmt(k)}x`));
    const bs = b === 0 ? (ks ? '' : '0') : (b > 0 ? (ks ? ` + ${b}` : `${b}`) : (ks ? ` − ${Math.abs(b)}` : `−${Math.abs(b)}`));
    return ks + bs;
  };

  function makeBox(html) {
    return `<div style="display:inline-block;padding:12px 22px;background:#ffffff;border:1.5px solid #cbd5e1;border-radius:12px;color:#1e293b;font-size:1.25rem;font-weight:700;margin:6px 0;">${html}</div>`;
  }

  function buildTask({ category, categoryName, prompt, exprHtml, answerNum, rawDistractors, hint, solutionSteps }) {
    const canonical = String(answerNum);
    const seen = new Set([canonical]);
    const dist = [];
    for (const d of rawDistractors) {
      const s = String(d);
      if (!seen.has(s)) { seen.add(s); dist.push(s); }
      if (dist.length >= 3) break;
    }
    for (const delta of [1, -1, 2, -2, 3, -3, 5, -5]) {
      if (dist.length >= 3) break;
      const s = String(answerNum + delta);
      if (!seen.has(s)) { seen.add(s); dist.push(s); }
    }
    const opts = shuffle([canonical, ...dist.slice(0, 3)]);
    return {
      id: `blt6_${category}_${Date.now()}_${randInt(100, 999)}`,
      category,
      categoryName,
      prompt,
      questionHtml: `<div>${prompt}</div><div style="text-align:center;">${makeBox(exprHtml)}</div>`,
      answer: canonical,
      displayAnswer: fmt(answerNum),
      acceptedAnswers: [canonical, fmt(answerNum)],
      options: opts.map(o => fmt(Number(o))),
      correctOptionIndex: opts.indexOf(canonical),
      hint,
      solutionSteps
    };
  }

  function genCoeffX() {
    const a = randNonZero(-5, 5), b = randNonZero(-6, 6);
    const c = randNonZero(-5, 5), d = randNonZero(-6, 6);
    const totalK = a + c;
    const totalB = a * b + c * d;
    const expr = `${fmt(a)}(${fmtLin(1, b)}) ${c > 0 ? '+ ' + c : '− ' + Math.abs(c)}(${fmtLin(1, d)})`;
    return buildTask({
      category: 'coeff_x',
      categoryName: 'Коэффициент при x',
      prompt: 'Раскройте скобки, приведите подобные и запишите в ответ <strong>коэффициент при x</strong>:',
      exprHtml: expr,
      answerNum: totalK,
      rawDistractors: [a - c, -totalK, totalB],
      hint: 'Умножьте число перед каждой скобкой на x и сложите полученные коэффициенты.',
      solutionSteps: [
        `Раскроем скобки: ${fmtLin(a, a * b)} ${c > 0 ? '+ ' : ''}${fmtLin(c, c * d)}.`,
        `Приведём подобные: (${fmt(a)} + ${c < 0 ? '(' + fmt(c) + ')' : c})x = ${fmt(totalK)}x.`,
        `Ответ: ${fmt(totalK)}.`
      ]
    });
  }

  function genConstTerm() {
    const a = randNonZero(-5, 5), b = randNonZero(-6, 6);
    const c = randNonZero(-5, 5), d = randNonZero(-6, 6);
    const totalB = a * b + c * d;
    const expr = `${fmt(a)}(${fmtLin(1, b)}) ${c > 0 ? '+ ' + c : '− ' + Math.abs(c)}(${fmtLin(1, d)})`;
    return buildTask({
      category: 'const_term',
      categoryName: 'Свободный член',
      prompt: 'Раскройте скобки, приведите подобные и найдите <strong>свободный член</strong> (число без x):',
      exprHtml: expr,
      answerNum: totalB,
      rawDistractors: [a * b - c * d, b + d, -totalB],
      hint: 'Перемножьте множители перед скобками на свободные числа внутри скобок, не теряя знаки.',
      solutionSteps: [
        `Первое число: ${fmt(a)} · (${fmt(b)}) = ${fmt(a * b)}.`,
        `Второе число: ${fmt(c)} · (${fmt(d)}) = ${fmt(c * d)}.`,
        `Сумма: ${fmt(a * b)} + (${fmt(c * d)}) = ${fmt(totalB)}.`
      ]
    });
  }

  function genEvaluate() {
    const a = randNonZero(-4, 4), b = randNonZero(-5, 5);
    const c = randNonZero(-4, 4), d = randNonZero(-5, 5);
    const xVal = randNonZero(-3, 4);
    const k = a + c;
    const m = a * b + c * d;
    const ans = k * xVal + m;
    const expr = `${fmt(a)}(${fmtLin(1, b)}) ${c > 0 ? '+ ' + c : '− ' + Math.abs(c)}(${fmtLin(1, d)})`;
    return buildTask({
      category: 'evaluate',
      categoryName: 'Упростить и вычислить',
      prompt: `Сначала упростите выражение, затем найдите его значение при <strong>x = ${fmt(xVal)}</strong>:`,
      exprHtml: expr,
      answerNum: ans,
      rawDistractors: [-ans, k * xVal - m, ans + k],
      hint: 'Упростите до вида kx + m, и только потом подставьте x.',
      solutionSteps: [
        `Раскроем скобки и приведём подобные: ${fmtLin(k, m)}.`,
        `Подставим x = ${fmt(xVal)}: ${fmt(k)} · (${fmt(xVal)}) + (${fmt(m)}) = ${fmt(ans)}.`,
        `Ответ: ${fmt(ans)}.`
      ]
    });
  }

  function generateTask(category = 'mixed_all') {
    switch (String(category || 'mixed_all').trim()) {
      case 'coeff_x': return genCoeffX();
      case 'const_term': return genConstTerm();
      case 'evaluate': return genEvaluate();
      default: return pick([genCoeffX, genConstTerm, genEvaluate])();
    }
  }

  function checkAnswer(task, ans) {
    if (!task) return false;
    const u = String(ans ?? '').trim().replace(/−/g, '-').replace(/,/g, '.').replace(/\s+/g, '');
    return u !== '' && Number.isFinite(Number(u)) && Math.abs(Number(u) - Number(task.answer)) < 1e-6;
  }

  return {
    generateTask,
    checkAnswer,
    categories: [
      { id: 'mixed_all', title: 'Все темы' },
      { id: 'coeff_x', title: 'Коэффициент при x' },
      { id: 'const_term', title: 'Свободный член' },
      { id: 'evaluate', title: 'Упростить и вычислить' }
    ]
  };
}));
