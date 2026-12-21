/**
 * Тренажёр ОГЭ по математике · Задание №10
 * «Теория вероятностей: классическая вероятность, жеребьёвка, контроль качества и прикладные задачи»
 * Согласовано с открытым банком ФИПИ и Решу ОГЭ (sdamgia.ru)
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.OgeTask10Trainer = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {

  // Вспомогательные функции
  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function formatNum(n) {
    const rounded = Math.round(n * 1000000) / 1000000;
    return String(rounded).replace('.', ',');
  }

  function fracHtml(num, den) {
    return `<span class="fraction"><span class="num">${num}</span><span class="den">${den}</span></span>`;
  }

  // Набор знаменателей, дающих конечную десятичную дробь
  const GOOD_TOTALS = [10, 20, 25, 40, 50, 80, 100, 200, 250, 400, 500];

  // 1. Классическая вероятность: Пирожки / Тарелки / Конфеты
  function genClassicPies() {
    const total = pickRandom([10, 20, 25, 50]);
    // 3 типа начинок
    const items = [
      ['с мясом', 'пирожок с мясом'],
      ['с капустой', 'пирожок с капустой'],
      ['с вишней', 'пирожок с вишней'],
      ['с яблоками', 'пирожок с яблоками'],
      ['с рисом', 'пирожок с рисом']
    ];
    // Перемешиваем
    items.sort(() => Math.random() - 0.5);
    const chosenTypes = items.slice(0, 3);

    // Распределяем случайные количества
    const c1 = randInt(2, total - 6);
    const c2 = randInt(2, total - c1 - 2);
    const c3 = total - c1 - c2;
    const counts = [c1, c2, c3];

    // Выбираем целевую начинку
    const targetIdx = randInt(0, 2);
    const targetType = chosenTypes[targetIdx];
    const favCount = counts[targetIdx];
    const ans = favCount / total;

    const questionHtml = `
      В тарелке лежат одинаковые на вид пирожки: ${counts[0]} ${chosenTypes[0][0]}, ${counts[1]} ${chosenTypes[1][0]} и ${counts[2]} ${chosenTypes[2][0]}.
      Бабушка наугад берёт один пирожок. Найдите вероятность того, что этот пирожок окажется ${targetType[0]}.
    `.trim();

    const solutionSteps = [
      `Вспомним классическое определение вероятности: $P(A) = \\frac{m}{n}$, где $n$ — общее число всех возможных исходов, а $m$ — число исходов, благоприятствующих событию $A$.`,
      `Найдём общее число пирожков: $n = ${counts[0]} + ${counts[1]} + ${counts[2]} = ${total}$.`,
      `Благоприятных исходов (пирожков ${targetType[0]}): $m = ${favCount}$.`,
      `Находим вероятность: $P = ${fracHtml(favCount, total)} = ${favCount} : ${total} = \\mathbf{${formatNum(ans)}}$.`
    ];

    return {
      category: 'fipi_classic',
      catName: 'Пирожки и тарелки',
      questionHtml,
      answer: ans,
      displayAnswer: formatNum(ans),
      solutionSteps,
      hint: 'Раздели количество нужных пирожков на общее количество всех пирожков на тарелке.'
    };
  }

  // 2. Жеребьёвка спортсменов и порядок выступлений
  function genAthletesDraw() {
    const total = pickRandom([10, 20, 25, 40, 50]);
    const countries = [
      ['из России', 'спортсмен из России'],
      ['из Беларуси', 'спортсмен из Беларуси'],
      ['из Китая', 'спортсмен из Китая'],
      ['из Казахстана', 'спортсмен из Казахстана'],
      ['из Сербии', 'спортсмен из Сербии']
    ];
    countries.sort(() => Math.random() - 0.5);

    const c1 = randInt(3, total - 6);
    const c2 = randInt(2, total - c1 - 2);
    const c3 = total - c1 - c2;

    const targetCountry = countries[0];
    const favCount = c1;
    const ans = favCount / total;

    const orders = [
      'первым',
      'вторым',
      'третьим',
      'пятым',
      'последним',
      'седьмым'
    ];
    const orderWord = pickRandom(orders);

    const questionHtml = `
      В чемпионате по гимнастике участвуют ${total} спортсменок: ${c1} ${countries[0][0]}, ${c2} ${countries[1][0]}, остальные — ${countries[2][0]}.
      Порядок выступлений определяется жребием. Найдите вероятность того, что спортсменка ${targetCountry[0]} будет выступать <strong>${orderWord}</strong>.
    `.trim();

    const solutionSteps = [
      `Порядок выступлений определяется случайным жребием. По формуле классической вероятности вероятность оказаться на <em>любом</em> конкретном месте (хоть первым, хоть седьмым, хоть последним) одинакова и равна отношению числа интересующих спортсменок к общему числу участниц: $P = \\frac{m}{n}$.`,
      `Общее число спортсменок: $n = ${total}$.`,
      `Число спортсменок ${targetCountry[0]}: $m = ${favCount}$.`,
      `Вычисляем вероятность: $P = ${fracHtml(favCount, total)} = ${favCount} : ${total} = \\mathbf{${formatNum(ans)}}$.`
    ];

    return {
      category: 'athletes_draw',
      catName: 'Жеребьёвка спортсменов',
      questionHtml,
      answer: ans,
      displayAnswer: formatNum(ans),
      solutionSteps,
      hint: 'Номер места выступления не влияет на вероятность: она всегда равна числу участников из нужной страны, делённому на общее число участников.'
    };
  }

  // 3. Такси и автомобили
  function genTaxiCars() {
    const total = pickRandom([10, 20, 25, 40, 50]);
    const colors = ['чёрных', 'жёлтых', 'белых', 'синих', 'серебристых'];
    colors.sort(() => Math.random() - 0.5);

    const c1 = randInt(2, total - 6);
    const c2 = randInt(2, total - c1 - 2);
    const c3 = total - c1 - c2;

    const targetColor = colors[0];
    const targetAdjective = targetColor === 'чёрных' ? 'чёрное' : (targetColor === 'жёлтых' ? 'жёлтое' : (targetColor === 'белых' ? 'белое' : (targetColor === 'синих' ? 'синее' : 'серебристое')));
    const favCount = c1;
    const ans = favCount / total;

    const questionHtml = `
      В фирме такси в данный момент свободно ${total} машин: ${c1} ${colors[0]}, ${c2} ${colors[1]} и ${c3} ${colors[2]}.
      По вызову выехала одна из машин, случайно оказавшаяся ближе всего к заказчице.
      Найдите вероятность того, что к ней приедет ${targetAdjective} такси.
    `.trim();

    const solutionSteps = [
      `По классической формуле вероятности: $P(A) = \\frac{m}{n}$, где $n$ — общее число свободных машин, $m$ — число машин нужного цвета.`,
      `Всего свободных машин: $n = ${total}$.`,
      `Число машин интересующего цвета (${colors[0]}): $m = ${favCount}$.`,
      `Искомая вероятность: $P = ${fracHtml(favCount, total)} = ${favCount} : ${total} = \\mathbf{${formatNum(ans)}}$.`
    ];

    return {
      category: 'taxis_colors',
      catName: 'Такси и машины',
      questionHtml,
      answer: ans,
      displayAnswer: formatNum(ans),
      solutionSteps,
      hint: 'Поделите количество машин нужного цвета на общее число свободных автомобилей.'
    };
  }

  // 4. Экзаменационные билеты (прямое и противоположное событие)
  function genExamTickets() {
    const total = pickRandom([20, 25, 40, 50]);
    const topics = [
      ['грибы', 'по теме «Грибы»'],
      ['птицы', 'по теме «Птицы»'],
      ['ботаника', 'по ботанике'],
      ['зоология', 'по зоологии'],
      ['генетика', 'по генетике']
    ];
    const topic = pickRandom(topics);
    const countWithTopic = randInt(2, total - 4);
    const isNegative = Math.random() > 0.45; // "НЕ достанется" вопрос

    let favCount = isNegative ? (total - countWithTopic) : countWithTopic;
    let ans = favCount / total;

    const negativeWord = isNegative ? '<strong>НЕ достанется</strong>' : 'достанется';

    const questionHtml = `
      В сборнике билетов по биологии всего ${total} билетов. В ${countWithTopic} из них встречается вопрос ${topic[1]}.
      Найдите вероятность того, что в случайно выбранном на экзамене билете школьнику ${negativeWord} вопрос ${topic[1]}.
    `.trim();

    let solutionSteps = [];
    if (isNegative) {
      solutionSteps = [
        `Всего билетов в сборнике: $n = ${total}$.`,
        `В ${countWithTopic} билетах вопрос ${topic[1]} есть, значит в остальных билетах его нет: $m = ${total} - ${countWithTopic} = ${favCount}$.`,
        `Вероятность того, что школьнику НЕ достанется такой вопрос: $P = \\frac{m}{n} = ${fracHtml(favCount, total)} = ${favCount} : ${total} = \\mathbf{${formatNum(ans)}}$.`,
        `<em>Альтернативный способ:</em> через противоположное событие: $P = 1 - \\frac{${countWithTopic}}{${total}} = 1 - ${formatNum(countWithTopic / total)} = \\mathbf{${formatNum(ans)}}$.`
      ];
    } else {
      solutionSteps = [
        `По формуле вероятности: $P(A) = \\frac{m}{n}$.`,
        `Общее число билетов: $n = ${total}$.`,
        `Число билетов с вопросом ${topic[1]}: $m = ${favCount}$.`,
        `Вероятность: $P = ${fracHtml(favCount, total)} = ${favCount} : ${total} = \\mathbf{${formatNum(ans)}}$.`
      ];
    }

    return {
      category: 'exam_tickets',
      catName: 'Экзаменационные билеты',
      questionHtml,
      answer: ans,
      displayAnswer: formatNum(ans),
      solutionSteps,
      hint: isNegative ? 'Внимательно прочитайте условие: требуется найти вероятность того, что вопрос НЕ достанется!' : 'Разделите количество билетов с темой на общее количество билетов.'
    };
  }

  // 5. Контроль качества и бракованные изделия
  function genQualityDefects() {
    const total = pickRandom([50, 100, 200, 250, 400, 500]);
    const items = ['фонариков', 'насосов', 'лампочек', 'электрочайников', 'батареек'];
    const item = pickRandom(items);

    // Брак обычно небольшой процент
    const defectCount = randInt(2, Math.max(3, Math.floor(total * 0.1)));
    const askGood = Math.random() > 0.4; // спросить про исправный или бракованный

    let favCount = askGood ? (total - defectCount) : defectCount;
    let ans = favCount / total;

    const askWord = askGood ? '<strong>исправным</strong> (качественным)' : '<strong>неисправным</strong> (с дефектом)';

    const questionHtml = `
      В среднем из каждых ${total} поступивших в продажу ${item} ${defectCount} имеют скрытый дефект (неисправны).
      Найдите вероятность того, что случайно выбранный в магазине экземпляр окажется ${askWord}.
    `.trim();

    let solutionSteps = [];
    if (askGood) {
      solutionSteps = [
        `Всего проверяется изделий: $n = ${total}$.`,
        `По условию ${defectCount} из них неисправны, следовательно, исправных: $m = ${total} - ${defectCount} = ${favCount}$.`,
        `Вероятность купить исправное изделие: $P = \\frac{m}{n} = ${fracHtml(favCount, total)} = ${favCount} : ${total} = \\mathbf{${formatNum(ans)}}$.`
      ];
    } else {
      solutionSteps = [
        `Всего изделий: $n = ${total}$.`,
        `Количество неисправных (благоприятствующих событий): $m = ${defectCount}$.`,
        `Вероятность выбрать неисправное изделие: $P = \\frac{m}{n} = ${fracHtml(defectCount, total)} = ${defectCount} : ${total} = \\mathbf{${formatNum(ans)}}$.`
      ];
    }

    return {
      category: 'quality_defect',
      catName: 'Контроль качества и брак',
      questionHtml,
      answer: ans,
      displayAnswer: formatNum(ans),
      solutionSteps,
      hint: askGood ? 'Не забудьте сначала вычесть бракованные изделия из общего числа, чтобы получить исправные!' : 'Разделите количество дефектных изделий на общий объём партии.'
    };
  }

  // 6. Игральный кубик и монеты (1–4 броска, а также серия до 20 бросков монеты)
  function genDiceCoins() {
    // 1) Кубик: 1, 2, 3 или 4 броска (все ответы — точные конечные десятичные дроби)
    const diceTypes = [
      // 1 бросок (n = 6)
      {
        question: 'В случайном эксперименте бросают одну стандартную игральную кость (с гранями от 1 до 6). Найдите вероятность того, что выпадет <strong>чётное</strong> число очков.',
        favCount: 3, total: 6,
        steps: [
          'У игрального кубика 6 граней: 1, 2, 3, 4, 5, 6. Значит, общее число исходов: $n = 6$.',
          'Благоприятные исходы (чётные числа: 2, 4, 6): $m = 3$.'
        ],
        hint: 'Посчитайте количество граней кубика, удовлетворяющих условию, и разделите на 6.'
      },
      {
        question: 'В случайном эксперименте бросают одну стандартную игральную кость. Найдите вероятность того, что выпадет число очков, <strong>большее 3</strong>.',
        favCount: 3, total: 6,
        steps: [
          'У игрального кубика 6 граней: 1, 2, 3, 4, 5, 6. Значит, $n = 6$.',
          'Благоприятные исходы (числа больше трёх: 4, 5, 6): $m = 3$.'
        ],
        hint: 'Посчитайте грани больше 3 и разделите на 6.'
      },
      {
        question: 'В случайном эксперименте бросают одну правильную игральную кость. Найдите вероятность того, что выпадет число очков, <strong>меньшее 4</strong>.',
        favCount: 3, total: 6,
        steps: [
          'У игрального кубика 6 граней: 1, 2, 3, 4, 5, 6. Значит, $n = 6$.',
          'Благоприятные исходы (числа меньше четырёх: 1, 2, 3): $m = 3$.'
        ],
        hint: 'Посчитайте грани меньше 4 и разделите на 6.'
      },
      // 2 броска (n = 36)
      {
        question: 'Игральную кость бросают <strong>дважды</strong>. Найдите вероятность того, что <strong>оба раза</strong> выпадет чётное число очков.',
        favCount: 9, total: 36,
        steps: [
          'Вероятность выпадения чётного числа при одном броске: $\\frac{3}{6} = \\frac{1}{2} = 0{,}5$.',
          'Броски независимы, поэтому перемножаем вероятности: $P = 0{,}5 \\cdot 0{,}5 = 0{,}25$ (или $\\frac{9}{36}$).'
        ],
        hint: 'Найдите вероятность для одного броска и перемножьте для двух независимых бросков.'
      },
      {
        question: 'Игральную кость бросают <strong>дважды</strong>. Найдите вероятность того, что <strong>хотя бы один раз</strong> выпадет число очков, большее 3.',
        favCount: 27, total: 36,
        steps: [
          'Противоположное событие — оба раза выпало число $\\le 3$. Его вероятность: $\\frac{3}{6} \\cdot \\frac{3}{6} = 0{,}5 \\cdot 0{,}5 = 0{,}25$.',
          'Вычитаем из единицы: $P = 1 - 0{,}25 = 0{,}75$ (или $\\frac{27}{36}$).'
        ],
        hint: 'Удобнее найти вероятность противоположного события («ни разу не выпало > 3») и вычесть из 1.'
      },
      {
        question: 'Игральную кость бросают <strong>дважды</strong>. Найдите вероятность того, что сумма выпавших очков окажется <strong>чётной</strong>.',
        favCount: 18, total: 36,
        steps: [
          'Всего при двух бросках $6 \\cdot 6 = 36$ равновозможных пар.',
          'Сумма чётна, когда оба числа чётные ($3 \\cdot 3 = 9$ пар) или оба нечётные ($3 \\cdot 3 = 9$ пар). Итого $m = 18$.'
        ],
        hint: 'Сумма двух чисел чётна, когда они одинаковой чётности.'
      },
      // 3 броска (n = 216)
      {
        question: 'Симметричную игральную кость бросают <strong>3 раза</strong>. Найдите вероятность того, что <strong>все 3 раза</strong> выпадет чётное число очков.',
        favCount: 1, total: 8,
        steps: [
          'При одном броске вероятность чётного числа равна $\\frac{3}{6} = \\frac{1}{2} = 0{,}5$.',
          'Три броска независимы: $P = (0{,}5)^3 = \\frac{1}{8} = 0{,}125$.'
        ],
        hint: 'Возведите вероятность успеха при одном броске (0,5) в третью степень.'
      },
      {
        question: 'Симметричную игральную кость бросают <strong>3 раза</strong>. Найдите вероятность того, что <strong>хотя бы один раз</strong> выпадет число очков, большее 3.',
        favCount: 7, total: 8,
        steps: [
          'Противоположное событие — все 3 раза выпало число $\\le 3$. Его вероятность: $\\left(\\frac{1}{2}\\right)^3 = \\frac{1}{8} = 0{,}125$.',
          'Тогда искомая вероятность: $P = 1 - 0{,}125 = 0{,}875$.'
        ],
        hint: 'Найдите вероятность того, что все 3 раза выпадет 1, 2 или 3, и вычтите её из 1.'
      },
      {
        question: 'Симметричную игральную кость бросают <strong>3 раза</strong>. Найдите вероятность того, что нечётное число очков выпадет <strong>ровно 2 раза</strong>.',
        favCount: 3, total: 8,
        steps: [
          'При каждом броске вероятности чётного (Ч) и нечётного (Н) равны $\\frac{1}{2}$. Всего $2^3 = 8$ равновозможных схем по чётности.',
          'Подходят схемы с ровно двумя Н: ННЧ, НЧН, ЧНН — всего $m = 3$ из $8$.'
        ],
        hint: 'Замените каждый бросок буквой Ч или Н: всего 8 комбинаций.'
      },
      // 4 броска (n = 1296)
      {
        question: 'Симметричную игральную кость бросают <strong>4 раза</strong>. Найдите вероятность того, что <strong>все 4 раза</strong> выпадет число очков, большее 3.',
        favCount: 1, total: 16,
        steps: [
          'При одном броске вероятность выпадения числа больше 3 равна $\\frac{3}{6} = \\frac{1}{2} = 0{,}5$.',
          'Четыре броска независимы: $P = \\left(\\frac{1}{2}\\right)^4 = \\frac{1}{16} = 0{,}0625$.'
        ],
        hint: 'Умножьте вероятность одного успеха (0,5) саму на себя 4 раза.'
      },
      {
        question: 'Симметричную игральную кость бросают <strong>4 раза</strong>. Найдите вероятность того, что <strong>хотя бы один раз</strong> выпадет чётное число очков.',
        favCount: 15, total: 16,
        steps: [
          'Противоположное событие — все 4 раза выпало нечётное число. Его вероятность: $\\left(\\frac{1}{2}\\right)^4 = \\frac{1}{16} = 0{,}0625$.',
          'Вычитаем из единицы: $P = 1 - 0{,}0625 = 0{,}9375$.'
        ],
        hint: 'Вычтите из 1 вероятность того, что все 4 раза выпадут нечётные числа.'
      },
      {
        question: 'Симметричную игральную кость бросают <strong>4 раза</strong>. Найдите вероятность того, что чётное число очков выпадет <strong>ровно 2 раза</strong>.',
        favCount: 6, total: 16,
        steps: [
          'Всего $2^4 = 16$ равновозможных последовательностей по чётности (Ч/Н).',
          'Число способов выбрать 2 броска из 4: $C_4^2 = \\frac{4 \\cdot 3}{2} = 6$. Значит, $P = \\frac{6}{16} = \\frac{3}{8} = 0{,}375$.'
        ],
        hint: 'Посчитайте, сколькими способами можно выбрать 2 броска из 4, и разделите на $2^4 = 16$.'
      },
      {
        question: 'Симметричную игральную кость бросают <strong>4 раза</strong>. Найдите вероятность того, что число очков, меньшее 4, выпадет <strong>ровно 1 раз</strong>.',
        favCount: 4, total: 16,
        steps: [
          'Вероятность числа $< 4$ равна $\\frac{1}{2}$, числа $\\ge 4$ — тоже $\\frac{1}{2}$. Всего $2^4 = 16$ равновозможных схем.',
          'Один «успешный» бросок может оказаться 1-м, 2-м, 3-м или 4-м — всего $m = 4$ способа.'
        ],
        hint: 'Определите, сколько позиций из 4 может занять единственный бросок с числом меньше 4.'
      }
    ];

    // 2) Монеты: 2, 3 или 4 броска (классический перебор / биномиальные исходы)
    const coinTypes = [
      // 2 броска (n = 4)
      {
        question: 'В случайном эксперименте симметричную монету бросают <strong>дважды</strong>. Найдите вероятность того, что орёл выпадет <strong>ровно один раз</strong>.',
        favDesc: 'Благоприятные исходы (где ровно один орёл): ОР и РО (всего 2 исхода).',
        totalDesc: 'Все возможные исходы при двух бросках монеты: ОО, ОР, РО, РР (всего 4 исхода).',
        fav: 2, total: 4
      },
      {
        question: 'В случайном эксперименте симметричную монету бросают <strong>дважды</strong>. Найдите вероятность того, что орёл выпадет <strong>оба раза</strong>.',
        favDesc: 'Благоприятный исход: только ОО (1 исход).',
        totalDesc: 'Все возможные исходы: ОО, ОР, РО, РР (всего 4 исхода).',
        fav: 1, total: 4
      },
      {
        question: 'В случайном эксперименте симметричную монету бросают <strong>дважды</strong>. Найдите вероятность того, что решка не выпадет <strong>ни разу</strong>.',
        favDesc: 'Благоприятный исход: только ОО (1 исход).',
        totalDesc: 'Все возможные исходы: ОО, ОР, РО, РР (всего 4 исхода).',
        fav: 1, total: 4
      },
      // 3 броска (n = 8)
      {
        question: 'В случайном эксперименте симметричную монету бросают <strong>трижды</strong>. Найдите вероятность того, что орёл выпадет <strong>ровно 1 раз</strong>.',
        favDesc: 'Благоприятные исходы: ОРР, РОР, РРО (всего 3 исхода).',
        totalDesc: 'При 3 бросках всего $2^3 = 8$ равновозможных исходов (ООО, ООР, ОРО, РОО, ОРР, РОР, РРО, РРР).',
        fav: 3, total: 8
      },
      {
        question: 'В случайном эксперименте симметричную монету бросают <strong>трижды</strong>. Найдите вероятность того, что орёл выпадет <strong>ровно 2 раза</strong>.',
        favDesc: 'Благоприятные исходы: ООР, ОРО, РОО (всего 3 исхода).',
        totalDesc: 'При 3 бросках всего $2^3 = 8$ равновозможных исходов.',
        fav: 3, total: 8
      },
      {
        question: 'В случайном эксперименте симметричную монету бросают <strong>трижды</strong>. Найдите вероятность того, что выпадет <strong>хотя бы одна решка</strong>.',
        favDesc: 'Не подходит только исход ООО (1 исход). Значит, подходящих $8 - 1 = 7$ исходов.',
        totalDesc: 'При 3 бросках всего $2^3 = 8$ равновозможных исходов.',
        fav: 7, total: 8
      },
      {
        question: 'В случайном эксперименте симметричную монету бросают <strong>трижды</strong>. Найдите вероятность того, что <strong>все три раза</strong> выпадет решка.',
        favDesc: 'Благоприятный исход: только РРР (1 исход).',
        totalDesc: 'При 3 бросках всего $2^3 = 8$ равновозможных исходов.',
        fav: 1, total: 8
      },
      // 4 броска (n = 16)
      {
        question: 'В случайном эксперименте симметричную монету бросают <strong>4 раза</strong>. Найдите вероятность того, что орёл выпадет <strong>все 4 раза</strong>.',
        favDesc: 'Благоприятный исход: только ОООО (1 исход).',
        totalDesc: 'При 4 бросках всего $2^4 = 16$ равновозможных исходов.',
        fav: 1, total: 16
      },
      {
        question: 'В случайном эксперименте симметричную монету бросают <strong>4 раза</strong>. Найдите вероятность того, что орёл выпадет <strong>ровно 1 раз</strong>.',
        favDesc: 'Орёл может выпасть на 1-м, 2-м, 3-м или 4-м месте (ОРРР, РОРР, РРОР, РРРО — всего 4 исхода).',
        totalDesc: 'При 4 бросках всего $2^4 = 16$ равновозможных исходов.',
        fav: 4, total: 16
      },
      {
        question: 'В случайном эксперименте симметричную монету бросают <strong>4 раза</strong>. Найдите вероятность того, что орёл и решка выпадут <strong>поровну</strong> (по 2 раза).',
        favDesc: 'Число способов выбрать 2 броска из 4 для орла: $C_4^2 = \\frac{4 \\cdot 3}{2} = 6$ (ООРР, ОРОР, ОРРО, РООР, РОРО, РРОО).',
        totalDesc: 'При 4 бросках всего $2^4 = 16$ равновозможных исходов.',
        fav: 6, total: 16
      },
      {
        question: 'В случайном эксперименте симметричную монету бросают <strong>4 раза</strong>. Найдите вероятность того, что решка выпадет <strong>хотя бы 1 раз</strong>.',
        favDesc: 'Не подходит только ОООО (1 исход). Значит, благоприятных $16 - 1 = 15$ исходов.',
        totalDesc: 'При 4 бросках всего $2^4 = 16$ равновозможных исходов.',
        fav: 15, total: 16
      },
      {
        question: 'В случайном эксперименте симметричную монету бросают <strong>4 раза</strong>. Найдите вероятность того, что орёл выпадет <strong>ровно 3 раза</strong>.',
        favDesc: 'Единственная решка может оказаться на любом из 4 мест (РООО, ОРОО, ООРО, ОООР — всего 4 исхода).',
        totalDesc: 'При 4 бросках всего $2^4 = 16$ равновозможных исходов.',
        fav: 4, total: 16
      }
    ];

    // 3) Серия до 20 бросков монеты (тип РЕШУ ОГЭ №472221):
    // «Монету бросили n раз. Известно, что орёл выпал k раз. Найдите вероятность того, что при m-м броске выпала решка.»
    function genCoinSeriesTask() {
      const nOptions = [5, 8, 10, 16, 20]; // Все дают точные конечные десятичные дроби
      const n = pickRandom(nOptions);
      let k = 2 + Math.floor(Math.random() * (n - 3));
      if (k === n / 2) k = Math.max(1, k - 1); // Избегаем тривиального 0,5
      const mThrow = 2 + Math.floor(Math.random() * (n - 2)); // 2..n-1

      const knownHeads = Math.random() > 0.4;
      const askOpposite = Math.random() > 0.35; // Чаще спрашиваем противоположную сторону, как в №472221

      const knownName = knownHeads ? 'орёл' : 'решка';
      const knownVerb = knownHeads ? 'выпал' : 'выпала';
      const askHeads = askOpposite ? !knownHeads : knownHeads;
      const askName = askHeads ? 'орёл' : 'решка';
      const askVerb = askHeads ? 'выпал' : 'выпала';

      const fav = askOpposite ? (n - k) : k;
      const ans = fav / n;

      const ordMap = {
        2: 'втором', 3: 'третьем', 4: 'четвёртом', 5: 'пятом', 6: 'шестом',
        7: 'седьмом', 8: 'восьмом', 9: 'девятом', 10: 'десятом', 11: 'одиннадцатом',
        12: 'двенадцатом', 13: 'тринадцатом', 14: 'четырнадцатом', 15: 'пятнадцатом',
        16: 'шестнадцатом', 17: 'семнадцатом', 18: 'восемнадцатом', 19: 'девятнадцатом'
      };
      const mWord = ordMap[mThrow] || (mThrow + '-м');

      return {
        category: 'dice_coins',
        catName: 'Кости и монеты',
        questionHtml: `Монету бросили <strong>${n} раз</strong>. Известно, что ${knownName} ${knownVerb} <strong>${k} раз</strong>. Найдите вероятность того, что при ${mWord} по счёту броске ${askVerb} <strong>${askName}</strong>.`,
        answer: ans,
        displayAnswer: formatNum(ans),
        solutionSteps: [
          `Всего выполнено $n = ${n}$ бросков. Из них в $${k}$ случаях ${knownVerb} ${knownName}, значит в остальных $${n} - ${k} = ${n - k}$ случаях ${knownHeads ? 'выпала решка' : 'выпал орёл'}.`,
          `Все последовательности из ${n} бросков с таким количеством орлов и решек равновозможны. По симметрии номер броска значения не имеет.`,
          `Для ${mWord} (как и для любого другого) броска вероятность того, что ${askVerb} ${askName}: $P = ${fracHtml(fav, n)} = ${fav} : ${n} = \\mathbf{${formatNum(ans)}}$.`
        ],
        hint: `Не путайте с обычным 0,5! Мы уже знаем итог всех ${n} бросков: сколько всего было орлов и сколько решек.`
      };
    }

    const roll = Math.random();
    if (roll < 0.30) {
      // Серия бросков монеты до 20 раз (№472221)
      return genCoinSeriesTask();
    } else if (roll < 0.62) {
      // Монеты (2, 3, 4 броска)
      const c = pickRandom(coinTypes);
      const ans = c.fav / c.total;
      return {
        category: 'dice_coins',
        catName: 'Кости и монеты',
        questionHtml: c.question,
        answer: ans,
        displayAnswer: formatNum(ans),
        solutionSteps: [
          c.totalDesc,
          c.favDesc,
          `Находим вероятность по формуле $P = \\frac{m}{n} = ${fracHtml(c.fav, c.total)} = ${c.fav} : ${c.total} = \\mathbf{${formatNum(ans)}}$.`
        ],
        hint: 'Выпишите или подсчитайте все комбинации (орёл-решка) и разделите число подходящих на общее число исходов.'
      };
    } else {
      // Кубик (1, 2, 3, 4 броска)
      const d = pickRandom(diceTypes);
      const ans = d.favCount / d.total;
      const g = gcd(d.favCount, d.total);
      return {
        category: 'dice_coins',
        catName: 'Кости и монеты',
        questionHtml: d.question,
        answer: ans,
        displayAnswer: formatNum(ans),
        solutionSteps: [
          ...d.steps,
          `Находим вероятность: $P = \\frac{m}{n} = ${fracHtml(d.favCount, d.total)} = ${fracHtml(d.favCount / g, d.total / g)} = \\mathbf{${formatNum(ans)}}$.`
        ],
        hint: d.hint
      };
    }
  }

  function gcd(a, b) {
    a = Math.abs(a); b = Math.abs(b);
    while (b) { const t = b; b = a % b; a = t; }
    return a;
  }

  // Главный роутер генерации
  function generateTask(category = 'mixed_all') {
    switch (category) {
      case 'fipi_classic':
        return genClassicPies();
      case 'athletes_draw':
        return genAthletesDraw();
      case 'taxis_colors':
        return genTaxiCars();
      case 'exam_tickets':
        return genExamTickets();
      case 'quality_defect':
        return genQualityDefects();
      case 'dice_coins':
        return genDiceCoins();
      case 'mixed_all':
      default: {
        const gens = [genClassicPies, genAthletesDraw, genTaxiCars, genExamTickets, genQualityDefects, genDiceCoins];
        return pickRandom(gens)();
      }
    }
  }

  // Проверка ответа пользователя
  function checkAnswer(userRaw, correctAnswer) {
    if (userRaw === undefined || userRaw === null) return false;
    const normalized = String(userRaw).trim()
      .replace(/\s+/g, '')
      .replace(/−/g, '-')
      .replace(',', '.');
    const parsed = parseFloat(normalized);
    if (isNaN(parsed)) return false;
    return Math.abs(parsed - correctAnswer) < 0.0001;
  }

  return {
    generateTask,
    checkAnswer,
    formatNum,
    categories: [
      { id: 'mixed_all', title: 'Все прототипы' },
      { id: 'fipi_classic', title: 'Пирожки и тарелки' },
      { id: 'athletes_draw', title: 'Жеребьёвка участников' },
      { id: 'taxis_colors', title: 'Такси и машины' },
      { id: 'exam_tickets', title: 'Билеты на экзамене' },
      { id: 'quality_defect', title: 'Контроль качества' },
      { id: 'dice_coins', title: 'Кости и монеты' }
    ]
  };
}));
