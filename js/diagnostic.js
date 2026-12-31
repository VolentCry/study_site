(function () {
  'use strict';

  const TELEGRAM_USERNAME = 'teaking66';
  const BOT_USERNAME = 'screpishik_ege_bot';

  const TRACKS = {
    math_oge: {
      id: 'math_oge',
      badge: '9 класс • ОГЭ',
      title: 'Математика ОГЭ',
      shortTitle: 'Математика (ОГЭ 9 класс)',
      meta: '6 задач по ключевым заданиям первой части: №6, №7, №8, №9, №12 и №15.',
      questions: [
        {
          topic: 'Дроби и вычисления (ОГЭ №6)',
          prompt: 'Найдите значение выражения: \\(\\dfrac{3}{5} + 0{,}45\\)',
          hint: 'Ответ запишите в виде десятичной дроби.',
          answers: ['1.05', '1,05'],
          explanation: 'Переводим обыкновенную дробь в десятичную: 3/5 = 0,6, затем 0,6 + 0,45 = 1,05.',
          trainerUrl: 'math_moduls/oge_task_6_trainer.html',
          trainerLabel: 'Тренажёр ОГЭ №6'
        },
        {
          topic: 'Числовая прямая и корни (ОГЭ №7)',
          prompt: 'Какое целое число заключено между числами \\(\\sqrt{19}\\) и \\(\\sqrt{30}\\)?',
          hint: 'Введите одно целое число.',
          answers: ['5'],
          explanation: 'Между 19 и 30 лежит полный квадрат 25, значит между √19 и √30 находится √25 = 5.',
          trainerUrl: 'math_moduls/oge_task_7_trainer.html',
          trainerLabel: 'Тренажёр ОГЭ №7'
        },
        {
          topic: 'Свойства степеней (ОГЭ №8)',
          prompt: 'Найдите значение выражения: \\(\\dfrac{2^7 \\cdot 2^5}{2^9}\\)',
          hint: 'Введите число.',
          answers: ['8'],
          explanation: 'При умножении показатели складываются, при делении вычитаются: 2^(7 + 5 − 9) = 2³ = 8.',
          trainerUrl: 'math_moduls/oge_task_8_trainer.html',
          trainerLabel: 'Тренажёр ОГЭ №8'
        },
        {
          topic: 'Линейные уравнения (ОГЭ №9)',
          prompt: 'Решите уравнение: \\(4(x - 2) = 2x + 6\\)',
          hint: 'В ответ запишите корень уравнения.',
          answers: ['7'],
          explanation: 'Раскрываем скобки: 4x − 8 = 2x + 6 → переносим с изменением знака: 2x = 14 → x = 7.',
          trainerUrl: 'math_moduls/oge_task_9_trainer.html',
          trainerLabel: 'Тренажёр ОГЭ №9'
        },
        {
          topic: 'Проценты и расчёты (ОГЭ №12 / №14)',
          prompt: 'Товар стоил 1200 рублей. На распродаже цену снизили на 15%. Сколько рублей стал стоить товар?',
          hint: 'Введите число без единиц измерения.',
          answers: ['1020'],
          explanation: 'После скидки 15% остаётся 85% цены: 1200 · 0,85 = 1020 рублей.',
          trainerUrl: 'math_moduls/oge_task_12_trainer.html',
          trainerLabel: 'Тренажёр ОГЭ №12'
        },
        {
          topic: 'Геометрия: углы треугольника (ОГЭ №15)',
          prompt: 'В треугольнике \\(ABC\\) два угла равны \\(38^\\circ\\) и \\(74^\\circ\\). Найдите третий угол (в градусах).',
          hint: 'Введите число без знака градусов.',
          answers: ['68'],
          explanation: 'Сумма углов треугольника 180°: 180° − (38° + 74°) = 180° − 112° = 68°.',
          trainerUrl: 'math_moduls/oge_task_15_trainer.html',
          trainerLabel: 'Тренажёр ОГЭ №15'
        }
      ]
    },

    math_base: {
      id: 'math_base',
      badge: '5–8 класс • База',
      title: 'Математика 5–8 класс',
      shortTitle: 'Математика (5–8 класс)',
      meta: '6 задач: дроби, проценты, линейные уравнения, степени и базовая геометрия.',
      questions: [
        {
          topic: 'Обыкновенные дроби',
          prompt: 'Вычислите: \\(\\dfrac{2}{3} + \\dfrac{5}{6}\\). Ответ запишите в виде десятичной дроби.',
          hint: 'Например: 1,5',
          answers: ['1.5', '1,5', '3/2'],
          explanation: 'Приводим к общему знаменателю 6: 4/6 + 5/6 = 9/6 = 3/2 = 1,5.',
          trainerUrl: 'math_moduls/common_fraction_trainer.html',
          trainerLabel: 'Тренажёр обыкновенных дробей'
        },
        {
          topic: 'Десятичные дроби',
          prompt: 'Найдите значение выражения: \\(0{,}48 : 0{,}6 + 1{,}2\\)',
          hint: 'Введите число.',
          answers: ['2', '2.0', '2,0'],
          explanation: 'Сначала деление (сдвигаем запятую: 4,8 : 6 = 0,8), затем 0,8 + 1,2 = 2.',
          trainerUrl: 'math_moduls/decimal_fraction_trainer.html',
          trainerLabel: 'Тренажёр десятичных дробей'
        },
        {
          topic: 'Проценты',
          prompt: 'В классе 25 учеников, из них 12 — девочки. Сколько процентов класса составляют девочки?',
          hint: 'Введите число без знака %.',
          answers: ['48'],
          explanation: 'Доля девочек: 12 / 25 = 48 / 100 = 48%.',
          trainerUrl: 'math_moduls/oge_task_6_trainer.html',
          trainerLabel: 'Тренажёр вычислений'
        },
        {
          topic: 'Линейные уравнения',
          prompt: 'Решите уравнение: \\(5x - 7 = 2x + 8\\)',
          hint: 'Введите значение x.',
          answers: ['5'],
          explanation: 'Переносим слагаемые со сменой знака: 5x − 2x = 8 + 7 → 3x = 15 → x = 5.',
          trainerUrl: 'math_moduls/equations_trainer_easy.html',
          trainerLabel: 'Тренажёр уравнений'
        },
        {
          topic: 'Степени',
          prompt: 'Вычислите: \\((3^4)^2 : 3^6\\)',
          hint: 'Введите число.',
          answers: ['9'],
          explanation: 'При возведении степени в степень показатели перемножаются, при делении вычитаются: 3^(4·2 − 6) = 3² = 9.',
          trainerUrl: 'math_moduls/powers_trainer.html',
          trainerLabel: 'Тренажёр степеней'
        },
        {
          topic: 'Наглядная геометрия',
          prompt: 'Периметр прямоугольника равен 26 см, а одна из его сторон — 8 см. Найдите площадь прямоугольника (в \\(\\text{см}^2\\)).',
          hint: 'Введите число.',
          answers: ['40'],
          explanation: 'Полупериметр 26 : 2 = 13 см, вторая сторона 13 − 8 = 5 см, площадь 8 · 5 = 40 см².',
          trainerUrl: 'math_moduls/visual_geometry_5_trainer.html',
          trainerLabel: 'Тренажёр геометрии'
        }
      ]
    },

    inf_oge: {
      id: 'inf_oge',
      badge: '9 класс • ОГЭ',
      title: 'Информатика ОГЭ',
      shortTitle: 'Информатика (ОГЭ 9 класс)',
      meta: '6 задач по базовым номерам ОГЭ: №1, №3, №4, №5, №6 и №10.',
      questions: [
        {
          topic: 'Кодирование информации (ОГЭ №1)',
          prompt: 'В кодировке КОИ-8 каждый символ кодируется 8 битами. Ученик удалил из текста слово, а также ставшие лишними запятую и пробел (2 символа). Размер текста уменьшился на 9 байт. Из скольких букв состояло удалённое слово?',
          hint: 'Введите целое число.',
          answers: ['7'],
          explanation: '8 бит = 1 байт, значит удалено 9 символов. Вычитаем запятую и пробел (2 символа): 9 − 2 = 7 букв.',
          trainerUrl: 'inf_moduls/inf_oge_task_1_trainer.html',
          trainerLabel: 'Тренажёр ОГЭ №1'
        },
        {
          topic: 'Логические выражения (ОГЭ №3)',
          prompt: 'Найдите наименьшее целое число <code>x</code>, для которого истинно высказывание: <code>НЕ (x &lt; 6) И (x чётное)</code>.',
          hint: 'Введите одно целое число.',
          answers: ['6'],
          explanation: 'НЕ (x < 6) означает x ≥ 6 (включительно!). Наименьшее чётное число, удовлетворяющее x ≥ 6, — это 6.',
          trainerUrl: 'inf_moduls/inf_oge_task_3_trainer.html',
          trainerLabel: 'Тренажёр ОГЭ №3'
        },
        {
          topic: 'Кратчайший путь в графе (ОГЭ №4)',
          prompt: 'Между пунктами A, B, C, D проложены дороги длиной: A–B: 3, B–D: 6, A–C: 4, C–D: 3, B–C: 1. Найдите длину кратчайшего пути из A в D.',
          hint: 'Введите число.',
          answers: ['7'],
          explanation: 'Пути A–C–D (4 + 3 = 7) и A–B–C–D (3 + 1 + 3 = 7) дают минимальную длину 7 (через B–D длиннее: 3 + 6 = 9).',
          trainerUrl: 'inf_moduls/inf_oge_task_4_trainer.html',
          trainerLabel: 'Тренажёр ОГЭ №4'
        },
        {
          topic: 'Анализ алгоритма (ОГЭ №5)',
          prompt: 'У исполнителя две команды: 1) прибавь 3; 2) умножь на <code>b</code> (b ≥ 2). Программа <code>1211</code> переводит число 2 в число 26. Найдите <code>b</code>.',
          hint: 'Введите целое число.',
          answers: ['4'],
          explanation: 'По шагам: 2 → (+3) 5 → (·b) 5b → (+3, +3) 5b + 6 = 26 → 5b = 20 → b = 4.',
          trainerUrl: 'inf_moduls/inf_oge_task_5_trainer.html',
          trainerLabel: 'Тренажёр ОГЭ №5'
        },
        {
          topic: 'Программа с условием (ОГЭ №6)',
          prompt: 'Программа выводит <code>YES</code>, если <code>(s &gt; 5) ИЛИ (t &gt; 5)</code>, иначе <code>NO</code>. Проведено 4 запуска с парами <code>(s, t)</code>: <code>(6, 2)</code>, <code>(4, 5)</code>, <code>(5, 6)</code>, <code>(1, 1)</code>. Сколько раз вывелось <code>YES</code>?',
          hint: 'Введите количество запусков.',
          answers: ['2'],
          explanation: 'Для ИЛИ достаточно одного верного строгого неравенства (> 5): подходят (6, 2) и (5, 6) — итого 2 запуска.',
          trainerUrl: 'inf_moduls/inf_oge_task_6_trainer.html',
          trainerLabel: 'Тренажёр ОГЭ №6'
        },
        {
          topic: 'Системы счисления (ОГЭ №10)',
          prompt: 'Переведите двоичное число \\(10110_2\\) в десятичную систему счисления.',
          hint: 'Введите десятичное число.',
          answers: ['22'],
          explanation: 'Расписываем по степеням двойки: 1·16 + 0·8 + 1·4 + 1·2 + 0·1 = 22.',
          trainerUrl: 'inf_moduls/inf_oge_task_10_trainer.html',
          trainerLabel: 'Тренажёр ОГЭ №10'
        }
      ]
    },

    phys_oge: {
      id: 'phys_oge',
      badge: '9 класс • ОГЭ',
      title: 'Физика ОГЭ',
      shortTitle: 'Физика (ОГЭ 9 класс)',
      meta: '6 задач по основным номерам ОГЭ: №6, №7, №8, №9, №10 и №11.',
      questions: [
        {
          topic: 'Механика: ускорение (ОГЭ №6)',
          prompt: 'Тело начинает движение из состояния покоя и за 4 с проходит путь 32 м с постоянным ускорением. Найдите ускорение тела (в \\(\\text{м/с}^2\\)).',
          hint: 'Введите число без единиц измерения.',
          answers: ['4'],
          explanation: 'Из S = a·t² / 2 выражаем a = 2S / t² = (2 · 32) / 16 = 4 м/с².',
          trainerUrl: 'pages/physics/oge_task_6_trainer.html',
          trainerLabel: 'Тренажёр ОГЭ №6'
        },
        {
          topic: 'Кинетическая энергия (ОГЭ №7)',
          prompt: 'Тело массой 2 кг движется со скоростью 5 м/с. Чему равна кинетическая энергия тела (в Дж)?',
          hint: 'Введите число без единиц измерения.',
          answers: ['25'],
          explanation: 'По формуле E = m·v² / 2 = (2 · 5²) / 2 = 25 Дж.',
          trainerUrl: 'pages/physics/oge_task_7_trainer.html',
          trainerLabel: 'Тренажёр ОГЭ №7'
        },
        {
          topic: 'Тепловые явления: плавление (ОГЭ №8)',
          prompt: 'Какое количество теплоты (в кДж) необходимо для плавления 0,5 кг льда при температуре \\(0^\\circ\\text{C}\\)? Удельная теплота плавления льда \\(\\lambda = 3{,}3 \\cdot 10^5\\text{ Дж/кг}\\).',
          hint: 'Обратите внимание: ответ запишите в кДж.',
          answers: ['165'],
          explanation: 'Q = λ·m = 330 000 · 0,5 = 165 000 Дж; переводим в кДж (÷ 1000) → 165 кДж.',
          trainerUrl: 'pages/physics/oge_task_8_trainer.html',
          trainerLabel: 'Тренажёр ОГЭ №8'
        },
        {
          topic: 'Электрические цепи (ОГЭ №9)',
          prompt: 'Два резистора сопротивлением 6 Ом и 12 Ом соединены параллельно. Найдите общее сопротивление участка цепи (в Ом).',
          hint: 'Введите число без единиц измерения.',
          answers: ['4'],
          explanation: 'При параллельном соединении R = (R₁·R₂) / (R₁ + R₂) = (6 · 12) / (6 + 12) = 72 / 18 = 4 Ом.',
          trainerUrl: 'pages/physics/oge_task_9_trainer.html',
          trainerLabel: 'Тренажёр ОГЭ №9'
        },
        {
          topic: 'Оптика: тонкая линза (ОГЭ №10)',
          prompt: 'Предмет находится на расстоянии 30 см от собирающей линзы с фокусным расстоянием 15 см. На каком расстоянии от линзы (в см) получится его действительное изображение?',
          hint: 'Введите число в см.',
          answers: ['30'],
          explanation: 'По формуле тонкой линзы 1/f = 1/F − 1/d = 1/15 − 1/30 = 1/30 → f = 30 см (предмет в двойном фокусе 2F).',
          trainerUrl: 'pages/physics/oge_task_10_trainer.html',
          trainerLabel: 'Тренажёр ОГЭ №10'
        },
        {
          topic: 'Ядерная физика (ОГЭ №11)',
          prompt: 'Сколько нейтронов содержится в ядре атома углерода \\(^{14}_{6}\\text{C}\\)?',
          hint: 'Введите целое число.',
          answers: ['8'],
          explanation: 'Число нейтронов N = A − Z (массовое число минус зарядовое): 14 − 6 = 8.',
          trainerUrl: 'pages/physics/oge_task_11_trainer.html',
          trainerLabel: 'Тренажёр ОГЭ №11'
        }
      ]
    },

    physics: {
      id: 'physics',
      badge: '7–8 класс',
      title: 'Физика 7–8 класс',
      shortTitle: 'Физика (7–8 класс)',
      meta: '6 базовых задач: движение, плотность, давление, мощность, теплота и закон Ома.',
      questions: [
        {
          topic: 'Механическое движение',
          prompt: 'Велосипедист ехал 20 минут со скоростью 18 км/ч. Какое расстояние (в километрах) он проехал?',
          hint: 'Введите число без единиц измерения.',
          answers: ['6'],
          explanation: 'Переводим минуты в часы: 20 мин = 1/3 ч. Путь S = v · t = 18 · (1/3) = 6 км.',
          trainerUrl: 'pages/physics/tasks/index.html',
          trainerLabel: 'Задачник по физике'
        },
        {
          topic: 'Плотность вещества',
          prompt: 'Масса стального бруска объёмом \\(50\\text{ см}^3\\) равна 390 г. Чему равна плотность стали в \\(\\text{г/см}^3\\)?',
          hint: 'Введите десятичную дробь (например: 7,8).',
          answers: ['7.8', '7,8'],
          explanation: 'Плотность ρ = m / V = 390 / 50 = 7,8 г/см³.',
          trainerUrl: 'pages/physics/tasks/index.html',
          trainerLabel: 'Задачник по физике'
        },
        {
          topic: 'Сила и давление',
          prompt: 'На площадь \\(2\\text{ м}^2\\) действует сила 600 Н перпендикулярно поверхности. Найдите давление (в Па).',
          hint: 'Введите число.',
          answers: ['300'],
          explanation: 'Давление p = F / S = 600 / 2 = 300 Па.',
          trainerUrl: 'pages/physics/tasks/index.html',
          trainerLabel: 'Задачник по физике'
        },
        {
          topic: 'Работа и мощность',
          prompt: 'Двигатель за 5 секунд совершил работу 1500 Дж. Чему равна его мощность (в Вт)?',
          hint: 'Введите число.',
          answers: ['300'],
          explanation: 'Мощность P = A / t = 1500 / 5 = 300 Вт.',
          trainerUrl: 'pages/physics/tasks/index.html',
          trainerLabel: 'Задачник по физике'
        },
        {
          topic: 'Тепловые явления',
          prompt: 'Какое количество теплоты (в кДж) нужно для нагревания 2 кг воды на \\(10^\\circ\\text{C}\\)? Удельная теплоёмкость воды \\(c = 4200\\text{ Дж/(кг}\\cdot{}^\\circ\\text{C)}\\).',
          hint: 'Обратите внимание: ответ в кДж.',
          answers: ['84'],
          explanation: 'Q = c·m·Δt = 4200 · 2 · 10 = 84 000 Дж; переводим в кДж (÷ 1000) → 84 кДж.',
          trainerUrl: 'pages/physics/tasks/index.html',
          trainerLabel: 'Задачник по физике'
        },
        {
          topic: 'Электричество: закон Ома',
          prompt: 'Сила тока в резисторе сопротивлением 12 Ом равна 0,5 А. Найдите напряжение на резисторе (в В).',
          hint: 'Введите число.',
          answers: ['6'],
          explanation: 'По закону Ома U = I · R = 0,5 · 12 = 6 В.',
          trainerUrl: 'pages/physics/tasks/index.html',
          trainerLabel: 'Задачник по физике'
        }
      ]
    }
  };

  let activeTrackId = 'math_oge';
  let currentIndex = 0;
  let userAnswers = [];
  let lastResultPayload = null;
  let leadSubmittedForCurrentRun = false;

  const trackGrid = document.getElementById('diag-track-grid');
  const quizView = document.getElementById('diag-quiz-view');
  const resultView = document.getElementById('diag-result-view');

  if (!trackGrid || !quizView || !resultView) return;

  const progressText = document.getElementById('diag-progress-text');
  const trackLabelEl = document.getElementById('diag-track-label');
  const progressFill = document.getElementById('diag-progress-fill');
  const topicChip = document.getElementById('diag-topic-chip');
  const questionText = document.getElementById('diag-question-text');
  const hintEl = document.getElementById('diag-hint');
  const inputEl = document.getElementById('diag-answer-input');
  const prevBtn = document.getElementById('diag-prev-btn');
  const nextBtn = document.getElementById('diag-next-btn');

  const scoreNumEl = document.getElementById('diag-score-num');
  const scoreSummaryEl = document.getElementById('diag-score-summary');
  const breakdownListEl = document.getElementById('diag-breakdown-list');
  const tgSendBtn = document.getElementById('diag-tg-send-btn');
  const tgBotBtn = document.getElementById('diag-bot-btn');
  const restartBtn = document.getElementById('diag-restart-btn');
  const leadForm = document.getElementById('diag-lead-form');
  const leadNameEl = document.getElementById('diag-lead-name');
  const leadContactEl = document.getElementById('diag-lead-contact');
  const leadGradeEl = document.getElementById('diag-lead-grade');
  const leadTimeEl = document.getElementById('diag-lead-time');
  const leadCommentEl = document.getElementById('diag-lead-comment');
  const leadHpEl = document.getElementById('diag-lead-hp');
  const leadSubmitBtn = document.getElementById('diag-lead-submit-btn');
  const leadFeedbackEl = document.getElementById('diag-lead-feedback');

  function normalizeAnswer(raw) {
    return String(raw || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '')
      .replace(/,/g, '.');
  }

  function isCorrect(userRaw, acceptedList) {
    const normUser = normalizeAnswer(userRaw);
    if (!normUser) return false;

    const userNum = Number(normUser);
    const hasUserNum = normUser !== '' && Number.isFinite(userNum);

    return acceptedList.some((acc) => {
      const normAcc = normalizeAnswer(acc);
      if (normUser === normAcc) return true;
      const accNum = Number(normAcc);
      if (hasUserNum && Number.isFinite(accNum)) {
        return Math.abs(userNum - accNum) < 1e-9;
      }
      return false;
    });
  }

  const TRACK_ORDER = ['math_oge', 'inf_oge', 'phys_oge', 'math_base', 'physics'];
  function renderTrackCards() {
    trackGrid.innerHTML = '';
    TRACK_ORDER.map(id => TRACKS[id]).filter(Boolean).forEach((track) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'diag-track-card' + (track.id === activeTrackId ? ' is-selected' : '');
      btn.dataset.track = track.id;
      btn.innerHTML =
        '<span class="diag-track-badge">' + track.badge + '</span>' +
        '<span class="diag-track-title">' + track.title + '</span>' +
        '<span class="diag-track-meta">' + track.meta + '</span>';
      btn.addEventListener('click', () => startTrack(track.id));
      trackGrid.appendChild(btn);
    });
  }

  function resetLeadFormState() {
    leadSubmittedForCurrentRun = false;
    if (leadSubmitBtn) {
      leadSubmitBtn.disabled = false;
      const span = leadSubmitBtn.querySelector('span');
      if (span) span.textContent = 'Сохранить заявку на разбор';
    }
    if (leadFeedbackEl) {
      leadFeedbackEl.classList.add('hidden');
      leadFeedbackEl.classList.remove('is-ok', 'is-err');
      leadFeedbackEl.textContent = '';
    }
  }

  function startTrack(trackId) {
    if (!TRACKS[trackId]) trackId = 'math_oge';
    activeTrackId = trackId;
    currentIndex = 0;
    userAnswers = new Array(TRACKS[trackId].questions.length).fill('');
    lastResultPayload = null;
    resetLeadFormState();

    // Update URL query gently without reload
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('track', trackId);
      window.history.replaceState({}, '', url.toString());
    } catch (e) {}

    renderTrackCards();
    resultView.classList.add('hidden');
    quizView.classList.remove('hidden');
    renderQuestion();
  }

  function renderQuestion() {
    const track = TRACKS[activeTrackId];
    const total = track.questions.length;
    const q = track.questions[currentIndex];

    trackLabelEl.textContent = track.shortTitle;
    progressText.textContent = 'Задача ' + (currentIndex + 1) + ' из ' + total;
    progressFill.style.width = Math.round(((currentIndex + 1) / total) * 100) + '%';

    topicChip.textContent = q.topic;
    questionText.innerHTML = q.prompt;
    if (typeof window.renderMathInElement === 'function') {
      window.renderMathInElement(questionText, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '\\(', right: '\\)', display: false }
        ],
        throwOnError: false
      });
    }
    hintEl.textContent = q.hint;

    inputEl.value = userAnswers[currentIndex] || '';
    inputEl.focus({ preventScroll: true });

    prevBtn.disabled = currentIndex === 0;
    nextBtn.textContent = currentIndex === total - 1 ? 'Завершить и посмотреть результат →' : 'Следующая задача →';
  }

  function saveCurrentInput() {
    userAnswers[currentIndex] = inputEl.value;
  }

  function showResults() {
    const track = TRACKS[activeTrackId];
    const total = track.questions.length;

    let correctCount = 0;
    const strengths = [];
    const gaps = [];
    const detailedAnswers = [];

    breakdownListEl.innerHTML = '';

    track.questions.forEach((q, idx) => {
      const given = (userAnswers[idx] || '').trim();
      const ok = isCorrect(given, q.answers);
      if (ok) {
        correctCount += 1;
        strengths.push(q.topic);
      } else {
        gaps.push(q.topic);
      }
      detailedAnswers.push({
        topic: q.topic,
        given: given,
        expected: q.answers[0] || '',
        correct: ok
      });

      const item = document.createElement('div');
      item.className = 'diag-breakdown-item ' + (ok ? 'is-ok' : 'is-gap');

      const mainDiv = document.createElement('div');
      mainDiv.className = 'diag-item-main';

      const titleEl = document.createElement('div');
      titleEl.className = 'diag-item-title';
      titleEl.textContent = (idx + 1) + '. ' + q.topic;

      const subEl = document.createElement('div');
      subEl.className = 'diag-item-sub';
      subEl.textContent = ok
        ? 'Ваш ответ: ' + given + ' — верно'
        : (given ? 'Ваш ответ: ' + given + ' (верный: ' + q.answers[0] + ')' : 'Без ответа (верный: ' + q.answers[0] + ')');

      mainDiv.appendChild(titleEl);
      mainDiv.appendChild(subEl);

      if (!ok && q.explanation) {
        const expEl = document.createElement('div');
        expEl.className = 'diag-item-sub';
        expEl.style.marginTop = '4px';
        expEl.style.opacity = '0.92';
        expEl.textContent = 'Разбор: ' + q.explanation;
        mainDiv.appendChild(expEl);
      }

      const rightDiv = document.createElement('div');
      rightDiv.style.display = 'flex';
      rightDiv.style.alignItems = 'center';
      rightDiv.style.gap = '0.75rem';
      rightDiv.style.flexWrap = 'wrap';

      const pill = document.createElement('span');
      pill.className = 'diag-status-pill ' + (ok ? 'is-ok' : 'is-gap');
      pill.textContent = ok ? 'Уверенно' : 'Пробел';
      rightDiv.appendChild(pill);

      if (!ok && q.trainerUrl) {
        const link = document.createElement('a');
        link.href = q.trainerUrl;
        link.className = 'diag-trainer-link';
        link.textContent = q.trainerLabel + ' →';
        rightDiv.appendChild(link);
      }

      item.appendChild(mainDiv);
      item.appendChild(rightDiv);
      breakdownListEl.appendChild(item);
    });

    scoreNumEl.textContent = correctCount + ' / ' + total;
    const firstGapQuestion = track.questions.find((q, idx) => !isCorrect((userAnswers[idx] || '').trim(), q.answers));
    if (correctCount === total) {
      scoreSummaryEl.textContent = 'Базовые прототипы пройдены без ошибок (' + total + ' из ' + total + '). Следующий шаг — закрепить скорость в марафоне и переходить к заданиям повышенной сложности.';
    } else if (correctCount >= Math.ceil(total * 0.6)) {
      const stepHint = firstGapQuestion
        ? ' Первый шаг: откройте «' + firstGapQuestion.trainerLabel + '» (' + firstGapQuestion.topic + ') и решите 5 задач подряд без подсказок.'
        : '';
      scoreSummaryEl.textContent = 'Уверенно решены ' + correctCount + ' из ' + total + ' задач; пробелы обнаружены в ' + gaps.length + ' темах.' + stepHint;
    } else {
      const stepHint = firstGapQuestion
        ? ' Не пытайтесь закрыть всё сразу — начните с одной темы: откройте «' + firstGapQuestion.trainerLabel + '» (' + firstGapQuestion.topic + ') и доведите серию до 5 верных ответов подряд.'
        : '';
      scoreSummaryEl.textContent = 'Решено ' + correctCount + ' из ' + total + ' — сейчас основные потери баллов в базовых темах (' + gaps.length + ' из ' + total + ').' + stepHint;
    }

    const messageLines = [
      'Привет! Прошёл(а) экспресс-диагностику на сайте НЕШкола.',
      'Направление: ' + track.shortTitle,
      'Результат: ' + correctCount + ' из ' + total,
      'Уверенно: ' + (strengths.length ? strengths.join(', ') : 'пока нужна базовая опора'),
      'Есть пробелы: ' + (gaps.length ? gaps.join(', ') : 'ошибок нет, хочу двигаться дальше'),
      'Хочу записаться на бесплатный разбор ошибок и пробный урок.'
    ];
    const messageText = messageLines.join('\n');

    tgSendBtn.href = 'https://t.me/' + TELEGRAM_USERNAME + '?text=' + encodeURIComponent(messageText);
    if (tgBotBtn) {
      tgBotBtn.href = 'https://t.me/' + BOT_USERNAME + '?start=diag_' + encodeURIComponent(track.id);
    }

    lastResultPayload = {
      trackId: track.id,
      trackTitle: track.shortTitle,
      correctCount: correctCount,
      totalCount: total,
      strengths: strengths,
      gaps: gaps,
      answers: detailedAnswers
    };
    resetLeadFormState();

    quizView.classList.add('hidden');
    resultView.classList.remove('hidden');
    resultView.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function showLeadFeedback(msg, isOk) {
    if (!leadFeedbackEl) return;
    leadFeedbackEl.textContent = msg;
    leadFeedbackEl.classList.remove('hidden', 'is-ok', 'is-err');
    leadFeedbackEl.classList.add(isOk ? 'is-ok' : 'is-err');
  }

  if (leadForm) {
    leadForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (leadSubmittedForCurrentRun) {
        showLeadFeedback('Заявка по этому результату уже сохранена. Преподаватель скоро свяжется с вами.', true);
        return;
      }

      const contact = (leadContactEl ? leadContactEl.value : '').trim();
      if (contact.length < 3) {
        showLeadFeedback('Укажите Telegram (@username) или номер телефона для связи.', false);
        if (leadContactEl) leadContactEl.focus();
        return;
      }

      const payload = Object.assign({}, lastResultPayload || {}, {
        studentName: (leadNameEl ? leadNameEl.value : '').trim(),
        contact: contact,
        studentGrade: (leadGradeEl ? leadGradeEl.value : '').trim(),
        preferredTime: (leadTimeEl ? leadTimeEl.value : '').trim(),
        comment: (leadCommentEl ? leadCommentEl.value : '').trim(),
        website: (leadHpEl ? leadHpEl.value : '').trim()
      });

      if (leadSubmitBtn) {
        leadSubmitBtn.disabled = true;
        const span = leadSubmitBtn.querySelector('span');
        if (span) span.textContent = 'Отправка...';
      }

      try {
        const res = await fetch('/api/diagnostic/leads', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Не удалось сохранить заявку. Попробуйте ещё раз.');
        }

        leadSubmittedForCurrentRun = true;
        if (leadSubmitBtn) {
          const span = leadSubmitBtn.querySelector('span');
          if (span) span.textContent = 'Заявка сохранена ✓';
        }
        const leadRef = data.leadId ? ' №' + data.leadId : '';
        showLeadFeedback(
          'Заявка' + leadRef + ' сохранена! Преподаватель уже видит ваш разбор и свяжется с вами.',
          true
        );
      } catch (err) {
        if (leadSubmitBtn) {
          leadSubmitBtn.disabled = false;
          const span = leadSubmitBtn.querySelector('span');
          if (span) span.textContent = 'Сохранить заявку на разбор';
        }
        showLeadFeedback(err && err.message ? err.message : 'Ошибка сети. Попробуйте позже или напишите в Telegram.', false);
      }
    });
  }

  prevBtn.addEventListener('click', () => {
    if (currentIndex > 0) {
      saveCurrentInput();
      currentIndex -= 1;
      renderQuestion();
    }
  });

  nextBtn.addEventListener('click', () => {
    saveCurrentInput();
    const total = TRACKS[activeTrackId].questions.length;
    if (currentIndex < total - 1) {
      currentIndex += 1;
      renderQuestion();
    } else {
      showResults();
    }
  });

  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      nextBtn.click();
    }
  });

  restartBtn.addEventListener('click', () => {
    startTrack(activeTrackId);
  });

  // Read initial track from URL (?track=...)
  let initialTrack = 'math_oge';
  try {
    const params = new URLSearchParams(window.location.search);
    const paramTrack = params.get('track');
    if (paramTrack && TRACKS[paramTrack]) {
      initialTrack = paramTrack;
    }
  } catch (e) {}

  startTrack(initialTrack);
})();
