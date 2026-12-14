/**
 * Тренажёр по геометрии · 7 класс
 * «Три признака равенства треугольников (СУС, УСУ, ССС)»
 *
 * Полноценные геометрические задачи с параметрическими SVG-чертежами
 * (нахождение сторон, углов, периметров через доказательство равенства
 * треугольников по 1-му, 2-му и 3-му признакам).
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TriangleCongruenceTrainer = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const C = {
    bg: '#ffffff',
    border: 'rgba(38, 63, 97, 0.22)',
    ink: '#1e293b',
    blue: '#263f61',
    red: '#b7464e',
    emerald: '#0f766e',
    muted: '#64748b',
    fillBlue: 'rgba(38, 63, 97, 0.08)',
    fillRed: 'rgba(183, 70, 78, 0.08)'
  };

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function shuffle(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  /* =========================================================================
   * SVG ПОМОЩНИКИ (ЯВНЫЙ КОНТРАСТ ДЛЯ СВЕТЛОЙ И ТЁМНОЙ ТЕМ)
   * ========================================================================= */

  function drawTick(x1, y1, x2, y2, count, color) {
    if (!count) return '';
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;
    const tickHalf = 5.5;
    const spacing = 4.2;
    let out = '';
    for (let i = 0; i < count; i++) {
      const offset = (i - (count - 1) / 2) * spacing;
      const cx = mx + ux * offset;
      const cy = my + uy * offset;
      out += `<line x1="${(cx - nx * tickHalf).toFixed(1)}" y1="${(cy - ny * tickHalf).toFixed(1)}" x2="${(cx + nx * tickHalf).toFixed(1)}" y2="${(cy + ny * tickHalf).toFixed(1)}" stroke="${color}" stroke-width="2" stroke-linecap="round"/>`;
    }
    return out;
  }

  function drawAngleArc(vx, vy, p1x, p1y, p2x, p2y, count, color) {
    if (!count) return '';
    let a1 = Math.atan2(p1y - vy, p1x - vx);
    let a2 = Math.atan2(p2y - vy, p2x - vx);
    let diff = a2 - a1;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    if (diff < 0) {
      const tmp = a1;
      a1 = a2;
      a2 = tmp;
      diff = -diff;
    }
    let out = '';
    for (let i = 0; i < count; i++) {
      const r = 16 + i * 4.5;
      const sx = vx + r * Math.cos(a1);
      const sy = vy + r * Math.sin(a1);
      const ex = vx + r * Math.cos(a1 + diff);
      const ey = vy + r * Math.sin(a1 + diff);
      const largeArc = diff > Math.PI ? 1 : 0;
      out += `<path d="M ${sx.toFixed(1)} ${sy.toFixed(1)} A ${r} ${r} 0 ${largeArc} 1 ${ex.toFixed(1)} ${ey.toFixed(1)}" fill="none" stroke="${color}" stroke-width="1.9"/>`;
    }
    return out;
  }

  function drawRightAngle(vx, vy, dirX, dirY, size = 10) {
    return `<polyline points="${vx + dirX * size},${vy} ${vx + dirX * size},${vy + dirY * size} ${vx},${vy + dirY * size}" fill="none" stroke="${C.blue}" stroke-width="1.6"/>`;
  }

  function wrapSvg(inner, w = 380, h = 195) {
    return `
      <div class="tc-svg-wrap" style="display:flex; justify-content:center; margin:14px 0 4px;">
        <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="background:${C.bg}; border:1px solid ${C.border}; border-radius:12px; box-shadow:0 4px 14px rgba(0,0,0,0.08); max-width:100%; height:auto;">
          ${inner}
        </svg>
      </div>
    `.trim();
  }

  function svgBowtie(opts = {}) {
    const A = [68, 40], B = [68, 152], O = [190, 96], Cpt = [312, 40], D = [312, 152];
    const inner = `
      <polygon points="${A[0]},${A[1]} ${B[0]},${B[1]} ${O[0]},${O[1]}" fill="${C.fillBlue}" stroke="${C.blue}" stroke-width="2.2" stroke-linejoin="round"/>
      <polygon points="${Cpt[0]},${Cpt[1]} ${D[0]},${D[1]} ${O[0]},${O[1]}" fill="${C.fillRed}" stroke="${C.red}" stroke-width="2.2" stroke-linejoin="round"/>

      ${drawTick(A[0], A[1], O[0], O[1], opts.ao || 0, C.blue)}
      ${drawTick(O[0], O[1], D[0], D[1], opts.od || 0, C.red)}
      ${drawTick(B[0], B[1], O[0], O[1], opts.bo || 0, C.blue)}
      ${drawTick(O[0], O[1], Cpt[0], Cpt[1], opts.oc || 0, C.red)}

      ${drawAngleArc(O[0], O[1], A[0], A[1], B[0], B[1], opts.oLeft || 1, C.red)}
      ${drawAngleArc(O[0], O[1], Cpt[0], Cpt[1], D[0], D[1], opts.oRight || 1, C.red)}
      ${drawAngleArc(A[0], A[1], B[0], B[1], O[0], O[1], opts.angA || 0, C.blue)}
      ${drawAngleArc(D[0], D[1], Cpt[0], Cpt[1], O[0], O[1], opts.angD || 0, C.blue)}

      <text x="${A[0] - 14}" y="${A[1] - 4}" fill="${C.ink}" font-family="Onest, sans-serif" font-size="13" font-weight="800">A</text>
      <text x="${B[0] - 14}" y="${B[1] + 14}" fill="${C.ink}" font-family="Onest, sans-serif" font-size="13" font-weight="800">B</text>
      <text x="${O[0]}" y="${O[1] - 17}" fill="${C.ink}" font-family="Onest, sans-serif" font-size="13" font-weight="800" text-anchor="middle">O</text>
      <text x="${Cpt[0] + 8}" y="${Cpt[1] - 4}" fill="${C.ink}" font-family="Onest, sans-serif" font-size="13" font-weight="800">C</text>
      <text x="${D[0] + 8}" y="${D[1] + 14}" fill="${C.ink}" font-family="Onest, sans-serif" font-size="13" font-weight="800">D</text>
    `;
    return wrapSvg(inner, 380, 192);
  }

  function svgSharedSide(opts = {}) {
    const A = [64, 98], Cpt = [316, 98], B = [184, 30], D = [196, 166];
    const inner = `
      <polygon points="${A[0]},${A[1]} ${B[0]},${B[1]} ${Cpt[0]},${Cpt[1]}" fill="${C.fillBlue}" stroke="${C.blue}" stroke-width="2.2" stroke-linejoin="round"/>
      <polygon points="${A[0]},${A[1]} ${D[0]},${D[1]} ${Cpt[0]},${Cpt[1]}" fill="${C.fillRed}" stroke="${C.red}" stroke-width="2.2" stroke-linejoin="round"/>
      <line x1="${A[0]}" y1="${A[1]}" x2="${Cpt[0]}" y2="${Cpt[1]}" stroke="${C.ink}" stroke-width="2.6"/>

      ${drawTick(A[0], A[1], B[0], B[1], opts.ab || 0, C.blue)}
      ${drawTick(B[0], B[1], Cpt[0], Cpt[1], opts.bc || 0, C.blue)}
      ${drawTick(A[0], A[1], D[0], D[1], opts.ad || 0, C.red)}
      ${drawTick(D[0], D[1], Cpt[0], Cpt[1], opts.dc || 0, C.red)}

      ${drawAngleArc(A[0], A[1], B[0], B[1], Cpt[0], Cpt[1], opts.angBAC || 0, C.red)}
      ${drawAngleArc(A[0], A[1], Cpt[0], Cpt[1], D[0], D[1], opts.angDAC || 0, C.blue)}
      ${drawAngleArc(Cpt[0], Cpt[1], A[0], A[1], B[0], B[1], opts.angBCA || 0, C.red)}
      ${drawAngleArc(Cpt[0], Cpt[1], A[0], A[1], D[0], D[1], opts.angDCA || 0, C.blue)}

      <text x="${A[0] - 16}" y="${A[1] + 5}" fill="${C.ink}" font-family="Onest, sans-serif" font-size="13" font-weight="800">A</text>
      <text x="${B[0]}" y="${B[1] - 10}" fill="${C.ink}" font-family="Onest, sans-serif" font-size="13" font-weight="800" text-anchor="middle">B</text>
      <text x="${Cpt[0] + 10}" y="${Cpt[1] + 5}" fill="${C.ink}" font-family="Onest, sans-serif" font-size="13" font-weight="800">C</text>
      <text x="${D[0]}" y="${D[1] + 18}" fill="${C.ink}" font-family="Onest, sans-serif" font-size="13" font-weight="800" text-anchor="middle">D</text>
    `;
    return wrapSvg(inner, 380, 196);
  }

  function svgTriangleWithMedian(opts = {}) {
    const B = [190, 32], A = [74, 158], Cpt = [306, 158], M = [190, 158];
    const inner = `
      <polygon points="${A[0]},${A[1]} ${B[0]},${B[1]} ${Cpt[0]},${Cpt[1]}" fill="${C.fillBlue}" stroke="${C.blue}" stroke-width="2.2" stroke-linejoin="round"/>
      <line x1="${B[0]}" y1="${B[1]}" x2="${M[0]}" y2="${M[1]}" stroke="${C.red}" stroke-width="2.2"/>

      ${drawTick(A[0], A[1], B[0], B[1], opts.ab || 0, C.blue)}
      ${drawTick(B[0], B[1], Cpt[0], Cpt[1], opts.bc || 0, C.blue)}
      ${drawTick(A[0], A[1], M[0], M[1], opts.am || 0, C.red)}
      ${drawTick(M[0], M[1], Cpt[0], Cpt[1], opts.mc || 0, C.red)}

      ${drawAngleArc(B[0], B[1], A[0], A[1], M[0], M[1], opts.angABM || 0, C.red)}
      ${drawAngleArc(B[0], B[1], M[0], M[1], Cpt[0], Cpt[1], opts.angCBM || 0, C.red)}
      ${opts.rightAtM ? drawRightAngle(M[0], M[1], -1, -1, 10) : ''}

      <text x="${A[0] - 14}" y="${A[1] + 12}" fill="${C.ink}" font-family="Onest, sans-serif" font-size="13" font-weight="800">A</text>
      <text x="${B[0]}" y="${B[1] - 10}" fill="${C.ink}" font-family="Onest, sans-serif" font-size="13" font-weight="800" text-anchor="middle">B</text>
      <text x="${Cpt[0] + 8}" y="${Cpt[1] + 12}" fill="${C.ink}" font-family="Onest, sans-serif" font-size="13" font-weight="800">C</text>
      <text x="${M[0]}" y="${M[1] + 18}" fill="${C.red}" font-family="Onest, sans-serif" font-size="13" font-weight="800" text-anchor="middle">${opts.midLabel || 'M'}</text>
    `;
    return wrapSvg(inner, 380, 192);
  }

  function svgAngleSides() {
    const O = [60, 98], A = [175, 58], Cpt = [295, 36], B = [175, 138], D = [295, 160];
    const inner = `
      <line x1="${O[0]}" y1="${O[1]}" x2="${Cpt[0] + 24}" y2="${Cpt[1] - 5}" stroke="${C.blue}" stroke-width="2.2"/>
      <line x1="${O[0]}" y1="${O[1]}" x2="${D[0] + 24}" y2="${D[1] + 5}" stroke="${C.blue}" stroke-width="2.2"/>
      <line x1="${A[0]}" y1="${A[1]}" x2="${D[0]}" y2="${D[1]}" stroke="${C.red}" stroke-width="2"/>
      <line x1="${B[0]}" y1="${B[1]}" x2="${Cpt[0]}" y2="${Cpt[1]}" stroke="${C.emerald}" stroke-width="2"/>

      ${drawTick(O[0], O[1], A[0], A[1], 1, C.blue)}
      ${drawTick(O[0], O[1], B[0], B[1], 1, C.blue)}
      ${drawAngleArc(O[0], O[1], Cpt[0], Cpt[1], D[0], D[1], 1, C.red)}

      <circle cx="${A[0]}" cy="${A[1]}" r="3" fill="${C.ink}"/>
      <circle cx="${B[0]}" cy="${B[1]}" r="3" fill="${C.ink}"/>
      <circle cx="${Cpt[0]}" cy="${Cpt[1]}" r="3" fill="${C.ink}"/>
      <circle cx="${D[0]}" cy="${D[1]}" r="3" fill="${C.ink}"/>

      <text x="${O[0] - 15}" y="${O[1] + 4}" fill="${C.ink}" font-family="Onest, sans-serif" font-size="13" font-weight="800">O</text>
      <text x="${A[0] - 4}" y="${A[1] - 10}" fill="${C.ink}" font-family="Onest, sans-serif" font-size="13" font-weight="800">A</text>
      <text x="${B[0] - 4}" y="${B[1] + 18}" fill="${C.ink}" font-family="Onest, sans-serif" font-size="13" font-weight="800">B</text>
      <text x="${Cpt[0] + 4}" y="${Cpt[1] - 10}" fill="${C.ink}" font-family="Onest, sans-serif" font-size="13" font-weight="800">C</text>
      <text x="${D[0] + 4}" y="${D[1] + 18}" fill="${C.ink}" font-family="Onest, sans-serif" font-size="13" font-weight="800">D</text>
    `;
    return wrapSvg(inner, 380, 196);
  }

  function svgTwoCircles() {
    const A = [132, 98], B = [248, 98], Cpt = [190, 40], D = [190, 156];
    const inner = `
      <polygon points="${A[0]},${A[1]} ${Cpt[0]},${Cpt[1]} ${B[0]},${B[1]}" fill="${C.fillBlue}" stroke="${C.blue}" stroke-width="2.2" stroke-linejoin="round"/>
      <polygon points="${A[0]},${A[1]} ${D[0]},${D[1]} ${B[0]},${B[1]}" fill="${C.fillRed}" stroke="${C.red}" stroke-width="2.2" stroke-linejoin="round"/>
      <line x1="${A[0]}" y1="${A[1]}" x2="${B[0]}" y2="${B[1]}" stroke="${C.ink}" stroke-width="2.4"/>

      ${drawTick(A[0], A[1], Cpt[0], Cpt[1], 1, C.blue)}
      ${drawTick(A[0], A[1], D[0], D[1], 1, C.red)}
      ${drawTick(B[0], B[1], Cpt[0], Cpt[1], 2, C.blue)}
      ${drawTick(B[0], B[1], D[0], D[1], 2, C.red)}

      <text x="${A[0] - 15}" y="${A[1] + 4}" fill="${C.ink}" font-family="Onest, sans-serif" font-size="13" font-weight="800">A</text>
      <text x="${B[0] + 9}" y="${B[1] + 4}" fill="${C.ink}" font-family="Onest, sans-serif" font-size="13" font-weight="800">B</text>
      <text x="${Cpt[0]}" y="${Cpt[1] - 10}" fill="${C.ink}" font-family="Onest, sans-serif" font-size="13" font-weight="800" text-anchor="middle">C</text>
      <text x="${D[0]}" y="${D[1] + 18}" fill="${C.ink}" font-family="Onest, sans-serif" font-size="13" font-weight="800" text-anchor="middle">D</text>
    `;
    return wrapSvg(inner, 380, 196);
  }

  function makeNumericTask({ category, catName, prompt, questionText, svgHtml = '', answerNum, unitSuffix = '', hint, solutionSteps }) {
    const distractors = new Set([answerNum]);
    const offsets = [-8, -6, -4, -3, -2, 2, 3, 4, 6, 8, 10, -10];
    let guard = 0;
    while (distractors.size < 4 && guard < 40) {
      guard++;
      const cand = answerNum + pickRandom(offsets);
      if (cand > 0 && cand !== answerNum) distractors.add(cand);
    }
    const optsRaw = shuffle(Array.from(distractors)).slice(0, 4);
    const correctIndex = optsRaw.indexOf(answerNum);
    const options = optsRaw.map(v => ({
      text: String(v),
      html: unitSuffix ? `${v} <span class="opt-unit">${unitSuffix}</span>` : String(v)
    }));

    const questionHtml = svgHtml ? `${questionText}${svgHtml}` : questionText;
    return {
      category,
      catName,
      prompt,
      questionText,
      questionHtml,
      svgHtml,
      options,
      correctOptionIndex: correctIndex,
      answer: String(answerNum),
      displayAnswer: String(answerNum),
      unitSuffix,
      forceChoice: false,
      hint,
      solutionSteps
    };
  }

  /* =========================================================================
   * 1. ПЕРВЫЙ ПРИЗНАК (СУС: две стороны и угол между ними)
   * ========================================================================= */

  function genSasBowtie() {
    const ao = randInt(4, 11);
    const bo = randInt(5, 12);
    const ab = randInt(Math.abs(ao - bo) + 2, ao + bo - 2);
    const mode = pickRandom(['perim', 'angle', 'side']);

    if (mode === 'angle') {
      const angA = randInt(38, 82);
      const angO = randInt(40, 75);
      const angC = 180 - angA - angO;
      const svgHtml = svgBowtie({ ao: 1, od: 1, bo: 2, oc: 2, oLeft: 1, oRight: 1 });
      return makeNumericTask({
        category: 'sas',
        catName: '1-й признак (СУС)',
        prompt: 'Докажите равенство треугольников и найдите угол:',
        questionText: `Отрезки AD и BC пересекаются в точке O так, что <strong>AO = OD</strong> и <strong>BO = OC</strong>. Известно, что <strong>∠BAO = ${angA}°</strong> и <strong>∠AOB = ${angO}°</strong>.<br>Найдите величину угла <strong>∠DCO</strong> (в градусах).`,
        svgHtml,
        answerNum: angC,
        unitSuffix: '°',
        hint: 'Докажите △AOB = △DOC по 1-му признаку (вертикальные углы), найдите ∠ABO из суммы углов треугольника и учтите, что ∠DCO = ∠ABO.',
        solutionSteps: [
          'Рассмотрим △AOB и △DOC: AO = OD, BO = OC, а ∠AOB = ∠DOC как вертикальные.',
          'По 1-му признаку (СУС) △AOB = △DOC.',
          `В △AOB: ∠ABO = 180° − ${angA}° − ${angO}° = ${angC}°.`,
          `Так как треугольники равны, ∠DCO = ∠ABO = <strong>${angC}°</strong>.`
        ]
      });
    }

    if (mode === 'perim') {
      const perim = ao + bo + ab;
      const svgHtml = svgBowtie({ ao: 1, od: 1, bo: 2, oc: 2, oLeft: 1, oRight: 1 });
      return makeNumericTask({
        category: 'sas',
        catName: '1-й признак (СУС)',
        prompt: 'Докажите равенство треугольников и найдите периметр:',
        questionText: `Отрезки AD и BC пересекаются в точке O и делятся ею пополам. Известно, что <strong>AD = ${2 * ao} см</strong>, <strong>BC = ${2 * bo} см</strong> и <strong>AB = ${ab} см</strong>.<br>Найдите периметр треугольника <strong>DOC</strong> (в см).`,
        svgHtml,
        answerNum: perim,
        unitSuffix: 'см',
        hint: 'Если отрезки делятся точкой O пополам, то AO = OD = AD/2 и BO = OC = BC/2. Примените 1-й признак с вертикальными углами.',
        solutionSteps: [
          `Точка O — середина AD и BC, поэтому OD = AO = ${ao} см, OC = BO = ${bo} см.`,
          '∠AOB = ∠DOC как вертикальные, значит △AOB = △DOC по 1-му признаку (СУС).',
          `Отсюда CD = AB = ${ab} см.`,
          `Периметр △DOC = ${ao} + ${bo} + ${ab} = <strong>${perim} см</strong>.`
        ]
      });
    }

    const svgHtml = svgBowtie({ ao: 1, od: 1, bo: 2, oc: 2, oLeft: 1, oRight: 1 });
    return makeNumericTask({
      category: 'sas',
      catName: '1-й признак (СУС)',
      prompt: 'Найдите длину отрезка CD:',
      questionText: `Отрезки AD и BC пересекаются в точке O так, что <strong>AO = OD</strong> и <strong>BO = OC</strong>. Периметр треугольника AOB равен <strong>${ao + bo + ab} см</strong>, причём <strong>AO = ${ao} см</strong>, <strong>OC = ${bo} см</strong>.<br>Найдите длину стороны <strong>CD</strong> (в см).`,
      svgHtml,
      answerNum: ab,
      unitSuffix: 'см',
      hint: 'Найдите AB из периметра △AOB (учтите, что BO = OC), а затем докажите равенство △AOB = △DOC.',
      solutionSteps: [
        `Так как BO = OC = ${bo} см, в △AOB сторона AB = ${ao + bo + ab} − ${ao} − ${bo} = ${ab} см.`,
        '△AOB = △DOC по 1-му признаку (AO = OD, BO = OC, ∠AOB = ∠DOC — вертикальные).',
        `Следовательно, CD = AB = <strong>${ab} см</strong>.`
      ]
    });
  }

  function genSasBisectorOrAngle() {
    if (Math.random() < 0.5) {
      const ab = randInt(7, 15);
      const ad = randInt(4, 9);
      const bd = randInt(5, 12);
      const perim = ab + ad + bd;
      const svgHtml = svgTriangleWithMedian({ ab: 1, bc: 1, angABM: 1, angCBM: 1, midLabel: 'D' });

      return makeNumericTask({
        category: 'sas',
        catName: '1-й признак (СУС)',
        prompt: 'Решите задачу с биссектрисой треугольника:',
        questionText: `В треугольнике ABC проведена биссектриса BD, причём <strong>AB = BC = ${ab} см</strong>, <strong>BD = ${bd} см</strong>, а основание <strong>AC = ${2 * ad} см</strong>.<br>Найдите периметр треугольника <strong>BCD</strong> (в см).`,
        svgHtml,
        answerNum: perim,
        unitSuffix: 'см',
        hint: 'Докажите равенство △ABD = △CBD по 1-му признаку (BD — общая, AB = BC, ∠ABD = ∠CBD). Тогда AD = CD = AC/2.',
        solutionSteps: [
          'В △ABD и △CBD: AB = BC (по условию), ∠ABD = ∠CBD (BD — биссектриса), BD — общая.',
          'Треугольники равны по 1-му признаку (СУС), значит AD = CD.',
          `Так как AC = ${2 * ad} см, то CD = ${2 * ad} : 2 = ${ad} см.`,
          `Периметр △BCD = ${ab} + ${bd} + ${ad} = <strong>${perim} см</strong>.`
        ]
      });
    }

    const oa = randInt(5, 11);
    const ac = randInt(4, 10);
    const bc = randInt(10, 18);
    const svgHtml = svgAngleSides();

    return makeNumericTask({
      category: 'sas',
      catName: '1-й признак (СУС)',
      prompt: 'Докажите равенство треугольников на сторонах угла:',
      questionText: `На сторонах угла O отложены равные отрезки <strong>OA = OB = ${oa} см</strong> и равные отрезки <strong>AC = BD = ${ac} см</strong> (точки A и B лежат ближе к O). Известно, что <strong>BC = ${bc} см</strong>.<br>Найдите длину отрезка <strong>AD</strong> (в см).`,
      svgHtml,
      answerNum: bc,
      unitSuffix: 'см',
      hint: 'Сравните △OAD и △OBC: угол ∠O у них общий, OA = OB и OD = OA + AC = OB + BD = OC.',
      solutionSteps: [
        `OD = OB + BD = ${oa} + ${ac} = ${oa + ac} см, OC = OA + AC = ${oa} + ${ac} = ${oa + ac} см, значит OC = OD.`,
        'В △OAD и △OBC: OA = OB, OD = OC, а угол ∠O — общий.',
        'По 1-му признаку (СУС) △OAD = △OBC.',
        `Следовательно, AD = BC = <strong>${bc} см</strong>.`
      ]
    });
  }

  /* =========================================================================
   * 2. ВТОРОЙ ПРИЗНАК (УСУ: сторона и два прилежащих угла)
   * ========================================================================= */

  function genAsaBowtie() {
    const ao = randInt(5, 12);
    const bo = randInt(4, 10);
    const ab = randInt(Math.abs(ao - bo) + 2, ao + bo - 2);
    const askPerim = Math.random() < 0.55;
    const svgHtml = svgBowtie({ ao: 1, od: 1, angA: 2, angD: 2, oLeft: 1, oRight: 1 });

    if (askPerim) {
      const perim = ao + bo + ab;
      return makeNumericTask({
        category: 'asa',
        catName: '2-й признак (УСУ)',
        prompt: 'Докажите равенство треугольников и найдите периметр:',
        questionText: `Отрезки AD и BC пересекаются в точке O, причём <strong>O — середина AD</strong> (<strong>AD = ${2 * ao} см</strong>) и <strong>∠BAO = ∠CDO</strong>. Известно, что <strong>CD = ${ab} см</strong> и <strong>BC = ${2 * bo} см</strong>.<br>Найдите периметр треугольника <strong>AOB</strong> (в см).`,
        svgHtml,
        answerNum: perim,
        unitSuffix: 'см',
        hint: 'Докажите △AOB = △DOC по 2-му признаку (AO = OD, ∠BAO = ∠CDO, ∠AOB = ∠DOC — вертикальные). Тогда AB = CD и BO = OC = BC/2.',
        solutionSteps: [
          `AO = OD = ${2 * ao} : 2 = ${ao} см.`,
          'В △AOB и △DOC: AO = OD, ∠BAO = ∠CDO, ∠AOB = ∠DOC (вертикальные).',
          'По 2-му признаку (УСУ) △AOB = △DOC.',
          `Отсюда AB = CD = ${ab} см и BO = OC = ${2 * bo} : 2 = ${bo} см.`,
          `Периметр △AOB = ${ao} + ${bo} + ${ab} = <strong>${perim} см</strong>.`
        ]
      });
    }

    const angB = randInt(42, 86);
    return makeNumericTask({
      category: 'asa',
      catName: '2-й признак (УСУ)',
      prompt: 'Найдите величину угла в равных треугольниках:',
      questionText: `Отрезки AD и BC пересекаются в точке O так, что <strong>AO = OD</strong> и <strong>∠BAO = ∠CDO</strong>. Известно, что <strong>∠ABO = ${angB}°</strong>.<br>Найдите градусную меру угла <strong>∠DCO</strong>.`,
      svgHtml,
      answerNum: angB,
      unitSuffix: '°',
      hint: 'Используйте 2-й признак равенства треугольников (УСУ) с вертикальными углами при вершине O.',
      solutionSteps: [
        'В △AOB и △DOC: AO = OD, ∠BAO = ∠CDO (по условию), ∠AOB = ∠DOC (вертикальные).',
        'По 2-му признаку (УСУ) △AOB = △DOC.',
        `Следовательно, соответственные углы равны: ∠DCO = ∠ABO = <strong>${angB}°</strong>.`
      ]
    });
  }

  function genAsaSharedDiagonal() {
    const ab = randInt(6, 14);
    const bc = randInt(7, 15);
    const ac = randInt(Math.max(ab, bc) - 2, ab + bc - 2);
    const mode = pickRandom(['quad_perim', 'angle_sum', 'diff_sides']);
    const svgHtml = svgSharedSide({ angBAC: 1, angDAC: 1, angBCA: 2, angDCA: 2 });

    if (mode === 'angle_sum') {
      const a1 = randInt(28, 52);
      const a2 = randInt(30, 58);
      const angD = 180 - a1 - a2;
      return makeNumericTask({
        category: 'asa',
        catName: '2-й признак (УСУ)',
        prompt: 'Найдите угол четырёхугольника:',
        questionText: `В четырёхугольнике ABCD диагональ AC образует равные углы со сторонами: <strong>∠BAC = ∠DAC = ${a1}°</strong> и <strong>∠BCA = ∠DCA = ${a2}°</strong>.<br>Найдите градусную меру угла <strong>∠ADC</strong>.`,
        svgHtml,
        answerNum: angD,
        unitSuffix: '°',
        hint: 'Докажите △ABC = △ADC по 2-му признаку (AC — общая) и найдите угол в треугольнике через сумму углов 180°.',
        solutionSteps: [
          'В △ABC и △ADC: сторона AC — общая, ∠BAC = ∠DAC и ∠BCA = ∠DCA.',
          'По 2-му признаку (УСУ) △ABC = △ADC.',
          `Из △ADC: ∠ADC = 180° − ${a1}° − ${a2}° = <strong>${angD}°</strong>.`
        ]
      });
    }

    if (mode === 'quad_perim') {
      const perimQuad = 2 * (ab + bc);
      return makeNumericTask({
        category: 'asa',
        catName: '2-й признак (УСУ)',
        prompt: 'Найдите периметр четырёхугольника ABCD:',
        questionText: `В четырёхугольнике ABCD проведена диагональ AC так, что <strong>∠BAC = ∠DAC</strong> и <strong>∠BCA = ∠DCA</strong>. Известно, что <strong>AB = ${ab} см</strong> и <strong>DC = ${bc} см</strong>.<br>Найдите периметр четырёхугольника <strong>ABCD</strong> (в см).`,
        svgHtml,
        answerNum: perimQuad,
        unitSuffix: 'см',
        hint: 'Докажите △ABC = △ADC по 2-му признаку (AC — общая). Тогда AD = AB и BC = DC.',
        solutionSteps: [
          '△ABC = △ADC по 2-му признаку (AC — общая сторона, прилежащие углы равны).',
          `Значит, AD = AB = ${ab} см и BC = DC = ${bc} см.`,
          `Периметр ABCD = ${ab} + ${bc} + ${bc} + ${ab} = <strong>${perimQuad} см</strong>.`
        ]
      });
    }

    const perimTri = ab + bc + ac;
    return makeNumericTask({
      category: 'asa',
      catName: '2-й признак (УСУ)',
      prompt: 'Найдите длину диагонали AC:',
      questionText: `В четырёхугольнике ABCD углы при диагонали AC равны: <strong>∠BAC = ∠DAC</strong> и <strong>∠BCA = ∠DCA</strong>. Периметр треугольника ABC равен <strong>${perimTri} см</strong>, причём <strong>AD = ${ab} см</strong> и <strong>DC = ${bc} см</strong>.<br>Найдите длину <strong>AC</strong> (в см).`,
      svgHtml,
      answerNum: ac,
      unitSuffix: 'см',
      hint: 'Из равенства △ABC = △ADC (по 2-му признаку) следует AB = AD и BC = DC. Вычтите их из периметра △ABC.',
      solutionSteps: [
        '△ABC = △ADC по 2-му признаку (AC — общая, ∠BAC = ∠DAC, ∠BCA = ∠DCA).',
        `Поэтому AB = AD = ${ab} см и BC = DC = ${bc} см.`,
        `Тогда AC = P(ABC) − AB − BC = ${perimTri} − ${ab} − ${bc} = <strong>${ac} см</strong>.`
      ]
    });
  }

  /* =========================================================================
   * 3. ТРЕТИЙ ПРИЗНАК (ССС: три стороны)
   * ========================================================================= */

  function genSssQuadAndCircles() {
    const mode = pickRandom(['angle', 'quad_perim', 'circles']);

    if (mode === 'angle') {
      const a1 = randInt(32, 54);
      const a2 = randInt(35, 62);
      const angD = 180 - a1 - a2;
      const svgHtml = svgSharedSide({ ab: 1, ad: 1, bc: 2, dc: 2 });

      return makeNumericTask({
        category: 'sss',
        catName: '3-й признак (ССС)',
        prompt: 'Докажите равенство треугольников и найдите угол:',
        questionText: `В четырёхугольнике ABCD стороны <strong>AB = AD</strong> и <strong>BC = DC</strong>. Известно, что <strong>∠BAC = ${a1}°</strong> и <strong>∠BCA = ${a2}°</strong>.<br>Найдите величину угла <strong>∠ADC</strong> (в градусах).`,
        svgHtml,
        answerNum: angD,
        unitSuffix: '°',
        hint: 'Проведите диагональ AC и докажите △ABC = △ADC по 3-му признаку (ССС). Затем найдите ∠ABC = ∠ADC из суммы углов треугольника.',
        solutionSteps: [
          'В △ABC и △ADC: AB = AD, BC = DC, сторона AC — общая.',
          'По 3-му признаку (ССС) △ABC = △ADC, значит ∠ADC = ∠ABC.',
          `В △ABC: ∠ABC = 180° − ${a1}° − ${a2}° = ${angD}°.`,
          `Следовательно, ∠ADC = <strong>${angD}°</strong>.`
        ]
      });
    }

    if (mode === 'quad_perim') {
      const ab = randInt(5, 13);
      const dc = randInt(6, 15);
      const ac = randInt(Math.max(ab, dc) - 2, ab + dc - 2);
      const perimABC = ab + dc + ac;
      const perimQuad = 2 * (ab + dc);
      const svgHtml = svgSharedSide({ ab: 1, ad: 1, bc: 2, dc: 2 });

      return makeNumericTask({
        category: 'sss',
        catName: '3-й признак (ССС)',
        prompt: 'Найдите периметр четырёхугольника ABCD:',
        questionText: `В четырёхугольнике ABCD стороны <strong>AB = AD</strong> и <strong>BC = DC</strong>. Периметр треугольника ABC равен <strong>${perimABC} см</strong>, диагональ <strong>AC = ${ac} см</strong>.<br>Найдите периметр четырёхугольника <strong>ABCD</strong> (в см).`,
        svgHtml,
        answerNum: perimQuad,
        unitSuffix: 'см',
        hint: 'Из периметра △ABC найдите сумму AB + BC = P(ABC) − AC. По 3-му признаку △ABC = △ADC, поэтому AD + DC = AB + BC.',
        solutionSteps: [
          `Сумма двух сторон: AB + BC = P(ABC) − AC = ${perimABC} − ${ac} = ${ab + dc} см.`,
          '△ABC = △ADC по 3-му признаку (AC — общая), значит AD + DC = AB + BC.',
          `Периметр ABCD = 2 · (${ab + dc}) = <strong>${perimQuad} см</strong>.`
        ]
      });
    }

    // Две пересекающиеся окружности
    const r1 = randInt(5, 11);
    const r2 = randInt(6, 12);
    const ab = randInt(Math.abs(r1 - r2) + 2, r1 + r2 - 2);
    const perimABD = r1 + r2 + ab;
    const svgHtml = svgTwoCircles();

    return makeNumericTask({
      category: 'sss',
      catName: '3-й признак (ССС)',
      prompt: 'Решите задачу о пересекающихся окружностях:',
      questionText: `Две окружности с центрами A и B и радиусами <strong>${r1} см</strong> и <strong>${r2} см</strong> пересекаются в точках C и D. Расстояние между центрами <strong>AB = ${ab} см</strong>.<br>Найдите периметр треугольника <strong>ABD</strong> (в см).`,
      svgHtml,
      answerNum: perimABD,
      unitSuffix: 'см',
      hint: 'Отрезки AC и AD — радиусы первой окружности (равны r₁), а BC и BD — радиусы второй (равны r₂). Треугольники ABC и ABD равны по 3-му признаку.',
      solutionSteps: [
        `Точки C и D лежат на обеих окружностях: AD = AC = ${r1} см, BD = BC = ${r2} см.`,
        '△ABC = △ABD по 3-му признаку (AB — общая).',
        `Периметр △ABD = ${r1} + ${r2} + ${ab} = <strong>${perimABD} см</strong>.`
      ]
    });
  }

  function genSssMedianPerimeter() {
    const ab = randInt(7, 14);
    const am = randInt(4, 9);
    const bm = randInt(Math.abs(ab - am) + 2, ab + am - 2);
    const perimABM = ab + am + bm;
    const perimABC = 2 * ab + 2 * am;
    const svgHtml = svgTriangleWithMedian({ ab: 1, bc: 1, am: 2, mc: 2, midLabel: 'M' });

    return makeNumericTask({
      category: 'sss',
      catName: '3-й признак (ССС)',
      prompt: 'Найдите периметр треугольника ABC:',
      questionText: `В треугольнике ABC стороны <strong>AB = BC</strong>, а <strong>BM</strong> — медиана к стороне AC. Известно, что периметр треугольника ABM равен <strong>${perimABM} см</strong>, а медиана <strong>BM = ${bm} см</strong>.<br>Найдите периметр треугольника <strong>ABC</strong> (в см).`,
      svgHtml,
      answerNum: perimABC,
      unitSuffix: 'см',
      hint: 'Докажите равенство △ABM = △CBM по 3-му признаку. Тогда периметр △ABC = 2 · (AB + AM) = 2 · (P(ABM) − BM).',
      solutionSteps: [
        'В △ABM и △CBM: AB = BC (по условию), AM = MC (BM — медиана), сторона BM — общая.',
        'По 3-му признаку (ССС) △ABM = △CBM.',
        `AB + AM = P(ABM) − BM = ${perimABM} − ${bm} = ${ab + am} см.`,
        `Периметр △ABC = (AB + AM) + (BC + MC) = 2 · ${ab + am} = <strong>${perimABC} см</strong>.`
      ]
    });
  }

  /* =========================================================================
   * 4. КОМБИНИРОВАННЫЕ ЗАДАЧИ (problems)
   * ========================================================================= */

  function genCombinedBisectorAngle() {
    const a1 = randInt(24, 42);
    const angB = randInt(50, 96);
    const angBCD = 180 - a1 - angB;
    const svgHtml = svgSharedSide({ angBAC: 1, angDAC: 1, angBCA: 2, angDCA: 2 });

    return makeNumericTask({
      category: 'problems',
      catName: 'Задача · Признаки равенства',
      prompt: 'Найдите угол четырёхугольника:',
      questionText: `В четырёхугольнике ABCD диагональ AC делит углы A и C пополам: <strong>∠BAC = ∠DAC = ${a1}°</strong>, <strong>∠BCA = ∠DCA</strong>. Известно, что <strong>∠ABC = ${angB}°</strong>.<br>Найдите полный угол <strong>∠BCD</strong> (в градусах).`,
      svgHtml,
      answerNum: 2 * angBCD,
      unitSuffix: '°',
      hint: 'Найдите ∠BCA из △ABC (сумма углов 180°), а затем удвойте его, так как ∠BCD = ∠BCA + ∠DCA.',
      solutionSteps: [
        `Из △ABC: ∠BCA = 180° − ${a1}° − ${angB}° = ${angBCD}°.`,
        'Так как ∠DCA = ∠BCA (или из равенства △ABC = △ADC по 2-му признаку),',
        `∠BCD = 2 · ${angBCD}° = <strong>${2 * angBCD}°</strong>.`
      ]
    });
  }

  function genCombinedDeltoidFullAngles() {
    const angBAC = randInt(32, 58);
    const angBCA = randInt(28, 52);
    const fullB = 180 - angBAC - angBCA;
    const fullA = 2 * angBAC;
    const askA = Math.random() < 0.5;
    const svgHtml = svgSharedSide({ ab: 1, ad: 1, bc: 2, dc: 2 });

    if (askA) {
      return makeNumericTask({
        category: 'problems',
        catName: 'Задача · 3-й признак',
        prompt: 'Найдите угол ∠BAD четырёхугольника:',
        questionText: `В четырёхугольнике ABCD стороны <strong>AB = AD</strong> и <strong>BC = DC</strong>. Известно, что <strong>∠ABC = ${fullB}°</strong> и <strong>∠BCA = ${angBCA}°</strong>.<br>Найдите величину угла <strong>∠BAD</strong> (в градусах).`,
        svgHtml,
        answerNum: fullA,
        unitSuffix: '°',
        hint: 'Найдите ∠BAC из △ABC, а затем используйте равенство △ABC = △ADC по 3-му признаку (∠DAC = ∠BAC).',
        solutionSteps: [
          `Из △ABC: ∠BAC = 180° − ${fullB}° − ${angBCA}° = ${angBAC}°.`,
          '△ABC = △ADC по 3-му признаку (AB = AD, BC = DC, AC — общая).',
          `Поэтому ∠DAC = ∠BAC = ${angBAC}°, и ∠BAD = 2 · ${angBAC}° = <strong>${fullA}°</strong>.`
        ]
      });
    }

    return makeNumericTask({
      category: 'problems',
      catName: 'Задача · 3-й признак',
      prompt: 'Найдите сумму углов ∠ABC + ∠ADC:',
      questionText: `В четырёхугольнике ABCD стороны <strong>AB = AD</strong> и <strong>BC = DC</strong>. Известно, что <strong>∠BAC = ${angBAC}°</strong> и <strong>∠BCA = ${angBCA}°</strong>.<br>Найдите сумму углов <strong>∠ABC + ∠ADC</strong> (в градусах).`,
      svgHtml,
      answerNum: 2 * fullB,
      unitSuffix: '°',
      hint: 'Докажите △ABC = △ADC по 3-му признаку, найдите ∠ABC из △ABC и учтите, что ∠ADC = ∠ABC.',
      solutionSteps: [
        `Из △ABC: ∠ABC = 180° − ${angBAC}° − ${angBCA}° = ${fullB}°.`,
        'По 3-му признаку △ABC = △ADC, поэтому ∠ADC = ∠ABC = ' + fullB + '°.',
        `Сумма: ${fullB}° + ${fullB}° = <strong>${2 * fullB}°</strong>.`
      ]
    });
  }

  const GENERATORS = {
    sas: [genSasBowtie, genSasBisectorOrAngle],
    asa: [genAsaBowtie, genAsaSharedDiagonal],
    sss: [genSssQuadAndCircles, genSssMedianPerimeter],
    problems: [genCombinedBisectorAngle, genCombinedDeltoidFullAngles, genSasBowtie, genSssMedianPerimeter]
  };

  function generateTask(category = 'all') {
    const keys = Object.keys(GENERATORS);
    const normalized = String(category || 'all').replace(/^tc_/, '');
    const targetCat = (normalized && normalized !== 'all' && GENERATORS[normalized])
      ? normalized
      : pickRandom(keys);
    const fn = pickRandom(GENERATORS[targetCat]);
    return fn();
  }

  function normalizeStr(s) {
    return String(s || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '');
  }

  function checkAnswer(task, rawUserAnswer) {
    if (!task) return { isCorrect: false, error: 'Задание не найдено' };

    if (typeof rawUserAnswer === 'number' && rawUserAnswer >= 0 && rawUserAnswer < (task.options ? task.options.length : 4)) {
      const isCorrect = rawUserAnswer === task.correctOptionIndex;
      return {
        isCorrect,
        correctIndex: task.correctOptionIndex,
        displayAnswer: `${task.displayAnswer}${task.unitSuffix ? ' ' + task.unitSuffix : ''}`.trim()
      };
    }

    const rawStr = String(rawUserAnswer || '').trim();
    if (!rawStr) return { isCorrect: false, error: 'Введите ответ' };

    const uNum = Number(rawStr.replace(',', '.'));
    const cNum = Number(String(task.answer).replace(',', '.'));
    if (!Number.isNaN(uNum) && !Number.isNaN(cNum) && Math.abs(uNum - cNum) < 1e-6) {
      return {
        isCorrect: true,
        displayAnswer: `${task.displayAnswer}${task.unitSuffix ? ' ' + task.unitSuffix : ''}`.trim()
      };
    }

    return {
      isCorrect: false,
      displayAnswer: `${task.displayAnswer}${task.unitSuffix ? ' ' + task.unitSuffix : ''}`.trim()
    };
  }

  return {
    generateTask,
    checkAnswer,
    GENERATORS
  };
}));
