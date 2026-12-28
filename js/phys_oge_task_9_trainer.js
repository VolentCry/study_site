/**
 * phys_oge_task_9_trainer.js
 * ОГЭ по физике · Задание №9 (1 балл, базовый уровень, phys-oge.sdamgia.ru).
 * Электрические цепи: график ВАХ I(U), последовательное/параллельное/смешанное соединение,
 * сопротивление проводника R = ρl/S, работа, мощность тока и закон Джоуля–Ленца.
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) define([], factory);
  else if (typeof module === 'object' && module.exports) {
    const e = factory(); module.exports = e; if (root) root.PhysOgeTask9Trainer = e;
  } else root.PhysOgeTask9Trainer = factory();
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
      id: `phys_oge9_${category}_${Date.now()}_${randInt(100, 999)}`,
      category,
      categoryName: `№9 · ${categoryName}`,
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

  // 1. График ВАХ I(U) -> сопротивление R
  function genVahGraph() {
    const R = pick([2, 4, 5, 6, 8, 10, 12, 15, 20]);
    const Imax = pick([1, 2, 3]);
    const Umax = R * Imax;
    const svgHtml = `<svg viewBox="0 0 360 175" width="100%" style="max-width:380px;display:block;margin:12px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;">
      <rect width="360" height="175" fill="#ffffff"/>
      <line x1="52" y1="142" x2="338" y2="142" stroke="#1e293b" stroke-width="2"/>
      <line x1="52" y1="142" x2="52" y2="18" stroke="#1e293b" stroke-width="2"/>
      <line x1="52" y1="42" x2="292" y2="42" stroke="#e2e8f0" stroke-width="1" stroke-dasharray="4,3"/>
      <line x1="292" y1="42" x2="292" y2="142" stroke="#e2e8f0" stroke-width="1" stroke-dasharray="4,3"/>
      <line x1="52" y1="142" x2="292" y2="42" stroke="#2563eb" stroke-width="3"/>
      <circle cx="292" cy="42" r="4.5" fill="#b7464e"/>
      <text x="44" y="46" text-anchor="end" font-size="11.5" font-weight="700" fill="#1e293b">${Imax}</text>
      <text x="44" y="146" text-anchor="end" font-size="11" fill="#475569">0</text>
      <text x="292" y="158" text-anchor="middle" font-size="11.5" font-weight="700" fill="#1e293b">${Umax}</text>
      <text x="338" y="135" text-anchor="end" font-size="11" font-weight="700" fill="#1e293b">U, В</text>
      <text x="58" y="22" font-size="11" font-weight="700" fill="#1e293b">I, А</text>
    </svg>`;
    return buildNumTask({
      category: 'ohm',
      categoryName: 'Закон Ома и график ВАХ',
      prompt: `На рисунке приведена вольт-амперная характеристика металлического резистора (зависимость силы тока I от напряжения U). Определите сопротивление резистора (в <strong>Ом</strong>).`,
      svgHtml,
      answerNum: R,
      unit: 'Ом',
      rawDistractors: [Umax * Imax, R * 2, Math.max(1, Math.round(R / 2)), Umax],
      hint: 'По закону Ома R = U / I. Возьмите координаты отмеченной точки на графике.',
      steps: [
        `По графику при напряжении U = ${Umax} В сила тока I = ${Imax} А.`,
        `По закону Ома: R = U / I = ${Umax} / ${Imax} = ${R} Ом.`
      ]
    });
  }

  // 2. Последовательное соединение резисторов
  function genSeries() {
    const R1 = pick([2, 3, 4, 5, 6, 8]);
    const R2 = pick([4, 6, 8, 10, 12]);
    const I = pick([0.5, 1, 1.5, 2, 3]);
    const U = (R1 + R2) * I;
    const U2 = R2 * I;
    const askU2 = Math.random() < 0.55;
    const svgHtml = `<svg viewBox="0 0 360 110" width="100%" style="max-width:360px;display:block;margin:12px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;">
      <rect width="360" height="110" fill="#ffffff"/>
      <line x1="25" y1="55" x2="80" y2="55" stroke="#1e293b" stroke-width="2.2"/>
      <rect x="80" y="40" width="76" height="30" fill="#dbeafe" stroke="#263f61" stroke-width="2.2"/>
      <text x="118" y="60" text-anchor="middle" font-size="12" font-weight="800" fill="#1e3a8a">R₁=${R1} Ом</text>
      <line x1="156" y1="55" x2="204" y2="55" stroke="#1e293b" stroke-width="2.2"/>
      <rect x="204" y="40" width="76" height="30" fill="#fef3c7" stroke="#b7464e" stroke-width="2.2"/>
      <text x="242" y="60" text-anchor="middle" font-size="12" font-weight="800" fill="#9a3412">R₂=${R2} Ом</text>
      <line x1="280" y1="55" x2="335" y2="55" stroke="#1e293b" stroke-width="2.2"/>
      <circle cx="25" cy="55" r="4" fill="#1e293b"/><circle cx="335" cy="55" r="4" fill="#1e293b"/>
      <text x="180" y="96" text-anchor="middle" font-size="12" font-weight="700" fill="#059669">Uобщ = ${fmt(U)} В</text>
    </svg>`;

    if (askU2) {
      return buildNumTask({
        category: 'circuits',
        categoryName: 'Последовательное соединение',
        prompt: `Два резистора сопротивлениями <strong>R₁ = ${R1} Ом</strong> и <strong>R₂ = ${R2} Ом</strong> соединены последовательно и подключены к напряжению <strong>U = ${fmt(U)} В</strong>. Найдите напряжение на резисторе R₂ (в <strong>В</strong>).`,
        svgHtml,
        answerNum: U2,
        unit: 'В',
        rawDistractors: [R1 * I, U, U2 + 2, Math.max(1, U2 / 2)],
        hint: 'При последовательном соединении Rобщ = R₁ + R₂, ток одинаков I = U / Rобщ, затем U₂ = I · R₂.',
        steps: [
          `Общее сопротивление: Rобщ = R₁ + R₂ = ${R1} + ${R2} = ${R1 + R2} Ом.`,
          `Сила тока в цепи: I = U / Rобщ = ${fmt(U)} / ${R1 + R2} = ${fmt(I)} А.`,
          `Напряжение на втором резисторе: U₂ = I · R₂ = ${fmt(I)} · ${R2} = ${fmt(U2)} В.`
        ]
      });
    }
    return buildNumTask({
      category: 'circuits',
      categoryName: 'Последовательное соединение',
      prompt: `Резисторы <strong>R₁ = ${R1} Ом</strong> и <strong>R₂ = ${R2} Ом</strong> соединены последовательно под общим напряжением <strong>${fmt(U)} В</strong>. Найдите силу тока в цепи (в <strong>А</strong>).`,
      svgHtml,
      answerNum: I,
      unit: 'А',
      rawDistractors: [I * 2, U / R1, I + 1, R1 + R2],
      hint: 'Rобщ = R₁ + R₂, затем I = U / Rобщ.',
      steps: [
        `Rобщ = ${R1} + ${R2} = ${R1 + R2} Ом.`,
        `I = U / Rобщ = ${fmt(U)} / ${R1 + R2} = ${fmt(I)} А.`
      ]
    });
  }

  // 3. Параллельное соединение резисторов
  function genParallel() {
    const pairs = [
      { R1: 6, R2: 3, Req: 2 },
      { R1: 12, R2: 4, Req: 3 },
      { R1: 10, R2: 10, Req: 5 },
      { R1: 12, R2: 6, Req: 4 },
      { R1: 15, R2: 10, Req: 6 },
      { R1: 20, R2: 5, Req: 4 },
      { R1: 24, R2: 8, Req: 6 },
      { R1: 30, R2: 15, Req: 10 }
    ];
    const p = pick(pairs);
    const I = pick([1, 2, 3, 4]);
    const U = p.Req * I;
    const askReq = Math.random() < 0.5;
    const svgHtml = `<svg viewBox="0 0 360 135" width="100%" style="max-width:360px;display:block;margin:12px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;">
      <rect width="360" height="135" fill="#ffffff"/>
      <line x1="28" y1="68" x2="95" y2="68" stroke="#1e293b" stroke-width="2.2"/>
      <line x1="265" y1="68" x2="332" y2="68" stroke="#1e293b" stroke-width="2.2"/>
      <line x1="95" y1="34" x2="95" y2="102" stroke="#1e293b" stroke-width="2.2"/>
      <line x1="265" y1="34" x2="265" y2="102" stroke="#1e293b" stroke-width="2.2"/>
      <!-- Top branch -->
      <line x1="95" y1="34" x2="140" y2="34" stroke="#1e293b" stroke-width="2.2"/>
      <rect x="140" y="20" width="80" height="28" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/>
      <text x="180" y="39" text-anchor="middle" font-size="12" font-weight="800" fill="#1e3a8a">R₁=${p.R1} Ом</text>
      <line x1="220" y1="34" x2="265" y2="34" stroke="#1e293b" stroke-width="2.2"/>
      <!-- Bottom branch -->
      <line x1="95" y1="102" x2="140" y2="102" stroke="#1e293b" stroke-width="2.2"/>
      <rect x="140" y="88" width="80" height="28" fill="#dcfce7" stroke="#059669" stroke-width="2"/>
      <text x="180" y="107" text-anchor="middle" font-size="12" font-weight="800" fill="#14532d">R₂=${p.R2} Ом</text>
      <line x1="220" y1="102" x2="265" y2="102" stroke="#1e293b" stroke-width="2.2"/>
      <circle cx="95" cy="68" r="3.5" fill="#1e293b"/><circle cx="265" cy="68" r="3.5" fill="#1e293b"/>
    </svg>`;

    if (askReq) {
      return buildNumTask({
        category: 'circuits',
        categoryName: 'Параллельное соединение',
        prompt: `Два резистора сопротивлениями <strong>R₁ = ${p.R1} Ом</strong> и <strong>R₂ = ${p.R2} Ом</strong> соединены параллельно (см. схему). Найдите общее сопротивление этого участка цепи (в <strong>Ом</strong>).`,
        svgHtml,
        answerNum: p.Req,
        unit: 'Ом',
        rawDistractors: [p.R1 + p.R2, Math.round((p.R1 + p.R2) / 2), p.R2, p.Req * 2],
        hint: 'Для двух параллельных резисторов: Rобщ = (R₁ · R₂) / (R₁ + R₂).',
        steps: [
          `Формула параллельного соединения: Rобщ = (R₁ · R₂) / (R₁ + R₂).`,
          `Rобщ = (${p.R1} · ${p.R2}) / (${p.R1} + ${p.R2}) = ${p.R1 * p.R2} / ${p.R1 + p.R2} = ${p.Req} Ом.`
        ]
      });
    }
    return buildNumTask({
      category: 'circuits',
      categoryName: 'Параллельное соединение',
      prompt: `Участок цепи из двух параллельных резисторов <strong>R₁ = ${p.R1} Ом</strong> и <strong>R₂ = ${p.R2} Ом</strong> подключён к напряжению <strong>U = ${U} В</strong>. Найдите силу тока в неразветвлённой части цепи (в <strong>А</strong>).`,
      svgHtml,
      answerNum: I,
      unit: 'А',
      rawDistractors: [U / p.R1, U / p.R2, I * 2, I + 1],
      hint: 'Найдите общее сопротивление Rобщ = (R₁·R₂)/(R₁+R₂), затем I = U / Rобщ (либо сложите токи ветвей I₁ + I₂).',
      steps: [
        `Общее сопротивление: Rобщ = (${p.R1} · ${p.R2}) / (${p.R1} + ${p.R2}) = ${p.Req} Ом.`,
        `Общий ток: I = U / Rобщ = ${U} / ${p.Req} = ${I} А.`
      ]
    });
  }

  // 4. Сопротивление проводника R = ρl/S
  function genResistivity() {
    const mats = [
      { name: 'нихромовой проволоки', rho: 1.1, l: 10, S: 0.5, R: 22 },
      { name: 'нихромовой проволоки', rho: 1.1, l: 20, S: 1.1, R: 20 },
      { name: 'никелиновой проволоки', rho: 0.4, l: 15, S: 0.5, R: 12 },
      { name: 'никелиновой проволоки', rho: 0.4, l: 25, S: 0.5, R: 20 },
      { name: 'константановой проволоки', rho: 0.5, l: 12, S: 0.5, R: 12 },
      { name: 'железной проволоки', rho: 0.1, l: 40, S: 0.5, R: 8 },
      { name: 'алюминиевого провода', rho: 0.028, l: 50, S: 0.7, R: 2 }
    ];
    const m = pick(mats);
    return buildNumTask({
      category: 'ohm',
      categoryName: 'Сопротивление проводника',
      prompt: `Найдите электрическое сопротивление (в <strong>Ом</strong>) <strong>${m.name}</strong> длиной <strong>${m.l} м</strong> и площадью поперечного сечения <strong>${fmt(m.S)} мм²</strong>. Удельное сопротивление материала ρ = ${fmt(m.rho)} Ом·мм²/м.`,
      answerNum: m.R,
      unit: 'Ом',
      rawDistractors: [m.R * 2, Math.max(1, m.R / 2), m.R + 4, Math.round(m.rho * m.l * m.S)],
      hint: 'R = ρ · l / S (если ρ дано в Ом·мм²/м, то l подставляем в метрах, а S — сразу в мм²!).',
      steps: [
        `Дано: ρ = ${fmt(m.rho)} Ом·мм²/м, l = ${m.l} м, S = ${fmt(m.S)} мм².`,
        `Формула: R = ρ · l / S = ${fmt(m.rho)} · ${m.l} / ${fmt(m.S)} = ${m.R} Ом.`
      ]
    });
  }

  // 5. Закон Джоуля–Ленца и мощность тока
  function genJoulePower() {
    if (Math.random() < 0.55) {
      const I = pick([1, 2, 3, 4, 5]);
      const R = pick([4, 5, 6, 8, 10, 12]);
      const tMin = pick([1, 2, 3, 5]);
      const tSec = tMin * 60;
      const Qj = I * I * R * tSec;
      const Qkj = Qj / 1000;
      if (!Number.isInteger(Qkj * 10)) {
        // Fallback exact kJ
        const I2 = 2, R2 = 5, t2 = 100;
        return buildNumTask({
          category: 'power',
          categoryName: 'Работа тока и закон Джоуля–Ленца',
          prompt: `По резистору сопротивлением <strong>${R2} Ом</strong> течёт постоянный ток <strong>${I2} А</strong> в течение <strong>${t2} с</strong>. Какое количество теплоты выделится в резисторе (в <strong>кДж</strong>)?`,
          answerNum: 2,
          unit: 'кДж',
          rawDistractors: [1, 4, 10],
          hint: 'Закон Джоуля–Ленца: Q = I² · R · t.',
          steps: [`Q = ${I2}² · ${R2} · ${t2} = 2000 Дж = 2 кДж.`]
        });
      }
      return buildNumTask({
        category: 'power',
        categoryName: 'Работа тока и закон Джоуля–Ленца',
        prompt: `В нагревательном элементе сопротивлением <strong>${R} Ом</strong> протекает постоянный ток силой <strong>${I} А</strong>. Какое количество теплоты выделится в элементе за <strong>${tMin} мин</strong> (в <strong>кДж</strong>)?`,
        answerNum: Qkj,
        unit: 'кДж',
        rawDistractors: [I * R * tSec / 1000, Qkj * 2, Math.max(0.5, Qkj / 2), Qkj / 60],
        hint: 'Q = I² · R · t. Не забудьте перевести минуты в секунды (1 мин = 60 с) и Дж в кДж!',
        steps: [
          `Переведём время в секунды: t = ${tMin} мин = ${tSec} с.`,
          `По закону Джоуля–Ленца: Q = I² · R · t = ${I}² · ${R} · ${tSec} = ${Qj} Дж.`,
          `В килоджоулях: Q = ${Qj} / 1000 = ${fmt(Qkj)} кДж.`
        ]
      });
    }
    const U = pick([12, 24, 36, 110, 220]);
    const R = pick([4, 6, 8, 12, 22, 44].filter(r => (U * U) % r === 0));
    const P = (U * U) / R;
    return buildNumTask({
      category: 'power',
      categoryName: 'Мощность электрического тока',
      prompt: `Резистор сопротивлением <strong>${R} Ом</strong> подключён к источнику постоянного напряжения <strong>${U} В</strong>. Определите электрическую мощность, выделяемую на резисторе (в <strong>Вт</strong>).`,
      answerNum: P,
      unit: 'Вт',
      rawDistractors: [U / R, U * R, P * 2, Math.max(1, Math.round(P / 2))],
      hint: 'Используйте формулу мощности P = U² / R.',
      steps: [
        `Дано: U = ${U} В, R = ${R} Ом.`,
        `P = U² / R = ${U}² / ${R} = ${U * U} / ${R} = ${P} Вт.`
      ]
    });
  }

  // 6. Смешанное соединение 3 резисторов
  function genMixedCircuit() {
    const sets = [
      { R1: 6, R2: 6, R3: 4, Req: 7 },
      { R1: 12, R2: 4, R3: 5, Req: 8 },
      { R1: 10, R2: 10, R3: 7, Req: 12 },
      { R1: 6, R2: 3, R3: 8, Req: 10 },
      { R1: 12, R2: 6, R3: 6, Req: 10 },
      { R1: 20, R2: 5, R3: 11, Req: 15 }
    ];
    const s = pick(sets);
    const Rpar = (s.R1 * s.R2) / (s.R1 + s.R2);
    const svgHtml = `<svg viewBox="0 0 360 130" width="100%" style="max-width:360px;display:block;margin:12px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;">
      <rect width="360" height="130" fill="#ffffff"/>
      <line x1="20" y1="65" x2="62" y2="65" stroke="#1e293b" stroke-width="2.2"/>
      <line x1="62" y1="32" x2="62" y2="98" stroke="#1e293b" stroke-width="2.2"/>
      <line x1="194" y1="32" x2="194" y2="98" stroke="#1e293b" stroke-width="2.2"/>
      <line x1="62" y1="32" x2="90" y2="32" stroke="#1e293b" stroke-width="2.2"/>
      <rect x="90" y="18" width="76" height="28" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/>
      <text x="128" y="37" text-anchor="middle" font-size="11.5" font-weight="800" fill="#1e3a8a">R₁=${s.R1} Ом</text>
      <line x1="166" y1="32" x2="194" y2="32" stroke="#1e293b" stroke-width="2.2"/>
      <line x1="62" y1="98" x2="90" y2="98" stroke="#1e293b" stroke-width="2.2"/>
      <rect x="90" y="84" width="76" height="28" fill="#dcfce7" stroke="#059669" stroke-width="2"/>
      <text x="128" y="103" text-anchor="middle" font-size="11.5" font-weight="800" fill="#14532d">R₂=${s.R2} Ом</text>
      <line x1="166" y1="98" x2="194" y2="98" stroke="#1e293b" stroke-width="2.2"/>
      <line x1="194" y1="65" x2="232" y2="65" stroke="#1e293b" stroke-width="2.2"/>
      <rect x="232" y="51" width="76" height="28" fill="#fef3c7" stroke="#b7464e" stroke-width="2"/>
      <text x="270" y="70" text-anchor="middle" font-size="11.5" font-weight="800" fill="#9a3412">R₃=${s.R3} Ом</text>
      <line x1="308" y1="65" x2="340" y2="65" stroke="#1e293b" stroke-width="2.2"/>
    </svg>`;

    return buildNumTask({
      category: 'circuits',
      categoryName: 'Смешанное соединение',
      prompt: `Определите общее сопротивление участка цепи (в <strong>Ом</strong>), изображённого на схеме, если <strong>R₁ = ${s.R1} Ом</strong>, <strong>R₂ = ${s.R2} Ом</strong>, <strong>R₃ = ${s.R3} Ом</strong>.`,
      svgHtml,
      answerNum: s.Req,
      unit: 'Ом',
      rawDistractors: [s.R1 + s.R2 + s.R3, Rpar, s.Req + 2, Math.max(1, s.Req - 2)],
      hint: 'Сначала сверните параллельный участок R₁ || R₂, затем прибавьте последовательно включённый R₃.',
      steps: [
        `Параллельный участок: R₁₂ = (R₁ · R₂) / (R₁ + R₂) = (${s.R1} · ${s.R2}) / (${s.R1} + ${s.R2}) = ${Rpar} Ом.`,
        `Последовательно с R₃: Rобщ = R₁₂ + R₃ = ${Rpar} + ${s.R3} = ${s.Req} Ом.`
      ]
    });
  }

  function generateTask(category = 'mixed_all') {
    const cat = String(category || 'mixed_all').trim();
    if (cat === 'ohm') return Math.random() < 0.55 ? genVahGraph() : genResistivity();
    if (cat === 'circuits') return pick([genSeries, genParallel, genMixedCircuit])();
    if (cat === 'power') return genJoulePower();
    return pick([genVahGraph, genSeries, genParallel, genResistivity, genJoulePower, genMixedCircuit])();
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
      { id: 'mixed_all', title: 'Все темы №9' },
      { id: 'ohm', title: 'Закон Ома, ВАХ и R=ρl/S' },
      { id: 'circuits', title: 'Соединения резисторов' },
      { id: 'power', title: 'Работа и мощность тока' }
    ]
  };
}));
