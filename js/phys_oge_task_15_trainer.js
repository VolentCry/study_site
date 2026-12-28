/**
 * phys_oge_task_15_trainer.js
 * ОГЭ по физике · Задание №15 (1 балл, базовый уровень, phys-oge.sdamgia.ru).
 * Прямые измерения с учётом погрешности: определение цены деления и снятие показаний
 * со шкалы прибора (динамометр, термометр, мензурка, линейка, амперметр/вольтметр) +
 * строгое правило согласования разрядов (например, (4,8 ± 0,2) или (5,50 ± 0,25)).
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) define([], factory);
  else if (typeof module === 'object' && module.exports) {
    const e = factory(); module.exports = e; if (root) root.PhysOgeTask15Trainer = e;
  } else root.PhysOgeTask15Trainer = factory();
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

  function decimalsOf(x) {
    const s = String(Math.round(x * 10000) / 10000);
    const idx = s.indexOf('.');
    return idx === -1 ? 0 : s.length - idx - 1;
  }

  function fmtFixed(val, dec) {
    return val.toFixed(dec).replace('.', ',');
  }

  function formatReading(val, err, unit) {
    const dec = decimalsOf(err);
    return `(${fmtFixed(val, dec)} ± ${fmtFixed(err, dec)}) ${unit}`;
  }

  // Horizontal scale SVG (ruler, thermometer, voltmeter/ammeter strip)
  function svgLinearScale({ title, unit, minVal, maxVal, majorStep, subDivs, value, fillLiquid }) {
    const padL = 36, padR = 36, W = 380, H = 128;
    const scaleW = W - padL - padR;
    const px = v => padL + ((v - minVal) / (maxVal - minVal)) * scaleW;
    const step = majorStep / subDivs;
    const totalTicks = Math.round((maxVal - minVal) / step);

    let ticks = '';
    for (let i = 0; i <= totalTicks; i++) {
      const v = minVal + i * step;
      const x = px(v);
      const isMajor = i % subDivs === 0;
      const isHalf = subDivs % 2 === 0 && i % (subDivs / 2) === 0 && !isMajor;
      const tickH = isMajor ? 22 : (isHalf ? 15 : 10);
      ticks += `<line x1="${x.toFixed(1)}" y1="68" x2="${x.toFixed(1)}" y2="${68 - tickH}" stroke="#1e293b" stroke-width="${isMajor ? 2 : 1.2}"/>`;
      if (isMajor) {
        const lbl = String(Math.round(v * 100) / 100).replace('.', ',');
        ticks += `<text x="${x.toFixed(1)}" y="40" text-anchor="middle" font-size="11.5" font-weight="700" fill="#1e293b">${lbl}</text>`;
      }
    }

    const vx = px(value);
    const indicator = fillLiquid
      ? `<rect x="${padL}" y="74" width="${Math.max(2, vx - padL).toFixed(1)}" height="16" rx="4" fill="#dc2626"/>
         <rect x="${padL}" y="74" width="${scaleW}" height="16" rx="4" fill="none" stroke="#1e293b" stroke-width="1.6"/>`
      : `<polygon points="${vx.toFixed(1)},70 ${(vx - 7).toFixed(1)},88 ${(vx + 7).toFixed(1)},88" fill="#b7464e"/>
         <line x1="${vx.toFixed(1)}" y1="48" x2="${vx.toFixed(1)}" y2="70" stroke="#b7464e" stroke-width="2.2" stroke-dasharray="3,2"/>`;

    return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:410px;display:block;margin:12px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;">
      <rect width="${W}" height="${H}" fill="#ffffff"/>
      <text x="${W / 2}" y="20" text-anchor="middle" font-size="12.5" font-weight="800" fill="#263f61">${title} (${unit})</text>
      <line x1="${padL}" y1="68" x2="${W - padR}" y2="68" stroke="#1e293b" stroke-width="2.2"/>
      ${ticks}
      ${indicator}
      <text x="${W / 2}" y="114" text-anchor="middle" font-size="11" font-weight="600" fill="#64748b">Определите цену деления и показания прибора</text>
    </svg>`;
  }

  // Vertical measuring cylinder (мензурка) SVG
  function svgCylinder({ maxVal, majorStep, subDivs, value }) {
    const W = 280, H = 205;
    const topY = 34, botY = 176, cylX = 95, cylW = 90;
    const py = v => botY - (v / maxVal) * (botY - topY);
    const step = majorStep / subDivs;
    const totalTicks = Math.round(maxVal / step);

    let ticks = '';
    for (let i = 1; i <= totalTicks; i++) {
      const v = i * step;
      const y = py(v);
      const isMajor = i % subDivs === 0;
      const len = isMajor ? 24 : 13;
      ticks += `<line x1="${cylX}" y1="${y.toFixed(1)}" x2="${cylX + len}" y2="${y.toFixed(1)}" stroke="#1e293b" stroke-width="${isMajor ? 1.8 : 1.1}"/>`;
      if (isMajor) {
        ticks += `<text x="${cylX - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="11" font-weight="700" fill="#1e293b">${v}</text>`;
      }
    }
    const ly = py(value);
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:290px;display:block;margin:12px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;">
      <rect width="${W}" height="${H}" fill="#ffffff"/>
      <text x="${W / 2}" y="20" text-anchor="middle" font-size="12" font-weight="800" fill="#263f61">Мензурка (мл)</text>
      <rect x="${cylX}" y="${ly.toFixed(1)}" width="${cylW}" height="${(botY - ly).toFixed(1)}" fill="#93c5fd" fill-opacity="0.65"/>
      <line x1="${cylX}" y1="${ly.toFixed(1)}" x2="${cylX + cylW}" y2="${ly.toFixed(1)}" stroke="#2563eb" stroke-width="2.4"/>
      <rect x="${cylX}" y="${topY - 6}" width="${cylW}" height="${botY - topY + 6}" fill="none" stroke="#1e293b" stroke-width="2.2"/>
      ${ticks}
      <text x="${cylX + cylW + 10}" y="${(ly + 4).toFixed(1)}" font-size="11" font-weight="700" fill="#2563eb">← уровень</text>
    </svg>`;
  }

  function buildReadingTask(cfg) {
    const step = cfg.majorStep / cfg.subDivs;
    const err = cfg.halfErr ? step / 2 : step;
    const errText = cfg.halfErr ? 'половине цены деления' : 'цене деления';
    const correctStr = formatReading(cfg.value, err, cfg.unit);
    const dec = decimalsOf(err);

    // Classic Решу ОГЭ distractors: wrong error (step vs step/2), shifted by 1 tick, wrong rounding/decimals
    const altErr = cfg.halfErr ? step : step / 2;
    const candidates = [
      formatReading(cfg.value, altErr, cfg.unit),
      formatReading(cfg.value + step, err, cfg.unit),
      formatReading(Math.max(cfg.minVal || 0, cfg.value - step), err, cfg.unit),
      formatReading(cfg.value + (cfg.halfErr ? step / 2 : step * 2), err, cfg.unit)
    ];
    const seen = new Set([correctStr]);
    const dist = [];
    for (const c of candidates) {
      if (!seen.has(c)) { seen.add(c); dist.push(c); }
      if (dist.length >= 3) break;
    }
    const opts = shuffle([correctStr, ...dist]);

    // Compact manual answer form e.g. "4,8±0,2"
    const compactCanon = `${fmtFixed(cfg.value, dec)}±${fmtFixed(err, dec)}`;

    return {
      id: `phys_oge15_${cfg.category}_${Date.now()}_${randInt(100, 999)}`,
      category: cfg.category,
      categoryName: `№15 · ${cfg.categoryName}`,
      prompt: `Определите показания прибора (<strong>${cfg.instrumentGen}</strong>) с учётом погрешности измерения, если погрешность равна <strong>${errText}</strong>.`,
      questionHtml: `<div style="font-size:1.01rem;line-height:1.6;"><p>Определите показания <strong>${cfg.instrumentGen}</strong> с учётом погрешности измерения, считая погрешность равной <strong>${errText}</strong>.</p>${cfg.svgHtml}</div>`,
      svgHtml: cfg.svgHtml,
      answer: compactCanon,
      displayAnswer: correctStr,
      acceptedAnswers: [compactCanon, correctStr, `${fmtFixed(cfg.value, dec)}${fmtFixed(err, dec)}`],
      options: opts,
      correctOptionIndex: opts.indexOf(correctStr),
      hint: '1) Найдите цену деления c = (разность двух соседних подписанных штрихов) / (число делений между ними). 2) Определите погрешность. 3) Уравняйте число знаков после запятой у показания и погрешности!',
      solutionSteps: [
        `Цена деления шкалы: c = ${cfg.majorStep} / ${cfg.subDivs} = ${String(step).replace('.', ',')} ${cfg.unit}.`,
        `Погрешность измерения (${errText}): Δ = ${fmtFixed(err, dec)} ${cfg.unit}.`,
        `Показание по шкале: ${fmtFixed(cfg.value, dec)} ${cfg.unit} (число знаков после запятой согласуем с погрешностью!).`,
        `Итоговая запись: ${correctStr}.`
      ]
    };
  }

  function genAmmeterVoltmeter() {
    const configs = [
      { title: 'Амперметр', instrumentGen: 'амперметра', unit: 'А', minVal: 0, maxVal: 2, majorStep: 0.5, subDivs: 5 },
      { title: 'Вольтметр', instrumentGen: 'вольтметра', unit: 'В', minVal: 0, maxVal: 6, majorStep: 2, subDivs: 10 },
      { title: 'Вольтметр', instrumentGen: 'вольтметра', unit: 'В', minVal: 0, maxVal: 4, majorStep: 1, subDivs: 5 },
      { title: 'Амперметр', instrumentGen: 'амперметра', unit: 'А', minVal: 0, maxVal: 3, majorStep: 1, subDivs: 5 }
    ];
    const c = pick(configs);
    const step = c.majorStep / c.subDivs;
    const total = Math.round((c.maxVal - c.minVal) / step);
    const tick = randInt(3, total - 3);
    const value = Math.round((c.minVal + tick * step) * 1000) / 1000;
    const halfErr = Math.random() < 0.5;
    return buildReadingTask({
      ...c,
      category: 'electrical',
      categoryName: 'Амперметр и вольтметр',
      value,
      halfErr,
      svgHtml: svgLinearScale({ ...c, value, fillLiquid: false })
    });
  }

  function genThermometer() {
    const configs = [
      { title: 'Термометр', instrumentGen: 'термометра', unit: '°C', minVal: 0, maxVal: 40, majorStep: 10, subDivs: 10 },
      { title: 'Термометр', instrumentGen: 'термометра', unit: '°C', minVal: 0, maxVal: 50, majorStep: 10, subDivs: 5 },
      { title: 'Термометр', instrumentGen: 'термометра', unit: '°C', minVal: 10, maxVal: 30, majorStep: 5, subDivs: 10 }
    ];
    const c = pick(configs);
    const step = c.majorStep / c.subDivs;
    const total = Math.round((c.maxVal - c.minVal) / step);
    const tick = randInt(4, total - 3);
    const value = Math.round((c.minVal + tick * step) * 1000) / 1000;
    const halfErr = Math.random() < 0.5;
    return buildReadingTask({
      ...c,
      category: 'thermal',
      categoryName: 'Термометр',
      value,
      halfErr,
      svgHtml: svgLinearScale({ ...c, value, fillLiquid: true })
    });
  }

  function genDynamometer() {
    const configs = [
      { title: 'Динамометр', instrumentGen: 'динамометра', unit: 'Н', minVal: 0, maxVal: 4, majorStep: 1, subDivs: 5 },
      { title: 'Динамометр', instrumentGen: 'динамометра', unit: 'Н', minVal: 0, maxVal: 5, majorStep: 1, subDivs: 10 },
      { title: 'Линейка', instrumentGen: 'линейки', unit: 'см', minVal: 0, maxVal: 6, majorStep: 1, subDivs: 5 }
    ];
    const c = pick(configs);
    const step = c.majorStep / c.subDivs;
    const total = Math.round((c.maxVal - c.minVal) / step);
    const tick = randInt(4, total - 3);
    const value = Math.round((c.minVal + tick * step) * 1000) / 1000;
    const halfErr = Math.random() < 0.5;
    return buildReadingTask({
      ...c,
      category: 'mech',
      categoryName: 'Динамометр и линейка',
      value,
      halfErr,
      svgHtml: svgLinearScale({ ...c, value, fillLiquid: false })
    });
  }

  function genCylinder() {
    const configs = [
      { maxVal: 100, majorStep: 20, subDivs: 4 }, // step = 5 ml
      { maxVal: 100, majorStep: 20, subDivs: 5 }, // step = 4 ml
      { maxVal: 50, majorStep: 10, subDivs: 5 },  // step = 2 ml
      { maxVal: 200, majorStep: 50, subDivs: 5 }  // step = 10 ml
    ];
    const c = pick(configs);
    const step = c.majorStep / c.subDivs;
    const total = Math.round(c.maxVal / step);
    const tick = randInt(3, total - 3);
    const value = tick * step;
    const halfErr = Math.random() < 0.5;
    return buildReadingTask({
      ...c,
      minVal: 0,
      unit: 'мл',
      instrumentGen: 'мензурки',
      category: 'mech',
      categoryName: 'Мензурка (объём жидкости)',
      value,
      halfErr,
      svgHtml: svgCylinder({ ...c, value })
    });
  }

  function generateTask(category = 'mixed_all') {
    const cat = String(category || 'mixed_all').trim();
    if (cat === 'electrical') return genAmmeterVoltmeter();
    if (cat === 'thermal') return genThermometer();
    if (cat === 'mech') return Math.random() < 0.5 ? genDynamometer() : genCylinder();
    return pick([genAmmeterVoltmeter, genThermometer, genDynamometer, genCylinder])();
  }

  function checkAnswer(task, userAns) {
    if (!task) return false;
    const norm = s => String(s ?? '').toLowerCase().replace(/\s+/g, '').replace(/\./g, ',').replace(/[()авн°cсмл]+$/g, '');
    const u = norm(userAns);
    if (!u) return false;
    const a = norm(task.answer);
    const d = norm(task.displayAnswer);
    // Also accept OGE blank format without ± (just digits+commas concatenated)
    const uFlat = u.replace('±', '').replace('+-', '');
    const aFlat = a.replace('±', '');
    return u === a || u === d || uFlat === aFlat;
  }

  return {
    generateTask,
    checkAnswer,
    prototypesCount: 4,
    categories: [
      { id: 'mixed_all', title: 'Все приборы №15' },
      { id: 'electrical', title: 'Амперметр и вольтметр' },
      { id: 'thermal', title: 'Термометр' },
      { id: 'mech', title: 'Динамометр, линейка, мензурка' }
    ]
  };
}));
