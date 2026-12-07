/**
 * ==============================================================================
 * ТРЕНАЖЁР ОГЭ ПО МАТЕМАТИКЕ · ЗАДАНИЕ №21 (ЧАСТЬ 2 · 2 БАЛЛА)
 * «Текстовые задачи на движение, работу, смеси и проценты»
 * Опора на прототипы открытого банка ФИПИ и РЕШУ ОГЭ (Вариант № 84692639)
 * ==============================================================================
 */

(function (root, factory) {
  const exported = factory();
  if (typeof define === 'function' && define.amd) {
    define([], function () { return exported; });
  }
  if (typeof module === 'object' && module.exports) {
    module.exports = exported;
  }
  if (typeof window !== 'undefined') {
    window.OgeTask21Trainer = exported;
  }
  if (root) {
    root.OgeTask21Trainer = exported;
  }
}(typeof self !== 'undefined' ? self : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function cleanFloat(n) {
    return Math.round(n * 1e6) / 1e6;
  }

  function formatNum(n) {
    return String(cleanFloat(n)).replace('.', ',');
  }

  function fracHtml(num, den) {
    return `<span class="fraction"><span class="num">${num}</span><span class="den">${den}</span></span>`;
  }

  function makeCriteria() {
    return '<strong>2 балла:</strong> ход решения верный, все его шаги выполнены правильно (составлена математическая модель / уравнение, проведены преобразования с учётом ОДЗ, отброшены посторонние корни), получен верный ответ. <strong>1 балл:</strong> ход решения верный, но допущена одна вычислительная ошибка. <strong>0 баллов:</strong> модель составлена неверно или решение не соответствует критериям.';
  }

  const DEFAULT_PROMPT = 'Решите текстовую задачу (Часть 2 · ОГЭ №21) с полным оформлением в тетради и запишите ответ:';

  // =========================================================================
  // КАТЕГОРИЯ 1: ДВИЖЕНИЕ ПО ВОДЕ (water_motion)
  // =========================================================================

  // №3, №35: Баржа по течению s1 и против s2 за общее время T
  function genWaterBargeDifferentDist() {
    const cases = [
      { s1: 64, s2: 48, t: 8, u: 5, v: 15 },  // PDF №3
      { s1: 88, s2: 72, t: 10, u: 5, v: 17 }, // PDF №35
      { s1: 72, s2: 48, t: 8, u: 3, v: 15 },
      { s1: 100, s2: 64, t: 9, u: 2, v: 18 },
      { s1: 96, s2: 80, t: 9, u: 4, v: 20 },
      { s1: 45, s2: 36, t: 7, u: 3, v: 12 },
      { s1: 80, s2: 60, t: 9, u: 4, v: 16 },
      { s1: 72, s2: 90, t: 8, u: 3, v: 21 }
    ];
    const c = pickRandom(cases);
    const tDown = cleanFloat(c.s1 / (c.v + c.u));
    const tUp = cleanFloat(c.s2 / (c.v - c.u));

    return {
      id: 'oge21_water_barge_' + c.s1 + '_' + c.s2 + '_' + c.u,
      category: 'water_motion',
      catName: 'Движение по воде (по течению и обратно)',
      promptText: DEFAULT_PROMPT,
      questionHtml: `<div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">Баржа прошла по течению реки <strong>${c.s1}</strong> км и, повернув обратно, прошла ещё <strong>${c.s2}</strong> км, затратив на весь путь <strong>${c.t}</strong> часов. Найдите собственную скорость баржи, если скорость течения реки равна <strong>${c.u}</strong> км/ч.</div>`,
      answer: c.v,
      displayAnswer: `${c.v}`,
      canonicalAnswerStr: `${c.v}`,
      criteriaInfo: makeCriteria(),
      mistakeHint: 'Пусть x км/ч — собственная скорость баржи (x > ' + c.u + '). Составьте уравнение: ' + c.s1 + '/(x + ' + c.u + ') + ' + c.s2 + '/(x − ' + c.u + ') = ' + c.t + '.',
      solutionSteps: [
        `Пусть <i>x</i> км/ч — собственная скорость баржи (<i>x</i> &gt; ${c.u}). Тогда скорость по течению равна (<i>x</i> + ${c.u}) км/ч, а против течения — (<i>x</i> − ${c.u}) км/ч.`,
        `Время движения по течению и обратно в сумме равно ${c.t} ч:<br>${fracHtml(c.s1, `<i>x</i> + ${c.u}`)} + ${fracHtml(c.s2, `<i>x</i> − ${c.u}`)} = ${c.t}.`,
        `Приводя к общему знаменателю (<i>x</i> + ${c.u})(<i>x</i> − ${c.u}) ≠ 0 и раскрывая скобки, получаем квадратное уравнение, положительный корень которого <i>x</i> = <strong>${c.v}</strong> км/ч (проверка: ${formatNum(tDown)} + ${formatNum(tUp)} = ${c.t} ч).`
      ]
    };
  }

  // №5, №14, №24: Плот и яхта/лодка туда и обратно
  function genWaterRaftAndBoat() {
    const cases = [
      { s: 80, t0: 2, sRaft: 22, u: 2, v: 18, vessel: 'яхта' },  // PDF №5
      { s: 126, t0: 1, sRaft: 34, u: 2, v: 16, vessel: 'яхта' }, // PDF №14
      { s: 90, t0: 1, sRaft: 52, u: 4, v: 16, vessel: 'моторная лодка' }, // PDF №24
      { s: 45, t0: 1, sRaft: 27, u: 3, v: 12, vessel: 'моторная лодка' },
      { s: 72, t0: 2, sRaft: 36, u: 3, v: 15, vessel: 'яхта' },
      { s: 108, t0: 1, sRaft: 48, u: 3, v: 15, vessel: 'яхта' },
      { s: 126, t0: 2, sRaft: 36, u: 2, v: 16, vessel: 'моторная лодка' },
      { s: 140, t0: 2, sRaft: 57, u: 3, v: 17, vessel: 'яхта' }
    ];
    const c = pickRandom(cases);
    const tRaft = cleanFloat(c.sRaft / c.u);
    const tBoat = cleanFloat(tRaft - c.t0);
    const t0Text = c.t0 === 1 ? '1 час' : `${c.t0} часа`;

    return {
      id: 'oge21_water_raft_' + c.s + '_' + c.sRaft + '_' + c.u,
      category: 'water_motion',
      catName: 'Движение по воде (плот и лодка)',
      promptText: DEFAULT_PROMPT,
      questionHtml: `<div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">Расстояние между пристанями <i>А</i> и <i>В</i> равно <strong>${c.s}</strong> км. Из <i>А</i> в <i>В</i> по течению реки отправился плот, а через <strong>${t0Text}</strong> вслед за ним отправилась ${c.vessel}, которая, прибыв в пункт <i>В</i>, тотчас повернула обратно и возвратилась в <i>А</i>. К этому времени плот прошёл <strong>${c.sRaft}</strong> км. Найдите скорость ${c.vessel === 'яхта' ? 'яхты' : 'лодки'} в неподвижной воде, если скорость течения реки равна <strong>${c.u}</strong> км/ч. Ответ дайте в км/ч.</div>`,
      answer: c.v,
      displayAnswer: `${c.v}`,
      canonicalAnswerStr: `${c.v}`,
      criteriaInfo: makeCriteria(),
      mistakeHint: 'Плот плывёт со скоростью течения реки ' + c.u + ' км/ч. Время плота: ' + c.sRaft + '/' + c.u + ' = ' + tRaft + ' ч, значит время лодки на ' + c.t0 + ' ч меньше: ' + tBoat + ' ч.',
      solutionSteps: [
        `Плот движется только за счёт течения реки со скоростью ${c.u} км/ч. Значит, плот находился в пути ${fracHtml(c.sRaft, c.u)} = ${formatNum(tRaft)} ч.`,
        `Так как ${c.vessel} вышла на ${t0Text} позже плота, на весь путь туда и обратно она затратила ${formatNum(tRaft)} − ${c.t0} = ${formatNum(tBoat)} ч.`,
        `Пусть <i>x</i> км/ч — скорость ${c.vessel === 'яхта' ? 'яхты' : 'лодки'} в неподвижной воде (<i>x</i> &gt; ${c.u}). Составим уравнение:<br>${fracHtml(c.s, `<i>x</i> + ${c.u}`)} + ${fracHtml(c.s, `<i>x</i> − ${c.u}`)} = ${formatNum(tBoat)}.`,
        `Решая полученное квадратное уравнение и отбрасывая отрицательный корень, находим <i>x</i> = <strong>${c.v}</strong> км/ч.`
      ]
    };
  }

  // №11, №31: Теплоход со стоянкой (поиск скорости теплохода или скорости течения)
  function genWaterShipStop() {
    const cases = [
      { mode: 'find_v', s: 80, u: 5, stop: 23, total: 35, v: 15 },  // PDF №11
      { mode: 'find_v', s: 96, u: 4, stop: 14, total: 24, v: 20 },
      { mode: 'find_v', s: 105, u: 3, stop: 12, total: 24, v: 18 },
      { mode: 'find_v', s: 120, u: 5, stop: 10, total: 20, v: 25 },
      { mode: 'find_u', s: 285, u: 4, stop: 19, total: 36, v: 34 }, // PDF №31
      { mode: 'find_u', s: 140, u: 4, stop: 10, total: 22, v: 24 },
      { mode: 'find_u', s: 360, u: 3, stop: 13, total: 40, v: 27 },
      { mode: 'find_u', s: 120, u: 5, stop: 14, total: 24, v: 25 }
    ];
    const c = pickRandom(cases);
    const tMove = c.total - c.stop;

    if (c.mode === 'find_v') {
      return {
        id: 'oge21_water_stop_v_' + c.s + '_' + c.u + '_' + c.total,
        category: 'water_motion',
        catName: 'Движение по воде (теплоход со стоянкой)',
        promptText: DEFAULT_PROMPT,
        questionHtml: `<div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">Теплоход проходит по течению реки до пункта назначения <strong>${c.s}</strong> км и после стоянки возвращается в пункт отправления. Найдите скорость теплохода в неподвижной воде, если скорость течения равна <strong>${c.u}</strong> км/ч, стоянка длится <strong>${c.stop}</strong> ч, а в пункт отправления теплоход возвращается через <strong>${c.total}</strong> ч после отплытия из него.</div>`,
        answer: c.v,
        displayAnswer: `${c.v}`,
        canonicalAnswerStr: `${c.v}`,
        criteriaInfo: makeCriteria(),
        mistakeHint: 'Вычтите время стоянки из общего времени: в движении теплоход был ' + c.total + ' − ' + c.stop + ' = ' + tMove + ' ч.',
        solutionSteps: [
          `Время непосредственного движения теплохода (без учёта стоянки) равно ${c.total} − ${c.stop} = ${tMove} ч.`,
          `Пусть <i>x</i> км/ч — собственная скорость теплохода (<i>x</i> &gt; ${c.u}). Тогда:<br>${fracHtml(c.s, `<i>x</i> + ${c.u}`)} + ${fracHtml(c.s, `<i>x</i> − ${c.u}`)} = ${tMove}.`,
          `После приведения к общему знаменателю получаем: ${tMove}<i>x</i><sup>2</sup> − ${2 * c.s}<i>x</i> − ${tMove * c.u * c.u} = 0.`,
          `Положительный корень уравнения: <i>x</i> = <strong>${c.v}</strong> км/ч.`
        ]
      };
    }

    return {
      id: 'oge21_water_stop_u_' + c.s + '_' + c.v + '_' + c.total,
      category: 'water_motion',
      catName: 'Движение по воде (поиск скорости течения)',
      promptText: DEFAULT_PROMPT,
      questionHtml: `<div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">Теплоход проходит по течению реки до пункта назначения <strong>${c.s}</strong> км и после стоянки возвращается в пункт отправления. Найдите скорость течения, если скорость теплохода в неподвижной воде равна <strong>${c.v}</strong> км/ч, стоянка длится <strong>${c.stop}</strong> ч, а в пункт отправления теплоход возвращается через <strong>${c.total}</strong> ч после отплытия из него.</div>`,
      answer: c.u,
      displayAnswer: `${c.u}`,
      canonicalAnswerStr: `${c.u}`,
      criteriaInfo: makeCriteria(),
      mistakeHint: 'Время движения теплохода равно ' + c.total + ' − ' + c.stop + ' = ' + tMove + ' ч. Обозначьте скорость течения за x (0 < x < ' + c.v + ').',
      solutionSteps: [
        `Время движения теплохода туда и обратно составляет ${c.total} − ${c.stop} = ${tMove} ч.`,
        `Пусть <i>x</i> км/ч — скорость течения реки (0 &lt; <i>x</i> &lt; ${c.v}). Составим уравнение:<br>${fracHtml(c.s, `${c.v} + <i>x</i>`)} + ${fracHtml(c.s, `${c.v} − <i>x</i>`)} = ${tMove}.`,
        `Преобразуем уравнение: ${2 * c.s * c.v} = ${tMove}(${c.v * c.v} − <i>x</i><sup>2</sup>) ⟹ <i>x</i><sup>2</sup> = ${c.v * c.v - (2 * c.s * c.v) / tMove} = ${c.u * c.u}.`,
        `Так как <i>x</i> &gt; 0, скорость течения равна <strong>${c.u}</strong> км/ч.`
      ]
    };
  }

  // №16, №25: Моторная лодка туда и обратно с разницей во времени
  function genWaterReturnDiff() {
    const cases = [
      { s: 132, u: 5, dt: 5, v: 17 }, // PDF №16
      { s: 77, u: 4, dt: 2, v: 18 },  // PDF №25
      { s: 120, u: 5, dt: 2, v: 25 },
      { s: 96, u: 4, dt: 2, v: 20 },
      { s: 72, u: 3, dt: 2, v: 15 },
      { s: 105, u: 3, dt: 2, v: 18 },
      { s: 140, u: 3, dt: 3, v: 17 }
    ];
    const c = pickRandom(cases);

    return {
      id: 'oge21_water_diff_' + c.s + '_' + c.u + '_' + c.dt,
      category: 'water_motion',
      catName: 'Движение по воде (разница во времени)',
      promptText: DEFAULT_PROMPT,
      questionHtml: `<div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">Моторная лодка прошла против течения реки <strong>${c.s}</strong> км и вернулась в пункт отправления, затратив на обратный путь на <strong>${c.dt}</strong> ч меньше, чем на путь против течения. Найдите скорость лодки в неподвижной воде, если скорость течения реки равна <strong>${c.u}</strong> км/ч.</div>`,
      answer: c.v,
      displayAnswer: `${c.v}`,
      canonicalAnswerStr: `${c.v}`,
      criteriaInfo: makeCriteria(),
      mistakeHint: 'Против течения лодка шла дольше, поэтому из большего времени вычитайте меньшее: ' + c.s + '/(x − ' + c.u + ') − ' + c.s + '/(x + ' + c.u + ') = ' + c.dt + '.',
      solutionSteps: [
        `Пусть <i>x</i> км/ч — скорость лодки в неподвижной воде (<i>x</i> &gt; ${c.u}).`,
        `Время на путь против течения на ${c.dt} ч больше времени обратного пути по течению:<br>${fracHtml(c.s, `<i>x</i> − ${c.u}`)} − ${fracHtml(c.s, `<i>x</i> + ${c.u}`)} = ${c.dt}.`,
        `Приводя дроби к общему знаменателю, получаем: ${2 * c.s * c.u} = ${c.dt}(<i>x</i><sup>2</sup> − ${c.u * c.u}) ⟹ <i>x</i><sup>2</sup> = ${c.v * c.v}.`,
        `Так как <i>x</i> &gt; ${c.u}, собственная скорость лодки равна <strong>${c.v}</strong> км/ч.`
      ]
    };
  }

  // =========================================================================
  // КАТЕГОРИЯ 2: ДВИЖЕНИЕ ПО ПРЯМОЙ И ОКРУЖНОСТИ (road_motion)
  // =========================================================================

  // №2: Поезд и пешеход
  function genRoadTrainPedestrian() {
    const cases = [
      { vTrain: 140, vPed: 4, dir: 'opposite', t: 10, len: 400 }, // PDF №2
      { vTrain: 66, vPed: 6, dir: 'opposite', t: 12, len: 240 },
      { vTrain: 85, vPed: 5, dir: 'opposite', t: 14, len: 350 },
      { vTrain: 103, vPed: 5, dir: 'opposite', t: 15, len: 450 },
      { vTrain: 78, vPed: 6, dir: 'same', t: 15, len: 300 },
      { vTrain: 95, vPed: 5, dir: 'same', t: 20, len: 500 }
    ];
    const c = pickRandom(cases);
    const vRelKmh = c.dir === 'opposite' ? (c.vTrain + c.vPed) : (c.vTrain - c.vPed);
    const vRelMs = cleanFloat((vRelKmh * 1000) / 3600);
    const dirText = c.dir === 'opposite' ? 'навстречу поезду' : 'в том же направлении, что и поезд';
    const signText = c.dir === 'opposite' ? '+' : '−';

    return {
      id: 'oge21_road_train_' + c.vTrain + '_' + c.vPed + '_' + c.t,
      category: 'road_motion',
      catName: 'Движение поезда мимо пешехода',
      promptText: DEFAULT_PROMPT,
      questionHtml: `<div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">Поезд, двигаясь равномерно со скоростью <strong>${c.vTrain}</strong> км/ч, проезжает мимо пешехода, идущего по платформе параллельно путям со скоростью <strong>${c.vPed}</strong> км/ч ${dirText}, за <strong>${c.t}</strong> секунд. Найдите длину поезда в метрах.</div>`,
      answer: c.len,
      displayAnswer: `${c.len}`,
      canonicalAnswerStr: `${c.len}`,
      criteriaInfo: makeCriteria(),
      mistakeHint: 'Переведите относительную скорость из км/ч в м/с (умножив на 1000/3600 = 5/18) и умножьте на время в секундах.',
      solutionSteps: [
        `Найдём скорость сближения (удаления) поезда относительно пешехода:<br><i>v</i><sub>отн</sub> = ${c.vTrain} ${signText} ${c.vPed} = ${vRelKmh} км/ч.`,
        `Переведём скорость из км/ч в м/с:<br><i>v</i><sub>отн</sub> = ${fracHtml(`${vRelKmh} · 1000`, '3600')} = ${formatNum(vRelMs)} м/с.`,
        `За ${c.t} секунд мимо пешехода проходит вся длина поезда:<br><i>L</i> = ${formatNum(vRelMs)} · ${c.t} = <strong>${c.len}</strong> м.`
      ]
    };
  }

  // №6: Три велосипедиста с интервалом в 1 час
  function genRoadThreeCyclists() {
    const cases = [
      { v1: 21, v2: 15, wait: 9, v3: 25 }, // PDF №6
      { v1: 18, v2: 12, wait: 5, v3: 24 },
      { v1: 15, v2: 10, wait: 5, v3: 20 },
      { v1: 21, v2: 14, wait: 5, v3: 28 },
      { v1: 24, v2: 15, wait: 7, v3: 30 },
      { v1: 20, v2: 16, wait: 8, v3: 24 }
    ];
    const c = pickRandom(cases);

    return {
      id: 'oge21_road_3cyc_' + c.v1 + '_' + c.v2 + '_' + c.wait,
      category: 'road_motion',
      catName: 'Три велосипедиста (догон)',
      promptText: DEFAULT_PROMPT,
      questionHtml: `<div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">Первый велосипедист выехал из посёлка по шоссе со скоростью <strong>${c.v1}</strong> км/ч. Через час после него со скоростью <strong>${c.v2}</strong> км/ч из того же посёлка в том же направлении выехал второй велосипедист, а ещё через час — третий. Найдите скорость третьего велосипедиста, если сначала он догнал второго, а через <strong>${c.wait}</strong> часов после этого догнал первого.</div>`,
      answer: c.v3,
      displayAnswer: `${c.v3}`,
      canonicalAnswerStr: `${c.v3}`,
      criteriaInfo: makeCriteria(),
      mistakeHint: 'К старту третьего первый проехал 2·' + c.v1 + ' = ' + (2 * c.v1) + ' км, а второй — ' + c.v2 + ' км. Разница между временем догона первого и второго равна ' + c.wait + ' ч.',
      solutionSteps: [
        `К моменту старта третьего велосипедиста второй уже ехал 1 час и уехал на ${c.v2} км, а первый ехал 2 часа и уехал на 2 · ${c.v1} = ${2 * c.v1} км.`,
        `Пусть скорость третьего равна <i>x</i> км/ч (<i>x</i> &gt; ${c.v1}). Время до встречи со вторым равно ${fracHtml(c.v2, `<i>x</i> − ${c.v2}`)} ч, а до встречи с первым — ${fracHtml(2 * c.v1, `<i>x</i> − ${c.v1}`)} ч.`,
        `По условию разница между этими моментами составляет ${c.wait} ч:<br>${fracHtml(2 * c.v1, `<i>x</i> − ${c.v1}`)} − ${fracHtml(c.v2, `<i>x</i> − ${c.v2}`)} = ${c.wait}.`,
        `Решая квадратное уравнение и отбирая корень <i>x</i> &gt; ${c.v1}, получаем <i>x</i> = <strong>${c.v3}</strong> км/ч.`
      ]
    };
  }

  // №9: Встречное движение с остановкой 1-го
  function genRoadMeetingWithStop() {
    const cases = [
      { s: 92, v1: 30, v2: 12, stopMin: 40, ans: 32 }, // PDF №9
      { s: 78, v1: 24, v2: 12, stopMin: 30, ans: 30 },
      { s: 112, v1: 28, v2: 14, stopMin: 30, ans: 42 },
      { s: 115, v1: 30, v2: 15, stopMin: 40, ans: 45 },
      { s: 88, v1: 24, v2: 16, stopMin: 30, ans: 40 }
    ];
    const c = pickRandom(cases);
    const t2 = cleanFloat(c.ans / c.v2);
    const stopHText = c.stopMin === 30 ? fracHtml(1, 2) : fracHtml(2, 3);
    const stopHDec = c.stopMin === 30 ? '0,5' : '2/3';

    return {
      id: 'oge21_road_stop_' + c.s + '_' + c.v1 + '_' + c.v2,
      category: 'road_motion',
      catName: 'Встречное движение с остановкой',
      promptText: DEFAULT_PROMPT,
      questionHtml: `<div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">Из двух городов одновременно навстречу друг другу отправились два велосипедиста. Проехав некоторую часть пути, первый велосипедист сделал остановку на <strong>${c.stopMin}</strong> минут, а затем продолжил движение до встречи со вторым велосипедистом. Расстояние между городами составляет <strong>${c.s}</strong> км, скорость первого велосипедиста равна <strong>${c.v1}</strong> км/ч, скорость второго — <strong>${c.v2}</strong> км/ч. Определите расстояние от города, из которого выехал второй велосипедист, до места встречи.</div>`,
      answer: c.ans,
      displayAnswer: `${c.ans}`,
      canonicalAnswerStr: `${c.ans}`,
      criteriaInfo: makeCriteria(),
      mistakeHint: 'Переведите остановку ' + c.stopMin + ' минут в часы (' + stopHDec + ' ч). Если второй ехал t часов, то первый ехал (t − ' + stopHDec + ') часов.',
      solutionSteps: [
        `Переведём время остановки в часы: ${c.stopMin} мин = ${stopHText} ч.`,
        `Пусть до встречи второй велосипедист находился в пути <i>t</i> часов. Тогда первый велосипедист двигался (<i>t</i> − ${stopHText}) часов.`,
        `Вместе они проехали весь путь ${c.s} км:<br>${c.v1} · (<i>t</i> − ${stopHText}) + ${c.v2}<i>t</i> = ${c.s}.`,
        `Отсюда ${c.v1 + c.v2}<i>t</i> = ${cleanFloat(c.s + (c.v1 * c.stopMin) / 60)} ⟹ <i>t</i> = ${formatNum(t2)} ч.`,
        `Расстояние, которое проехал второй велосипедист до места встречи: ${c.v2} · ${formatNum(t2)} = <strong>${c.ans}</strong> км.`
      ]
    };
  }

  // №13, №33: Пробег (разница в скорости и времени)
  function genRoadSimultaneousRace() {
    const cases = [
      { s: 480, dv: 20, dt: 2, v1: 80, kind: 'автомобиля' }, // PDF №13
      { s: 208, dv: 3, dt: 3, v1: 16, kind: 'велосипедиста' }, // PDF №33
      { s: 120, dv: 10, dt: 1, v1: 40, kind: 'автомобиля' },
      { s: 180, dv: 15, dt: 1, v1: 60, kind: 'автомобиля' },
      { s: 240, dv: 20, dt: 1, v1: 80, kind: 'автомобиля' },
      { s: 144, dv: 4, dt: 3, v1: 16, kind: 'велосипедиста' }
    ];
    const c = pickRandom(cases);
    const subj = c.kind === 'автомобиля' ? 'Два автомобиля' : 'Два велосипедиста';

    return {
      id: 'oge21_road_race_' + c.s + '_' + c.dv + '_' + c.dt,
      category: 'road_motion',
      catName: 'Совместный пробег на дистанцию',
      promptText: DEFAULT_PROMPT,
      questionHtml: `<div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">${subj} одновременно отправляются в <strong>${c.s}</strong>-километровый пробег. Первый едет со скоростью, на <strong>${c.dv}</strong> км/ч большей, чем второй, и прибывает к финишу на <strong>${c.dt}</strong> ч раньше второго. Найдите скорость первого ${c.kind}.</div>`,
      answer: c.v1,
      displayAnswer: `${c.v1}`,
      canonicalAnswerStr: `${c.v1}`,
      criteriaInfo: makeCriteria(),
      mistakeHint: 'Пусть x — скорость первого (именно её спрашивают). Тогда скорость второго (x − ' + c.dv + '), и уравнение: ' + c.s + '/(x − ' + c.dv + ') − ' + c.s + '/x = ' + c.dt + '.',
      solutionSteps: [
        `Пусть <i>x</i> км/ч — скорость первого ${c.kind} (<i>x</i> &gt; ${c.dv}). Тогда скорость второго равна (<i>x</i> − ${c.dv}) км/ч.`,
        `Время второго на ${c.dt} ч больше времени первого:<br>${fracHtml(c.s, `<i>x</i> − ${c.dv}`)} − ${fracHtml(c.s, '<i>x</i>')} = ${c.dt}.`,
        `Умножив на <i>x</i>(<i>x</i> − ${c.dv}), получаем: <i>x</i><sup>2</sup> − ${c.dv}<i>x</i> − ${cleanFloat((c.s * c.dv) / c.dt)} = 0.`,
        `Положительный корень уравнения: <i>x</i> = <strong>${c.v1}</strong> км/ч.`
      ]
    };
  }

  // №15, №30: Первая и вторая половины пути (среднее гармоническое)
  function genRoadHalfPathHarmonic() {
    const cases = [
      { mode: 'second_plus', vKnown: 57, diff: 38, vAns: 76 }, // PDF №15
      { mode: 'second_plus', vKnown: 45, diff: 30, vAns: 60 },
      { mode: 'second_plus', vKnown: 51, diff: 34, vAns: 68 },
      { mode: 'second_plus', vKnown: 42, diff: 28, vAns: 56 },
      { mode: 'first_minus', diff: 6, vKnown: 56, limit: 45, vAns: 48 }, // PDF №30
      { mode: 'first_minus', diff: 9, vKnown: 84, limit: 60, vAns: 72 },
      { mode: 'first_minus', diff: 10, vKnown: 75, limit: 50, vAns: 60 }
    ];
    const c = pickRandom(cases);

    if (c.mode === 'second_plus') {
      return {
        id: 'oge21_road_harm1_' + c.vKnown + '_' + c.diff,
        category: 'road_motion',
        catName: 'Движение по половинам пути',
        promptText: DEFAULT_PROMPT,
        questionHtml: `<div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">Из <i>А</i> в <i>В</i> одновременно выехали два автомобилиста. Первый проехал с постоянной скоростью весь путь. Второй проехал первую половину пути со скоростью <strong>${c.vKnown}</strong> км/ч, а вторую половину пути проехал со скоростью, большей скорости первого на <strong>${c.diff}</strong> км/ч, в результате чего прибыл в <i>В</i> одновременно с первым автомобилистом. Найдите скорость первого автомобилиста.</div>`,
        answer: c.vAns,
        displayAnswer: `${c.vAns}`,
        canonicalAnswerStr: `${c.vAns}`,
        criteriaInfo: makeCriteria(),
        mistakeHint: 'Примите половину пути за 1 (или весь путь за 2S) и приравняйте время обоих: 2/x = 1/' + c.vKnown + ' + 1/(x + ' + c.diff + ').',
        solutionSteps: [
          `Примем половину пути между <i>А</i> и <i>В</i> за 1 (тогда весь путь равен 2), а скорость первого автомобилиста обозначим за <i>x</i> км/ч (<i>x</i> &gt; 0).`,
          `Так как автомобилисты прибыли одновременно, их времена равны:<br>${fracHtml(2, '<i>x</i>')} = ${fracHtml(1, c.vKnown)} + ${fracHtml(1, `<i>x</i> + ${c.diff}`)}.`,
          `Перенеся ${fracHtml(1, `<i>x</i> + ${c.diff}`)} влево и приведя к общему знаменателю, получаем: <i>x</i><sup>2</sup> + ${c.diff - 2 * c.vKnown}<i>x</i> − ${2 * c.vKnown * c.diff} = 0.`,
          `Положительный корень уравнения: <i>x</i> = <strong>${c.vAns}</strong> км/ч.`
        ]
      };
    }

    return {
      id: 'oge21_road_harm2_' + c.diff + '_' + c.vKnown,
      category: 'road_motion',
      catName: 'Движение по половинам пути (с ограничением)',
      promptText: DEFAULT_PROMPT,
      questionHtml: `<div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">Из <i>А</i> в <i>В</i> одновременно выехали два автомобилиста. Первый проехал с постоянной скоростью весь путь. Второй проехал первую половину пути со скоростью, меньшей скорости первого автомобилиста на <strong>${c.diff}</strong> км/ч, а вторую половину пути проехал со скоростью <strong>${c.vKnown}</strong> км/ч, в результате чего прибыл в <i>В</i> одновременно с первым автомобилистом. Найдите скорость первого автомобилиста, если известно, что она больше <strong>${c.limit}</strong> км/ч.</div>`,
      answer: c.vAns,
      displayAnswer: `${c.vAns}`,
      canonicalAnswerStr: `${c.vAns}`,
      criteriaInfo: makeCriteria(),
      mistakeHint: 'Уравнение: 2/x = 1/(x − ' + c.diff + ') + 1/' + c.vKnown + '. Не забудьте отобрать корень, который больше ' + c.limit + '.',
      solutionSteps: [
        `Примем половину пути за 1 (весь путь равен 2), скорость первого — за <i>x</i> км/ч (<i>x</i> &gt; ${c.limit}).`,
        `Приравняем затраченное время:<br>${fracHtml(2, '<i>x</i>')} = ${fracHtml(1, `<i>x</i> − ${c.diff}`)} + ${fracHtml(1, c.vKnown)}.`,
        `После приведения к общему знаменателю получаем квадратное уравнение, корни которого: <i>x</i><sub>1</sub> = ${c.vAns} и <i>x</i><sub>2</sub> = ${(2 * c.diff * c.vKnown) / c.vAns}.`,
        `Условию <i>x</i> &gt; ${c.limit} удовлетворяет только <i>x</i> = <strong>${c.vAns}</strong> км/ч.`
      ]
    };
  }

  // №19: Средняя скорость на трёх участках
  function genRoadAvgSpeedThreeParts() {
    const cases = [
      { s1: 500, v1: 100, s2: 100, v2: 50, s3: 165, v3: 55, ans: 76.5 }, // PDF №19
      { s1: 360, v1: 90, s2: 120, v2: 60, s3: 240, v3: 80, ans: 80 },
      { s1: 300, v1: 75, s2: 150, v2: 50, s3: 270, v3: 90, ans: 72 },
      { s1: 240, v1: 80, s2: 110, v2: 55, s3: 450, v3: 90, ans: 80 },
      { s1: 420, v1: 105, s2: 180, v2: 60, s3: 150, v3: 50, ans: 75 }
    ];
    const c = pickRandom(cases);
    const t1 = c.s1 / c.v1;
    const t2 = c.s2 / c.v2;
    const t3 = c.s3 / c.v3;
    const totalS = c.s1 + c.s2 + c.s3;
    const totalT = t1 + t2 + t3;

    return {
      id: 'oge21_road_avg_' + c.s1 + '_' + c.s2 + '_' + c.s3,
      category: 'road_motion',
      catName: 'Средняя скорость на всём пути',
      promptText: DEFAULT_PROMPT,
      questionHtml: `<div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">Первые <strong>${c.s1}</strong> км автомобиль ехал со скоростью <strong>${c.v1}</strong> км/ч, следующие <strong>${c.s2}</strong> км — со скоростью <strong>${c.v2}</strong> км/ч, а последние <strong>${c.s3}</strong> км — со скоростью <strong>${c.v3}</strong> км/ч. Найдите среднюю скорость автомобиля на протяжении всего пути.</div>`,
      answer: c.ans,
      displayAnswer: formatNum(c.ans),
      canonicalAnswerStr: formatNum(c.ans),
      criteriaInfo: makeCriteria(),
      mistakeHint: 'Средняя скорость НЕ равна среднему арифметическому скоростей! Разделите весь пройденный путь на всё затраченное время.',
      solutionSteps: [
        `Найдём общий путь:<br><i>S</i><sub>общ</sub> = ${c.s1} + ${c.s2} + ${c.s3} = ${totalS} км.`,
        `Найдём время на каждом участке и общее время:<br><i>t</i><sub>1</sub> = ${c.s1} : ${c.v1} = ${t1} ч; &ensp;<i>t</i><sub>2</sub> = ${c.s2} : ${c.v2} = ${t2} ч; &ensp;<i>t</i><sub>3</sub> = ${c.s3} : ${c.v3} = ${t3} ч.<br><i>t</i><sub>общ</sub> = ${t1} + ${t2} + ${t3} = ${totalT} ч.`,
        `Средняя скорость: <i>v</i><sub>ср</sub> = ${fracHtml(totalS, totalT)} = <strong>${formatNum(c.ans)}</strong> км/ч.`
      ]
    };
  }

  // №22: Встреча через t_meet мин и разница прибытия
  function genRoadMeetingAfterTotalDiff() {
    const cases = [
      { diffMin: 40, meetMin: 15, ans: 1 },   // PDF №22
      { diffMin: 80, meetMin: 30, ans: 2 },
      { diffMin: 30, meetMin: 36, ans: 1.5 },
      { diffMin: 90, meetMin: 24, ans: 2 }
    ];
    const c = pickRandom(cases);
    const diffH = cleanFloat(c.diffMin / 60);
    const meetH = cleanFloat(c.meetMin / 60);
    const diffFrac = c.diffMin === 40 ? fracHtml(2, 3) : c.diffMin === 80 ? fracHtml(4, 3) : c.diffMin === 30 ? fracHtml(1, 2) : fracHtml(3, 2);
    const meetFrac = c.meetMin === 15 ? fracHtml(1, 4) : c.meetMin === 30 ? fracHtml(1, 2) : c.meetMin === 36 ? fracHtml(3, 5) : fracHtml(2, 5);

    return {
      id: 'oge21_road_meet2_' + c.diffMin + '_' + c.meetMin,
      category: 'road_motion',
      catName: 'Время пути до встречи и после',
      promptText: DEFAULT_PROMPT,
      questionHtml: `<div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">Из городов <i>А</i> и <i>В</i> навстречу друг другу одновременно выехали мотоциклист и велосипедист. Мотоциклист приехал в <i>В</i> на <strong>${c.diffMin}</strong> минут раньше, чем велосипедист приехал в <i>А</i>, а встретились они через <strong>${c.meetMin}</strong> минут после выезда. Сколько часов затратил на путь из <i>В</i> в <i>А</i> велосипедист?</div>`,
      answer: c.ans,
      displayAnswer: formatNum(c.ans),
      canonicalAnswerStr: formatNum(c.ans),
      criteriaInfo: makeCriteria(),
      mistakeHint: 'Примите всё расстояние AB за 1. Если время велосипедиста x часов, то время мотоциклиста (x − ' + formatNum(diffH) + ') часов, а их скорости равны 1/x и 1/(x − ' + formatNum(diffH) + ').',
      solutionSteps: [
        `Примем расстояние <i>АВ</i> за 1. Пусть велосипедист затратил на весь путь <i>x</i> ч, тогда мотоциклист затратил (<i>x</i> − ${diffFrac}) ч (<i>x</i> &gt; ${diffFrac}).`,
        `Их скорости равны ${fracHtml(1, '<i>x</i>')} и ${fracHtml(1, `<i>x</i> − ${diffFrac}`)} соответственно. До встречи они двигались ${c.meetMin} мин = ${meetFrac} ч и вместе преодолели весь путь 1:`,
        `${meetFrac} · (${fracHtml(1, '<i>x</i>')} + ${fracHtml(1, `<i>x</i> − ${diffFrac}`)}) = 1.`,
        `Решая уравнение и отбирая корень, больший ${diffFrac}, получаем <i>x</i> = <strong>${formatNum(c.ans)}</strong> ч.`
      ]
    };
  }

  // №26: Два бегуна по круговой трассе
  function genRoadCircularRunners() {
    const cases = [
      { rem: 1, leadMin: 15, dv: 6, ans: 14 }, // PDF №26
      { rem: 2, leadMin: 12, dv: 6, ans: 14 },
      { rem: 1, leadMin: 12, dv: 5, ans: 15 },
      { rem: 2, leadMin: 15, dv: 8, ans: 16 },
      { rem: 3, leadMin: 15, dv: 8, ans: 12 }
    ];
    const c = pickRandom(cases);
    const t2 = cleanFloat((60 - c.leadMin) / 60);

    return {
      id: 'oge21_road_circ_' + c.rem + '_' + c.leadMin + '_' + c.dv,
      category: 'road_motion',
      catName: 'Движение по круговой трассе',
      promptText: DEFAULT_PROMPT,
      questionHtml: `<div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">Два бегуна одновременно стартовали в одном направлении из одного и того же места круговой трассы в беге на несколько кругов. Спустя один час, когда одному из них оставалось <strong>${c.rem}</strong> км до окончания первого круга, ему сообщили, что второй бегун прошёл первый круг <strong>${c.leadMin}</strong> минут назад. Найдите скорость первого бегуна, если известно, что она на <strong>${c.dv}</strong> км/ч меньше скорости второго.</div>`,
      answer: c.ans,
      displayAnswer: `${c.ans}`,
      canonicalAnswerStr: `${c.ans}`,
      criteriaInfo: makeCriteria(),
      mistakeHint: 'Выразите длину круга двумя способами: S = v₁·1 + ' + c.rem + ' и S = (v₁ + ' + c.dv + ')·' + formatNum(t2) + ' ч.',
      solutionSteps: [
        `Пусть скорость первого бегуна равна <i>x</i> км/ч, тогда скорость второго равна (<i>x</i> + ${c.dv}) км/ч.`,
        `За 1 час первый бегун пробежал <i>x</i> км, и ему остался ${c.rem} км до конца круга, значит длина круга равна (<i>x</i> + ${c.rem}) км.`,
        `Второй бегун завершил первый круг за 60 − ${c.leadMin} = ${60 - c.leadMin} мин = ${formatNum(t2)} ч. Значит, длина круга также равна ${formatNum(t2)} · (<i>x</i> + ${c.dv}) км.`,
        `Приравняем: <i>x</i> + ${c.rem} = ${formatNum(t2)}(<i>x</i> + ${c.dv}) ⟹ ${formatNum(1 - t2)}<i>x</i> = ${formatNum(t2 * c.dv - c.rem)} ⟹ <i>x</i> = <strong>${c.ans}</strong> км/ч.`
      ]
    };
  }

  // №36: Пешеход и велосипедист с остановкой навстречу
  function genRoadPedBikeStop() {
    const cases = [
      { dist: 13, dv: 11, stopMin: 30, meetA: 5, ans: 16 }, // PDF №36
      { dist: 15, dv: 12, stopMin: 30, meetA: 6, ans: 18 },
      { dist: 22, dv: 12, stopMin: 30, meetA: 6, ans: 16 },
      { dist: 40, dv: 15, stopMin: 30, meetA: 10, ans: 20 }
    ];
    const c = pickRandom(cases);
    const bikeDist = c.dist - c.meetA;
    const stopH = cleanFloat(c.stopMin / 60);

    return {
      id: 'oge21_road_pedbike_' + c.dist + '_' + c.dv + '_' + c.meetA,
      category: 'road_motion',
      catName: 'Пешеход и велосипедист с остановкой',
      promptText: DEFAULT_PROMPT,
      questionHtml: `<div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">Из пункта <i>А</i> в пункт <i>В</i>, расстояние между которыми <strong>${c.dist}</strong> км, вышел пешеход. Одновременно навстречу ему из <i>В</i> в <i>А</i> выехал велосипедист. Велосипедист ехал со скоростью, на <strong>${c.dv}</strong> км/ч большей скорости пешехода, и сделал в пути получасовую остановку. Найдите скорость велосипедиста, если известно, что они встретились в <strong>${c.meetA}</strong> км от пункта <i>А</i>.</div>`,
      answer: c.ans,
      displayAnswer: `${c.ans}`,
      canonicalAnswerStr: `${c.ans}`,
      criteriaInfo: makeCriteria(),
      mistakeHint: 'До встречи пешеход прошёл ' + c.meetA + ' км, а велосипедист проехал ' + c.dist + ' − ' + c.meetA + ' = ' + bikeDist + ' км (плюс 0,5 ч остановки).',
      solutionSteps: [
        `Пусть скорость велосипедиста равна <i>x</i> км/ч (<i>x</i> &gt; ${c.dv}), тогда скорость пешехода равна (<i>x</i> − ${c.dv}) км/ч.`,
        `До встречи пешеход прошёл ${c.meetA} км, а велосипедист проехал ${c.dist} − ${c.meetA} = ${bikeDist} км и затратил 0,5 ч на остановку.`,
        `Время от старта до встречи у них одинаковое:<br>${fracHtml(c.meetA, `<i>x</i> − ${c.dv}`)} = ${fracHtml(bikeDist, '<i>x</i>')} + ${formatNum(stopH)}.`,
        `Решая полученное квадратное уравнение и отбирая <i>x</i> &gt; ${c.dv}, получаем <i>x</i> = <strong>${c.ans}</strong> км/ч.`
      ]
    };
  }

  // =========================================================================
  // КАТЕГОРИЯ 3: ЗАДАЧИ НА РАБОТУ И ТРУБЫ (work_pipes)
  // =========================================================================

  // №4: Две трубы с разными объёмами резервуаров
  function genWorkPipesDiffVol() {
    const cases = [
      { diff: 2, vol2: 130, vol1: 136, dt: 4, ans: 10 }, // PDF №4
      { diff: 3, vol2: 120, vol1: 126, dt: 4, ans: 12 },
      { diff: 4, vol2: 180, vol1: 168, dt: 2, ans: 18 },
      { diff: 5, vol2: 200, vol1: 180, dt: 2, ans: 20 },
      { diff: 2, vol2: 150, vol1: 156, dt: 3, ans: 15 }
    ];
    const c = pickRandom(cases);

    return {
      id: 'oge21_work_pipes_dv_' + c.vol1 + '_' + c.vol2 + '_' + c.dt,
      category: 'work_pipes',
      catName: 'Трубы и резервуары разного объёма',
      promptText: DEFAULT_PROMPT,
      questionHtml: `<div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">Первая труба пропускает на <strong>${c.diff}</strong> литра воды в минуту меньше, чем вторая. Сколько литров воды в минуту пропускает вторая труба, если резервуар объёмом <strong>${c.vol2}</strong> литров она заполняет на <strong>${c.dt}</strong> минуты быстрее, чем первая труба заполняет резервуар объёмом <strong>${c.vol1}</strong> литров?</div>`,
      answer: c.ans,
      displayAnswer: `${c.ans}`,
      canonicalAnswerStr: `${c.ans}`,
      criteriaInfo: makeCriteria(),
      mistakeHint: 'Пусть x л/мин пропускает вторая труба (x > ' + c.diff + '), тогда первая — (x − ' + c.diff + ') л/мин. Время первой больше на ' + c.dt + ' мин.',
      solutionSteps: [
        `Пусть вторая труба пропускает <i>x</i> л/мин (<i>x</i> &gt; ${c.diff}). Тогда первая труба пропускает (<i>x</i> − ${c.diff}) л/мин.`,
        `Время заполнения резервуара первой трубой на ${c.dt} мин больше:<br>${fracHtml(c.vol1, `<i>x</i> − ${c.diff}`)} − ${fracHtml(c.vol2, '<i>x</i>')} = ${c.dt}.`,
        `Приводя к общему знаменателю, находим положительный корень уравнения: <i>x</i> = <strong>${c.ans}</strong> л/мин.`
      ]
    };
  }

  // №10, №21, №29: Две трубы на одинаковый объём
  function genWorkPipesSameVol() {
    const cases = [
      { ask: 2, diff: 15, vol: 100, dt: 6, ans: 25 }, // PDF №10
      { ask: 1, diff: 3, vol: 260, dt: 6, ans: 10 },  // PDF №21
      { ask: 1, diff: 10, vol: 60, dt: 3, ans: 10 },  // PDF №29
      { ask: 2, diff: 4, vol: 192, dt: 4, ans: 16 },
      { ask: 1, diff: 5, vol: 150, dt: 5, ans: 10 },
      { ask: 2, diff: 6, vol: 216, dt: 3, ans: 24 },
      { ask: 1, diff: 8, vol: 180, dt: 4, ans: 12 }
    ];
    const c = pickRandom(cases);

    if (c.ask === 2) {
      return {
        id: 'oge21_work_pipes_sv2_' + c.vol + '_' + c.diff + '_' + c.dt,
        category: 'work_pipes',
        catName: 'Две трубы (одинаковый резервуар)',
        promptText: DEFAULT_PROMPT,
        questionHtml: `<div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">Первая труба пропускает на <strong>${c.diff}</strong> литров воды в минуту меньше, чем вторая труба. Сколько литров воды в минуту пропускает вторая труба, если резервуар объёмом <strong>${c.vol}</strong> литров она заполняет на <strong>${c.dt}</strong> минут быстрее, чем первая труба?</div>`,
        answer: c.ans,
        displayAnswer: `${c.ans}`,
        canonicalAnswerStr: `${c.ans}`,
        criteriaInfo: makeCriteria(),
        mistakeHint: 'Обозначьте за x скорость второй трубы (x > ' + c.diff + '), тогда уравнение: ' + c.vol + '/(x − ' + c.diff + ') − ' + c.vol + '/x = ' + c.dt + '.',
        solutionSteps: [
          `Пусть <i>x</i> л/мин пропускает вторая труба (<i>x</i> &gt; ${c.diff}), тогда первая — (<i>x</i> − ${c.diff}) л/мин.`,
          `Составим уравнение по разнице времени:<br>${fracHtml(c.vol, `<i>x</i> − ${c.diff}`)} − ${fracHtml(c.vol, '<i>x</i>')} = ${c.dt}.`,
          `Отсюда <i>x</i><sup>2</sup> − ${c.diff}<i>x</i> − ${cleanFloat((c.vol * c.diff) / c.dt)} = 0. Положительный корень: <i>x</i> = <strong>${c.ans}</strong> л/мин.`
        ]
      };
    }

    return {
      id: 'oge21_work_pipes_sv1_' + c.vol + '_' + c.diff + '_' + c.dt,
      category: 'work_pipes',
      catName: 'Две трубы (одинаковый резервуар)',
      promptText: DEFAULT_PROMPT,
      questionHtml: `<div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">Первая труба пропускает на <strong>${c.diff}</strong> литров воды в минуту меньше, чем вторая труба. Сколько литров воды в минуту пропускает первая труба, если резервуар объёмом <strong>${c.vol}</strong> литров она заполняет на <strong>${c.dt}</strong> минут дольше, чем вторая труба?</div>`,
      answer: c.ans,
      displayAnswer: `${c.ans}`,
      canonicalAnswerStr: `${c.ans}`,
      criteriaInfo: makeCriteria(),
      mistakeHint: 'Обозначьте за x скорость первой трубы (её просят найти), тогда скорость второй равна (x + ' + c.diff + ').',
      solutionSteps: [
        `Пусть <i>x</i> л/мин пропускает первая труба (<i>x</i> &gt; 0), тогда вторая пропускает (<i>x</i> + ${c.diff}) л/мин.`,
        `Время первой трубы на ${c.dt} мин больше:<br>${fracHtml(c.vol, '<i>x</i>')} − ${fracHtml(c.vol, `<i>x</i> + ${c.diff}`)} = ${c.dt}.`,
        `Преобразуя уравнение: <i>x</i><sup>2</sup> + ${c.diff}<i>x</i> − ${cleanFloat((c.vol * c.diff) / c.dt)} = 0. Положительный корень: <i>x</i> = <strong>${c.ans}</strong> л/мин.`
      ]
    };
  }

  // №7, №18, №27, №34: Двое рабочих на заказ деталей
  function genWorkWorkers() {
    const cases = [
      { ask: 1, diff: 5, order: 200, dt: 2, ans: 25 },  // PDF №7
      { ask: 2, diff: 5, order: 180, dt: 3, ans: 15 },  // PDF №18
      { ask: 2, diff: 10, order: 60, dt: 3, ans: 10 },  // PDF №27
      { ask: 2, diff: 13, order: 208, dt: 8, ans: 13 }, // PDF №34
      { ask: 1, diff: 4, order: 160, dt: 2, ans: 20 },
      { ask: 2, diff: 6, order: 144, dt: 2, ans: 18 },
      { ask: 1, diff: 8, order: 240, dt: 5, ans: 24 }
    ];
    const c = pickRandom(cases);

    if (c.ask === 1) {
      return {
        id: 'oge21_work_w1_' + c.order + '_' + c.diff + '_' + c.dt,
        category: 'work_pipes',
        catName: 'Производительность рабочих',
        promptText: DEFAULT_PROMPT,
        questionHtml: `<div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">Первый рабочий за час делает на <strong>${c.diff}</strong> деталей больше, чем второй, и выполняет заказ, состоящий из <strong>${c.order}</strong> деталей, на <strong>${c.dt}</strong> часа быстрее, чем второй рабочий, выполняющий такой же заказ. Сколько деталей в час делает первый рабочий?</div>`,
        answer: c.ans,
        displayAnswer: `${c.ans}`,
        canonicalAnswerStr: `${c.ans}`,
        criteriaInfo: makeCriteria(),
        mistakeHint: 'Пусть первый рабочий делает x дет/ч (x > ' + c.diff + '), тогда второй делает (x − ' + c.diff + ') дет/ч.',
        solutionSteps: [
          `Пусть первый рабочий делает <i>x</i> деталей в час (<i>x</i> &gt; ${c.diff}), тогда второй делает (<i>x</i> − ${c.diff}) деталей в час.`,
          `Второй рабочий тратит на ${c.dt} ч больше:<br>${fracHtml(c.order, `<i>x</i> − ${c.diff}`)} − ${fracHtml(c.order, '<i>x</i>')} = ${c.dt}.`,
          `Отсюда <i>x</i><sup>2</sup> − ${c.diff}<i>x</i> − ${cleanFloat((c.order * c.diff) / c.dt)} = 0 ⟹ <i>x</i> = <strong>${c.ans}</strong> дет/ч.`
        ]
      };
    }

    return {
      id: 'oge21_work_w2_' + c.order + '_' + c.diff + '_' + c.dt,
      category: 'work_pipes',
      catName: 'Производительность рабочих',
      promptText: DEFAULT_PROMPT,
      questionHtml: `<div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">Первый рабочий за час делает на <strong>${c.diff}</strong> деталей больше, чем второй, и выполняет заказ, состоящий из <strong>${c.order}</strong> деталей, на <strong>${c.dt}</strong> часа быстрее, чем второй рабочий, выполняющий такой же заказ. Сколько деталей в час делает второй рабочий?</div>`,
      answer: c.ans,
      displayAnswer: `${c.ans}`,
      canonicalAnswerStr: `${c.ans}`,
      criteriaInfo: makeCriteria(),
      mistakeHint: 'Пусть второй рабочий делает x дет/ч (его и нужно найти), тогда первый делает (x + ' + c.diff + ') дет/ч.',
      solutionSteps: [
        `Пусть второй рабочий делает <i>x</i> деталей в час (<i>x</i> &gt; 0), тогда первый делает (<i>x</i> + ${c.diff}) деталей в час.`,
        `Разница во времени выполнения заказа равна ${c.dt} ч:<br>${fracHtml(c.order, '<i>x</i>')} − ${fracHtml(c.order, `<i>x</i> + ${c.diff}`)} = ${c.dt}.`,
        `Преобразуя уравнение: <i>x</i><sup>2</sup> + ${c.diff}<i>x</i> − ${cleanFloat((c.order * c.diff) / c.dt)} = 0 ⟹ <i>x</i> = <strong>${c.ans}</strong> дет/ч.`
      ]
    };
  }

  // =========================================================================
  // КАТЕГОРИЯ 4: СМЕСИ, РАСТВОРЫ И ФРУКТЫ (mixtures_fruits)
  // =========================================================================

  // №1, №17, №32: Свежие и высушенные фрукты
  function genMixturesFruits() {
    const cases = [
      { wFresh: 88, wDry: 30, mDry: 72, mFresh: 420 }, // PDF №1
      { wFresh: 78, wDry: 22, mDry: 22, mFresh: 78 },  // PDF №17
      { wFresh: 80, wDry: 28, mDry: 80, mFresh: 288 }, // PDF №32
      { wFresh: 84, wDry: 20, mDry: 60, mFresh: 300 },
      { wFresh: 85, wDry: 25, mDry: 36, mFresh: 180 },
      { wFresh: 90, wDry: 20, mDry: 50, mFresh: 400 },
      { wFresh: 75, wDry: 25, mDry: 40, mFresh: 120 }
    ];
    const c = pickRandom(cases);
    const dryFreshPct = 100 - c.wFresh;
    const dryDryPct = 100 - c.wDry;
    const dryMass = cleanFloat((c.mDry * dryDryPct) / 100);

    return {
      id: 'oge21_mix_fruits_' + c.wFresh + '_' + c.wDry + '_' + c.mDry,
      category: 'mixtures_fruits',
      catName: 'Сушка фруктов (сухое вещество)',
      promptText: DEFAULT_PROMPT,
      questionHtml: `<div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">Свежие фрукты содержат <strong>${c.wFresh}%</strong> воды, а высушенные — <strong>${c.wDry}%</strong>. Сколько требуется свежих фруктов (в кг) для приготовления <strong>${c.mDry}</strong> кг высушенных фруктов?</div>`,
      answer: c.mFresh,
      displayAnswer: `${c.mFresh}`,
      canonicalAnswerStr: `${c.mFresh}`,
      criteriaInfo: makeCriteria(),
      mistakeHint: 'При сушке испаряется только вода, а масса сухого вещества (мякоти) не меняется: ' + dryFreshPct + '% от свежих = ' + dryDryPct + '% от ' + c.mDry + ' кг.',
      solutionSteps: [
        `При высушивании испаряется только вода, а масса сухого вещества остаётся неизменной.`,
        `В высушенных фруктах ${c.wDry}% воды, значит сухого вещества 100% − ${c.wDry}% = ${dryDryPct}%. Его масса:<br>${c.mDry} · ${formatNum(dryDryPct / 100)} = ${formatNum(dryMass)} кг.`,
        `В свежих фруктах ${c.wFresh}% воды, значит сухого вещества 100% − ${c.wFresh}% = ${dryFreshPct}%.`,
        `Найдём массу свежих фруктов: ${formatNum(dryMass)} : ${formatNum(dryFreshPct / 100)} = <strong>${c.mFresh}</strong> кг.`
      ]
    };
  }

  // №8, №23: Два сосуда (система уравнений на растворы)
  function genMixturesTwoVessels() {
    const cases = [
      { ask: 'mass2', m1: 30, m2: 42, cAll: 40, cEq: 37, c2: 55, ans: 23.1 }, // PDF №8
      { ask: 'pct2', m1: 30, m2: 42, cAll: 40, cEq: 37, c2: 55, ans: 55 },    // PDF №23
      { ask: 'mass2', m1: 20, m2: 30, cAll: 44, cEq: 40, c2: 60, ans: 18 },
      { ask: 'pct2', m1: 20, m2: 30, cAll: 44, cEq: 40, c2: 60, ans: 60 },
      { ask: 'mass2', m1: 40, m2: 60, cAll: 34, cEq: 30, c2: 50, ans: 30 },
      { ask: 'pct2', m1: 40, m2: 60, cAll: 34, cEq: 30, c2: 50, ans: 50 }
    ];
    const c = pickRandom(cases);
    const totalM = c.m1 + c.m2;
    const c1 = 2 * c.cEq - c.c2;

    if (c.ask === 'mass2') {
      return {
        id: 'oge21_mix_2v_m_' + c.m1 + '_' + c.m2 + '_' + c.cAll,
        category: 'mixtures_fruits',
        catName: 'Смеси растворов (масса вещества)',
        promptText: DEFAULT_PROMPT,
        questionHtml: `<div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">Имеются два сосуда, содержащие <strong>${c.m1}</strong> кг и <strong>${c.m2}</strong> кг раствора кислоты различной концентрации. Если их слить вместе, то получим раствор, содержащий <strong>${c.cAll}%</strong> кислоты. Если же слить равные массы этих растворов, то полученный раствор будет содержать <strong>${c.cEq}%</strong> кислоты. Сколько килограммов кислоты содержится во втором растворе?</div>`,
        answer: c.ans,
        displayAnswer: formatNum(c.ans),
        canonicalAnswerStr: formatNum(c.ans),
        criteriaInfo: makeCriteria(),
        mistakeHint: 'Из условия о равных массах сразу следует: (x + y)/2 = ' + c.cEq + ', где x и y — концентрации растворов в %. Найдите y, затем умножьте ' + c.m2 + ' кг на y/100.',
        solutionSteps: [
          `Пусть концентрация первого раствора равна <i>x</i>%, второго — <i>y</i>%.`,
          `При смешивании равных масс получается средняя концентрация:<br>${fracHtml('<i>x</i> + <i>y</i>', 2)} = ${c.cEq} &ensp;⟹&ensp; <i>x</i> + <i>y</i> = ${2 * c.cEq}.`,
          `При сливании ${c.m1} кг и ${c.m2} кг (всего ${totalM} кг) масса кислоты равна ${c.cAll}% от ${totalM} кг:<br>${formatNum(c.m1 / 100)}<i>x</i> + ${formatNum(c.m2 / 100)}<i>y</i> = ${formatNum((totalM * c.cAll) / 100)}.`,
          `Подставляя <i>x</i> = ${2 * c.cEq} − <i>y</i>, получаем концентрацию второго раствора <i>y</i> = ${c.c2}% (а первого <i>x</i> = ${c1}%).`,
          `Масса кислоты во втором растворе: ${c.m2} · ${formatNum(c.c2 / 100)} = <strong>${formatNum(c.ans)}</strong> кг.`
        ]
      };
    }

    return {
      id: 'oge21_mix_2v_p_' + c.m1 + '_' + c.m2 + '_' + c.cAll,
      category: 'mixtures_fruits',
      catName: 'Смеси растворов (концентрация)',
      promptText: DEFAULT_PROMPT,
      questionHtml: `<div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">Имеются два сосуда, содержащие <strong>${c.m1}</strong> кг и <strong>${c.m2}</strong> кг раствора кислоты различной концентрации. Если их слить вместе, то получится раствор, содержащий <strong>${c.cAll}%</strong> кислоты. Если же слить равные массы этих растворов, то полученный раствор будет содержать <strong>${c.cEq}%</strong> кислоты. Сколько процентов кислоты содержится во втором растворе?</div>`,
      answer: c.ans,
      displayAnswer: `${c.ans}`,
      canonicalAnswerStr: `${c.ans}`,
      criteriaInfo: makeCriteria(),
      mistakeHint: 'Составьте систему: (x + y)/2 = ' + c.cEq + ' и ' + formatNum(c.m1 / 100) + 'x + ' + formatNum(c.m2 / 100) + 'y = ' + formatNum((totalM * c.cAll) / 100) + '.',
      solutionSteps: [
        `Пусть концентрация первого раствора равна <i>x</i>%, второго — <i>y</i>%.`,
        `Из смешивания равных масс: ${fracHtml('<i>x</i> + <i>y</i>', 2)} = ${c.cEq} ⟹ <i>x</i> = ${2 * c.cEq} − <i>y</i>.`,
        `Из смешивания всех ${c.m1} кг и ${c.m2} кг: ${formatNum(c.m1 / 100)}<i>x</i> + ${formatNum(c.m2 / 100)}<i>y</i> = ${formatNum((totalM * c.cAll) / 100)}.`,
        `Решая систему уравнений, находим <i>y</i> = <strong>${c.ans}</strong>%.`
      ]
    };
  }

  // №12, №20, №28: В каком отношении взяты первый и второй растворы
  function genMixturesRatio() {
    const cases = [
      { c1: 40, c2: 48, cMix: 42, r1: 3, r2: 1, subst: 'соли' },    // PDF №12
      { c1: 20, c2: 50, cMix: 30, r1: 2, r2: 1, subst: 'кислоты' }, // PDF №20
      { c1: 30, c2: 50, cMix: 45, r1: 1, r2: 3, subst: 'кислоты' }, // PDF №28
      { c1: 10, c2: 40, cMix: 20, r1: 2, r2: 1, subst: 'соли' },
      { c1: 15, c2: 45, cMix: 35, r1: 1, r2: 2, subst: 'кислоты' },
      { c1: 25, c2: 65, cMix: 35, r1: 3, r2: 1, subst: 'соли' },
      { c1: 12, c2: 36, cMix: 30, r1: 1, r2: 3, subst: 'кислоты' }
    ];
    const c = pickRandom(cases);
    const ansStr = `${c.r1}:${c.r2}`;

    return {
      id: 'oge21_mix_ratio_' + c.c1 + '_' + c.c2 + '_' + c.cMix,
      category: 'mixtures_fruits',
      catName: 'Отношение масс растворов',
      promptText: DEFAULT_PROMPT,
      questionHtml: `<div class="task-text" style="font-size:16px; line-height:1.6; font-weight:500;">При смешивании первого раствора ${c.subst}, концентрация которого <strong>${c.c1}%</strong>, и второго раствора этой же ${c.subst}, концентрация которого <strong>${c.c2}%</strong>, получили раствор, содержащий <strong>${c.cMix}%</strong> ${c.subst}. В каком отношении были взяты первый и второй растворы? <span style="color:var(--muted); font-size:0.9em;">(Запишите отношение в виде <code>a:b</code>, например: <code>3:1</code>)</span></div>`,
      answer: ansStr,
      displayAnswer: ansStr,
      canonicalAnswerStr: ansStr,
      acceptedAnswers: [
        `${c.r1}:${c.r2}`,
        `${c.r1} : ${c.r2}`,
        `${c.r1}/${c.r2}`,
        `${c.r1} к ${c.r2}`
      ],
      criteriaInfo: makeCriteria(),
      mistakeHint: 'Составьте уравнение баланса вещества: ' + c.c1 + 'x + ' + c.c2 + 'y = ' + c.cMix + '(x + y), откуда найдите отношение x : y (именно первого к второму!).',
      solutionSteps: [
        `Пусть взято <i>x</i> г первого раствора и <i>y</i> г второго раствора. Выразим массу чистого вещества в каждом растворе и в смеси:`,
        `0,${c.c1}<i>x</i> + 0,${c.c2}<i>y</i> = 0,${c.cMix}(<i>x</i> + <i>y</i>) &ensp;|&ensp; · 100`,
        `${c.c1}<i>x</i> + ${c.c2}<i>y</i> = ${c.cMix}<i>x</i> + ${c.cMix}<i>y</i> &ensp;⟹&ensp; ${c.c2 - c.cMix}<i>y</i> = ${c.cMix - c.c1}<i>x</i>.`,
        `Отсюда отношение первого раствора ко второму: ${fracHtml('<i>x</i>', '<i>y</i>')} = ${fracHtml(c.c2 - c.cMix, c.cMix - c.c1)} = ${fracHtml(c.r1, c.r2)}, то есть <strong>${ansStr}</strong>.`
      ]
    };
  }

  // =========================================================================
  // ГЛАВНЫЙ ПУЛ И ГЕНЕРАТОР
  // =========================================================================

  const GENERATORS = {
    water_motion: [
      genWaterBargeDifferentDist,
      genWaterRaftAndBoat,
      genWaterShipStop,
      genWaterReturnDiff
    ],
    road_motion: [
      genRoadTrainPedestrian,
      genRoadThreeCyclists,
      genRoadMeetingWithStop,
      genRoadSimultaneousRace,
      genRoadHalfPathHarmonic,
      genRoadAvgSpeedThreeParts,
      genRoadMeetingAfterTotalDiff,
      genRoadCircularRunners,
      genRoadPedBikeStop
    ],
    work_pipes: [
      genWorkPipesDiffVol,
      genWorkPipesSameVol,
      genWorkWorkers
    ],
    mixtures_fruits: [
      genMixturesFruits,
      genMixturesTwoVessels,
      genMixturesRatio
    ]
  };

  function generateTask(category = 'mixed_all') {
    const cat = String(category || 'mixed_all').trim();
    if (GENERATORS[cat]) {
      return pickRandom(GENERATORS[cat])();
    }
    const allGens = [
      ...GENERATORS.water_motion,
      ...GENERATORS.road_motion,
      ...GENERATORS.work_pipes,
      ...GENERATORS.mixtures_fruits
    ];
    return pickRandom(allGens)();
  }

  // =========================================================================
  // ПРОВЕРКА ОТВЕТА
  // =========================================================================

  function normalizeRatioStr(s) {
    return String(s || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '')
      .replace(/к/g, ':')
      .replace(/\//g, ':');
  }

  function checkAnswer(userRaw, taskOrAnswer) {
    const isTaskObj = taskOrAnswer && typeof taskOrAnswer === 'object';
    const expectedRaw = isTaskObj
      ? (taskOrAnswer.canonicalAnswerStr || taskOrAnswer.answer || taskOrAnswer.displayAnswer)
      : taskOrAnswer;

    const strUser = String(userRaw !== undefined && userRaw !== null ? userRaw : '').trim();
    if (!strUser) {
      return { isCorrect: false, message: 'Пожалуйста, введите ответ перед проверкой.' };
    }

    const expStr = String(expectedRaw !== undefined && expectedRaw !== null ? expectedRaw : '').trim();

    // 1. Проверка отношений вида "3:1"
    if (expStr.includes(':')) {
      const nu = normalizeRatioStr(strUser);
      const ne = normalizeRatioStr(expStr);
      const ok = nu === ne;
      return {
        isCorrect: ok,
        message: ok
          ? 'Верно! Отношение масс растворов найдено совершенно точно (+5 XP).'
          : (isTaskObj && taskOrAnswer.mistakeHint) || `Неверно. Запишите отношение первого раствора ко второму в виде a:b (например: 3:1).`
      };
    }

    // 2. Явные допустимые варианты
    if (isTaskObj && Array.isArray(taskOrAnswer.acceptedAnswers)) {
      const cleanU = strUser.toLowerCase().replace(/\s+/g, '');
      if (taskOrAnswer.acceptedAnswers.some(acc => String(acc).toLowerCase().replace(/\s+/g, '') === cleanU)) {
        return { isCorrect: true, message: 'Верно! Отличное решение текстовой задачи (+5 XP).' };
      }
    }

    // 3. Числовой ответ (поддерживаем единицы измерения в хвосте, например "420 кг" или "15 км/ч")
    const strippedUser = strUser
      .replace(/(км\/ч|м\/с|л\/мин|дет\/ч|мин|час(ов|а)?|ч|кг|м|км|%|°)/gi, '')
      .trim()
      .replace(/\s+/g, '')
      .replace(/−|—/g, '-')
      .replace(',', '.');

    const numUser = Number(strippedUser);
    const numExp = Number(expStr.replace(/\s+/g, '').replace(/−|—/g, '-').replace(',', '.'));

    if (strippedUser !== '' && !Number.isNaN(numUser) && !Number.isNaN(numExp) && Math.abs(numUser - numExp) < 1e-4) {
      return {
        isCorrect: true,
        message: 'Верно! Задача №21 решена абсолютно точно (+5 XP).'
      };
    }

    return {
      isCorrect: false,
      message: (isTaskObj && taskOrAnswer.mistakeHint) || 'Пока неверно. Проверьте уравнение, перевод единиц измерения и условие вопроса.'
    };
  }

  return {
    generateTask,
    checkAnswer,
    GENERATORS,
    formatNum
  };
}));
