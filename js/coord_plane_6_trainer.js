/**
 * Тренажёр по математике · 6 класс
 * «Координатная плоскость»
 * Категории:
 * - read_coord: чтение координат точки (x; y) или выбор оси/координаты
 * - quadrant: определение координатной четверти (I, II, III, IV)
 * - symmetry: координаты точки, симметричной относительно оси Ox, Oy или начала координат
 * - distance_area: расстояние между точками на одной прямой и площадь прямоугольника/треугольника
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) define([], factory);
  else if (typeof module === 'object' && module.exports) {
    const e = factory(); module.exports = e; if (root) root.CoordPlane6Trainer = e;
  } else root.CoordPlane6Trainer = factory();
}(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this), function () {
  'use strict';

  const randInt = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
  const randNonZero = (a, b) => { let v = 0; while (v === 0) v = randInt(a, b); return v; };
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = arr => {
    const c = [...arr];
    for (let i = c.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [c[i], c[j]] = [c[j], c[i]];
    }
    return c;
  };
  const fmt = n => n < 0 ? `−${Math.abs(n)}` : String(n);

  function renderPlaneSvg(points, rectPts) {
    const size = 280, min = -5, max = 5, pad = 24;
    const step = (size - 2 * pad) / (max - min);
    const tx = x => pad + (x - min) * step;
    const ty = y => pad + (max - y) * step;

    let grid = '';
    for (let i = min; i <= max; i++) {
      const x = tx(i).toFixed(1), y = ty(i).toFixed(1);
      grid += `<line x1="${x}" y1="${pad}" x2="${x}" y2="${size - pad}" stroke="#e2e8f0" stroke-width="1"/>`;
      grid += `<line x1="${pad}" y1="${y}" x2="${size - pad}" y2="${y}" stroke="#e2e8f0" stroke-width="1"/>`;
      if (i !== 0 && i % 2 === 0) {
        grid += `<text x="${x}" y="${(ty(0) + 13).toFixed(1)}" text-anchor="middle" font-size="9.5" fill="#475569" font-family="sans-serif">${fmt(i)}</text>`;
        grid += `<text x="${(tx(0) - 8).toFixed(1)}" y="${(Number(y) + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#475569" font-family="sans-serif">${fmt(i)}</text>`;
      }
    }

    let poly = '';
    if (rectPts && rectPts.length >= 3) {
      const ptsStr = rectPts.map(p => `${tx(p.x).toFixed(1)},${ty(p.y).toFixed(1)}`).join(' ');
      poly = `<polygon points="${ptsStr}" fill="rgba(38,63,97,0.14)" stroke="#263f61" stroke-width="2"/>`;
    }

    const dots = (points || []).map(p => {
      const px = tx(p.x).toFixed(1), py = ty(p.y).toFixed(1);
      const col = p.color || '#b7464e';
      return `<circle cx="${px}" cy="${py}" r="5" fill="${col}" stroke="#ffffff" stroke-width="1.5"/>` +
             `<text x="${(Number(px) + 7).toFixed(1)}" y="${(Number(py) - 6).toFixed(1)}" font-size="11" font-weight="700" fill="#1e293b" font-family="sans-serif">${p.label || ''}</text>`;
    }).join('');

    return `<svg viewBox="0 0 ${size} ${size}" width="260" height="260" style="background:#ffffff;border:1px solid #cbd5e1;border-radius:12px;display:block;margin:8px auto;">
      ${grid}
      <line x1="${pad - 6}" y1="${ty(0)}" x2="${size - pad + 10}" y2="${ty(0)}" stroke="#263f61" stroke-width="1.8"/>
      <polygon points="${size - pad + 14},${ty(0)} ${size - pad + 6},${ty(0) - 3.5} ${size - pad + 6},${ty(0) + 3.5}" fill="#263f61"/>
      <line x1="${tx(0)}" y1="${size - pad + 6}" x2="${tx(0)}" y2="${pad - 10}" stroke="#263f61" stroke-width="1.8"/>
      <polygon points="${tx(0)},${pad - 14} ${tx(0) - 3.5},${pad - 6} ${tx(0) + 3.5},${pad - 6}" fill="#263f61"/>
      <text x="${size - pad + 12}" y="${ty(0) - 8}" font-size="11" font-weight="700" fill="#1e293b" font-family="sans-serif">x</text>
      <text x="${tx(0) + 8}" y="${pad - 6}" font-size="11" font-weight="700" fill="#1e293b" font-family="sans-serif">y</text>
      <text x="${tx(0) - 7}" y="${ty(0) + 12}" font-size="9.5" font-weight="700" fill="#1e293b" font-family="sans-serif">0</text>
      ${poly}${dots}
    </svg>`;
  }

  function makeTask({ category, categoryName, prompt, svgHtml, answer, distractors, hint, solutionSteps }) {
    const ansStr = String(answer);
    const seen = new Set([ansStr]);
    const dist = [];
    for (const d of distractors) {
      const s = String(d);
      if (!seen.has(s)) { seen.add(s); dist.push(s); }
      if (dist.length >= 3) break;
    }
    let k = 1;
    while (dist.length < 3) {
      const alt = /^-?\d+$/.test(ansStr) ? String(Number(ansStr) + k) : `${ansStr} (${k})`;
      if (!seen.has(alt)) { seen.add(alt); dist.push(alt); }
      k = k > 0 ? -k : -k + 1;
    }
    const opts = shuffle([ansStr, ...dist.slice(0, 3)]);
    return {
      id: `cp6_${category}_${Date.now()}_${randInt(100, 999)}`,
      category,
      categoryName,
      prompt,
      questionHtml: `<div style="margin-bottom:6px;">${prompt}</div>${svgHtml || ''}`,
      answer: ansStr,
      displayAnswer: fmt(Number(ansStr)) !== 'NaN' && /^-?\d+$/.test(ansStr) ? fmt(Number(ansStr)) : ansStr,
      acceptedAnswers: [ansStr, ansStr.replace('-', '−')],
      options: opts.map(o => /^-?\d+$/.test(o) ? fmt(Number(o)) : o),
      correctOptionIndex: opts.indexOf(ansStr),
      hint,
      solutionSteps
    };
  }

  function genReadCoord() {
    const x = randNonZero(-4, 4);
    const y = randNonZero(-4, 4);
    const askX = Math.random() < 0.5;
    const ans = askX ? x : y;
    const letter = pick(['A', 'B', 'C', 'M', 'K']);
    return makeTask({
      category: 'read_coord',
      categoryName: 'Координаты точки',
      prompt: `Определите по чертежу <strong>${askX ? 'абсциссу (координату x)' : 'ординату (координату y)'}</strong> точки <strong>${letter}</strong>:`,
      svgHtml: renderPlaneSvg([{ x, y, label: letter }]),
      answer: ans,
      distractors: [askX ? y : x, -ans, ans + 1],
      hint: askX ? 'Опустите перпендикуляр от точки на горизонтальную ось Ox.' : 'Проведите горизонталь от точки к вертикальной оси Oy.',
      solutionSteps: [
        `Координаты точки записываются в виде (${letter}(x; y)).`,
        `Точка ${letter} имеет координаты (${fmt(x)}; ${fmt(y)}).`,
        `${askX ? 'Абсцисса (x)' : 'Ордината (y)'} равна ${fmt(ans)}.`
      ]
    });
  }

  function genQuadrant() {
    const x = randNonZero(-4, 4);
    const y = randNonZero(-4, 4);
    const q = x > 0 && y > 0 ? 1 : (x < 0 && y > 0 ? 2 : (x < 0 && y < 0 ? 3 : 4));
    const letter = pick(['A', 'B', 'P', 'N', 'D']);
    return makeTask({
      category: 'quadrant',
      categoryName: 'Координатные четверти',
      prompt: `В какой координатной четверти (укажите номер <strong>1, 2, 3 или 4</strong>) лежит точка <strong>${letter}(${fmt(x)}; ${fmt(y)})</strong>?`,
      svgHtml: renderPlaneSvg([{ x, y, label: letter }]),
      answer: q,
      distractors: [1, 2, 3, 4].filter(v => v !== q),
      hint: 'I: (+; +), II: (−; +), III: (−; −), IV: (+; −).',
      solutionSteps: [
        `Знак абсциссы: x = ${fmt(x)} (${x > 0 ? '+' : '−'}).`,
        `Знак ординаты: y = ${fmt(y)} (${y > 0 ? '+' : '−'}).`,
        `Это ${q}-я координатная четверть.`
      ]
    });
  }

  function genSymmetry() {
    const x = randNonZero(-4, 4);
    const y = randNonZero(-4, 4);
    const axis = pick(['Ox', 'Oy']);
    const askX = Math.random() < 0.5;
    const sx = axis === 'Oy' ? -x : x;
    const sy = axis === 'Ox' ? -y : y;
    const ans = askX ? sx : sy;
    return makeTask({
      category: 'symmetry',
      categoryName: 'Симметрия на плоскости',
      prompt: `Точка <strong>A(${fmt(x)}; ${fmt(y)})</strong> отражена симметрично относительно оси <strong>${axis}</strong>. Найдите <strong>${askX ? 'координату x' : 'координату y'}</strong> новой точки A₁:`,
      svgHtml: renderPlaneSvg([{ x, y, label: 'A', color: '#263f61' }]),
      answer: ans,
      distractors: [-ans, askX ? sy : sx, ans + 1],
      hint: axis === 'Ox' ? 'При симметрии относительно оси Ox знак меняет только координата y.' : 'При симметрии относительно оси Oy знак меняет только координата x.',
      solutionSteps: [
        `При отражении относительно ${axis} получаем A₁(${fmt(sx)}; ${fmt(sy)}).`,
        `Искомая координата: ${fmt(ans)}.`
      ]
    });
  }

  function genDistanceArea() {
    if (Math.random() < 0.5) {
      const horiz = Math.random() < 0.5;
      const a = randInt(-4, -1);
      const b = randInt(1, 4);
      const c = randInt(-3, 3);
      const p1 = horiz ? { x: a, y: c, label: 'A' } : { x: c, y: a, label: 'A' };
      const p2 = horiz ? { x: b, y: c, label: 'B', color: '#263f61' } : { x: c, y: b, label: 'B', color: '#263f61' };
      const dist = Math.abs(b - a);
      return makeTask({
        category: 'distance_area',
        categoryName: 'Расстояния и площади',
        prompt: `Найдите длину отрезка <strong>AB</strong> в единичных клетках между точками <strong>A(${fmt(p1.x)}; ${fmt(p1.y)})</strong> и <strong>B(${fmt(p2.x)}; ${fmt(p2.y)})</strong>:`,
        svgHtml: renderPlaneSvg([p1, p2]),
        answer: dist,
        distractors: [Math.abs(a + b), dist + 1, Math.max(1, dist - 1)],
        hint: 'Точки лежат на одной прямой — найдите модуль разности их различающихся координат.',
        solutionSteps: [
          `Вычитаем координаты: |${fmt(b)} − (${fmt(a)})| = ${dist}.`,
          `Ответ: ${dist}.`
        ]
      });
    }

    const x1 = randInt(-4, -1), x2 = randInt(1, 4);
    const y1 = randInt(-3, -1), y2 = randInt(1, 4);
    const w = x2 - x1, h = y2 - y1;
    const area = w * h;
    const pts = [
      { x: x1, y: y1, label: 'A' },
      { x: x2, y: y1, label: 'B' },
      { x: x2, y: y2, label: 'C' },
      { x: x1, y: y2, label: 'D' }
    ];
    return makeTask({
      category: 'distance_area',
      categoryName: 'Расстояния и площади',
      prompt: 'Найдите <strong>площадь прямоугольника ABCD</strong>, изображённого на координатной плоскости:',
      svgHtml: renderPlaneSvg(pts, pts),
      answer: area,
      distractors: [2 * (w + h), area + w, Math.max(1, area - h)],
      hint: 'Найдите ширину (x₂ − x₁) и высоту (y₂ − y₁), затем перемножьте их.',
      solutionSteps: [
        `Ширина AB = ${x2} − (${fmt(x1)}) = ${w}.`,
        `Высота AD = ${y2} − (${fmt(y1)}) = ${h}.`,
        `Площадь S = ${w} · ${h} = ${area}.`
      ]
    });
  }

  function generateTask(category = 'mixed_all') {
    switch (String(category || 'mixed_all').trim()) {
      case 'read_coord': return genReadCoord();
      case 'quadrant': return genQuadrant();
      case 'symmetry': return genSymmetry();
      case 'distance_area': return genDistanceArea();
      default: return pick([genReadCoord, genQuadrant, genSymmetry, genDistanceArea])();
    }
  }

  function norm(s) {
    return String(s ?? '').trim().toLowerCase().replace(/−/g, '-').replace(/–/g, '-').replace(/,/g, '.').replace(/\s+/g, '');
  }

  function checkAnswer(task, ans) {
    if (!task) return false;
    const u = norm(ans);
    if (!u) return false;
    return u === norm(task.answer);
  }

  return {
    generateTask,
    checkAnswer,
    categories: [
      { id: 'mixed_all', title: 'Все темы' },
      { id: 'read_coord', title: 'Координаты точки' },
      { id: 'quadrant', title: 'Четверти' },
      { id: 'symmetry', title: 'Симметрия' },
      { id: 'distance_area', title: 'Расстояния и площади' }
    ]
  };
}));
