/**
 * phys_oge_task_7_trainer.js
 * ОГЭ по физике · Задание №7 (1 балл, базовый уровень, phys-oge.sdamgia.ru).
 * Механика: законы сохранения импульса и энергии, работа, мощность, КПД механизмов,
 * механические колебания (график x(t)) и волны (звук, эхо).
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) define([], factory);
  else if (typeof module === 'object' && module.exports) {
    const e = factory(); module.exports = e; if (root) root.PhysOgeTask7Trainer = e;
  } else root.PhysOgeTask7Trainer = factory();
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
    const step = Number.isInteger(answerNum) ? Math.max(1, Math.round(answerNum * 0.2)) : 0.5;
    for (const k of [1, 2, -1, 3, -2]) {
      if (dist.length >= 3) break;
      const v = Math.round((answerNum + k * step) * 100) / 100;
      if (v <= 0) continue;
      const s = fmt(v);
      if (!seen.has(s)) { seen.add(s); dist.push(s); }
    }
    const opts = shuffle([canonical, ...dist.slice(0, 3)]);
    return {
      id: `phys_oge7_${category}_${Date.now()}_${randInt(100, 999)}`,
      category,
      categoryName: `№7 · ${categoryName}`,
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

  // 1. Закон сохранения импульса (неупругий удар тележек)
  function genMomentum() {
    const m1 = pick([2, 3, 4, 6]);
    const m2 = pick([1, 2, 3, 4]);
    const u = pick([1, 2, 3, 4]);
    const v1 = (u * (m1 + m2)) / m1;
    if (!Number.isInteger(v1)) {
      // Pick clean pair directly
      const pairs = [
        { m1: 2, m2: 2, v1: 6, u: 3 },
        { m1: 3, m2: 3, v1: 8, u: 4 },
        { m1: 2, m2: 4, v1: 9, u: 3 },
        { m1: 4, m2: 2, v1: 6, u: 4 },
        { m1: 3, m2: 6, v1: 6, u: 2 },
        { m1: 5, m2: 5, v1: 10, u: 5 },
        { m1: 2, m2: 6, v1: 8, u: 2 },
        { m1: 4, m2: 4, v1: 10, u: 5 }
      ];
      return genMomentumPair(pick(pairs));
    }
    return genMomentumPair({ m1, m2, v1, u });
  }

  function genMomentumPair({ m1, m2, v1, u }) {
    const svgHtml = `<svg viewBox="0 0 360 115" width="100%" style="max-width:360px;display:block;margin:12px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;">
      <rect width="360" height="115" fill="#ffffff"/>
      <line x1="20" y1="92" x2="340" y2="92" stroke="#1e293b" stroke-width="2.2"/>
      <!-- Cart 1 -->
      <rect x="44" y="48" width="66" height="32" rx="4" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/>
      <circle cx="58" cy="85" r="6" fill="#475569"/><circle cx="96" cy="85" r="6" fill="#475569"/>
      <text x="77" y="69" text-anchor="middle" font-size="12" font-weight="700" fill="#1e3a8a">${m1} кг</text>
      <line x1="114" y1="64" x2="174" y2="64" stroke="#b7464e" stroke-width="2.6"/>
      <polygon points="176,64 166,59 166,69" fill="#b7464e"/>
      <text x="144" y="54" text-anchor="middle" font-size="12" font-weight="700" fill="#b7464e">v₁ = ${v1} м/с</text>
      <!-- Cart 2 -->
      <rect x="218" y="48" width="66" height="32" rx="4" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>
      <circle cx="232" cy="85" r="6" fill="#475569"/><circle cx="270" cy="85" r="6" fill="#475569"/>
      <text x="251" y="69" text-anchor="middle" font-size="12" font-weight="700" fill="#92400e">${m2} кг</text>
      <text x="251" y="38" text-anchor="middle" font-size="11" font-weight="700" fill="#64748b">v₂ = 0 (покоится)</text>
    </svg>`;
    return buildNumTask({
      category: 'conservation',
      categoryName: 'Закон сохранения импульса',
      prompt: `Тележка массой <strong>${m1} кг</strong> движется по гладким рельсам со скоростью <strong>${v1} м/с</strong> и сталкивается с неподвижной тележкой массой <strong>${m2} кг</strong>, сцепляясь с ней. Найдите скорость тележек после сцепки (в <strong>м/с</strong>).`,
      svgHtml,
      answerNum: u,
      unit: 'м/с',
      rawDistractors: [v1, Math.round(v1 / 2), u + 1, u * 2],
      hint: 'Закон сохранения импульса при абсолютно неупругом ударе: m₁·v₁ = (m₁ + m₂)·u.',
      steps: [
        `Импульс до сцепки: p₀ = m₁·v₁ = ${m1} · ${v1} = ${m1 * v1} кг·м/с.`,
        `Общая масса после сцепки: m₁ + m₂ = ${m1} + ${m2} = ${m1 + m2} кг.`,
        `Скорость после сцепки: u = p₀ / (m₁ + m₂) = ${m1 * v1} / ${m1 + m2} = ${u} м/с.`
      ]
    });
  }

  // 2. Закон сохранения механической энергии
  function genEnergy() {
    const v = pick([4, 6, 8, 10, 12, 14, 20]);
    const h = (v * v) / 20; // mgh = mv^2/2 => h = v^2/(2g)
    const m = pick([0.5, 1, 2, 3, 4]);
    const askHeight = Math.random() < 0.55;
    if (askHeight) {
      return buildNumTask({
        category: 'conservation',
        categoryName: 'Закон сохранения энергии',
        prompt: `Мяч массой <strong>${fmt(m)} кг</strong> бросили вертикально вверх с поверхности земли с начальной скоростью <strong>${v} м/с</strong>. На какую максимальную высоту (в <strong>м</strong>) поднимется мяч? Сопротивлением воздуха пренебречь, g = 10 м/с².`,
        answerNum: h,
        unit: 'м',
        rawDistractors: [v / 2, h * 2, Math.max(0.4, h / 2), v],
        hint: 'По закону сохранения энергии Eк = Eп: m·v²/2 = m·g·h ⇒ h = v² / (2g).',
        steps: [
          `Внизу вся энергия кинетическая: Eк = m·v²/2; в верхней точке — потенциальная: Eп = m·g·h.`,
          `Приравниваем и сокращаем массу m: v²/2 = g·h ⇒ h = v² / (2g).`,
          `h = ${v}² / (2 · 10) = ${v * v} / 20 = ${fmt(h)} м.`
        ]
      });
    }
    const Ek = Math.round((m * v * v) / 2 * 100) / 100;
    const hStart = h + pick([2, 3, 5]);
    const EpRem = Math.round(m * 10 * (hStart - h) * 100) / 100;
    return buildNumTask({
      category: 'conservation',
      categoryName: 'Закон сохранения энергии',
      prompt: `Камень массой <strong>${fmt(m)} кг</strong> свободно падает без начальной скорости с высоты <strong>${fmt(hStart)} м</strong>. Чему равна кинетическая энергия камня на высоте <strong>${fmt(hStart - h)} м</strong> над землёй (в <strong>Дж</strong>)? g = 10 м/с².`,
      answerNum: Ek,
      unit: 'Дж',
      rawDistractors: [EpRem, Math.round(m * 10 * hStart), Ek * 2, Math.max(1, Ek / 2)],
      hint: 'Убыль потенциальной энергии ΔEп = m·g·(H − h) полностью переходит в кинетическую энергию Eк.',
      steps: [
        `Начальная потенциальная энергия: E₀ = m·g·H = ${fmt(m)} · 10 · ${fmt(hStart)} = ${fmt(m * 10 * hStart)} Дж.`,
        `Потенциальная энергия на высоте ${fmt(hStart - h)} м: Eп = ${fmt(m)} · 10 · ${fmt(hStart - h)} = ${fmt(EpRem)} Дж.`,
        `Кинетическая энергия: Eк = E₀ − Eп = ${fmt(Ek)} Дж.`
      ]
    });
  }

  // 3. КПД наклонной плоскости
  function genEfficiency() {
    const combos = [
      { m: 4, h: 1.5, l: 4, F: 20, eta: 75 },
      { m: 6, h: 1, l: 3, F: 25, eta: 80 },
      { m: 5, h: 2, l: 5, F: 25, eta: 80 },
      { m: 3, h: 2, l: 5, F: 20, eta: 60 },
      { m: 8, h: 1.5, l: 4, F: 40, eta: 75 },
      { m: 9, h: 1, l: 3, F: 40, eta: 75 },
      { m: 6, h: 1.5, l: 5, F: 20, eta: 90 },
      { m: 7, h: 2, l: 4, F: 50, eta: 70 }
    ];
    const c = pick(combos);
    const Apol = Math.round(c.m * 10 * c.h);
    const Azat = Math.round(c.F * c.l);
    const svgHtml = `<svg viewBox="0 0 360 140" width="100%" style="max-width:360px;display:block;margin:12px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;">
      <rect width="360" height="140" fill="#ffffff"/>
      <polygon points="45,116 305,116 305,36" fill="#f1f5f9" stroke="#263f61" stroke-width="2.4"/>
      <rect x="148" y="54" width="38" height="24" rx="3" transform="rotate(-17 167 66)" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/>
      <line x1="184" y1="60" x2="232" y2="45" stroke="#b7464e" stroke-width="2.6"/>
      <polygon points="234,44 223,43 226,52" fill="#b7464e"/>
      <text x="210" y="38" font-size="11.5" font-weight="700" fill="#b7464e">F = ${c.F} Н</text>
      <text x="314" y="80" font-size="12" font-weight="700" fill="#059669">h = ${fmt(c.h)} м</text>
      <text x="165" y="103" text-anchor="middle" font-size="12" font-weight="700" fill="#263f61">l = ${c.l} м</text>
    </svg>`;

    return buildNumTask({
      category: 'work_power',
      categoryName: 'Работа, мощность и КПД',
      prompt: `Груз массой <strong>${c.m} кг</strong> равномерно втащили вверх по наклонной плоскости длиной <strong>l = ${c.l} м</strong> на высоту <strong>h = ${fmt(c.h)} м</strong>, прикладывая вдоль плоскости силу <strong>F = ${c.F} Н</strong>. Найдите КПД наклонной плоскости (в <strong>%</strong>, g = 10 м/с²).`,
      svgHtml,
      answerNum: c.eta,
      unit: '%',
      rawDistractors: [100 - c.eta, Math.min(95, c.eta + 10), Math.max(15, c.eta - 15), Math.round((c.h / c.l) * 100)],
      hint: 'КПД η = (Aполезн / Aзатр) · 100% = (m·g·h / (F·l)) · 100%.',
      steps: [
        `Полезная работа (подъём на высоту h): Aполезн = m·g·h = ${c.m} · 10 · ${fmt(c.h)} = ${Apol} Дж.`,
        `Затраченная работа силы F вдоль плоскости: Aзатр = F·l = ${c.F} · ${c.l} = ${Azat} Дж.`,
        `КПД: η = (${Apol} / ${Azat}) · 100% = ${c.eta}%.`
      ]
    });
  }

  // 4. График гармонических колебаний x(t)
  function genOscillationGraph() {
    const T = pick([0.4, 0.5, 1, 2, 4]);
    const A = pick([2, 3, 4, 5, 6]);
    const askMode = pick(['period', 'freq', 'path']);

    const maxT = 2 * T;
    const gx = t => 48 + (t / maxT) * 288;
    const gy = x => 92 - (x / (A + 1)) * 66;
    let pts = [];
    for (let i = 0; i <= 120; i++) {
      const t = (i / 120) * maxT;
      const x = A * Math.sin((2 * Math.PI * t) / T);
      pts.push(`${gx(t).toFixed(1)},${gy(x).toFixed(1)}`);
    }
    let ticks = '';
    for (let k = 1; k <= 4; k++) {
      const tv = (k * T) / 2;
      ticks += `<line x1="${gx(tv)}" y1="24" x2="${gx(tv)}" y2="160" stroke="#e2e8f0" stroke-width="1"/>`;
      ticks += `<text x="${gx(tv)}" y="176" text-anchor="middle" font-size="11" fill="#475569">${fmt(tv)}</text>`;
    }
    const svgHtml = `<svg viewBox="0 0 360 190" width="100%" style="max-width:380px;display:block;margin:12px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;">
      <rect width="360" height="190" fill="#ffffff"/>
      ${ticks}
      <line x1="48" y1="${gy(A)}" x2="340" y2="${gy(A)}" stroke="#e2e8f0" stroke-width="1" stroke-dasharray="4,3"/>
      <line x1="48" y1="${gy(-A)}" x2="340" y2="${gy(-A)}" stroke="#e2e8f0" stroke-width="1" stroke-dasharray="4,3"/>
      <line x1="48" y1="92" x2="344" y2="92" stroke="#1e293b" stroke-width="2"/>
      <line x1="48" y1="20" x2="48" y2="164" stroke="#1e293b" stroke-width="2"/>
      <text x="41" y="${gy(A) + 4}" text-anchor="end" font-size="11" font-weight="700" fill="#475569">${A}</text>
      <text x="41" y="${gy(-A) + 4}" text-anchor="end" font-size="11" font-weight="700" fill="#475569">−${A}</text>
      <text x="41" y="96" text-anchor="end" font-size="11" fill="#475569">0</text>
      <text x="344" y="84" text-anchor="end" font-size="11" font-weight="700" fill="#1e293b">t, с</text>
      <text x="54" y="22" font-size="11" font-weight="700" fill="#1e293b">x, см</text>
      <polyline points="${pts.join(' ')}" fill="none" stroke="#2563eb" stroke-width="2.8"/>
    </svg>`;

    if (askMode === 'period') {
      return buildNumTask({
        category: 'waves',
        categoryName: 'Колебания и волны',
        prompt: `На рисунке приведён график гармонических колебаний маятника. Определите <strong>период колебаний T</strong> (в <strong>с</strong>).`,
        svgHtml,
        answerNum: T,
        unit: 'с',
        rawDistractors: [T / 2, T * 2, A, T + 0.5],
        hint: 'Период T — время одного полного колебания (полная волна синусоиды).',
        steps: [
          `Одно полное колебание (от 0 через +${A}, 0, −${A} обратно к 0) завершается за время T = ${fmt(T)} с.`
        ]
      });
    }
    if (askMode === 'freq') {
      const nu = Math.round((1 / T) * 1000) / 1000;
      return buildNumTask({
        category: 'waves',
        categoryName: 'Колебания и волны',
        prompt: `По графику гармонических колебаний маятника определите <strong>частоту колебаний ν</strong> (в <strong>Гц</strong>).`,
        svgHtml,
        answerNum: nu,
        unit: 'Гц',
        rawDistractors: [T, nu * 2, nu / 2, A],
        hint: 'Сначала найдите период T одного полного колебания, затем вычислите ν = 1 / T.',
        steps: [
          `По графику период одного полного колебания T = ${fmt(T)} с.`,
          `Частота колебаний: ν = 1 / T = 1 / ${fmt(T)} = ${fmt(nu)} Гц.`
        ]
      });
    }
    const path1 = 4 * A;
    return buildNumTask({
      category: 'waves',
      categoryName: 'Колебания и волны',
      prompt: `По графику гармонических колебаний определите <strong>путь</strong>, который проходит маятник за время одного периода T = ${fmt(T)} с (в <strong>см</strong>).`,
      svgHtml,
      answerNum: path1,
      unit: 'см',
      rawDistractors: [A, 2 * A, 8 * A, path1 + A],
      hint: 'За один полный период маятник проходит расстояние, равное 4 амплитудам: S = 4A.',
      steps: [
        `По графику амплитуда колебаний A = ${A} см.`,
        `За 1 период тело проходит путь от 0 до +A, обратно к 0, к −A и обратно к 0: S = 4A = 4 · ${A} = ${path1} см.`
      ]
    });
  }

  // 5. Звуковые волны и эхо
  function genWaves() {
    if (Math.random() < 0.5) {
      const v = 340;
      const nu = pick([170, 340, 680, 85, 1700]);
      const lambda = v / nu;
      return buildNumTask({
        category: 'waves',
        categoryName: 'Колебания и волны',
        prompt: `Скорость звука в воздухе равна <strong>340 м/с</strong>. Определите длину звуковой волны (в <strong>м</strong>), испускаемой камертоном с частотой <strong>${nu} Гц</strong>.`,
        answerNum: lambda,
        unit: 'м',
        rawDistractors: [lambda * 2, lambda / 2, lambda * 10, nu / v],
        hint: 'Формула длины волны: λ = v / ν.',
        steps: [
          `Дано: v = 340 м/с, ν = ${nu} Гц.`,
          `λ = v / ν = 340 / ${nu} = ${fmt(lambda)} м.`
        ]
      });
    }
    const v = 340;
    const t = pick([0.5, 1, 1.5, 2, 3, 4]);
    const s = (v * t) / 2;
    return buildNumTask({
      category: 'waves',
      categoryName: 'Колебания и волны',
      prompt: `Турист крикнул перед отвесной скалой и услышал эхо через <strong>${fmt(t)} с</strong>. На каком расстоянии от скалы (в <strong>м</strong>) находится турист? Скорость звука в воздухе принять равной <strong>340 м/с</strong>.`,
      answerNum: s,
      unit: 'м',
      rawDistractors: [v * t, s / 2, s + 170, Math.max(10, s - 170)],
      hint: 'Звук проходит расстояние до скалы и обратно (2s), поэтому s = v · t / 2.',
      steps: [
        `За время t = ${fmt(t)} с звук прошёл путь туда и обратно: 2s = v · t = 340 · ${fmt(t)} = ${v * t} м.`,
        `Расстояние до скалы: s = ${v * t} / 2 = ${s} м.`
      ]
    });
  }

  // 6. Мощность двигателя / подъёмного крана
  function genPower() {
    const m = pick([200, 300, 400, 500, 600, 800, 1000]);
    const h = pick([6, 8, 9, 10, 12, 15]);
    const t = pick([10, 15, 20, 30]);
    // Ensure N in kW is exact (0.1 step or integer)
    const A = m * 10 * h;
    const N = A / t; // Watts
    if (!Number.isInteger(N / 100)) {
      return genEfficiency();
    }
    const Nkw = N / 1000;
    return buildNumTask({
      category: 'work_power',
      categoryName: 'Работа и мощность',
      prompt: `Подъёмный кран равномерно поднимает бетонную плиту массой <strong>${m} кг</strong> на высоту <strong>${h} м</strong> за <strong>${t} с</strong>. Какую полезную мощность развивает двигатель крана (в <strong>кВт</strong>, g = 10 м/с²)?`,
      answerNum: Nkw,
      unit: 'кВт',
      rawDistractors: [Nkw * 2, Nkw / 2, Nkw * 10, Nkw + 1],
      hint: 'N = A / t = (m · g · h) / t. Для перевода из Вт в кВт разделите на 1000.',
      steps: [
        `Работа по подъёму плиты: A = m·g·h = ${m} · 10 · ${h} = ${A} Дж.`,
        `Мощность: N = A / t = ${A} / ${t} = ${N} Вт = ${fmt(Nkw)} кВт.`
      ]
    });
  }

  function generateTask(category = 'mixed_all') {
    const cat = String(category || 'mixed_all').trim();
    if (cat === 'conservation') return Math.random() < 0.5 ? genMomentum() : genEnergy();
    if (cat === 'work_power') return Math.random() < 0.55 ? genEfficiency() : genPower();
    if (cat === 'waves') return Math.random() < 0.6 ? genOscillationGraph() : genWaves();
    return pick([genMomentum, genEnergy, genEfficiency, genOscillationGraph, genWaves, genPower])();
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
      { id: 'mixed_all', title: 'Все темы №7' },
      { id: 'conservation', title: 'Импульс и энергия' },
      { id: 'work_power', title: 'Работа, мощность, КПД' },
      { id: 'waves', title: 'Колебания и волны' }
    ]
  };
}));
