/**
 * stereometry_10_11_trainer.js
 * Тренажёр · 10–11 класс: Стереометрия (призма, пирамида, цилиндр, конус, шар)
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) define([], factory);
  else if (typeof module === 'object' && module.exports) {
    const e = factory(); module.exports = e; if (root) root.Stereometry1011Trainer = e;
  } else root.Stereometry1011Trainer = factory();
}(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this), function () {
  'use strict';
  const randInt = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = arr => {
    const c = [...arr];
    for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; }
    return c;
  };

  function buildTask({ category, categoryName, prompt, svg, answerNum, rawDistractors, hint, steps }) {
    const canonical = String(answerNum);
    const seen = new Set([canonical]);
    const dist = [];
    for (const d of rawDistractors) { if (d <= 0) continue; const s = String(d); if (!seen.has(s)) { seen.add(s); dist.push(s); } if (dist.length >= 3) break; }
    for (const delta of [1, 2, 4, 6, 10, -1, -2]) { if (dist.length >= 3) break; const v = answerNum + delta; if (v <= 0) continue; const s = String(v); if (!seen.has(s)) { seen.add(s); dist.push(s); } }
    const opts = shuffle([canonical, ...dist.slice(0, 3)]);
    return {
      id: `stereo_${category}_${Date.now()}_${randInt(100, 999)}`,
      category, categoryName, prompt,
      questionHtml: `<div style="margin-bottom:6px;">${prompt}</div>${svg || ''}`,
      answer: canonical, displayAnswer: canonical,
      acceptedAnswers: [canonical],
      options: opts, correctOptionIndex: opts.indexOf(canonical),
      hint, solutionSteps: steps
    };
  }

  function genPrismCube() {
    const a = randInt(2, 6);
    const isSurface = Math.random() < 0.5;
    const ans = isSurface ? 6 * a * a : a * a * a;
    const svg = `<svg viewBox="0 0 200 150" width="190" height="145" style="background:#fff;border:1px solid #cbd5e1;border-radius:12px;display:block;margin:8px auto;">
      <polygon points="50,55 125,55 125,130 50,130" fill="rgba(38,63,97,0.08)" stroke="#263f61" stroke-width="2"/>
      <polygon points="50,55 85,25 160,25 125,55" fill="rgba(38,63,97,0.14)" stroke="#263f61" stroke-width="2"/>
      <polygon points="125,55 160,25 160,100 125,130" fill="rgba(38,63,97,0.18)" stroke="#263f61" stroke-width="2"/>
      <text x="87" y="144" text-anchor="middle" font-size="12" font-weight="700" fill="#1e293b">${a}</text>
    </svg>`;
    return buildTask({
      category: 'prism_cube', categoryName: 'Куб и призма',
      prompt: isSurface
        ? `Ребро куба равно <strong>${a}</strong>. Найдите площадь его полной поверхности:`
        : `Ребро куба равно <strong>${a}</strong>. Найдите его объём:`,
      svg, answerNum: ans,
      rawDistractors: [isSurface ? a * a * a : 6 * a * a, 4 * a * a, a * a],
      hint: isSurface ? 'У куба 6 одинаковых квадратных граней: S = 6a².' : 'Объём куба: V = a³.',
      steps: [isSurface ? `S = 6 · ${a}² = ${ans}.` : `V = ${a}³ = ${ans}.`]
    });
  }

  function genPyramidCone() {
    const sBase = pick([9, 12, 15, 18, 24, 30]);
    const h = randInt(4, 12);
    const v = (sBase * h) / 3;
    const svg = `<svg viewBox="0 0 200 150" width="190" height="145" style="background:#fff;border:1px solid #cbd5e1;border-radius:12px;display:block;margin:8px auto;">
      <polygon points="40,120 130,130 165,100 75,90" fill="rgba(38,63,97,0.08)" stroke="#263f61" stroke-width="1.8"/>
      <line x1="100" y1="22" x2="40" y2="120" stroke="#263f61" stroke-width="2"/>
      <line x1="100" y1="22" x2="130" y2="130" stroke="#263f61" stroke-width="2"/>
      <line x1="100" y1="22" x2="165" y2="100" stroke="#263f61" stroke-width="2"/>
      <line x1="100" y1="22" x2="102" y2="110" stroke="#b7464e" stroke-width="1.8" stroke-dasharray="4,3"/>
      <text x="108" y="72" font-size="11" font-weight="700" fill="#b7464e">h=${h}</text>
    </svg>`;
    return buildTask({
      category: 'pyramid_cone', categoryName: 'Пирамида и конус',
      prompt: `Площадь основания пирамиды равна <strong>${sBase}</strong>, а её высота равна <strong>${h}</strong>. Найдите объём пирамиды:`,
      svg, answerNum: v,
      rawDistractors: [sBase * h, Math.round((sBase * h) / 2), v + h],
      hint: 'Объём любой пирамиды (и конуса): V = ⅓ · S_осн · h.',
      steps: [`V = (1/3) · ${sBase} · ${h} = ${v}.`]
    });
  }

  function genCylinderSphere() {
    const k = pick([2, 3, 4]);
    const isVol = Math.random() < 0.5;
    const ans = isVol ? k * k * k : k * k;
    return buildTask({
      category: 'cylinder_sphere', categoryName: 'Шар и подобие',
      prompt: isVol
        ? `Радиус шара увеличили в <strong>${k} раза</strong>. Во сколько раз увеличился его <strong>объём</strong>?`
        : `Радиус шара увеличили в <strong>${k} раза</strong>. Во сколько раз увеличилась <strong>площадь поверхности</strong> шара?`,
      answerNum: ans,
      rawDistractors: [k, isVol ? k * k : k * k * k, 2 * k],
      hint: isVol ? 'Объёмы подобных тел относятся как куб коэффициента подобия (k³).' : 'Площади подобных тел относятся как квадрат коэффициента подобия (k²).',
      steps: [isVol ? `V ~ R³, значит объём вырастет в ${k}³ = ${ans} раз.` : `S ~ R², значит площадь вырастет в ${k}² = ${ans} раз.`]
    });
  }

  function generateTask(category = 'mixed_all') {
    switch (String(category || 'mixed_all').trim()) {
      case 'prism_cube': return genPrismCube();
      case 'pyramid_cone': return genPyramidCone();
      case 'cylinder_sphere': return genCylinderSphere();
      default: return pick([genPrismCube, genPyramidCone, genCylinderSphere])();
    }
  }

  function checkAnswer(task, ans) {
    if (!task) return false;
    const u = String(ans ?? '').trim().replace(/,/g, '.');
    return u !== '' && Number.isFinite(Number(u)) && Math.abs(Number(u) - Number(task.answer)) < 1e-6;
  }

  return {
    generateTask, checkAnswer,
    categories: [
      { id: 'mixed_all', title: 'Все тела' },
      { id: 'prism_cube', title: 'Куб и призма' },
      { id: 'pyramid_cone', title: 'Пирамида и конус' },
      { id: 'cylinder_sphere', title: 'Шар и подобие' }
    ]
  };
}));
