/**
 * phys_oge_task_14_trainer.js
 * ОГЭ по физике · Задание №14 (2 балла, повышенный уровень, phys-oge.sdamgia.ru).
 * Анализ графиков, таблиц и схем: выбор ДВУХ верных утверждений из пяти предложенных.
 * Порядок цифр в ответе не важен (принимаются и «14», и «41»).
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) define([], factory);
  else if (typeof module === 'object' && module.exports) {
    const e = factory(); module.exports = e; if (root) root.PhysOgeTask14Trainer = e;
  } else root.PhysOgeTask14Trainer = factory();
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

  const ALL_PAIRS = ['12', '13', '14', '15', '23', '24', '25', '34', '35', '45'];

  function makeTableHtml(headers, rows) {
    const ths = headers.map(h => `<th style="border:1px solid rgba(100,116,139,0.35);padding:6px 8px;background:rgba(38,63,97,0.10);">${h}</th>`).join('');
    const trs = rows.map(r => `<tr>${r.map(c => `<td style="border:1px solid rgba(100,116,139,0.35);padding:6px 8px;text-align:center;">${c}</td>`).join('')}</tr>`).join('');
    return `<div style="overflow-x:auto;margin:10px 0;"><table style="width:100%;border-collapse:collapse;font-size:0.9rem;"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></div>`;
  }

  function svgVtAnalysis() {
    // (0,0) -> (2,6) -> (5,6) -> (7,0)
    return `<svg viewBox="0 0 360 175" width="100%" style="max-width:380px;display:block;margin:10px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;">
      <rect width="360" height="175" fill="#ffffff"/>
      <line x1="48" y1="142" x2="338" y2="142" stroke="#1e293b" stroke-width="2"/>
      <line x1="48" y1="142" x2="48" y2="18" stroke="#1e293b" stroke-width="2"/>
      <line x1="124" y1="42" x2="124" y2="142" stroke="#cbd5e1" stroke-dasharray="4,3"/>
      <line x1="238" y1="42" x2="238" y2="142" stroke="#cbd5e1" stroke-dasharray="4,3"/>
      <line x1="48" y1="42" x2="238" y2="42" stroke="#cbd5e1" stroke-dasharray="4,3"/>
      <polyline points="48,142 124,42 238,42 314,142" fill="none" stroke="#b7464e" stroke-width="3"/>
      <circle cx="48" cy="142" r="3.5" fill="#263f61"/>
      <circle cx="124" cy="42" r="3.5" fill="#263f61"/>
      <circle cx="238" cy="42" r="3.5" fill="#263f61"/>
      <circle cx="314" cy="142" r="3.5" fill="#263f61"/>
      <text x="41" y="46" text-anchor="end" font-size="11" font-weight="700" fill="#1e293b">6</text>
      <text x="41" y="146" text-anchor="end" font-size="11" fill="#475569">0</text>
      <text x="124" y="158" text-anchor="middle" font-size="11" font-weight="700" fill="#1e293b">2</text>
      <text x="238" y="158" text-anchor="middle" font-size="11" font-weight="700" fill="#1e293b">5</text>
      <text x="314" y="158" text-anchor="middle" font-size="11" font-weight="700" fill="#1e293b">7</text>
      <text x="338" y="135" text-anchor="end" font-size="11" font-weight="700" fill="#1e293b">t, с</text>
      <text x="54" y="22" font-size="11" font-weight="700" fill="#1e293b">v, м/с</text>
    </svg>`;
  }

  function svgHeatChart() {
    // Substance cooling/heating: A(0, 20) -> B(4, 80) -> C(10, 80) -> D(12, 100)
    return `<svg viewBox="0 0 360 175" width="100%" style="max-width:380px;display:block;margin:10px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;">
      <rect width="360" height="175" fill="#ffffff"/>
      <line x1="48" y1="142" x2="338" y2="142" stroke="#1e293b" stroke-width="2"/>
      <line x1="48" y1="142" x2="48" y2="18" stroke="#1e293b" stroke-width="2"/>
      <line x1="48" y1="68" x2="268" y2="68" stroke="#cbd5e1" stroke-dasharray="4,3"/>
      <line x1="136" y1="68" x2="136" y2="142" stroke="#cbd5e1" stroke-dasharray="4,3"/>
      <line x1="268" y1="68" x2="268" y2="142" stroke="#cbd5e1" stroke-dasharray="4,3"/>
      <polyline points="48,124 136,68 268,68 312,38" fill="none" stroke="#2563eb" stroke-width="3"/>
      <circle cx="48" cy="124" r="3.5" fill="#b7464e"/><text x="54" y="132" font-size="11" font-weight="700" fill="#263f61">A</text>
      <circle cx="136" cy="68" r="3.5" fill="#b7464e"/><text x="130" y="60" font-size="11" font-weight="700" fill="#263f61">B</text>
      <circle cx="268" cy="68" r="3.5" fill="#b7464e"/><text x="268" y="60" font-size="11" font-weight="700" fill="#263f61">C</text>
      <circle cx="312" cy="38" r="3.5" fill="#b7464e"/><text x="314" y="34" font-size="11" font-weight="700" fill="#263f61">D</text>
      <text x="41" y="128" text-anchor="end" font-size="11" font-weight="700" fill="#1e293b">20</text>
      <text x="41" y="72" text-anchor="end" font-size="11" font-weight="700" fill="#1e293b">80</text>
      <text x="41" y="42" text-anchor="end" font-size="11" font-weight="700" fill="#1e293b">100</text>
      <text x="136" y="158" text-anchor="middle" font-size="11" font-weight="700" fill="#1e293b">4</text>
      <text x="268" y="158" text-anchor="middle" font-size="11" font-weight="700" fill="#1e293b">10</text>
      <text x="312" y="158" text-anchor="middle" font-size="11" font-weight="700" fill="#1e293b">12</text>
      <text x="338" y="135" text-anchor="end" font-size="11" font-weight="700" fill="#1e293b">τ, мин</text>
      <text x="54" y="22" font-size="11" font-weight="700" fill="#1e293b">t, °C</text>
    </svg>`;
  }

  function svgVahTwo() {
    // Resistor 1: (4V, 2A) => R1 = 2 Ohm; Resistor 2: (8V, 1A) => R2 = 8 Ohm
    return `<svg viewBox="0 0 360 175" width="100%" style="max-width:380px;display:block;margin:10px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;">
      <rect width="360" height="175" fill="#ffffff"/>
      <line x1="48" y1="142" x2="338" y2="142" stroke="#1e293b" stroke-width="2"/>
      <line x1="48" y1="142" x2="48" y2="18" stroke="#1e293b" stroke-width="2"/>
      <line x1="178" y1="42" x2="178" y2="142" stroke="#cbd5e1" stroke-dasharray="4,3"/>
      <line x1="308" y1="92" x2="308" y2="142" stroke="#cbd5e1" stroke-dasharray="4,3"/>
      <line x1="48" y1="42" x2="178" y2="42" stroke="#cbd5e1" stroke-dasharray="4,3"/>
      <line x1="48" y1="92" x2="308" y2="92" stroke="#cbd5e1" stroke-dasharray="4,3"/>
      <line x1="48" y1="142" x2="178" y2="42" stroke="#2563eb" stroke-width="2.8"/>
      <line x1="48" y1="142" x2="308" y2="92" stroke="#b7464e" stroke-width="2.8"/>
      <text x="184" y="42" font-size="12" font-weight="800" fill="#2563eb">1</text>
      <text x="314" y="92" font-size="12" font-weight="800" fill="#b7464e">2</text>
      <text x="41" y="46" text-anchor="end" font-size="11" font-weight="700" fill="#1e293b">2</text>
      <text x="41" y="96" text-anchor="end" font-size="11" font-weight="700" fill="#1e293b">1</text>
      <text x="178" y="158" text-anchor="middle" font-size="11" font-weight="700" fill="#1e293b">4</text>
      <text x="308" y="158" text-anchor="middle" font-size="11" font-weight="700" fill="#1e293b">8</text>
      <text x="338" y="135" text-anchor="end" font-size="11" font-weight="700" fill="#1e293b">U, В</text>
      <text x="54" y="22" font-size="11" font-weight="700" fill="#1e293b">I, А</text>
    </svg>`;
  }

  function svgOscCompare() {
    // Two sine waves: Wave 1 (T=2s, A=4cm), Wave 2 (T=4s, A=2cm)
    const gx = t => 48 + (t / 4) * 280;
    const gy = x => 90 - (x / 5) * 65;
    let p1 = [], p2 = [];
    for (let i = 0; i <= 100; i++) {
      const t = (i / 100) * 4;
      p1.push(`${gx(t).toFixed(1)},${gy(4 * Math.sin(Math.PI * t)).toFixed(1)}`);
      p2.push(`${gx(t).toFixed(1)},${gy(2 * Math.sin(0.5 * Math.PI * t)).toFixed(1)}`);
    }
    return `<svg viewBox="0 0 360 180" width="100%" style="max-width:380px;display:block;margin:10px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;">
      <rect width="360" height="180" fill="#ffffff"/>
      <line x1="48" y1="90" x2="338" y2="90" stroke="#1e293b" stroke-width="2"/>
      <line x1="48" y1="18" x2="48" y2="162" stroke="#1e293b" stroke-width="2"/>
      <polyline points="${p1.join(' ')}" fill="none" stroke="#2563eb" stroke-width="2.6"/>
      <polyline points="${p2.join(' ')}" fill="none" stroke="#b7464e" stroke-width="2.6" stroke-dasharray="6,4"/>
      <text x="41" y="${gy(4) + 4}" text-anchor="end" font-size="11" font-weight="700" fill="#2563eb">4</text>
      <text x="41" y="${gy(2) + 4}" text-anchor="end" font-size="11" font-weight="700" fill="#b7464e">2</text>
      <text x="${gx(2)}" y="106" text-anchor="middle" font-size="11" font-weight="700" fill="#1e293b">2</text>
      <text x="${gx(4)}" y="106" text-anchor="middle" font-size="11" font-weight="700" fill="#1e293b">4</text>
      <text x="338" y="82" text-anchor="end" font-size="11" font-weight="700" fill="#1e293b">t, с</text>
      <text x="55" y="22" font-size="11" font-weight="700" fill="#1e293b">x, см  (сплошная — 1, пунктир — 2)</text>
    </svg>`;
  }

  const BANK = [
    {
      id: 1, category: 'graphs', categoryName: 'Графики механики',
      visual: svgVtAnalysis,
      intro: 'На рисунке представлен график зависимости модуля скорости прямолинейно движущегося тела от времени. Выберите <strong>два</strong> верных утверждения:',
      statements: [
        'В интервале времени от 2 с до 5 с тело покоилось.',
        'Модуль ускорения тела на участке от 0 до 2 с равен 3 м/с².',
        'Путь, пройденный телом за интервал времени от 2 с до 5 с, равен 18 м.',
        'На участке от 5 с до 7 с ускорение тела по модулю равно 6 м/с².',
        'За всё время наблюдения (7 с) тело прошло путь 42 м.'
      ],
      answer: '23',
      explain: [
        '1 — Неверно: от 2 до 5 с скорость постоянна и равна 6 м/с (равномерное движение, а не покой).',
        '2 — ВЕРНО: a = (6 − 0) / 2 = 3 м/с².',
        '3 — ВЕРНО: S = v · Δt = 6 · (5 − 2) = 18 м.',
        '4 — Неверно: |a| = (6 − 0) / (7 − 5) = 3 м/с².',
        '5 — Неверно: полный путь равен площади трапеции S = (3 + 7)/2 · 6 = 30 м.'
      ]
    },
    {
      id: 2, category: 'graphs', categoryName: 'Тепловые графики',
      visual: svgHeatChart,
      intro: 'На рисунке приведён график нагревания кристаллического вещества массой 1 кг (нагреватель постоянной мощности). Выберите <strong>два</strong> верных утверждения:',
      statements: [
        'Температура плавления данного вещества равна 80 °C.',
        'На участке BC вещество полностью находилось в жидком состоянии.',
        'Процесс плавления длился 6 минут.',
        'В точке C внутренняя энергия вещества равна внутренней энергии в точке B.',
        'Удельная теплоёмкость вещества в твёрдом состоянии больше, чем в жидком.'
      ],
      answer: '13',
      explain: [
        '1 — ВЕРНО: горизонтальная полка BC соответствует плавлению при t = 80 °C.',
        '2 — Неверно: на участке BC вещество находится в твёрдом и жидком состоянии одновременно.',
        '3 — ВЕРНО: плавление шло от 4 мин до 10 мин: Δτ = 10 − 4 = 6 мин.',
        '4 — Неверно: нагреватель подводил тепло, внутренняя энергия на BC увеличилась.',
        '5 — Неверно: на AB за 4 мин рост 60 °C (15 °C/мин), на CD за 2 мин рост 20 °C (10 °C/мин) — значит в жидком состоянии тело греется медленнее и его c больше.'
      ]
    },
    {
      id: 3, category: 'graphs', categoryName: 'Графики электричества',
      visual: svgVahTwo,
      intro: 'На рисунке представлены графики зависимости силы тока I от напряжения U для двух резисторов (1 и 2). Выберите <strong>два</strong> верных утверждения:',
      statements: [
        'Сопротивление резистора 1 равно 2 Ом.',
        'Сопротивление резистора 2 меньше сопротивления резистора 1.',
        'При напряжении 8 В через резистор 1 пойдёт ток 4 А.',
        'При последовательном соединении этих резисторов общее сопротивление составит 1,6 Ом.',
        'При напряжении 4 В мощность тока в резисторе 2 равна 4 Вт.'
      ],
      answer: '13',
      explain: [
        '1 — ВЕРНО: по графику 1 при U = 4 В ток I = 2 А ⇒ R₁ = 4 / 2 = 2 Ом.',
        '2 — Неверно: R₂ = 8 В / 1 А = 8 Ом > R₁ = 2 Ом.',
        '3 — ВЕРНО: I₁ = U / R₁ = 8 / 2 = 4 А.',
        '4 — Неверно: последовательно Rобщ = R₁ + R₂ = 2 + 8 = 10 Ом (1,6 Ом — это параллельное соединение).',
        '5 — Неверно: при 4 В в резисторе 2 ток I = 0,5 А, мощность P = 4 · 0,5 = 2 Вт.'
      ]
    },
    {
      id: 4, category: 'graphs', categoryName: 'Колебания и волны',
      visual: svgOscCompare,
      intro: 'На рисунке приведены графики гармонических колебаний двух маятников (1 — сплошная кривая, 2 — пунктирная). Выберите <strong>два</strong> верных утверждения:',
      statements: [
        'Амплитуда колебаний первого маятника в 2 раза больше амплитуды второго.',
        'Период колебаний первого маятника равен 4 с.',
        'Частота колебаний первого маятника больше частоты второго в 2 раза.',
        'Оба маятника колеблются с одинаковой частотой.',
        'За 4 секунды второй маятник совершает два полных колебания.'
      ],
      answer: '13',
      explain: [
        '1 — ВЕРНО: A₁ = 4 см, A₂ = 2 см ⇒ A₁ / A₂ = 2.',
        '2 — Неверно: полное колебание маятника 1 завершается за T₁ = 2 с.',
        '3 — ВЕРНО: T₁ = 2 с (ν₁ = 0,5 Гц), T₂ = 4 с (ν₂ = 0,25 Гц) ⇒ ν₁ = 2ν₂.',
        '4 — Неверно: периоды и частоты различаются вдвое.',
        '5 — Неверно: за 4 с маятник 2 совершает ровно 1 полное колебание.'
      ]
    },
    {
      id: 5, category: 'tables', categoryName: 'Таблицы веществ (плотность и плавление)',
      visual: () => makeTableHtml(
        ['Вещество', 'Плотность, г/см³', 't плавления, °C', 'c, Дж/(кг·°C)'],
        [
          ['Алюминий', '2,7', '660', '920'],
          ['Железо', '7,8', '1535', '460'],
          ['Свинец', '11,3', '327', '140'],
          ['Олово', '7,3', '232', '230'],
          ['Медь', '8,9', '1085', '400']
        ]
      ),
      intro: 'Используя данные таблицы, выберите <strong>два</strong> верных утверждения:',
      statements: [
        'В алюминиевом тигле можно расплавить медь.',
        'Сплошной свинцовый шарик будет тонуть в расплавленном олове.',
        'Для нагревания 1 кг алюминия на 1 °C требуется в 2 раза больше теплоты, чем для 1 кг железа.',
        'При температуре 500 °C свинец и олово находятся в твёрдом состоянии.',
        'При равных объёмах масса медного бруска меньше массы алюминиевого.'
      ],
      answer: '23',
      explain: [
        '1 — Неверно: алюминий расплавится раньше (660 °C), чем медь (1085 °C).',
        '2 — ВЕРНО: плотность свинца (11,3 г/см³) больше плотности олова (7,3 г/см³), а tпл(Pb) = 327° > tпл(Sn) = 232°.',
        '3 — ВЕРНО: c(Al) = 920 Дж/(кг·°C), c(Fe) = 460 Дж/(кг·°C) ⇒ ровно в 2 раза больше.',
        '4 — Неверно: 500 °C выше их температур плавления (327 °C и 232 °C), оба жидкие.',
        '5 — Неверно: плотность меди (8,9) больше плотности алюминия (2,7).'
      ]
    },
    {
      id: 6, category: 'tables', categoryName: 'Таблицы проводников',
      visual: () => makeTableHtml(
        ['Материал', 'Плотность, г/см³', 'Уд. сопр. ρ, Ом·мм²/м'],
        [
          ['Медь', '8,9', '0,017'],
          ['Алюминий', '2,7', '0,028'],
          ['Железо', '7,8', '0,10'],
          ['Никелин', '8,8', '0,40'],
          ['Нихром', '8,4', '1,10']
        ]
      ),
      intro: 'Используя таблицу характеристик металлических проводников, выберите <strong>два</strong> верных утверждения:',
      statements: [
        'При одинаковой длине и сечении наибольшее сопротивление имеет проводник из меди.',
        'Для изготовления спирали электроплитки лучше всего подходит нихром.',
        'Проводник из алюминия длиной 1 м и сечением 1 мм² имеет сопротивление 0,028 Ом.',
        'Из всех приведённых металлов наименьшей массой при равном объёме обладает железо.',
        'При замене медного провода на железный тех же размеров сила тока при том же напряжении увеличится.'
      ],
      answer: '23',
      explain: [
        '1 — Неверно: у меди наименьшее ρ, значит наименьшее сопротивление.',
        '2 — ВЕРНО: у нихрома максимальное ρ = 1,10 Ом·мм²/м, он хорошо выделяет тепло.',
        '3 — ВЕРНО: R = ρ·l/S = 0,028 · 1 / 1 = 0,028 Ом.',
        '4 — Неверно: наименьшая плотность у алюминия (2,7 г/см³).',
        '5 — Неверно: сопротивление вырастет почти в 6 раз, значит ток уменьшится.'
      ]
    },
    {
      id: 7, category: 'tables', categoryName: 'Таблица движения тела',
      visual: () => makeTableHtml(
        ['Время t, с', '0', '1', '2', '3', '4'],
        [
          ['Путь s, м', '0', '2', '8', '18', '32']
        ]
      ),
      intro: 'Шарик скатывается из состояния покоя по прямому жёлобу. В таблице приведена зависимость пройденного пути от времени. Выберите <strong>два</strong> верных утверждения:',
      statements: [
        'Шарик движется равномерно со скоростью 2 м/с.',
        'Движение шарика является равноускоренным с ускорением 4 м/с².',
        'За третью секунду (от t = 2 с до t = 3 с) шарик прошёл путь 10 м.',
        'В момент времени t = 3 с скорость шарика равна 6 м/с.',
        'За 5 секунд шарик пройдёт путь 40 м.'
      ],
      answer: '23',
      explain: [
        '1 — Неверно: за равные секунды пути 2, 6, 10, 14 м — движение ускоренное.',
        '2 — ВЕРНО: s = a·t²/2 ⇒ при t=1 s=2 ⇒ a = 4 м/с² (проверка: 2·4² = 32 м).',
        '3 — ВЕРНО: Δs = s(3) − s(2) = 18 − 8 = 10 м.',
        '4 — Неверно: v = a·t = 4 · 3 = 12 м/с.',
        '5 — Неверно: s(5) = 4 · 25 / 2 = 50 м.'
      ]
    },
    {
      id: 8, category: 'tables', categoryName: 'Таблица насыщенного пара и влажности',
      visual: () => makeTableHtml(
        ['t, °C', '10', '15', '20', '25', '30'],
        [
          ['ρ₀ (насыщ. пар), г/м³', '9,4', '12,8', '17,3', '23,0', '30,3']
        ]
      ),
      intro: 'В таблице приведена зависимость плотности насыщенного водяного пара ρ₀ от температуры. В комнате при 20 °C плотность водяного пара равна 12,8 г/м³. Выберите <strong>два</strong> верных утверждения:',
      statements: [
        'Точка росы для воздуха в этой комнате равна 15 °C.',
        'Относительная влажность воздуха в комнате равна 50%.',
        'Если охладить воздух в комнате до 10 °C, на окнах выпадет роса.',
        'С ростом температуры плотность насыщенного пара уменьшается.',
        'При нагревании воздуха до 30 °C относительная влажность воздуха увеличится.'
      ],
      answer: '13',
      explain: [
        '1 — ВЕРНО: пар с плотностью 12,8 г/м³ становится насыщенным именно при 15 °C.',
        '2 — Неверно: φ = (12,8 / 17,3) · 100% ≈ 74%.',
        '3 — ВЕРНО: при 10 °C воздух может удержать лишь 9,4 г/м³ пара, избыток (3,4 г/м³) сконденсируется в росу.',
        '4 — Неверно: по таблице ρ₀ растёт с температурой.',
        '5 — Неверно: ρ₀ вырастет до 30,3 г/м³, поэтому влажность упадёт до ≈42%.'
      ]
    },
    {
      id: 9, category: 'tables', categoryName: 'Периодическая система и ядерная физика',
      visual: () => makeTableHtml(
        ['Элемент', 'Li (Z=3)', 'Be (Z=4)', 'B (Z=5)', 'C (Z=6)', 'N (Z=7)', 'O (Z=8)'],
        [
          ['Массовое число основного изотопа', '7', '9', '11', '12', '14', '16']
        ]
      ),
      intro: 'Используя фрагмент таблицы химических элементов, выберите <strong>два</strong> верных утверждения:',
      statements: [
        'Ядро основного изотопа бериллия содержит 5 нейтронов.',
        'В нейтральном атоме азота содержится 14 электронов.',
        'Ядро бора ¹¹₅B содержит 5 протонов и 6 нейтронов.',
        'При α-распаде ядра азота ¹⁴₇N образуется изотоп углерода.',
        'В ядре кислорода ¹⁶₈O число протонов больше числа нейтронов.'
      ],
      answer: '13',
      explain: [
        '1 — ВЕРНО: для ⁹₄Be число нейтронов N = 9 − 4 = 5.',
        '2 — Неверно: число электронов равно Z = 7 (14 — массовое число).',
        '3 — ВЕРНО: Z = 5 протонов, N = 11 − 5 = 6 нейтронов.',
        '4 — Неверно: при α-распаде Z уменьшается на 2: 7 − 2 = 5 (бор, а не углерод).',
        '5 — Неверно: 8 протонов и 16 − 8 = 8 нейтронов (равны).'
      ]
    },
    {
      id: 10, category: 'tables', categoryName: 'Солнечная система и механика',
      visual: () => makeTableHtml(
        ['Планета', 'Радиус орбиты, а.е.', 'Ускорение g, м/с²', 'Период обращения'],
        [
          ['Меркурий', '0,39', '3,7', '88 сут'],
          ['Венера', '0,72', '8,9', '225 сут'],
          ['Земля', '1,00', '9,8', '365 сут'],
          ['Марс', '1,52', '3,7', '687 сут']
        ]
      ),
      intro: 'На основании таблицы характеристик планет земной группы выберите <strong>два</strong> верных утверждения:',
      statements: [
        'Вес одного и того же космонавта на Марсе и на Меркурии примерно одинаков.',
        'Год на Венере длится дольше земного года.',
        'Чем дальше планета от Солнца, тем больше её период обращения вокруг Солнца.',
        'Сила тяжести, действующая на тело массой 10 кг на Венере, больше, чем на Земле.',
        'Первая космическая скорость у поверхности Марса больше, чем у Земли.'
      ],
      answer: '13',
      explain: [
        '1 — ВЕРНО: g на Марсе и Меркурии одинаково (3,7 м/с²) ⇒ P = mg совпадает.',
        '2 — Неверно: 225 сут < 365 сут.',
        '3 — ВЕРНО: по таблице с ростом радиуса орбиты (0,39 → 1,52 а.е.) период растёт (88 → 687 сут).',
        '4 — Неверно: на Венере g = 8,9 < 9,8 м/с² на Земле.',
        '5 — Неверно: у Марса меньше и g, и радиус.'
      ]
    }
  ];

  function buildTaskFromItem(item) {
    const visualHtml = typeof item.visual === 'function' ? item.visual() : '';
    const origTrueSet = new Set(item.answer.split('').map(Number));
    const indexed = item.statements.map((text, idx) => ({
      text,
      isTrue: origTrueSet.has(idx + 1),
      explainBody: (item.explain[idx] || '').replace(/^\d+\s*[—–-]\s*/, '')
    }));
    const perm = shuffle(indexed);
    const trueDigits = [];
    const explainSteps = perm.map((st, idx) => {
      const n = idx + 1;
      if (st.isTrue) trueDigits.push(String(n));
      return st.explainBody;
    });
    const ans = trueDigits.join('');
    const rev = ans[1] + ans[0];

    const stmtsHtml = perm.map((s, idx) => `<li style="margin-bottom:5px;"><strong>${idx + 1})</strong> ${s.text}</li>`).join('');
    const questionHtml = `
      <div style="font-size:0.98rem;line-height:1.58;">
        <p style="margin-bottom:8px;">${item.intro}</p>
        ${visualHtml}
        <ul style="list-style:none;padding:10px 14px;margin:8px 0 0;border-radius:10px;border:1px solid rgba(100,116,139,0.25);background:rgba(148,163,184,0.06);">
          ${stmtsHtml}
        </ul>
      </div>
    `;

    const dist = shuffle(ALL_PAIRS.filter(p => p !== ans)).slice(0, 3);
    const options = shuffle([ans, ...dist]);

    return {
      id: `phys_oge14_${item.id}_${Date.now()}_${randInt(10, 99)}`,
      num: item.id,
      category: item.category,
      categoryName: `№14 · ${item.categoryName}`,
      prompt: 'Выберите два верных утверждения (запишите 2 цифры без пробелов):',
      questionHtml,
      answer: ans,
      displayAnswer: ans,
      acceptedAnswers: [ans, rev],
      options,
      correctOptionIndex: options.indexOf(ans),
      hint: 'Проверяйте расчётом каждое из 5 утверждений по данным графика или таблицы. Верных ровно два!',
      solutionSteps: explainSteps
    };
  }

  function generateTask(category = 'mixed_all') {
    const cat = String(category || 'mixed_all').trim();
    const pool = (cat === 'mixed_all' || cat === 'all') ? BANK : BANK.filter(x => x.category === cat);
    return buildTaskFromItem(pick(pool.length ? pool : BANK));
  }

  function checkAnswer(task, userAns) {
    if (!task) return false;
    const digits = String(userAns ?? '').replace(/[^1-5]/g, '');
    if (digits.length !== 2) return false;
    const sorted = digits.split('').sort().join('');
    const target = String(task.answer).split('').sort().join('');
    return sorted === target;
  }

  return {
    generateTask,
    checkAnswer,
    tasksCount: BANK.length,
    categories: [
      { id: 'mixed_all', title: 'Все задания №14 (10)' },
      { id: 'graphs', title: 'Анализ графиков (4)' },
      { id: 'tables', title: 'Анализ таблиц (6)' }
    ]
  };
}));
