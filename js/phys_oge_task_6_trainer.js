/**
 * phys_oge_task_6_trainer.js
 * ОГЭ по физике · Задание №6 (1 балл, базовый уровень, phys-oge.sdamgia.ru).
 * Расчётные задачи по механике: кинематика (графики v(t), x(t)), динамика (Ньютон, трение, Гук),
 * статика (рычаг), плотность, давление и закон Архимеда.
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) define([], factory);
  else if (typeof module === 'object' && module.exports) {
    const e = factory(); module.exports = e; if (root) root.PhysOgeTask6Trainer = e;
  } else root.PhysOgeTask6Trainer = factory();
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
  const fmt = n => {
    const rounded = Math.round(n * 1000) / 1000;
    return String(rounded).replace('.', ',');
  };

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
    for (const k of [1, 2, -1, 3, -2, 4]) {
      if (dist.length >= 3) break;
      const v = Math.round((answerNum + k * step) * 100) / 100;
      if (v <= 0) continue;
      const s = fmt(v);
      if (!seen.has(s)) { seen.add(s); dist.push(s); }
    }
    const opts = shuffle([canonical, ...dist.slice(0, 3)]);
    return {
      id: `phys_oge6_${category}_${Date.now()}_${randInt(100, 999)}`,
      category,
      categoryName: `№6 · ${categoryName}`,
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

  // 1. График v(t): путь (площадь трапеции/треугольника) или ускорение
  function genVtGraph() {
    const v0 = pick([0, 2, 4, 6]);
    const a = pick([1, 2, 3, 4]);
    const t1 = pick([2, 3, 4, 5]);
    const v1 = v0 + a * t1;
    const t2 = t1 + pick([2, 3, 4]);
    const askPath = Math.random() < 0.6;

    const maxT = t2 + 1;
    const maxV = Math.ceil((v1 + 2) / 2) * 2;
    const gx = t => 50 + (t / maxT) * 280;
    const gy = v => 150 - (v / maxV) * 120;

    let grid = '';
    for (let t = 0; t <= maxT; t++) {
      const x = gx(t);
      grid += `<line x1="${x}" y1="24" x2="${x}" y2="150" stroke="#e2e8f0" stroke-width="1"/>`;
      if (t > 0) grid += `<text x="${x}" y="166" text-anchor="middle" font-size="11" fill="#475569">${t}</text>`;
    }
    const vStep = maxV <= 12 ? 2 : 4;
    for (let v = 0; v <= maxV; v += vStep) {
      const y = gy(v);
      grid += `<line x1="50" y1="${y}" x2="335" y2="${y}" stroke="#e2e8f0" stroke-width="1"/>`;
      grid += `<text x="42" y="${y + 4}" text-anchor="end" font-size="11" fill="#475569">${v}</text>`;
    }

    const svgHtml = `<svg viewBox="0 0 360 185" width="100%" style="max-width:380px;display:block;margin:12px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;">
      <rect width="360" height="185" fill="#ffffff"/>
      ${grid}
      <line x1="50" y1="150" x2="342" y2="150" stroke="#1e293b" stroke-width="2"/>
      <line x1="50" y1="150" x2="50" y2="18" stroke="#1e293b" stroke-width="2"/>
      <text x="342" y="143" text-anchor="end" font-size="11" font-weight="700" fill="#1e293b">t, с</text>
      <text x="56" y="20" font-size="11" font-weight="700" fill="#1e293b">v, м/с</text>
      <polygon points="${gx(0)},150 ${gx(0)},${gy(v0)} ${gx(t1)},${gy(v1)} ${gx(t2)},${gy(v1)} ${gx(t2)},150" fill="#dbeafe" fill-opacity="0.55"/>
      <polyline points="${gx(0)},${gy(v0)} ${gx(t1)},${gy(v1)} ${gx(t2)},${gy(v1)}" fill="none" stroke="#b7464e" stroke-width="3"/>
      <circle cx="${gx(0)}" cy="${gy(v0)}" r="4" fill="#263f61"/>
      <circle cx="${gx(t1)}" cy="${gy(v1)}" r="4" fill="#263f61"/>
      <circle cx="${gx(t2)}" cy="${gy(v1)}" r="4" fill="#263f61"/>
    </svg>`;

    if (askPath) {
      const s1 = ((v0 + v1) / 2) * t1;
      const s2 = v1 * (t2 - t1);
      const S = s1 + s2;
      return buildNumTask({
        category: 'kinematics',
        categoryName: 'Кинематика · график v(t)',
        prompt: `На рисунке приведён график зависимости модуля скорости прямолинейно движущегося тела от времени. Определите путь, пройденный телом за первые <strong>${t2} с</strong> (в <strong>м</strong>).`,
        svgHtml,
        answerNum: S,
        unit: 'м',
        rawDistractors: [v1 * t2, s1, S + v1, Math.max(1, S - s1)],
        hint: 'Путь по графику v(t) численно равен площади фигуры под графиком (трапеция + прямоугольник).',
        steps: [
          `Участок от 0 до ${t1} с: скорость растёт от ${v0} до ${v1} м/с. S₁ = (v₀ + v₁)/2 · t₁ = (${v0} + ${v1})/2 · ${t1} = ${s1} м.`,
          `Участок от ${t1} до ${t2} с: скорость постоянна и равна ${v1} м/с. S₂ = ${v1} · (${t2} − ${t1}) = ${s2} м.`,
          `Общий путь: S = S₁ + S₂ = ${s1} + ${s2} = ${S} м.`
        ]
      });
    }
    return buildNumTask({
      category: 'kinematics',
      categoryName: 'Кинематика · график v(t)',
      prompt: `По графику зависимости скорости тела от времени определите модуль ускорения тела на участке от <strong>0 до ${t1} с</strong> (в <strong>м/с²</strong>).`,
      svgHtml,
      answerNum: a,
      unit: 'м/с²',
      rawDistractors: [v1, a * 2, Math.max(1, a + 1), Math.max(1, Math.round(v1 / t2))],
      hint: 'Ускорение a = (v₁ − v₀) / Δt.',
      steps: [
        `При t = 0 с скорость v₀ = ${v0} м/с; при t = ${t1} с скорость v₁ = ${v1} м/с.`,
        `Формула: a = (v₁ − v₀) / t₁ = (${v1} − ${v0}) / ${t1} = ${a} м/с².`
      ]
    });
  }

  // 2. График x(t): скорость или время встречи двух тел
  function genXtGraph() {
    const tMeet = pick([2, 3, 4, 5]);
    const v1 = pick([2, 3, 4, 5]);
    const v2 = pick([1, 2, 3]);
    const xMeet = v1 * tMeet;
    const x20 = xMeet + v2 * tMeet;
    const maxT = tMeet + 2;
    const maxX = Math.ceil((x20 + 4) / 5) * 5;
    const gx = t => 50 + (t / maxT) * 280;
    const gy = x => 150 - (x / maxX) * 120;

    let grid = '';
    for (let t = 0; t <= maxT; t++) {
      grid += `<line x1="${gx(t)}" y1="24" x2="${gx(t)}" y2="150" stroke="#e2e8f0" stroke-width="1"/>`;
      if (t > 0) grid += `<text x="${gx(t)}" y="166" text-anchor="middle" font-size="11" fill="#475569">${t}</text>`;
    }
    const xStep = maxX <= 25 ? 5 : 10;
    for (let x = 0; x <= maxX; x += xStep) {
      grid += `<line x1="50" y1="${gy(x)}" x2="335" y2="${gy(x)}" stroke="#e2e8f0" stroke-width="1"/>`;
      grid += `<text x="42" y="${gy(x) + 4}" text-anchor="end" font-size="11" fill="#475569">${x}</text>`;
    }
    const tEnd1 = Math.min(maxT, Math.floor(maxX / v1));
    const tEnd2 = Math.min(maxT, Math.floor(x20 / v2));
    const svgHtml = `<svg viewBox="0 0 360 185" width="100%" style="max-width:380px;display:block;margin:12px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;">
      <rect width="360" height="185" fill="#ffffff"/>
      ${grid}
      <line x1="50" y1="150" x2="342" y2="150" stroke="#1e293b" stroke-width="2"/>
      <line x1="50" y1="150" x2="50" y2="18" stroke="#1e293b" stroke-width="2"/>
      <text x="342" y="143" text-anchor="end" font-size="11" font-weight="700" fill="#1e293b">t, с</text>
      <text x="56" y="20" font-size="11" font-weight="700" fill="#1e293b">x, м</text>
      <line x1="${gx(0)}" y1="${gy(0)}" x2="${gx(tEnd1)}" y2="${gy(v1 * tEnd1)}" stroke="#2563eb" stroke-width="2.6"/>
      <line x1="${gx(0)}" y1="${gy(x20)}" x2="${gx(tEnd2)}" y2="${gy(x20 - v2 * tEnd2)}" stroke="#b7464e" stroke-width="2.6"/>
      <circle cx="${gx(tMeet)}" cy="${gy(xMeet)}" r="4.5" fill="#059669"/>
      <text x="${gx(tMeet) + 8}" y="${gy(xMeet) - 6}" font-size="11" font-weight="700" fill="#059669">встреча</text>
      <text x="${gx(tEnd1) - 10}" y="${gy(v1 * tEnd1) + 14}" font-size="11" font-weight="700" fill="#2563eb">1</text>
      <text x="${gx(0) + 8}" y="${gy(x20) + 14}" font-size="11" font-weight="700" fill="#b7464e">2</text>
    </svg>`;

    return buildNumTask({
      category: 'kinematics',
      categoryName: 'Кинематика · график x(t)',
      prompt: `На рисунке показаны графики зависимости координаты x от времени t для двух тел (1 и 2), движущихся вдоль оси Ox. В момент t = 0 тело 1 находится в точке x = 0 м, тело 2 — в точке x = <strong>${x20} м</strong>, и они встречаются в момент <strong>t = ${tMeet} с</strong> в точке <strong>x = ${xMeet} м</strong>. Найдите модуль относительной скорости их сближения (сумму модулей скоростей v₁ + v₂, в <strong>м/с</strong>).`,
      svgHtml,
      answerNum: v1 + v2,
      unit: 'м/с',
      rawDistractors: [v1, v2, Math.abs(v1 - v2) || v1 + 2, x20],
      hint: 'Тела движутся навстречу друг другу: v₁ = xвстр / tвстр, v₂ = (x₂₀ − xвстр) / tвстр, либо сразу vсбл = x₂₀ / tвстр.',
      steps: [
        `Скорость первого тела: v₁ = ${xMeet} / ${tMeet} = ${v1} м/с.`,
        `Модуль скорости второго тела: v₂ = (${x20} − ${xMeet}) / ${tMeet} = ${v2} м/с.`,
        `Тела движутся навстречу: vсбл = v₁ + v₂ = ${v1} + ${v2} = ${v1 + v2} м/с (или ${x20} / ${tMeet} = ${v1 + v2} м/с).`
      ]
    });
  }

  // 3. Закон Гука: жёсткость пружины по массе груза и удлинению
  function genHooke() {
    const k = pick([50, 80, 100, 125, 200, 250, 400]);
    const dxCm = pick([2, 4, 5, 8, 10]);
    const dxM = dxCm / 100;
    const F = Math.round(k * dxM * 100) / 100; // N
    // Ensure clean m in grams or kg: F = m*10 -> m = F/10 kg = F*100 g
    const mGr = Math.round(F * 100);
    const svgHtml = `<svg viewBox="0 0 320 155" width="100%" style="max-width:320px;display:block;margin:12px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;">
      <rect width="320" height="155" fill="#ffffff"/>
      <line x1="60" y1="18" x2="260" y2="18" stroke="#1e293b" stroke-width="3"/>
      <!-- Unstretched -->
      <path d="M110,18 L110,28 L100,34 L120,42 L100,50 L120,58 L100,66 L110,72 L110,80" fill="none" stroke="#64748b" stroke-width="2.2"/>
      <text x="110" y="98" text-anchor="middle" font-size="11" font-weight="700" fill="#64748b">Без груза</text>
      <!-- Stretched -->
      <path d="M210,18 L210,28 L200,38 L220,50 L200,62 L220,74 L200,86 L210,96 L210,104" fill="none" stroke="#263f61" stroke-width="2.4"/>
      <rect x="192" y="104" width="36" height="30" rx="4" fill="#dbeafe" stroke="#263f61" stroke-width="2"/>
      <text x="210" y="124" text-anchor="middle" font-size="11" font-weight="700" fill="#1e293b">${mGr} г</text>
      <!-- Delta x -->
      <line x1="115" y1="80" x2="255" y2="80" stroke="#94a3b8" stroke-width="1" stroke-dasharray="4,3"/>
      <line x1="230" y1="104" x2="255" y2="104" stroke="#94a3b8" stroke-width="1" stroke-dasharray="4,3"/>
      <line x1="248" y1="80" x2="248" y2="104" stroke="#b7464e" stroke-width="2.2"/>
      <text x="260" y="96" font-size="12" font-weight="700" fill="#b7464e">Δx = ${dxCm} см</text>
    </svg>`;

    return buildNumTask({
      category: 'dynamics',
      categoryName: 'Динамика · закон Гука',
      prompt: `К лёгкой вертикальной пружине подвесили груз массой <strong>${mGr} г</strong>, в результате чего пружина растянулась на <strong>${dxCm} см</strong> (g = 10 м/с²). Найдите жёсткость пружины k (в <strong>Н/м</strong>).`,
      svgHtml,
      answerNum: k,
      unit: 'Н/м',
      rawDistractors: [k / 10, k * 2, Math.round(k / 2), k + 50],
      hint: 'В равновесии Fупр = mg → k·Δx = mg. Не забудьте перевести граммы в кг и сантиметры в метры!',
      steps: [
        `Дано: m = ${mGr} г = ${fmt(mGr / 1000)} кг, Δx = ${dxCm} см = ${fmt(dxM)} м, g = 10 м/с².`,
        `Сила тяжести (равна силе упругости): F = mg = ${fmt(mGr / 1000)} · 10 = ${fmt(F)} Н.`,
        `Жёсткость пружины: k = F / Δx = ${fmt(F)} / ${fmt(dxM)} = ${k} Н/м.`
      ]
    });
  }

  // 4. Рычаг и правило моментов
  function genLever() {
    const l1 = pick([2, 3, 4, 5]);
    const l2 = pick([1, 2, 3, 4].filter(v => v !== l1));
    const m2 = pick([2, 3, 4, 5, 6]);
    // Ensure m1 = m2 * l2 / l1 is clean (0.5 step or integer)
    const mult = l1;
    const F2 = m2 * mult; // N (clean multiple of l1)
    const F1 = (F2 * l2) / l1;

    const pivotX = 180;
    const stepPx = 26;
    const x1 = pivotX - l1 * stepPx;
    const x2 = pivotX + l2 * stepPx;
    let ticks = '';
    for (let i = -5; i <= 5; i++) {
      const tx = pivotX + i * stepPx;
      ticks += `<line x1="${tx}" y1="54" x2="${tx}" y2="66" stroke="#1e293b" stroke-width="1.5"/>`;
    }
    const svgHtml = `<svg viewBox="0 0 360 145" width="100%" style="max-width:360px;display:block;margin:12px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;">
      <rect width="360" height="145" fill="#ffffff"/>
      <line x1="40" y1="60" x2="320" y2="60" stroke="#263f61" stroke-width="4.5" stroke-linecap="round"/>
      ${ticks}
      <polygon points="${pivotX},62 ${pivotX - 14},90 ${pivotX + 14},90" fill="#cbd5e1" stroke="#1e293b" stroke-width="2"/>
      <!-- Left weight -->
      <line x1="${x1}" y1="60" x2="${x1}" y2="90" stroke="#1e293b" stroke-width="2"/>
      <rect x="${x1 - 18}" y="90" width="36" height="28" rx="4" fill="#fee2e2" stroke="#b7464e" stroke-width="2"/>
      <text x="${x1}" y="109" text-anchor="middle" font-size="12" font-weight="800" fill="#b7464e">F₁ = ?</text>
      <!-- Right weight -->
      <line x1="${x2}" y1="60" x2="${x2}" y2="90" stroke="#1e293b" stroke-width="2"/>
      <rect x="${x2 - 22}" y="90" width="44" height="28" rx="4" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/>
      <text x="${x2}" y="109" text-anchor="middle" font-size="11.5" font-weight="800" fill="#1e3a8a">${F2} Н</text>
      <text x="${Math.min(pivotX - 48, (x1 + pivotX) / 2)}" y="42" text-anchor="middle" font-size="11" font-weight="700" fill="#b7464e">l₁ = ${l1} дел.</text>
      <text x="${Math.max(pivotX + 48, (x2 + pivotX) / 2)}" y="42" text-anchor="middle" font-size="11" font-weight="700" fill="#2563eb">l₂ = ${l2} дел.</text>
    </svg>`;

    return buildNumTask({
      category: 'statics',
      categoryName: 'Статика · рычаг',
      prompt: `Невесомый рычаг находится в равновесии (см. рисунок). К правому плечу длиной <strong>${l2} деления</strong> приложена сила <strong>F₂ = ${F2} Н</strong>. Какую силу <strong>F₁</strong> (в <strong>Н</strong>) нужно приложить к левому плечу длиной <strong>${l1} деления</strong>, чтобы сохранить равновесие?`,
      svgHtml,
      answerNum: F1,
      unit: 'Н',
      rawDistractors: [F2, Math.round((F2 * l1) / l2), F1 + l2, Math.max(1, F1 - 2)],
      hint: 'Правило моментов: F₁ · l₁ = F₂ · l₂.',
      steps: [
        `Дано: F₂ = ${F2} Н, l₁ = ${l1} дел., l₂ = ${l2} дел.`,
        `Условие равновесия рычага: F₁ · l₁ = F₂ · l₂.`,
        `F₁ = (F₂ · l₂) / l₁ = (${F2} · ${l2}) / ${l1} = ${F1} Н.`
      ]
    });
  }

  // 5. Гидростатическое давление и закон Архимеда
  function genHydrostatics() {
    if (Math.random() < 0.5) {
      const liq = pick([
        { name: 'воды', rho: 1000 },
        { name: 'керосина', rho: 800 },
        { name: 'масла', rho: 900 }
      ]);
      const hCm = pick([20, 30, 40, 50, 60, 80]);
      const hM = hCm / 100;
      const pPa = liq.rho * 10 * hM;
      const pKpa = pPa / 1000;
      return buildNumTask({
        category: 'hydrostatics',
        categoryName: 'Давление и закон Архимеда',
        prompt: `В цилиндрический сосуд налили слой <strong>${liq.name}</strong> (ρ = ${liq.rho} кг/м³) высотой <strong>${hCm} см</strong>. Найдите гидростатическое давление жидкости на дно сосуда (в <strong>кПа</strong>, g = 10 м/с²).`,
        answerNum: pKpa,
        unit: 'кПа',
        rawDistractors: [pKpa * 10, pKpa * 2, Math.max(0.5, pKpa / 2), pKpa + 1],
        hint: 'p = ρ · g · h. Переведите высоту из сантиметров в метры, а Па в кПа (разделите на 1000).',
        steps: [
          `Дано: ρ = ${liq.rho} кг/м³, h = ${hCm} см = ${fmt(hM)} м, g = 10 м/с².`,
          `p = ρ · g · h = ${liq.rho} · 10 · ${fmt(hM)} = ${pPa} Па.`,
          `Перевод в кПа: p = ${pPa} / 1000 = ${fmt(pKpa)} кПа.`
        ]
      });
    }
    const vCm3 = pick([200, 250, 400, 500, 600, 800, 1000]);
    const liq = pick([
      { name: 'воду', rho: 1000 },
      { name: 'керосин', rho: 800 }
    ]);
    const Fa = (liq.rho * 10 * vCm3) / 1e6;
    return buildNumTask({
      category: 'hydrostatics',
      categoryName: 'Давление и закон Архимеда',
      prompt: `Металлический брусок объёмом <strong>${vCm3} см³</strong> полностью погрузили в <strong>${liq.name}</strong> (ρ = ${liq.rho} кг/м³). Найдите выталкивающую силу Архимеда, действующую на брусок (в <strong>Н</strong>, g = 10 м/с²).`,
      answerNum: Fa,
      unit: 'Н',
      rawDistractors: [Fa * 10, Fa * 2, Fa / 2, Fa + 2],
      hint: 'Fₐ = ρж · g · V. Помните: 1 м³ = 1 000 000 см³ (10⁶ см³).',
      steps: [
        `Дано: V = ${vCm3} см³ = ${vCm3 / 1e6} м³, ρж = ${liq.rho} кг/м³, g = 10 м/с².`,
        `Fₐ = ρж · g · V = ${liq.rho} · 10 · (${vCm3} · 10⁻⁶) = ${fmt(Fa)} Н.`
      ]
    });
  }

  // 6. Второй закон Ньютона + сила трения
  function genNewtonFriction() {
    const m = pick([2, 4, 5, 8, 10]);
    const mu = pick([0.1, 0.2, 0.3, 0.4]);
    const a = pick([1, 2, 3, 4]);
    const Ftr = Math.round(mu * m * 10 * 100) / 100;
    const F = Math.round((m * a + Ftr) * 100) / 100;
    const svgHtml = `<svg viewBox="0 0 340 120" width="100%" style="max-width:340px;display:block;margin:12px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;">
      <rect width="340" height="120" fill="#ffffff"/>
      <line x1="20" y1="88" x2="320" y2="88" stroke="#1e293b" stroke-width="2.4"/>
      <rect x="125" y="46" width="90" height="42" rx="4" fill="#dbeafe" stroke="#263f61" stroke-width="2.2"/>
      <text x="170" y="72" text-anchor="middle" font-size="13" font-weight="800" fill="#1e293b">m = ${m} кг</text>
      <!-- F right -->
      <line x1="215" y1="67" x2="290" y2="67" stroke="#059669" stroke-width="2.8"/>
      <polygon points="292,67 282,62 282,72" fill="#059669"/>
      <text x="255" y="57" text-anchor="middle" font-size="12" font-weight="700" fill="#059669">F = ${fmt(F)} Н</text>
      <!-- Ftr left -->
      <line x1="125" y1="82" x2="55" y2="82" stroke="#b7464e" stroke-width="2.6"/>
      <polygon points="53,82 63,77 63,87" fill="#b7464e"/>
      <text x="86" y="72" text-anchor="middle" font-size="12" font-weight="700" fill="#b7464e">Fтр</text>
      <text x="170" y="30" text-anchor="middle" font-size="12" font-weight="700" fill="#2563eb">a = ?  (μ = ${fmt(mu)})</text>
    </svg>`;

    return buildNumTask({
      category: 'dynamics',
      categoryName: 'Динамика · законы Ньютона и трение',
      prompt: `Брусок массой <strong>${m} кг</strong> тянут по горизонтальной поверхности с горизонтальной силой <strong>F = ${fmt(F)} Н</strong>. Коэффициент трения скольжения равен <strong>μ = ${fmt(mu)}</strong> (g = 10 м/с²). Найдите ускорение бруска (в <strong>м/с²</strong>).`,
      svgHtml,
      answerNum: a,
      unit: 'м/с²',
      rawDistractors: [F / m, a + 1, a + 2, Math.max(0.5, a - 0.5)],
      hint: 'Запишите второй закон Ньютона вдоль оси Ox: F − Fтр = m·a, где Fтр = μ·m·g.',
      steps: [
        `Дано: m = ${m} кг, F = ${fmt(F)} Н, μ = ${fmt(mu)}, g = 10 м/с².`,
        `Сила трения: Fтр = μ·m·g = ${fmt(mu)} · ${m} · 10 = ${fmt(Ftr)} Н.`,
        `Равнодействующая: Fрез = F − Fтр = ${fmt(F)} − ${fmt(Ftr)} = ${fmt(F - Ftr)} Н.`,
        `Ускорение: a = Fрез / m = ${fmt(F - Ftr)} / ${m} = ${a} м/с².`
      ]
    });
  }

  function generateTask(category = 'mixed_all') {
    const cat = String(category || 'mixed_all').trim();
    if (cat === 'kinematics') return Math.random() < 0.55 ? genVtGraph() : genXtGraph();
    if (cat === 'dynamics') return Math.random() < 0.5 ? genHooke() : genNewtonFriction();
    if (cat === 'statics') return genLever();
    if (cat === 'hydrostatics') return genHydrostatics();
    return pick([genVtGraph, genXtGraph, genHooke, genLever, genHydrostatics, genNewtonFriction])();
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
      { id: 'mixed_all', title: 'Все темы №6' },
      { id: 'kinematics', title: 'Кинематика и графики' },
      { id: 'dynamics', title: 'Законы Ньютона, Гук, трение' },
      { id: 'statics', title: 'Рычаг и моменты' },
      { id: 'hydrostatics', title: 'Давление и сила Архимеда' }
    ]
  };
}));
