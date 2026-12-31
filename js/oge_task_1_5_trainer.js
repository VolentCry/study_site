/**
 * Тренажёр ОГЭ по математике · Задания №1–5 (MVP)
 * «Практико-ориентированные сюжетные задачи»
 * Сюжеты MVP:
 *   1. paper  — Листы бумаги (форматы A0–A6)
 *   2. plot   — План участка (разнообразные сетки, плитка, Пифагор, окупаемость отопления)
 *   3. tariff — Тарифы мобильной связи (график минут и ГБ, переплата, %, выбор тарифа)
 *
 * Двойной интерфейс:
 *   - generateSet(theme)     -> { theme, title, icon, contextHtml, svgHtml, tableHtml, tasks: [t1..t5] }
 *   - generateTask(category) -> автономная задача с контекстом и SVG внутри questionHtml
 *                               (совместима с teacher.html, homework.html и oge_marathon_engine.js)
 *   - checkAnswer(userOrTask, taskOrAnswer) -> boolean (поддерживает оба порядка аргументов)
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.OgeTask1_5Trainer = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ==================== ОБЩИЕ УТИЛИТЫ ====================

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  }

  function roundToDecimals(n, decimals) {
    const f = Math.pow(10, decimals);
    return Math.round((n + Number.EPSILON) * f) / f;
  }

  function roundToNearest(n, step) {
    return Math.round(n / step) * step;
  }

  function formatRuNum(n, maxDecimals) {
    const d = typeof maxDecimals === 'number' ? maxDecimals : 4;
    const rounded = roundToDecimals(n, d);
    // Avoid "-0"
    const clean = Object.is(rounded, -0) || Math.abs(rounded) < 1e-12 ? 0 : rounded;
    return String(clean).replace('.', ',');
  }

  function normalizeNumberStr(raw) {
    let s = String(raw === undefined || raw === null ? '' : raw).trim();
    s = s.replace(/\u2212/g, '-').replace(/,/g, '.');
    // Remove common units and spaces
    s = s.replace(/\s+/g, '');
    s = s.replace(/(мм|см²|см2|см|м²|м2|м|км|руб\.?|₽|р\.?|%|ч\.?|мин\.?|гб|gb|пт|г\.?|уп\.?)$/i, '');
    return s;
  }

  function normalizeDigitsStr(raw) {
    return String(raw === undefined || raw === null ? '' : raw)
      .replace(/[\s,;.\-]+/g, '')
      .trim();
  }

  function makeNumericOptions(correctVal, candidates, opts) {
    const optionsCfg = opts || {};
    const decimals = typeof optionsCfg.decimals === 'number' ? optionsCfg.decimals : 2;
    const isInteger = Boolean(optionsCfg.isInteger);
    const minVal = typeof optionsCfg.minVal === 'number' ? optionsCfg.minVal : 0.0001;

    const fmt = (v) => {
      if (isInteger) return formatRuNum(Math.round(v), 0);
      return formatRuNum(roundToDecimals(v, decimals), decimals);
    };

    const correctStr = fmt(correctVal);
    const used = new Set([correctStr]);
    const list = [correctStr];

    const pool = (candidates || []).slice();
    for (let i = 0; i < pool.length && list.length < 4; i++) {
      const val = pool[i];
      if (!Number.isFinite(val) || val < minVal) continue;
      const s = fmt(val);
      if (!used.has(s)) {
        used.add(s);
        list.push(s);
      }
    }

    // Fallback generator to guarantee strictly 4 unique options
    const step = isInteger
      ? Math.max(1, Math.round(Math.abs(correctVal) * 0.1) || 1)
      : Math.pow(10, -decimals);
    let mult = 1;
    let guard = 0;
    while (list.length < 4 && guard < 100) {
      guard++;
      const sign = guard % 2 === 1 ? 1 : -1;
      const delta = sign * step * mult;
      if (guard % 2 === 0) mult++;
      const val = isInteger ? Math.round(correctVal + delta) : roundToDecimals(correctVal + delta, decimals);
      if (val < minVal) continue;
      const s = fmt(val);
      if (!used.has(s)) {
        used.add(s);
        list.push(s);
      }
    }

    const shuffled = shuffle(list);
    return {
      options: shuffled,
      correctOptionIndex: shuffled.indexOf(correctStr),
      displayAnswer: correctStr
    };
  }

  function makePermOptions(correctDigits) {
    const digits = String(correctDigits).split('');
    const used = new Set([correctDigits]);
    const list = [correctDigits];

    // Swap adjacent pairs first (plausible mistakes)
    for (let i = 0; i < digits.length - 1 && list.length < 4; i++) {
      const copy = digits.slice();
      const tmp = copy[i];
      copy[i] = copy[i + 1];
      copy[i + 1] = tmp;
      const cand = copy.join('');
      if (!used.has(cand)) {
        used.add(cand);
        list.push(cand);
      }
    }

    // Reversed
    const rev = digits.slice().reverse().join('');
    if (list.length < 4 && !used.has(rev)) {
      used.add(rev);
      list.push(rev);
    }

    // Random permutations fallback
    let guard = 0;
    while (list.length < 4 && guard < 60) {
      guard++;
      const cand = shuffle(digits).join('');
      if (!used.has(cand)) {
        used.add(cand);
        list.push(cand);
      }
    }

    const shuffled = shuffle(list);
    return {
      options: shuffled,
      correctOptionIndex: shuffled.indexOf(correctDigits),
      displayAnswer: correctDigits
    };
  }

  function wrapStandaloneQuestion(setObj, taskObj) {
    const parts = [];
    if (setObj.contextHtml) {
      parts.push(`<div class="oge15-hw-context" style="margin-bottom:10px; padding:10px 12px; background:#f8fafc; color:#1e293b; border:1px solid rgba(38,63,97,0.18); border-radius:10px; font-size:14px; line-height:1.5;">${setObj.contextHtml}</div>`);
    }
    if (setObj.svgHtml) {
      parts.push(`<div class="oge15-hw-svg" style="margin:10px 0;">${setObj.svgHtml}</div>`);
    }
    if (setObj.tableHtml) {
      parts.push(`<div class="oge15-hw-table" style="margin:10px 0; overflow-x:auto;">${setObj.tableHtml}</div>`);
    }
    parts.push(`<div class="oge15-hw-q" style="margin-top:10px; font-weight:600; line-height:1.55;">${taskObj.questionHtml}</div>`);
    return parts.join('');
  }

  function makeTableHtml(headers, rows) {
    const ths = headers.map((h) => `<th style="padding:7px 10px; border:1px solid #cbd5e1; background:#eef2f7; color:#1e293b; font-weight:700; text-align:center; white-space:nowrap;">${h}</th>`).join('');
    const trs = rows.map((row, idx) => {
      const bg = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
      const tds = row.map((cell) => `<td style="padding:6px 10px; border:1px solid #cbd5e1; background:${bg}; color:#1e293b; text-align:center; white-space:nowrap;">${cell}</td>`).join('');
      return `<tr>${tds}</tr>`;
    }).join('');
    return `<table style="border-collapse:collapse; margin:0 auto; font-size:13.5px; color:#1e293b; background:#ffffff; border-radius:8px; overflow:hidden; box-shadow:0 2px 8px rgba(15,23,42,0.06);"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`;
  }

  // ==================== СЮЖЕТ 1: ЛИСТЫ БУМАГИ (A0–A6) ====================

  const PAPER_FORMATS = [
    { name: 'A0', idx: 0, width: 841, length: 1189 },
    { name: 'A1', idx: 1, width: 594, length: 841 },
    { name: 'A2', idx: 2, width: 420, length: 594 },
    { name: 'A3', idx: 3, width: 297, length: 420 },
    { name: 'A4', idx: 4, width: 210, length: 297 },
    { name: 'A5', idx: 5, width: 148, length: 210 },
    { name: 'A6', idx: 6, width: 105, length: 148 }
  ];

  const PAPER_COMBOS = [
    [0, 1, 3, 4],
    [0, 2, 3, 5],
    [1, 2, 3, 5],
    [1, 2, 4, 5],
    [0, 1, 2, 4],
    [2, 3, 4, 5],
    [1, 3, 4, 6],
    [2, 3, 5, 6]
  ];

  function renderPaperSvg() {
    // Классическая схема деления листа A0 на A1, A2, A3, A4, A5, A6 (явные контрастные цвета!)
    const w = 380;
    const h = 268;
    const pad = 16;
    const bw = w - pad * 2;
    const bh = h - pad * 2;
    const x1 = pad + bw / 2;
    const y1 = pad + bh / 2;
    const x2 = x1 + bw / 4;
    const y2 = y1 + bh / 4;
    const x3 = x2 + bw / 8;
    const y3 = y2 + bh / 8;

    return `<div style="display:flex; justify-content:center;">
      <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Схема деления листов бумаги форматов A0–A6" style="background:#ffffff; border-radius:10px; border:1px solid #cbd5e1; max-width:100%; height:auto;">
        <rect x="0" y="0" width="${w}" height="${h}" fill="#ffffff"/>
        <rect x="${pad}" y="${pad}" width="${bw}" height="${bh}" fill="#f8fafc" stroke="#263f61" stroke-width="2.2"/>
        <!-- A1 -->
        <rect x="${pad}" y="${pad}" width="${bw / 2}" height="${bh}" fill="#eff6ff" stroke="#263f61" stroke-width="1.8"/>
        <text x="${pad + bw / 4}" y="${pad + bh / 2 + 6}" text-anchor="middle" font-family="Onest, sans-serif" font-size="22" font-weight="800" fill="#1e293b">A1</text>
        <!-- A2 -->
        <rect x="${x1}" y="${pad}" width="${bw / 2}" height="${bh / 2}" fill="#fef2f2" stroke="#263f61" stroke-width="1.8"/>
        <text x="${x1 + bw / 4}" y="${pad + bh / 4 + 6}" text-anchor="middle" font-family="Onest, sans-serif" font-size="18" font-weight="800" fill="#b7464e">A2</text>
        <!-- A3 -->
        <rect x="${x1}" y="${y1}" width="${bw / 4}" height="${bh / 2}" fill="#f0fdf4" stroke="#263f61" stroke-width="1.8"/>
        <text x="${x1 + bw / 8}" y="${y1 + bh / 4 + 5}" text-anchor="middle" font-family="Onest, sans-serif" font-size="16" font-weight="800" fill="#0f766e">A3</text>
        <!-- A4 -->
        <rect x="${x2}" y="${y1}" width="${bw / 4}" height="${bh / 4}" fill="#fffbeb" stroke="#263f61" stroke-width="1.6"/>
        <text x="${x2 + bw / 8}" y="${y1 + bh / 8 + 5}" text-anchor="middle" font-family="Onest, sans-serif" font-size="14" font-weight="800" fill="#b45309">A4</text>
        <!-- A5 -->
        <rect x="${x2}" y="${y2}" width="${bw / 8}" height="${bh / 4}" fill="#eef2ff" stroke="#263f61" stroke-width="1.5"/>
        <text x="${x2 + bw / 16}" y="${y2 + bh / 8 + 4}" text-anchor="middle" font-family="Onest, sans-serif" font-size="11" font-weight="800" fill="#263f61">A5</text>
        <!-- A6 -->
        <rect x="${x3}" y="${y2}" width="${bw / 8}" height="${bh / 8}" fill="#fce7f3" stroke="#263f61" stroke-width="1.3"/>
        <text x="${x3 + bw / 16}" y="${y2 + bh / 16 + 3.5}" text-anchor="middle" font-family="Onest, sans-serif" font-size="9.5" font-weight="800" fill="#9d174d">A6</text>
        <!-- Остаток A6 -->
        <rect x="${x3}" y="${y3}" width="${bw / 8}" height="${bh / 8}" fill="#f1f5f9" stroke="#263f61" stroke-width="1.3" stroke-dasharray="3,2"/>
        <text x="${x3 + bw / 16}" y="${y3 + bh / 16 + 3.5}" text-anchor="middle" font-family="Onest, sans-serif" font-size="9" font-weight="700" fill="#475569">A6</text>
        <text x="${w / 2}" y="${h - 4}" text-anchor="middle" font-family="Onest, sans-serif" font-size="10.5" font-weight="600" fill="#475569">Лист A0 (площадь 1 м²) делится пополам параллельно меньшей стороне</text>
      </svg>
    </div>`;
  }

  function genPaperSet() {
    const chosenIdxs = pickRandom(PAPER_COMBOS).slice().sort((a, b) => a - b); // от большего к меньшему
    const chosenFormats = chosenIdxs.map((i) => PAPER_FORMATS[i]);

    // Перемешиваем строки таблицы под номерами 1..4
    const shuffledRows = shuffle(chosenFormats);
    const numByName = {};
    const tableRows = shuffledRows.map((f, pos) => {
      const sheetNum = pos + 1;
      numByName[f.name] = sheetNum;
      return [sheetNum, f.length, f.width];
    });

    const tableHtml = makeTableHtml(
      ['Номер листа', 'Длина (мм)', 'Ширина (мм)'],
      tableRows
    );
    const svgHtml = renderPaperSvg();

    const contextHtml = `
      Общепринятые форматы листов бумаги обозначают буквой A и цифрой: A0, A1, A2 и так далее.
      Лист формата <strong>A0</strong> имеет форму прямоугольника, площадь которого равна <strong>1 м²</strong>.
      Если лист формата A0 разрезать пополам параллельно меньшей стороне, получатся два равных листа формата A1.
      Если лист A1 разрезать так же пополам, получатся два листа формата A2 и так далее.
      Отношение большей стороны к меньшей у всех листов одинаково (≈ 1,414).
      В таблице даны размеры четырёх листов (с точностью до мм) из перечисленных форматов.
    `.trim();

    // --- №1: Сопоставление форматов ---
    const askOrder = Math.random() < 0.7 ? chosenFormats : shuffle(chosenFormats);
    const ans1Digits = askOrder.map((f) => String(numByName[f.name])).join('');
    const opt1 = makePermOptions(ans1Digits);
    const askNames = askOrder.map((f) => `<strong>${f.name}</strong>`).join(', ');
    const sortedExplain = chosenFormats
      .map((f) => `${f.name} (${f.length}×${f.width} мм) → №${numByName[f.name]}`)
      .join('; ');

    const t1 = {
      subNum: 1,
      category: 'paper_1',
      catName: 'Листы бумаги · №1',
      answerType: 'digits',
      questionHtml: `Установите соответствие между форматами и номерами листов. В ответ запишите последовательность из 4 цифр без пробелов и запятых для форматов: ${askNames}.`,
      answer: ans1Digits,
      displayAnswer: opt1.displayAnswer,
      options: opt1.options,
      correctOptionIndex: opt1.correctOptionIndex,
      hint: 'Чем больше цифра после буквы A, тем меньше размеры листа. Расположите длины по убыванию.',
      solutionSteps: [
        'По правилу деления пополам: чем больше номер формата (цифра после A), тем меньше размеры листа.',
        `Упорядочиваем размеры из таблицы от большего к меньшему: ${sortedExplain}.`,
        `Записываем номера для указанного порядка (${askOrder.map((f) => f.name).join(', ')}): <strong>${ans1Digits}</strong>.`
      ]
    };

    // --- №2: Сколько листов меньшего формата из одного большего ---
    const pairs2 = [];
    for (let big = 0; big <= 3; big++) {
      for (let small = big + 2; small <= Math.min(6, big + 4); small++) {
        pairs2.push([big, small]);
      }
    }
    const [bigIdx, smallIdx] = pickRandom(pairs2);
    const diff = smallIdx - bigIdx;
    const ans2 = Math.pow(2, diff);
    const opt2 = makeNumericOptions(ans2, [ans2 / 2, ans2 * 2, diff * 2, ans2 + 2], { isInteger: true, minVal: 2 });

    const t2 = {
      subNum: 2,
      category: 'paper_2',
      catName: 'Листы бумаги · №2',
      answerType: 'number',
      questionHtml: `Сколько листов формата <strong>A${smallIdx}</strong> получится из одного листа формата <strong>A${bigIdx}</strong>?`,
      answer: ans2,
      displayAnswer: opt2.displayAnswer,
      options: opt2.options,
      correctOptionIndex: opt2.correctOptionIndex,
      hint: 'Каждый шаг увеличения цифры на 1 удваивает количество листов.',
      solutionSteps: [
        `При разрезании листа пополам номер формата увеличивается на 1, а число листов умножается на 2.`,
        `Переход от A${bigIdx} к A${smallIdx} — это $k = ${smallIdx} - ${bigIdx} = ${diff}$ разбиения.`,
        `Количество листов: $2^{${diff}} = \\mathbf{${ans2}}$.`
      ]
    };

    // --- №3: Найти ширину или длину листа (с округлением до 10 мм) ---
    const missingCandidates = PAPER_FORMATS.filter((f) => !chosenIdxs.includes(f.idx));
    const targetFmt3 = pickRandom(missingCandidates.length ? missingCandidates : [PAPER_FORMATS[4]]);
    const askWidth = Math.random() < 0.5;
    const exactDim = askWidth ? targetFmt3.width : targetFmt3.length;
    const ans3 = roundToNearest(exactDim, 10);
    const opt3 = makeNumericOptions(ans3, [ans3 + 10, ans3 - 10, ans3 + 20, ans3 - 20, roundToNearest(askWidth ? targetFmt3.length : targetFmt3.width, 10)], { isInteger: true, minVal: 20 });
    const dimWord = askWidth ? 'ширину' : 'длину';

    // Подбираем ближайший известный лист из таблицы
    let refFmt = chosenFormats[0];
    let bestD = 99;
    chosenFormats.forEach((f) => {
      const d = Math.abs(f.idx - targetFmt3.idx);
      if (d < bestD) { bestD = d; refFmt = f; }
    });
    const ratioDesc = targetFmt3.idx > refFmt.idx
      ? 'при каждом делении пополам длина меньшего листа равна ширине большего, а ширина меньшего — половине длины большего (с округлением вниз до целого мм)'
      : 'при каждой склейке двух листов ширина большего листа равна длине меньшего, а длина большего — удвоенной ширине меньшего (с точностью до 1 мм)';

    const t3 = {
      subNum: 3,
      category: 'paper_3',
      catName: 'Листы бумаги · №3',
      answerType: 'number',
      questionHtml: `Найдите <strong>${dimWord}</strong> листа бумаги формата <strong>${targetFmt3.name}</strong>. Ответ дайте в миллиметрах и округлите до ближайшего целого числа, кратного <strong>10</strong>.`,
      answer: ans3,
      displayAnswer: opt3.displayAnswer,
      options: opt3.options,
      correctOptionIndex: opt3.correctOptionIndex,
      hint: 'Используйте соседний формат из таблицы: при переходе на 1 шаг длина большего листа = удвоенной ширине меньшего, а ширина большего = длине меньшего.',
      solutionSteps: [
        `Ближайший формат в таблице — ${refFmt.name} (${refFmt.length} × ${refFmt.width} мм).`,
        `По стандарту деления листов (${ratioDesc}) точные размеры листа ${targetFmt3.name}: длина ${targetFmt3.length} мм, ширина ${targetFmt3.width} мм.`,
        `Нужная величина — ${dimWord}: ${exactDim} мм. Округляем до ближайшего числа, кратного 10: <strong>${ans3}</strong>.`
      ]
    };

    // --- №4: Отношение сторон (с округлением до десятых) ---
    const targetFmt4 = pickRandom(chosenFormats);
    const ratioType = pickRandom(['len_to_wid', 'wid_to_len', 'diag_to_wid', 'diag_to_len']);
    const diag4 = Math.sqrt(targetFmt4.length * targetFmt4.length + targetFmt4.width * targetFmt4.width);
    let q4Text, exactRatio, formulaExplain;
    if (ratioType === 'len_to_wid') {
      q4Text = `Найдите отношение <strong>длины большей стороны к меньшей</strong> листа формата <strong>${targetFmt4.name}</strong>. Ответ округлите до десятых.`;
      exactRatio = targetFmt4.length / targetFmt4.width;
      formulaExplain = `$\\frac{${targetFmt4.length}}{${targetFmt4.width}} \\approx ${formatRuNum(exactRatio, 4)}$`;
    } else if (ratioType === 'wid_to_len') {
      q4Text = `Найдите отношение <strong>длины меньшей стороны к большей</strong> листа формата <strong>${targetFmt4.name}</strong>. Ответ округлите до десятых.`;
      exactRatio = targetFmt4.width / targetFmt4.length;
      formulaExplain = `$\\frac{${targetFmt4.width}}{${targetFmt4.length}} \\approx ${formatRuNum(exactRatio, 4)}$`;
    } else if (ratioType === 'diag_to_wid') {
      q4Text = `Найдите отношение <strong>диагонали листа к его меньшей стороне</strong> для формата <strong>${targetFmt4.name}</strong>. Ответ округлите до десятых.`;
      exactRatio = diag4 / targetFmt4.width;
      formulaExplain = `$d = \\sqrt{${targetFmt4.length}^2 + ${targetFmt4.width}^2} \\approx ${formatRuNum(diag4, 1)}$, $\\frac{d}{${targetFmt4.width}} \\approx ${formatRuNum(exactRatio, 4)}$`;
    } else {
      q4Text = `Найдите отношение <strong>диагонали листа к его большей стороне</strong> для формата <strong>${targetFmt4.name}</strong>. Ответ округлите до десятых.`;
      exactRatio = diag4 / targetFmt4.length;
      formulaExplain = `$d = \\sqrt{${targetFmt4.length}^2 + ${targetFmt4.width}^2} \\approx ${formatRuNum(diag4, 1)}$, $\\frac{d}{${targetFmt4.length}} \\approx ${formatRuNum(exactRatio, 4)}$`;
    }
    const ans4 = roundToDecimals(exactRatio, 1);
    const opt4 = makeNumericOptions(ans4, [ans4 + 0.1, ans4 - 0.1, ans4 + 0.2, ans4 - 0.2, ans4 + 0.3], { decimals: 1, minVal: 0.1 });

    const t4 = {
      subNum: 4,
      category: 'paper_4',
      catName: 'Листы бумаги · №4',
      answerType: 'number',
      questionHtml: q4Text,
      answer: ans4,
      displayAnswer: opt4.displayAnswer,
      options: opt4.options,
      correctOptionIndex: opt4.correctOptionIndex,
      hint: 'Для всех листов серии A отношение большей стороны к меньшей ≈ √2 ≈ 1,414, а диагональ находится по теореме Пифагора.',
      solutionSteps: [
        `Берём размеры листа ${targetFmt4.name} из таблицы: длина ${targetFmt4.length} мм, ширина ${targetFmt4.width} мм.`,
        `Вычисляем отношение: ${formulaExplain}.`,
        `Округляя до десятых, получаем <strong>${formatRuNum(ans4, 1)}</strong>.`
      ]
    };

    // --- №5: Масса пачки ИЛИ размер шрифта ---
    let t5;
    if (Math.random() < 0.5) {
      // Масса пачки (точный целый ответ!)
      const fmtIdx5 = pickRandom([2, 3, 4, 5]);
      const sheetsPerA0 = Math.pow(2, fmtIdx5);
      const density = pickRandom([80, 100, 120, 160]);
      const packCount = sheetsPerA0 * pickRandom([10, 15, 20, 25, 30, 40, 50]);
      // Ограничим разумные размеры пачек (100–800 листов)
      const count = Math.min(800, Math.max(100, packCount > 800 ? sheetsPerA0 * 10 : packCount));
      const areaM2 = count / sheetsPerA0;
      const ans5 = Math.round(areaM2 * density);
      const opt5 = makeNumericOptions(ans5, [ans5 * 2, Math.round(ans5 / 2), ans5 + density, ans5 - density, Math.round(ans5 * 1.25)], { isInteger: true, minVal: 10 });

      t5 = {
        subNum: 5,
        category: 'paper_5',
        catName: 'Листы бумаги · №5',
        answerType: 'number',
        questionHtml: `Бумагу формата <strong>A${fmtIdx5}</strong> упаковали в пачки по <strong>${count} листов</strong>. Найдите массу пачки, если масса бумаги площадью 1 м² равна <strong>${density} г</strong>. Ответ дайте в граммах.`,
        answer: ans5,
        displayAnswer: opt5.displayAnswer,
        options: opt5.options,
        correctOptionIndex: opt5.correctOptionIndex,
        hint: 'Площадь одного листа A0 равна 1 м². Посчитайте, сколько листов A0 составляет вся пачка, и умножьте на массу 1 м².',
        solutionSteps: [
          `Из одного листа A0 (площадь 1 м²) получается $2^{${fmtIdx5}} = ${sheetsPerA0}$ листов формата A${fmtIdx5}.`,
          `Значит, площадь пачки из ${count} листов равна: $\\frac{${count}}{${sheetsPerA0}} = ${formatRuNum(areaM2, 2)}$ м².`,
          `Умножаем на плотность бумаги: $${formatRuNum(areaM2, 2)} \\cdot ${density} = \\mathbf{${ans5}}$ г.`
        ]
      };
    } else {
      // Размер шрифта (пункты)
      const [fromIdx, toIdx] = pickRandom([[3, 4], [4, 3], [4, 5], [5, 4], [2, 3], [3, 2], [3, 5], [5, 3]]);
      const basePt = pickRandom([10, 11, 12, 14, 15, 16, 18, 20, 24]);
      const scale = Math.pow(Math.SQRT2, fromIdx - toIdx);
      const exactPt = basePt * scale;
      const ans5 = Math.round(exactPt);
      const altScale = Math.pow(2, fromIdx - toIdx);
      const opt5 = makeNumericOptions(ans5, [ans5 + 1, ans5 - 1, ans5 + 2, ans5 - 2, Math.round(basePt * altScale)], { isInteger: true, minVal: 4 });

      t5 = {
        subNum: 5,
        category: 'paper_5',
        catName: 'Листы бумаги · №5',
        answerType: 'number',
        questionHtml: `Размер (высота) типографского шрифта измеряется в пунктах. Какой высоты нужен шрифт (в пунктах), чтобы текст был расположен на листе формата <strong>A${toIdx}</strong> так же, как этот же текст, напечатанный шрифтом высотой <strong>${basePt} пунктов</strong> на листе формата <strong>A${fromIdx}</strong>? Ответ округлите до целого.`,
        answer: ans5,
        displayAnswer: opt5.displayAnswer,
        options: opt5.options,
        correctOptionIndex: opt5.correctOptionIndex,
        hint: 'Высота шрифта изменяется пропорционально длине (или ширине) листа.',
        solutionSteps: [
          `Возьмём отношение одноимённых сторон (например, длин) листов A${toIdx} и A${fromIdx}: $\\frac{${PAPER_FORMATS[toIdx].length}}{${PAPER_FORMATS[fromIdx].length}} \\approx ${formatRuNum(scale, 3)}$.`,
          `Вычисляем новую высоту шрифта: $${basePt} \\cdot ${formatRuNum(scale, 3)} \\approx ${formatRuNum(exactPt, 2)}$ пт.`,
          `Округляем до целого: <strong>${ans5}</strong>.`
        ]
      };
    }

    return {
      theme: 'paper',
      title: 'Листы бумаги (форматы A0–A6)',
      icon: '📄',
      contextHtml,
      svgHtml,
      tableHtml,
      tasks: [t1, t2, t3, t4, t5]
    };
  }

  // ==================== СЮЖЕТ 2: ПЛАН УЧАСТКА (в стиле ФИПИ / Решу ОГЭ) ====================

  // Вспомогательные функции для объектов из 1 или нескольких прямоугольников (в т.ч. Г-образного дома)
  function getObjRects(o) {
    return Array.isArray(o.rects) ? o.rects : [{ x: o.x, y: o.y, w: o.w, h: o.h }];
  }

  function getObjCellsArea(o) {
    return getObjRects(o).reduce((sum, r) => sum + r.w * r.h, 0);
  }

  function buildTileList(rectSpecs) {
    // rectSpecs: [[tx, ty, tw, th], ...] в единицах плитки 1 м × 1 м (1 клетка = 2×2 плитки!)
    const seen = new Set();
    const out = [];
    for (const [tx, ty, tw, th] of rectSpecs) {
      for (let x = tx; x < tx + tw; x++) {
        for (let y = ty; y < ty + th; y++) {
          const k = x + ',' + y;
          if (!seen.has(k)) {
            seen.add(k);
            out.push([x, y]);
          }
        }
      }
    }
    return out;
  }

  function getObjPolygonPoints(o, ox, oy, cell) {
    const rects = getObjRects(o);
    if (rects.length === 1) {
      const r = rects[0];
      return `${ox + r.x * cell},${oy + r.y * cell} ${ox + (r.x + r.w) * cell},${oy + r.y * cell} ${ox + (r.x + r.w) * cell},${oy + (r.y + r.h) * cell} ${ox + r.x * cell},${oy + (r.y + r.h) * cell}`;
    }
    if (o.poly) {
      return o.poly.map(([px, py]) => `${ox + px * cell},${oy + py * cell}`).join(' ');
    }
    return '';
  }

  // Классические шаблоны ФИПИ: сторона клетки = 2 м, плитка 1 м × 1 м (ровно 2×2 плитки в клетке, дорожки шириной 1 м!)
  const PLOT_TEMPLATES = [
    {
      id: 'plot_A',
      cols: 15,
      rows: 10,
      cellMeters: 2,
      gateCells: [6, 8],
      objects: [
        {
          key: 'house', name: 'жилой дом', kind: 'building',
          rects: [{ x: 8, y: 1, w: 5, h: 3 }, { x: 8, y: 4, w: 2, h: 1 }],
          poly: [[8, 1], [13, 1], [13, 4], [10, 4], [10, 5], [8, 5]],
          badge: [10.5, 2.5]
        },
        { key: 'garden',  name: 'огород',     kind: 'dashed_area', x: 0, y: 0, w: 6, h: 3, badge: [5.0, 0.9], carrots: [[4.5, 2.25], [5.2, 2.25]] },
        { key: 'greenh',  name: 'теплица',    kind: 'building',    x: 1, y: 1, w: 3, h: 1, badge: [2.5, 1.5] },
        { key: 'bath',    name: 'баня',       kind: 'building',    x: 1, y: 4, w: 2, h: 3, badge: [2.0, 5.5] },
        { key: 'shed',    name: 'сарай',      kind: 'building',    x: 0, y: 8, w: 4, h: 2, badge: [2.0, 9.0] },
        { key: 'garage',  name: 'гараж',      kind: 'building',    x: 12, y: 5, w: 2, h: 4, badge: [13.0, 7.0] },
        { key: 'orchard', name: 'яблони',     kind: 'orchard',     x: 9, y: 5, w: 3, h: 3, badge: [9.8, 6.8], trees: [[10.6, 5.4], [11.5, 5.8], [11.1, 6.9]] }
      ],
      paveTiles: buildTileList([
        [8, 16, 14, 4],  // площадка перед воротами (14×4 = 56)
        [10, 6, 1, 10],  // вертикальная дорожка к огороду (ширина 1 м = 10)
        [6, 11, 10, 1],  // горизонтальная дорожка от бани (9 новых)
        [15, 8, 1, 8]    // вертикальная дорожка к жилому дому (8 новых)
      ]),
      descText: 'Ворота находятся в нижней части плана. Сразу при въезде расположена вымощенная площадка. Слева от ворот (в левом нижнем углу) стоит сарай, выше него — баня, а в левом верхнем углу пунктиром отмечен огород, на территории которого построена теплица. В правой верхней части участка — большой Г-образный жилой дом, ниже него растут яблони, а справа у забора стоит гараж.'
    },
    {
      id: 'plot_B',
      cols: 14,
      rows: 10,
      cellMeters: 2,
      gateCells: [5, 7],
      objects: [
        { key: 'house',   name: 'жилой дом',  kind: 'building',    x: 1, y: 1, w: 4, h: 3, badge: [3.0, 2.5] },
        { key: 'orchard', name: 'яблони',     kind: 'orchard',     x: 6, y: 1, w: 3, h: 3, badge: [7.0, 2.8], trees: [[6.8, 1.5], [7.9, 1.8], [8.3, 2.9]] },
        { key: 'bath',    name: 'баня',       kind: 'building',    x: 10, y: 1, w: 3, h: 2, badge: [11.5, 2.0] },
        { key: 'garden',  name: 'огород',     kind: 'dashed_area', x: 10, y: 3, w: 4, h: 3, badge: [13.25, 3.6], carrots: [[10.7, 5.48], [11.4, 5.48]] },
        { key: 'greenh',  name: 'теплица',    kind: 'building',    x: 11, y: 4, w: 2, h: 1, badge: [12.0, 4.5] },
        { key: 'shed',    name: 'сарай',      kind: 'building',    x: 0, y: 8, w: 3, h: 2, badge: [1.5, 9.0] },
        { key: 'garage',  name: 'гараж',      kind: 'building',    x: 9, y: 7, w: 4, h: 2, badge: [11.0, 8.0] }
      ],
      paveTiles: buildTileList([
        [6, 16, 12, 4],  // площадка перед воротами и гаражом (12×4 = 48)
        [10, 8, 1, 8],   // вертикальная дорожка от площадки вверх (8)
        [10, 8, 10, 1],  // горизонтальная дорожка вправо к огороду (9 новых)
        [7, 8, 3, 1],    // влево к дому (3 новых)
        [19, 6, 1, 2]    // подход к бане (2 новых)
      ]),
      descText: 'Ворота находятся в нижней части плана. Слева от ворот расположен сарай, справа — гараж с вымощенной площадкой перед ним. В левом верхнем углу стоит жилой дом, правее него растут яблони, а в правом верхнем углу — баня. Под баней пунктиром отмечен огород с теплицей внутри.'
    },
    {
      id: 'plot_C',
      cols: 15,
      rows: 10,
      cellMeters: 2,
      gateCells: [6, 8],
      objects: [
        {
          key: 'house', name: 'жилой дом', kind: 'building',
          rects: [{ x: 1, y: 1, w: 4, h: 3 }, { x: 1, y: 4, w: 2, h: 1 }],
          poly: [[1, 1], [5, 1], [5, 4], [3, 4], [3, 5], [1, 5]],
          badge: [3.0, 2.5]
        },
        { key: 'pond',    name: 'пруд',       kind: 'pond',        x: 6, y: 1, w: 3, h: 2, badge: [7.5, 2.0] },
        { key: 'bath',    name: 'баня',       kind: 'building',    x: 10, y: 1, w: 4, h: 2, badge: [12.0, 2.0] },
        { key: 'garden',  name: 'огород',     kind: 'dashed_area', x: 10, y: 3, w: 5, h: 3, badge: [13.9, 4.0], carrots: [[10.7, 5.48], [11.4, 5.48]] },
        { key: 'greenh',  name: 'теплица',    kind: 'building',    x: 11, y: 4, w: 2, h: 1, badge: [12.0, 4.5] },
        { key: 'shed',    name: 'сарай',      kind: 'building',    x: 0, y: 8, w: 3, h: 2, badge: [1.5, 9.0] },
        { key: 'garage',  name: 'гараж',      kind: 'building',    x: 9, y: 7, w: 4, h: 2, badge: [11.0, 8.0] }
      ],
      paveTiles: buildTileList([
        [6, 16, 12, 4],  // площадка от сарая до гаража (12×4 = 48)
        [10, 8, 1, 8],   // центральная вертикальная дорожка (8)
        [10, 8, 10, 1],  // горизонтальная дорожка вправо к огороду (9 новых)
        [6, 8, 4, 1],    // влево к дому (4 новых)
        [19, 6, 1, 2]    // подход к бане (2 новых)
      ]),
      descText: 'Ворота находятся в нижней части плана. Слева от ворот стоит сарай, справа — вымощенная площадка и гараж. В левом верхнем углу расположен Г-образный жилой дом, правее него — пруд, в правом верхнем углу — баня. Ниже бани пунктиром отмечен огород, внутри которого стоит теплица.'
    }
  ];

  // Поиск строгих пифагоровых пар между ближайшими углами (поддерживает Г-образные объекты!)
  function findExactPythagoreanPairs(objects) {
    const pairs = [];
    const solid = objects.filter((o) => o.kind === 'building');
    for (let i = 0; i < solid.length; i++) {
      for (let j = i + 1; j < solid.length; j++) {
        const a = solid[i];
        const b = solid[j];
        const raList = getObjRects(a);
        const rbList = getObjRects(b);
        let bestDistSq = Infinity;
        let bestDx = 0;
        let bestDy = 0;
        for (const ra of raList) {
          for (const rb of rbList) {
            const dx = Math.max(0, rb.x - (ra.x + ra.w), ra.x - (rb.x + rb.w));
            const dy = Math.max(0, rb.y - (ra.y + ra.h), ra.y - (rb.y + rb.h));
            const dSq = dx * dx + dy * dy;
            if (dSq < bestDistSq) {
              bestDistSq = dSq;
              bestDx = dx;
              bestDy = dy;
            }
          }
        }
        if (bestDx > 0 && bestDy > 0) {
          const d = Math.round(Math.sqrt(bestDistSq));
          if (d * d === bestDistSq) {
            pairs.push({ a, b, dx: bestDx, dy: bestDy, distCells: d });
          }
        }
      }
    }
    return pairs;
  }

  function renderTreeSvg(cx, cy, scale) {
    const s = scale || 1;
    return `
      <g transform="translate(${cx.toFixed(1)}, ${cy.toFixed(1)}) scale(${s})">
        <path d="M 0 11 L 0 2" stroke="#111827" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M 0 5 L -4 2 M 0 4 L 4 1" stroke="#111827" stroke-width="1.2" stroke-linecap="round"/>
        <circle cx="0" cy="-3" r="5.5" fill="#111827"/>
        <circle cx="-5.2" cy="-1.2" r="4.2" fill="#111827"/>
        <circle cx="5.2" cy="-1.5" r="4.2" fill="#111827"/>
        <circle cx="-2.6" cy="-6.8" r="3.6" fill="#111827"/>
        <circle cx="2.8" cy="-6.5" r="3.4" fill="#111827"/>
      </g>
    `;
  }

  function renderCarrotSvg(cx, cy, scale) {
    const s = scale || 1;
    return `
      <g transform="translate(${cx.toFixed(1)}, ${cy.toFixed(1)}) scale(${s})">
        <path d="M -2.8 -3 L 2.8 -3 L 0 9 Z" fill="#111827"/>
        <path d="M 0 -3 L -3.5 -8 M 0 -3 L 0 -9.5 M 0 -3 L 3.5 -8" stroke="#111827" stroke-width="1.5" stroke-linecap="round"/>
      </g>
    `;
  }

  function renderPlotSvg(tpl, numMap, cellMeters) {
    const cell = 28;
    const tilePx = cell / 2; // 14px = ровно 1 м при 1 кл. = 2 м
    const padLeft = 22;
    const padTop = 18;
    const padBottom = 38;
    const legendW = 148;
    const plotW = tpl.cols * cell;
    const plotH = tpl.rows * cell;
    const w = padLeft + plotW + legendW;
    const h = padTop + plotH + padBottom;
    const ox = padLeft;
    const oy = padTop;
    const gridId = 'fipi-grid-' + Math.random().toString(36).slice(2, 8);

    // 1. Отдельные квадратные плитки 1 м × 1 м (точно по сетке!)
    const tileRects = tpl.paveTiles.map(([tx, ty]) => {
      return `<rect x="${ox + tx * tilePx}" y="${oy + ty * tilePx}" width="${tilePx}" height="${tilePx}" fill="#f5a855" stroke="#ffffff" stroke-width="1.15"/>`;
    }).join('');

    // 2. Пунктирные области (огород)
    const dashedAreas = tpl.objects.filter((o) => o.kind === 'dashed_area').map((o) => {
      const carrots = (o.carrots || []).map(([cx, cy]) => renderCarrotSvg(ox + cx * cell, oy + cy * cell, 0.9)).join('');
      return `
        <rect x="${ox + o.x * cell}" y="${oy + o.y * cell}" width="${o.w * cell}" height="${o.h * cell}" fill="none" stroke="#111827" stroke-width="2" stroke-dasharray="8,4"/>
        ${carrots}
      `;
    }).join('');

    // 3. Яблони и пруд
    const decorObjects = tpl.objects.filter((o) => o.kind === 'orchard' || o.kind === 'pond').map((o) => {
      if (o.kind === 'orchard') {
        return (o.trees || []).map(([tx, ty]) => renderTreeSvg(ox + tx * cell, oy + ty * cell, 0.95)).join('');
      }
      if (o.kind === 'pond') {
        const rx = ox + o.x * cell;
        const ry = oy + o.y * cell;
        const rw = o.w * cell;
        const rh = o.h * cell;
        const cy = ry + rh / 2;
        return `
          <rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" fill="#cfe5f5" stroke="#111827" stroke-width="1.8"/>
          <path d="M ${rx + 10} ${cy - 8} Q ${rx + rw * 0.35} ${cy - 13}, ${rx + rw * 0.5} ${cy - 8} T ${rx + rw - 10} ${cy - 8}" fill="none" stroke="#2f6690" stroke-width="1.3" stroke-linecap="round"/>
          <path d="M ${rx + 12} ${cy + 10} Q ${rx + rw * 0.35} ${cy + 5}, ${rx + rw * 0.5} ${cy + 10} T ${rx + rw - 12} ${cy + 10}" fill="none" stroke="#2f6690" stroke-width="1.3" stroke-linecap="round"/>
        `;
      }
      return '';
    }).join('');

    // 4. Капитальные постройки (строго по клеточкам, классический тёпло-коричневый ФИПИ #d99b66!)
    const buildings = tpl.objects.filter((o) => o.kind === 'building').map((o) => {
      const pts = getObjPolygonPoints(o, ox, oy, cell);
      return `<polygon points="${pts}" fill="#d99b66" stroke="#111827" stroke-width="2" stroke-linejoin="miter"/>`;
    }).join('');

    // 5. Цифры в белых кружках
    const badges = tpl.objects.map((o) => {
      const cx = ox + o.badge[0] * cell;
      const cy = oy + o.badge[1] * cell;
      const r = o.h === 1 ? 11.5 : 13;
      return `
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="#ffffff" stroke="#111827" stroke-width="1.9"/>
        <text x="${cx}" y="${cy + 4.8}" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="${r <= 12 ? 14 : 16}" font-weight="700" fill="#111827">${numMap[o.key]}</text>
      `;
    }).join('');

    // 6. Ворота (распахнутые створки вниз)
    const gx1 = ox + tpl.gateCells[0] * cell;
    const gx2 = ox + tpl.gateCells[1] * cell;
    const gy = oy + plotH;

    // 7. Легенда справа (чётко как на Решу ОГЭ!)
    const lx = ox + plotW + 24;
    const lyTile = oy + 26;
    const lyTrees = lyTile + 64;
    const lyGarden = lyTrees + 60;
    const lyScale = oy + plotH - 22;

    return `<div style="display:flex; justify-content:center;">
      <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="План садового участка" style="background:#ffffff; border-radius:8px; border:1px solid #cbd5e1; max-width:100%; height:auto;">
        <defs>
          <pattern id="${gridId}" x="${ox}" y="${oy}" width="${cell}" height="${cell}" patternUnits="userSpaceOnUse">
            <path d="M ${cell} 0 L 0 0 0 ${cell}" fill="none" stroke="#d1d5db" stroke-width="0.9"/>
          </pattern>
        </defs>
        <!-- Бумага в клетку (и внутри, и снаружи забора!) -->
        <rect x="0" y="0" width="${w}" height="${h}" fill="#ffffff"/>
        <rect x="0" y="0" width="${w}" height="${h}" fill="url(#${gridId})"/>
        <!-- Плитка 1×1 м -->
        ${tileRects}
        <!-- Пунктир огорода и морковки -->
        ${dashedAreas}
        <!-- Яблони и пруд -->
        ${decorObjects}
        <!-- Постройки -->
        ${buildings}
        <!-- Внешний забор -->
        <rect x="${ox}" y="${oy}" width="${plotW}" height="${plotH}" fill="none" stroke="#111827" stroke-width="2.6"/>
        <!-- Ворота (открытые створки) -->
        <line x1="${gx1}" y1="${gy}" x2="${gx2}" y2="${gy}" stroke="#ffffff" stroke-width="4.5"/>
        <line x1="${gx1}" y1="${gy}" x2="${gx1 + 11}" y2="${gy + 22}" stroke="#111827" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="${gx2}" y1="${gy}" x2="${gx2 - 11}" y2="${gy + 22}" stroke="#111827" stroke-width="2.2" stroke-linecap="round"/>
        <text x="${gx2 + 6}" y="${gy + 19}" text-anchor="start" font-family="Times New Roman, Georgia, serif" font-size="15" font-weight="400" fill="#111827">ворота</text>
        <!-- Номера объектов -->
        ${badges}
        <!-- Правая легенда (плитка, яблони, огород, масштаб 2 м) -->
        <rect x="${lx - 4}" y="${lyTile - 8}" width="132" height="${lyScale - lyTile + 54}" fill="#ffffff" fill-opacity="0.88" rx="4"/>
        <!-- плитка 2×2 -->
        <rect x="${lx + 2}" y="${lyTile}" width="${tilePx}" height="${tilePx}" fill="#f5a855" stroke="#ffffff" stroke-width="1.2"/>
        <rect x="${lx + 2 + tilePx}" y="${lyTile}" width="${tilePx}" height="${tilePx}" fill="#f5a855" stroke="#ffffff" stroke-width="1.2"/>
        <rect x="${lx + 2}" y="${lyTile + tilePx}" width="${tilePx}" height="${tilePx}" fill="#f5a855" stroke="#ffffff" stroke-width="1.2"/>
        <rect x="${lx + 2 + tilePx}" y="${lyTile + tilePx}" width="${tilePx}" height="${tilePx}" fill="#f5a855" stroke="#ffffff" stroke-width="1.2"/>
        <text x="${lx + 42}" y="${lyTile + 19}" font-family="Times New Roman, Georgia, serif" font-size="15" fill="#111827">плитка</text>
        <!-- яблони -->
        ${renderTreeSvg(lx + 10, lyTrees + 6, 0.85)}
        ${renderTreeSvg(lx + 26, lyTrees - 2, 0.95)}
        <text x="${lx + 44}" y="${lyTrees + 5}" font-family="Times New Roman, Georgia, serif" font-size="15" fill="#111827">яблони</text>
        <!-- огород -->
        ${renderCarrotSvg(lx + 10, lyGarden, 0.95)}
        ${renderCarrotSvg(lx + 21, lyGarden, 0.95)}
        <text x="${lx + 42}" y="${lyGarden + 5}" font-family="Times New Roman, Georgia, serif" font-size="15" fill="#111827">огород</text>
        <!-- масштаб 2 м (строго ширина 1 клетки!) -->
        <path d="M ${lx + 2} ${lyScale - 6} L ${lx + 2} ${lyScale + 2} L ${lx + 2 + cell} ${lyScale + 2} L ${lx + 2 + cell} ${lyScale - 6}" fill="none" stroke="#111827" stroke-width="2"/>
        <text x="${lx + 2 + cell / 2}" y="${lyScale + 20}" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="15" fill="#111827">${cellMeters} м</text>
      </svg>
    </div>`;
  }

  function genPlotSet() {
    const tpl = pickRandom(PLOT_TEMPLATES);
    const cellMeters = 2; // классический масштаб ФИПИ: 1 клетка = 2 м, 1 плитка = 1 м × 1 м

    // Перемешиваем номера 1..N случайным образом!
    const nums = shuffle(tpl.objects.map((_, idx) => idx + 1));
    const numMap = {};
    tpl.objects.forEach((o, idx) => {
      numMap[o.key] = nums[idx];
    });

    const svgHtml = renderPlotSvg(tpl, numMap, cellMeters);

    const contextHtml = `
      На плане изображено домохозяйство (садовый участок). Сторона каждой клетки на плане равна <strong>${cellMeters} м</strong>.
      Участок имеет прямоугольную форму, выезд и въезд осуществляются через единственные ворота.
      ${tpl.descText}
      Все дорожки внутри участка имеют ширину <strong>1 м</strong> и вымощены тротуарной плиткой размером <strong>1 м × 1 м</strong>.
    `.trim();

    // --- №1: Сопоставление 4 объектов и их номеров ---
    const coreKeys = ['house', 'garage', 'bath', 'shed'];
    const askObjs = shuffle(tpl.objects.filter((o) => coreKeys.includes(o.key))).slice(0, 4);
    const ans1Digits = askObjs.map((o) => String(numMap[o.key])).join('');
    const opt1 = makePermOptions(ans1Digits);
    const askNames = askObjs.map((o) => `<strong>${o.name}</strong>`).join(', ');

    const t1 = {
      subNum: 1,
      category: 'plot_1',
      catName: 'План участка · №1',
      answerType: 'digits',
      questionHtml: `Для объектов, указанных ниже, определите, какими цифрами они обозначены на плане. Запишите последовательность из 4 цифр без пробелов и запятых: ${askNames}.`,
      answer: ans1Digits,
      displayAnswer: opt1.displayAnswer,
      options: opt1.options,
      correctOptionIndex: opt1.correctOptionIndex,
      hint: 'Ориентируйтесь от ворот в нижней части плана: сверяйте «слева / справа / выше / ниже».',
      solutionSteps: [
        ...askObjs.map((o) => `Объект «${o.name}» обозначен на плане цифрой <strong>${numMap[o.key]}</strong>.`),
        `Итоговая последовательность цифр: <strong>${ans1Digits}</strong>.`
      ]
    };

    // --- №2: Количество упаковок тротуарной плитки ---
    const totalTiles = tpl.paveTiles.length; // точное число нарисованных плиток 1×1 м!
    const packSize = pickRandom([4, 5, 6, 8, 10, 12]);
    const ans2 = Math.ceil(totalTiles / packSize);
    const exactDiv = totalTiles / packSize;
    const opt2 = makeNumericOptions(ans2, [Math.floor(exactDiv), ans2 + 1, ans2 - 1, ans2 + 2, Math.max(1, ans2 - 2)], { isInteger: true, minVal: 1 });

    const t2 = {
      subNum: 2,
      category: 'plot_2',
      catName: 'План участка · №2',
      answerType: 'number',
      questionHtml: `Тротуарная плитка продаётся в упаковках по <strong>${packSize} штук</strong>. Сколько упаковок плитки понадобилось, чтобы выложить все дорожки и площадку перед гаражом?`,
      answer: ans2,
      displayAnswer: opt2.displayAnswer,
      options: opt2.options,
      correctOptionIndex: opt2.correctOptionIndex,
      hint: 'В одной большой клетке 2×2 м помещается 4 плитки 1×1 м; ширина дорожек — 1 плитка (половина клетки). Не забудьте округлить число упаковок вверх!',
      solutionSteps: [
        `Считаем все оранжевые плитки 1×1 м на плане (площадка + дорожки шириной 1 м): всего <strong>${totalTiles}</strong> плиток.`,
        `Делим на число плиток в одной упаковке: $\\frac{${totalTiles}}{${packSize}} = ${formatRuNum(exactDiv, 2)}$.`,
        `Поскольку нельзя купить часть упаковки, округляем вверх: <strong>${ans2}</strong>.`
      ]
    };

    // --- №3: Площадь выбранного объекта (включая Г-образный дом!) ---
    const areaCandidates = tpl.objects.filter((o) => o.kind === 'building' || o.kind === 'pond');
    const targetObj3 = pickRandom(areaCandidates);
    const rects3 = getObjRects(targetObj3);
    const cellsArea = getObjCellsArea(targetObj3);
    const cellAreaM2 = cellMeters * cellMeters; // 4 м²
    const ans3 = cellsArea * cellAreaM2;
    const opt3 = makeNumericOptions(ans3, [cellsArea, ans3 + cellAreaM2 * 2, Math.max(4, ans3 - cellAreaM2), ans3 + cellAreaM2, Math.round(ans3 / 2)], { isInteger: true, minVal: 1 });

    const areaExplain = rects3.length > 1
      ? `Разобьём Г-образную фигуру на ${rects3.length} прямоугольника: ${rects3.map((r) => `${r.w}×${r.h}=${r.w * r.h} кл.`).join(' + ')} = <strong>${cellsArea} кл.</strong>`
      : `Размеры объекта в клетках: ${rects3[0].w} × ${rects3[0].h} = <strong>${cellsArea} кл.</strong>`;

    const t3 = {
      subNum: 3,
      category: 'plot_3',
      catName: 'План участка · №3',
      answerType: 'number',
      questionHtml: `Найдите площадь, которую занимает <strong>${targetObj3.name}</strong> (объект №${numMap[targetObj3.key]}). Ответ дайте в квадратных метрах.`,
      answer: ans3,
      displayAnswer: opt3.displayAnswer,
      options: opt3.options,
      correctOptionIndex: opt3.correctOptionIndex,
      hint: 'Площадь одной клетки 2×2 м равна 4 м². Посчитайте число клеток внутри объекта и умножьте на 4.',
      solutionSteps: [
        areaExplain,
        `Площадь одной клетки (сторона ${cellMeters} м): $${cellMeters} \\cdot ${cellMeters} = ${cellAreaM2}$ м².`,
        `Итоговая площадь: $${cellsArea} \\cdot ${cellAreaM2} = \\mathbf{${ans3}}$ м².`
      ]
    };

    // --- №4: Расстояние между ближайшими углами (СТРОГАЯ пифагорова тройка!) ---
    const pythPairs = findExactPythagoreanPairs(tpl.objects);
    const pair4 = pythPairs[0];
    const distMeters = pair4.distCells * cellMeters;
    const dxM = pair4.dx * cellMeters;
    const dyM = pair4.dy * cellMeters;
    const opt4 = makeNumericOptions(distMeters, [pair4.distCells, dxM + dyM, distMeters + cellMeters, Math.max(1, distMeters - cellMeters), Math.round(distMeters * 1.4)], { isInteger: true, minVal: 1 });

    const t4 = {
      subNum: 4,
      category: 'plot_4',
      catName: 'План участка · №4',
      answerType: 'number',
      questionHtml: `Найдите расстояние от <strong>${pair4.a.name}</strong> (№${numMap[pair4.a.key]}) до <strong>${pair4.b.name}</strong> (№${numMap[pair4.b.key]}) — между двумя ближайшими точками по прямой. Ответ дайте в метрах.`,
      answer: distMeters,
      displayAnswer: opt4.displayAnswer,
      options: opt4.options,
      correctOptionIndex: opt4.correctOptionIndex,
      hint: 'Постройте прямоугольный треугольник по клеткам между ближайшими углами и примените теорему Пифагора.',
      solutionSteps: [
        `По горизонтали между ближайшими углами: ${pair4.dx} кл. ($${dxM}$ м). По вертикали: ${pair4.dy} кл. ($${dyM}$ м).`,
        `По теореме Пифагора: $d = \\sqrt{${pair4.dx}^2 + ${pair4.dy}^2} = \\sqrt{${pair4.dx * pair4.dx + pair4.dy * pair4.dy}} = ${pair4.distCells}$ кл.`,
        `Переводим в метры (1 клетка = ${cellMeters} м): $${pair4.distCells} \\cdot ${cellMeters} = \\mathbf{${distMeters}}$ м.`
      ]
    };

    // --- №5: Окупаемость газового отопления (обратный расчёт -> точное целое число часов!) ---
    const targetHours = pickRandom([250, 300, 400, 500, 600, 750, 800]);
    const gasPrice = pickRandom([5, 6]); // руб/м³
    const gasRate = pickRandom([1.2, 1.5, 2]); // м³/ч
    const elecPrice = pickRandom([4, 5, 6]); // руб/кВт·ч
    const gasCostPerH = roundToDecimals(gasRate * gasPrice, 2);
    const elecRateCandidates = [4, 5, 6, 8].filter((r) => r * elecPrice > gasCostPerH + 5);
    const elecRate = pickRandom(elecRateCandidates.length ? elecRateCandidates : [6]);
    const elecCostPerH = roundToDecimals(elecRate * elecPrice, 2);
    const savingPerH = roundToDecimals(elecCostPerH - gasCostPerH, 2);
    const initDiff = Math.round(targetHours * savingPerH);
    const elecInit = pickRandom([12000, 14000, 15000, 18000, 20000]);
    const gasInit = elecInit + initDiff;

    const heatTable = makeTableHtml(
      ['Отопление', 'Оборудование и монтаж', 'Средний расход', 'Стоимость топлива'],
      [
        ['Газовое', `${gasInit} руб.`, `${formatRuNum(gasRate, 1)} м³/ч`, `${gasPrice} руб./м³`],
        ['Электрическое', `${elecInit} руб.`, `${elecRate} кВт`, `${elecPrice} руб./кВт·ч`]
      ]
    );
    const opt5 = makeNumericOptions(targetHours, [targetHours + 50, targetHours - 50, targetHours + 100, targetHours * 2, Math.round(targetHours / 2)], { isInteger: true, minVal: 50 });

    const t5 = {
      subNum: 5,
      category: 'plot_5',
      catName: 'План участка · №5',
      answerType: 'number',
      questionHtml: `Хозяин участка планирует установить отопление: газовое или электрическое. Данные приведены в таблице ниже. Через сколько <strong>часов непрерывной работы</strong> экономия от использования газа вместо электричества компенсирует разность в стоимости установки оборудования?
        <div style="margin:12px 0; overflow-x:auto;">${heatTable}</div>`,
      answer: targetHours,
      displayAnswer: opt5.displayAnswer,
      options: opt5.options,
      correctOptionIndex: opt5.correctOptionIndex,
      hint: 'Найдите разницу в цене установки, затем стоимость 1 часа работы для каждого вида отопления и поделите одно на другое.',
      solutionSteps: [
        `Разница в стоимости оборудования и монтажа: $${gasInit} - ${elecInit} = ${initDiff}$ руб.`,
        `Стоимость 1 часа работы газа: $${formatRuNum(gasRate, 1)} \\cdot ${gasPrice} = ${formatRuNum(gasCostPerH, 2)}$ руб./ч.`,
        `Стоимость 1 часа работы электричества: $${elecRate} \\cdot ${elecPrice} = ${formatRuNum(elecCostPerH, 2)}$ руб./ч.`,
        `Экономия за 1 час: $${formatRuNum(elecCostPerH, 2)} - ${formatRuNum(gasCostPerH, 2)} = ${formatRuNum(savingPerH, 2)}$ руб./ч.`,
        `Срок окупаемости: $\\frac{${initDiff}}{${formatRuNum(savingPerH, 2)}} = \\mathbf{${targetHours}}$ ч.`
      ]
    };

    return {
      theme: 'plot',
      title: 'План участка',
      icon: '🏡',
      contextHtml,
      svgHtml,
      tableHtml: '',
      tasks: [t1, t2, t3, t4, t5]
    };
  }

  // ==================== СЮЖЕТ 3: ТАРИФЫ МОБИЛЬНОЙ СВЯЗИ ====================

  const MONTH_NAMES_GEN = [
    '', 'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
    'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'
  ];
  const MONTH_NAMES_NOM = [
    '', 'январь', 'февраль', 'март', 'апрель', 'май', 'июнь',
    'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'
  ];

  function renderTariffSvg(minutes, gbs, minLimit, gbLimit) {
    const w = 560;
    const h = 304;
    const ml = 54;
    const mr = 50;
    const mt = 24;
    const mb = 72;
    const cw = w - ml - mr;
    const ch = h - mt - mb;

    const maxMin = 400; // левая шкала 0..400 мин (шаг 50)
    const maxGb = 4;    // правая шкала 0..4 ГБ (шаг 0.5)

    const xOf = (m) => ml + ((m - 1) / 11) * cw;
    const yMin = (v) => mt + ch - (v / maxMin) * ch;
    const yGb = (v) => mt + ch - (v / maxGb) * ch;

    // Сетка по Y (шаги 50 мин / 0.5 ГБ — идеально совпадают!)
    let gridLines = '';
    for (let i = 0; i <= 8; i++) {
      const valM = i * 50;
      const valG = i * 0.5;
      const y = yMin(valM);
      gridLines += `<line x1="${ml}" y1="${y}" x2="${w - mr}" y2="${y}" stroke="${i === 0 ? '#334155' : '#cbd5e1'}" stroke-width="${i === 0 ? 1.5 : 1}"/>`;
      gridLines += `<text x="${ml - 8}" y="${y + 4}" text-anchor="end" font-family="Onest, sans-serif" font-size="11" font-weight="600" fill="#263f61">${valM}</text>`;
      gridLines += `<text x="${w - mr + 8}" y="${y + 4}" text-anchor="start" font-family="Onest, sans-serif" font-size="11" font-weight="600" fill="#b7464e">${formatRuNum(valG, 1)}</text>`;
    }

    // Вертикальные линии месяцев
    let monthLines = '';
    for (let m = 1; m <= 12; m++) {
      const x = xOf(m);
      monthLines += `<line x1="${x}" y1="${mt}" x2="${x}" y2="${mt + ch}" stroke="#e2e8f0" stroke-width="1"/>`;
      monthLines += `<text x="${x}" y="${mt + ch + 18}" text-anchor="middle" font-family="Onest, sans-serif" font-size="11" font-weight="700" fill="#1e293b">${m}</text>`;
    }

    // Линия лимита пакета (общая, если minLimit/maxMin === gbLimit/maxGb)
    const limYMin = yMin(minLimit);
    const limYGb = yGb(gbLimit);
    const limitLine = (Math.abs(limYMin - limYGb) < 1)
      ? `<line x1="${ml}" y1="${limYMin}" x2="${w - mr}" y2="${limYMin}" stroke="#0f766e" stroke-width="1.8" stroke-dasharray="6,4"/>`
      : `<line x1="${ml}" y1="${limYMin}" x2="${w - mr}" y2="${limYMin}" stroke="#263f61" stroke-width="1.4" stroke-dasharray="5,4" opacity="0.65"/>
         <line x1="${ml}" y1="${limYGb}" x2="${w - mr}" y2="${limYGb}" stroke="#b7464e" stroke-width="1.4" stroke-dasharray="5,4" opacity="0.65"/>`;

    // Полилинии
    const minPts = minutes.map((v, i) => `${xOf(i + 1).toFixed(1)},${yMin(v).toFixed(1)}`).join(' ');
    const gbPts = gbs.map((v, i) => `${xOf(i + 1).toFixed(1)},${yGb(v).toFixed(1)}`).join(' ');

    const minDots = minutes.map((v, i) => `<circle cx="${xOf(i + 1).toFixed(1)}" cy="${yMin(v).toFixed(1)}" r="4" fill="#263f61" stroke="#ffffff" stroke-width="1.2"/>`).join('');
    const gbDots = gbs.map((v, i) => {
      const cx = xOf(i + 1);
      const cy = yGb(v);
      return `<rect x="${(cx - 3.6).toFixed(1)}" y="${(cy - 3.6).toFixed(1)}" width="7.2" height="7.2" fill="#b7464e" stroke="#ffffff" stroke-width="1.1"/>`;
    }).join('');

    return `<div style="display:flex; justify-content:center;">
      <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="График расхода минут и гигабайтов по месяцам" style="background:#ffffff; border-radius:10px; border:1px solid #cbd5e1; max-width:100%; height:auto;">
        <rect x="0" y="0" width="${w}" height="${h}" fill="#ffffff"/>
        ${monthLines}
        ${gridLines}
        ${limitLine}
        <polyline points="${minPts}" fill="none" stroke="#263f61" stroke-width="2.4" stroke-linejoin="round"/>
        <polyline points="${gbPts}" fill="none" stroke="#b7464e" stroke-width="2.2" stroke-dasharray="7,4" stroke-linejoin="round"/>
        ${minDots}
        ${gbDots}
        <!-- Подписи осей -->
        <text x="${ml - 4}" y="${mt - 8}" text-anchor="start" font-family="Onest, sans-serif" font-size="11" font-weight="800" fill="#263f61">Минуты</text>
        <text x="${w - mr + 4}" y="${mt - 8}" text-anchor="end" font-family="Onest, sans-serif" font-size="11" font-weight="800" fill="#b7464e">ГБ</text>
        <text x="${ml + cw / 2}" y="${mt + ch + 34}" text-anchor="middle" font-family="Onest, sans-serif" font-size="11" font-weight="600" fill="#475569">Номер месяца (1 — январь, ..., 12 — декабрь)</text>
        <!-- Легенда -->
        <line x1="${ml}" y1="${h - 14}" x2="${ml + 22}" y2="${h - 14}" stroke="#263f61" stroke-width="2.5"/>
        <circle cx="${ml + 11}" cy="${h - 14}" r="3.5" fill="#263f61"/>
        <text x="${ml + 28}" y="${h - 10}" font-family="Onest, sans-serif" font-size="11" font-weight="600" fill="#1e293b">минуты (лев.)</text>

        <line x1="${ml + 132}" y1="${h - 14}" x2="${ml + 154}" y2="${h - 14}" stroke="#b7464e" stroke-width="2.2" stroke-dasharray="5,3"/>
        <rect x="${ml + 139.5}" y="${h - 17.5}" width="7" height="7" fill="#b7464e"/>
        <text x="${ml + 160}" y="${h - 10}" font-family="Onest, sans-serif" font-size="11" font-weight="600" fill="#1e293b">ГБ (прав.)</text>

        <line x1="${ml + 236}" y1="${h - 14}" x2="${ml + 258}" y2="${h - 14}" stroke="#0f766e" stroke-width="1.8" stroke-dasharray="5,3"/>
        <text x="${ml + 264}" y="${h - 10}" font-family="Onest, sans-serif" font-size="11" font-weight="600" fill="#1e293b">пакет (${minLimit} мин / ${formatRuNum(gbLimit, 1)} ГБ)</text>
      </svg>
    </div>`;
  }

  function genTariffSet() {
    // Выбираем пакет так, чтобы лимиты совпадали на одной горизонтальной линии (классика ФИПИ!)
    const limitPreset = pickRandom([
      { minLimit: 250, gbLimit: 2.5 },
      { minLimit: 300, gbLimit: 3.0 },
      { minLimit: 200, gbLimit: 2.0 }
    ]);
    const minLimit = limitPreset.minLimit;
    const gbLimit = limitPreset.gbLimit;
    const baseFee = pickRandom([300, 350, 400, 450]);
    const extraMinPrice = pickRandom([2, 3, 4]); // руб/мин
    const extraGbHalfPrice = pickRandom([50, 60, 75, 90, 100]); // руб за каждые 0,5 ГБ

    // Генерируем 12 месяцев минут (кратные 50, диапазон 100..400) и ГБ (кратные 0.5, диапазон 1..4)
    const minPool = [100, 150, 200, 250, 300, 350, 400];
    const gbPool = [1, 1.5, 2, 2.5, 3, 3.5, 4];

    // Гарантируем 4 уникальных значения минут среди месяцев 1..9 для задания №1
    const minutes = [];
    const gbs = [];
    for (let i = 0; i < 12; i++) {
      minutes.push(pickRandom(minPool));
      gbs.push(pickRandom(gbPool));
    }

    // Принудительно ставим 4 строго уникальных значения минут на 4 выбранных месяца из 1..9
    const uniqueMonthsIdx = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, 4);
    const distinctMinVals = shuffle(minPool).slice(0, 4);
    const reservedSet = new Set(distinctMinVals);
    const nonReserved = minPool.filter((v) => !reservedSet.has(v));
    for (let i = 0; i < 12; i++) {
      const pos = uniqueMonthsIdx.indexOf(i);
      if (pos !== -1) {
        minutes[i] = distinctMinVals[pos];
      } else if (reservedSet.has(minutes[i])) {
        // Меняем дубликат на значение не из пятёрки, чтобы ответ №1 был строго единственным!
        minutes[i] = pickRandom(nonReserved);
      }
    }

    // Гарантируем хотя бы 2 месяца с перерасходом (для №2 и №3)
    let overCount = 0;
    for (let i = 0; i < 12; i++) {
      if (minutes[i] > minLimit || gbs[i] > gbLimit) overCount++;
    }
    if (overCount < 2) {
      gbs[9] = Math.min(4, gbLimit + 0.5);
      gbs[10] = Math.min(4, gbLimit + 1.0);
    }

    // Гарантируем пару соседних месяцев (M -> M+1) с точным целым % изменения минут
    let pctPair = null;
    for (let i = 0; i < 11; i++) {
      const a = minutes[i];
      const b = minutes[i + 1];
      if (a !== b && a > 0) {
        const pct = ((b - a) / a) * 100;
        if (Math.abs(pct - Math.round(pct)) < 1e-9 && Math.abs(pct) <= 200) {
          pctPair = { m1: i + 1, m2: i + 2, v1: a, v2: b, pct: Math.round(pct) };
          break;
        }
      }
    }
    if (!pctPair) {
      // Настроим 11→12 (не трогаем месяцы 1..9 для №1!)
      const v1 = nonReserved.includes(200) ? 200 : minutes[10];
      const v2 = Math.min(400, v1 === 200 ? 300 : v1);
      if (v1 !== v2) {
        minutes[10] = v1;
        minutes[11] = v2;
        pctPair = { m1: 11, m2: 12, v1, v2, pct: Math.round(((v2 - v1) / v1) * 100) };
      } else {
        // Fallback: берём любую пару 1..12 с точным процентом
        for (let i = 0; i < 12 && !pctPair; i++) {
          for (let j = i + 1; j < 12 && !pctPair; j++) {
            const a = minutes[i];
            const b = minutes[j];
            if (a !== b) {
              const p = ((b - a) / a) * 100;
              if (Math.abs(p - Math.round(p)) < 1e-9) {
                pctPair = { m1: i + 1, m2: j + 1, v1: a, v2: b, pct: Math.round(p) };
              }
            }
          }
        }
      }
    }

    const svgHtml = renderTariffSvg(minutes, gbs, minLimit, gbLimit);
    const contextHtml = `
      На графике показан расход минут исходящих вызовов (сплошная синяя линия, <strong>левая ось</strong>) и мобильного интернета в ГБ (пунктирная красная линия, <strong>правая ось</strong>) абонента за каждый месяц года.
      По текущему тарифу абонентская плата составляет <strong>${baseFee} руб. в месяц</strong>. В пакет включены <strong>${minLimit} минут</strong> и <strong>${formatRuNum(gbLimit, 1)} ГБ</strong>.
      Сверх пакета: <strong>${extraMinPrice} руб./мин</strong> и <strong>${extraGbHalfPrice} руб. за каждые 0,5 ГБ</strong> (пакетами по 0,5 ГБ).
    `.trim();

    // --- №1: Сопоставление 4 уникальных значений минут (только месяцы 1..9!) ---
    const t1Items = uniqueMonthsIdx.map((mi) => ({ month: mi + 1, val: minutes[mi] }));
    const askItems1 = shuffle(t1Items);
    const ans1Digits = askItems1.map((it) => String(it.month)).join('');
    const opt1 = makePermOptions(ans1Digits);
    const pairsText1 = askItems1.map((it) => `<strong>${it.val} мин</strong>`).join(', ');

    const t1 = {
      subNum: 1,
      category: 'tariff_1',
      catName: 'Тарифы связи · №1',
      answerType: 'digits',
      questionHtml: `Пользуясь графиком, определите номера месяцев (от 1 до 9), в которые расход минут составил указанные значения. Запишите 4 цифры без пробелов: ${pairsText1}.`,
      answer: ans1Digits,
      displayAnswer: opt1.displayAnswer,
      options: opt1.options,
      correctOptionIndex: opt1.correctOptionIndex,
      hint: 'Смотрите по сплошной синей линии и левой вертикальной оси (минуты).',
      solutionSteps: [
        ...askItems1.map((it) => `Значение ${it.val} мин на синей линии соответствует месяцу <strong>${it.month}</strong> (${MONTH_NAMES_NOM[it.month]}).`),
        `Итоговый ответ: <strong>${ans1Digits}</strong>.`
      ]
    };

    // --- №2: Сколько месяцев превышен лимит пакета ---
    const mode2 = pickRandom(['minutes', 'gb', 'both']);
    let ans2 = 0;
    let q2Label = '';
    const matchedMonths = [];
    for (let i = 0; i < 12; i++) {
      const mOver = minutes[i] > minLimit;
      const gOver = gbs[i] > gbLimit;
      const hit = mode2 === 'minutes' ? mOver : (mode2 === 'gb' ? gOver : (mOver && gOver));
      if (hit) {
        ans2++;
        matchedMonths.push(i + 1);
      }
    }
    if (mode2 === 'minutes') q2Label = `расход минут превышал пакет (${minLimit} мин)`;
    else if (mode2 === 'gb') q2Label = `расход интернета превышал пакет (${formatRuNum(gbLimit, 1)} ГБ)`;
    else q2Label = `одновременно был превышен пакет и по минутам (${minLimit} мин), и по интернету (${formatRuNum(gbLimit, 1)} ГБ)`;

    const opt2 = makeNumericOptions(ans2, [ans2 + 1, ans2 - 1, ans2 + 2, 12 - ans2], { isInteger: true, minVal: 0 });
    const t2 = {
      subNum: 2,
      category: 'tariff_2',
      catName: 'Тарифы связи · №2',
      answerType: 'number',
      questionHtml: `Сколько месяцев в году ${q2Label}?`,
      answer: ans2,
      displayAnswer: opt2.displayAnswer,
      options: opt2.options,
      correctOptionIndex: opt2.correctOptionIndex,
      hint: 'Считайте точки, которые лежат СТРОГО выше зелёной пунктирной линии лимита.',
      solutionSteps: [
        `Проводим мысленно границу пакета (зелёная пунктирная линия): ${minLimit} мин / ${formatRuNum(gbLimit, 1)} ГБ.`,
        matchedMonths.length > 0
          ? `Условие выполняется в месяцах: <strong>${matchedMonths.join(', ')}</strong>.`
          : 'Ни в одном месяце условие не выполняется.',
        `Всего таких месяцев: <strong>${ans2}</strong>.`
      ]
    };

    // --- №3: Сколько рублей потратил в конкретном месяце (обязательно с переплатой!) ---
    const overMonths = [];
    for (let i = 0; i < 12; i++) {
      if (minutes[i] > minLimit || gbs[i] > gbLimit) overMonths.push(i);
    }
    const targetMIdx = pickRandom(overMonths);
    const mUsed = minutes[targetMIdx];
    const gUsed = gbs[targetMIdx];
    const extraM = Math.max(0, mUsed - minLimit);
    const extraG = Math.max(0, roundToDecimals(gUsed - gbLimit, 2));
    const extraGbPacks = Math.ceil(extraG / 0.5 - 1e-9);
    const costM = extraM * extraMinPrice;
    const costG = extraGbPacks * extraGbHalfPrice;
    const ans3 = baseFee + costM + costG;
    const opt3 = makeNumericOptions(ans3, [baseFee, ans3 - costM, ans3 - costG, ans3 + extraGbHalfPrice, ans3 - 50], { isInteger: true, minVal: baseFee });

    const MONTH_PREP = [
      '', 'январе', 'феврале', 'марте', 'апреле', 'мае', 'июне',
      'июле', 'августе', 'сентябре', 'октябре', 'ноябре', 'декабре'
    ];
    const t3 = {
      subNum: 3,
      category: 'tariff_3',
      catName: 'Тарифы связи · №3',
      answerType: 'number',
      questionHtml: `Сколько рублей потратил абонент на услуги связи в <strong>${MONTH_PREP[targetMIdx + 1]}</strong> (месяц №${targetMIdx + 1})?`,
      answer: ans3,
      displayAnswer: opt3.displayAnswer,
      options: opt3.options,
      correctOptionIndex: opt3.correctOptionIndex,
      hint: 'Сложите абонентскую плату и доплаты за минуты и каждые 0,5 ГБ сверх пакета.',
      solutionSteps: [
        `По графику в месяце №${targetMIdx + 1}: израсходовано <strong>${mUsed} мин</strong> и <strong>${formatRuNum(gUsed, 1)} ГБ</strong>.`,
        `Сверх пакета (${minLimit} мин, ${formatRuNum(gbLimit, 1)} ГБ): ${extraM} мин и ${formatRuNum(extraG, 1)} ГБ (${extraGbPacks} пакет(а) по 0,5 ГБ).`,
        `Доплата за минуты: $${extraM} \\cdot ${extraMinPrice} = ${costM}$ руб.; за интернет: $${extraGbPacks} \\cdot ${extraGbHalfPrice} = ${costG}$ руб.`,
        `Итого: $${baseFee} + ${costM} + ${costG} = \\mathbf{${ans3}}$ руб.`
      ]
    };

    // --- №4: На сколько процентов изменился расход минут ---
    const dirWord = pctPair.pct > 0 ? 'увеличился' : 'уменьшился';
    const ans4 = Math.abs(pctPair.pct);
    const opt4 = makeNumericOptions(ans4, [ans4 + 10, ans4 - 10, ans4 + 25, Math.round(Math.abs(pctPair.v2 - pctPair.v1)), ans4 * 2], { isInteger: true, minVal: 1 });

    const t4 = {
      subNum: 4,
      category: 'tariff_4',
      catName: 'Тарифы связи · №4',
      answerType: 'number',
      questionHtml: `На сколько процентов <strong>${dirWord}</strong> расход минут в месяце №${pctPair.m2} (${MONTH_NAMES_NOM[pctPair.m2]}) по сравнению с месяцем №${pctPair.m1} (${MONTH_NAMES_NOM[pctPair.m1]})?`,
      answer: ans4,
      displayAnswer: opt4.displayAnswer,
      options: opt4.options,
      correctOptionIndex: opt4.correctOptionIndex,
      hint: 'За 100% всегда принимается значение того месяца, с которым сравнивают.',
      solutionSteps: [
        `По графику: в месяце №${pctPair.m1} — ${pctPair.v1} мин (это 100%), в месяце №${pctPair.m2} — ${pctPair.v2} мин.`,
        `Изменение: $|${pctPair.v2} - ${pctPair.v1}| = ${Math.abs(pctPair.v2 - pctPair.v1)}$ мин.`,
        `В процентах: $\\frac{${Math.abs(pctPair.v2 - pctPair.v1)}}{${pctPair.v1}} \\cdot 100\\% = \\mathbf{${ans4}}\\%$.`
      ]
    };

    // --- №5: Выбор самого выгодного тарифа из 3 планов на весь год ---
    function calcYearCost(plan) {
      let sum = 0;
      for (let i = 0; i < 12; i++) {
        const em = Math.max(0, minutes[i] - plan.minLim);
        const eg = Math.max(0, roundToDecimals(gbs[i] - plan.gbLim, 2));
        const ep = Math.ceil(eg / 0.5 - 1e-9);
        sum += plan.fee + em * plan.pMin + ep * plan.pGbHalf;
      }
      return sum;
    }

    let plans;
    let costs;
    let guard = 0;
    do {
      guard++;
      plans = [
        { name: '«Старт»', fee: baseFee - 50, minLim: minLimit - 50, gbLim: gbLimit - 0.5, pMin: 4, pGbHalf: 100 },
        { name: '«Оптимум»', fee: baseFee, minLim: minLimit, gbLim: gbLimit, pMin: extraMinPrice, pGbHalf: extraGbHalfPrice },
        { name: '«Максимум»', fee: baseFee + 150, minLim: 400, gbLim: 4, pMin: 2, pGbHalf: 50 }
      ];
      if (guard > 1) {
        plans[0].fee += (guard % 3) * 20;
        plans[2].fee += ((guard + 1) % 3) * 30;
      }
      costs = plans.map(calcYearCost);
    } while (new Set(costs).size < 3 && guard < 15);

    const ans5 = Math.min.apply(null, costs);
    const bestPlanIdx = costs.indexOf(ans5);
    const planTable = makeTableHtml(
      ['Тариф', 'Абонентская плата', 'Включено минут', 'Включено ГБ', 'Сверх: мин / 0,5 ГБ'],
      plans.map((p) => [p.name, `${p.fee} руб.`, `${p.minLim}`, `${formatRuNum(p.gbLim, 1)}`, `${p.pMin} руб. / ${p.pGbHalf} руб.`])
    );
    const opt5 = makeNumericOptions(ans5, costs.filter((c) => c !== ans5).concat([ans5 + 300, ans5 - 300]), { isInteger: true, minVal: 1000 });

    const t5 = {
      subNum: 5,
      category: 'tariff_5',
      catName: 'Тарифы связи · №5',
      answerType: 'number',
      questionHtml: `В конце года абонент рассматривает переход на один из трёх тарифов (данные ниже). Считая, что его расход минут и ГБ будет точно таким же, как на графике, определите <strong>наименьшую годовую стоимость</strong> связи (в рублях).
        <div style="margin:12px 0; overflow-x:auto;">${planTable}</div>`,
      answer: ans5,
      displayAnswer: opt5.displayAnswer,
      options: opt5.options,
      correctOptionIndex: opt5.correctOptionIndex,
      hint: 'Посчитайте суммарную стоимость за 12 месяцев для каждого из трёх тарифов: 12 × абонентская плата + все переплаты сверх пакета.',
      solutionSteps: [
        `Тариф ${plans[0].name}: за 12 месяцев $${costs[0]}$ руб.`,
        `Тариф ${plans[1].name}: за 12 месяцев $${costs[1]}$ руб.`,
        `Тариф ${plans[2].name}: за 12 месяцев $${costs[2]}$ руб.`,
        `Самый выгодный вариант — тариф ${plans[bestPlanIdx].name}: <strong>${ans5}</strong> руб.`
      ]
    };

    return {
      theme: 'tariff',
      title: 'Тарифы мобильной связи',
      icon: '📱',
      contextHtml,
      svgHtml,
      tableHtml: '',
      tasks: [t1, t2, t3, t4, t5]
    };
  }

  // ==================== СЮЖЕТ 4: ПЛАН КВАРТИРЫ (в стиле ФИПИ / Решу ОГЭ) ====================

  // Классический масштаб ФИПИ: 1 клетка = 0,4 м (площадь 1 клетки = 0,16 м²)
  const APARTMENT_TEMPLATES = [
    {
      id: 'apt_A',
      cols: 20,
      rows: 15,
      cellMeters: 0.4,
      mainBox: { x: 0, y: 3, w: 20, h: 12 },
      rooms: [
        { key: 'loggia',  name: 'лоджия',   kind: 'loggia', x: 12, y: 0,  w: 8,  h: 3 },
        { key: 'living',  name: 'гостиная', kind: 'room',   x: 0,  y: 3,  w: 12, h: 7 },
        { key: 'kitchen', name: 'кухня',    kind: 'room',   x: 12, y: 3,  w: 8,  h: 7 },
        { key: 'pantry',  name: 'кладовая', kind: 'room',   x: 0,  y: 10, w: 5,  h: 5 },
        { key: 'hall',    name: 'коридор',  kind: 'hall',   x: 5,  y: 10, w: 10, h: 5 },
        { key: 'bath',    name: 'санузел',  kind: 'wet',    x: 15, y: 10, w: 5,  h: 5 }
      ],
      windows: [
        { side: 'h', x: 3,  y: 3,  len: 6 }, // гостиная сверху
        { side: 'h', x: 14, y: 0,  len: 4 }, // остекление лоджии
        { side: 'v', x: 0,  y: 5,  len: 3 }  // гостиная слева
      ],
      doors: [
        { side: 'h', x: 15, y: 3,  len: 2, swing: 'up' },    // кухня ↔ лоджия
        { side: 'h', x: 8,  y: 10, len: 2, swing: 'up' },    // коридор ↔ гостиная
        { side: 'h', x: 12, y: 10, len: 2, swing: 'up' },    // коридор ↔ кухня
        { side: 'v', x: 5,  y: 11, len: 2, swing: 'left' },  // коридор ↔ кладовая
        { side: 'v', x: 15, y: 11, len: 2, swing: 'right' }  // коридор ↔ санузел
      ],
      entrance: { side: 'h', x: 8, y: 15, len: 3 },
      descText: 'Вход в квартиру находится в коридоре. Слева от входа расположена кладовая, справа — санузел. Напротив входа, в глубине квартиры, находятся два просторных помещения: большая гостиная (слева) и кухня (справа). Из кухни есть выход на застеклённую лоджию.'
    },
    {
      id: 'apt_B',
      cols: 22,
      rows: 15,
      cellMeters: 0.4,
      mainBox: { x: 0, y: 3, w: 22, h: 12 },
      rooms: [
        { key: 'loggia',  name: 'лоджия',   kind: 'loggia', x: 0,  y: 0,  w: 10, h: 3 },
        { key: 'living',  name: 'гостиная', kind: 'room',   x: 0,  y: 3,  w: 10, h: 7 },
        { key: 'bedroom', name: 'спальня',  kind: 'room',   x: 10, y: 3,  w: 7,  h: 7 },
        { key: 'bath',    name: 'санузел',  kind: 'wet',    x: 17, y: 3,  w: 5,  h: 7 },
        { key: 'kitchen', name: 'кухня',    kind: 'room',   x: 0,  y: 10, w: 8,  h: 5 },
        { key: 'hall',    name: 'коридор',  kind: 'hall',   x: 8,  y: 10, w: 11, h: 5 },
        { key: 'pantry',  name: 'кладовая', kind: 'room',   x: 19, y: 10, w: 3,  h: 5 }
      ],
      windows: [
        { side: 'h', x: 2,  y: 0,  len: 6 }, // лоджия сверху
        { side: 'h', x: 12, y: 3,  len: 3 }, // спальня сверху
        { side: 'v', x: 0,  y: 11, len: 3 }  // кухня слева
      ],
      doors: [
        { side: 'h', x: 4,  y: 3,  len: 2, swing: 'up' },    // гостиная ↔ лоджия
        { side: 'h', x: 8,  y: 10, len: 2, swing: 'up' },    // коридор ↔ гостиная
        { side: 'h', x: 12, y: 10, len: 2, swing: 'up' },    // коридор ↔ спальня
        { side: 'h', x: 17, y: 10, len: 2, swing: 'up' },    // коридор ↔ санузел
        { side: 'v', x: 8,  y: 11, len: 2, swing: 'left' },  // коридор ↔ кухня
        { side: 'v', x: 19, y: 11, len: 2, swing: 'right' }  // коридор ↔ кладовая
      ],
      entrance: { side: 'h', x: 12, y: 15, len: 3 },
      descText: 'Вход в квартиру находится в коридоре. Слева от входа расположена кухня, справа — небольшая кладовая. Если пройти вперёд, напротив входа находится спальня, справа от неё — санузел, а слева — самая большая комната (гостиная), из которой можно выйти на застеклённую лоджию.'
    },
    {
      id: 'apt_C',
      cols: 18,
      rows: 14,
      cellMeters: 0.4,
      mainBox: { x: 0, y: 3, w: 18, h: 11 },
      rooms: [
        { key: 'loggia',  name: 'лоджия',   kind: 'loggia', x: 0,  y: 0, w: 10, h: 3 },
        { key: 'living',  name: 'гостиная', kind: 'room',   x: 0,  y: 3, w: 10, h: 6 },
        { key: 'kitchen', name: 'кухня',    kind: 'room',   x: 10, y: 3, w: 8,  h: 6 },
        { key: 'pantry',  name: 'кладовая', kind: 'room',   x: 0,  y: 9, w: 5,  h: 5 },
        { key: 'hall',    name: 'коридор',  kind: 'hall',   x: 5,  y: 9, w: 8,  h: 5 },
        { key: 'bath',    name: 'санузел',  kind: 'wet',    x: 13, y: 9, w: 5,  h: 5 }
      ],
      windows: [
        { side: 'h', x: 2,  y: 0, len: 6 }, // лоджия сверху
        { side: 'h', x: 12, y: 3, len: 4 }, // кухня сверху
        { side: 'v', x: 18, y: 5, len: 2 }  // кухня справа
      ],
      doors: [
        { side: 'h', x: 4,  y: 3,  len: 2, swing: 'up' },    // гостиная ↔ лоджия
        { side: 'h', x: 6,  y: 9,  len: 2, swing: 'up' },    // коридор ↔ гостиная
        { side: 'h', x: 10, y: 9,  len: 2, swing: 'up' },    // коридор ↔ кухня
        { side: 'v', x: 5,  y: 10, len: 2, swing: 'left' },  // коридор ↔ кладовая
        { side: 'v', x: 13, y: 10, len: 2, swing: 'right' }  // коридор ↔ санузел
      ],
      entrance: { side: 'h', x: 8, y: 14, len: 3 },
      descText: 'При входе в квартиру вы попадаете в коридор. Слева от коридора расположена кладовая, справа — санузел (их площади одинаковы). Прямо напротив входа находятся гостиная (слева, более широкая) и кухня (справа). Из гостиной ведёт дверь на застеклённую лоджию.'
    }
  ];

  function renderApartmentSvg(tpl, numMap) {
    const cell = 20; // компактная чёткая сетка (1 кл. = 0,4 м)
    const ox = 20;
    const oy = 18;
    const legendW = 138;
    const padBottom = 38;
    const planW = tpl.cols * cell;
    const planH = tpl.rows * cell;
    const w = ox + planW + legendW;
    const h = oy + planH + padBottom;
    const gridId = 'apt-grid-' + Math.random().toString(36).slice(2, 8);

    // 1. Заливки помещений (спокойные архитектурные оттенки ФИПИ)
    const roomFills = tpl.rooms.map((r) => {
      let fill = '#ffffff';
      if (r.kind === 'wet') fill = '#eef4f8';
      else if (r.kind === 'loggia') fill = '#faf6ee';
      else if (r.kind === 'hall') fill = '#f8f8f6';
      return `<rect x="${ox + r.x * cell}" y="${oy + r.y * cell}" width="${r.w * cell}" height="${r.h * cell}" fill="${fill}"/>`;
    }).join('');

    // 2. Перегородки всех комнат
    const partitions = tpl.rooms.map((r) => {
      const sw = r.kind === 'loggia' ? 2 : 2.2;
      return `<rect x="${ox + r.x * cell}" y="${oy + r.y * cell}" width="${r.w * cell}" height="${r.h * cell}" fill="none" stroke="#111827" stroke-width="${sw}"/>`;
    }).join('');

    // 3. Внешний жирный контур квартиры
    const mb = tpl.mainBox;
    const outerWall = `<rect x="${ox + mb.x * cell}" y="${oy + mb.y * cell}" width="${mb.w * cell}" height="${mb.h * cell}" fill="none" stroke="#111827" stroke-width="3.6"/>`;

    // 4. Окна (двойная линия остекления в проёме)
    const windowsSvg = tpl.windows.map((win) => {
      if (win.side === 'h') {
        const x1 = ox + win.x * cell;
        const x2 = x1 + win.len * cell;
        const y = oy + win.y * cell;
        return `
          <line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="#ffffff" stroke-width="5.2"/>
          <line x1="${x1}" y1="${y - 1.8}" x2="${x2}" y2="${y - 1.8}" stroke="#1e3a5f" stroke-width="1.3"/>
          <line x1="${x1}" y1="${y + 1.8}" x2="${x2}" y2="${y + 1.8}" stroke="#1e3a5f" stroke-width="1.3"/>
        `;
      } else {
        const y1 = oy + win.y * cell;
        const y2 = y1 + win.len * cell;
        const x = ox + win.x * cell;
        return `
          <line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" stroke="#ffffff" stroke-width="5.2"/>
          <line x1="${x - 1.8}" y1="${y1}" x2="${x - 1.8}" y2="${y2}" stroke="#1e3a5f" stroke-width="1.3"/>
          <line x1="${x + 1.8}" y1="${y1}" x2="${x + 1.8}" y2="${y2}" stroke="#1e3a5f" stroke-width="1.3"/>
        `;
      }
    }).join('');

    // 5. Межкомнатные двери (проём + полотно + дуга открывания)
    const doorsSvg = tpl.doors.map((d) => {
      const lenPx = d.len * cell;
      if (d.side === 'h') {
        const x1 = ox + d.x * cell;
        const x2 = x1 + lenPx;
        const y = oy + d.y * cell;
        const dy = d.swing === 'up' ? -lenPx : lenPx;
        const sweep = d.swing === 'up' ? 1 : 0;
        return `
          <line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="#ffffff" stroke-width="4.5"/>
          <line x1="${x1}" y1="${y}" x2="${x1}" y2="${y + dy}" stroke="#111827" stroke-width="1.8"/>
          <path d="M ${x1} ${y + dy} A ${lenPx} ${lenPx} 0 0 ${sweep} ${x2} ${y}" fill="none" stroke="#64748b" stroke-width="1" stroke-dasharray="3,2"/>
        `;
      } else {
        const y1 = oy + d.y * cell;
        const y2 = y1 + lenPx;
        const x = ox + d.x * cell;
        const dx = d.swing === 'left' ? -lenPx : lenPx;
        const sweep = d.swing === 'left' ? 0 : 1;
        return `
          <line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" stroke="#ffffff" stroke-width="4.5"/>
          <line x1="${x}" y1="${y1}" x2="${x + dx}" y2="${y1}" stroke="#111827" stroke-width="1.8"/>
          <path d="M ${x + dx} ${y1} A ${lenPx} ${lenPx} 0 0 ${sweep} ${x} ${y2}" fill="none" stroke="#64748b" stroke-width="1" stroke-dasharray="3,2"/>
        `;
      }
    }).join('');

    // 6. Входная дверь и стрелка «вход»
    const ent = tpl.entrance;
    const ex1 = ox + ent.x * cell;
    const ex2 = ex1 + ent.len * cell;
    const ey = oy + ent.y * cell;
    const emx = (ex1 + ex2) / 2;
    const entranceSvg = `
      <line x1="${ex1}" y1="${ey}" x2="${ex2}" y2="${ey}" stroke="#ffffff" stroke-width="5.5"/>
      <line x1="${ex1}" y1="${ey - 2}" x2="${ex1}" y2="${ey + 2}" stroke="#b7464e" stroke-width="2.4"/>
      <line x1="${ex2}" y1="${ey - 2}" x2="${ex2}" y2="${ey + 2}" stroke="#b7464e" stroke-width="2.4"/>
      <path d="M ${emx} ${ey + 16} L ${emx} ${ey - 2} M ${emx - 5} ${ey + 4} L ${emx} ${ey - 2} L ${emx + 5} ${ey + 4}" fill="none" stroke="#b7464e" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="${emx}" y="${ey + 30}" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#b7464e">вход</text>
    `;

    // 7. Кружки с номерами комнат
    const badges = tpl.rooms.map((r) => {
      const cx = ox + (r.x + r.w / 2) * cell;
      const cy = oy + (r.y + r.h / 2) * cell;
      const rad = r.w <= 3 ? 11 : 12.5;
      return `
        <circle cx="${cx}" cy="${cy}" r="${rad}" fill="#ffffff" stroke="#111827" stroke-width="1.8"/>
        <text x="${cx}" y="${cy + 4.8}" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="${rad <= 11.5 ? 13 : 15}" font-weight="700" fill="#111827">${numMap[r.key]}</text>
      `;
    }).join('');

    // 8. Правая легенда (окно, дверь, масштаб 0,4 м)
    const lx = ox + planW + 20;
    const lyWin = oy + 68;
    const lyDoor = lyWin + 54;
    const lyScale = oy + planH - 22;

    return `<div style="display:flex; justify-content:center;">
      <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="План квартиры" style="background:#ffffff; border-radius:8px; border:1px solid #cbd5e1; max-width:100%; height:auto;">
        <defs>
          <pattern id="${gridId}" x="${ox}" y="${oy}" width="${cell}" height="${cell}" patternUnits="userSpaceOnUse">
            <path d="M ${cell} 0 L 0 0 0 ${cell}" fill="none" stroke="#d1d5db" stroke-width="0.8"/>
          </pattern>
        </defs>
        <rect x="0" y="0" width="${w}" height="${h}" fill="#ffffff"/>
        ${roomFills}
        <rect x="0" y="0" width="${w}" height="${h}" fill="url(#${gridId})" opacity="0.9"/>
        ${partitions}
        ${outerWall}
        ${windowsSvg}
        ${doorsSvg}
        ${entranceSvg}
        ${badges}
        <!-- Легенда -->
        <rect x="${lx - 6}" y="${lyWin - 24}" width="118" height="${lyScale - lyWin + 68}" fill="#ffffff" fill-opacity="0.92" rx="4"/>
        <!-- окно -->
        <line x1="${lx}" y1="${lyWin}" x2="${lx + 30}" y2="${lyWin}" stroke="#111827" stroke-width="3.2"/>
        <line x1="${lx + 6}" y1="${lyWin}" x2="${lx + 24}" y2="${lyWin}" stroke="#ffffff" stroke-width="4.4"/>
        <line x1="${lx + 6}" y1="${lyWin - 1.6}" x2="${lx + 24}" y2="${lyWin - 1.6}" stroke="#1e3a5f" stroke-width="1.2"/>
        <line x1="${lx + 6}" y1="${lyWin + 1.6}" x2="${lx + 24}" y2="${lyWin + 1.6}" stroke="#1e3a5f" stroke-width="1.2"/>
        <text x="${lx + 38}" y="${lyWin + 5}" font-family="Times New Roman, Georgia, serif" font-size="14" fill="#111827">окно</text>
        <!-- дверь -->
        <line x1="${lx}" y1="${lyDoor}" x2="${lx + 30}" y2="${lyDoor}" stroke="#111827" stroke-width="2.4"/>
        <line x1="${lx + 7}" y1="${lyDoor}" x2="${lx + 23}" y2="${lyDoor}" stroke="#ffffff" stroke-width="3.8"/>
        <line x1="${lx + 7}" y1="${lyDoor}" x2="${lx + 7}" y2="${lyDoor - 15}" stroke="#111827" stroke-width="1.7"/>
        <path d="M ${lx + 7} ${lyDoor - 15} A 16 16 0 0 1 ${lx + 23} ${lyDoor}" fill="none" stroke="#64748b" stroke-width="1" stroke-dasharray="2.5,2"/>
        <text x="${lx + 38}" y="${lyDoor + 5}" font-family="Times New Roman, Georgia, serif" font-size="14" fill="#111827">дверь</text>
        <!-- масштаб 0,4 м (строго ширина 1 клетки!) -->
        <path d="M ${lx + 4} ${lyScale - 6} L ${lx + 4} ${lyScale + 2} L ${lx + 4 + cell} ${lyScale + 2} L ${lx + 4 + cell} ${lyScale - 6}" fill="none" stroke="#111827" stroke-width="2"/>
        <text x="${lx + 4 + cell + 10}" y="${lyScale + 5}" font-family="Times New Roman, Georgia, serif" font-size="14" fill="#111827">0,4 м</text>
      </svg>
    </div>`;
  }

  function genApartmentSet() {
    const tpl = pickRandom(APARTMENT_TEMPLATES);
    const cellMeters = tpl.cellMeters; // 0,4 м
    const cellAreaM2 = roundToDecimals(cellMeters * cellMeters, 2); // 0,16 м²

    // Случайная перестановка номеров комнат
    const nums = shuffle(tpl.rooms.map((_, idx) => idx + 1));
    const numMap = {};
    tpl.rooms.forEach((r, idx) => {
      numMap[r.key] = nums[idx];
    });

    const svgHtml = renderApartmentSvg(tpl, numMap);
    const contextHtml = `
      На плане изображена схема квартиры. Сторона каждой клетки на плане равна <strong>0,4 м</strong>.
      ${tpl.descText}
      План выполнен строго по сетке; окна, двери и вход обозначены условными знаками справа.
    `.trim();

    // --- №1: Сопоставление 4 помещений и цифр на плане ---
    const askRooms1 = shuffle(tpl.rooms).slice(0, 4);
    const ans1Digits = askRooms1.map((r) => String(numMap[r.key])).join('');
    const opt1 = makePermOptions(ans1Digits);
    const askNames1 = askRooms1.map((r) => `<strong>${r.name}</strong>`).join(', ');

    const t1 = {
      subNum: 1,
      category: 'apartment_1',
      catName: 'План квартиры · №1',
      answerType: 'digits',
      questionHtml: `Для помещений, указанных ниже, определите, какими цифрами они обозначены на плане. Запишите последовательность из 4 цифр без пробелов и запятых: ${askNames1}.`,
      answer: ans1Digits,
      displayAnswer: opt1.displayAnswer,
      options: opt1.options,
      correctOptionIndex: opt1.correctOptionIndex,
      hint: 'Начинайте от красной стрелки «вход» в коридоре и последовательно проверяйте двери налево, направо и прямо.',
      solutionSteps: [
        ...askRooms1.map((r) => `Помещение «${r.name}» обозначено на плане цифрой <strong>${numMap[r.key]}</strong>.`),
        `Итоговая последовательность цифр: <strong>${ans1Digits}</strong>.`
      ]
    };

    // --- №2: Упаковки плитки / паркетной доски для выбранного помещения ---
    const floorRooms = tpl.rooms.filter((r) => ['hall', 'kitchen', 'bath', 'loggia', 'pantry'].includes(r.key));
    const room2 = pickRandom(floorRooms);
    const tilePresets = [
      { label: 'плитку размером 40 см × 40 см', perCell: 1, sizeDesc: '0,4 × 0,4 = 0,16 м² (ровно 1 плитка на клетку)' },
      { label: 'паркетную доску размером 20 см × 80 см', perCell: 1, sizeDesc: '0,2 × 0,8 = 0,16 м² (ровно 1 доска на клетку)' },
      { label: 'плитку размером 20 см × 40 см', perCell: 2, sizeDesc: '0,2 × 0,4 = 0,08 м² (2 плитки на клетку)' },
      { label: 'плитку размером 20 см × 20 см', perCell: 4, sizeDesc: '0,2 × 0,2 = 0,04 м² (4 плитки на клетку)' }
    ];
    const tp = pickRandom(tilePresets);
    const room2Cells = room2.w * room2.h;
    const room2Area = roundToDecimals(room2Cells * cellAreaM2, 2);
    const totalPieces = room2Cells * tp.perCell;
    const packSize = pickRandom([4, 5, 6, 8, 10, 12]);
    const ans2 = Math.ceil(totalPieces / packSize);
    const exactDiv = totalPieces / packSize;
    const opt2 = makeNumericOptions(ans2, [Math.floor(exactDiv), ans2 + 1, ans2 - 1, ans2 + 2, Math.max(1, ans2 - 2)], { isInteger: true, minVal: 1 });

    const ROOM_PREP = {
      loggia: 'лоджии',
      living: 'гостиной',
      bedroom: 'спальне',
      kitchen: 'кухне',
      hall: 'коридоре',
      bath: 'санузле',
      pantry: 'кладовой'
    };

    const q2Prep = room2.key === 'loggia' ? 'на <strong>лоджии</strong>' : `в <strong>${ROOM_PREP[room2.key]}</strong>`;
    const t2 = {
      subNum: 2,
      category: 'apartment_2',
      catName: 'План квартиры · №2',
      answerType: 'number',
      questionHtml: `Для покрытия пола ${q2Prep} (№${numMap[room2.key]}) используют <strong>${tp.label}</strong>. Она продаётся в упаковках по <strong>${packSize} штук</strong>. Сколько упаковок понадобится?`,
      answer: ans2,
      displayAnswer: opt2.displayAnswer,
      options: opt2.options,
      correctOptionIndex: opt2.correctOptionIndex,
      hint: `Одна клетка имеет размер 0,4 м × 0,4 м (площадь 0,16 м²). Посчитайте, сколько штук помещается в 1 клетке, и округлите число упаковок вверх!`,
      solutionSteps: [
        `Помещение «${room2.name}» занимает $${room2.w} \\times ${room2.h} = ${room2Cells}$ кл. ($${formatRuNum(room2Area, 2)}$ м²).`,
        `Размер одной единицы материала: ${tp.sizeDesc}.`,
        `Всего нужно: $${room2Cells} \\cdot ${tp.perCell} = ${totalPieces}$ шт.`,
        `Делим на размер упаковки: $\\frac{${totalPieces}}{${packSize}} = ${formatRuNum(exactDiv, 2)}$. Округляем вверх: <strong>${ans2}</strong>.`
      ]
    };

    // --- №3: Площадь выбранного помещения (в м², точный результат!) ---
    const room3 = pickRandom(tpl.rooms);
    const w3 = roundToDecimals(room3.w * cellMeters, 1);
    const h3 = roundToDecimals(room3.h * cellMeters, 1);
    const cells3 = room3.w * room3.h;
    const ans3 = roundToDecimals(cells3 * cellAreaM2, 2);
    const opt3 = makeNumericOptions(ans3, [
      roundToDecimals(ans3 + 0.64, 2),
      roundToDecimals(Math.max(0.16, ans3 - 0.64), 2),
      roundToDecimals(ans3 + 1.6, 2),
      roundToDecimals(cells3 * 0.4, 2)
    ], { decimals: 2, minVal: 0.16 });

    const ROOM_GEN = {
      loggia: 'лоджии',
      living: 'гостиной',
      bedroom: 'спальни',
      kitchen: 'кухни',
      hall: 'коридора',
      bath: 'санузла',
      pantry: 'кладовой'
    };

    const t3 = {
      subNum: 3,
      category: 'apartment_3',
      catName: 'План квартиры · №3',
      answerType: 'number',
      questionHtml: `Найдите площадь <strong>${ROOM_GEN[room3.key]}</strong> (помещение №${numMap[room3.key]}). Ответ дайте в квадратных метрах.`,
      answer: ans3,
      displayAnswer: opt3.displayAnswer,
      options: opt3.options,
      correctOptionIndex: opt3.correctOptionIndex,
      hint: 'Переведите длину и ширину в метры (умножив число клеток на 0,4 м) и перемножьте.',
      solutionSteps: [
        `В клетках: $${room3.w} \\times ${room3.h} = ${cells3}$ кл.`,
        `В метрах (1 кл. = 0,4 м): $${formatRuNum(w3, 1)}$ м × $${formatRuNum(h3, 1)}$ м.`,
        `Площадь: $S = ${formatRuNum(w3, 1)} \\cdot ${formatRuNum(h3, 1)} = \\mathbf{${formatRuNum(ans3, 2)}}$ м².`
      ]
    };

    // --- №4: На сколько процентов площадь одного помещения больше/меньше другого (строго целое %!) ---
    const pctPairs = [];
    for (let i = 0; i < tpl.rooms.length; i++) {
      for (let j = 0; j < tpl.rooms.length; j++) {
        if (i === j) continue;
        const a = tpl.rooms[i];
        const b = tpl.rooms[j];
        const areaA = a.w * a.h;
        const areaB = b.w * b.h;
        if (areaA === areaB) continue;
        const pct = ((areaA - areaB) / areaB) * 100;
        if (Math.abs(pct - Math.round(pct)) < 1e-9 && Math.abs(pct) <= 200) {
          pctPairs.push({ a, b, areaA, areaB, pct: Math.round(pct) });
        }
      }
    }
    const pair4 = pickRandom(pctPairs);
    const dirWord4 = pair4.pct > 0 ? 'больше' : 'меньше';
    const ans4 = Math.abs(pair4.pct);
    const opt4 = makeNumericOptions(ans4, [ans4 + 10, Math.max(1, ans4 - 10), ans4 + 25, Math.max(1, ans4 * 2), Math.max(1, Math.round(ans4 / 2))], { isInteger: true, minVal: 1 });

    const areaA_m2 = roundToDecimals(pair4.areaA * cellAreaM2, 2);
    const areaB_m2 = roundToDecimals(pair4.areaB * cellAreaM2, 2);
    const t4 = {
      subNum: 4,
      category: 'apartment_4',
      catName: 'План квартиры · №4',
      answerType: 'number',
      questionHtml: `На сколько процентов площадь <strong>${ROOM_GEN[pair4.a.key]}</strong> (№${numMap[pair4.a.key]}) <strong>${dirWord4}</strong> площади <strong>${ROOM_GEN[pair4.b.key]}</strong> (№${numMap[pair4.b.key]})?`,
      answer: ans4,
      displayAnswer: opt4.displayAnswer,
      options: opt4.options,
      correctOptionIndex: opt4.correctOptionIndex,
      hint: 'За 100% всегда принимается та площадь, с которой сравнивают (стоящая после слов «больше / меньше»). Отношение можно считать сразу в клетках!',
      solutionSteps: [
        `Площади в клетках (отношение совпадает с м²): ${pair4.a.name} — ${pair4.areaA} кл. ($${formatRuNum(areaA_m2, 2)}$ м²), ${pair4.b.name} — ${pair4.areaB} кл. ($${formatRuNum(areaB_m2, 2)}$ м²).`,
        `За 100% принимаем площадь ${ROOM_GEN[pair4.b.key]} (${pair4.areaB} кл.).`,
        `Разница: $|${pair4.areaA} - ${pair4.areaB}| = ${Math.abs(pair4.areaA - pair4.areaB)}$ кл.`,
        `В процентах: $\\frac{${Math.abs(pair4.areaA - pair4.areaB)}}{${pair4.areaB}} \\cdot 100\\% = \\mathbf{${ans4}}\\%$.`
      ]
    };

    // --- №5: Выбор стиральной машины (классическое задание ФИПИ!) ---
    const reqLoad = pickRandom([6, 7]);
    const reqMaxDepth = pickRandom([42, 45]);
    const models = [];
    let costs5 = [];
    let matchingIdxs = [];
    let guard = 0;
    do {
      guard++;
      const mData = [
        { code: 'А', load: reqLoad,     depth: reqMaxDepth - 2, price: pickRandom([24000, 25000, 26000, 27000]), conn: pickRandom([1500, 1700, 2000]), delivPct: pickRandom([0, 5, 10]) },
        { code: 'Б', load: reqLoad + 1, depth: reqMaxDepth,     price: pickRandom([23000, 24000, 25500, 26500]), conn: pickRandom([1200, 1500, 1800]), delivPct: pickRandom([0, 5, 10]) },
        { code: 'В', load: reqLoad - 1, depth: reqMaxDepth - 4, price: pickRandom([19000, 20000, 21000]),        conn: 1500,                           delivPct: 0 }, // дешевле, но НЕ подходит по загрузке!
        { code: 'Г', load: reqLoad + 1, depth: reqMaxDepth + 5, price: pickRandom([21000, 22000, 22500]),        conn: 1400,                           delivPct: 5 }  // дешевле, но НЕ подходит по глубине!
      ];
      models.length = 0;
      models.push(...shuffle(mData).map((m, idx) => ({ ...m, code: ['А', 'Б', 'В', 'Г'][idx] })));
      costs5 = models.map((m) => m.price + m.conn + Math.round((m.price * m.delivPct) / 100));
      matchingIdxs = models
        .map((m, i) => (m.load >= reqLoad && m.depth <= reqMaxDepth ? i : -1))
        .filter((i) => i !== -1);
    } while (
      (matchingIdxs.length < 2 || costs5[matchingIdxs[0]] === costs5[matchingIdxs[1]]) &&
      guard < 25
    );

    const validCosts = matchingIdxs.map((i) => costs5[i]);
    const ans5 = Math.min.apply(null, validCosts);
    const bestIdx5 = matchingIdxs[validCosts.indexOf(ans5)];
    const bestModel5 = models[bestIdx5];

    const wmTable = makeTableHtml(
      ['Модель', 'Загрузка (кг)', 'Глубина (см)', 'Цена (руб.)', 'Подключение', 'Доставка (% от цены)'],
      models.map((m) => [
        m.code,
        formatRuNum(m.load, 0),
        formatRuNum(m.depth, 0),
        m.price,
        `${m.conn} руб.`,
        m.delivPct === 0 ? 'бесплатно' : `${m.delivPct}%`
      ])
    );
    const opt5 = makeNumericOptions(ans5, costs5.filter((c) => c !== ans5).concat([ans5 + 1000, ans5 - 1000]), { isInteger: true, minVal: 5000 });

    const t5 = {
      subNum: 5,
      category: 'apartment_5',
      catName: 'План квартиры · №5',
      answerType: 'number',
      questionHtml: `Жилец планирует купить стиральную машину с загрузкой <strong>не менее ${reqLoad} кг</strong> и глубиной <strong>не более ${reqMaxDepth} см</strong>. В таблице приведены условия покупки и доставки. Сколько рублей будет стоить самый дешёвый подходящий вариант вместе с подключением и доставкой?
        <div style="margin:12px 0; overflow-x:auto;">${wmTable}</div>`,
      answer: ans5,
      displayAnswer: opt5.displayAnswer,
      options: opt5.options,
      correctOptionIndex: opt5.correctOptionIndex,
      hint: 'Сначала вычеркните модели, которые не проходят по загрузке или глубине, и только для оставшихся посчитайте: цена + подключение + доставка.',
      solutionSteps: [
        `Подходят по параметрам (загрузка ≥ ${reqLoad} кг, глубина ≤ ${reqMaxDepth} см): модели <strong>${matchingIdxs.map((i) => models[i].code).join(', ')}</strong>.`,
        ...matchingIdxs.map((i) => {
          const m = models[i];
          const deliv = Math.round((m.price * m.delivPct) / 100);
          return `Модель ${m.code}: $${m.price} + ${m.conn} + ${deliv} = ${costs5[i]}$ руб.`;
        }),
        `Наименьшая стоимость — у модели <strong>${bestModel5.code}</strong>: <strong>${ans5}</strong> руб.`
      ]
    };

    return {
      theme: 'apartment',
      title: 'План квартиры',
      icon: '🏢',
      contextHtml,
      svgHtml,
      tableHtml: '',
      tasks: [t1, t2, t3, t4, t5]
    };
  }

  // ==================== СЮЖЕТ 5: ПЛАН МЕСТНОСТИ (ДЕРЕВНИ И ДОРОГИ) ====================

  const ROAD_CONFIGS = [
    // Двойные пифагоровы тройки: AB и BD образуют прямой угол в B; AD и CD — оба целые!
    { AB: 9,  CB: 5,  BD: 12, AD: 15, CD: 13 },
    { AB: 16, CB: 9,  BD: 12, AD: 20, CD: 15 },
    { AB: 15, CB: 6,  BD: 8,  AD: 17, CD: 10 },
    { AB: 20, CB: 8,  BD: 15, AD: 25, CD: 17 }
  ];

  const VILLAGE_NAME_SETS = [
    ['Берёзовка', 'Дубки', 'Озёрная', 'Сосновка'],
    ['Калиновка', 'Лесная', 'Речная', 'Полевая'],
    ['Вязовка', 'Ильинка', 'Ключи', 'Заречье'],
    ['Ольхово', 'Солнечная', 'Луговая', 'Ясная']
  ];

  function renderRoadsSvg(cfg, numMap, flip) {
    const w = 480;
    const h = 300;
    const padX = 56;
    const padY = 46;
    const cw = w - padX * 2;
    const ch = h - padY * 2;

    // Масштабируем так, чтобы прямой угол в B выглядел естественно
    const sx = cw / cfg.AB;
    const sy = ch / cfg.BD;
    const scale = Math.min(sx, sy);
    const drawW = cfg.AB * scale;
    const drawH = cfg.BD * scale;
    const ox = (w - drawW) / 2;
    const oy = (h - drawH) / 2;

    // Координаты деревень (2 ориентации: flip=false -> B внизу-справа, flip=true -> B вверху-слева)
    const pt = flip
      ? {
          B: [ox, oy],
          C: [ox + cfg.CB * scale, oy],
          A: [ox + drawW, oy],
          D: [ox, oy + drawH]
        }
      : {
          B: [ox + drawW, oy + drawH],
          C: [ox + (cfg.AB - cfg.CB) * scale, oy + drawH],
          A: [ox, oy + drawH],
          D: [ox + drawW, oy]
        };

    const sq = 14;
    const rightAngleMark = flip
      ? `<path d="M ${pt.B[0] + sq} ${pt.B[1]} L ${pt.B[0] + sq} ${pt.B[1] + sq} L ${pt.B[0]} ${pt.B[1] + sq}" fill="none" stroke="#475569" stroke-width="1.4"/>`
      : `<path d="M ${pt.B[0] - sq} ${pt.B[1]} L ${pt.B[0] - sq} ${pt.B[1] - sq} L ${pt.B[0]} ${pt.B[1] - sq}" fill="none" stroke="#475569" stroke-width="1.4"/>`;

    const gridId = 'road-grid-' + Math.random().toString(36).slice(2, 8);
    const labels = ['A', 'B', 'C', 'D'].map((k) => {
      const [px, py] = pt[k];
      return `
        <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="15" fill="#ffffff" stroke="#111827" stroke-width="2.2"/>
        <text x="${px.toFixed(1)}" y="${(py + 5.2).toFixed(1)}" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="16" font-weight="700" fill="#111827">${numMap[k]}</text>
      `;
    }).join('');

    return `<div style="display:flex; justify-content:center;">
      <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Схема дорог между деревнями" style="background:#ffffff; border-radius:8px; border:1px solid #cbd5e1; max-width:100%; height:auto;">
        <defs>
          <pattern id="${gridId}" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#e2e8f0" stroke-width="0.9"/>
          </pattern>
        </defs>
        <rect x="0" y="0" width="${w}" height="${h}" fill="#ffffff"/>
        <rect x="0" y="0" width="${w}" height="${h}" fill="url(#${gridId})"/>
        <!-- Прямой угол на повороте -->
        ${rightAngleMark}
        <!-- Лесные и просёлочные дорожки (пунктир) -->
        <line x1="${pt.A[0]}" y1="${pt.A[1]}" x2="${pt.D[0]}" y2="${pt.D[1]}" stroke="#b7464e" stroke-width="2.2" stroke-dasharray="7,5"/>
        <line x1="${pt.C[0]}" y1="${pt.C[1]}" x2="${pt.D[0]}" y2="${pt.D[1]}" stroke="#b7464e" stroke-width="2" stroke-dasharray="5,4"/>
        <!-- Шоссе (жирная сплошная линия) -->
        <line x1="${pt.A[0]}" y1="${pt.A[1]}" x2="${pt.B[0]}" y2="${pt.B[1]}" stroke="#111827" stroke-width="3.6" stroke-linecap="round"/>
        <line x1="${pt.B[0]}" y1="${pt.B[1]}" x2="${pt.D[0]}" y2="${pt.D[1]}" stroke="#111827" stroke-width="3.6" stroke-linecap="round"/>
        <!-- Населённые пункты -->
        ${labels}
        <!-- Легенда снизу -->
        <line x1="78" y1="${h - 14}" x2="112" y2="${h - 14}" stroke="#111827" stroke-width="3.4"/>
        <text x="120" y="${h - 10}" font-family="Onest, sans-serif" font-size="11.5" font-weight="600" fill="#1e293b">шоссе</text>
        <line x1="210" y1="${h - 14}" x2="244" y2="${h - 14}" stroke="#b7464e" stroke-width="2.2" stroke-dasharray="6,4"/>
        <text x="252" y="${h - 10}" font-family="Onest, sans-serif" font-size="11.5" font-weight="600" fill="#1e293b">лесная / просёлочная дорожка</text>
      </svg>
    </div>`;
  }

  function genRoadsSet() {
    const cfg = pickRandom(ROAD_CONFIGS);
    const names = shuffle(pickRandom(VILLAGE_NAME_SETS));
    const nameOf = { A: names[0], B: names[1], C: names[2], D: names[3] };
    const nums = shuffle([1, 2, 3, 4]);
    const numMap = { A: nums[0], B: nums[1], C: nums[2], D: nums[3] };
    const flip = Math.random() < 0.5;
    const svgHtml = renderRoadsSvg(cfg, numMap, flip);

    const AC = cfg.AB - cfg.CB;
    const contextHtml = `
      На схеме изображены четыре населённых пункта: <strong>${nameOf.A}</strong>, <strong>${nameOf.B}</strong>, <strong>${nameOf.C}</strong> и <strong>${nameOf.D}</strong>.
      По прямому шоссе можно проехать из <strong>${nameOf.A}</strong> в <strong>${nameOf.B}</strong> мимо <strong>${nameOf.C}</strong>; расстояние от <strong>${nameOf.A}</strong> до <strong>${nameOf.C}</strong> равно <strong>${AC} км</strong>, а от <strong>${nameOf.C}</strong> до <strong>${nameOf.B}</strong> — <strong>${cfg.CB} км</strong>.
      В пункте <strong>${nameOf.B}</strong> шоссе поворачивает под прямым углом и ведёт в <strong>${nameOf.D}</strong> (расстояние <strong>${cfg.BD} км</strong>).
      От <strong>${nameOf.A}</strong> и <strong>${nameOf.C}</strong> в <strong>${nameOf.D}</strong> также ведут прямые лесные дорожки (показаны пунктиром).
    `.trim();

    // №1: Сопоставление 4 деревень и цифр
    const askOrder = shuffle(['A', 'B', 'C', 'D']);
    const ans1 = askOrder.map((k) => String(numMap[k])).join('');
    const opt1 = makePermOptions(ans1);
    const t1 = {
      subNum: 1,
      category: 'roads_1',
      catName: 'Дороги и деревни · №1',
      answerType: 'digits',
      questionHtml: `Определите, какими цифрами на схеме обозначены указанные населённые пункты. Запишите 4 цифры без пробелов: ${askOrder.map((k) => `<strong>${nameOf[k]}</strong>`).join(', ')}.`,
      answer: ans1,
      displayAnswer: opt1.displayAnswer,
      options: opt1.options,
      correctOptionIndex: opt1.correctOptionIndex,
      hint: `Точка поворота под прямым углом — это ${nameOf.B}. Между ${nameOf.A} и ${nameOf.B} на шоссе лежит ${nameOf.C}.`,
      solutionSteps: [
        `Поворот шоссе под прямым углом: <strong>${nameOf.B}</strong> → №${numMap.B}.`,
        `Точка на шоссе между ${nameOf.A} и ${nameOf.B}: <strong>${nameOf.C}</strong> → №${numMap.C}.`,
        `Крайние точки: <strong>${nameOf.A}</strong> → №${numMap.A}, <strong>${nameOf.D}</strong> → №${numMap.D}.`,
        `Последовательность для (${askOrder.map((k) => nameOf[k]).join(', ')}): <strong>${ans1}</strong>.`
      ]
    };

    // №2: Расстояние по шоссе от A до D
    const ans2 = cfg.AB + cfg.BD;
    const opt2 = makeNumericOptions(ans2, [cfg.AD, cfg.CB + cfg.BD, ans2 + cfg.CB, Math.max(2, ans2 - AC)], { isInteger: true, minVal: 2 });
    const t2 = {
      subNum: 2,
      category: 'roads_2',
      catName: 'Дороги и деревни · №2',
      answerType: 'number',
      questionHtml: `Сколько километров проедут путешественники, если поедут из <strong>${nameOf.A}</strong> в <strong>${nameOf.D}</strong> по <strong>шоссе</strong> (через ${nameOf.B})?`,
      answer: ans2,
      displayAnswer: opt2.displayAnswer,
      options: opt2.options,
      correctOptionIndex: opt2.correctOptionIndex,
      hint: `Сложите все отрезки шоссе: ${nameOf.A}–${nameOf.C}, ${nameOf.C}–${nameOf.B} и ${nameOf.B}–${nameOf.D}.`,
      solutionSteps: [
        `Отрезок ${nameOf.A}–${nameOf.B}: $${AC} + ${cfg.CB} = ${cfg.AB}$ км.`,
        `Отрезок ${nameOf.B}–${nameOf.D}: $${cfg.BD}$ км.`,
        `Весь путь по шоссе: $${cfg.AB} + ${cfg.BD} = \\mathbf{${ans2}}$ км.`
      ]
    };

    // №3: Прямое расстояние (AD или CD) по теореме Пифагора
    const useShort = Math.random() < 0.5;
    const kStart = useShort ? 'C' : 'A';
    const leg1 = useShort ? cfg.CB : cfg.AB;
    const ans3 = useShort ? cfg.CD : cfg.AD;
    const opt3 = makeNumericOptions(ans3, [leg1 + cfg.BD, ans3 + 2, Math.max(2, ans3 - 2), useShort ? cfg.AD : cfg.CD], { isInteger: true, minVal: 2 });
    const t3 = {
      subNum: 3,
      category: 'roads_3',
      catName: 'Дороги и деревни · №3',
      answerType: 'number',
      questionHtml: `Найдите расстояние от <strong>${nameOf[kStart]}</strong> до <strong>${nameOf.D}</strong> по прямой (по лесной дорожке). Ответ дайте в километрах.`,
      answer: ans3,
      displayAnswer: opt3.displayAnswer,
      options: opt3.options,
      correctOptionIndex: opt3.correctOptionIndex,
      hint: `Треугольник ${nameOf[kStart]}–${nameOf.B}–${nameOf.D} прямоугольный (прямой угол в ${nameOf.B}). Примените теорему Пифагора.`,
      solutionSteps: [
        `Катеты прямоугольного треугольника: $${leg1}$ км и $${cfg.BD}$ км.`,
        `По теореме Пифагора: $d = \\sqrt{${leg1}^2 + ${cfg.BD}^2} = \\sqrt{${leg1 * leg1} + ${cfg.BD * cfg.BD}} = \\sqrt{${ans3 * ans3}} = \\mathbf{${ans3}}$ км.`
      ]
    };

    // №4: Время в пути в минутах (строго целое число!)
    // Подберём скорость по грунтовке vDirt так, чтобы (distDirt / vDirt) * 60 было целым
    const distDirt = cfg.AD;
    const vDirtPool = [10, 12, 15, 20, 25, 30].filter((v) => (distDirt * 60) % v === 0);
    const vDirt = pickRandom(vDirtPool.length ? vDirtPool : [15]);
    const useMix = Math.random() < 0.5 && (AC * 60) % 20 === 0 && (cfg.CD * 60) % 15 === 0;
    let t4;
    if (useMix) {
      const tH = (AC * 60) / 20;
      const tD = (cfg.CD * 60) / 15;
      const ans4 = tH + tD;
      const opt4 = makeNumericOptions(ans4, [ans4 + 5, Math.max(2, ans4 - 5), ans4 + 10, tD, Math.round(ans4 * 1.2)], { isInteger: true, minVal: 1 });
      t4 = {
        subNum: 4,
        category: 'roads_4',
        catName: 'Дороги и деревни · №4',
        answerType: 'number',
        questionHtml: `Сколько <strong>минут</strong> затратят путешественники, если поедут из <strong>${nameOf.A}</strong> в <strong>${nameOf.D}</strong> через <strong>${nameOf.C}</strong> (по шоссе до ${nameOf.C} со скоростью <strong>20 км/ч</strong>, а затем по дорожке в ${nameOf.D} со скоростью <strong>15 км/ч</strong>)?`,
        answer: ans4,
        displayAnswer: opt4.displayAnswer,
        options: opt4.options,
        correctOptionIndex: opt4.correctOptionIndex,
        hint: 'Посчитайте время на каждом участке в часах ($t = s / v$) и переведите в минуты (× 60).',
        solutionSteps: [
          `Участок ${nameOf.A}–${nameOf.C} (${AC} км, 20 км/ч): $\\frac{${AC}}{20} \\cdot 60 = ${tH}$ мин.`,
          `Участок ${nameOf.C}–${nameOf.D} (${cfg.CD} км по т. Пифагора, 15 км/ч): $\\frac{${cfg.CD}}{15} \\cdot 60 = ${tD}$ мин.`,
          `Общее время: $${tH} + ${tD} = \\mathbf{${ans4}}$ мин.`
        ]
      };
    } else {
      const ans4 = (distDirt * 60) / vDirt;
      const opt4 = makeNumericOptions(ans4, [ans4 + 6, Math.max(2, ans4 - 6), ans4 + 10, Math.round(ans4 / 2), ans4 + 15], { isInteger: true, minVal: 1 });
      t4 = {
        subNum: 4,
        category: 'roads_4',
        catName: 'Дороги и деревни · №4',
        answerType: 'number',
        questionHtml: `Сколько <strong>минут</strong> затратят велосипедисты, если поедут из <strong>${nameOf.A}</strong> в <strong>${nameOf.D}</strong> напрямую по лесной дорожке со скоростью <strong>${vDirt} км/ч</strong>?`,
        answer: ans4,
        displayAnswer: opt4.displayAnswer,
        options: opt4.options,
        correctOptionIndex: opt4.correctOptionIndex,
        hint: 'Найдите длину гипотенузы AD по теореме Пифагора, затем вычислите $t = \\frac{s}{v} \\cdot 60$ минут.',
        solutionSteps: [
          `Длина прямой дороги ${nameOf.A}–${nameOf.D}: $\\sqrt{${cfg.AB}^2 + ${cfg.BD}^2} = ${distDirt}$ км.`,
          `Время в минутах: $\\frac{${distDirt}}{${vDirt}} \\cdot 60 = \\mathbf{${ans4}}$ мин.`
        ]
      };
    }

    // №5: Самый дешёвый продуктовый набор в 4 магазинах
    const items = [
      { name: 'Хлеб (1 буханка)', qty: 2, base: 45 },
      { name: 'Молоко (1 л)', qty: 2, base: 80 },
      { name: 'Сыр (1 кг)', qty: 0.5, base: 720 },
      { name: 'Яблоки (1 кг)', qty: 3, base: 110 }
    ];
    let storeCosts = [];
    let prices = [];
    let guard = 0;
    do {
      guard++;
      prices = items.map((it) => [0, 1, 2, 3].map(() => it.base + pickRandom([-10, -5, 0, 5, 10, 15])));
      storeCosts = [0, 1, 2, 3].map((si) => Math.round(items.reduce((s, it, ri) => s + it.qty * prices[ri][si], 0)));
    } while (new Set(storeCosts).size < 4 && guard < 20);

    const ans5 = Math.min.apply(null, storeCosts);
    const bestStoreIdx = storeCosts.indexOf(ans5);
    const vOrder = ['A', 'B', 'C', 'D'];
    const shopTable = makeTableHtml(
      ['Продукт', nameOf.A, nameOf.B, nameOf.C, nameOf.D],
      items.map((it, ri) => [it.name, ...prices[ri].map((p) => `${p} руб.`)])
    );
    const opt5 = makeNumericOptions(ans5, storeCosts.filter((c) => c !== ans5).concat([ans5 + 20]), { isInteger: true, minVal: 100 });
    const t5 = {
      subNum: 5,
      category: 'roads_5',
      catName: 'Дороги и деревни · №5',
      answerType: 'number',
      questionHtml: `В таблице указана стоимость продуктов в магазинах четырёх деревень. Путешественники хотят купить <strong>2 буханки хлеба, 2 л молока, 0,5 кг сыра и 3 кг яблок</strong>. Сколько рублей будет стоить <strong>самый дешёвый</strong> такой набор?
        <div style="margin:12px 0; overflow-x:auto;">${shopTable}</div>`,
      answer: ans5,
      displayAnswer: opt5.displayAnswer,
      options: opt5.options,
      correctOptionIndex: opt5.correctOptionIndex,
      hint: 'Умножьте цену каждого продукта на нужное количество (сыр — на 0,5!) и сравните суммы по столбцам.',
      solutionSteps: [
        ...vOrder.map((k, si) => `${nameOf[k]}: $${storeCosts[si]}$ руб.`),
        `Самый дешёвый набор — в деревне <strong>${nameOf[vOrder[bestStoreIdx]]}</strong>: <strong>${ans5}</strong> руб.`
      ]
    };

    return {
      theme: 'roads',
      archived: false,
      title: 'План местности (дороги и деревни)',
      icon: '🗺',
      contextHtml,
      svgHtml,
      tableHtml: '',
      tasks: [t1, t2, t3, t4, t5]
    };
  }

  // ==================== СЮЖЕТ 6: ШИНЫ (W/H R D) ====================

  function calcTireDiam(W, pct, dIn) {
    const H = (W * pct) / 100;
    const dMm = dIn * 25.4;
    return { H, dMm, D: 2 * H + dMm };
  }

  function renderTireSvg(markingStr) {
    const label = markingStr || '195/65 R15';
    const w = 560;
    const h = 216;
    const splitX = 248;
    const footY = 186;
    const pathId = 'tire-arc-' + Math.random().toString(36).slice(2, 8);

    // Рис. 1: полуколесо с протектором и надписью маркировки по дуге
    const r1Cx = 124;
    const r1Cy = 152;
    const r1Out = 92;
    const r1In = 46;
    let treadNotches = '';
    for (let i = 0; i <= 14; i++) {
      const deg = 180 + (180 * i) / 14;
      const rad = (deg * Math.PI) / 180;
      const nx = r1Cx + Math.cos(rad) * (r1Out + 3.5);
      const ny = r1Cy + Math.sin(rad) * (r1Out + 3.5);
      treadNotches += `<rect x="${(nx - 5).toFixed(1)}" y="${(ny - 3).toFixed(1)}" width="10" height="6" rx="1" fill="#111827" transform="rotate(${deg + 90}, ${nx.toFixed(1)}, ${ny.toFixed(1)})"/>`;
    }

    // Рис. 2: шина в 3/4 с шевронным протектором + вынесенный стальной диск + размерные стрелки D, d, H, B
    const tireX = 368;
    const tireW = 34;
    const tireMidX = tireX + tireW / 2;
    const tCy = 90;
    const outerRy = 66;
    const innerRy = 35;
    const topY = tCy - outerRy;
    const botY = tCy + outerRy;
    const dTopY = tCy - innerRy;
    const dBotY = tCy + innerRy;
    const sideRx = 18;

    let chevrons = '';
    for (let y = topY + 6; y <= botY - 8; y += 11) {
      const norm = Math.abs((y - tCy) / outerRy);
      const k = 1 - norm * 0.25;
      const dx = 13 * k;
      chevrons += `<path d="M ${tireMidX - dx} ${y + 3} Q ${tireMidX - 5} ${y - 3}, ${tireMidX - 2} ${y - 2} L ${tireMidX - 2} ${y + 1.5} Q ${tireMidX - 6} ${y + 1}, ${tireMidX - dx} ${y + 6.5} Z" fill="#ffffff"/>`;
      chevrons += `<path d="M ${tireMidX + dx} ${y + 3} Q ${tireMidX + 5} ${y - 3}, ${tireMidX + 2} ${y - 2} L ${tireMidX + 2} ${y + 1.5} Q ${tireMidX + 6} ${y + 1}, ${tireMidX + dx} ${y + 6.5} Z" fill="#ffffff"/>`;
    }

    const rimCx = 486;
    const rimRx = 20;
    const rimRy = innerRy + 5;
    let rimSlots = '';
    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI * 2 * i) / 8;
      const sx = rimCx + 4 + Math.cos(ang) * 11;
      const sy = tCy + Math.sin(ang) * 23;
      rimSlots += `<ellipse cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" rx="2.4" ry="4.1" fill="#ffffff" stroke="#111827" stroke-width="1"/>`;
    }
    let lugHoles = '';
    for (let i = 0; i < 5; i++) {
      const ang = (Math.PI * 2 * i) / 5 + 0.2;
      const lx = rimCx + 6 + Math.cos(ang) * 5.2;
      const ly = tCy + Math.sin(ang) * 10;
      lugHoles += `<circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="1.4" fill="#111827"/>`;
    }

    const arrowDefId = 'tire-arr-' + Math.random().toString(36).slice(2, 8);

    return `<div style="display:flex; justify-content:center;">
      <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Устройство автомобильного колеса и маркировка шины" style="background:#ffffff; border:1px solid #334155; max-width:100%; height:auto;">
        <defs>
          <path id="${pathId}" d="M ${r1Cx - 67} ${r1Cy} A 67 67 0 0 1 ${r1Cx + 67} ${r1Cy}"/>
          <clipPath id="half-tire-clip-${pathId}">
            <rect x="0" y="0" width="${splitX}" height="${r1Cy}"/>
          </clipPath>
          <marker id="${arrowDefId}" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 7 4 L 0 7 z" fill="#c96a2b"/>
          </marker>
        </defs>
        <rect x="0" y="0" width="${w}" height="${h}" fill="#ffffff"/>

        <!-- Рис. 1: полуколесо с маркировкой -->
        <g clip-path="url(#half-tire-clip-${pathId})">
          ${treadNotches}
          <circle cx="${r1Cx}" cy="${r1Cy}" r="${r1Out}" fill="#111827"/>
          <circle cx="${r1Cx}" cy="${r1Cy}" r="${r1In + 10}" fill="#52525b"/>
          <circle cx="${r1Cx}" cy="${r1Cy}" r="${r1In}" fill="#ffffff"/>
          <text font-family="Onest, Arial, sans-serif" font-size="16" font-weight="800" font-style="italic" fill="#ffffff" letter-spacing="1.2">
            <textPath href="#${pathId}" startOffset="50%" text-anchor="middle">${label}</textPath>
          </text>
        </g>

        <!-- Рис. 2: шина в 3/4 + вынесенный диск -->
        <line x1="${tireX + tireW + 16}" y1="${dTopY}" x2="${rimCx - 16}" y2="${dTopY}" stroke="#c96a2b" stroke-width="1.3" stroke-dasharray="6,4"/>
        <line x1="${tireX + tireW + 16}" y1="${dBotY}" x2="${rimCx - 16}" y2="${dBotY}" stroke="#c96a2b" stroke-width="1.3" stroke-dasharray="6,4"/>

        <ellipse cx="${tireX + tireW}" cy="${tCy}" rx="${sideRx}" ry="${outerRy}" fill="#111827"/>
        <rect x="${tireX}" y="${topY}" width="${tireW}" height="${outerRy * 2}" fill="#111827"/>
        <line x1="${tireMidX}" y1="${topY + 1}" x2="${tireMidX}" y2="${botY - 1}" stroke="#ffffff" stroke-width="1.8"/>
        ${chevrons}
        <ellipse cx="${tireX}" cy="${tCy}" rx="${sideRx - 2}" ry="${outerRy}" fill="#1f2937" stroke="#0f172a" stroke-width="1.2"/>
        <ellipse cx="${tireX + tireW}" cy="${tCy}" rx="12" ry="${innerRy}" fill="#374151" stroke="#0f172a" stroke-width="1"/>
        <ellipse cx="${tireX + tireW + 3}" cy="${tCy}" rx="9.5" ry="${innerRy - 3}" fill="#ffffff" stroke="#111827" stroke-width="1.2"/>
        <ellipse cx="${tireX + tireW}" cy="${tCy}" rx="${sideRx}" ry="${outerRy}" fill="none" stroke="#0f172a" stroke-width="1.2"/>
        <ellipse cx="${tireX}" cy="${tCy}" rx="8.5" ry="${innerRy}" fill="#ffffff" stroke="#111827" stroke-width="1.2"/>

        <!-- Вынесенный стальной диск -->
        <ellipse cx="${rimCx - 12}" cy="${tCy}" rx="${rimRx}" ry="${rimRy}" fill="#ffffff" stroke="#111827" stroke-width="1.6"/>
        <path d="M ${rimCx - 12} ${tCy - rimRy} L ${rimCx + 6} ${tCy - rimRy} A ${rimRx} ${rimRy} 0 0 1 ${rimCx + 6} ${tCy + rimRy} L ${rimCx - 12} ${tCy + rimRy}" fill="#ffffff" stroke="#111827" stroke-width="1.5"/>
        <ellipse cx="${rimCx - 10}" cy="${tCy}" rx="${rimRx - 5}" ry="${rimRy - 6}" fill="none" stroke="#475569" stroke-width="1"/>
        <ellipse cx="${rimCx + 6}" cy="${tCy}" rx="${rimRx}" ry="${rimRy}" fill="#ffffff" stroke="#111827" stroke-width="1.6"/>
        <ellipse cx="${rimCx + 6}" cy="${tCy}" rx="${rimRx - 3.5}" ry="${rimRy - 4.5}" fill="none" stroke="#111827" stroke-width="1.1"/>
        ${rimSlots}
        <ellipse cx="${rimCx + 6}" cy="${tCy}" rx="6.5" ry="13.5" fill="#f1f5f9" stroke="#111827" stroke-width="1.1"/>
        <ellipse cx="${rimCx + 6}" cy="${tCy}" rx="2.6" ry="5.2" fill="#ffffff" stroke="#111827" stroke-width="1.1"/>
        ${lugHoles}

        <!-- Размерные линии снаружи (D, d, H, B) -->
        <line x1="274" y1="${topY}" x2="${tireX + 2}" y2="${topY}" stroke="#c96a2b" stroke-width="1.1"/>
        <line x1="274" y1="${botY}" x2="${tireX + 2}" y2="${botY}" stroke="#c96a2b" stroke-width="1.1"/>
        <line x1="298" y1="${dTopY}" x2="${tireX}" y2="${dTopY}" stroke="#c96a2b" stroke-width="1.1"/>
        <line x1="298" y1="${dBotY}" x2="${tireX}" y2="${dBotY}" stroke="#c96a2b" stroke-width="1.1"/>

        <line x1="280" y1="${topY + 2}" x2="280" y2="${botY - 2}" stroke="#c96a2b" stroke-width="1.3" marker-start="url(#${arrowDefId})" marker-end="url(#${arrowDefId})"/>
        <text x="272" y="${tCy + 5}" text-anchor="end" font-family="Times New Roman, Georgia, serif" font-size="16" font-style="italic" fill="#111827">D</text>

        <line x1="305" y1="${dTopY + 2}" x2="305" y2="${dBotY - 2}" stroke="#c96a2b" stroke-width="1.3" marker-start="url(#${arrowDefId})" marker-end="url(#${arrowDefId})"/>
        <text x="297" y="${tCy + 5}" text-anchor="end" font-family="Times New Roman, Georgia, serif" font-size="16" font-style="italic" fill="#111827">d</text>

        <line x1="305" y1="${topY + 2}" x2="305" y2="${dTopY - 2}" stroke="#c96a2b" stroke-width="1.3" marker-start="url(#${arrowDefId})" marker-end="url(#${arrowDefId})"/>
        <line x1="305" y1="${dBotY + 2}" x2="305" y2="${botY - 2}" stroke="#c96a2b" stroke-width="1.3" marker-start="url(#${arrowDefId})" marker-end="url(#${arrowDefId})"/>
        <text x="313" y="${(dBotY + botY) / 2 + 5}" text-anchor="start" font-family="Times New Roman, Georgia, serif" font-size="15" font-style="italic" fill="#111827">H</text>

        <line x1="${tireX}" y1="${botY}" x2="${tireX}" y2="${botY + 18}" stroke="#c96a2b" stroke-width="1.1"/>
        <line x1="${tireX + tireW}" y1="${botY}" x2="${tireX + tireW}" y2="${botY + 18}" stroke="#c96a2b" stroke-width="1.1"/>
        <line x1="${tireX + 2}" y1="${botY + 12}" x2="${tireX + tireW - 2}" y2="${botY + 12}" stroke="#c96a2b" stroke-width="1.3" marker-start="url(#${arrowDefId})" marker-end="url(#${arrowDefId})"/>
        <text x="${tireMidX}" y="${botY + 26}" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="15" font-style="italic" fill="#111827">B</text>

        <!-- Рамка таблицы Рис. 1 | Рис. 2 -->
        <line x1="${splitX}" y1="0" x2="${splitX}" y2="${h}" stroke="#334155" stroke-width="1.2"/>
        <line x1="0" y1="${footY}" x2="${w}" y2="${footY}" stroke="#334155" stroke-width="1.2"/>
        <text x="14" y="${footY + 20}" font-family="Times New Roman, Georgia, serif" font-size="15" fill="#111827">Рис. 1</text>
        <text x="${splitX + 14}" y="${footY + 20}" font-family="Times New Roman, Georgia, serif" font-size="15" fill="#111827">Рис. 2</text>
      </svg>
    </div>`;
  }

  function makeTireTableHtml(discs, rows) {
    const trs = rows.map((r) => `<tr>${r.map((cell, i) => `<td style="padding:5px 12px; border:1px solid #475569; background:#ffffff; color:#111827; text-align:center; font-weight:${i === 0 ? 700 : 400}; white-space:nowrap;">${cell}</td>`).join('')}</tr>`).join('');
    return `<table style="border-collapse:collapse; margin:0 auto; font-size:13.5px; color:#111827; background:#ffffff; font-family:Onest, sans-serif;">
      <thead>
        <tr>
          <th rowspan="2" style="padding:6px 12px; border:1px solid #475569; background:#f8fafc; color:#111827; font-weight:700; text-align:center;">Ширина<br>шины (мм)</th>
          <th colspan="3" style="padding:5px 12px; border:1px solid #475569; background:#f8fafc; color:#111827; font-weight:700; text-align:center;">Диаметр диска (дюймы)</th>
        </tr>
        <tr>
          ${discs.map((d) => `<th style="padding:4px 12px; border:1px solid #475569; background:#f8fafc; color:#111827; font-weight:700; text-align:center;">${d}</th>`).join('')}
        </tr>
      </thead>
      <tbody>${trs}</tbody>
    </table>`;
  }

  function genTiresSet() {
    const preset = pickRandom([
      {
        factory: { W: 195, pct: 60, dIn: 15 },
        discs: [14, 15, 16],
        rows: [
          ['185', '185/65 R14', '185/60 R15', '—'],
          ['195', '195/60 R14', '195/55 R15', '195/50 R16'],
          ['205', '—',          '205/50 R15', '205/45 R16'],
          ['215', '—',          '—',          '215/45 R16']
        ],
        pair2: [{ W: 185, pct: 65, dIn: 15 }, { W: 205, pct: 55, dIn: 15 }],
        alt4: { W: 205, pct: 50, dIn: 16 }
      },
      {
        factory: { W: 205, pct: 55, dIn: 16 },
        discs: [15, 16, 17],
        rows: [
          ['185', '185/65 R15', '—',          '—'],
          ['195', '195/60 R15', '195/55 R16', '—'],
          ['205', '205/55 R15', '205/50 R16', '205/45 R17'],
          ['215', '—',          '215/50 R16', '215/45 R17']
        ],
        pair2: [{ W: 195, pct: 60, dIn: 16 }, { W: 215, pct: 50, dIn: 16 }],
        alt4: { W: 215, pct: 45, dIn: 17 }
      }
    ]);

    const fStr = `${preset.factory.W}/${preset.factory.pct} R${preset.factory.dIn}`;
    const svgHtml = renderTireSvg(fStr);
    const tableHtml = makeTireTableHtml(preset.discs, preset.rows);
    const contextHtml = `
      Автомобильное колесо, как правило, представляет из себя металлический диск с установленной на него резиновой шиной.
      На боковине шины наносится маркировка вида <strong>${fStr}</strong> (рис. 1): первое число — ширина шины <em>B</em> (мм), второе число — процентное отношение высоты боковины <em>H</em> к ширине шины (рис. 2), буква <em>R</em> означает радиальную конструкцию, а последнее число — диаметр диска <em>d</em> в дюймах (<strong>1 дюйм = 25,4 мм</strong>).
      Завод производит автомобили с шинами маркировки <strong>${fStr}</strong>. В таблице показаны разрешённые размеры шин для дисков разного диаметра.
    `.trim();

    // №1: Наименьшая или наибольшая ширина для указанного диаметра диска
    const colIdx = randInt(0, 2);
    const askMin = Math.random() < 0.5;
    const validWidths = preset.rows.filter((r) => r[colIdx + 1] !== '—').map((r) => Number(r[0]));
    const ans1 = askMin ? Math.min.apply(null, validWidths) : Math.max.apply(null, validWidths);
    const opt1 = makeNumericOptions(ans1, [175, 185, 195, 205, 215, 225].filter((v) => v !== ans1), { isInteger: true, minVal: 150 });
    const t1 = {
      subNum: 1,
      category: 'tires_1',
      catName: 'Шины · №1',
      answerType: 'number',
      questionHtml: `Какой <strong>${askMin ? 'наименьшей' : 'наибольшей'} ширины</strong> шины можно устанавливать на автомобиль, если диаметр диска равен <strong>${preset.discs[colIdx]} дюймов</strong>? Ответ дайте в миллиметрах.`,
      answer: ans1,
      displayAnswer: opt1.displayAnswer,
      options: opt1.options,
      correctOptionIndex: opt1.correctOptionIndex,
      hint: `Посмотрите на столбец «${preset.discs[colIdx]}″» и выберите ${askMin ? 'верхнюю' : 'нижнюю'} строку, где нет прочерка.`,
      solutionSteps: [
        `Для диаметра диска ${preset.discs[colIdx]}″ подходят шины шириной: <strong>${validWidths.join(', ')}</strong> мм.`,
        `${askMin ? 'Наименьшая' : 'Наибольшая'} из них: <strong>${ans1}</strong> мм.`
      ]
    };

    // №2: Разница радиусов двух шин (одинаковый диаметр диска -> d сокращается!)
    const [pA, pB] = preset.pair2;
    const calcA = calcTireDiam(pA.W, pA.pct, pA.dIn);
    const calcB = calcTireDiam(pB.W, pB.pct, pB.dIn);
    const ans2 = roundToDecimals(Math.abs(calcA.H - calcB.H), 2);
    const opt2 = makeNumericOptions(ans2, [
      roundToDecimals(ans2 * 2, 2),
      roundToDecimals(ans2 + 1.5, 2),
      roundToDecimals(Math.max(0.5, ans2 - 1), 2),
      roundToDecimals(ans2 + 2.5, 2)
    ], { decimals: 2, minVal: 0.1 });
    const t2 = {
      subNum: 2,
      category: 'tires_2',
      catName: 'Шины · №2',
      answerType: 'number',
      questionHtml: `На сколько миллиметров <strong>радиус</strong> колеса с шиной маркировки <strong>${pA.W}/${pA.pct} R${pA.dIn}</strong> отличается от радиуса колеса с шиной маркировки <strong>${pB.W}/${pB.pct} R${pB.dIn}</strong>?`,
      answer: ans2,
      displayAnswer: opt2.displayAnswer,
      options: opt2.options,
      correctOptionIndex: opt2.correctOptionIndex,
      hint: 'Так как диаметр диска одинаковый, разница радиусов равна разнице высот боковины $|H_1 - H_2|$.',
      solutionSteps: [
        `Высота боковины $H_1 = \\frac{${pA.W} \\cdot ${pA.pct}}{100} = ${formatRuNum(calcA.H, 2)}$ мм.`,
        `Высота боковины $H_2 = \\frac{${pB.W} \\cdot ${pB.pct}}{100} = ${formatRuNum(calcB.H, 2)}$ мм.`,
        `Разница радиусов: $|${formatRuNum(calcA.H, 2)} - ${formatRuNum(calcB.H, 2)}| = \\mathbf{${formatRuNum(ans2, 2)}}$ мм.`
      ]
    };

    // №3: Диаметр заводского колеса (в мм, округлённый до целого)
    const calcF = calcTireDiam(preset.factory.W, preset.factory.pct, preset.factory.dIn);
    const ans3 = Math.round(calcF.D);
    const opt3 = makeNumericOptions(ans3, [ans3 + 2, ans3 - 2, ans3 + 5, ans3 - 5, Math.round(calcF.H + calcF.dMm)], { isInteger: true, minVal: 400 });
    const t3 = {
      subNum: 3,
      category: 'tires_3',
      catName: 'Шины · №3',
      answerType: 'number',
      questionHtml: `Найдите диаметр колеса автомобиля, выходящего с завода (<strong>${fStr}</strong>). Ответ дайте в миллиметрах и округлите до целого числа.`,
      answer: ans3,
      displayAnswer: opt3.displayAnswer,
      options: opt3.options,
      correctOptionIndex: opt3.correctOptionIndex,
      hint: 'Считайте по формуле $D = 2 \\cdot H + d \\cdot 25{,}4$.',
      solutionSteps: [
        `Высота боковины: $H = \\frac{${preset.factory.W} \\cdot ${preset.factory.pct}}{100} = ${formatRuNum(calcF.H, 2)}$ мм.`,
        `Диаметр диска в мм: $d = ${preset.factory.dIn} \\cdot 25{,}4 = ${formatRuNum(calcF.dMm, 1)}$ мм.`,
        `Диаметр колеса: $D = 2 \\cdot ${formatRuNum(calcF.H, 2)} + ${formatRuNum(calcF.dMm, 1)} = ${formatRuNum(calcF.D, 2)}$ мм → округляем: <strong>${ans3}</strong>.`
      ]
    };

    // №4: На сколько % изменится пробег за 1 оборот колеса (равно изменению D в %!)
    const alt = preset.alt4;
    const calcAlt = calcTireDiam(alt.W, alt.pct, alt.dIn);
    const pctChange = ((calcAlt.D - calcF.D) / calcF.D) * 100;
    const ans4 = roundToDecimals(Math.abs(pctChange), 1);
    const dir4 = pctChange >= 0 ? 'увеличится' : 'уменьшится';
    const opt4 = makeNumericOptions(ans4, [
      roundToDecimals(ans4 + 0.3, 1),
      roundToDecimals(Math.max(0.1, ans4 - 0.3), 1),
      roundToDecimals(ans4 + 0.6, 1),
      roundToDecimals(ans4 + 1.0, 1)
    ], { decimals: 1, minVal: 0.1 });
    const t4 = {
      subNum: 4,
      category: 'tires_4',
      catName: 'Шины · №4',
      answerType: 'number',
      questionHtml: `На сколько процентов <strong>${dir4}</strong> пробег автомобиля при одном обороте колеса, если заменить заводские шины (<strong>${fStr}</strong>) на шины <strong>${alt.W}/${alt.pct} R${alt.dIn}</strong>? Ответ округлите до десятых.`,
      answer: ans4,
      displayAnswer: opt4.displayAnswer,
      options: opt4.options,
      correctOptionIndex: opt4.correctOptionIndex,
      hint: 'Длина окружности $C = \\pi D$, поэтому пробег изменяется ровно на столько же процентов, на сколько изменяется диаметр $D$!',
      solutionSteps: [
        `Заводской диаметр: $D_1 = ${formatRuNum(calcF.D, 2)}$ мм.`,
        `Новый диаметр (${alt.W}/${alt.pct} R${alt.dIn}): $D_2 = 2 \\cdot ${formatRuNum(calcAlt.H, 2)} + ${formatRuNum(calcAlt.dMm, 1)} = ${formatRuNum(calcAlt.D, 2)}$ мм.`,
        `Изменение в %: $\\frac{|${formatRuNum(calcAlt.D, 2)} - ${formatRuNum(calcF.D, 2)}|}{${formatRuNum(calcF.D, 2)}} \\cdot 100\\% \\approx ${formatRuNum(Math.abs(pctChange), 3)}\\% \\approx \\mathbf{${formatRuNum(ans4, 1)}}\\%$.`
      ]
    };

    // №5: Самый выгодный автосервис (дорога + 4 колеса)
    let svcA, svcB, costA, costB;
    let g = 0;
    do {
      g++;
      svcA = { name: '«А»', road: pickRandom([200, 250, 300, 350]), rem: pickRandom([60, 70, 80]), chg: pickRandom([200, 220, 250]), bal: pickRandom([150, 180, 200]), ins: pickRandom([60, 70, 80]) };
      svcB = { name: '«Б»', road: pickRandom([400, 450, 500, 550]), rem: pickRandom([50, 60, 70]), chg: pickRandom([160, 180, 200]), bal: pickRandom([140, 160, 170]), ins: pickRandom([50, 60, 70]) };
      costA = svcA.road + 4 * (svcA.rem + svcA.chg + svcA.bal + svcA.ins);
      costB = svcB.road + 4 * (svcB.rem + svcB.chg + svcB.bal + svcB.ins);
    } while (costA === costB && g < 15);

    const ans5 = Math.min(costA, costB);
    const svcTable = makeTableHtml(
      ['Автосервис', 'Дорога туда и обратно', 'Снятие', 'Замена шины', 'Балансировка', 'Установка'],
      [
        [svcA.name, `${svcA.road} руб.`, `${svcA.rem} руб.`, `${svcA.chg} руб.`, `${svcA.bal} руб.`, `${svcA.ins} руб.`],
        [svcB.name, `${svcB.road} руб.`, `${svcB.rem} руб.`, `${svcB.chg} руб.`, `${svcB.bal} руб.`, `${svcB.ins} руб.`]
      ]
    );
    const opt5 = makeNumericOptions(ans5, [Math.max(costA, costB), ans5 + 200, ans5 - 200, ans5 + 400], { isInteger: true, minVal: 500 });
    const t5 = {
      subNum: 5,
      category: 'tires_5',
      catName: 'Шины · №5',
      answerType: 'number',
      questionHtml: `Владелец хочет заменить все <strong>4 колеса</strong> и выбирает между двумя автосервисами (цены на 1 колесо указаны в таблице). Сколько рублей он заплатит за <strong>самый дешёвый</strong> вариант с учётом дороги?
        <div style="margin:12px 0; overflow-x:auto;">${svcTable}</div>`,
      answer: ans5,
      displayAnswer: opt5.displayAnswer,
      options: opt5.options,
      correctOptionIndex: opt5.correctOptionIndex,
      hint: 'Не забудьте умножить стоимость работ на 4 колеса, а затраты на дорогу прибавить один раз!',
      solutionSteps: [
        `Сервис ${svcA.name}: $${svcA.road} + 4 \\cdot (${svcA.rem}+${svcA.chg}+${svcA.bal}+${svcA.ins}) = ${costA}$ руб.`,
        `Сервис ${svcB.name}: $${svcB.road} + 4 \\cdot (${svcB.rem}+${svcB.chg}+${svcB.bal}+${svcB.ins}) = ${costB}$ руб.`,
        `Самый дешёвый вариант: <strong>${ans5}</strong> руб.`
      ]
    };

    return {
      theme: 'tires',
      archived: false,
      title: 'Автомобильные шины (W/H R D)',
      icon: '🛞',
      contextHtml,
      svgHtml,
      tableHtml,
      tasks: [t1, t2, t3, t4, t5]
    };
  }

  // ==================== СЮЖЕТ 7: ПЕЧЬ ДЛЯ БАНИ ====================

  const ARCH_TRIPLES = [
    // halfW = w/2, d = R - h, R => h = R - d; strictly halfW^2 + d^2 = R^2
    { halfW: 12, d: 5,  R: 13 }, // w=24, h=8,  R=13
    { halfW: 15, d: 8,  R: 17 }, // w=30, h=9,  R=17
    { halfW: 16, d: 12, R: 20 }, // w=32, h=8,  R=20
    { halfW: 20, d: 15, R: 25 }, // w=40, h=10, R=25
    { halfW: 24, d: 7,  R: 25 }, // w=48, h=18, R=25
    { halfW: 24, d: 10, R: 26 }  // w=48, h=16, R=26
  ];

  function renderStoveSvg(arch, room) {
    const w = 480;
    const h = 230;
    const wallH = 54;
    const riseH = 38;
    const halfW = 68;
    const cx = 342;
    const botY = 186;
    const topWallY = botY - wallH;
    const peakY = topWallY - riseH;
    return `<div style="display:flex; justify-content:center;">
      <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Схема парного отделения и печи с аркой" style="background:#ffffff; border-radius:8px; border:1px solid #cbd5e1; max-width:100%; height:auto;">
        <rect x="0" y="0" width="${w}" height="${h}" fill="#ffffff"/>
        <!-- Слева: схема парного отделения -->
        <text x="115" y="28" text-anchor="middle" font-family="Onest, sans-serif" font-size="12" font-weight="800" fill="#1e293b">Парное отделение</text>
        <polygon points="44,158 148,158 148,74 44,74" fill="#f5ede4" stroke="#7c4a2d" stroke-width="2"/>
        <polygon points="148,74 186,52 186,136 148,158" fill="#e6d6c5" stroke="#7c4a2d" stroke-width="1.8"/>
        <polygon points="44,74 82,52 186,52 148,74" fill="#faf5ef" stroke="#7c4a2d" stroke-width="1.8"/>
        <text x="96" y="177" text-anchor="middle" font-family="Onest, sans-serif" font-size="11.5" font-weight="700" fill="#1e293b">L = ${formatRuNum(room.L, 1)} м</text>
        <text x="176" y="160" text-anchor="start" font-family="Onest, sans-serif" font-size="11" font-weight="700" fill="#1e293b">${formatRuNum(room.W, 1)} м</text>
        <text x="36" y="120" text-anchor="end" font-family="Onest, sans-serif" font-size="11" font-weight="700" fill="#1e293b">${formatRuNum(room.H, 1)} м</text>
        <!-- Справа: арка печи -->
        <text x="${cx}" y="28" text-anchor="middle" font-family="Onest, sans-serif" font-size="12" font-weight="800" fill="#1e293b">Кожух печи (вид спереди)</text>
        <path d="M ${cx - halfW} ${botY} L ${cx - halfW} ${topWallY} Q ${cx} ${peakY - 22} ${cx + halfW} ${topWallY} L ${cx + halfW} ${botY} Z" fill="#e2e8f0" stroke="#1e293b" stroke-width="2.2"/>
        <!-- Топка -->
        <rect x="${cx - 24}" y="${botY - 36}" width="48" height="36" fill="#334155" stroke="#0f172a" stroke-width="1.5"/>
        <!-- Пояснительные линии арки -->
        <line x1="${cx - halfW}" y1="${topWallY}" x2="${cx + halfW}" y2="${topWallY}" stroke="#263f61" stroke-width="1.5" stroke-dasharray="5,3"/>
        <line x1="${cx}" y1="${peakY}" x2="${cx}" y2="${topWallY}" stroke="#b7464e" stroke-width="2"/>
        <line x1="${cx}" y1="${topWallY + 26}" x2="${cx + halfW}" y2="${topWallY}" stroke="#0f766e" stroke-width="1.8" stroke-dasharray="4,3"/>
        <text x="${cx}" y="${botY + 18}" text-anchor="middle" font-family="Onest, sans-serif" font-size="11.5" font-weight="700" fill="#1e293b">ширина ${arch.halfW * 2} см</text>
        <text x="${cx + 8}" y="${topWallY - 12}" font-family="Onest, sans-serif" font-size="11" font-weight="700" fill="#b7464e">h=${arch.R - arch.d}</text>
        <text x="${cx + 38}" y="${topWallY + 22}" font-family="Times New Roman, serif" font-size="14" font-weight="700" fill="#0f766e">R = ?</text>
      </svg>
    </div>`;
  }

  function genStoveSet() {
    const room = pickRandom([
      { L: 3.5, W: 2.2, H: 2.0 }, // V = 15.4
      { L: 3.2, W: 2.5, H: 2.0 }, // V = 16.0
      { L: 3.0, W: 2.4, H: 2.2 }, // V = 15.84
      { L: 3.5, W: 2.0, H: 2.1 }  // V = 14.7
    ]);
    const vol = roundToDecimals(room.L * room.W * room.H, 2);
    const arch = pickRandom(ARCH_TRIPLES);
    const archH = arch.R - arch.d;
    const archW = arch.halfW * 2;

    const stoves = [
      { num: 1, type: 'Дровяная',     vMin: 8,  vMax: 12, mass: pickRandom([40, 42, 45]), price: pickRandom([18000, 19000, 20000]) },
      { num: 2, type: 'Дровяная',     vMin: 12, vMax: 18, mass: pickRandom([48, 50, 54]), price: pickRandom([21000, 22000, 24000]) },
      { num: 3, type: 'Электрическая', vMin: 10, vMax: 17, mass: pickRandom([15, 16, 18]), price: pickRandom([16000, 17000, 17500]) }
    ];
    const cableCost = pickRandom([5500, 6000, 6500, 7000]);
    const woodCost = stoves[1].price;
    const adjCableCost = (stoves[2].price + cableCost === woodCost) ? cableCost + 500 : cableCost;
    const elecCost = stoves[2].price + adjCableCost;
    const svgHtml = renderStoveSvg(arch, room);
    const tableHtml = makeTableHtml(
      ['Номер печи', 'Тип', 'Объём (м³)', 'Масса (кг)', 'Цена (руб.)'],
      stoves.map((s) => [s.num, s.type, `${s.vMin}–${s.vMax}`, s.mass, `${s.price}`])
    );

    const contextHtml = `
      Хозяин дачного участка строит баню с парным отделением длиной <strong>${formatRuNum(room.L, 1)} м</strong>, шириной <strong>${formatRuNum(room.W, 1)} м</strong> и высотой <strong>${formatRuNum(room.H, 1)} м</strong>.
      Для установки электрической печи потребуется подведение специального кабеля стоимостью <strong>${adjCableCost} руб.</strong>
      В таблице указаны характеристики трёх печей.
    `.trim();

    // №1: Сопоставление 3 масс (или цен) и номеров печей (3 цифры)
    const askByMass = Math.random() < 0.5;
    const vals1 = shuffle(stoves.map((s) => ({ num: s.num, val: askByMass ? s.mass : s.price })));
    const ans1 = vals1.map((v) => String(v.num)).join('');
    const opt1 = makePermOptions(ans1);
    const t1 = {
      subNum: 1,
      category: 'stove_1',
      catName: 'Печь для бани · №1',
      answerType: 'digits',
      questionHtml: `Установите соответствие между ${askByMass ? 'массами' : 'ценами'} и номерами печей. Запишите последовательность из 3 цифр без пробелов: ${vals1.map((v) => `<strong>${v.val} ${askByMass ? 'кг' : 'руб.'}</strong>`).join(', ')}.`,
      answer: ans1,
      displayAnswer: opt1.displayAnswer,
      options: opt1.options,
      correctOptionIndex: opt1.correctOptionIndex,
      hint: `Сверяйте указанные ${askByMass ? 'массы' : 'цены'} со столбцом «${askByMass ? 'Масса' : 'Цена'}» таблицы.`,
      solutionSteps: [
        ...vals1.map((v) => `${v.val} ${askByMass ? 'кг' : 'руб.'} → печь №<strong>${v.num}</strong>.`),
        `Итоговый ответ: <strong>${ans1}</strong>.`
      ]
    };

    // №2: Объём парного отделения (в м³)
    const opt2 = makeNumericOptions(vol, [roundToDecimals(vol + 1.2, 2), roundToDecimals(vol - 1.2, 2), roundToDecimals(room.L * room.W, 2), roundToDecimals(vol + 2, 2)], { decimals: 2, minVal: 1 });
    const t2 = {
      subNum: 2,
      category: 'stove_2',
      catName: 'Печь для бани · №2',
      answerType: 'number',
      questionHtml: 'Найдите <strong>объём</strong> парного отделения строящейся бани. Ответ дайте в кубических метрах.',
      answer: vol,
      displayAnswer: opt2.displayAnswer,
      options: opt2.options,
      correctOptionIndex: opt2.correctOptionIndex,
      hint: 'Объём прямоугольного параллелепипеда равен $V = L \\cdot W \\cdot H$.',
      solutionSteps: [
        `$V = ${formatRuNum(room.L, 1)} \\cdot ${formatRuNum(room.W, 1)} \\cdot ${formatRuNum(room.H, 1)} = \\mathbf{${formatRuNum(vol, 2)}}$ м³.`
      ]
    };

    // №3: Разница стоимости подходящей дровяной печи (№2) и электрической с кабелем (№3)
    const ans3 = Math.abs(elecCost - woodCost);
    const cheaperWord = elecCost > woodCost ? 'дешевле' : 'дороже';
    const opt3 = makeNumericOptions(ans3, [Math.abs(stoves[2].price - woodCost), ans3 + 500, Math.max(100, ans3 - 500), ans3 + 1000], { isInteger: true, minVal: 100 });
    const t3 = {
      subNum: 3,
      category: 'stove_3',
      catName: 'Печь для бани · №3',
      answerType: 'number',
      questionHtml: `На сколько рублей покупка дровяной печи, <strong>подходящей по объёму</strong> парного отделения, обойдётся ${cheaperWord} электрической с учётом установки кабеля?`,
      answer: ans3,
      displayAnswer: opt3.displayAnswer,
      options: opt3.options,
      correctOptionIndex: opt3.correctOptionIndex,
      hint: 'Проверьте, какой из двух дровяных печей подходит объём парной, и прибавьте стоимость кабеля к цене электропечи.',
      solutionSteps: [
        `Объём парной ${formatRuNum(vol, 2)} м³: подходит дровяная печь №2 (${stoves[1].vMin}–${stoves[1].vMax} м³), её цена ${woodCost} руб.`,
        `Электрическая печь №3 с кабелем: $${stoves[2].price} + ${adjCableCost} = ${elecCost}$ руб.`,
        `Разница: $|${elecCost} - ${woodCost}| = \\mathbf{${ans3}}$ руб.`
      ]
    };

    // №4: Скидка на печь №2 + доставка
    const discPct = pickRandom([10, 15, 20]);
    const deliv = pickRandom([800, 1000, 1200]);
    const discPrice = Math.round(stoves[1].price * (100 - discPct) / 100);
    const ans4 = discPrice + deliv;
    const opt4 = makeNumericOptions(ans4, [discPrice, stoves[1].price + deliv, ans4 + 500, Math.max(500, ans4 - 500)], { isInteger: true, minVal: 1000 });
    const t4 = {
      subNum: 4,
      category: 'stove_4',
      catName: 'Печь для бани · №4',
      answerType: 'number',
      questionHtml: `На дровяную печь №2 сделали скидку <strong>${discPct}%</strong>, а доставка стоит <strong>${deliv} руб.</strong> Сколько рублей заплатит хозяин за печь с доставкой?`,
      answer: ans4,
      displayAnswer: opt4.displayAnswer,
      options: opt4.options,
      correctOptionIndex: opt4.correctOptionIndex,
      hint: `Сначала найдите цену печи со скидкой (${100 - discPct}% от цены), затем прибавьте доставку.`,
      solutionSteps: [
        `Цена печи №2 со скидкой ${discPct}%: $${stoves[1].price} \\cdot ${formatRuNum((100 - discPct) / 100, 2)} = ${discPrice}$ руб.`,
        `Вместе с доставкой: $${discPrice} + ${deliv} = \\mathbf{${ans4}}$ руб.`
      ]
    };

    // №5: Радиус закругления арки (точная пифагорова тройка!)
    const ans5 = arch.R;
    const opt5 = makeNumericOptions(ans5, [ans5 + 2, ans5 - 2, arch.halfW, ans5 + 5, Math.max(5, ans5 - 4)], { isInteger: true, minVal: 5 });
    const t5 = {
      subNum: 5,
      category: 'stove_5',
      catName: 'Печь для бани · №5',
      answerType: 'number',
      questionHtml: `Ширина кожуха печи равна <strong>${archW} см</strong>, а высота дуги арки (стрела подъёма) над верхним краем боковой стенки составляет <strong>${archH} см</strong>. Найдите <strong>радиус закругления арки R</strong> (в сантиметрах).`,
      answer: ans5,
      displayAnswer: opt5.displayAnswer,
      options: opt5.options,
      correctOptionIndex: opt5.correctOptionIndex,
      hint: 'Составьте уравнение по теореме Пифагора: $R^2 = (R - h)^2 + (w/2)^2$.',
      solutionSteps: [
        `Половина ширины арки: $\\frac{${archW}}{2} = ${arch.halfW}$ см.`,
        `По теореме Пифагора: $R^2 = (R - ${archH})^2 + ${arch.halfW}^2$.`,
        `Раскрываем скобки: $R^2 = R^2 - ${2 * archH}R + ${archH * archH} + ${arch.halfW * arch.halfW}$.`,
        `$${2 * archH}R = ${archH * archH + arch.halfW * arch.halfW} \\implies R = \\mathbf{${ans5}}$ см.`
      ]
    };

    return {
      theme: 'stove',
      archived: false,
      title: 'Печь для бани',
      icon: '🔥',
      contextHtml,
      svgHtml,
      tableHtml,
      tasks: [t1, t2, t3, t4, t5]
    };
  }

  // ==================== СЮЖЕТ 8 (АРХИВ): ТЕПЛИЦА ====================

  function renderGreenhouseSvg(L, d, pathW, sideW, centerW) {
    const w = 480;
    const h = 215;
    const cx = 128;
    const baseY = 166;
    const Rpx = 80;
    return `<div style="display:flex; justify-content:center;">
      <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Схема арочной теплицы" style="background:#ffffff; border-radius:8px; border:1px solid #cbd5e1; max-width:100%; height:auto;">
        <rect x="0" y="0" width="${w}" height="${h}" fill="#ffffff"/>
        <!-- Фронтон (полуокружность) -->
        <text x="${cx}" y="26" text-anchor="middle" font-family="Onest, sans-serif" font-size="12" font-weight="800" fill="#1e293b">Фронтон (вход)</text>
        <path d="M ${cx - Rpx} ${baseY} A ${Rpx} ${Rpx} 0 0 1 ${cx + Rpx} ${baseY} Z" fill="#e6f4f1" stroke="#0f766e" stroke-width="2.4"/>
        <!-- Грядки и дорожки внутри -->
        <rect x="${cx - Rpx + 4}" y="${baseY - 12}" width="28" height="12" fill="#d9c6a3" stroke="#7c6844" stroke-width="1"/>
        <rect x="${cx - 24}" y="${baseY - 12}" width="48" height="12" fill="#d9c6a3" stroke="#7c6844" stroke-width="1"/>
        <rect x="${cx + Rpx - 32}" y="${baseY - 12}" width="28" height="12" fill="#d9c6a3" stroke="#7c6844" stroke-width="1"/>
        <!-- Дверь по центру -->
        <rect x="${cx - 18}" y="${baseY - 56}" width="36" height="44" fill="none" stroke="#1e293b" stroke-width="1.6" stroke-dasharray="4,3"/>
        <text x="${cx}" y="${baseY + 20}" text-anchor="middle" font-family="Onest, sans-serif" font-size="11.5" font-weight="700" fill="#1e293b">d = ${d} см (R = ${d / 2} см)</text>
        <text x="${cx}" y="${baseY + 36}" text-anchor="middle" font-family="Onest, sans-serif" font-size="10.5" fill="#475569">грядки: ${sideW} | ${centerW} | ${sideW}, дор.: ${pathW}</text>
        <!-- Каркас (вид сбоку/в перспективе) -->
        <text x="348" y="26" text-anchor="middle" font-family="Onest, sans-serif" font-size="12" font-weight="800" fill="#1e293b">Каркас из дуг</text>
        <path d="M 258 ${baseY} A 34 62 0 0 1 326 ${baseY}" fill="none" stroke="#0f766e" stroke-width="2"/>
        <path d="M 296 ${baseY - 16} A 34 62 0 0 1 364 ${baseY - 16}" fill="none" stroke="#0f766e" stroke-width="1.8" stroke-dasharray="4,3"/>
        <path d="M 334 ${baseY - 32} A 34 62 0 0 1 402 ${baseY - 32}" fill="none" stroke="#0f766e" stroke-width="1.8" stroke-dasharray="4,3"/>
        <path d="M 372 ${baseY - 48} A 34 62 0 0 1 440 ${baseY - 48}" fill="none" stroke="#0f766e" stroke-width="2"/>
        <line x1="258" y1="${baseY}" x2="372" y2="${baseY - 48}" stroke="#1e293b" stroke-width="2"/>
        <line x1="326" y1="${baseY}" x2="440" y2="${baseY - 48}" stroke="#1e293b" stroke-width="2"/>
        <line x1="292" y1="${baseY - 62}" x2="406" y2="${baseY - 110}" stroke="#0f766e" stroke-width="1.5" stroke-dasharray="4,3"/>
        <text x="356" y="${baseY + 20}" text-anchor="middle" font-family="Onest, sans-serif" font-size="11.5" font-weight="700" fill="#1e293b">длина L = ${L} см</text>
      </svg>
    </div>`;
  }

  function genGreenhouseSet() {
    const preset = pickRandom([
      { d: 300, L: 400, step: 60, pathW: 40, sideW: 50, centerW: 120 }, // 50+40+120+40+50 = 300
      { d: 300, L: 500, step: 70, pathW: 50, sideW: 45, centerW: 110 }, // 45+50+110+50+45 = 300
      { d: 320, L: 450, step: 60, pathW: 40, sideW: 60, centerW: 120 }, // 60+40+120+40+60 = 320
      { d: 280, L: 600, step: 80, pathW: 40, sideW: 50, centerW: 100 }  // 50+40+100+40+50 = 280
    ]);
    const R = preset.d / 2;
    const svgHtml = renderGreenhouseSvg(preset.L, preset.d, preset.pathW, preset.sideW, preset.centerW);
    const contextHtml = `
      <span style="display:inline-block; padding:2px 8px; border-radius:999px; background:#fef3c7; color:#92400e; font-size:11px; font-weight:800; margin-right:6px;">АРХИВ</span>
      Фермер строит арочную теплицу длиной <strong>L = ${preset.L} см</strong> и шириной <strong>d = ${preset.d} см</strong> (полуокружность радиуса <strong>R = ${R} см</strong>).
      Внутри теплицы делают три грядки: одну широкую центральную и две одинаковые узкие по бокам, разделённые двумя дорожками шириной <strong>${preset.pathW} см</strong> каждая.
      Для расчётов принимайте <strong>π ≈ 3,14</strong>.
    `.trim();

    // №1: Наименьшее количество дуг
    const spans = Math.ceil(preset.L / preset.step);
    const ans1 = spans + 1;
    const opt1 = makeNumericOptions(ans1, [spans, ans1 + 1, Math.max(2, ans1 - 1), ans1 + 2], { isInteger: true, minVal: 2 });
    const t1 = {
      subNum: 1,
      category: 'greenhouse_1',
      catName: 'Теплица (архив) · №1',
      answerType: 'number',
      questionHtml: `Какое наименьшее количество <strong>металлических дуг</strong> нужно заказать, чтобы расстояние между соседними дугами было <strong>не более ${preset.step} см</strong>?`,
      answer: ans1,
      displayAnswer: opt1.displayAnswer,
      options: opt1.options,
      correctOptionIndex: opt1.correctOptionIndex,
      hint: 'Разделите длину теплицы на максимальный шаг, округлите вверх (число пролётов) и прибавьте 1 (так как дуги стоят и по краям)!',
      solutionSteps: [
        `Число пролётов: $\\lceil ${preset.L} / ${preset.step} \\rceil = ${spans}$.`,
        `Количество дуг на 1 больше числа пролётов: $${spans} + 1 = \\mathbf{${ans1}}$.`
      ]
    };

    // №2: Длина одной полукруглой дуги (в метрах, до десятых)
    const arcCm = Math.PI * R;
    const arcExact = 3.14 * R;
    const ans2 = roundToDecimals(arcExact / 100, 1);
    const opt2 = makeNumericOptions(ans2, [roundToDecimals(ans2 + 0.3, 1), roundToDecimals(Math.max(0.5, ans2 - 0.3), 1), roundToDecimals(ans2 * 2, 1), roundToDecimals(ans2 + 0.6, 1)], { decimals: 1, minVal: 1 });
    const t2 = {
      subNum: 2,
      category: 'greenhouse_2',
      catName: 'Теплица (архив) · №2',
      answerType: 'number',
      questionHtml: 'Найдите длину одной полукруглой дуги каркаса. Ответ дайте в <strong>метрах</strong> и округлите до десятых (π ≈ 3,14).',
      answer: ans2,
      displayAnswer: opt2.displayAnswer,
      options: opt2.options,
      correctOptionIndex: opt2.correctOptionIndex,
      hint: 'Длина полуокружности равна $\\pi R$. Не забудьте перевести сантиметры в метры!',
      solutionSteps: [
        `В сантиметрах: $l = \\pi R \\approx 3{,}14 \\cdot ${R} = ${formatRuNum(arcExact, 2)}$ см.`,
        `В метрах (÷ 100): $${formatRuNum(arcExact / 100, 3)}$ м ≈ <strong>${formatRuNum(ans2, 1)}</strong> м.`
      ]
    };

    // №3: Площадь плёнки на крышу с запасом 10% (в м², до целого)
    const roofM2 = (3.14 * R * preset.L) / 10000;
    const withMargin = roofM2 * 1.1;
    const ans3 = Math.round(withMargin);
    const opt3 = makeNumericOptions(ans3, [Math.round(roofM2), ans3 + 2, Math.max(2, ans3 - 2), ans3 + 4], { isInteger: true, minVal: 2 });
    const t3 = {
      subNum: 3,
      category: 'greenhouse_3',
      catName: 'Теплица (архив) · №3',
      answerType: 'number',
      questionHtml: 'Найдите площадь плёнки, необходимой для покрытия <strong>арочной крыши</strong> (без учёта передней и задней стенок) с запасом <strong>10%</strong>. Ответ дайте в м² и округлите до целого числа.',
      answer: ans3,
      displayAnswer: opt3.displayAnswer,
      options: opt3.options,
      correctOptionIndex: opt3.correctOptionIndex,
      hint: 'Развёртка арочной крыши — прямоугольник со сторонами $l = \\pi R$ и $L$. Умножьте на 1,1 для запаса 10%.',
      solutionSteps: [
        `Площадь крыши без запаса: $S = \\frac{3{,}14 \\cdot ${R} \\cdot ${preset.L}}{10000} = ${formatRuNum(roofM2, 2)}$ м².`,
        `С запасом 10%: $${formatRuNum(roofM2, 2)} \\cdot 1{,}1 = ${formatRuNum(withMargin, 2)}$ м² → округляем: <strong>${ans3}</strong>.`
      ]
    };

    // №4: Ширина одной узкой грядки (см)
    const ans4 = preset.sideW;
    const opt4 = makeNumericOptions(ans4, [ans4 + 10, Math.max(10, ans4 - 10), preset.centerW, ans4 + 5], { isInteger: true, minVal: 10 });
    const t4 = {
      subNum: 4,
      category: 'greenhouse_4',
      catName: 'Теплица (архив) · №4',
      answerType: 'number',
      questionHtml: `Центральная грядка имеет ширину <strong>${preset.centerW} см</strong>, две дорожки — по <strong>${preset.pathW} см</strong>. Найдите ширину одной узкой боковой грядки (в см).`,
      answer: ans4,
      displayAnswer: opt4.displayAnswer,
      options: opt4.options,
      correctOptionIndex: opt4.correctOptionIndex,
      hint: 'Вычтите из ширины теплицы центральную грядку и обе дорожки, затем разделите пополам.',
      solutionSteps: [
        `На две узкие грядки остаётся: $${preset.d} - ${preset.centerW} - 2 \\cdot ${preset.pathW} = ${2 * preset.sideW}$ см.`,
        `Ширина одной узкой грядки: $\\frac{${2 * preset.sideW}}{2} = \\mathbf{${ans4}}$ см.`
      ]
    };

    // №5: Сколько упаковок плитки 20×20 см на обе дорожки
    const pathAreaCm2 = 2 * preset.pathW * preset.L;
    const tileCm2 = 20 * 20;
    const totalTiles = Math.ceil(pathAreaCm2 / tileCm2);
    const pack = pickRandom([6, 8, 10]);
    const ans5 = Math.ceil(totalTiles / pack);
    const opt5 = makeNumericOptions(ans5, [Math.floor(totalTiles / pack), ans5 + 1, ans5 + 2, Math.max(1, ans5 - 1)], { isInteger: true, minVal: 1 });
    const t5 = {
      subNum: 5,
      category: 'greenhouse_5',
      catName: 'Теплица (архив) · №5',
      answerType: 'number',
      questionHtml: `Обе дорожки внутри теплицы хотят выложить плиткой <strong>20 см × 20 см</strong> (площадь 400 см²). Плитка продаётся в упаковках по <strong>${pack} штук</strong>. Сколько упаковок нужно купить?`,
      answer: ans5,
      displayAnswer: opt5.displayAnswer,
      options: opt5.options,
      correctOptionIndex: opt5.correctOptionIndex,
      hint: 'Посчитайте площадь двух дорожек в см², разделите на 400 см² (получите число плиток) и разделите на размер упаковки с округлением вверх.',
      solutionSteps: [
        `Площадь двух дорожек: $2 \\cdot ${preset.pathW} \\cdot ${preset.L} = ${pathAreaCm2}$ см².`,
        `Число плиток: $\\lceil ${pathAreaCm2} / 400 \\rceil = ${totalTiles}$ шт.`,
        `Упаковок: $\\lceil ${totalTiles} / ${pack} \\rceil = \\mathbf{${ans5}}$.`
      ]
    };

    return {
      theme: 'greenhouse',
      archived: true,
      title: 'Теплица (архивный сюжет)',
      icon: '🌱',
      contextHtml,
      svgHtml,
      tableHtml: '',
      tasks: [t1, t2, t3, t4, t5]
    };
  }

  // ==================== СЮЖЕТ 9 (АРХИВ): ТЕРРАСА / ЛЕСТНИЦА ====================

  const STAIR_PRESETS = [
    // Все (L, H, rail) — точные пифагоровы тройки!
    { n: 5,  a: 32, h: 24, L: 160, H: 120, rail: 200 },
    { n: 6,  a: 40, h: 30, L: 240, H: 180, rail: 300 },
    { n: 5,  a: 48, h: 20, L: 240, H: 100, rail: 260 },
    { n: 10, a: 28, h: 21, L: 280, H: 210, rail: 350 }
  ];

  function renderTerraceSvg(st, W, D) {
    const w = 480;
    const h = 215;
    const sx0 = 42;
    const sy0 = 166;
    const stepW = 148 / st.n;
    const stepH = 98 / st.n;
    let stairsPath = `M ${sx0} ${sy0}`;
    for (let i = 0; i < st.n; i++) {
      stairsPath += ` L ${(sx0 + i * stepW).toFixed(1)} ${(sy0 - (i + 1) * stepH).toFixed(1)}`;
      stairsPath += ` L ${(sx0 + (i + 1) * stepW).toFixed(1)} ${(sy0 - (i + 1) * stepH).toFixed(1)}`;
    }
    stairsPath += ` L ${sx0 + 148} ${sy0} Z`;
    return `<div style="display:flex; justify-content:center;">
      <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Схема лестницы и террасы" style="background:#ffffff; border-radius:8px; border:1px solid #cbd5e1; max-width:100%; height:auto;">
        <rect x="0" y="0" width="${w}" height="${h}" fill="#ffffff"/>
        <!-- Вид сбоку: лестница -->
        <text x="116" y="26" text-anchor="middle" font-family="Onest, sans-serif" font-size="12" font-weight="800" fill="#1e293b">Лестница (вид сбоку)</text>
        <path d="${stairsPath}" fill="#f0e1d2" stroke="#7c4a2d" stroke-width="2"/>
        <!-- Перила (гипотенуза) -->
        <line x1="${sx0}" y1="${sy0}" x2="${sx0 + 148}" y2="${sy0 - 98}" stroke="#b7464e" stroke-width="2.2" stroke-dasharray="6,4"/>
        <text x="${sx0 + 74}" y="${sy0 + 18}" text-anchor="middle" font-family="Onest, sans-serif" font-size="11.5" font-weight="700" fill="#1e293b">L = ${st.L} см</text>
        <text x="${sx0 + 156}" y="${sy0 - 45}" text-anchor="start" font-family="Onest, sans-serif" font-size="11.5" font-weight="700" fill="#1e293b">H = ${st.H} см</text>
        <text x="${sx0 + 54}" y="${sy0 - 58}" text-anchor="middle" font-family="Onest, sans-serif" font-size="11" font-weight="700" fill="#b7464e">перила = ?</text>
        <!-- Вид сверху: настил террасы -->
        <text x="366" y="26" text-anchor="middle" font-family="Onest, sans-serif" font-size="12" font-weight="800" fill="#1e293b">Настил террасы (вид сверху)</text>
        <rect x="288" y="64" width="156" height="96" fill="#ece2d0" stroke="#7c4a2d" stroke-width="2"/>
        <line x1="288" y1="88" x2="444" y2="88" stroke="#c2a288" stroke-width="1"/>
        <line x1="288" y1="112" x2="444" y2="112" stroke="#c2a288" stroke-width="1"/>
        <line x1="288" y1="136" x2="444" y2="136" stroke="#c2a288" stroke-width="1"/>
        <text x="366" y="182" text-anchor="middle" font-family="Onest, sans-serif" font-size="11.5" font-weight="700" fill="#1e293b">${W} см × ${D} см</text>
      </svg>
    </div>`;
  }

  function genTerraceSet() {
    const st = pickRandom(STAIR_PRESETS);
    const W = pickRandom([400, 450, 500, 600]);
    const D = pickRandom([200, 240, 300]);
    const boardW = pickRandom([20, 25]);
    const svgHtml = renderTerraceSvg(st, W, D);
    const contextHtml = `
      <span style="display:inline-block; padding:2px 8px; border-radius:999px; background:#fef3c7; color:#92400e; font-size:11px; font-weight:800; margin-right:6px;">АРХИВ</span>
      К дому пристраивают деревянную террасу размером <strong>${W} см × ${D} см</strong> на высоте <strong>H = ${st.H} см</strong>.
      Ведущая к ней лестница имеет длину проекции <strong>L = ${st.L} см</strong> и состоит из одинаковых ступенек высотой <strong>${st.h} см</strong> и глубиной <strong>${st.a} см</strong>.
    `.trim();

    // №1: Число ступенек
    const ans1 = st.n;
    const opt1 = makeNumericOptions(ans1, [ans1 + 1, Math.max(2, ans1 - 1), ans1 + 2, ans1 + 3], { isInteger: true, minVal: 2 });
    const t1 = {
      subNum: 1,
      category: 'terrace_1',
      catName: 'Терраса (архив) · №1',
      answerType: 'number',
      questionHtml: `Сколько <strong>ступенек</strong> в лестнице, если общая высота подъёма равна <strong>${st.H} см</strong>, а высота одной ступеньки — <strong>${st.h} см</strong>?`,
      answer: ans1,
      displayAnswer: opt1.displayAnswer,
      options: opt1.options,
      correctOptionIndex: opt1.correctOptionIndex,
      hint: 'Разделите общую высоту подъёма $H$ на высоту одной ступеньки $h$.',
      solutionSteps: [`$n = \\frac{${st.H}}{${st.h}} = \\mathbf{${ans1}}$ ступенек.`]
    };

    // №2: Длина перил (точная пифагорова тройка!)
    const ans2 = st.rail;
    const opt2 = makeNumericOptions(ans2, [st.L + st.H, ans2 + 20, Math.max(50, ans2 - 20), ans2 + 40], { isInteger: true, minVal: 50 });
    const t2 = {
      subNum: 2,
      category: 'terrace_2',
      catName: 'Терраса (архив) · №2',
      answerType: 'number',
      questionHtml: 'Найдите длину <strong>наклонного марша (перил)</strong> от основания лестницы до площадки террасы. Ответ дайте в сантиметрах.',
      answer: ans2,
      displayAnswer: opt2.displayAnswer,
      options: opt2.options,
      correctOptionIndex: opt2.correctOptionIndex,
      hint: 'Примените теорему Пифагора к прямоугольному треугольнику с катетами $L$ и $H$.',
      solutionSteps: [
        `$c = \\sqrt{${st.L}^2 + ${st.H}^2} = \\sqrt{${st.L * st.L + st.H * st.H}} = \\mathbf{${ans2}}$ см.`
      ]
    };

    // №3: Площадь настила террасы в м²
    const ans3 = roundToDecimals((W * D) / 10000, 2);
    const opt3 = makeNumericOptions(ans3, [roundToDecimals(ans3 + 2, 2), roundToDecimals(Math.max(1, ans3 - 2), 2), roundToDecimals(ans3 + 4, 2), roundToDecimals(ans3 * 1.5, 2)], { decimals: 2, minVal: 1 });
    const t3 = {
      subNum: 3,
      category: 'terrace_3',
      catName: 'Терраса (архив) · №3',
      answerType: 'number',
      questionHtml: 'Найдите <strong>площадь настила террасы</strong>. Ответ дайте в квадратных метрах.',
      answer: ans3,
      displayAnswer: opt3.displayAnswer,
      options: opt3.options,
      correctOptionIndex: opt3.correctOptionIndex,
      hint: 'Переведите размеры террасы из см в м (÷ 100) и перемножьте.',
      solutionSteps: [
        `В метрах: $${formatRuNum(W / 100, 2)}$ м × $${formatRuNum(D / 100, 2)}$ м.`,
        `Площадь: $S = \\mathbf{${formatRuNum(ans3, 2)}}$ м².`
      ]
    };

    // №4: Количество досок шириной boardW см длиной W см
    const ans4 = Math.ceil(D / boardW);
    const opt4 = makeNumericOptions(ans4, [ans4 + 2, Math.max(2, ans4 - 2), ans4 + 4, Math.ceil(W / boardW)], { isInteger: true, minVal: 2 });
    const t4 = {
      subNum: 4,
      category: 'terrace_4',
      catName: 'Терраса (архив) · №4',
      answerType: 'number',
      questionHtml: `Настил выкладывают досками длиной <strong>${W} см</strong> и шириной <strong>${boardW} см</strong> (укладывают вдоль стороны ${W} см). Сколько досок понадобится?`,
      answer: ans4,
      displayAnswer: opt4.displayAnswer,
      options: opt4.options,
      correctOptionIndex: opt4.correctOptionIndex,
      hint: 'Разделите поперечную сторону террасы на ширину одной доски.',
      solutionSteps: [`$N = \\lceil ${D} / ${boardW} \\rceil = \\mathbf{${ans4}}$ досок.`]
    };

    // №5: Площадь боковой части лестницы (в см²): сумма ступенек a*h*(1+2+...+n) = a*h*n*(n+1)/2
    const ans5 = st.a * st.h * (st.n * (st.n + 1)) / 2;
    const triArea = (st.L * st.H) / 2;
    const opt5 = makeNumericOptions(ans5, [triArea, ans5 + st.a * st.h, Math.max(100, ans5 - st.a * st.h), ans5 * 2], { isInteger: true, minVal: 100 });
    const t5 = {
      subNum: 5,
      category: 'terrace_5',
      catName: 'Терраса (архив) · №5',
      answerType: 'number',
      questionHtml: 'Найдите <strong>площадь одной боковой стенки лестницы</strong> (вся закрашенная ступенчатая фигура на рисунке слева). Ответ дайте в <strong>см²</strong>.',
      answer: ans5,
      displayAnswer: opt5.displayAnswer,
      options: opt5.options,
      correctOptionIndex: opt5.correctOptionIndex,
      hint: 'Разобьём лестницу на вертикальные столбцы: 1-я ступенька — $a \\cdot h$, 2-я — $a \\cdot 2h$, …, $n$-я — $a \\cdot nh$.',
      solutionSteps: [
        `Площадь одной ячейки ($a \\times h$): $${st.a} \\cdot ${st.h} = ${st.a * st.h}$ см².`,
        `Число таких ячеек (арифметическая прогрессия): $1 + 2 + \\dots + ${st.n} = \\frac{${st.n}(${st.n}+1)}{2} = ${(st.n * (st.n + 1)) / 2}$.`,
        `Площадь стенки: $${st.a * st.h} \\cdot ${(st.n * (st.n + 1)) / 2} = \\mathbf{${ans5}}$ см².`
      ]
    };

    return {
      theme: 'terrace',
      archived: true,
      title: 'Терраса и лестница (архивный сюжет)',
      icon: '🪜',
      contextHtml,
      svgHtml,
      tableHtml: '',
      tasks: [t1, t2, t3, t4, t5]
    };
  }

  // ==================== СЮЖЕТ 10 (АРХИВ): ЗОНТ ====================

  const UMBRELLA_TRIPLES = [
    // halfD = d/2, (R - h), R -> strictly halfD^2 + (R - h)^2 = R^2
    { halfD: 48, RminusH: 14, R: 50, h: 36, wedges: 8 },
    { halfD: 40, RminusH: 30, R: 50, h: 20, wedges: 10 },
    { halfD: 45, RminusH: 24, R: 51, h: 27, wedges: 12 },
    { halfD: 48, RminusH: 20, R: 52, h: 32, wedges: 8 }
  ];

  function renderUmbrellaSvg(u) {
    const w = 480;
    const h = 215;
    const cx1 = 122;
    const cy1 = 114;
    const r1 = 68;
    let spokes = '';
    for (let i = 0; i < u.wedges; i++) {
      const ang = (Math.PI * 2 * i) / u.wedges;
      spokes += `<line x1="${cx1}" y1="${cy1}" x2="${(cx1 + Math.cos(ang) * r1).toFixed(1)}" y2="${(cy1 + Math.sin(ang) * r1).toFixed(1)}" stroke="#475569" stroke-width="1.4"/>`;
    }
    const cx2 = 352;
    const botY = 148;
    return `<div style="display:flex; justify-content:center;">
      <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Схема купола зонта и его разреза" style="background:#ffffff; border-radius:8px; border:1px solid #cbd5e1; max-width:100%; height:auto;">
        <rect x="0" y="0" width="${w}" height="${h}" fill="#ffffff"/>
        <!-- Вид сверху -->
        <text x="${cx1}" y="26" text-anchor="middle" font-family="Onest, sans-serif" font-size="12" font-weight="800" fill="#1e293b">Купол сверху (${u.wedges} клиньев)</text>
        <circle cx="${cx1}" cy="${cy1}" r="${r1}" fill="#eef2f7" stroke="#263f61" stroke-width="2.2"/>
        ${spokes}
        <circle cx="${cx1}" cy="${cy1}" r="3.5" fill="#1e293b"/>
        <!-- Разрез дуги купола -->
        <text x="${cx2}" y="26" text-anchor="middle" font-family="Onest, sans-serif" font-size="12" font-weight="800" fill="#1e293b">Разрез купола</text>
        <path d="M ${cx2 - 86} ${botY} Q ${cx2} 42 ${cx2 + 86} ${botY}" fill="#eef2f7" stroke="#263f61" stroke-width="2.4"/>
        <line x1="${cx2 - 86}" y1="${botY}" x2="${cx2 + 86}" y2="${botY}" stroke="#1e293b" stroke-width="1.6" stroke-dasharray="5,3"/>
        <line x1="${cx2}" y1="${botY}" x2="${cx2}" y2="95" stroke="#b7464e" stroke-width="2"/>
        <line x1="${cx2}" y1="194" x2="${cx2 + 86}" y2="${botY}" stroke="#0f766e" stroke-width="1.8" stroke-dasharray="4,3"/>
        <text x="${cx2}" y="${botY + 18}" text-anchor="middle" font-family="Onest, sans-serif" font-size="11.5" font-weight="700" fill="#1e293b">d = ${u.halfD * 2} см</text>
        <text x="${cx2 + 8}" y="122" font-family="Onest, sans-serif" font-size="11.5" font-weight="700" fill="#b7464e">h=${u.h}</text>
        <text x="${cx2 + 52}" y="182" font-family="Times New Roman, serif" font-size="14" font-weight="700" fill="#0f766e">R = ?</text>
      </svg>
    </div>`;
  }

  function genUmbrellaSet() {
    const u = pickRandom(UMBRELLA_TRIPLES);
    const d = u.halfD * 2;
    const edgeCm = pickRandom([36, 40, 42, 44]);
    const svgHtml = renderUmbrellaSvg(u);
    const contextHtml = `
      <span style="display:inline-block; padding:2px 8px; border-radius:999px; background:#fef3c7; color:#92400e; font-size:11px; font-weight:800; margin-right:6px;">АРХИВ</span>
      Купол зонта состоит из <strong>${u.wedges} одинаковых треугольных клиньев</strong> и представляет собой часть сферы радиуса <strong>R</strong>.
      Расстояние между концами противоположных спиц (диаметр основания купола) равно <strong>d = ${d} см</strong>, высота купола — <strong>h = ${u.h} см</strong>.
      Длина основания каждого клина по нижнему краю составляет <strong>${edgeCm} см</strong>. При вычислениях принимайте <strong>π ≈ 3,14</strong>.
    `.trim();

    // №1: Общая длина нижнего края купола (см)
    const ans1 = u.wedges * edgeCm;
    const opt1 = makeNumericOptions(ans1, [ans1 + edgeCm, Math.max(40, ans1 - edgeCm), ans1 + 2 * edgeCm, Math.round(ans1 / 2)], { isInteger: true, minVal: 40 });
    const t1 = {
      subNum: 1,
      category: 'umbrella_1',
      catName: 'Зонт (архив) · №1',
      answerType: 'number',
      questionHtml: `Найдите общую длину нижнего края (периметр) купола зонта, состоящего из <strong>${u.wedges}</strong> клиньев с основанием <strong>${edgeCm} см</strong> каждый (в см).`,
      answer: ans1,
      displayAnswer: opt1.displayAnswer,
      options: opt1.options,
      correctOptionIndex: opt1.correctOptionIndex,
      hint: 'Умножьте количество клиньев на длину нижнего края одного клина.',
      solutionSteps: [`$P = ${u.wedges} \\cdot ${edgeCm} = \\mathbf{${ans1}}$ см.`]
    };

    // №2: Радиус сферы R купола (точная пифагорова тройка!)
    const ans2 = u.R;
    const opt2 = makeNumericOptions(ans2, [ans2 + 2, Math.max(10, ans2 - 2), u.halfD, ans2 + 5], { isInteger: true, minVal: 10 });
    const t2 = {
      subNum: 2,
      category: 'umbrella_2',
      catName: 'Зонт (архив) · №2',
      answerType: 'number',
      questionHtml: `Найдите <strong>радиус сферы R</strong>, частью которой является купол зонта (в см).`,
      answer: ans2,
      displayAnswer: opt2.displayAnswer,
      options: opt2.options,
      correctOptionIndex: opt2.correctOptionIndex,
      hint: 'Из прямоугольного треугольника: $R^2 = (R - h)^2 + (d/2)^2$.',
      solutionSteps: [
        `Половина диаметра основания: $d/2 = ${u.halfD}$ см.`,
        `$R^2 = (R - ${u.h})^2 + ${u.halfD}^2 \\implies ${2 * u.h}R = ${u.h * u.h + u.halfD * u.halfD}$.`,
        `$R = \\mathbf{${ans2}}$ см.`
      ]
    };

    // №3: Площадь поверхности купола (S = 2πRh, в см², округлить до целого)
    const exactS = 2 * 3.14 * u.R * u.h;
    const ans3 = Math.round(exactS);
    const opt3 = makeNumericOptions(ans3, [ans3 + 200, Math.max(100, ans3 - 200), Math.round(exactS / 2), ans3 + 500], { isInteger: true, minVal: 100 });
    const t3 = {
      subNum: 3,
      category: 'umbrella_3',
      catName: 'Зонт (архив) · №3',
      answerType: 'number',
      questionHtml: 'Найдите площадь поверхности сферического купола по формуле <strong>S = 2πRh</strong> (π ≈ 3,14). Ответ дайте в см², округлив до целого.',
      answer: ans3,
      displayAnswer: opt3.displayAnswer,
      options: opt3.options,
      correctOptionIndex: opt3.correctOptionIndex,
      hint: 'Подставьте найденный радиус $R$ и высоту $h$ в формулу $S = 2\\pi Rh$.',
      solutionSteps: [
        `$S = 2 \\cdot 3{,}14 \\cdot ${u.R} \\cdot ${u.h} = ${formatRuNum(exactS, 2)}$ см² → округляем: <strong>${ans3}</strong>.`
      ]
    };

    // №4: Площадь одного клина (приближённо как треугольник: 1/2 * edgeCm * slantH)
    const slantH = pickRandom([48, 50, 52, 54]);
    const wedgeArea = (edgeCm * slantH) / 2;
    const ans4 = Math.round(wedgeArea);
    const opt4 = makeNumericOptions(ans4, [ans4 + 60, Math.max(50, ans4 - 60), wedgeArea * 2, ans4 + 120], { isInteger: true, minVal: 50 });
    const t4 = {
      subNum: 4,
      category: 'umbrella_4',
      catName: 'Зонт (архив) · №4',
      answerType: 'number',
      questionHtml: `Высота каждого треугольного клина на выкройке равна <strong>${slantH} см</strong>, основание — <strong>${edgeCm} см</strong>. Найдите площадь одного клина (в см²).`,
      answer: ans4,
      displayAnswer: opt4.displayAnswer,
      options: opt4.options,
      correctOptionIndex: opt4.correctOptionIndex,
      hint: 'Площадь треугольника равна половине произведения основания на высоту.',
      solutionSteps: [
        `$S_1 = \\frac{1}{2} \\cdot ${edgeCm} \\cdot ${slantH} = \\mathbf{${ans4}}$ см².`
      ]
    };

    // №5: Ткань на всю партию зонтов с запасом 10% (в м², до десятых)
    const qty = pickRandom([5, 10, 20]);
    const rawM2 = (u.wedges * wedgeArea * qty) / 10000;
    const totalM2 = rawM2 * 1.1;
    const ans5 = roundToDecimals(totalM2, 1);
    const opt5 = makeNumericOptions(ans5, [roundToDecimals(rawM2, 1), roundToDecimals(ans5 + 0.8, 1), roundToDecimals(Math.max(0.5, ans5 - 0.8), 1), roundToDecimals(ans5 + 1.5, 1)], { decimals: 1, minVal: 0.5 });
    const t5 = {
      subNum: 5,
      category: 'umbrella_5',
      catName: 'Зонт (архив) · №5',
      answerType: 'number',
      questionHtml: `Сколько квадратных метров ткани понадобится для пошива партии из <strong>${qty} зонтов</strong> (площадь одного клина — ${ans4} см², в зонте ${u.wedges} клиньев), если на швы и обрезки уходит <strong>+10%</strong>? Ответ округлите до десятых.`,
      answer: ans5,
      displayAnswer: opt5.displayAnswer,
      options: opt5.options,
      correctOptionIndex: opt5.correctOptionIndex,
      hint: 'Переведите см² в м² (÷ 10 000) и умножьте на 1,1.',
      solutionSteps: [
        `Чистая площадь ткани: $\\frac{${qty} \\cdot ${u.wedges} \\cdot ${ans4}}{10000} = ${formatRuNum(rawM2, 3)}$ м².`,
        `С запасом 10%: $${formatRuNum(rawM2, 3)} \\cdot 1{,}1 = ${formatRuNum(totalM2, 3)}$ м² ≈ <strong>${formatRuNum(ans5, 1)}</strong> м².`
      ]
    };

    return {
      theme: 'umbrella',
      archived: true,
      title: 'Зонт (архивный сюжет)',
      icon: '☂',
      contextHtml,
      svgHtml,
      tableHtml: '',
      tasks: [t1, t2, t3, t4, t5]
    };
  }

  // ==================== ПУБЛИЧНЫЙ API ====================

  const ACTIVE_THEMES = ['paper', 'plot', 'apartment', 'tariff', 'roads', 'tires', 'stove'];
  const ARCHIVED_THEMES = ['greenhouse', 'terrace', 'umbrella'];
  const THEMES = ACTIVE_THEMES.concat(ARCHIVED_THEMES);

  function generateSet(theme) {
    let t = theme;
    if (!t || t === 'mixed_all' || t === 'all') {
      t = pickRandom(ACTIVE_THEMES); // по умолчанию в миксе — только актуальные сюжеты ФИПИ
    } else if (t === 'mixed_with_archive') {
      t = pickRandom(THEMES);
    } else if (t === 'archived_all') {
      t = pickRandom(ARCHIVED_THEMES);
    }
    if (t === 'paper') return genPaperSet();
    if (t === 'plot') return genPlotSet();
    if (t === 'apartment') return genApartmentSet();
    if (t === 'tariff') return genTariffSet();
    if (t === 'roads') return genRoadsSet();
    if (t === 'tires') return genTiresSet();
    if (t === 'stove') return genStoveSet();
    if (t === 'greenhouse') return genGreenhouseSet();
    if (t === 'terrace') return genTerraceSet();
    if (t === 'umbrella') return genUmbrellaSet();
    return genPaperSet();
  }

  function generateTask(category) {
    const cat = String(category || 'mixed_all').toLowerCase();
    let theme = 'mixed_all';
    let targetSubNum = null;

    if (cat === 'archived_all' || cat === 'mixed_with_archive') {
      theme = cat;
    } else {
      for (const th of THEMES) {
        if (cat.startsWith(th)) {
          theme = th;
          const m = cat.match(/_(\d)$/);
          if (m) targetSubNum = Number(m[1]);
          break;
        }
      }
      if (cat === 'task_1' || cat === 'task_2' || cat === 'task_3' || cat === 'task_4' || cat === 'task_5') {
        targetSubNum = Number(cat.slice(-1));
      }
    }

    const setObj = generateSet(theme);
    const chosen = targetSubNum
      ? (setObj.tasks.find((item) => item.subNum === targetSubNum) || setObj.tasks[0])
      : pickRandom(setObj.tasks);

    return {
      id: `oge1_5_${setObj.theme}_${chosen.subNum}_${Math.random().toString(36).slice(2, 7)}`,
      theme: setObj.theme,
      archived: Boolean(setObj.archived),
      themeTitle: setObj.title,
      subNum: chosen.subNum,
      category: chosen.category,
      catName: chosen.catName,
      answerType: chosen.answerType,
      questionHtml: wrapStandaloneQuestion(setObj, chosen),
      rawQuestionHtml: chosen.questionHtml,
      contextHtml: setObj.contextHtml,
      svgHtml: setObj.svgHtml,
      tableHtml: setObj.tableHtml,
      answer: chosen.answer,
      displayAnswer: chosen.displayAnswer,
      solutionSteps: chosen.solutionSteps,
      hint: chosen.hint,
      options: chosen.options,
      correctOptionIndex: chosen.correctOptionIndex
    };
  }

  function checkAnswer(arg1, arg2) {
    // Поддерживаем оба порядка: checkAnswer(task, userAns) и checkAnswer(userAns, taskOrAnswer)
    let userRaw;
    let taskOrAns;
    if (arg1 && typeof arg1 === 'object' && ('answer' in arg1 || 'displayAnswer' in arg1)) {
      taskOrAns = arg1;
      userRaw = arg2;
    } else {
      userRaw = arg1;
      taskOrAns = arg2;
    }

    const isTaskObj = Boolean(taskOrAns && typeof taskOrAns === 'object');
    const answerType = isTaskObj ? taskOrAns.answerType : null;
    const expected = isTaskObj ? taskOrAns.answer : taskOrAns;

    if (userRaw === undefined || userRaw === null) return false;
    const rawStr = String(userRaw).trim();
    if (!rawStr) return false;

    // Строковая проверка последовательности цифр (задание №1)
    if (answerType === 'digits' || (typeof expected === 'string' && /^\d{4}$/.test(expected))) {
      return normalizeDigitsStr(rawStr) === normalizeDigitsStr(expected);
    }

    // Числовая проверка с поддержкой точки/запятой и единиц измерения
    const userNum = parseFloat(normalizeNumberStr(rawStr));
    const expNum = typeof expected === 'number' ? expected : parseFloat(normalizeNumberStr(expected));
    if (Number.isNaN(userNum) || Number.isNaN(expNum)) {
      return normalizeDigitsStr(rawStr).toLowerCase() === normalizeDigitsStr(expected).toLowerCase();
    }
    return Math.abs(userNum - expNum) < 1e-6;
  }

  return {
    THEMES,
    ACTIVE_THEMES,
    ARCHIVED_THEMES,
    generateSet,
    generateTask,
    wrapStandaloneQuestion,
    checkAnswer
  };
}));
