/**
 * inf_oge_task_14_trainer.js
 * ОГЭ Информатика · Задание №14 (Электронные таблицы: формулы СУММ, СРЗНАЧ, СЧЁТЕСЛИ, МАКС, МИН).
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) define([], factory);
  else if (typeof module === 'object' && module.exports) {
    const e = factory(); module.exports = e; if (root) root.InfOgeTask14Trainer = e;
  } else root.InfOgeTask14Trainer = factory();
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

  function makeTableHtml(rows) {
    const head = '<tr><th style="padding:5px 10px;border:1px solid #cbd5e1;background:#e2e8f0;color:#1e293b;">#</th>' +
      '<th style="padding:5px 10px;border:1px solid #cbd5e1;background:#e2e8f0;color:#1e293b;">A (Класс)</th>' +
      '<th style="padding:5px 10px;border:1px solid #cbd5e1;background:#e2e8f0;color:#1e293b;">B (Балл)</th></tr>';
    const body = rows.map((r, i) => `<tr>
      <td style="padding:4px 10px;border:1px solid #cbd5e1;background:#f8fafc;color:#475569;text-align:center;font-weight:700;">${i + 2}</td>
      <td style="padding:4px 10px;border:1px solid #cbd5e1;background:#fff;color:#1e293b;text-align:center;">${r.grp}</td>
      <td style="padding:4px 10px;border:1px solid #cbd5e1;background:#fff;color:#1e293b;text-align:center;font-weight:700;">${r.val}</td>
    </tr>`).join('');
    return `<table style="border-collapse:collapse;margin:8px auto;font-size:0.92rem;">${head}${body}</table>`;
  }

  function buildTask({ category, categoryName, prompt, tableHtml, formula, answerNum, rawDistractors, hint, steps }) {
    const canonical = String(answerNum);
    const seen = new Set([canonical]);
    const dist = [];
    for (const d of rawDistractors) {
      if (!Number.isFinite(d) || d < 0) continue;
      const s = String(d);
      if (!seen.has(s)) { seen.add(s); dist.push(s); }
      if (dist.length >= 3) break;
    }
    for (const delta of [1, 2, 3, 5, 10, -1, -2]) {
      if (dist.length >= 3) break;
      const v = answerNum + delta;
      if (v < 0) continue;
      const s = String(v);
      if (!seen.has(s)) { seen.add(s); dist.push(s); }
    }
    const opts = shuffle([canonical, ...dist.slice(0, 3)]);
    return {
      id: `inf14_${category}_${Date.now()}_${randInt(100, 999)}`,
      category,
      categoryName,
      prompt,
      questionHtml: `<div style="margin-bottom:6px;">${prompt}</div>${tableHtml}<div style="text-align:center;margin-top:8px;"><code style="display:inline-block;padding:8px 16px;background:#fff;border:1.5px solid #cbd5e1;border-radius:10px;color:#1e293b;font-weight:700;font-size:1.05rem;">${formula}</code></div>`,
      answer: canonical,
      displayAnswer: canonical,
      acceptedAnswers: [canonical],
      options: opts,
      correctOptionIndex: opts.indexOf(canonical),
      hint,
      solutionSteps: steps
    };
  }

  function genRows() {
    const grps = ['8А', '8Б', '9А', '9Б'];
    return Array.from({ length: 6 }, () => ({ grp: pick(grps), val: randInt(10, 45) }));
  }

  function genSum() {
    const rows = genRows();
    const ans = rows.reduce((s, r) => s + r.val, 0);
    return buildTask({
      category: 'sum_avg',
      categoryName: 'СУММ и СРЗНАЧ',
      prompt: 'Какое число появится в ячейке после вычисления следующей формулы?',
      tableHtml: makeTableHtml(rows),
      formula: '=СУММ(B2:B7)',
      answerNum: ans,
      rawDistractors: [ans + rows[0].val, ans - rows[5].val, Math.round(ans / rows.length)],
      hint: 'Функция СУММ складывает все числа в диапазоне ячеек от B2 до B7 включительно.',
      steps: [`Складываем: ${rows.map(r => r.val).join(' + ')} = ${ans}.`]
    });
  }

  function genCountIf() {
    const rows = genRows();
    const target = pick(rows).grp;
    const ans = rows.filter(r => r.grp === target).length;
    return buildTask({
      category: 'countif',
      categoryName: 'СЧЁТЕСЛИ',
      prompt: 'Какое число вернёт формула в электронной таблице?',
      tableHtml: makeTableHtml(rows),
      formula: `=СЧЁТЕСЛИ(A2:A7; "${target}")`,
      answerNum: ans,
      rawDistractors: [ans + 1, ans + 2, Math.max(0, ans - 1)],
      hint: `Посчитайте, сколько раз текст «${target}» встречается в столбце A2:A7.`,
      steps: [`В диапазоне A2:A7 значение «${target}» встречается ${ans} раз(а).`]
    });
  }

  function genMaxMin() {
    const rows = genRows();
    const isMax = Math.random() < 0.5;
    const vals = rows.map(r => r.val);
    const ans = isMax ? Math.max(...vals) : Math.min(...vals);
    return buildTask({
      category: 'max_min',
      categoryName: 'МАКС и МИН',
      prompt: 'Какое значение появится в ячейке с формулой?',
      tableHtml: makeTableHtml(rows),
      formula: isMax ? '=МАКС(B2:B7)' : '=МИН(B2:B7)',
      answerNum: ans,
      rawDistractors: [isMax ? Math.min(...vals) : Math.max(...vals), ans + 3, Math.max(1, ans - 2)],
      hint: isMax ? 'Выберите наибольшее число в столбце B2:B7.' : 'Выберите наименьшее число в столбце B2:B7.',
      steps: [`Числа: ${vals.join(', ')}. ${isMax ? 'Максимум' : 'Минимум'} равен ${ans}.`]
    });
  }

  function generateTask(category = 'mixed_all') {
    switch (String(category || 'mixed_all').trim()) {
      case 'sum_avg': return genSum();
      case 'countif': return genCountIf();
      case 'max_min': return genMaxMin();
      default: return pick([genSum, genCountIf, genMaxMin])();
    }
  }

  function checkAnswer(task, ans) {
    if (!task) return false;
    return String(ans ?? '').trim().replace(/,/g, '.') === String(task.answer);
  }

  return {
    generateTask,
    checkAnswer,
    categories: [
      { id: 'mixed_all', title: 'Все формулы' },
      { id: 'sum_avg', title: 'СУММ' },
      { id: 'countif', title: 'СЧЁТЕСЛИ' },
      { id: 'max_min', title: 'МАКС и МИН' }
    ]
  };
}));
