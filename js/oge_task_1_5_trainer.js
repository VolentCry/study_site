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

  // ==================== ПУБЛИЧНЫЙ API ====================

  const THEMES = ['paper', 'plot', 'tariff', 'apartment'];

  function generateSet(theme) {
    let t = theme;
    if (!t || t === 'mixed_all' || t === 'all') {
      t = pickRandom(THEMES);
    }
    if (t === 'paper') return genPaperSet();
    if (t === 'plot') return genPlotSet();
    if (t === 'tariff') return genTariffSet();
    if (t === 'apartment') return genApartmentSet();
    return genPaperSet();
  }

  function generateTask(category) {
    const cat = String(category || 'mixed_all').toLowerCase();
    let theme = 'mixed_all';
    let targetSubNum = null;

    if (cat.startsWith('paper')) {
      theme = 'paper';
      const m = cat.match(/_(\d)$/);
      if (m) targetSubNum = Number(m[1]);
    } else if (cat.startsWith('plot')) {
      theme = 'plot';
      const m = cat.match(/_(\d)$/);
      if (m) targetSubNum = Number(m[1]);
    } else if (cat.startsWith('tariff')) {
      theme = 'tariff';
      const m = cat.match(/_(\d)$/);
      if (m) targetSubNum = Number(m[1]);
    } else if (cat.startsWith('apartment')) {
      theme = 'apartment';
      const m = cat.match(/_(\d)$/);
      if (m) targetSubNum = Number(m[1]);
    } else if (cat === 'task_1' || cat === 'task_2' || cat === 'task_3' || cat === 'task_4' || cat === 'task_5') {
      targetSubNum = Number(cat.slice(-1));
    }

    const setObj = generateSet(theme);
    const chosen = targetSubNum
      ? (setObj.tasks.find((item) => item.subNum === targetSubNum) || setObj.tasks[0])
      : pickRandom(setObj.tasks);

    return {
      id: `oge1_5_${setObj.theme}_${chosen.subNum}_${Math.random().toString(36).slice(2, 7)}`,
      theme: setObj.theme,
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
    generateSet,
    generateTask,
    checkAnswer
  };
}));
