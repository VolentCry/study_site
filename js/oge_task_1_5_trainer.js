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

  // ==================== СЮЖЕТ 2: ПЛАН УЧАСТКА ====================

  // Три геометрически разные конфигурации сетки (все расстояния — точные пифагоровы тройки!)
  // Три геометрически разные конфигурации сетки с 4-связными дорожками и строгими пифагоровыми тройками (3-4-5)
  const PLOT_TEMPLATES = [
    {
      id: 'plot_A',
      cols: 15,
      rows: 10,
      cellMeters: 2,
      gateSide: 'снизу',
      gateCells: [5, 7],
      objects: [
        { num: 1, key: 'house',   name: 'жилой дом',  x: 1, y: 1, w: 4, h: 3 },
        { num: 2, key: 'garage',  name: 'гараж',      x: 9, y: 7, w: 4, h: 2 },
        { num: 3, key: 'bath',    name: 'баня',       x: 10, y: 1, w: 4, h: 2 },
        { num: 4, key: 'shed',    name: 'сарай',      x: 1, y: 7, w: 3, h: 2 },
        { num: 5, key: 'greenh',  name: 'теплица',    x: 10, y: 4, w: 4, h: 1 },
        { num: 6, key: 'garden',  name: 'огород',     x: 1, y: 5, w: 3, h: 1 },
        { num: 7, key: 'orchard', name: 'яблони',     x: 6, y: 1, w: 3, h: 2 }
      ],
      paveCells: (function () {
        const s = [];
        for (let x = 5; x <= 6; x++) for (let y = 7; y <= 9; y++) s.push([x, y]); // въезд (6)
        for (let x = 7; x <= 8; x++) for (let y = 7; y <= 8; y++) s.push([x, y]); // площадка перед гаражом (4)
        for (let y = 3; y <= 6; y++) s.push([5, y]); // главная дорожка вверх к дому (4)
        for (let x = 6; x <= 10; x++) s.push([x, 3]); // дорожка вдоль яблонь к бане (5)
        s.push([9, 4]); // подход к теплице (1)
        s.push([4, 7]); // подход к сараю (1)
        s.push([4, 5]); // подход к огороду (1) -> итого 22 клетки
        return s;
      })(),
      descText: 'При въезде на участок через ворота справа расположена вымощенная площадка и гараж, слева — сарай, а выше него — огород. В левом верхнем углу стоит жилой дом, правее него — яблоневые посадки, в правом верхнем углу — баня. Под баней размещена теплица.'
    },
    {
      id: 'plot_B',
      cols: 16,
      rows: 10,
      cellMeters: 2,
      gateSide: 'снизу',
      gateCells: [7, 9],
      objects: [
        { num: 1, key: 'house',   name: 'жилой дом',  x: 1, y: 1, w: 5, h: 3 },
        { num: 2, key: 'garage',  name: 'гараж',      x: 10, y: 7, w: 4, h: 2 },
        { num: 3, key: 'bath',    name: 'баня',       x: 11, y: 1, w: 4, h: 2 },
        { num: 4, key: 'shed',    name: 'сарай',      x: 2, y: 7, w: 3, h: 2 },
        { num: 5, key: 'greenh',  name: 'теплица',    x: 11, y: 4, w: 4, h: 1 },
        { num: 6, key: 'garden',  name: 'огород',     x: 1, y: 5, w: 4, h: 1 },
        { num: 7, key: 'pond',    name: 'пруд',       x: 7, y: 1, w: 2, h: 2 }
      ],
      paveCells: (function () {
        const s = [];
        for (let x = 7; x <= 8; x++) for (let y = 7; y <= 9; y++) s.push([x, y]); // въезд (6)
        for (let y = 7; y <= 8; y++) s.push([9, y]); // площадка у гаража (2)
        for (let y = 3; y <= 6; y++) s.push([6, y]); // дорожка вверх вдоль дома (4)
        for (let x = 5; x <= 6; x++) s.push([x, 7]); // подход к сараю (2)
        for (let x = 7; x <= 11; x++) s.push([x, 3]); // дорожка мимо пруда к бане (5)
        s.push([10, 4]); // подход к теплице (1)
        s.push([5, 5]);  // подход к огороду (1) -> итого 21 клетка
        return s;
      })(),
      descText: 'При въезде на участок через ворота справа расположена площадка и гараж, слева — сарай, выше которого находится огород. Жилой дом стоит в левом верхнем углу, правее него — пруд, а в правом верхнем углу — баня с теплицей под ней.'
    },
    {
      id: 'plot_C',
      cols: 14,
      rows: 10,
      cellMeters: 2,
      gateSide: 'снизу',
      gateCells: [5, 7],
      objects: [
        { num: 1, key: 'house',   name: 'жилой дом',  x: 1, y: 1, w: 4, h: 3 },
        { num: 2, key: 'garage',  name: 'гараж',      x: 9, y: 7, w: 4, h: 2 },
        { num: 3, key: 'bath',    name: 'баня',       x: 9, y: 1, w: 4, h: 2 },
        { num: 4, key: 'shed',    name: 'сарай',      x: 1, y: 7, w: 3, h: 2 },
        { num: 5, key: 'greenh',  name: 'теплица',    x: 10, y: 4, w: 3, h: 2 },
        { num: 6, key: 'orchard', name: 'яблони',     x: 6, y: 1, w: 2, h: 2 }
      ],
      paveCells: (function () {
        const s = [];
        for (let x = 5; x <= 6; x++) for (let y = 7; y <= 9; y++) s.push([x, y]); // въезд (6)
        for (let x = 7; x <= 8; x++) for (let y = 7; y <= 8; y++) s.push([x, y]); // площадка перед гаражом (4)
        for (let y = 3; y <= 6; y++) s.push([5, y]); // прямая дорожка вверх к дому (4)
        for (let x = 6; x <= 9; x++) s.push([x, 3]); // дорожка вдоль яблонь к бане (4)
        s.push([9, 4]); // подход к теплице (1)
        s.push([4, 7]); // подход к сараю (1) -> итого 20 клеток
        return s;
      })(),
      descText: 'Ворота находятся в нижней части плана. Слева от ворот расположен сарай, справа — вымощенная площадка и гараж. Жилой дом находится в левом верхнем углу, правее него — яблоневые посадки, в правом верхнем углу — баня, а между баней и гаражом стоит теплица.'
    }
  ];

  // Поиск строгих пифагоровых пар между ближайшими углами объектов
  function findExactPythagoreanPairs(objects) {
    const pairs = [];
    for (let i = 0; i < objects.length; i++) {
      for (let j = i + 1; j < objects.length; j++) {
        const a = objects[i];
        const b = objects[j];
        const dx = Math.max(0, b.x - (a.x + a.w), a.x - (b.x + b.w));
        const dy = Math.max(0, b.y - (a.y + a.h), a.y - (b.y + b.h));
        if (dx > 0 && dy > 0) {
          const sq = dx * dx + dy * dy;
          const d = Math.round(Math.sqrt(sq));
          if (d * d === sq) {
            pairs.push({ a, b, dx, dy, distCells: d });
          }
        }
      }
    }
    return pairs;
  }

  function renderPlotObjectDetail(o, rx, ry, rw, rh) {
    if (o.key === 'house') {
      // Архитектурная четырёхскатная крыша
      const inset = Math.min(rw, rh) * 0.28;
      return `
        <rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" rx="2" fill="#d8e1eb" stroke="#263f61" stroke-width="2"/>
        <line x1="${rx}" y1="${ry}" x2="${rx + inset}" y2="${ry + inset}" stroke="#5b7290" stroke-width="1"/>
        <line x1="${rx + rw}" y1="${ry}" x2="${rx + rw - inset}" y2="${ry + inset}" stroke="#5b7290" stroke-width="1"/>
        <line x1="${rx}" y1="${ry + rh}" x2="${rx + inset}" y2="${ry + rh - inset}" stroke="#5b7290" stroke-width="1"/>
        <line x1="${rx + rw}" y1="${ry + rh}" x2="${rx + rw - inset}" y2="${ry + rh - inset}" stroke="#5b7290" stroke-width="1"/>
        <line x1="${rx + inset}" y1="${ry + inset}" x2="${rx + rw - inset}" y2="${ry + inset}" stroke="#5b7290" stroke-width="1.1"/>
        <line x1="${rx + inset}" y1="${ry + rh - inset}" x2="${rx + rw - inset}" y2="${ry + rh - inset}" stroke="#5b7290" stroke-width="1.1"/>
        <line x1="${rx + inset}" y1="${ry + inset}" x2="${rx + inset}" y2="${ry + rh - inset}" stroke="#5b7290" stroke-width="1"/>
        <line x1="${rx + rw - inset}" y1="${ry + inset}" x2="${rx + rw - inset}" y2="${ry + rh - inset}" stroke="#5b7290" stroke-width="1"/>
        <rect x="${rx + inset}" y="${ry + inset}" width="${rw - inset * 2}" height="${rh - inset * 2}" fill="#c6d3e1" opacity="0.5"/>
      `;
    }
    if (o.key === 'garage') {
      let lines = '';
      for (let gx = rx + 14; gx < rx + rw - 6; gx += 14) {
        lines += `<line x1="${gx}" y1="${ry + 2}" x2="${gx}" y2="${ry + rh - 2}" stroke="#94a3b8" stroke-width="0.9"/>`;
      }
      return `
        <rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" rx="2" fill="#e2e8f0" stroke="#334155" stroke-width="2"/>
        ${lines}
        <line x1="${rx}" y1="${ry + 10}" x2="${rx}" y2="${ry + rh - 10}" stroke="#0f172a" stroke-width="4.2"/>
      `;
    }
    if (o.key === 'bath') {
      let planks = '';
      for (let py = ry + 11; py < ry + rh - 4; py += 11) {
        planks += `<line x1="${rx + 2}" y1="${py}" x2="${rx + rw - 2}" y2="${py}" stroke="#c2a288" stroke-width="0.9"/>`;
      }
      return `
        <rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" rx="2" fill="#f0e1d2" stroke="#7c4a2d" stroke-width="2"/>
        ${planks}
        <line x1="${rx}" y1="${ry + rh / 2}" x2="${rx + rw}" y2="${ry + rh / 2}" stroke="#9a6848" stroke-width="1.2"/>
      `;
    }
    if (o.key === 'shed') {
      return `
        <rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" rx="2" fill="#e7e4dd" stroke="#57534e" stroke-width="1.9"/>
        <line x1="${rx}" y1="${ry + rh / 2}" x2="${rx + rw}" y2="${ry + rh / 2}" stroke="#8a8479" stroke-width="1.1"/>
        <line x1="${rx}" y1="${ry}" x2="${rx + rw}" y2="${ry + rh}" stroke="#b8b2a6" stroke-width="0.8" opacity="0.7"/>
      `;
    }
    if (o.key === 'greenh') {
      let ribs = '';
      const step = 18;
      for (let gx = rx + step; gx < rx + rw - 4; gx += step) {
        ribs += `<line x1="${gx}" y1="${ry + 1}" x2="${gx}" y2="${ry + rh - 1}" stroke="#64b5aa" stroke-width="1"/>`;
      }
      return `
        <rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" rx="4" fill="#e4f3f1" stroke="#0f766e" stroke-width="1.8"/>
        ${ribs}
      `;
    }
    if (o.key === 'garden') {
      let rows = '';
      const count = Math.max(2, Math.floor(rh / 12));
      for (let i = 1; i <= count; i++) {
        const y = ry + (rh / (count + 1)) * i;
        rows += `<line x1="${rx + 6}" y1="${y.toFixed(1)}" x2="${rx + rw - 6}" y2="${y.toFixed(1)}" stroke="#8c7a56" stroke-width="2" stroke-linecap="round" stroke-dasharray="10,4"/>`;
      }
      return `
        <rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" rx="2" fill="#ece7d5" stroke="#7c6844" stroke-width="1.7" stroke-dasharray="5,3"/>
        ${rows}
      `;
    }
    if (o.key === 'orchard') {
      const colsT = Math.max(2, Math.round(o.w));
      const rowsT = Math.max(1, Math.round(o.h));
      let trees = '';
      for (let ix = 0; ix < colsT; ix++) {
        for (let iy = 0; iy < rowsT; iy++) {
          const tx = rx + (rw / colsT) * (ix + 0.5);
          const ty = ry + (rh / rowsT) * (iy + 0.5);
          trees += `<circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="8.5" fill="#c7dcbb" stroke="#4f7942" stroke-width="1.1"/>`;
          trees += `<circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="2" fill="#4f7942" opacity="0.6"/>`;
        }
      }
      return `
        <rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" rx="3" fill="#e5efe0" stroke="#4f7942" stroke-width="1.6" stroke-dasharray="5,3"/>
        ${trees}
      `;
    }
    if (o.key === 'pond') {
      const cy = ry + rh / 2;
      return `
        <rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" rx="12" fill="#d7eaf8" stroke="#2f6690" stroke-width="1.8"/>
        <path d="M ${rx + 10} ${cy - 7} Q ${rx + rw * 0.35} ${cy - 12}, ${rx + rw * 0.5} ${cy - 7} T ${rx + rw - 10} ${cy - 7}" fill="none" stroke="#5b93bd" stroke-width="1.2" stroke-linecap="round"/>
        <path d="M ${rx + 12} ${cy + 9} Q ${rx + rw * 0.35} ${cy + 4}, ${rx + rw * 0.5} ${cy + 9} T ${rx + rw - 12} ${cy + 9}" fill="none" stroke="#5b93bd" stroke-width="1.2" stroke-linecap="round"/>
      `;
    }
    return `<rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" rx="2" fill="#e2e8f0" stroke="#334155" stroke-width="1.8"/>`;
  }

  function renderPlotSvg(tpl, numMap, cellMeters) {
    const cell = 30;
    const padX = 24;
    const padTop = 18;
    const padBot = 48;
    const plotW = tpl.cols * cell;
    const plotH = tpl.rows * cell;
    const w = plotW + padX * 2;
    const h = plotH + padTop + padBot;
    const patId = 'plot-grid-' + Math.random().toString(36).slice(2, 8);
    const pavePatId = 'plot-pave-' + Math.random().toString(36).slice(2, 8);

    // Размер одной плитки 1 м × 1 м строго равен 1 / cellMeters от клетки!
    // При 1 кл. = 2 м: ровно 2×2 = 4 квадратные плитки на клетку (честный подсчёт!)
    const tilePx = cellMeters === 2 ? cell / 2 : cell;

    const paveRects = tpl.paveCells.map(([cx, cy]) => {
      return `<rect x="${padX + cx * cell}" y="${padTop + cy * cell}" width="${cell}" height="${cell}" fill="url(#${pavePatId})"/>`;
    }).join('');

    const objGroups = tpl.objects.map((o) => {
      const rx = padX + o.x * cell;
      const ry = padTop + o.y * cell;
      const rw = o.w * cell;
      const rh = o.h * cell;
      const labelNum = numMap[o.key];
      const cx = rx + rw / 2;
      const cy = ry + rh / 2;
      const badgeR = rh <= cell + 2 ? 11.5 : 13;
      return `
        <g>
          ${renderPlotObjectDetail(o, rx, ry, rw, rh)}
          <circle cx="${cx}" cy="${cy}" r="${badgeR}" fill="#ffffff" stroke="#1e293b" stroke-width="1.8"/>
          <text x="${cx}" y="${cy + 4.5}" text-anchor="middle" font-family="Onest, sans-serif" font-size="${badgeR <= 12 ? 12 : 13.5}" font-weight="800" fill="#0f172a">${labelNum}</text>
        </g>
      `;
    }).join('');

    // Ворота снизу
    const gx1 = padX + tpl.gateCells[0] * cell;
    const gx2 = padX + tpl.gateCells[1] * cell;
    const gy = padTop + plotH;

    // Угловые столбы забора
    const posts = [
      [padX, padTop], [padX + plotW, padTop],
      [padX, gy], [padX + plotW, gy]
    ].map(([px, py]) => `<rect x="${px - 3.5}" y="${py - 3.5}" width="7" height="7" fill="#1e293b"/>`).join('');

    const legendY = gy + 32;
    const swatchSize = 20;
    const swatchTile = cellMeters === 2 ? swatchSize / 2 : swatchSize;

    return `<div style="display:flex; justify-content:center;">
      <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="План земельного участка" style="background:#ffffff; border-radius:10px; border:1px solid #d4d8df; max-width:100%; height:auto;">
        <defs>
          <pattern id="${patId}" width="${cell}" height="${cell}" patternUnits="userSpaceOnUse">
            <path d="M ${cell} 0 L 0 0 0 ${cell}" fill="none" stroke="#c8d1c2" stroke-width="0.9"/>
          </pattern>
          <pattern id="${pavePatId}" width="${tilePx}" height="${tilePx}" patternUnits="userSpaceOnUse">
            <rect width="${tilePx}" height="${tilePx}" fill="#ded8c8"/>
            <path d="M ${tilePx} 0 L 0 0 0 ${tilePx}" fill="none" stroke="#9e9582" stroke-width="0.95"/>
          </pattern>
        </defs>
        <rect x="0" y="0" width="${w}" height="${h}" fill="#ffffff"/>
        <!-- Газон / территория участка -->
        <rect x="${padX}" y="${padTop}" width="${plotW}" height="${plotH}" fill="#f3f6ef"/>
        <rect x="${padX}" y="${padTop}" width="${plotW}" height="${plotH}" fill="url(#${patId})"/>
        <!-- Тротуарная плитка (точный масштаб 1 м × 1 м) -->
        ${paveRects}
        <!-- Забор -->
        <rect x="${padX}" y="${padTop}" width="${plotW}" height="${plotH}" fill="none" stroke="#1e293b" stroke-width="2.6"/>
        ${posts}
        <!-- Ворота -->
        <line x1="${gx1}" y1="${gy}" x2="${gx2}" y2="${gy}" stroke="#ffffff" stroke-width="5"/>
        <line x1="${gx1}" y1="${gy - 4}" x2="${gx1}" y2="${gy + 4}" stroke="#b7464e" stroke-width="2.6"/>
        <line x1="${gx2}" y1="${gy - 4}" x2="${gx2}" y2="${gy + 4}" stroke="#b7464e" stroke-width="2.6"/>
        <text x="${(gx1 + gx2) / 2}" y="${gy + 15}" text-anchor="middle" font-family="Onest, sans-serif" font-size="11" font-weight="700" fill="#b7464e">ворота</text>
        <!-- Объекты -->
        ${objGroups}
        <!-- Нижняя полоса легенды -->
        <line x1="${padX}" y1="${legendY}" x2="${padX + cell}" y2="${legendY}" stroke="#1e293b" stroke-width="2.2"/>
        <line x1="${padX}" y1="${legendY - 4.5}" x2="${padX}" y2="${legendY + 4.5}" stroke="#1e293b" stroke-width="2"/>
        <line x1="${padX + cell}" y1="${legendY - 4.5}" x2="${padX + cell}" y2="${legendY + 4.5}" stroke="#1e293b" stroke-width="2"/>
        <text x="${padX + cell + 8}" y="${legendY + 4}" font-family="Onest, sans-serif" font-size="11.5" font-weight="700" fill="#1e293b">1 клетка = ${cellMeters} м</text>
        <g transform="translate(${w - padX - 138}, ${legendY - swatchSize / 2})">
          <rect width="${swatchSize}" height="${swatchSize}" fill="#ded8c8" stroke="#7c7464" stroke-width="1"/>
          ${cellMeters === 2 ? `<line x1="${swatchTile}" y1="0" x2="${swatchTile}" y2="${swatchSize}" stroke="#9e9582" stroke-width="1"/><line x1="0" y1="${swatchTile}" x2="${swatchSize}" y2="${swatchTile}" stroke="#9e9582" stroke-width="1"/>` : ''}
        </g>
        <text x="${w - padX - 110}" y="${legendY + 4}" font-family="Onest, sans-serif" font-size="11.5" font-weight="600" fill="#334155">плитка 1 м × 1 м</text>
      </svg>
    </div>`;
  }

  function genPlotSet() {
    const tpl = pickRandom(PLOT_TEMPLATES);
    const cellMeters = pickRandom([2, 2, 1]); // чаще 2 м как в ОГЭ, иногда 1 м для разнообразия

    // Перемешиваем номера 1..N случайным образом!
    const nums = shuffle(tpl.objects.map((_, idx) => idx + 1));
    const numMap = {};
    tpl.objects.forEach((o, idx) => {
      numMap[o.key] = nums[idx];
    });

    const svgHtml = renderPlotSvg(tpl, numMap, cellMeters);

    const contextHtml = `
      На плане изображён дачный участок. Сторона каждой клетки на плане равна <strong>${cellMeters} м</strong>.
      Участок имеет прямоугольную форму, въезд осуществляется через единственные ворота.
      ${tpl.descText}
      Серым узором отмечены вымощенные тротуарной плиткой дорожки и площадка перед гаражом (размер одной плитки <strong>1 м × 1 м</strong>).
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
    const cellAreaM2 = cellMeters * cellMeters;
    const pavedCellsCount = tpl.paveCells.length;
    const totalTiles = pavedCellsCount * cellAreaM2; // плитка 1×1 м
    const packSize = pickRandom([4, 5, 6, 8, 10, 12]);
    const ans2 = Math.ceil(totalTiles / packSize);
    const exactDiv = totalTiles / packSize;
    const opt2 = makeNumericOptions(ans2, [Math.floor(exactDiv), ans2 + 1, ans2 - 1, Math.ceil(pavedCellsCount / packSize), ans2 + 2], { isInteger: true, minVal: 1 });

    const t2 = {
      subNum: 2,
      category: 'plot_2',
      catName: 'План участка · №2',
      answerType: 'number',
      questionHtml: `Тротуарная плитка размером <strong>1 м × 1 м</strong> продаётся в упаковках по <strong>${packSize} штук</strong>. Сколько упаковок плитки понадобилось, чтобы выложить все дорожки и площадку перед гаражом?`,
      answer: ans2,
      displayAnswer: opt2.displayAnswer,
      options: opt2.options,
      correctOptionIndex: opt2.correctOptionIndex,
      hint: `Одна клетка имеет сторону ${cellMeters} м, значит её площадь — ${cellAreaM2} м² (это ${cellAreaM2} плит${cellAreaM2 === 1 ? 'ка' : 'ки'}). Не забудьте округлить упаковки вверх!`,
      solutionSteps: [
        `Считаем число заштрихованных клеток (дорожки + площадка): <strong>${pavedCellsCount}</strong> клеток.`,
        `Площадь одной клетки: $${cellMeters} \\cdot ${cellMeters} = ${cellAreaM2}$ м². Общая площадь плитки: $${pavedCellsCount} \\cdot ${cellAreaM2} = ${totalTiles}$ м² (то есть ${totalTiles} плиток 1×1 м).`,
        `Делим на размер упаковки: $\\frac{${totalTiles}}{${packSize}} = ${formatRuNum(exactDiv, 2)}$. Округляем вверх до целого числа упаковок: <strong>${ans2}</strong>.`
      ]
    };

    // --- №3: Площадь выбранного объекта ---
    const targetObj3 = pickRandom(tpl.objects);
    const wM = targetObj3.w * cellMeters;
    const hM = targetObj3.h * cellMeters;
    const ans3 = wM * hM;
    const cellsArea = targetObj3.w * targetObj3.h;
    const opt3 = makeNumericOptions(ans3, [cellsArea, ans3 + cellAreaM2 * 2, Math.max(2, ans3 - cellAreaM2), 2 * (wM + hM), ans3 * 2], { isInteger: true, minVal: 1 });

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
      hint: 'Переведите длину и ширину объекта из клеток в метры и перемножьте (или умножьте число клеток на площадь одной клетки).',
      solutionSteps: [
        `Размеры объекта «${targetObj3.name}» в клетках: ${targetObj3.w} × ${targetObj3.h} (${cellsArea} кл.).`,
        `В метрах (1 клетка = ${cellMeters} м): $${wM}$ м × $${hM}$ м.`,
        `Площадь: $S = ${wM} \\cdot ${hM} = \\mathbf{${ans3}}$ м².`
      ]
    };

    // --- №4: Расстояние между ближайшими углами (СТРОГАЯ пифагорова тройка!) ---
    const pythPairs = findExactPythagoreanPairs(tpl.objects);
    const pair4 = pythPairs[0]; // гарантированно существует в каждом шаблоне (3-4-5)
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
    // Подберём elecRate так, чтобы diffPerH был красивым числом!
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

  // ==================== ПУБЛИЧНЫЙ API ====================

  const THEMES = ['paper', 'plot', 'tariff'];

  function generateSet(theme) {
    let t = theme;
    if (!t || t === 'mixed_all' || t === 'all') {
      t = pickRandom(THEMES);
    }
    if (t === 'paper') return genPaperSet();
    if (t === 'plot') return genPlotSet();
    if (t === 'tariff') return genTariffSet();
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
