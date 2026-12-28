/**
 * phys_oge_task_11_trainer.js
 * ОГЭ по физике · Задание №11 (1 балл, базовый уровень, phys-oge.sdamgia.ru).
 * Квантовая и ядерная физика: состав атома и ядра (протоны, нейтроны, электроны),
 * альфа- и бета-распад, ядерные реакции, период полураспада (формула и график N(t)).
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) define([], factory);
  else if (typeof module === 'object' && module.exports) {
    const e = factory(); module.exports = e; if (root) root.PhysOgeTask11Trainer = e;
  } else root.PhysOgeTask11Trainer = factory();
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

  function nucHtml(A, Z, sym) {
    return `<span style="display:inline-flex;align-items:center;vertical-align:middle;font-weight:800;margin:0 2px;"><span style="display:inline-flex;flex-direction:column;font-size:0.7em;line-height:1.05;text-align:right;margin-right:2px;"><span>${A}</span><span>${Z}</span></span><span>${sym}</span></span>`;
  }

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
    const step = Number.isInteger(answerNum) ? Math.max(1, Math.round(answerNum * 0.1)) : 0.5;
    for (const k of [1, 2, -1, 3, -2, 4]) {
      if (dist.length >= 3) break;
      const v = Math.round((answerNum + k * step) * 100) / 100;
      if (v <= 0) continue;
      const s = fmt(v);
      if (!seen.has(s)) { seen.add(s); dist.push(s); }
    }
    const opts = shuffle([canonical, ...dist.slice(0, 3)]);
    return {
      id: `phys_oge11_${category}_${Date.now()}_${randInt(100, 999)}`,
      category,
      categoryName: `№11 · ${categoryName}`,
      prompt,
      questionHtml: `<div style="font-size:1.02rem;line-height:1.65;">${prompt}${svgHtml || ''}</div>`,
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

  const ISOTOPES = [
    { name: 'углерода', sym: 'C', Z: 6, A: 14 },
    { name: 'кислорода', sym: 'O', Z: 8, A: 16 },
    { name: 'натрия', sym: 'Na', Z: 11, A: 23 },
    { name: 'алюминия', sym: 'Al', Z: 13, A: 27 },
    { name: 'железа', sym: 'Fe', Z: 26, A: 56 },
    { name: 'меди', sym: 'Cu', Z: 29, A: 64 },
    { name: 'серебра', sym: 'Ag', Z: 47, A: 108 },
    { name: 'золота', sym: 'Au', Z: 79, A: 197 },
    { name: 'свинца', sym: 'Pb', Z: 82, A: 207 },
    { name: 'радия', sym: 'Ra', Z: 88, A: 226 },
    { name: 'тория', sym: 'Th', Z: 90, A: 232 },
    { name: 'урана', sym: 'U', Z: 92, A: 238 },
    { name: 'урана', sym: 'U', Z: 92, A: 235 },
    { name: 'полония', sym: 'Po', Z: 84, A: 210 }
  ];

  // 1. Состав ядра и нейтрального атома
  function genNucleusComposition() {
    const iso = pick(ISOTOPES);
    const N = iso.A - iso.Z;
    const mode = pick(['neutrons', 'protons', 'nucleons']);
    if (mode === 'neutrons') {
      return buildNumTask({
        category: 'composition',
        categoryName: 'Состав атома и ядра',
        prompt: `Сколько <strong>нейтронов</strong> содержится в ядре изотопа ${iso.name} ${nucHtml(iso.A, iso.Z, iso.sym)}?`,
        answerNum: N,
        rawDistractors: [iso.Z, iso.A, N + 2, Math.max(1, N - 2)],
        hint: 'Верхнее число A — массовое (протоны + нейтроны), нижнее Z — число протонов. Число нейтронов N = A − Z.',
        steps: [
          `Для ядра ${iso.sym}: массовое число A = ${iso.A}, зарядовое число (число протонов) Z = ${iso.Z}.`,
          `Число нейтронов: N = A − Z = ${iso.A} − ${iso.Z} = ${N}.`
        ]
      });
    }
    if (mode === 'protons') {
      return buildNumTask({
        category: 'composition',
        categoryName: 'Состав атома и ядра',
        prompt: `Сколько <strong>электронов</strong> вращается вокруг ядра в нейтральном атоме ${iso.name} ${nucHtml(iso.A, iso.Z, iso.sym)}?`,
        answerNum: iso.Z,
        rawDistractors: [N, iso.A, iso.Z + 2, Math.max(1, iso.Z - 2)],
        hint: 'В электрически нейтральном атоме число электронов равно числу протонов (нижнему индексу Z).',
        steps: [
          `Зарядовое число ядра Z = ${iso.Z} (столько протонов с зарядом +e).`,
          `В нейтральном атоме число электронов равно числу протонов: ${iso.Z}.`
        ]
      });
    }
    return buildNumTask({
      category: 'composition',
      categoryName: 'Состав атома и ядра',
      prompt: `Чему равно общее число <strong>нуклонов</strong> (протонов и нейтронов вместе) в ядре ${iso.name} ${nucHtml(iso.A, iso.Z, iso.sym)}?`,
      answerNum: iso.A,
      rawDistractors: [iso.Z, N, iso.A + iso.Z, iso.A - 2],
      hint: 'Общее число нуклонов в ядре равно верхнему (массовому) числу A.',
      steps: [
        `Нуклоны — это протоны и нейтроны. Их суммарное число равно массовому числу A = ${iso.A}.`
      ]
    });
  }

  // 2. Альфа- и бета-распад
  function genDecay() {
    const parent = pick([
      { sym: 'U', Z: 92, A: 238 },
      { sym: 'U', Z: 92, A: 235 },
      { sym: 'Ra', Z: 88, A: 226 },
      { sym: 'Po', Z: 84, A: 210 },
      { sym: 'Th', Z: 90, A: 232 },
      { sym: 'Rn', Z: 86, A: 222 },
      { sym: 'Bi', Z: 83, A: 214 },
      { sym: 'Pb', Z: 82, A: 212 }
    ]);
    const isAlpha = Math.random() < 0.55;
    const askA = Math.random() < 0.5;
    if (isAlpha) {
      const newA = parent.A - 4;
      const newZ = parent.Z - 2;
      const ans = askA ? newA : newZ;
      const what = askA ? 'массовое число A' : 'зарядовое число Z';
      return buildNumTask({
        category: 'reactions',
        categoryName: 'Альфа- и бета-распад',
        prompt: `Ядро ${nucHtml(parent.A, parent.Z, parent.sym)} испытало <strong>α-распад</strong> (испустило ядро гелия ${nucHtml(4, 2, 'He')}). Чему равно <strong>${what}</strong> образовавшегося дочернего ядра?`,
        answerNum: ans,
        rawDistractors: askA ? [parent.A - 2, parent.A + 4, parent.A, newZ] : [parent.Z - 4, parent.Z + 1, parent.Z, newA],
        hint: 'При α-распаде испускается ⁴₂He: массовое число уменьшается на 4, а зарядовое — на 2.',
        steps: [
          `Уравнение α-распада: ${parent.A}/${parent.Z} ${parent.sym} → A/Z X + 4/2 He.`,
          `По законам сохранения: A = ${parent.A} − 4 = ${newA}, Z = ${parent.Z} − 2 = ${newZ}.`,
          `Ответ: ${ans}.`
        ]
      });
    }
    const newA = parent.A;
    const newZ = parent.Z + 1;
    const ans = askA ? newA : newZ;
    const what = askA ? 'массовое число A' : 'зарядовое число Z';
    return buildNumTask({
      category: 'reactions',
      categoryName: 'Альфа- и бета-распад',
      prompt: `Ядро ${nucHtml(parent.A, parent.Z, parent.sym)} испытало электронный <strong>β⁻-распад</strong> (испустило электрон ${nucHtml(0, -1, 'e')}). Чему равно <strong>${what}</strong> образовавшегося ядра?`,
      answerNum: ans,
      rawDistractors: askA ? [parent.A - 1, parent.A + 1, parent.A - 4, newZ] : [parent.Z - 1, parent.Z, parent.Z + 2, parent.Z - 2],
      hint: 'При β⁻-распаде испускается электрон ⁰₋₁e: массовое число A не меняется, а зарядовое число Z увеличивается на 1!',
      steps: [
        `Уравнение β⁻-распада: ${parent.A}/${parent.Z} ${parent.sym} → A/Z X + 0/(−1) e.`,
        `По законам сохранения: A = ${parent.A} − 0 = ${newA}; Z + (−1) = ${parent.Z} ⇒ Z = ${parent.Z} + 1 = ${newZ}.`,
        `Ответ: ${ans}.`
      ]
    });
  }

  // 3. Ядерная реакция с бомбардировкой частицей
  function genNuclearReaction() {
    const reactions = [
      { l1: [14, 7, 'N'], l2: [4, 2, 'He'], r1: [17, 8, 'O'], r2: [1, 1, 'p'] },
      { l1: [9, 4, 'Be'], l2: [4, 2, 'He'], r1: [12, 6, 'C'], r2: [1, 0, 'n'] },
      { l1: [27, 13, 'Al'], l2: [4, 2, 'He'], r1: [30, 15, 'P'], r2: [1, 0, 'n'] },
      { l1: [7, 3, 'Li'], l2: [1, 1, 'p'], r1: [4, 2, 'He'], r2: [4, 2, 'He'] },
      { l1: [10, 5, 'B'], l2: [1, 0, 'n'], r1: [7, 3, 'Li'], r2: [4, 2, 'He'] },
      { l1: [27, 13, 'Al'], l2: [1, 0, 'n'], r1: [24, 11, 'Na'], r2: [4, 2, 'He'] }
    ];
    const rx = pick(reactions);
    const askA = Math.random() < 0.5;
    const ans = askA ? rx.r1[0] : rx.r1[1];
    const what = askA ? 'массовое число A' : 'зарядовое число Z';
    return buildNumTask({
      category: 'reactions',
      categoryName: 'Ядерные реакции',
      prompt: `Определите <strong>${what}</strong> неизвестного ядра X в ядерной реакции:<br/>` +
        `<div style="text-align:center;font-size:1.15rem;margin:10px 0;font-weight:700;">` +
        `${nucHtml(...rx.l1)} + ${nucHtml(...rx.l2)} → ${nucHtml('A', 'Z', 'X')} + ${nucHtml(...rx.r2)}</div>`,
      answerNum: ans,
      rawDistractors: askA ? [rx.r1[0] + 1, rx.r1[0] - 1, rx.l1[0] + rx.l2[0], rx.r1[1]] : [rx.r1[1] + 1, Math.max(1, rx.r1[1] - 1), rx.l1[1] + rx.l2[1], rx.r1[0]],
      hint: 'Сумма верхних индексов слева равна сумме верхних индексов справа; то же верно для нижних индексов.',
      steps: [
        `Закон сохранения массового числа: ${rx.l1[0]} + ${rx.l2[0]} = A + ${rx.r2[0]} ⇒ A = ${rx.r1[0]}.`,
        `Закон сохранения зарядового числа: ${rx.l1[1]} + ${rx.l2[1]} = Z + ${rx.r2[1]} ⇒ Z = ${rx.r1[1]}.`,
        `Ответ: ${ans}.`
      ]
    });
  }

  // 4. Период полураспада (формула + SVG график распада)
  function genHalfLife() {
    const T = pick([2, 3, 4, 5, 10]);
    const stepsN = pick([2, 3, 4]);
    const tTotal = T * stepsN;
    const N0 = pick([80, 160, 320, 640]);
    const Nrem = N0 / Math.pow(2, stepsN);
    const Ndec = N0 - Nrem;
    const askDecayed = Math.random() < 0.4;

    const maxT = 3 * T;
    const gx = t => 54 + (t / maxT) * 276;
    const gy = n => 145 - (n / N0) * 116;
    const pts = [];
    for (let i = 0; i <= 60; i++) {
      const t = (i / 60) * maxT;
      const n = N0 * Math.pow(0.5, t / T);
      pts.push(`${gx(t).toFixed(1)},${gy(n).toFixed(1)}`);
    }
    const svgHtml = `<svg viewBox="0 0 360 175" width="100%" style="max-width:380px;display:block;margin:12px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;">
      <rect width="360" height="175" fill="#ffffff"/>
      <line x1="54" y1="145" x2="340" y2="145" stroke="#1e293b" stroke-width="2"/>
      <line x1="54" y1="145" x2="54" y2="18" stroke="#1e293b" stroke-width="2"/>
      <line x1="54" y1="${gy(N0 / 2)}" x2="${gx(T)}" y2="${gy(N0 / 2)}" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="4,3"/>
      <line x1="${gx(T)}" y1="${gy(N0 / 2)}" x2="${gx(T)}" y2="145" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="4,3"/>
      <line x1="54" y1="${gy(N0 / 4)}" x2="${gx(2 * T)}" y2="${gy(N0 / 4)}" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="4,3"/>
      <line x1="${gx(2 * T)}" y1="${gy(N0 / 4)}" x2="${gx(2 * T)}" y2="145" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="4,3"/>
      <polyline points="${pts.join(' ')}" fill="none" stroke="#b7464e" stroke-width="2.8"/>
      <circle cx="${gx(0)}" cy="${gy(N0)}" r="4" fill="#263f61"/>
      <circle cx="${gx(T)}" cy="${gy(N0 / 2)}" r="4" fill="#263f61"/>
      <circle cx="${gx(2 * T)}" cy="${gy(N0 / 4)}" r="4" fill="#263f61"/>
      <text x="46" y="${gy(N0) + 4}" text-anchor="end" font-size="11" font-weight="700" fill="#475569">${N0}</text>
      <text x="46" y="${gy(N0 / 2) + 4}" text-anchor="end" font-size="11" font-weight="700" fill="#475569">${N0 / 2}</text>
      <text x="46" y="${gy(N0 / 4) + 4}" text-anchor="end" font-size="11" font-weight="700" fill="#475569">${N0 / 4}</text>
      <text x="${gx(T)}" y="162" text-anchor="middle" font-size="11" font-weight="700" fill="#475569">${T}</text>
      <text x="${gx(2 * T)}" y="162" text-anchor="middle" font-size="11" font-weight="700" fill="#475569">${2 * T}</text>
      <text x="${gx(3 * T)}" y="162" text-anchor="middle" font-size="11" font-weight="700" fill="#475569">${3 * T}</text>
      <text x="340" y="138" text-anchor="end" font-size="11" font-weight="700" fill="#1e293b">t, сут</text>
      <text x="60" y="22" font-size="11" font-weight="700" fill="#1e293b">m, мг</text>
    </svg>`;

    if (askDecayed) {
      return buildNumTask({
        category: 'halflife',
        categoryName: 'Период полураспада',
        prompt: `На графике показано убывание массы радиоактивного изотопа со временем (начальная масса m₀ = <strong>${N0} мг</strong>). Какая масса изотопа (в <strong>мг</strong>) <strong>распадётся</strong> за время <strong>${tTotal} сут</strong>?`,
        svgHtml,
        answerNum: Ndec,
        unit: 'мг',
        rawDistractors: [Nrem, N0 / 2, N0 - N0 / 4, Math.max(5, Ndec - Nrem)],
        hint: 'По графику найдите период полураспада T (время уменьшения массы вдвое), затем вычислите остаток m = m₀ / 2^(t/T) и вычтите его из m₀.',
        steps: [
          `По графику масса уменьшается вдвое (с ${N0} до ${N0 / 2} мг) за T = ${T} сут.`,
          `За t = ${tTotal} сут пройдёт n = ${tTotal} / ${T} = ${stepsN} периода полураспада.`,
          `Останется: m = ${N0} / 2^${stepsN} = ${N0} / ${Math.pow(2, stepsN)} = ${Nrem} мг.`,
          `Распадётся: Δm = ${N0} − ${Nrem} = ${Ndec} мг.`
        ]
      });
    }
    return buildNumTask({
      category: 'halflife',
      categoryName: 'Период полураспада',
      prompt: `Период полураспада радиоактивного изотопа по графику равен T = <strong>${T} сут</strong>, начальная масса образца m₀ = <strong>${N0} мг</strong>. Какая масса этого изотопа (в <strong>мг</strong>) <strong>останется</strong> нераспавшейся через <strong>${tTotal} сут</strong>?`,
      svgHtml,
      answerNum: Nrem,
      unit: 'мг',
      rawDistractors: [Ndec, Nrem * 2, Math.max(1, Nrem / 2), N0 / stepsN],
      hint: 'Используйте закон радиоактивного распада: m = m₀ / 2^(t / T).',
      steps: [
        `Число периодов полураспада: n = t / T = ${tTotal} / ${T} = ${stepsN}.`,
        `Оставшаяся масса: m = ${N0} / 2^${stepsN} = ${N0} / ${Math.pow(2, stepsN)} = ${Nrem} мг.`
      ]
    });
  }

  function generateTask(category = 'mixed_all') {
    const cat = String(category || 'mixed_all').trim();
    if (cat === 'composition') return genNucleusComposition();
    if (cat === 'reactions') return Math.random() < 0.55 ? genDecay() : genNuclearReaction();
    if (cat === 'halflife') return genHalfLife();
    return pick([genNucleusComposition, genDecay, genNuclearReaction, genHalfLife])();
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
    prototypesCount: 4,
    categories: [
      { id: 'mixed_all', title: 'Все темы №11' },
      { id: 'composition', title: 'Состав атома и ядра' },
      { id: 'reactions', title: 'α/β-распад и ядерные реакции' },
      { id: 'halflife', title: 'Период полураспада и график' }
    ]
  };
}));
