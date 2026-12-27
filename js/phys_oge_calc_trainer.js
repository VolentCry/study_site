/**
 * phys_oge_calc_trainer.js
 * Расчётные задачи ОГЭ по физике (Часть 1): механика, теплота, электричество, оптика.
 * С полным пошаговым разбором: Дано → СИ → Формула → Вычисление → Ответ.
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) define([], factory);
  else if (typeof module === 'object' && module.exports) {
    const e = factory(); module.exports = e; if (root) root.PhysOgeCalcTrainer = e;
  } else root.PhysOgeCalcTrainer = factory();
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

  function buildTask({ category, categoryName, prompt, answerNum, rawDistractors, hint, steps }) {
    const canonical = String(answerNum);
    const seen = new Set([canonical]);
    const dist = [];
    for (const d of rawDistractors) {
      if (!Number.isFinite(d) || d <= 0) continue;
      const s = String(d);
      if (!seen.has(s)) { seen.add(s); dist.push(s); }
      if (dist.length >= 3) break;
    }
    for (const delta of [1, 2, 5, 10, -1, -2]) {
      if (dist.length >= 3) break;
      const v = answerNum + delta;
      if (v <= 0) continue;
      const s = String(v);
      if (!seen.has(s)) { seen.add(s); dist.push(s); }
    }
    const opts = shuffle([canonical, ...dist.slice(0, 3)]);
    return {
      id: `physcalc_${category}_${Date.now()}_${randInt(100, 999)}`,
      category,
      categoryName,
      prompt,
      questionHtml: `<div style="font-size:1.05rem;line-height:1.6;">${prompt}</div>`,
      answer: canonical,
      displayAnswer: canonical,
      acceptedAnswers: [canonical],
      options: opts,
      correctOptionIndex: opts.indexOf(canonical),
      hint,
      solutionSteps: steps
    };
  }

  function genMechanics() {
    if (Math.random() < 0.5) {
      const m = randInt(2, 12);
      const a = randInt(2, 8);
      const F = m * a;
      return buildTask({
        category: 'mechanics',
        categoryName: 'Механика',
        prompt: `Тело массой <strong>${m} кг</strong> движется с ускорением <strong>${a} м/с²</strong>. Найдите модуль равнодействующей силы (в <strong>Н</strong>):`,
        answerNum: F,
        rawDistractors: [m + a, F * 2, Math.max(1, Math.round(F / 2))],
        hint: 'Второй закон Ньютона: F = m · a.',
        steps: [`Дано: m = ${m} кг, a = ${a} м/с².`, `СИ: не требуется.`, `Формула: F = m · a = ${m} · ${a} = ${F} Н.`]
      });
    }
    const v = randInt(4, 20);
    const t = randInt(3, 12);
    const s = v * t;
    return buildTask({
      category: 'mechanics',
      categoryName: 'Механика',
      prompt: `Автомобиль едет равномерно со скоростью <strong>${v} м/с</strong>. Какой путь (в <strong>м</strong>) он пройдёт за <strong>${t} с</strong>?`,
      answerNum: s,
      rawDistractors: [v + t, s + v, Math.max(1, s - v)],
      hint: 'Формула пути при равномерном движении: s = v · t.',
      steps: [`Дано: v = ${v} м/с, t = ${t} с.`, `СИ: всё в системе СИ.`, `Формула: s = v · t = ${v} · ${t} = ${s} м.`]
    });
  }

  function genThermal() {
    const mat = pick([
      { name: 'воды', c: 4200 },
      { name: 'алюминия', c: 920 },
      { name: 'железа', c: 460 },
      { name: 'меди', c: 400 }
    ]);
    const m = pick([1, 2, 3, 5]);
    const dt = pick([5, 10, 20]);
    const Qkj = Math.round((mat.c * m * dt) / 1000);
    // Используем точное целое Q в кДж: подбираем c=400/4200
    const mExact = mat.c === 4200 ? 1 : (mat.c === 400 ? 5 : 5);
    const dtExact = mat.c === 4200 ? pick([10, 20]) : (mat.c === 400 ? pick([5, 10, 20]) : pick([10, 20]));
    const Q = (mat.c * mExact * dtExact) / 1000;
    return buildTask({
      category: 'thermal',
      categoryName: 'Тепловые явления',
      prompt: `Какое количество теплоты (в <strong>кДж</strong>) требуется, чтобы нагреть <strong>${mExact} кг ${mat.name}</strong> (удельная теплоёмкость c = ${mat.c} Дж/(кг·°C)) на <strong>${dtExact} °C</strong>?`,
      answerNum: Q,
      rawDistractors: [Q * 2, Math.max(1, Math.round(Q / 2)), Q + dtExact],
      hint: 'Q = c · m · Δt (не забудьте разделить на 1000 для перевода в кДж!).',
      steps: [
        `Дано: c = ${mat.c} Дж/(кг·°C), m = ${mExact} кг, Δt = ${dtExact} °C.`,
        `Формула: Q = c · m · Δt = ${mat.c} · ${mExact} · ${dtExact} = ${mat.c * mExact * dtExact} Дж.`,
        `Переведём в кДж: Q = ${Q} кДж.`
      ]
    });
  }

  function genElectric() {
    if (Math.random() < 0.5) {
      const I = randInt(2, 6);
      const R = pick([3, 4, 5, 6, 8, 10, 12]);
      const U = I * R;
      return buildTask({
        category: 'electric',
        categoryName: 'Электричество',
        prompt: `Найдите силу тока (в <strong>А</strong>) в резисторе сопротивлением <strong>${R} Ом</strong> при напряжении <strong>${U} В</strong>:`,
        answerNum: I,
        rawDistractors: [I + 1, Math.max(1, I - 1), U + R],
        hint: 'Закон Ома для участка цепи: I = U / R.',
        steps: [`Дано: U = ${U} В, R = ${R} Ом.`, `Формула: I = U / R = ${U} / ${R} = ${I} А.`]
      });
    }
    const U = pick([12, 24, 36, 110, 220]);
    const I = randInt(2, 5);
    const P = U * I;
    return buildTask({
      category: 'electric',
      categoryName: 'Электричество',
      prompt: `Лампа работает при напряжении <strong>${U} В</strong> и силе тока <strong>${I} А</strong>. Найдите её электрическую мощность (в <strong>Вт</strong>):`,
      answerNum: P,
      rawDistractors: [P + U, Math.round(U / I), U + I],
      hint: 'Мощность постоянного тока: P = U · I.',
      steps: [`Дано: U = ${U} В, I = ${I} А.`, `Формула: P = U · I = ${U} · ${I} = ${P} Вт.`]
    });
  }

  function genOptics() {
    const D = pick([2, 4, 5, 10]);
    const Fcm = Math.round(100 / D);
    return buildTask({
      category: 'optics',
      categoryName: 'Оптика',
      prompt: `Оптическая сила собирающей линзы равна <strong>${D} дптр</strong>. Найдите фокусное расстояние линзы в <strong>см</strong>:`,
      answerNum: Fcm,
      rawDistractors: [D * 10, Math.round(Fcm / 2), Fcm + 10],
      hint: 'D = 1 / F (где F в метрах), затем умножьте метры на 100 для перевода в см.',
      steps: [
        `Дано: D = ${D} дптр.`,
        `F = 1 / D = 1 / ${D} = ${(1 / D).toFixed(2)} м.`,
        `В сантиметрах: F = ${Fcm} см.`
      ]
    });
  }

  function generateTask(category = 'mixed_all') {
    switch (String(category || 'mixed_all').trim()) {
      case 'mechanics': return genMechanics();
      case 'thermal': return genThermal();
      case 'electric': return genElectric();
      case 'optics': return genOptics();
      default: return pick([genMechanics, genThermal, genElectric, genOptics])();
    }
  }

  function checkAnswer(task, ans) {
    if (!task) return false;
    const u = String(ans ?? '').trim().replace(/,/g, '.');
    return u !== '' && Number.isFinite(Number(u)) && Math.abs(Number(u) - Number(task.answer)) < 1e-6;
  }

  return {
    generateTask,
    checkAnswer,
    categories: [
      { id: 'mixed_all', title: 'Все разделы' },
      { id: 'mechanics', title: 'Механика' },
      { id: 'thermal', title: 'Теплота' },
      { id: 'electric', title: 'Электричество' },
      { id: 'optics', title: 'Оптика' }
    ]
  };
}));
