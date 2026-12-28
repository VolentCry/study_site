/**
 * phys_oge_task_13_trainer.js
 * ОГЭ по физике · Задание №13 (2 балла, базовый уровень, phys-oge.sdamgia.ru).
 * Изменение физических величин (1 — увеличится, 2 — уменьшится, 3 — не изменится):
 * электрические цепи (реостат, ключи), электромагнетизм, оптика (зеркала, линзы, преломление) и атомное ядро.
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) define([], factory);
  else if (typeof module === 'object' && module.exports) {
    const e = factory(); module.exports = e; if (root) root.PhysOgeTask13Trainer = e;
  } else root.PhysOgeTask13Trainer = factory();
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

  const CODE_LABELS = { '1': 'увеличится', '2': 'уменьшится', '3': 'не изменится' };
  const ALL_CODES = ['11', '12', '13', '21', '22', '23', '31', '32', '33'];

  function svgRheostatCircuit() {
    return `<svg viewBox="0 0 360 135" width="100%" style="max-width:360px;display:block;margin:10px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;">
      <rect width="360" height="135" fill="#ffffff"/>
      <rect x="46" y="26" width="268" height="84" fill="none" stroke="#1e293b" stroke-width="2.2"/>
      <!-- Battery on bottom -->
      <rect x="162" y="98" width="36" height="24" fill="#ffffff"/>
      <line x1="173" y1="96" x2="173" y2="124" stroke="#1e293b" stroke-width="2.4"/>
      <line x1="187" y1="102" x2="187" y2="118" stroke="#1e293b" stroke-width="4.2"/>
      <text x="165" y="94" font-size="11" font-weight="700" fill="#b7464e">+</text>
      <text x="192" y="94" font-size="11" font-weight="700" fill="#2563eb">−</text>
      <!-- Resistor R -->
      <rect x="82" y="14" width="66" height="24" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/>
      <text x="115" y="30" text-anchor="middle" font-size="12" font-weight="800" fill="#1e3a8a">R</text>
      <!-- Rheostat -->
      <rect x="198" y="14" width="76" height="24" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>
      <text x="236" y="30" text-anchor="middle" font-size="11" font-weight="800" fill="#92400e">Реостат</text>
      <line x1="236" y1="2" x2="236" y2="13" stroke="#b7464e" stroke-width="2.2"/>
      <polygon points="236,15 231,8 241,8" fill="#b7464e"/>
      <!-- Ammeter -->
      <circle cx="46" cy="68" r="16" fill="#ffffff" stroke="#059669" stroke-width="2.2"/>
      <text x="46" y="73" text-anchor="middle" font-size="13" font-weight="800" fill="#059669">A</text>
    </svg>`;
  }

  function svgParallelKey() {
    return `<svg viewBox="0 0 360 135" width="100%" style="max-width:360px;display:block;margin:10px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;">
      <rect width="360" height="135" fill="#ffffff"/>
      <line x1="30" y1="68" x2="90" y2="68" stroke="#1e293b" stroke-width="2.2"/>
      <line x1="270" y1="68" x2="330" y2="68" stroke="#1e293b" stroke-width="2.2"/>
      <line x1="90" y1="30" x2="90" y2="104" stroke="#1e293b" stroke-width="2.2"/>
      <line x1="270" y1="30" x2="270" y2="104" stroke="#1e293b" stroke-width="2.2"/>
      <!-- Top branch R1 -->
      <line x1="90" y1="30" x2="145" y2="30" stroke="#1e293b" stroke-width="2.2"/>
      <rect x="145" y="18" width="70" height="24" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/>
      <text x="180" y="34" text-anchor="middle" font-size="12" font-weight="800" fill="#1e3a8a">R₁</text>
      <line x1="215" y1="30" x2="270" y2="30" stroke="#1e293b" stroke-width="2.2"/>
      <!-- Bottom branch R2 + Key K -->
      <line x1="90" y1="104" x2="122" y2="104" stroke="#1e293b" stroke-width="2.2"/>
      <rect x="122" y="92" width="60" height="24" fill="#dcfce7" stroke="#059669" stroke-width="2"/>
      <text x="152" y="108" text-anchor="middle" font-size="12" font-weight="800" fill="#14532d">R₂</text>
      <line x1="182" y1="104" x2="205" y2="104" stroke="#1e293b" stroke-width="2.2"/>
      <line x1="205" y1="104" x2="236" y2="88" stroke="#b7464e" stroke-width="2.6"/>
      <circle cx="205" cy="104" r="3" fill="#1e293b"/><circle cx="240" cy="104" r="3" fill="#1e293b"/>
      <text x="223" y="84" text-anchor="middle" font-size="11" font-weight="800" fill="#b7464e">K</text>
      <line x1="240" y1="104" x2="270" y2="104" stroke="#1e293b" stroke-width="2.2"/>
      <text x="180" y="72" text-anchor="middle" font-size="11.5" font-weight="700" fill="#475569">U = const</text>
    </svg>`;
  }

  const BANK = [
    // Электрические цепи (10)
    {
      id: 1, category: 'circuits', categoryName: 'Электрические цепи',
      svg: svgRheostatCircuit,
      situation: 'В электрической цепи (см. схему) источник поддерживает постоянное напряжение U. Ползунок реостата передвигают так, что сопротивление реостата УВЕЛИЧИВАЕТСЯ. Как изменяются показания приборов и мощность?',
      qA: 'Сила тока, измеряемая амперметром', qB: 'Напряжение на резисторе R', answer: '22',
      explain: [
        'А — 2 (уменьшится): Rобщ = R + Rреост выросло → I = U / Rобщ уменьшилась.',
        'Б — 2 (уменьшится): U_R = I · R падает пропорционально силе тока I.'
      ]
    },
    {
      id: 2, category: 'circuits', categoryName: 'Электрические цепи',
      svg: svgRheostatCircuit,
      situation: 'В последовательной цепи с постоянным напряжением источника U ползунок реостата сдвинули так, что сопротивление реостата УМЕНЬШИЛОСЬ. Как изменились следующие величины?',
      qA: 'Общее сопротивление цепи', qB: 'Мощность тока, выделяемая на резисторе R', answer: '21',
      explain: [
        'А — 2 (уменьшится): Rобщ = R + Rреост уменьшается.',
        'Б — 1 (увеличится): сила тока I = U / Rобщ выросла → P_R = I² · R увеличилась.'
      ]
    },
    {
      id: 3, category: 'circuits', categoryName: 'Электрические цепи',
      svg: svgParallelKey,
      situation: 'Участок цепи с резисторами R₁ и R₂ подключён к источнику постоянного напряжения U = const (см. схему). Ключ K ЗАМЫКАЮТ, подключая резистор R₂ параллельно R₁. Как изменяются следующие величины?',
      qA: 'Общее сопротивление участка цепи', qB: 'Общая сила тока в неразветвлённой части', answer: '21',
      explain: [
        'А — 2 (уменьшится): параллельное добавление резистора всегда снижает общее сопротивление.',
        'Б — 1 (увеличится): при U = const уменьшение Rобщ увеличивает общий ток I = U / Rобщ.'
      ]
    },
    {
      id: 4, category: 'circuits', categoryName: 'Электрические цепи',
      svg: svgParallelKey,
      situation: 'К источнику постоянного напряжения U = const подключён участок цепи (см. схему). Изначально ключ K замкнут, затем ключ K РАЗМЫКАЮТ. Как изменяются следующие величины?',
      qA: 'Сила тока через резистор R₁', qB: 'Общая потребляемая мощность участка', answer: '32',
      explain: [
        'А — 3 (не изменится): напряжение на R₁ по-прежнему равно U = const → I₁ = U / R₁ не меняется.',
        'Б — 2 (уменьшится): общий ток упал (отключилась ветвь R₂), значит P = U · Iобщ уменьшилась.'
      ]
    },
    {
      id: 5, category: 'circuits', categoryName: 'Электрические цепи',
      situation: 'Медную проволоку заменили на другую медную проволоку той же длины, но в 2 раза большей площади поперечного сечения, и подключили к тому же источнику U = const. Как изменились величины?',
      qA: 'Электрическое сопротивление проволоки', qB: 'Удельное сопротивление меди', answer: '23',
      explain: [
        'А — 2 (уменьшится): R = ρ·l / S — при росте сечения S сопротивление уменьшается в 2 раза.',
        'Б — 3 (не изменится): ρ зависит только от вещества (меди) и температуры.'
      ]
    },
    {
      id: 6, category: 'circuits', categoryName: 'Электрические цепи',
      situation: 'Две одинаковые лампы были соединены последовательно, а затем их переключили на параллельное соединение к тому же источнику постоянного напряжения U = const. Как изменились величины?',
      qA: 'Напряжение на каждой лампе', qB: 'Яркость (мощность) свечения каждой лампы', answer: '11',
      explain: [
        'А — 1 (увеличится): при последовательном на каждой лампе было U/2, при параллельном стало U.',
        'Б — 1 (увеличится): P = U²/R выросла в 4 раза.'
      ]
    },
    {
      id: 7, category: 'circuits', categoryName: 'Электрические цепи',
      situation: 'По металлическому проводнику течёт постоянный ток. Как изменяются следующие величины, если напряжение на концах проводника увеличить в 2 раза (температура постоянна)?',
      qA: 'Сопротивление проводника', qB: 'Сила тока в проводнике', answer: '31',
      explain: [
        'А — 3 (не изменится): сопротивление металлического проводника при постоянной температуре не зависит от U и I.',
        'Б — 1 (увеличится): по закону Ома I = U/R увеличится в 2 раза.'
      ]
    },
    {
      id: 8, category: 'circuits', categoryName: 'Электрические цепи',
      situation: 'В катушку электромагнита, по которой течёт постоянный ток, вставили железный сердечник (ток в катушке поддерживается постоянным). Как изменились следующие величины?',
      qA: 'Магнитная индукция поля внутри катушки', qB: 'Сила притяжения катушкой стальных скрепок', answer: '11',
      explain: [
        'А — 1 (увеличится): железо — ферромагнетик, оно во много раз усиливает магнитное поле катушки.',
        'Б — 1 (увеличится): более сильное магнитное поле сильнее притягивает стальные предметы.'
      ]
    },

    // Оптика и волны (8)
    {
      id: 9, category: 'optics', categoryName: 'Оптика и электромагнитные волны',
      situation: 'Световой луч переходит из воздуха в стекло (показатель преломления стекла больше показателя преломления воздуха). Как при этом переходе изменяются следующие характеристики световой волны?',
      qA: 'Частота световой волны', qB: 'Длина световой волны', answer: '32',
      explain: [
        'А — 3 (не изменится): частота света ν задаётся источником и при переходе из одной среды в другую не меняется.',
        'Б — 2 (уменьшится): скорость света в стекле меньше (v = c/n), значит λ = v / ν уменьшается.'
      ]
    },
    {
      id: 10, category: 'optics', categoryName: 'Оптика и электромагнитные волны',
      situation: 'Световой луч переходит из воды обратно в воздух (из более плотной оптической среды в менее плотную). Как при этом изменяются следующие величины?',
      qA: 'Скорость распространения света', qB: 'Частота световой волны', answer: '13',
      explain: [
        'А — 1 (увеличится): в воздухе свет движется быстрее, чем в воде (vвозд ≈ c > vводы).',
        'Б — 3 (не изменится): частота света при переходе между средами всегда постоянна.'
      ]
    },
    {
      id: 11, category: 'optics', categoryName: 'Оптика и электромагнитные волны',
      situation: 'Угол падения светового луча на плоское зеркало уменьшили с 50° до 30°. Как при этом изменились следующие углы?',
      qA: 'Угол отражения луча', qB: 'Угол между падающим лучом и поверхностью зеркала', answer: '21',
      explain: [
        'А — 2 (уменьшится): угол отражения β = α уменьшился с 50° до 30°.',
        'Б — 1 (увеличится): угол с поверхностью зеркала φ = 90° − α вырос с 40° до 60°.'
      ]
    },
    {
      id: 12, category: 'optics', categoryName: 'Оптика и электромагнитные волны',
      situation: 'Человек отходит от вертикального плоского зеркала на 1 метр назад. Как изменяются следующие характеристики его изображения?',
      qA: 'Размер (высота) изображения человека', qB: 'Расстояние между человеком и его изображением', answer: '31',
      explain: [
        'А — 3 (не изменится): плоское зеркало всегда даёт изображение в натуральную величину.',
        'Б — 1 (увеличится): расстояние до зеркала выросло на 1 м → расстояние до изображения выросло на 2 м.'
      ]
    },
    {
      id: 13, category: 'optics', categoryName: 'Оптика и электромагнитные волны',
      situation: 'Светящийся предмет приближают к тонкой собирающей линзе от расстояния 3F до расстояния 1,5F (оставаясь за фокусом). Как при этом изменяются следующие величины?',
      qA: 'Расстояние от линзы до изображения (f)', qB: 'Размер изображения предмета', answer: '11',
      explain: [
        'А — 1 (увеличится): из 1/f = 1/F − 1/d при уменьшении d (пока d > F) расстояние f растёт.',
        'Б — 1 (увеличится): увеличение Г = f/d растёт (изображение переходит из уменьшенного в увеличенное).'
      ]
    },
    {
      id: 14, category: 'optics', categoryName: 'Оптика и электромагнитные волны',
      situation: 'Тонкую собирающую линзу с фокусным расстоянием 20 см заменили на другую собирающую линзу с фокусным расстоянием 40 см. Как изменились характеристики линзы?',
      qA: 'Оптическая сила линзы D', qB: 'Преломляющая способность линзы', answer: '22',
      explain: [
        'А — 2 (уменьшится): D = 1/F упала с 5 дптр до 2,5 дптр.',
        'Б — 2 (уменьшится): линза с меньшей оптической силой слабее преломляет лучи.'
      ]
    },
    {
      id: 15, category: 'optics', categoryName: 'Оптика и электромагнитные волны',
      situation: 'При настройке радиоприёмника частоту принимаемых радиоволн увеличили в 2 раза. Как изменились следующие характеристики волн в вакууме?',
      qA: 'Скорость распространения электромагнитной волны', qB: 'Длина электромагнитной волны', answer: '32',
      explain: [
        'А — 3 (не изменится): в вакууме все электромагнитные волны распространяются со скоростью c = 3·10⁸ м/с.',
        'Б — 2 (уменьшится): λ = c / ν обратно пропорциональна частоте.'
      ]
    },

    // Ядерная и квантовая физика (5)
    {
      id: 16, category: 'nuclear', categoryName: 'Атом и ядро',
      situation: 'Радиоактивное ядро испытало альфа-распад (испустило ядро гелия ⁴₂He). Как при этом изменились следующие характеристики ядра?',
      qA: 'Число протонов в ядре', qB: 'Число нейтронов в ядре', answer: '22',
      explain: [
        'А — 2 (уменьшится): Z уменьшается на 2 (ушло 2 протона).',
        'Б — 2 (уменьшится): N = A − Z уменьшается на 4 − 2 = 2 (ушло 2 нейтрона).'
      ]
    },
    {
      id: 17, category: 'nuclear', categoryName: 'Атом и ядро',
      situation: 'Радиоактивное ядро испытало электронный β⁻-распад (испустило электрон ⁰₋₁e). Как при этом изменились следующие характеристики ядра?',
      qA: 'Массовое число ядра A', qB: 'Зарядовое число ядра Z', answer: '31',
      explain: [
        'А — 3 (не изменится): один нейтрон превратился в протон — общее число нуклонов A не изменилось.',
        'Б — 1 (увеличится): число протонов Z увеличилось на 1.'
      ]
    },
    {
      id: 18, category: 'nuclear', categoryName: 'Атом и ядро',
      situation: 'При β⁻-распаде радиоактивного ядра из ядра вылетает электрон. Как изменяются числа частиц внутри ядра?',
      qA: 'Число протонов в ядре', qB: 'Число нейтронов в ядре', answer: '12',
      explain: [
        'А — 1 (увеличится на 1): нейтрон превращается в протон + электрон.',
        'Б — 2 (уменьшится на 1): на один нейтрон в ядре стало меньше.'
      ]
    },
    {
      id: 19, category: 'nuclear', categoryName: 'Атом и ядро',
      situation: 'Нейтральный атом лития потерял один электрон, превратившись в положительный ион. Как при этом изменились следующие величины?',
      qA: 'Заряд ядра атома', qB: 'Число электронов в электронной оболочке', answer: '32',
      explain: [
        'А — 3 (не изменится): ионизация затрагивает только электронную оболочку, ядро не меняется.',
        'Б — 2 (уменьшится): атом отдал один электрон.'
      ]
    },
    {
      id: 20, category: 'nuclear', categoryName: 'Атом и ядро',
      situation: 'В образце происходит радиоактивный распад изотопа. Как с течением времени изменяются следующие величины?',
      qA: 'Число нераспавшихся ядер данного изотопа', qB: 'Период полураспада данного изотопа', answer: '23',
      explain: [
        'А — 2 (уменьшается): ядра постепенно распадаются по закону N = N₀ · 2^(−t/T).',
        'Б — 3 (не изменяется): период полураспада T — постоянная константа данного радиоактивного изотопа.'
      ]
    }
  ];

  function buildTaskFromItem(item) {
    const svgHtml = typeof item.svg === 'function' ? item.svg() : '';
    const questionHtml = `
      <div style="font-size:1rem;line-height:1.6;">
        <p style="margin-bottom:8px;">${item.situation}</p>
        ${svgHtml}
        <p style="font-size:0.9rem;opacity:0.85;margin-bottom:10px;">Определите характер изменения каждой величины: <strong>1</strong> — увеличится, <strong>2</strong> — уменьшится, <strong>3</strong> — не изменится. Запишите 2 цифры без пробелов.</p>
        <table style="width:100%;border-collapse:collapse;font-size:0.95rem;">
          <thead>
            <tr style="background:rgba(38,63,97,0.10);">
              <th style="border:1px solid rgba(100,116,139,0.35);padding:8px 10px;text-align:left;">А) ${item.qA}</th>
              <th style="border:1px solid rgba(100,116,139,0.35);padding:8px 10px;text-align:left;">Б) ${item.qB}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="border:1px solid rgba(100,116,139,0.35);padding:8px 10px;text-align:center;font-weight:700;">? (1 / 2 / 3)</td>
              <td style="border:1px solid rgba(100,116,139,0.35);padding:8px 10px;text-align:center;font-weight:700;">? (1 / 2 / 3)</td>
            </tr>
          </tbody>
        </table>
      </div>
    `;

    const dist = shuffle(ALL_CODES.filter(c => c !== item.answer)).slice(0, 3);
    const optsRaw = shuffle([item.answer, ...dist]);
    const options = optsRaw.map(c => `${c} (А — ${CODE_LABELS[c[0]]}, Б — ${CODE_LABELS[c[1]]})`);

    return {
      id: `phys_oge13_${item.id}_${Date.now()}_${randInt(10, 99)}`,
      num: item.id,
      category: item.category,
      categoryName: `№13 · ${item.categoryName}`,
      prompt: item.situation,
      questionHtml,
      answer: item.answer,
      displayAnswer: `${item.answer} (А — ${CODE_LABELS[item.answer[0]]}, Б — ${CODE_LABELS[item.answer[1]]})`,
      acceptedAnswers: [item.answer],
      options,
      correctOptionIndex: optsRaw.indexOf(item.answer),
      hint: 'Проверьте, что остаётся постоянным (например, U = const у идеального источника, частота ν света, период полураспада T).',
      solutionSteps: item.explain
    };
  }

  function generateTask(category = 'mixed_all') {
    const cat = String(category || 'mixed_all').trim();
    const pool = (cat === 'mixed_all' || cat === 'all') ? BANK : BANK.filter(x => x.category === cat);
    return buildTaskFromItem(pick(pool.length ? pool : BANK));
  }

  function checkAnswer(task, userAns) {
    if (!task) return false;
    const cleaned = String(userAns ?? '').replace(/[^1-3]/g, '');
    return cleaned === String(task.answer);
  }

  return {
    generateTask,
    checkAnswer,
    tasksCount: BANK.length,
    categories: [
      { id: 'mixed_all', title: 'Все темы №13 (20)' },
      { id: 'circuits', title: 'Цепи и магнетизм (8)' },
      { id: 'optics', title: 'Оптика и ЭМ-волны (7)' },
      { id: 'nuclear', title: 'Атом и ядро (5)' }
    ]
  };
}));
