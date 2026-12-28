/**
 * phys_oge_task_10_trainer.js
 * ОГЭ по физике · Задание №10 (1 балл, базовый уровень, phys-oge.sdamgia.ru).
 * Оптика и электромагнитные явления: закон отражения света, плоское зеркало,
 * собирающая линза (D = 1/F, построение и фокус), электромагнитные волны (λ = c/ν),
 * сила Ампера (F = B·I·l) и электрический заряд (q = I·t).
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) define([], factory);
  else if (typeof module === 'object' && module.exports) {
    const e = factory(); module.exports = e; if (root) root.PhysOgeTask10Trainer = e;
  } else root.PhysOgeTask10Trainer = factory();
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
  const fmt = n => String(Math.round(n * 1000) / 1000).replace('.', ',');

  function buildNumTask({ category, categoryName, prompt, svgHtml, answerNum, unit, rawDistractors, hint, steps }) {
    const canonical = fmt(answerNum);
    const dotCanon = String(Math.round(answerNum * 1000) / 1000);
    const seen = new Set([canonical]);
    const dist = [];
    for (const d of rawDistractors) {
      if (!Number.isFinite(d) || d <= 0) continue;
      const s = fmt(d);
      if (!seen.has(s)) { seen.add(s); dist.push(s); }
      if (dist.length >= 3) break;
    }
    const step = Number.isInteger(answerNum) ? Math.max(1, Math.round(answerNum * 0.25)) : 0.5;
    for (const k of [1, 2, -1, 3, -2]) {
      if (dist.length >= 3) break;
      const v = Math.round((answerNum + k * step) * 100) / 100;
      if (v <= 0) continue;
      const s = fmt(v);
      if (!seen.has(s)) { seen.add(s); dist.push(s); }
    }
    const opts = shuffle([canonical, ...dist.slice(0, 3)]);
    return {
      id: `phys_oge10_${category}_${Date.now()}_${randInt(100, 999)}`,
      category,
      categoryName: `№10 · ${categoryName}`,
      prompt,
      questionHtml: `<div style="font-size:1.02rem;line-height:1.6;">${prompt}${svgHtml || ''}</div>`,
      svgHtml: svgHtml || '',
      answer: canonical,
      displayAnswer: unit ? `${canonical} ${unit}` : canonical,
      acceptedAnswers: canonical === dotCanon ? [canonical] : [canonical, dotCanon],
      options: opts,
      correctOptionIndex: opts.indexOf(canonical),
      hint,
      solutionSteps: steps
    };
  }

  // 1. Закон отражения света (с SVG-чертежом)
  function genReflection() {
    const alpha = pick([20, 25, 30, 35, 40, 50, 55, 60, 65]);
    const glide = 90 - alpha; // угол между лучом и зеркалом
    const askBetween = Math.random() < 0.5;
    const rad = (alpha * Math.PI) / 180;
    const L = 95;
    const ox = 180, oy = 118;
    const x1 = ox - L * Math.sin(rad), y1 = oy - L * Math.cos(rad);
    const x2 = ox + L * Math.sin(rad), y2 = oy - L * Math.cos(rad);

    const svgHtml = `<svg viewBox="0 0 360 148" width="100%" style="max-width:360px;display:block;margin:12px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;">
      <rect width="360" height="148" fill="#ffffff"/>
      <line x1="35" y1="${oy}" x2="325" y2="${oy}" stroke="#1e293b" stroke-width="3"/>
      <line x1="${ox}" y1="18" x2="${ox}" y2="${oy}" stroke="#64748b" stroke-width="1.6" stroke-dasharray="5,4"/>
      <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${ox}" y2="${oy}" stroke="#2563eb" stroke-width="2.6"/>
      <line x1="${ox}" y1="${oy}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#b7464e" stroke-width="2.6"/>
      <text x="${(x1 + ox) / 2 - 26}" y="${(y1 + oy) / 2}" font-size="11" font-weight="700" fill="#2563eb">падающий</text>
      <text x="${(x2 + ox) / 2 + 8}" y="${(y2 + oy) / 2}" font-size="11" font-weight="700" fill="#b7464e">отражённый</text>
      <text x="${ox + 6}" y="30" font-size="11" font-weight="700" fill="#64748b">нормаль</text>
      <text x="180" y="138" text-anchor="middle" font-size="11.5" font-weight="700" fill="#1e293b">Плоское зеркало</text>
    </svg>`;

    if (askBetween) {
      return buildNumTask({
        category: 'optics',
        categoryName: 'Оптика · отражение света',
        prompt: `Луч света падает на плоское зеркало под углом <strong>${glide}°</strong> к поверхности зеркала. Чему равен угол между падающим и отражённым лучами (в <strong>градусах</strong>)?`,
        svgHtml,
        answerNum: 2 * alpha,
        unit: '°',
        rawDistractors: [alpha, glide, 2 * glide, 90],
        hint: 'Угол падения α отсчитывается от перпендикуляра (нормали): α = 90° − φ. Угол между лучами равен 2α.',
        steps: [
          `Угол падения (между лучом и нормалью): α = 90° − ${glide}° = ${alpha}°.`,
          `По закону отражения угол отражения β = α = ${alpha}°.`,
          `Угол между падающим и отражённым лучами: α + β = ${alpha}° + ${alpha}° = ${2 * alpha}°.`
        ]
      });
    }
    return buildNumTask({
      category: 'optics',
      categoryName: 'Оптика · отражение света',
      prompt: `Угол между падающим на плоское зеркало лучом и отражённым лучом равен <strong>${2 * alpha}°</strong>. Чему равен угол между отражённым лучом и поверхностью зеркала (в <strong>градусах</strong>)?`,
      svgHtml,
      answerNum: glide,
      unit: '°',
      rawDistractors: [alpha, 2 * alpha, Math.max(5, 180 - 2 * alpha), 90],
      hint: 'Угол отражения β равен половине угла между лучами, а угол с зеркалом равен 90° − β.',
      steps: [
        `Так как α = β, угол отражения β = ${2 * alpha}° / 2 = ${alpha}°.`,
        `Угол с поверхностью зеркала: φ = 90° − ${alpha}° = ${glide}°.`
      ]
    });
  }

  // 2. Плоское зеркало: расстояние между предметом и изображением
  function genMirrorDist() {
    const d1 = pick([1.2, 1.5, 2, 2.5, 3, 4]);
    const shift = pick([0.5, 1, 1.5]);
    const closer = Math.random() < 0.5 && d1 > shift + 0.4;
    const d2 = closer ? Math.round((d1 - shift) * 10) / 10 : Math.round((d1 + shift) * 10) / 10;
    const total = Math.round(2 * d2 * 10) / 10;
    const verb = closer ? 'приблизился к зеркалу' : 'отошёл от зеркала';
    return buildNumTask({
      category: 'optics',
      categoryName: 'Оптика · плоское зеркало',
      prompt: `Ученик стоял на расстоянии <strong>${fmt(d1)} м</strong> от вертикального плоского зеркала, а затем ${verb} на <strong>${fmt(shift)} м</strong>. Каким стало расстояние между учеником и его изображением в зеркале (в <strong>м</strong>)?`,
      answerNum: total,
      unit: 'м',
      rawDistractors: [d2, Math.round(2 * d1 * 10) / 10, Math.round((2 * d1 + (closer ? -shift : shift)) * 10) / 10, total + 1],
      hint: 'Изображение в плоском зеркале всегда находится на таком же расстоянии за зеркалом, на каком предмет перед ним: L = 2d.',
      steps: [
        `Новое расстояние от ученика до зеркала: d₂ = ${fmt(d1)} ${closer ? '−' : '+'} ${fmt(shift)} = ${fmt(d2)} м.`,
        `Изображение находится симметрично за зеркалом на расстоянии ${fmt(d2)} м.`,
        `Расстояние между учеником и изображением: L = 2 · ${fmt(d2)} = ${fmt(total)} м.`
      ]
    });
  }

  // 3. Собирающая линза: D = 1/F и формула тонкой линзы
  function genLens() {
    if (Math.random() < 0.55) {
      const Fcm = pick([10, 20, 25, 40, 50]);
      const D = 100 / Fcm;
      return buildNumTask({
        category: 'optics',
        categoryName: 'Оптика · линзы',
        prompt: `Фокусное расстояние тонкой собирающей линзы равно <strong>${Fcm} см</strong>. Определите оптическую силу этой линзы (в <strong>дптр</strong>).`,
        answerNum: D,
        unit: 'дптр',
        rawDistractors: [D * 2, D / 2, Fcm / 10, 100 / (Fcm * 2)],
        hint: 'D = 1 / F, где фокусное расстояние F обязательно подставляется в метрах!',
        steps: [
          `Переведём фокусное расстояние в метры: F = ${Fcm} см = ${fmt(Fcm / 100)} м.`,
          `Оптическая сила: D = 1 / F = 1 / ${fmt(Fcm / 100)} = ${fmt(D)} дптр.`
        ]
      });
    }
    // Формула тонкой линзы: 1/F = 1/d + 1/f => чистые целые тройки (F, d, f)
    const triples = [
      { F: 10, d: 15, f: 30 },
      { F: 12, d: 20, f: 30 },
      { F: 15, d: 20, f: 60 },
      { F: 20, d: 30, f: 60 },
      { F: 10, d: 20, f: 20 },
      { F: 15, d: 30, f: 30 },
      { F: 12, d: 18, f: 36 }
    ];
    const t = pick(triples);
    return buildNumTask({
      category: 'optics',
      categoryName: 'Оптика · формула тонкой линзы',
      prompt: `Предмет расположен на расстоянии <strong>d = ${t.d} см</strong> от собирающей линзы с фокусным расстоянием <strong>F = ${t.F} см</strong>. На каком расстоянии от линзы (в <strong>см</strong>) получится его чёткое изображение на экране?`,
      answerNum: t.f,
      unit: 'см',
      rawDistractors: [t.d, t.F, t.d + t.F, Math.max(5, t.f - 10)],
      hint: 'Формула тонкой линзы: 1/F = 1/d + 1/f ⇒ f = (d · F) / (d − F).',
      steps: [
        `Из формулы тонкой линзы 1/f = 1/F − 1/d = (d − F) / (d · F).`,
        `f = (d · F) / (d − F) = (${t.d} · ${t.F}) / (${t.d} − ${t.F}) = ${t.d * t.F} / ${t.d - t.F} = ${t.f} см.`
      ]
    });
  }

  // 4. Электромагнитные волны (λ = c / ν)
  function genEmWave() {
    const sets = [
      { freqMhz: 100, lambda: 3 },
      { freqMhz: 150, lambda: 2 },
      { freqMhz: 75, lambda: 4 },
      { freqMhz: 60, lambda: 5 },
      { freqMhz: 50, lambda: 6 },
      { freqMhz: 30, lambda: 10 },
      { freqMhz: 20, lambda: 15 },
      { freqMhz: 15, lambda: 20 }
    ];
    const s = pick(sets);
    return buildNumTask({
      category: 'em_waves',
      categoryName: 'Электромагнитные волны',
      prompt: `Радиостанция ведёт передачу на частоте <strong>${s.freqMhz} МГц</strong>. Определите длину электромагнитной волны (в <strong>м</strong>). Скорость света в вакууме c = 3·10⁸ м/с.`,
      answerNum: s.lambda,
      unit: 'м',
      rawDistractors: [s.lambda * 2, s.lambda / 2, s.lambda * 10, s.freqMhz / 10],
      hint: 'λ = c / ν. Помните: 1 МГц = 10⁶ Гц, поэтому 3·10⁸ / (ν_МГц · 10⁶) = 300 / ν_МГц.',
      steps: [
        `Переводим частоту в Гц: ν = ${s.freqMhz} МГц = ${s.freqMhz} · 10⁶ Гц.`,
        `Длина волны: λ = c / ν = (3 · 10⁸) / (${s.freqMhz} · 10⁶) = 300 / ${s.freqMhz} = ${s.lambda} м.`
      ]
    });
  }

  // 5. Сила Ампера (F = B · I · l)
  function genAmpere() {
    const B = pick([0.2, 0.4, 0.5, 0.8, 1.0]);
    const I = pick([2, 4, 5, 10]);
    const lCm = pick([20, 25, 40, 50]);
    const lM = lCm / 100;
    const F = Math.round(B * I * lM * 1000) / 1000;
    return buildNumTask({
      category: 'magnetism',
      categoryName: 'Магнитное поле · сила Ампера',
      prompt: `Прямой проводник длиной <strong>${lCm} см</strong>, по которому течёт ток <strong>${I} А</strong>, находится в однородном магнитном поле с индукцией <strong>B = ${fmt(B)} Тл</strong> перпендикулярно линиям магнитной индукции. Найдите модуль силы Ампера (в <strong>Н</strong>).`,
      answerNum: F,
      unit: 'Н',
      rawDistractors: [F * 2, F * 10, F / 2, B * I],
      hint: 'При перпендикулярном расположении sin 90° = 1, поэтому F = B · I · l. Переведите см в метры!',
      steps: [
        `Дано: B = ${fmt(B)} Тл, I = ${I} А, l = ${lCm} см = ${fmt(lM)} м.`,
        `Сила Ампера: F = B · I · l = ${fmt(B)} · ${I} · ${fmt(lM)} = ${fmt(F)} Н.`
      ]
    });
  }

  // 6. Электрический заряд через сечение проводника (q = I · t)
  function genCharge() {
    const I = pick([0.5, 1.5, 2, 2.5, 3, 4]);
    const tMin = pick([1, 2, 3, 4, 5]);
    const q = Math.round(I * tMin * 60 * 100) / 100;
    return buildNumTask({
      category: 'magnetism',
      categoryName: 'Электрический заряд и ток',
      prompt: `По проводнику течёт постоянный электрический ток силой <strong>${fmt(I)} А</strong>. Какой электрический заряд (в <strong>Кл</strong>) пройдёт через поперечное сечение проводника за <strong>${tMin} мин</strong>?`,
      answerNum: q,
      unit: 'Кл',
      rawDistractors: [I * tMin, q * 2, q / 2, q + 60],
      hint: 'Заряд q = I · t. Не забудьте перевести минуты в секунды!',
      steps: [
        `Время в секундах: t = ${tMin} мин = ${tMin * 60} с.`,
        `Заряд: q = I · t = ${fmt(I)} · ${tMin * 60} = ${fmt(q)} Кл.`
      ]
    });
  }

  function generateTask(category = 'mixed_all') {
    const cat = String(category || 'mixed_all').trim();
    if (cat === 'optics') return pick([genReflection, genMirrorDist, genLens])();
    if (cat === 'em_waves') return genEmWave();
    if (cat === 'magnetism') return Math.random() < 0.55 ? genAmpere() : genCharge();
    return pick([genReflection, genMirrorDist, genLens, genEmWave, genAmpere, genCharge])();
  }

  function checkAnswer(task, userAns) {
    if (!task) return false;
    const u = String(userAns ?? '').trim().replace(/,/g, '.');
    const a = String(task.answer).replace(/,/g, '.');
    return u !== '' && Number.isFinite(Number(u)) && Math.abs(Number(u) - Number(a)) < 1e-4;
  }

  return {
    generateTask,
    checkAnswer,
    prototypesCount: 6,
    categories: [
      { id: 'mixed_all', title: 'Все темы №10' },
      { id: 'optics', title: 'Отражение, зеркала и линзы' },
      { id: 'em_waves', title: 'Электромагнитные волны' },
      { id: 'magnetism', title: 'Магнитное поле и заряд' }
    ]
  };
}));
