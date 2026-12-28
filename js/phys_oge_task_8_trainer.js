/**
 * phys_oge_task_8_trainer.js
 * ОГЭ по физике · Задание №8 (1 балл, базовый уровень, phys-oge.sdamgia.ru).
 * Тепловые явления: нагревание/охлаждение (график t(Q)), плавление/кристаллизация,
 * парообразование, сгорание топлива + КПД, уравнение теплового баланса, влажность воздуха.
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) define([], factory);
  else if (typeof module === 'object' && module.exports) {
    const e = factory(); module.exports = e; if (root) root.PhysOgeTask8Trainer = e;
  } else root.PhysOgeTask8Trainer = factory();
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
      id: `phys_oge8_${category}_${Date.now()}_${randInt(100, 999)}`,
      category,
      categoryName: `№8 · ${categoryName}`,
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

  // 1. График нагревания t(Q): найти удельную теплоёмкость c
  function genHeatGraph() {
    const mats = [
      { c: 400, m: 2, dt: 50, Qkj: 40 },
      { c: 460, m: 2, dt: 50, Qkj: 46 },
      { c: 500, m: 4, dt: 25, Qkj: 50 },
      { c: 920, m: 2, dt: 25, Qkj: 46 },
      { c: 900, m: 2, dt: 40, Qkj: 72 },
      { c: 400, m: 5, dt: 30, Qkj: 60 },
      { c: 380, m: 5, dt: 40, Qkj: 76 }
    ];
    const p = pick(mats);
    const t0 = 20;
    const t1 = t0 + p.dt;
    const svgHtml = `<svg viewBox="0 0 360 175" width="100%" style="max-width:380px;display:block;margin:12px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;">
      <rect width="360" height="175" fill="#ffffff"/>
      <line x1="54" y1="142" x2="338" y2="142" stroke="#1e293b" stroke-width="2"/>
      <line x1="54" y1="142" x2="54" y2="18" stroke="#1e293b" stroke-width="2"/>
      <line x1="54" y1="112" x2="310" y2="112" stroke="#e2e8f0" stroke-width="1" stroke-dasharray="4,3"/>
      <line x1="54" y1="42" x2="290" y2="42" stroke="#e2e8f0" stroke-width="1" stroke-dasharray="4,3"/>
      <line x1="290" y1="42" x2="290" y2="142" stroke="#e2e8f0" stroke-width="1" stroke-dasharray="4,3"/>
      <line x1="54" y1="112" x2="290" y2="42" stroke="#b7464e" stroke-width="3"/>
      <circle cx="54" cy="112" r="4" fill="#263f61"/>
      <circle cx="290" cy="42" r="4" fill="#263f61"/>
      <text x="46" y="116" text-anchor="end" font-size="11" font-weight="700" fill="#475569">${t0}</text>
      <text x="46" y="46" text-anchor="end" font-size="11" font-weight="700" fill="#475569">${t1}</text>
      <text x="54" y="158" text-anchor="middle" font-size="11" fill="#475569">0</text>
      <text x="290" y="158" text-anchor="middle" font-size="11" font-weight="700" fill="#475569">${p.Qkj}</text>
      <text x="338" y="135" text-anchor="end" font-size="11" font-weight="700" fill="#1e293b">Q, кДж</text>
      <text x="60" y="22" font-size="11" font-weight="700" fill="#1e293b">t, °C</text>
    </svg>`;

    return buildNumTask({
      category: 'heating',
      categoryName: 'Нагревание и график t(Q)',
      prompt: `На рисунке приведён график зависимости температуры металлического цилиндра массой <strong>${p.m} кг</strong> от полученного им количества теплоты Q. Определите удельную теплоёмкость металла (в <strong>Дж/(кг·°C)</strong>).`,
      svgHtml,
      answerNum: p.c,
      unit: 'Дж/(кг·°C)',
      rawDistractors: [p.c * 2, Math.round(p.c / 2), p.c + 100, Math.round((p.Qkj * 1000) / (p.m * t1))],
      hint: 'Из формулы Q = c·m·(t₂ − t₁) выразите c = Q / (m · Δt). Не забудьте перевести кДж в Дж!',
      steps: [
        `По графику: при получении Q = ${p.Qkj} кДж = ${p.Qkj * 1000} Дж температура выросла от ${t0} °C до ${t1} °C (Δt = ${p.dt} °C).`,
        `Формула: c = Q / (m · Δt) = ${p.Qkj * 1000} / (${p.m} · ${p.dt}) = ${p.c} Дж/(кг·°C).`
      ]
    });
  }

  // 2. Плавление и график фазового перехода
  function genMelting() {
    const cases = [
      { sub: 'льда', tm: 0, t0: -10, c: 2100, lam: 330000, m: 2 },
      { sub: 'льда', tm: 0, t0: -20, c: 2100, lam: 330000, m: 1 },
      { sub: 'свинца', tm: 327, t0: 227, c: 140, lam: 25000, m: 2 },
      { sub: 'олова', tm: 232, t0: 132, c: 230, lam: 59000, m: 1 },
      { sub: 'алюминия', tm: 660, t0: 560, c: 920, lam: 390000, m: 1 }
    ];
    const item = pick(cases);
    const Q1 = item.c * item.m * (item.tm - item.t0);
    const Q2 = item.lam * item.m;
    const Qkj = (Q1 + Q2) / 1000;

    const svgHtml = `<svg viewBox="0 0 350 140" width="100%" style="max-width:350px;display:block;margin:12px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;">
      <rect width="350" height="140" fill="#ffffff"/>
      <line x1="48" y1="115" x2="325" y2="115" stroke="#1e293b" stroke-width="2"/>
      <line x1="48" y1="115" x2="48" y2="16" stroke="#1e293b" stroke-width="2"/>
      <polyline points="48,100 135,52 295,52" fill="none" stroke="#2563eb" stroke-width="3"/>
      <circle cx="48" cy="100" r="3.5" fill="#b7464e"/>
      <circle cx="135" cy="52" r="3.5" fill="#b7464e"/>
      <circle cx="295" cy="52" r="3.5" fill="#b7464e"/>
      <text x="42" y="104" text-anchor="end" font-size="11" font-weight="700" fill="#475569">${item.t0}°</text>
      <text x="42" y="56" text-anchor="end" font-size="11" font-weight="700" fill="#475569">${item.tm}°</text>
      <text x="90" y="96" font-size="11" font-weight="700" fill="#263f61">нагрев</text>
      <text x="215" y="44" text-anchor="middle" font-size="11" font-weight="700" fill="#b7464e">плавление</text>
      <text x="322" y="130" text-anchor="end" font-size="11" font-weight="700" fill="#1e293b">Q</text>
      <text x="55" y="22" font-size="11" font-weight="700" fill="#1e293b">t, °C</text>
    </svg>`;

    return buildNumTask({
      category: 'phase',
      categoryName: 'Плавление и фазовые переходы',
      prompt: `Какое количество теплоты (в <strong>кДж</strong>) необходимо, чтобы нагреть <strong>${item.m} кг ${item.sub}</strong> от <strong>${item.t0} °C</strong> до температуры плавления <strong>${item.tm} °C</strong> и полностью расплавить? (c = ${item.c} Дж/(кг·°C), λ = ${item.lam / 1000} кДж/кг).`,
      svgHtml,
      answerNum: Qkj,
      unit: 'кДж',
      rawDistractors: [Q2 / 1000, Q1 / 1000, Qkj + 50, Math.max(10, Qkj - 40)],
      hint: 'Сложите теплоту нагревания Q₁ = c·m·Δt и теплоту плавления Q₂ = λ·m.',
      steps: [
        `Нагревание до температуры плавления: Q₁ = c·m·Δt = ${item.c} · ${item.m} · (${item.tm} − (${item.t0})) = ${Q1} Дж = ${fmt(Q1 / 1000)} кДж.`,
        `Полное плавление: Q₂ = λ·m = ${item.lam / 1000} · ${item.m} = ${fmt(Q2 / 1000)} кДж.`,
        `Итого: Q = Q₁ + Q₂ = ${fmt(Q1 / 1000)} + ${fmt(Q2 / 1000)} = ${fmt(Qkj)} кДж.`
      ]
    });
  }

  // 3. Тепловой баланс (смешивание горячей и холодной воды)
  function genBalance() {
    const sets = [
      { m1: 2, t1: 20, m2: 2, t2: 80, t: 50 },
      { m1: 3, t1: 20, m2: 1, t2: 60, t: 30 },
      { m1: 1, t1: 10, m2: 3, t2: 50, t: 40 },
      { m1: 4, t1: 15, m2: 1, t2: 65, t: 25 },
      { m1: 2, t1: 10, m2: 3, t2: 60, t: 40 },
      { m1: 3, t1: 25, m2: 2, t2: 75, t: 45 },
      { m1: 1, t1: 20, m2: 4, t2: 70, t: 60 }
    ];
    const s = pick(sets);
    return buildNumTask({
      category: 'balance',
      categoryName: 'Уравнение теплового баланса',
      prompt: `В калориметр налили <strong>${s.m1} кг</strong> холодной воды при температуре <strong>${s.t1} °C</strong> и добавили <strong>${s.m2} кг</strong> горячей воды при температуре <strong>${s.t2} °C</strong>. Потерями тепла пренебречь. Найдите установившуюся температуру воды (в <strong>°C</strong>).`,
      answerNum: s.t,
      unit: '°C',
      rawDistractors: [Math.round((s.t1 + s.t2) / 2), s.t + 5, Math.max(s.t1 + 1, s.t - 5), s.t + 10],
      hint: 'Теплота, полученная холодной водой, равна теплоте, отданной горячей: c·m₁·(t − t₁) = c·m₂·(t₂ − t).',
      steps: [
        `Сокращаем удельную теплоёмкость воды c: m₁·(t − t₁) = m₂·(t₂ − t).`,
        `Отсюда t = (m₁·t₁ + m₂·t₂) / (m₁ + m₂) = (${s.m1}·${s.t1} + ${s.m2}·${s.t2}) / (${s.m1} + ${s.m2}).`,
        `t = (${s.m1 * s.t1} + ${s.m2 * s.t2}) / ${s.m1 + s.m2} = ${s.t} °C.`
      ]
    });
  }

  // 4. Сгорание топлива и КПД нагревателя
  function genFuelEfficiency() {
    const sets = [
      { mW: 2, dt: 50, q: 42, mF_g: 25, eta: 40 }, // Qpol = 4200*2*50 = 420 kJ; Qzat = 42e6*0.025 = 1050 kJ; 420/1050 = 40%
      { mW: 3, dt: 50, q: 42, mF_g: 30, eta: 50 }, // 630 / 1260 = 50%
      { mW: 1, dt: 60, q: 42, mF_g: 20, eta: 30 }, // 252 / 840 = 30%
      { mW: 2, dt: 75, q: 42, mF_g: 25, eta: 60 }, // 630 / 1050 = 60%
      { mW: 4, dt: 25, q: 42, mF_g: 20, eta: 50 }, // 420 / 840 = 50%
      { mW: 5, dt: 40, q: 42, mF_g: 50, eta: 40 }  // 840 / 2100 = 40%
    ];
    const s = pick(sets);
    const QpolKj = (4200 * s.mW * s.dt) / 1000;
    const QzatKj = s.q * s.mF_g; // MJ/kg * g = kJ
    return buildNumTask({
      category: 'fuel',
      categoryName: 'Сгорание топлива и КПД',
      prompt: `На газовой горелке нагрели <strong>${s.mW} кг</strong> воды (c = 4200 Дж/(кг·°C)) на <strong>${s.dt} °C</strong>, спалив при этом <strong>${s.mF_g} г</strong> газа с удельной теплотой сгорания <strong>q = ${s.q} МДж/кг</strong>. Найдите КПД горелки (в <strong>%</strong>).`,
      answerNum: s.eta,
      unit: '%',
      rawDistractors: [100 - s.eta, s.eta + 15, Math.max(10, s.eta - 15), Math.min(90, s.eta * 2)],
      hint: 'η = (Qводы / Qтоплива) · 100% = (c·mв·Δt / (q·mт)) · 100%.',
      steps: [
        `Полезное тепло на нагрев воды: Qполезн = 4200 · ${s.mW} · ${s.dt} = ${QpolKj * 1000} Дж = ${QpolKj} кДж.`,
        `Теплота сгорания топлива: Qзатр = ${s.q} · 10⁶ · ${fmt(s.mF_g / 1000)} = ${QzatKj} кДж.`,
        `КПД: η = (${QpolKj} / ${QzatKj}) · 100% = ${s.eta}%.`
      ]
    });
  }

  // 5. Парообразование / конденсация
  function genVapor() {
    const mGr = pick([100, 200, 250, 400, 500, 800, 1000]);
    const L = 2300; // кДж/кг (2,3·10^6 Дж/кг)
    const Qkj = (L * mGr) / 1000;
    return buildNumTask({
      category: 'phase',
      categoryName: 'Парообразование и конденсация',
      prompt: `Какое количество теплоты (в <strong>кДж</strong>) выделится при полной конденсации <strong>${mGr} г</strong> водяного пара, взятого при температуре 100 °C? Удельная теплота парообразования воды L = 2,3·10⁶ Дж/кг.`,
      answerNum: Qkj,
      unit: 'кДж',
      rawDistractors: [Qkj * 2, Qkj / 2, Qkj + 230, Math.round(Qkj * 10)],
      hint: 'При конденсации выделяется столько же теплоты, сколько поглощается при парообразовании: Q = L · m.',
      steps: [
        `Дано: m = ${mGr} г = ${fmt(mGr / 1000)} кг, L = 2300 кДж/кг.`,
        `Формула: Q = L · m = 2300 · ${fmt(mGr / 1000)} = ${fmt(Qkj)} кДж.`
      ]
    });
  }

  // 6. Относительная влажность воздуха
  function genHumidity() {
    const cases = [
      { t: 20, rho0: 17.3, phi: 60 },
      { t: 25, rho0: 23.0, phi: 50 },
      { t: 20, rho0: 17.3, phi: 40 },
      { t: 15, rho0: 12.8, phi: 50 },
      { t: 30, rho0: 30.0, phi: 70 },
      { t: 22, rho0: 20.0, phi: 65 }
    ];
    const c = pick(cases);
    const rho = Math.round((c.rho0 * c.phi) / 100 * 100) / 100;
    return buildNumTask({
      category: 'humidity',
      categoryName: 'Влажность воздуха',
      prompt: `При температуре <strong>${c.t} °C</strong> плотность насыщенного водяного пара равна <strong>${fmt(c.rho0)} г/м³</strong>, а фактическая плотность пара в комнате составляет <strong>${fmt(rho)} г/м³</strong>. Определите относительную влажность воздуха в комнате (в <strong>%</strong>).`,
      answerNum: c.phi,
      unit: '%',
      rawDistractors: [100 - c.phi, Math.min(95, c.phi + 10), Math.max(10, c.phi - 10), Math.min(90, c.phi + 20)],
      hint: 'Относительная влажность φ = (ρ / ρ₀) · 100%.',
      steps: [
        `Дано: ρ = ${fmt(rho)} г/м³, ρ₀ = ${fmt(c.rho0)} г/м³.`,
        `φ = (ρ / ρ₀) · 100% = (${fmt(rho)} / ${fmt(c.rho0)}) · 100% = ${c.phi}%.`
      ]
    });
  }

  function generateTask(category = 'mixed_all') {
    const cat = String(category || 'mixed_all').trim();
    if (cat === 'heating') return genHeatGraph();
    if (cat === 'phase') return Math.random() < 0.6 ? genMelting() : genVapor();
    if (cat === 'balance') return genBalance();
    if (cat === 'fuel') return genFuelEfficiency();
    if (cat === 'humidity') return genHumidity();
    return pick([genHeatGraph, genMelting, genBalance, genFuelEfficiency, genVapor, genHumidity])();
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
      { id: 'mixed_all', title: 'Все темы №8' },
      { id: 'heating', title: 'Нагревание и графики' },
      { id: 'phase', title: 'Плавление и пар' },
      { id: 'balance', title: 'Тепловой баланс' },
      { id: 'fuel', title: 'Топливо и КПД' },
      { id: 'humidity', title: 'Влажность воздуха' }
    ]
  };
}));
