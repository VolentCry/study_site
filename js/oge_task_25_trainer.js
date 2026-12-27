/**
 * oge_task_25_trainer.js
 * ОГЭ Математика · Задание №25 (Часть 2, сложная планиметрия).
 * Параметризованные задачи с опорными конструкциями и числовым ответом + пошаговый разбор.
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) define([], factory);
  else if (typeof module === 'object' && module.exports) {
    const e = factory(); module.exports = e; if (root) root.OgeTask25Trainer = e;
  } else root.OgeTask25Trainer = factory();
}(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this), function () {
  'use strict';

  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = arr => {
    const c = [...arr];
    for (let i = c.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [c[i], c[j]] = [c[j], c[i]];
    }
    return c;
  };

  function buildTask({ category, categoryName, prompt, svg, answerNum, distractors, hint, steps }) {
    const canonical = String(answerNum);
    const seen = new Set([canonical]);
    const dist = [];
    for (const d of distractors) {
      if (d <= 0) continue;
      const s = String(d);
      if (!seen.has(s)) { seen.add(s); dist.push(s); }
      if (dist.length >= 3) break;
    }
    for (const delta of [1, 2, 3, 4, 5, -1, -2]) {
      if (dist.length >= 3) break;
      const v = answerNum + delta;
      if (v <= 0) continue;
      const s = String(v);
      if (!seen.has(s)) { seen.add(s); dist.push(s); }
    }
    const opts = shuffle([canonical, ...dist.slice(0, 3)]);
    return {
      id: `oge25_${category}_${Date.now()}_${Math.floor(Math.random() * 900 + 100)}`,
      category,
      categoryName,
      prompt,
      questionHtml: `<div style="margin-bottom:6px;">${prompt}</div>${svg}`,
      answer: canonical,
      displayAnswer: canonical,
      acceptedAnswers: [canonical],
      options: opts,
      correctOptionIndex: opts.indexOf(canonical),
      hint,
      solutionSteps: steps
    };
  }

  // 1. Метод площадей / медиана делит треугольник на равновеликие
  function genMedianArea() {
    const k = pick([1, 2, 3, 4]);
    const a = 3 * k, b = 4 * k, c = 5 * k;
    const totalArea = (a * b) / 2;
    const subArea = totalArea / 2; // BM — медиана из прямого угла? Любая медиана делит площадь пополам!
    const svg = `<svg viewBox="0 0 260 150" width="260" height="150" style="background:#fff;border:1px solid #cbd5e1;border-radius:12px;display:block;margin:8px auto;">
      <polygon points="40,125 220,125 40,25" fill="rgba(38,63,97,0.08)" stroke="#263f61" stroke-width="2"/>
      <line x1="40" y1="25" x2="130" y2="125" stroke="#b7464e" stroke-width="2"/>
      <rect x="40" y="113" width="12" height="12" fill="none" stroke="#263f61" stroke-width="1.5"/>
      <text x="26" y="130" font-size="12" font-weight="700" fill="#1e293b">C</text>
      <text x="225" y="130" font-size="12" font-weight="700" fill="#1e293b">B</text>
      <text x="28" y="24" font-size="12" font-weight="700" fill="#1e293b">A</text>
      <text x="128" y="142" font-size="11" font-weight="700" fill="#b7464e">M</text>
    </svg>`;
    return buildTask({
      category: 'area_method',
      categoryName: 'Метод площадей и медианы',
      prompt: `В прямоугольном треугольнике ABC (∠C = 90°) катеты AC = <strong>${a}</strong> и BC = <strong>${b}</strong> (гипотенуза AB = ${c}). Проведена медиана AM к катету BC. Найдите <strong>площадь треугольника ABM</strong>:`,
      svg,
      answerNum: subArea,
      distractors: [totalArea, subArea * 2, Math.round(subArea + k)],
      hint: 'Медиана делит треугольник на два равновеликих (с одинаковой площадью)!',
      steps: [
        `Площадь всего треугольника S△ABC = ½ · AC · BC = ½ · ${a} · ${b} = ${totalArea}.`,
        `Медиана AM делит сторону BC пополам (BM = MC), а высота AC у △ABM и △ACM общая.`,
        `Поэтому S△ABM = S△ABC / 2 = ${totalArea} / 2 = ${subArea}.`,
        `Ответ: ${subArea}.`
      ]
    });
  }

  // 2. Подобие в трапеции: отрезок через точку пересечения диагоналей = 2ab/(a+b)
  function genTrapHarmonic() {
    const pair = pick([
      { a: 6, b: 12, ans: 8 },
      { a: 10, b: 15, ans: 12 },
      { a: 12, b: 24, ans: 16 },
      { a: 15, b: 30, ans: 20 },
      { a: 10, b: 40, ans: 16 },
      { a: 20, b: 30, ans: 24 }
    ]);
    const svg = `<svg viewBox="0 0 280 150" width="280" height="150" style="background:#fff;border:1px solid #cbd5e1;border-radius:12px;display:block;margin:8px auto;">
      <polygon points="35,125 245,125 195,28 85,28" fill="rgba(38,63,97,0.06)" stroke="#263f61" stroke-width="2"/>
      <line x1="35" y1="125" x2="195" y2="28" stroke="#94a3b8" stroke-width="1.5"/>
      <line x1="245" y1="125" x2="85" y2="28" stroke="#94a3b8" stroke-width="1.5"/>
      <line x1="66" y1="64" x2="214" y2="64" stroke="#b7464e" stroke-width="2.4"/>
      <text x="140" y="21" text-anchor="middle" font-size="11" font-weight="700" fill="#1e293b">${pair.a}</text>
      <text x="140" y="142" text-anchor="middle" font-size="11" font-weight="700" fill="#1e293b">${pair.b}</text>
      <text x="53" y="61" font-size="11" font-weight="700" fill="#b7464e">M</text>
      <text x="219" y="61" font-size="11" font-weight="700" fill="#b7464e">N</text>
    </svg>`;
    return buildTask({
      category: 'similarity_trap',
      categoryName: 'Трапеция и подобие',
      prompt: `Основания трапеции равны <strong>${pair.a}</strong> и <strong>${pair.b}</strong>. Через точку пересечения диагоналей параллельно основаниям проведён отрезок MN (концы на боковых сторонах). Найдите длину <strong>MN</strong>:`,
      svg,
      answerNum: pair.ans,
      distractors: [(pair.a + pair.b) / 2, pair.a + pair.b, pair.b - pair.a],
      hint: 'Используйте среднее гармоническое оснований: MN = 2ab / (a + b) (опорная формула №25!).',
      steps: [
        `Из подобия △BOC ∼ △DOA следует BO / OD = ${pair.a} / ${pair.b}.`,
        `Отрезок через точку пересечения диагоналей делится пополам, и каждый равен ab / (a + b).`,
        `Вся длина MN = 2 · ${pair.a} · ${pair.b} / (${pair.a} + ${pair.b}) = ${pair.ans}.`,
        `Ответ: ${pair.ans}.`
      ]
    });
  }

  // 3. Радиус окружности, вписанной в прямоугольный треугольник: r = (a + b - c)/2
  function genRightIncircle() {
    const t = pick([
      { a: 3, b: 4, c: 5 },
      { a: 6, b: 8, c: 10 },
      { a: 9, b: 12, c: 15 },
      { a: 5, b: 12, c: 13 },
      { a: 8, b: 15, c: 17 },
      { a: 12, b: 16, c: 20 }
    ]);
    const r = (t.a + t.b - t.c) / 2;
    const svg = `<svg viewBox="0 0 240 150" width="240" height="150" style="background:#fff;border:1px solid #cbd5e1;border-radius:12px;display:block;margin:8px auto;">
      <polygon points="40,125 200,125 40,25" fill="rgba(38,63,97,0.06)" stroke="#263f61" stroke-width="2"/>
      <circle cx="72" cy="93" r="32" fill="rgba(183,70,78,0.1)" stroke="#b7464e" stroke-width="2"/>
      <text x="26" y="78" font-size="11" font-weight="700" fill="#1e293b">${t.a}</text>
      <text x="120" y="142" text-anchor="middle" font-size="11" font-weight="700" fill="#1e293b">${t.b}</text>
      <text x="132" y="66" font-size="11" font-weight="700" fill="#1e293b">${t.c}</text>
    </svg>`;
    return buildTask({
      category: 'incircle_tangent',
      categoryName: 'Вписанные окружности',
      prompt: `Катеты прямоугольного треугольника равны <strong>${t.a}</strong> и <strong>${t.b}</strong>, гипотенуза равна <strong>${t.c}</strong>. Найдите радиус <strong>вписанной</strong> окружности:`,
      svg,
      answerNum: r,
      distractors: [t.c / 2, r + 1, r + 2],
      hint: 'Для прямоугольного треугольника r = (a + b − c) / 2.',
      steps: [
        `Проверим по теореме Пифагора: ${t.a}² + ${t.b}² = ${t.c}² (верно).`,
        `Формула радиуса вписанной окружности: r = (a + b − c) / 2.`,
        `r = (${t.a} + ${t.b} − ${t.c}) / 2 = ${r}.`,
        `Ответ: ${r}.`
      ]
    });
  }

  function generateTask(category = 'mixed_all') {
    switch (String(category || 'mixed_all').trim()) {
      case 'area_method': return genMedianArea();
      case 'similarity_trap': return genTrapHarmonic();
      case 'incircle_tangent': return genRightIncircle();
      default: return pick([genMedianArea, genTrapHarmonic, genRightIncircle])();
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
      { id: 'mixed_all', title: 'Все конструкции' },
      { id: 'area_method', title: 'Метод площадей и медианы' },
      { id: 'similarity_trap', title: 'Трапеция и подобие' },
      { id: 'incircle_tangent', title: 'Вписанные окружности' }
    ]
  };
}));
