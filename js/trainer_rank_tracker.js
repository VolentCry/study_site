/**
 * Система учёта серий и званий в тренажёрах (Study Site Trainer Records)
 * Отслеживает непрерывные серии правильных ответов (streak),
 * присваивает и сохраняет максимальные звания по каждому тренажёру.
 */

(function (root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.TrainerTracker = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    const STORAGE_KEY = 'studyTrainerRecords';
    const METRICS_STORAGE_KEY = 'studyMetrics';

    // Конфигурация всех тренажёров платформы
    const TRAINERS = [
        {
            id: 'fsu_trainer',
            name: 'Формулы сокращённого умножения (ФСУ)',
            shortName: 'ФСУ 7 класс',
            subject: 'Математика',
            category: 'Алгебра',
            classNum: '7 класс',
            url: '../math_moduls/fsu_trainer.html',
            profileUrl: 'math_moduls/fsu_trainer.html',
            icon: '📐',
            description: 'Квадрат суммы, квадрат разности, разность квадратов, раскрытие скобок и быстрые вычисления с помощью формул сокращённого умножения.',
            rankTiers: [
                { min: 50, title: 'Архимаг тождеств 👑' },
                { min: 35, title: 'Сенсей алгебры 🧙' },
                { min: 20, title: 'Мастер ФСУ 💎' },
                { min: 12, title: 'Знаток формул 🥇' },
                { min: 6,  title: 'Юный алгебраист 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'monomials',
            name: 'Одночлены (7 класс)',
            shortName: 'Одночлены',
            subject: 'Математика',
            category: 'Алгебра',
            classNum: '7 класс',
            url: '../math_moduls/monomials_trainer.html',
            profileUrl: 'math_moduls/monomials_trainer.html',
            icon: '📐',
            description: 'Сложение, вычитание, умножение, деление и возведение одночленов в степень.',
            rankTiers: [
                { min: 30, title: 'Архимаг одночленов 👑' },
                { min: 20, title: 'Мастер тождеств 🧙' },
                { min: 14, title: 'Эксперт алгебры 💎' },
                { min: 8,  title: 'Знаток одночленов 🥇' },
                { min: 4,  title: 'Практик 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'polynomials',
            name: 'Многочлены (7 класс)',
            shortName: 'Многочлены',
            subject: 'Математика',
            category: 'Алгебра',
            classNum: '7 класс',
            url: '../math_moduls/polynomials_trainer.html',
            profileUrl: 'math_moduls/polynomials_trainer.html',
            icon: '📜',
            description: 'Приведение подобных, сложение, вычитание, умножение многочленов и вынесение общего множителя.',
            rankTiers: [
                { min: 30, title: 'Архимаг многочленов 👑' },
                { min: 20, title: 'Повелитель полиномов 🧙' },
                { min: 14, title: 'Мастер тождеств 💎' },
                { min: 8,  title: 'Знаток многочленов 🥇' },
                { min: 4,  title: 'Практик 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'trig_10_11_trainer',
            name: 'Тригонометрия: окружность, значения и формулы (10–11 кл.)',
            shortName: 'Тригонометрия 10–11',
            subject: 'Математика',
            category: 'Тригонометрия',
            classNum: '10–11 класс',
            url: '../math_moduls/trig_10_11_trainer.html',
            profileUrl: 'math_moduls/trig_10_11_trainer.html',
            icon: '◔',
            description: 'Градусы ↔ радианы, табличные значения с SVG-окружностью, знаки по четвертям, основное тождество, формулы приведения и 2α.',
            rankTiers: [
                { min: 30, title: 'Мастер окружности 👑' },
                { min: 20, title: 'Эксперт синусов 💎' },
                { min: 10, title: 'Знаток тригонометрии 🥇' },
                { min: 4,  title: 'Практик 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'log_exp_10_11_trainer',
            name: 'Логарифмы и показательные уравнения (10–11 кл.)',
            shortName: 'Логарифмы 10–11',
            subject: 'Математика',
            category: 'Алгебра',
            classNum: '10–11 класс',
            url: '../math_moduls/log_exp_10_11_trainer.html',
            profileUrl: 'math_moduls/log_exp_10_11_trainer.html',
            icon: '㏒',
            description: 'Вычисление logₐb, сумма и разность логарифмов, показательные уравнения.',
            rankTiers: [
                { min: 25, title: 'Мастер логарифмов 👑' },
                { min: 14, title: 'Знаток степеней 💎' },
                { min: 6,  title: 'Практик 🥇' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'derivative_10_11_trainer',
            name: 'Производная, касательная и экстремумы (10–11 кл.)',
            shortName: 'Производная 10–11',
            subject: 'Математика',
            category: 'Алгебра',
            classNum: '10–11 класс',
            url: '../math_moduls/derivative_10_11_trainer.html',
            profileUrl: 'math_moduls/derivative_10_11_trainer.html',
            icon: "f'",
            description: 'Значение f\'(x₀), угловой коэффициент касательной и точки минимума/максимума.',
            rankTiers: [
                { min: 25, title: 'Магистр анализа 👑' },
                { min: 14, title: 'Исследователь 💎' },
                { min: 6,  title: 'Практик 🥇' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'stereometry_10_11_trainer',
            name: 'Стереометрия: призмы, пирамиды, шар (10–11 кл.)',
            shortName: 'Стереометрия 10–11',
            subject: 'Математика',
            category: 'Геометрия',
            classNum: '10–11 класс',
            url: '../math_moduls/stereometry_10_11_trainer.html',
            profileUrl: 'math_moduls/stereometry_10_11_trainer.html',
            icon: '◰',
            description: 'Объёмы и площади поверхностей куба, пирамиды, конуса и шара.',
            rankTiers: [
                { min: 25, title: 'Архитектор 3D 👑' },
                { min: 14, title: 'Мастер объёмов 💎' },
                { min: 6,  title: 'Практик 🥇' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'inf_oge_task_14',
            name: 'ОГЭ Информатика · Задание №14 (Электронные таблицы)',
            shortName: 'ОГЭ Инф. №14',
            subject: 'Информатика',
            category: 'ОГЭ',
            classNum: '9 класс',
            url: '../inf_moduls/inf_oge_task_14_trainer.html',
            profileUrl: 'inf_moduls/inf_oge_task_14_trainer.html',
            icon: '📊',
            description: 'Формулы электронных таблиц: СУММ, СЧЁТЕСЛИ, МАКС и МИН по диапазонам ячеек.',
            rankTiers: [
                { min: 25, title: 'Мастер таблиц 👑' },
                { min: 14, title: 'Аналитик данных 💎' },
                { min: 6,  title: 'Практик 🥇' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'phys_oge_calc',
            name: 'ОГЭ Физика · Расчётные задачи (Часть 1)',
            shortName: 'Физика · Расчёты',
            subject: 'Физика',
            category: 'ОГЭ',
            classNum: '9 класс',
            url: '../pages/physics/oge_calc_trainer.html',
            profileUrl: 'pages/physics/oge_calc_trainer.html',
            icon: '🧮',
            description: 'Расчётные задачи по механике, теплоте, электричеству и оптике с разбором «Дано → СИ → Формула → Ответ».',
            rankTiers: [
                { min: 25, title: 'Инженер-физик 👑' },
                { min: 14, title: 'Эксперт формул 💎' },
                { min: 6,  title: 'Практик 🥇' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'coord_plane_6_trainer',
            name: 'Координатная плоскость (6 класс)',
            shortName: 'Координаты 6 кл.',
            subject: 'Математика',
            category: 'Геометрия',
            classNum: '6 класс',
            url: '../math_moduls/coord_plane_6_trainer.html',
            profileUrl: 'math_moduls/coord_plane_6_trainer.html',
            icon: '🧭',
            description: 'Абсцисса и ордината точки, четверти, симметрия относительно осей Ox/Oy, расстояния и площади.',
            rankTiers: [
                { min: 25, title: 'Картограф 👑' },
                { min: 15, title: 'Навигатор осей 💎' },
                { min: 8,  title: 'Знаток координат 🥇' },
                { min: 4,  title: 'Практик 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'brackets_like_terms_6_trainer',
            name: 'Раскрытие скобок и подобные слагаемые (6 класс)',
            shortName: 'Скобки и подобные',
            subject: 'Математика',
            category: 'Алгебра',
            classNum: '6 класс',
            url: '../math_moduls/brackets_like_terms_6_trainer.html',
            profileUrl: 'math_moduls/brackets_like_terms_6_trainer.html',
            icon: '()',
            description: 'Распределительный закон со знаками, приведение подобных слагаемых и упрощение выражений.',
            rankTiers: [
                { min: 25, title: 'Мастер скобок 👑' },
                { min: 15, title: 'Эксперт упрощения 💎' },
                { min: 8,  title: 'Знаток знаков 🥇' },
                { min: 4,  title: 'Практик 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'mental_math_1_3_trainer',
            name: 'Счёт, задачи и периметр (1–3 класс)',
            shortName: 'Счёт и задачи 1–3 кл.',
            subject: 'Математика',
            category: 'Арифметика',
            classNum: '1–3 класс',
            url: '../math_moduls/mental_math_1_3_trainer.html',
            profileUrl: 'math_moduls/mental_math_1_3_trainer.html',
            icon: '🧮',
            description: 'Счёт через десяток, простые задачи на стоимость и движение, периметр и площадь прямоугольника.',
            rankTiers: [
                { min: 25, title: 'Чемпион счёта 👑' },
                { min: 15, title: 'Мастер задач 💎' },
                { min: 8,  title: 'Отличник 🥇' },
                { min: 4,  title: 'Практик 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'oge_task_24',
            name: 'ОГЭ №24: Доказательства по геометрии',
            shortName: 'ОГЭ №24',
            subject: 'Математика',
            category: 'Геометрия',
            classNum: '9 класс',
            url: '../math_moduls/oge_task_24_trainer.html',
            profileUrl: 'math_moduls/oge_task_24_trainer.html',
            icon: '📜',
            description: 'Ключевые шаги доказательств по планиметрии (Часть 2, 2 балла).',
            rankTiers: [
                { min: 20, title: 'Мастер доказательств 👑' },
                { min: 12, title: 'Геометр-аналитик 💎' },
                { min: 6,  title: 'Знаток теорем 🥇' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'oge_task_25',
            name: 'ОГЭ №25: Сложная планиметрия',
            shortName: 'ОГЭ №25',
            subject: 'Математика',
            category: 'Геометрия',
            classNum: '9 класс',
            url: '../math_moduls/oge_task_25_trainer.html',
            profileUrl: 'math_moduls/oge_task_25_trainer.html',
            icon: '🏆',
            description: 'Опорные конструкции Части 2: метод площадей, подобие в трапеции, вписанная окружность.',
            rankTiers: [
                { min: 20, title: 'Олимпиадник ОГЭ 👑' },
                { min: 12, title: 'Эксперт планиметрии 💎' },
                { min: 6,  title: 'Исследователь 🥇' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'alchemy_fractions_trainer',
            name: 'Алхимия дробей (5 класс)',
            shortName: 'Алхимия дробей',
            subject: 'Математика',
            category: 'Арифметика',
            classNum: '5 класс',
            url: '../math_moduls/alchemy_fractions_trainer.html',
            profileUrl: 'math_moduls/alchemy_fractions_trainer.html',
            icon: '⚗️',
            description: 'Игровое преобразование и сокращение дробей, выделение целой части и приведение к общему знаменателю.',
            rankTiers: [
                { min: 30, title: 'Верховный алхимик 👑' },
                { min: 20, title: 'Мастер зелий 🧙' },
                { min: 14, title: 'Знаток дробей 💎' },
                { min: 8,  title: 'Практик 🥇' },
                { min: 4,  title: 'Ученик 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'negatives_6_trainer',
            name: 'Отрицательные числа, модуль и скобки (6 класс)',
            shortName: 'Отриц. числа 6 кл.',
            subject: 'Математика',
            category: 'Арифметика',
            classNum: '6 класс',
            url: '../math_moduls/negatives_6_trainer.html',
            profileUrl: 'math_moduls/negatives_6_trainer.html',
            icon: '±',
            description: 'Сложение, вычитание, умножение и деление отрицательных чисел, модуль |a|, уравнения с модулем и раскрытие скобок со знаками.',
            rankTiers: [
                { min: 30, title: 'Мастер знаков 👑' },
                { min: 20, title: 'Повелитель модуля 🧙' },
                { min: 14, title: 'Эксперт счёта 💎' },
                { min: 8,  title: 'Знаток минусов 🥇' },
                { min: 4,  title: 'Практик 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'proportions_6_trainer',
            name: 'Пропорции и проценты (6 класс)',
            shortName: 'Пропорции 6 кл.',
            subject: 'Математика',
            category: 'Арифметика',
            classNum: '6 класс',
            url: '../math_moduls/proportions_6_trainer.html',
            profileUrl: 'math_moduls/proportions_6_trainer.html',
            icon: '%',
            description: 'Решение пропорций крест-накрест, процент от числа, нахождение целого по проценту и задачи на скидки и надбавки.',
            rankTiers: [
                { min: 30, title: 'Мастер пропорций 👑' },
                { min: 20, title: 'Эксперт процентов 🧙' },
                { min: 14, title: 'Финансист 6 класса 💎' },
                { min: 8,  title: 'Знаток отношений 🥇' },
                { min: 4,  title: 'Практик 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'vieta_trainer',
            name: 'Теорема Виета и квадратный трёхчлен (8 класс)',
            shortName: 'Теорема Виета',
            subject: 'Математика',
            category: 'Алгебра',
            classNum: '8 класс',
            url: '../math_moduls/vieta_trainer.html',
            profileUrl: 'math_moduls/vieta_trainer.html',
            icon: '𝑥',
            description: 'Сумма и произведение корней, восстановление коэффициентов p и q, поиск второго корня и параметра, симметричные выражения и разложение квадратного трёхчлена.',
            rankTiers: [
                { min: 30, title: 'Мастер Виета 👑' },
                { min: 20, title: 'Алгебраист-стратег 🧙' },
                { min: 14, title: 'Эксперт корней 💎' },
                { min: 8,  title: 'Знаток формул 🥇' },
                { min: 4,  title: 'Практик 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'linear_function',
            name: 'Линейная функция (7 класс)',
            shortName: 'Линейная функция',
            subject: 'Математика',
            category: 'Алгебра',
            classNum: '7 класс',
            url: '../math_moduls/linear_function_trainer.html',
            profileUrl: 'math_moduls/linear_function_trainer.html',
            icon: '📈',
            description: 'Значение функции и аргумента, область определения, точки пересечения графика с осями координат Ox и Oy, пересечение двух графиков.',
            rankTiers: [
                { min: 30, title: 'Архимаг функций 👑' },
                { min: 20, title: 'Мастер графиков 🧙' },
                { min: 14, title: 'Эксперт координат 💎' },
                { min: 8,  title: 'Знаток прямой 🥇' },
                { min: 4,  title: 'Практик 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'phys_oge_task_5',
            name: 'ОГЭ Физика · Задание №5 (объяснение явлений)',
            shortName: 'ОГЭ Физика №5',
            subject: 'Физика',
            category: 'ОГЭ',
            classNum: '9 класс',
            url: '../pages/physics/oge_task_5_trainer.html',
            profileUrl: 'pages/physics/oge_task_5_trainer.html',
            icon: '🔬',
            description: 'Объяснение особенностей протекания явлений (123 уникальных задания из файлов 5.1–5.4): атом и ядро, механика и сила Архимеда, тепловые явления, электричество, магнетизм и оптика.',
            rankTiers: [
                { min: 50, title: 'Мастер качественных задач 👑' },
                { min: 30, title: 'Физик-теоретик 🧙' },
                { min: 18, title: 'Исследователь 💎' },
                { min: 10, title: 'Отличник 🥇' },
                { min: 5,  title: 'Практик 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'phys_oge_task_3',
            name: 'ОГЭ Физика · Задание №3 (физические явления)',
            shortName: 'ОГЭ Физика №3',
            subject: 'Физика',
            category: 'ОГЭ',
            classNum: '9 класс',
            url: '../pages/physics/oge_task_3_trainer.html',
            profileUrl: 'pages/physics/oge_task_3_trainer.html',
            icon: '⚡',
            description: 'Распознавание проявлений физических явлений (56 уникальных заданий из файлов 3_1, 3_2, 3_3): теплота и МКТ, механика и давление, электромагнетизм, оптика и излучения.',
            rankTiers: [
                { min: 40, title: 'Мастер явлений 👑' },
                { min: 25, title: 'Эксперт физики 🧙' },
                { min: 15, title: 'Исследователь 💎' },
                { min: 10, title: 'Отличник 🥇' },
                { min: 5,  title: 'Практик 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'phys_oge_task_1',
            name: 'ОГЭ Физика · Задание №1 (соответствие)',
            shortName: 'ОГЭ Физика №1',
            subject: 'Физика',
            category: 'ОГЭ',
            classNum: '9 класс',
            url: '../pages/physics/oge_task_1_trainer.html',
            profileUrl: 'pages/physics/oge_task_1_trainer.html',
            icon: '⚛',
            description: 'Установление соответствия (60 заданий №1–11, 13–61): физические понятия, величины, единицы измерения, приборы, устройства и определения.',
            rankTiers: [
                { min: 40, title: 'Мастер ОГЭ по физике 👑' },
                { min: 25, title: 'Эксперт соответствий 🧙' },
                { min: 15, title: 'Знаток приборов 💎' },
                { min: 10, title: 'Отличник 🥇' },
                { min: 5,  title: 'Практик 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'phys_oge_task_2',
            name: 'ОГЭ Физика · Задание №2 (устройства и явления)',
            shortName: 'ОГЭ Физика №2',
            subject: 'Физика',
            category: 'ОГЭ',
            classNum: '9 класс',
            url: '../pages/physics/oge_task_2_trainer.html',
            profileUrl: 'pages/physics/oge_task_2_trainer.html',
            icon: '⚛',
            description: '37 заданий на соответствие устройств физическим явлениям и закономерностям.',
            rankTiers: [
                { min: 30, title: 'Мастер физических устройств 👑' },
                { min: 20, title: 'Эксперт принципов 🧙' },
                { min: 14, title: 'Знаток явлений 💎' },
                { min: 8,  title: 'Уверенный исследователь 🥇' },
                { min: 4,  title: 'Практик 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'phys_oge_task_4',
            name: 'ОГЭ Физика · Задание №4 (текст с пропусками)',
            shortName: 'ОГЭ Физика №4',
            subject: 'Физика',
            category: 'ОГЭ',
            classNum: '9 класс',
            url: '../pages/physics/oge_task_4_trainer.html',
            profileUrl: 'pages/physics/oge_task_4_trainer.html',
            icon: '📝',
            description: '24 текста с 4 пропусками (АБВГ) из списка терминов по механике, теплоте, электричеству и оптике.',
            rankTiers: [
                { min: 25, title: 'Мастер текстов ОГЭ 👑' },
                { min: 14, title: 'Эксперт явлений 💎' },
                { min: 6,  title: 'Практик 🥇' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'phys_oge_task_6',
            name: 'ОГЭ Физика · Задание №6 (механика: расчёты и графики)',
            shortName: 'ОГЭ Физика №6',
            subject: 'Физика',
            category: 'ОГЭ',
            classNum: '9 класс',
            url: '../pages/physics/oge_task_6_trainer.html',
            profileUrl: 'pages/physics/oge_task_6_trainer.html',
            icon: '📐',
            description: 'Расчётные задачи по механике: графики v(t) и x(t), законы Ньютона, трение, Гук, рычаг и сила Архимеда.',
            rankTiers: [
                { min: 25, title: 'Мастер механики 👑' },
                { min: 14, title: 'Инженер-механик 💎' },
                { min: 6,  title: 'Практик 🥇' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'phys_oge_task_7',
            name: 'ОГЭ Физика · Задание №7 (импульс, энергия, колебания)',
            shortName: 'ОГЭ Физика №7',
            subject: 'Физика',
            category: 'ОГЭ',
            classNum: '9 класс',
            url: '../pages/physics/oge_task_7_trainer.html',
            profileUrl: 'pages/physics/oge_task_7_trainer.html',
            icon: '🌊',
            description: 'Законы сохранения импульса и энергии, КПД, мощность, графики колебаний x(t) и звуковые волны.',
            rankTiers: [
                { min: 25, title: 'Мастер законов сохранения 👑' },
                { min: 14, title: 'Исследователь волн 💎' },
                { min: 6,  title: 'Практик 🥇' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'phys_oge_task_8',
            name: 'ОГЭ Физика · Задание №8 (тепловые явления)',
            shortName: 'ОГЭ Физика №8',
            subject: 'Физика',
            category: 'ОГЭ',
            classNum: '9 класс',
            url: '../pages/physics/oge_task_8_trainer.html',
            profileUrl: 'pages/physics/oge_task_8_trainer.html',
            icon: '🌡️',
            description: 'Графики нагревания и плавления, конденсация, сгорание топлива с КПД, тепловой баланс и влажность.',
            rankTiers: [
                { min: 25, title: 'Мастер термодинамики 👑' },
                { min: 14, title: 'Теплофизик 💎' },
                { min: 6,  title: 'Практик 🥇' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'phys_oge_task_9',
            name: 'ОГЭ Физика · Задание №9 (электрические цепи)',
            shortName: 'ОГЭ Физика №9',
            subject: 'Физика',
            category: 'ОГЭ',
            classNum: '9 класс',
            url: '../pages/physics/oge_task_9_trainer.html',
            profileUrl: 'pages/physics/oge_task_9_trainer.html',
            icon: '⚡',
            description: 'Графики ВАХ I(U), последовательное, параллельное и смешанное соединение, R = ρl/S, работа и мощность тока.',
            rankTiers: [
                { min: 25, title: 'Мастер электрических цепей 👑' },
                { min: 14, title: 'Электротехник 💎' },
                { min: 6,  title: 'Практик 🥇' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'phys_oge_task_10',
            name: 'ОГЭ Физика · Задание №10 (оптика и электромагнетизм)',
            shortName: 'ОГЭ Физика №10',
            subject: 'Физика',
            category: 'ОГЭ',
            classNum: '9 класс',
            url: '../pages/physics/oge_task_10_trainer.html',
            profileUrl: 'pages/physics/oge_task_10_trainer.html',
            icon: '🔎',
            description: 'Отражение света, плоские зеркала, формула тонкой линзы, электромагнитные волны и сила Ампера.',
            rankTiers: [
                { min: 25, title: 'Мастер оптики 👑' },
                { min: 14, title: 'Специалист ЭМ-полей 💎' },
                { min: 6,  title: 'Практик 🥇' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'phys_oge_task_11',
            name: 'ОГЭ Физика · Задание №11 (ядерная и квантовая физика)',
            shortName: 'ОГЭ Физика №11',
            subject: 'Физика',
            category: 'ОГЭ',
            classNum: '9 класс',
            url: '../pages/physics/oge_task_11_trainer.html',
            profileUrl: 'pages/physics/oge_task_11_trainer.html',
            icon: '☢️',
            description: 'Состав атомных ядер, α- и β-распад, ядерные реакции и графики периода полураспада.',
            rankTiers: [
                { min: 25, title: 'Физик-ядерщик 👑' },
                { min: 14, title: 'Исследователь атома 💎' },
                { min: 6,  title: 'Практик 🥇' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'phys_oge_task_12',
            name: 'ОГЭ Физика · Задание №12 (изменение величин: механика и теплота)',
            shortName: 'ОГЭ Физика №12',
            subject: 'Физика',
            category: 'ОГЭ',
            classNum: '9 класс',
            url: '../pages/physics/oge_task_12_trainer.html',
            profileUrl: 'pages/physics/oge_task_12_trainer.html',
            icon: '↕️',
            description: '22 задачи на характер изменения величин (1/2/3) в механических, гидростатических и тепловых процессах.',
            rankTiers: [
                { min: 25, title: 'Аналитик процессов 👑' },
                { min: 14, title: 'Эксперт зависимостей 💎' },
                { min: 6,  title: 'Практик 🥇' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'phys_oge_task_13',
            name: 'ОГЭ Физика · Задание №13 (изменение величин: цепи, оптика, ядро)',
            shortName: 'ОГЭ Физика №13',
            subject: 'Физика',
            category: 'ОГЭ',
            classNum: '9 класс',
            url: '../pages/physics/oge_task_13_trainer.html',
            profileUrl: 'pages/physics/oge_task_13_trainer.html',
            icon: '🔄',
            description: '20 задач на изменение величин (1/2/3): цепи с реостатом и ключами, оптика, радиоволны и распады ядер.',
            rankTiers: [
                { min: 25, title: 'Мастер анализа цепей 👑' },
                { min: 14, title: 'Эксперт оптики и поля 💎' },
                { min: 6,  title: 'Практик 🥇' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'phys_oge_task_14',
            name: 'ОГЭ Физика · Задание №14 (графики и таблицы)',
            shortName: 'ОГЭ Физика №14',
            subject: 'Физика',
            category: 'ОГЭ',
            classNum: '9 класс',
            url: '../pages/physics/oge_task_14_trainer.html',
            profileUrl: 'pages/physics/oge_task_14_trainer.html',
            icon: '📈',
            description: 'Выбор двух верных утверждений из пяти по графикам движения, нагревания, ВАХ, колебаний и справочным таблицам.',
            rankTiers: [
                { min: 20, title: 'Мастер графиков 👑' },
                { min: 12, title: 'Аналитик данных 💎' },
                { min: 5,  title: 'Практик 🥇' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'phys_oge_task_15',
            name: 'ОГЭ Физика · Задание №15 (измерения и погрешность)',
            shortName: 'ОГЭ Физика №15',
            subject: 'Физика',
            category: 'ОГЭ',
            classNum: '9 класс',
            url: '../pages/physics/oge_task_15_trainer.html',
            profileUrl: 'pages/physics/oge_task_15_trainer.html',
            icon: '📏',
            description: 'Цена деления, показания амперметра, вольтметра, термометра, динамометра и мензурки с учётом погрешности.',
            rankTiers: [
                { min: 25, title: 'Метролог-профи 👑' },
                { min: 14, title: 'Мастер измерений 💎' },
                { min: 6,  title: 'Практик 🥇' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'phys_oge_task_16',
            name: 'ОГЭ Физика · Задание №16 (анализ экспериментов)',
            shortName: 'ОГЭ Физика №16',
            subject: 'Физика',
            category: 'ОГЭ',
            classNum: '9 класс',
            url: '../pages/physics/oge_task_16_trainer.html',
            profileUrl: 'pages/physics/oge_task_16_trainer.html',
            icon: '🧪',
            description: 'Выбор двух выводов из пяти, строго подтверждённых результатами проведённых лабораторных опытов.',
            rankTiers: [
                { min: 20, title: 'Экспериментатор-мастер 👑' },
                { min: 12, title: 'Исследователь 💎' },
                { min: 5,  title: 'Практик 🥇' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'divisors_advanced_5',
            name: 'Делители, разложение и решето Эратосфена (5 класс)',
            shortName: 'Делители (повыш.)',
            subject: 'Математика',
            category: 'Арифметика',
            classNum: '5 класс',
            url: '../math_moduls/divisors_advanced_5_trainer.html',
            profileUrl: 'math_moduls/divisors_advanced_5_trainer.html',
            icon: '🔢',
            description: 'Повышенный уровень: формула количества делителей, включения-исключения (решето Эратосфена), делимость по разложению без умножения, сравнение делителей и обратная задача.',
            rankTiers: [
                { min: 35, title: 'Мастер теории чисел 👑' },
                { min: 22, title: 'Эратосфен 5 класса 🧙' },
                { min: 14, title: 'Знаток делителей 💎' },
                { min: 8,  title: 'Отличник 🥇' },
                { min: 4,  title: 'Практик 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'math_theory_quiz',
            name: 'Тест по теории: определения и формулы (5–7 класс)',
            shortName: 'Теория 5–7 класс',
            subject: 'Математика',
            category: 'Теория',
            classNum: '5–7 класс',
            url: '../math_moduls/math_theory_quiz.html',
            profileUrl: 'math_moduls/math_theory_quiz.html',
            icon: '📘',
            description: 'Словесные определения, формулы, свойства и типовые ловушки из 4 вариантов по темам 5–7 классов: натуральные числа, делимость, простые числа, множества, дроби, отрицательные числа, пропорции, степени, ФСУ, линейная функция и геометрия.',
            rankTiers: [
                { min: 40, title: 'Академик теории 👑' },
                { min: 25, title: 'Магистр формул 🧙' },
                { min: 15, title: 'Знаток определений 💎' },
                { min: 10, title: 'Отличник теории 🥇' },
                { min: 5,  title: 'Практик 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'triangle_lines',
            name: 'Биссектриса, медиана и высота (7 класс)',
            shortName: 'Задачи на треугольники',
            subject: 'Математика',
            category: 'Геометрия',
            classNum: '7 класс',
            url: '../math_moduls/triangle_lines_trainer.html',
            profileUrl: 'math_moduls/triangle_lines_trainer.html',
            icon: '📐',
            description: 'Задачи на биссектрису, медиану и высоту треугольника: углы, периметры, пересечение биссектрис и высот, равнобедренный и прямоугольный треугольники.',
            rankTiers: [
                { min: 30, title: 'Архимаг планиметрии 👑' },
                { min: 20, title: 'Архитектор геометрии 🧙' },
                { min: 14, title: 'Мастер построений 💎' },
                { min: 8,  title: 'Знаток треугольников 🥇' },
                { min: 4,  title: 'Исследователь чертежей 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'triangle_congruence',
            name: 'Признаки равенства треугольников (7 класс)',
            shortName: 'Признаки равенства',
            subject: 'Математика',
            category: 'Геометрия',
            classNum: '7 класс',
            url: '../math_moduls/triangle_congruence_trainer.html',
            profileUrl: 'math_moduls/triangle_congruence_trainer.html',
            icon: '△',
            description: '1-й (СУС), 2-й (УСУ) и 3-й (ССС) признаки равенства треугольников по чертежам и задачи на вычисление сторон и углов.',
            rankTiers: [
                { min: 30, title: 'Архимаг доказательств 👑' },
                { min: 20, title: 'Мастер признаков 🧙' },
                { min: 14, title: 'Эксперт чертежей 💎' },
                { min: 8,  title: 'Знаток треугольников 🥇' },
                { min: 4,  title: 'Практик 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'powers_compare',
            name: 'Сравнение степеней (<, >, =)',
            shortName: 'Сравнение степеней',
            subject: 'Математика',
            category: 'Степени',
            classNum: '5 класс',
            url: '../math_moduls/powers_compare_trainer.html',
            profileUrl: 'math_moduls/powers_compare_trainer.html',
            icon: '⚖️',
            description: 'Сравнение выражений со степенями: одинаковые основания, одинаковые показатели, вычисление значений и свойства степеней.',
            rankTiers: [
                { min: 25, title: 'Повелитель сравнений 👑' },
                { min: 18, title: 'Архимаг неравенств 🧙' },
                { min: 12, title: 'Мастер сравнения степеней 💎' },
                { min: 7,  title: 'Знаток степеней 🥇' },
                { min: 4,  title: 'Точный счетовод 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'powers_trainer',
            name: 'Степени чисел (4–5 класс)',
            shortName: 'Степени чисел',
            subject: 'Математика',
            category: 'Степени',
            classNum: '5 класс',
            url: '../math_moduls/powers_trainer.html',
            profileUrl: 'math_moduls/powers_trainer.html',
            icon: '⚡',
            description: 'Возведение в степень, решение уравнений со степенью и порядок действий в примерах.',
            rankTiers: [
                { min: 25, title: 'Повелитель степеней 👑' },
                { min: 18, title: 'Архимаг степеней 🧙' },
                { min: 12, title: 'Мастер вычислений 💎' },
                { min: 7,  title: 'Знаток степеней 🥇' },
                { min: 4,  title: 'Практик 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'divisibility',
            name: 'Проверка на делимость (2, 3, 4, 5, 7, 9, 10)',
            shortName: 'Признаки делимости',
            subject: 'Математика',
            category: 'Делимость',
            classNum: '5 класс',
            url: '../math_moduls/divisibility_trainer.html',
            profileUrl: 'math_moduls/divisibility_trainer.html',
            icon: '🔢',
            description: 'Быстрая проверка делимости чисел на 2, 3, 4, 5, 7, 9 и 10 без деления в столбик.',
            rankTiers: [
                { min: 30, title: 'Архимаг делимости 👑' },
                { min: 20, title: 'Мастер признаков делимости 🧙' },
                { min: 14, title: 'Эксперт по числам 💎' },
                { min: 8,  title: 'Знаток делимости 🥇' },
                { min: 4,  title: 'Быстрый счетовод 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'divisibility_select',
            name: 'Выбор делящихся чисел (2, 3, 4, 5, 7, 9, 10)',
            shortName: 'Выбор чисел (делимость)',
            subject: 'Математика',
            category: 'Делимость',
            classNum: '5 класс',
            url: '../math_moduls/divisibility_select_trainer.html',
            profileUrl: 'math_moduls/divisibility_select_trainer.html',
            icon: '🎯',
            description: 'Выбор всех чисел из ряда по 5 штук, которые делятся на 2, 3, 4, 5, 7, 9 или 10.',
            rankTiers: [
                { min: 30, title: 'Архимаг делимости 👑' },
                { min: 20, title: 'Мастер признаков делимости 🧙' },
                { min: 14, title: 'Эксперт по числам 💎' },
                { min: 8,  title: 'Знаток делимости 🥇' },
                { min: 4,  title: 'Быстрый счетовод 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'extract_whole_advanced',
            name: 'Выделение целой части в дробях (слож.)',
            shortName: 'Выделение целой части (слож.)',
            subject: 'Математика',
            category: 'Дроби',
            classNum: '5 класс',
            url: '../math_moduls/extract_whole_advanced_trainer.html',
            profileUrl: 'math_moduls/extract_whole_advanced_trainer.html',
            icon: '🍰',
            description: 'Выделение целой части из крупных неправильных дробей (3- и 4-значные числа) и перевод в десятичные дроби.',
            rankTiers: [
                { min: 30, title: 'Архимаг дробей 👑' },
                { min: 20, title: 'Мастер смешанных чисел 🧙' },
                { min: 14, title: 'Эксперт по долям 💎' },
                { min: 8,  title: 'Знаток вычислений 🥇' },
                { min: 4,  title: 'Практик 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'units_conversion',
            name: 'Перевод единиц измерения',
            shortName: 'Единицы измерения',
            subject: 'Математика',
            category: 'Величины',
            classNum: '5 класс',
            url: '../math_moduls/units_conversion_trainer.html',
            profileUrl: 'math_moduls/units_conversion_trainer.html',
            icon: '📏',
            description: 'Перевод единиц длины, массы, времени, площади (а, га) и объёма (л, дм³, м³).',
            rankTiers: [
                { min: 30, title: 'Магистр величин 👑' },
                { min: 20, title: 'Архимаг измерений 🧙' },
                { min: 14, title: 'Эксперт метрики 💎' },
                { min: 8,  title: 'Знаток величин 🥇' },
                { min: 4,  title: 'Практик 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'visual_geometry_5',
            name: 'Наглядная геометрия (5 класс)',
            shortName: 'Наглядная геометрия',
            subject: 'Математика',
            category: 'Геометрия',
            classNum: '5 класс',
            url: '../math_moduls/visual_geometry_5_trainer.html',
            profileUrl: 'math_moduls/visual_geometry_5_trainer.html',
            icon: '🧊',
            description: 'Углы и транспортир, ломаные и окружность, составные фигуры, куб и прямоугольный параллелепипед.',
            rankTiers: [
                { min: 30, title: 'Архитектор пространства 👑' },
                { min: 20, title: 'Мастер наглядной геометрии 🧙' },
                { min: 14, title: 'Эксперт чертежей 💎' },
                { min: 8,  title: 'Знаток фигур 🥇' },
                { min: 4,  title: 'Практик 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'parallelepiped_cube',
            name: 'Параллелепипед и куб: площадь и объём',
            shortName: 'Параллелепипед и куб',
            subject: 'Математика',
            category: 'Геометрия',
            classNum: '5 класс',
            url: '../math_moduls/parallelepiped_cube_trainer.html',
            profileUrl: 'math_moduls/parallelepiped_cube_trainer.html',
            icon: '📦',
            description: 'Площадь всей поверхности и объём прямоугольных параллелепипедов и кубов, а также фигуры с вырезанными частями.',
            rankTiers: [
                { min: 30, title: 'Мастер 3D-развёртки 👑' },
                { min: 20, title: 'Архитектор объёмов 🧙' },
                { min: 14, title: 'Эксперт поверхностей 💎' },
                { min: 8,  title: 'Знаток 3D-фигур 🥇' },
                { min: 4,  title: 'Практик 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'sets_5',
            name: 'Множества и операции над ними (5 класс)',
            shortName: 'Множества 5 класс',
            subject: 'Математика',
            category: 'Логика',
            classNum: '5 класс',
            url: '../math_moduls/sets_5_trainer.html',
            profileUrl: 'math_moduls/sets_5_trainer.html',
            icon: '∈',
            description: 'Множества, подмножества (⊂, ⊄), принадлежность (∈, ∉), пересечение (∩), объединение (∪), разность (\), симметрическая разность (△), дополнение и смешанные выражения.',
            rankTiers: [
                { min: 30, title: 'Архимаг множеств 👑' },
                { min: 20, title: 'Мастер Эйлера–Венна 🧙' },
                { min: 14, title: 'Эксперт операций 💎' },
                { min: 8,  title: 'Знаток множеств 🥇' },
                { min: 4,  title: 'Практик 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'complex_fractions',
            name: 'Сложные вычисления (Дроби)',
            shortName: 'Сложные дроби',
            subject: 'Математика',
            category: 'Дроби',
            classNum: '5 класс',
            url: '../math_moduls/complex_fractions_trainer.html',
            profileUrl: 'math_moduls/complex_fractions_trainer.html',
            icon: '➗',
            description: 'Многоэтажные дроби, скобки со смешанными числами, вынесение общего множителя и перевод в десятичные дроби.',
            rankTiers: [
                { min: 30, title: 'Магистр дробей 👑' },
                { min: 20, title: 'Архимаг вычислений 🧙' },
                { min: 14, title: 'Мастер сложных дробей 💎' },
                { min: 8,  title: 'Знаток вычислений 🥇' },
                { min: 4,  title: 'Практик 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'complex_fractions_powers',
            name: 'Сложные вычисления (Дроби, степени)',
            shortName: 'Дроби и степени',
            subject: 'Математика',
            category: 'Степени',
            classNum: '5 класс',
            url: '../math_moduls/complex_fractions_powers_trainer.html',
            profileUrl: 'math_moduls/complex_fractions_powers_trainer.html',
            icon: '⚡',
            description: 'Вычисления со степенями обыкновенных и десятичных дробей, степени 10, многоэтажные дроби и вынесение общего множителя.',
            rankTiers: [
                { min: 30, title: 'Повелитель степеней и дробей 👑' },
                { min: 20, title: 'Архимаг тождеств 🧙' },
                { min: 14, title: 'Мастер степенных вычислений 💎' },
                { min: 8,  title: 'Знаток степеней 🥇' },
                { min: 4,  title: 'Практик 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'units_conversion_1_4',
            name: 'Перевод единиц измерения (1–3 класс)',
            shortName: 'Единицы измерения (1–3 кл)',
            subject: 'Математика',
            category: 'Величины',
            classNum: '1–3 класс',
            url: '../math_moduls/units_conversion_1_4_trainer.html',
            profileUrl: 'math_moduls/units_conversion_1_4_trainer.html',
            icon: '📐',
            description: 'Перевод единиц длины, массы, времени и площади в целых числах (без десятичных дробей).',
            rankTiers: [
                { min: 30, title: 'Магистр величин 👑' },
                { min: 20, title: 'Архимаг измерений 🧙' },
                { min: 14, title: 'Эксперт метрики 💎' },
                { min: 8,  title: 'Знаток величин 🥇' },
                { min: 4,  title: 'Практик 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'common_fractions',
            name: 'Обыкновенные дроби',
            shortName: 'Обыкновенные дроби',
            subject: 'Математика',
            category: 'Дроби',
            classNum: '4 класс',
            url: '../math_moduls/common_fraction_trainer.html',
            profileUrl: 'math_moduls/common_fraction_trainer.html',
            icon: '🍰',
            description: 'Все действия с дробями, сокращение, выделение целой части и перевод в десятичные.',
            rankTiers: [
                { min: 25, title: 'Магистр дробей 👑' },
                { min: 18, title: 'Архимаг математики 🧙' },
                { min: 12, title: 'Мастер дробей 💎' },
                { min: 7,  title: 'Знаток дробей 🥇' },
                { min: 4,  title: 'Подмастерье 🥈' },
                { min: 1,  title: 'Начинающий 🥉' }
            ]
        },
        {
            id: 'decimal_fractions',
            name: 'Десятичные дроби',
            shortName: 'Десятичные дроби',
            subject: 'Математика',
            category: 'Дроби',
            classNum: '4 класс',
            url: '../math_moduls/decimal_fraction_trainer.html',
            profileUrl: 'math_moduls/decimal_fraction_trainer.html',
            icon: '🔢',
            description: 'Сложение, вычитание и умножение десятичных дробей.',
            rankTiers: [
                { min: 25, title: 'Магистр десятичных 👑' },
                { min: 18, title: 'Повелитель запятых 🧙' },
                { min: 12, title: 'Мастер дробей 💎' },
                { min: 7,  title: 'Знаток десятичных 🥇' },
                { min: 4,  title: 'Точный практик 🥈' },
                { min: 1,  title: 'Ученик долей 🥉' }
            ]
        },
        {
            id: 'multiplication_easy',
            name: 'Умножение (Лёгкий)',
            shortName: 'Таблица умножения',
            subject: 'Математика',
            category: 'Умножение',
            classNum: '4 класс',
            url: '../math_moduls/multiplication_trainer.html',
            profileUrl: 'math_moduls/multiplication_trainer.html',
            icon: '✖️',
            description: 'Таблица умножения однозначных чисел от 1 до 9.',
            rankTiers: [
                { min: 25, title: 'Легенда умножения 👑' },
                { min: 18, title: 'Гроссмейстер счёта 🧙' },
                { min: 12, title: 'Мастер умножения 💎' },
                { min: 7,  title: 'Знаток таблицы 🥇' },
                { min: 4,  title: 'Быстрый калькулятор 🥈' },
                { min: 1,  title: 'Счетовод 🥉' }
            ]
        },
        {
            id: 'multiplication_medium',
            name: 'Умножение (Средний)',
            shortName: 'Двузначные числа',
            subject: 'Математика',
            category: 'Умножение',
            classNum: '4 класс',
            url: '../math_moduls/multiplication_trainer_medium_level.html',
            profileUrl: 'math_moduls/multiplication_trainer_medium_level.html',
            icon: '⚡',
            description: 'Умножение однозначных чисел на двузначные (1–9 × 10–99).',
            rankTiers: [
                { min: 25, title: 'Титан вычислений 👑' },
                { min: 18, title: 'Математический виртуоз 🧙' },
                { min: 12, title: 'Мастер двузначных чисел 💎' },
                { min: 7,  title: 'Знаток алгоритмов 🥇' },
                { min: 4,  title: 'Вычислитель 🥈' },
                { min: 1,  title: 'Практик 🥉' }
            ]
        },
        {
            id: 'multiplication_hard',
            name: 'Умножение (Сложный)',
            shortName: 'Большие числа',
            subject: 'Математика',
            category: 'Умножение',
            classNum: '4 класс',
            url: '../math_moduls/multiplication_trainer_hard_level.html',
            profileUrl: 'math_moduls/multiplication_trainer_hard_level.html',
            icon: '🔥',
            description: 'Умножение двузначных чисел на двузначные (10–99 × 10–99).',
            rankTiers: [
                { min: 25, title: 'Властелин умножения 👑' },
                { min: 18, title: 'Архитектор чисел 🧙' },
                { min: 12, title: 'Мастер сложного счёта 💎' },
                { min: 7,  title: 'Знаток больших чисел 🥇' },
                { min: 4,  title: 'Аналитик 🥈' },
                { min: 1,  title: 'Смельчак 🥉' }
            ]
        },
        {
            id: 'equations_easy',
            name: 'Уравнения (Лёгкий)',
            shortName: 'Простые уравнения',
            subject: 'Математика',
            category: 'Уравнения',
            classNum: '4 класс',
            url: '../math_moduls/equations_trainer_easy.html',
            profileUrl: 'math_moduls/equations_trainer_easy.html',
            icon: '🎯',
            description: 'Поиск неизвестного x в уравнениях на сложение, вычитание и умножение.',
            rankTiers: [
                { min: 25, title: 'Покоритель уравнений 👑' },
                { min: 18, title: 'Алгебраический стратег 🧙' },
                { min: 12, title: 'Мастер неизвестных 💎' },
                { min: 7,  title: 'Знаток уравнений 🥇' },
                { min: 4,  title: 'Детектив формул 🥈' },
                { min: 1,  title: 'Искатель X 🥉' }
            ]
        },
        {
            id: 'equations_medium',
            name: 'Уравнения (Средний)',
            shortName: 'Уравнения со скобками',
            subject: 'Математика',
            category: 'Уравнения',
            classNum: '4 класс',
            url: '../math_moduls/equations_trainer_medium.html',
            profileUrl: 'math_moduls/equations_trainer_medium.html',
            icon: '🧩',
            description: 'Уравнения со скобками и несколькими арифметическими действиями.',
            rankTiers: [
                { min: 25, title: 'Абсолютный математик 👑' },
                { min: 18, title: 'Гроссмейстер алгебры 🧙' },
                { min: 12, title: 'Мастер систем 💎' },
                { min: 7,  title: 'Знаток преобразований 🥇' },
                { min: 4,  title: 'Логик 🥈' },
                { min: 1,  title: 'Исследователь 🥉' }
            ]
        },
        {
            id: 'oge_task_1_5',
            name: 'ОГЭ №1–5 · Практические задачи',
            shortName: 'ОГЭ Задания 1–5',
            subject: 'Математика',
            category: 'ОГЭ 9 класс',
            classNum: '9 класс',
            url: '../math_moduls/oge_task_1_5_trainer.html',
            profileUrl: 'math_moduls/oge_task_1_5_trainer.html',
            icon: '🏡',
            description: '7 актуальных сюжетов ФИПИ (листы, участок, квартира, тарифы, дороги, шины, печь) + 3 архивных сюжета (теплица, терраса, зонт).',
            rankTiers: [
                { min: 25, title: 'Мастер практики ОГЭ 👑' },
                { min: 18, title: 'Архитектор сюжетов 🧙' },
                { min: 12, title: 'Аналитик графиков 💎' },
                { min: 7,  title: 'Знаток ОГЭ 🥇' },
                { min: 4,  title: 'Точный практик 🥈' },
                { min: 1,  title: 'Ученик ОГЭ 🥉' }
            ]
        },
        {
            id: 'oge_task_6',
            name: 'ОГЭ №6 · Числа и дроби',
            shortName: 'ОГЭ Задание 6',
            subject: 'Математика',
            category: 'ОГЭ 9 класс',
            classNum: '9 класс',
            url: '../math_moduls/oge_task_6_trainer.html',
            profileUrl: 'math_moduls/oge_task_6_trainer.html',
            icon: '➗',
            description: 'Арифметические действия с обыкновенными, смешанными и десятичными дробями, составные дроби.',
            rankTiers: [
                { min: 25, title: 'Магистр вычислений ОГЭ 👑' },
                { min: 18, title: 'Архимаг дробей 🧙' },
                { min: 12, title: 'Мастер вычислений 💎' },
                { min: 7,  title: 'Знаток ОГЭ 🥇' },
                { min: 4,  title: 'Точный практик 🥈' },
                { min: 1,  title: 'Ученик ОГЭ 🥉' }
            ]
        },
        {
            id: 'oge_task_7',
            name: 'ОГЭ №7 · Координатная прямая и неравенства',
            shortName: 'ОГЭ Задание 7',
            subject: 'Математика',
            category: 'ОГЭ 9 класс',
            classNum: '9 класс',
            url: '../math_moduls/oge_task_7_trainer.html',
            profileUrl: 'math_moduls/oge_task_7_trainer.html',
            icon: '📏',
            description: 'Числа на координатной прямой, оценка квадратных корней, сравнение дробей и знаки неравенств с переменными.',
            rankTiers: [
                { min: 25, title: 'Повелитель числовой оси 👑' },
                { min: 18, title: 'Магистр неравенств 🧙' },
                { min: 12, title: 'Мастер координат 💎' },
                { min: 7,  title: 'Знаток прямой 🥇' },
                { min: 4,  title: 'Точный глазомер 🥈' },
                { min: 1,  title: 'Ученик координат 🥉' }
            ]
        },
        {
            id: 'oge_task_8',
            name: 'ОГЭ №8 · Степени и корни',
            shortName: 'ОГЭ Задание 8',
            subject: 'Математика',
            category: 'ОГЭ 9 класс',
            classNum: '9 класс',
            url: '../math_moduls/oge_task_8_trainer.html',
            profileUrl: 'math_moduls/oge_task_8_trainer.html',
            icon: '⚡',
            description: 'Свойства степеней с целыми показателями, действия с квадратными корнями, формулы сокращенного умножения.',
            rankTiers: [
                { min: 25, title: 'Повелитель степеней и корней 👑' },
                { min: 18, title: 'Гроссмейстер алгебры 🧙' },
                { min: 12, title: 'Мастер радикалов 💎' },
                { min: 7,  title: 'Знаток степеней 🥇' },
                { min: 4,  title: 'Алгебраист 🥈' },
                { min: 1,  title: 'Искатель корней 🥉' }
            ]
        },
        {
            id: 'oge_task_9',
            name: 'ОГЭ №9 · Уравнения и системы уравнений',
            shortName: 'ОГЭ Задание 9',
            subject: 'Математика',
            category: 'ОГЭ 9 класс',
            classNum: '9 класс',
            url: '../math_moduls/oge_task_9_trainer.html',
            profileUrl: 'math_moduls/oge_task_9_trainer.html',
            icon: '⚖️',
            description: 'Линейные, квадратные и дробно-рациональные уравнения, системы уравнений по банку ФИПИ и Решу ОГЭ.',
            rankTiers: [
                { min: 25, title: 'Магистр уравнений 👑' },
                { min: 18, title: 'Архимаг алгебры 🧙' },
                { min: 12, title: 'Мастер корней 💎' },
                { min: 7,  title: 'Знаток систем 🥇' },
                { min: 4,  title: 'Решатель уравнений 🥈' },
                { min: 1,  title: 'Ученик алгебры 🥉' }
            ]
        }
,
        {
            id: 'oge_task_10',
            name: 'ОГЭ №10 · Теория вероятностей',
            shortName: 'ОГЭ Задание 10',
            subject: 'Математика',
            category: 'ОГЭ 9 класс',
            classNum: '9 класс',
            url: '../math_moduls/oge_task_10_trainer.html',
            profileUrl: 'math_moduls/oge_task_10_trainer.html',
            icon: '🎲',
            description: 'Классическое определение вероятности, жеребьёвки, такси, экзаменационные билеты, контроль качества и случайные события.',
            rankTiers: [
                { min: 25, title: 'Магистр вероятностей 👑' },
                { min: 18, title: 'Повелитель шанса 🧙' },
                { min: 12, title: 'Мастер комбинаторики 💎' },
                { min: 7,  title: 'Знаток вероятности 🥇' },
                { min: 4,  title: 'Аналитик событий 🥈' },
                { min: 1,  title: 'Искатель шанса 🥉' }
            ]
        },
        {
            id: 'oge_task_11',
            name: 'ОГЭ №11 · Графики функций',
            shortName: 'ОГЭ Задание 11',
            subject: 'Математика',
            category: 'ОГЭ 9 класс',
            classNum: '9 класс',
            url: '../math_moduls/oge_task_11_trainer.html',
            profileUrl: 'math_moduls/oge_task_11_trainer.html',
            icon: '📈',
            description: 'Линейные функции, параболы, гиперболы, чтение формул, знаки коэффициентов k, b, a, c, координаты вершин и нахождение значений по графику.',
            rankTiers: [
                { min: 25, title: 'Архитектор функций 👑' },
                { min: 18, title: 'Властелин парабол 🧙' },
                { min: 12, title: 'Мастер графиков 💎' },
                { min: 7,  title: 'Знаток функций 🥇' },
                { min: 4,  title: 'Аналитик координат 🥈' },
                { min: 1,  title: 'Юный чертёжник 🥉' }
            ]
        },
        {
            id: 'oge_task_12',
            name: 'ОГЭ №12 · Расчёты по формулам',
            shortName: 'ОГЭ Задание 12',
            subject: 'Математика',
            category: 'ОГЭ 9 класс',
            classNum: '9 класс',
            url: '../math_moduls/oge_task_12_trainer.html',
            profileUrl: 'math_moduls/oge_task_12_trainer.html',
            icon: '🧪',
            description: 'Вычисления по физическим, геометрическим и бытовым формулам и выражение неизвестных величин.',
            rankTiers: [
                { min: 25, title: 'Архимаг формул 👑' },
                { min: 18, title: 'Мастер подстановок 🧙' },
                { min: 12, title: 'Аналитик ОГЭ 💎' },
                { min: 7,  title: 'Знаток формул 🥇' },
                { min: 4,  title: 'Практик 🥈' },
                { min: 1,  title: 'Ученик 🥉' }
            ]
        },
        {
            id: 'oge_task_13',
            name: 'ОГЭ №13 · Неравенства и системы',
            shortName: 'ОГЭ Задание 13',
            subject: 'Математика',
            category: 'ОГЭ 9 класс',
            classNum: '9 класс',
            url: '../math_moduls/oge_task_13_trainer.html',
            profileUrl: 'math_moduls/oge_task_13_trainer.html',
            icon: '⚡',
            description: 'Линейные и квадратные неравенства, системы неравенств, метод интервалов, числовая прямая и штриховка.',
            rankTiers: [
                { min: 25, title: 'Повелитель интервалов 👑' },
                { min: 18, title: 'Магистр неравенств 🧙' },
                { min: 12, title: 'Аналитик систем 💎' },
                { min: 7,  title: 'Знаток штриховок 🥇' },
                { min: 4,  title: 'Практик ОГЭ 🥈' },
                { min: 1,  title: 'Ученик 🥉' }
            ]
        },
        {
            id: 'oge_task_14',
            name: 'ОГЭ №14 · Прогрессии',
            shortName: 'ОГЭ Задание 14',
            subject: 'Математика',
            category: 'ОГЭ 9 класс',
            classNum: '9 класс',
            url: '../math_moduls/oge_task_14_trainer.html',
            profileUrl: 'math_moduls/oge_task_14_trainer.html',
            icon: '🪜',
            description: 'Арифметическая и геометрическая прогрессии: амфитеатр, охлаждение, распад изотопа, бактерии, отскоки мячика и суммы.',
            rankTiers: [
                { min: 25, title: 'Повелитель прогрессий 👑' },
                { min: 18, title: 'Мастер последовательностей 🧙' },
                { min: 12, title: 'Аналитик шагов 💎' },
                { min: 7,  title: 'Знаток прогрессий 🥇' },
                { min: 4,  title: 'Практик 🥈' },
                { min: 1,  title: 'Ученик 🥉' }
            ]
        },
        {
            id: 'oge_task_15',
            name: 'ОГЭ №15 · Треугольники и многоугольники',
            shortName: 'ОГЭ Задание 15',
            subject: 'Математика',
            category: 'ОГЭ 9 класс',
            classNum: '9 класс',
            url: '../math_moduls/oge_task_15_trainer.html',
            profileUrl: 'math_moduls/oge_task_15_trainer.html',
            icon: '🔺',
            description: 'Углы и линии треугольника, равнобедренный и правильный треугольники, Пифагор, sin/cos/tg и параллелограмм.',
            rankTiers: [
                { min: 25, title: 'Мастер треугольников 👑' },
                { min: 18, title: 'Архитектор планиметрии 🧙' },
                { min: 12, title: 'Геометр-эксперт 💎' },
                { min: 7,  title: 'Знаток углов 🥇' },
                { min: 4,  title: 'Практик 🥈' },
                { min: 1,  title: 'Чертёжник 🥉' }
            ]
        },
        {
            id: 'oge_task_16',
            name: 'ОГЭ №16 · Окружность, круг и их элементы',
            shortName: 'ОГЭ Задание 16',
            subject: 'Математика',
            category: 'ОГЭ 9 класс',
            classNum: '9 класс',
            url: '../math_moduls/oge_task_16_trainer.html',
            profileUrl: 'math_moduls/oge_task_16_trainer.html',
            icon: '⭕',
            description: 'Центральные и вписанные углы, касательные, секущие, хорды, вписанные и описанные многоугольники.',
            rankTiers: [
                { min: 25, title: 'Повелитель окружностей 👑' },
                { min: 18, title: 'Мастер касательных 🧙' },
                { min: 12, title: 'Геометр-эксперт 💎' },
                { min: 7,  title: 'Знаток дуг и углов 🥇' },
                { min: 4,  title: 'Практик 🥈' },
                { min: 1,  title: 'Чертёжник 🥉' }
            ]
        },
        {
            id: 'oge_task_17',
            name: 'ОГЭ №17 · Четырёхугольники и площади фигур',
            shortName: 'ОГЭ Задание 17',
            subject: 'Математика',
            category: 'ОГЭ 9 класс',
            classNum: '9 класс',
            url: '../math_moduls/oge_task_17_trainer.html',
            profileUrl: 'math_moduls/oge_task_17_trainer.html',
            icon: '📐',
            description: 'Площади и углы треугольников, параллелограммов, ромбов, трапеций, прямоугольников и квадратов.',
            rankTiers: [
                { min: 25, title: 'Архимаг планиметрии 👑' },
                { min: 18, title: 'Мастер площадей 🧙' },
                { min: 12, title: 'Геометр-эксперт 💎' },
                { min: 7,  title: 'Знаток фигур 🥇' },
                { min: 4,  title: 'Практик 🥈' },
                { min: 1,  title: 'Чертёжник 🥉' }
            ]
        },
        {
            id: 'oge_task_18',
            name: 'ОГЭ №18 · Геометрия на клетках',
            shortName: 'ОГЭ Задание 18',
            subject: 'Математика',
            category: 'ОГЭ 9 класс',
            classNum: '9 класс',
            url: '../math_moduls/oge_task_18_trainer.html',
            profileUrl: 'math_moduls/oge_task_18_trainer.html',
            icon: '📐',
            description: 'Площади фигур (треугольник, трапеция, параллелограмм, ромб), тангенс угла, средняя линия и расстояние на клетках 1×1.',
            rankTiers: [
                { min: 25, title: 'Архимаг геометрии 👑' },
                { min: 18, title: 'Виртуоз решётки 🧙' },
                { min: 12, title: 'Мастер площадей 💎' },
                { min: 7,  title: 'Знаток фигур 🥇' },
                { min: 4,  title: 'Геометр 🥈' },
                { min: 1,  title: 'Чертёжник 🥉' }
            ]
        },
        {
            id: 'oge_task_19',
            name: 'ОГЭ №19 · Анализ геометрических высказываний',
            shortName: 'ОГЭ Задание 19',
            subject: 'Математика',
            category: 'ОГЭ 9 класс (Часть 1)',
            classNum: '9 класс',
            url: '../math_moduls/oge_task_19_trainer.html',
            profileUrl: 'math_moduls/oge_task_19_trainer.html',
            icon: '📐',
            description: 'Истинные и ложные высказывания по планиметрии (треугольники, четырёхугольники, окружности, площади, аксиомы и теоремы).',
            rankTiers: [
                { min: 30, title: 'Архимаг аксиом 👑' },
                { min: 20, title: 'Сенсей планиметрии 🧙' },
                { min: 14, title: 'Знаток теорем 💎' },
                { min: 8,  title: 'Геометр ОГЭ 🥇' },
                { min: 4,  title: 'Практик определений 🥈' },
                { min: 1,  title: 'Начинающий геометр 🥉' }
            ]
        },
        {
            id: 'oge_task_20',
            name: 'ОГЭ №20 · Уравнения, неравенства, системы',
            shortName: 'ОГЭ Задание 20',
            subject: 'Математика',
            category: 'ОГЭ 9 класс (Часть 2)',
            classNum: '9 класс',
            url: '../math_moduls/oge_task_20_trainer.html',
            profileUrl: 'math_moduls/oge_task_20_trainer.html',
            icon: '🔥',
            description: 'Задание повышенного уровня (Часть 2, 2 балла): уравнения высших степеней, дробно-рациональные неравенства, нелинейные системы.',
            rankTiers: [
                { min: 20, title: 'Гроссмейстер Части 2 👑' },
                { min: 14, title: 'Профессор алгебры 🧙' },
                { min: 9,  title: 'Мастер систем и ОДЗ 💎' },
                { min: 5,  title: 'Покоритель уравнений 🥇' },
                { min: 3,  title: 'Аналитик неравенств 🥈' },
                { min: 1,  title: 'Претендент на 2 балла 🥉' }
            ]
        },
        {
            id: 'oge_task_21',
            name: 'ОГЭ №21 · Текстовые задачи',
            shortName: 'ОГЭ Задание 21',
            subject: 'Математика',
            category: 'ОГЭ 9 класс (Часть 2)',
            classNum: '9 класс',
            url: '../math_moduls/oge_task_21_trainer.html',
            profileUrl: 'math_moduls/oge_task_21_trainer.html',
            icon: '🚂',
            description: 'Задание повышенного уровня (Часть 2, 2 балла): движение по воде и суше, поезда, средняя скорость, трубы и рабочие, смеси и проценты.',
            rankTiers: [
                { min: 20, title: 'Магистр моделей 👑' },
                { min: 14, title: 'Повелитель скоростей 🧙' },
                { min: 9,  title: 'Мастер смесей и труб 💎' },
                { min: 5,  title: 'Знаток уравнений 🥇' },
                { min: 3,  title: 'Практик таблиц 🥈' },
                { min: 1,  title: 'Претендент на 2 балла 🥉' }
            ]
        },
        {
            id: 'oge_task_22',
            name: 'ОГЭ №22 · Графики функций и параметры',
            shortName: 'ОГЭ Задание 22',
            subject: 'Математика',
            category: 'ОГЭ 9 класс (Часть 2)',
            classNum: '9 класс',
            url: '../math_moduls/oge_task_22_trainer.html',
            profileUrl: 'math_moduls/oge_task_22_trainer.html',
            icon: '📐',
            description: 'Задание повышенного уровня (Часть 2, 2 балла): построение кусочных и дробно-рациональных функций, выколотые точки, исследование параметров.',
            rankTiers: [
                { min: 20, title: 'Архитектор графиков 👑' },
                { min: 14, title: 'Магистр функций 🧙' },
                { min: 9,  title: 'Эксперт параметров 💎' },
                { min: 5,  title: 'Покоритель парабол 🥇' },
                { min: 3,  title: 'Исследователь стыков 🥈' },
                { min: 1,  title: 'Юный чертёжник 🥉' }
            ]
        },
        {
            id: 'oge_task_23',
            name: 'ОГЭ №23 · Геометрические задачи на вычисление',
            shortName: 'ОГЭ Задание 23',
            subject: 'Математика',
            category: 'ОГЭ 9 класс (Часть 2)',
            classNum: '9 класс',
            url: '../math_moduls/oge_task_23_trainer.html',
            profileUrl: 'math_moduls/oge_task_23_trainer.html',
            icon: '📏',
            description: 'Задание повышенного уровня (Часть 2, 2 балла): треугольники, подобие, трапеции, ромбы, параллелограммы, касательные и теорема синусов.',
            rankTiers: [
                { min: 20, title: 'Архимед Части 2 👑' },
                { min: 14, title: 'Гроссмейстер планиметрии 🧙' },
                { min: 9,  title: 'Мастер доказательств 💎' },
                { min: 5,  title: 'Знаток подобия 🥇' },
                { min: 3,  title: 'Покоритель чертежей 🥈' },
                { min: 1,  title: 'Претендент на 2 балла 🥉' }
            ]
        },
        {
            id: 'inf_oge_task_1',
            name: 'Информатика ОГЭ №1 · Объём информации',
            shortName: 'Информатика ОГЭ №1',
            subject: 'Информатика',
            category: 'ОГЭ Информатика (Часть 1)',
            classNum: '9 класс',
            url: '../inf_moduls/inf_oge_task_1_trainer.html',
            profileUrl: 'inf_moduls/inf_oge_task_1_trainer.html',
            icon: '💾',
            description: 'Количественные параметры информационных объектов, кодировки КОИ-8, Windows-1251, UTF-16, расчёт объёма текста.',
            rankTiers: [
                { min: 25, title: 'Архитектор байтов 👑' },
                { min: 18, title: 'Магистр кодировок 🧙' },
                { min: 12, title: 'Мастер информации 💎' },
                { min: 7,  title: 'Знаток битов 🥇' },
                { min: 4,  title: 'Аналитик текста 🥈' },
                { min: 1,  title: 'Новичок бита 🥉' }
            ]
        },
        {
            id: 'inf_oge_task_2',
            name: 'Информатика ОГЭ №2 · Кодирование',
            shortName: 'Информатика ОГЭ №2',
            subject: 'Информатика',
            category: 'ОГЭ Информатика (Часть 1)',
            classNum: '9 класс',
            url: '../inf_moduls/inf_oge_task_2_trainer.html',
            profileUrl: 'inf_moduls/inf_oge_task_2_trainer.html',
            icon: '🔐',
            description: 'Декодирование двоичных и символьных сообщений, условие Фано, выбор цепочки с единственной расшифровкой.',
            rankTiers: [
                { min: 25, title: 'Мастер криптографии 👑' },
                { min: 18, title: 'Дешифровщик Фано 🧙' },
                { min: 12, title: 'Эксперт кодов 💎' },
                { min: 7,  title: 'Знаток шифров 🥇' },
                { min: 4,  title: 'Разведчик 🥈' },
                { min: 1,  title: 'Стажёр-кодер 🥉' }
            ]
        },
        {
            id: 'inf_oge_task_3',
            name: 'Информатика ОГЭ №3 · Логические выражения',
            shortName: 'Информатика ОГЭ №3',
            subject: 'Информатика',
            category: 'ОГЭ Информатика (Часть 1)',
            classNum: '9 класс',
            url: '../inf_moduls/inf_oge_task_3_trainer.html',
            profileUrl: 'inf_moduls/inf_oge_task_3_trainer.html',
            icon: '🧠',
            description: 'Анализ высказываний с НЕ, И, ИЛИ: поиск наименьшего, наибольшего или количества целых чисел x.',
            rankTiers: [
                { min: 25, title: 'Повелитель логики 👑' },
                { min: 18, title: 'Магистр Буля 🧙' },
                { min: 12, title: 'Мастер предикатов 💎' },
                { min: 7,  title: 'Знаток И/ИЛИ/НЕ 🥇' },
                { min: 4,  title: 'Логик 🥈' },
                { min: 1,  title: 'Ученик логики 🥉' }
            ]
        },
        {
            id: 'inf_oge_task_4',
            name: 'Информатика ОГЭ №4 · Таблица дорог',
            shortName: 'Информатика ОГЭ №4',
            subject: 'Информатика',
            category: 'ОГЭ Информатика (Часть 1)',
            classNum: '9 класс',
            url: '../inf_moduls/inf_oge_task_4_trainer.html',
            profileUrl: 'inf_moduls/inf_oge_task_4_trainer.html',
            icon: '🗺️',
            description: 'Поиск кратчайшего пути во взвешенном графе по матрице смежности и через обязательный пункт.',
            rankTiers: [
                { min: 25, title: 'Гроссмейстер графов 👑' },
                { min: 18, title: 'Штурман Дейкстры 🧙' },
                { min: 12, title: 'Мастер маршрутов 💎' },
                { min: 7,  title: 'Знаток матриц 🥇' },
                { min: 4,  title: 'Навигатор 🥈' },
                { min: 1,  title: 'Следопыт 🥉' }
            ]
        },
        {
            id: 'inf_oge_task_5',
            name: 'Информатика ОГЭ №5 · Исполнители',
            shortName: 'Информатика ОГЭ №5',
            subject: 'Информатика',
            category: 'ОГЭ Информатика (Часть 1)',
            classNum: '9 класс',
            url: '../inf_moduls/inf_oge_task_5_trainer.html',
            profileUrl: 'inf_moduls/inf_oge_task_5_trainer.html',
            icon: '🤖',
            description: 'Линейный алгоритм формального исполнителя: поиск параметра b и составление кратчайшей программы.',
            rankTiers: [
                { min: 25, title: 'Создатель алгоритмов 👑' },
                { min: 18, title: 'Архитектор машин 🧙' },
                { min: 12, title: 'Мастер исполнителей 💎' },
                { min: 7,  title: 'Знаток команд 🥇' },
                { min: 4,  title: 'Оператор 🥈' },
                { min: 1,  title: 'Стажёр-программист 🥉' }
            ]
        },
        {
            id: 'inf_oge_task_6',
            name: 'Информатика ОГЭ №6 · Программа с условием',
            shortName: 'Информатика ОГЭ №6',
            subject: 'Информатика',
            category: 'ОГЭ Информатика (Часть 1)',
            classNum: '9 класс',
            url: '../inf_moduls/inf_oge_task_6_trainer.html',
            profileUrl: 'inf_moduls/inf_oge_task_6_trainer.html',
            icon: '💻',
            description: 'Трассировка условных операторов (Python, АлгЯз, Pascal) для 9 запусков и поиск параметра A.',
            rankTiers: [
                { min: 25, title: 'Сеньор ветвлений 👑' },
                { min: 18, title: 'Мастер трассировки 🧙' },
                { min: 12, title: 'Эксперт условий 💎' },
                { min: 7,  title: 'Знаток Python/Pascal 🥇' },
                { min: 4,  title: 'Кодер 🥈' },
                { min: 1,  title: 'Джуниор 🥉' }
            ]
        },
        {
            id: 'inf_oge_task_7',
            name: 'Информатика ОГЭ №7 · URL и IPv4-адреса',
            shortName: 'Информатика ОГЭ №7',
            subject: 'Информатика',
            category: 'ОГЭ Информатика (Часть 1)',
            classNum: '9 класс',
            url: '../inf_moduls/inf_oge_task_7_trainer.html',
            profileUrl: 'inf_moduls/inf_oge_task_7_trainer.html',
            icon: '🌐',
            description: 'Сборка адреса файла в сети Интернет по фрагментам и восстановление IP-адреса.',
            rankTiers: [
                { min: 25, title: 'Архитектор сетей 👑' },
                { min: 18, title: 'Мастер протоколов 🧙' },
                { min: 12, title: 'Эксперт IPv4/URL 💎' },
                { min: 7,  title: 'Знаток Интернета 🥇' },
                { min: 4,  title: 'Сетевой практик 🥈' },
                { min: 1,  title: 'Пользователь сети 🥉' }
            ]
        },
        {
            id: 'inf_oge_task_8',
            name: 'Информатика ОГЭ №8 · Поисковые запросы',
            shortName: 'Информатика ОГЭ №8',
            subject: 'Информатика',
            category: 'ОГЭ Информатика (Часть 1)',
            classNum: '9 класс',
            url: '../inf_moduls/inf_oge_task_8_trainer.html',
            profileUrl: 'inf_moduls/inf_oge_task_8_trainer.html',
            icon: '🔎',
            description: 'Круги Эйлера и формула включений-исключений для двух и трёх множеств со связками & и |.',
            rankTiers: [
                { min: 25, title: 'Повелитель множеств 👑' },
                { min: 18, title: 'Магистр Эйлера 🧙' },
                { min: 12, title: 'Мастер запросов 💎' },
                { min: 7,  title: 'Знаток диаграмм 🥇' },
                { min: 4,  title: 'Искатель данных 🥈' },
                { min: 1,  title: 'Начинающий аналитик 🥉' }
            ]
        },
        {
            id: 'inf_oge_task_9',
            name: 'Информатика ОГЭ №9 · Подсчёт путей в графе',
            shortName: 'Информатика ОГЭ №9',
            subject: 'Информатика',
            category: 'ОГЭ Информатика (Часть 1)',
            classNum: '9 класс',
            url: '../inf_moduls/inf_oge_task_9_trainer.html',
            profileUrl: 'inf_moduls/inf_oge_task_9_trainer.html',
            icon: '🕸️',
            description: 'Подсчёт маршрутов в ориентированном графе (все пути, через город и в обход города).',
            rankTiers: [
                { min: 25, title: 'Властелин графов 👑' },
                { min: 18, title: 'Магистр динамики 🧙' },
                { min: 12, title: 'Мастер схем 💎' },
                { min: 7,  title: 'Знаток маршрутов 🥇' },
                { min: 4,  title: 'Картограф 🥈' },
                { min: 1,  title: 'Путешественник 🥉' }
            ]
        },
        {
            id: 'inf_oge_task_10',
            name: 'Информатика ОГЭ №10 · Системы счисления',
            shortName: 'Информатика ОГЭ №10',
            subject: 'Информатика',
            category: 'ОГЭ Информатика (Часть 1)',
            classNum: '9 класс',
            url: '../inf_moduls/inf_oge_task_10_trainer.html',
            profileUrl: 'inf_moduls/inf_oge_task_10_trainer.html',
            icon: '🔟',
            description: 'Сравнение чисел в 2, 8, 10 и 16-ричной системах счисления, подсчёт битов и чисел на интервале.',
            rankTiers: [
                { min: 25, title: 'Повелитель счислений 👑' },
                { min: 18, title: 'Магистр двоичности 🧙' },
                { min: 12, title: 'Мастер Hex/Oct 💎' },
                { min: 7,  title: 'Знаток разрядов 🥇' },
                { min: 4,  title: 'Вычислитель 🥈' },
                { min: 1,  title: 'Ученик СС 🥉' }
            ]
        }
    ];

    const sessionStreaks = {};

    function getTrainerConfig(id) {
        return TRAINERS.find(t => t.id === id) || null;
    }

    function getAllTrainers() {
        return TRAINERS;
    }

    function getRankForStreak(trainerId, streak) {
        if (!streak || streak <= 0) return 'Не начат';
        const config = getTrainerConfig(trainerId);
        if (!config || !config.rankTiers) return 'Новичок 🥉';

        for (const tier of config.rankTiers) {
            if (streak >= tier.min) {
                return tier.title;
            }
        }
        return 'Новичок 🥉';
    }

    function getNextTier(trainerId, streak) {
        const config = getTrainerConfig(trainerId);
        if (!config || !config.rankTiers) return null;

        const sorted = [...config.rankTiers].sort((a, b) => a.min - b.min);
        for (const tier of sorted) {
            if (tier.min > streak) {
                return tier;
            }
        }
        return null;
    }

    // Подсчёт исторических серий из общего журнала попыток studyMetrics
    function scanHistoricalStreaksFromMetrics() {
        const result = {};
        try {
            const raw = localStorage.getItem(METRICS_STORAGE_KEY);
            const attempts = raw ? JSON.parse(raw) : [];
            if (!Array.isArray(attempts) || attempts.length === 0) return result;

            const curStreaks = {};

            attempts.forEach(att => {
                if (!att || !att.taskId) return;
                const path = att.taskId.toLowerCase();

                let trainerId = null;
                if (path.includes('common_fraction')) trainerId = 'common_fractions';
                else if (path.includes('decimal_fraction')) trainerId = 'decimal_fractions';
                else if (path.includes('multiplication_trainer_hard')) trainerId = 'multiplication_hard';
                else if (path.includes('multiplication_trainer_medium')) trainerId = 'multiplication_medium';
                else if (path.includes('multiplication_trainer')) trainerId = 'multiplication_easy';
                else if (path.includes('equations_trainer_medium')) trainerId = 'equations_medium';
                else if (path.includes('equations_trainer_easy')) trainerId = 'equations_easy';
                else if (path.includes('powers_compare')) trainerId = 'powers_compare';
                else if (path.includes('powers_trainer')) trainerId = 'powers_trainer';
                else if (path.includes('complex_fractions_powers')) trainerId = 'complex_fractions_powers';
                else if (path.includes('complex_fractions')) trainerId = 'complex_fractions';
                else if (path.includes('extract_whole_advanced')) trainerId = 'extract_whole_advanced';
                else if (path.includes('divisibility_select')) trainerId = 'divisibility_select';
                else if (path.includes('divisibility')) trainerId = 'divisibility';
                else if (path.includes('units_conversion_1_4')) trainerId = 'units_conversion_1_4';
                else if (path.includes('units_conversion')) trainerId = 'units_conversion';
                else if (path.includes('visual_geometry_5')) trainerId = 'visual_geometry_5';
                else if (path.includes('sets_5')) trainerId = 'sets_5';
                else if (path.includes('triangle_congruence')) trainerId = 'triangle_congruence';
                else if (path.includes('math_theory_quiz')) trainerId = 'math_theory_quiz';
                else if (path.includes('divisors_advanced_5')) trainerId = 'divisors_advanced_5';
                else if (path.includes('oge_task_1_5_trainer')) trainerId = 'oge_task_1_5';
                else if (path.includes('oge_task_21_trainer')) trainerId = 'oge_task_21';
                else if (path.includes('oge_task_23_trainer')) trainerId = 'oge_task_23';
                else if (path.includes('vieta_trainer')) trainerId = 'vieta_trainer';
                else if (path.includes('negatives_6_trainer')) trainerId = 'negatives_6_trainer';
                else if (path.includes('proportions_6_trainer')) trainerId = 'proportions_6_trainer';
                else if (path.includes('alchemy_fractions_trainer')) trainerId = 'alchemy_fractions_trainer';
                else if (path.includes('coord_plane_6_trainer')) trainerId = 'coord_plane_6_trainer';
                else if (path.includes('brackets_like_terms_6_trainer')) trainerId = 'brackets_like_terms_6_trainer';
                else if (path.includes('mental_math_1_3_trainer')) trainerId = 'mental_math_1_3_trainer';
                else if (path.includes('oge_task_24_trainer')) trainerId = 'oge_task_24';
                else if (path.includes('oge_task_25_trainer')) trainerId = 'oge_task_25';
                else if (path.includes('inf_oge_task_14_trainer')) trainerId = 'inf_oge_task_14';
                else if (path.includes('physics') && /oge_task_(\d+)_trainer/.test(path)) {
                    const m = path.match(/oge_task_(\d+)_trainer/);
                    if (m) trainerId = `phys_oge_task_${m[1]}`;
                }
                else if (path.includes('oge_calc_trainer')) trainerId = 'phys_oge_calc';
                else if (path.includes('trig_10_11_trainer')) trainerId = 'trig_10_11_trainer';
                else if (path.includes('log_exp_10_11_trainer')) trainerId = 'log_exp_10_11_trainer';
                else if (path.includes('derivative_10_11_trainer')) trainerId = 'derivative_10_11_trainer';
                else if (path.includes('stereometry_10_11_trainer')) trainerId = 'stereometry_10_11_trainer';

                if (!trainerId) return;

                if (!curStreaks[trainerId]) curStreaks[trainerId] = 0;
                if (!result[trainerId]) result[trainerId] = { maxStreak: 0, totalSolved: 0 };

                if (att.correct) {
                    curStreaks[trainerId]++;
                    result[trainerId].totalSolved++;
                    if (curStreaks[trainerId] > result[trainerId].maxStreak) {
                        result[trainerId].maxStreak = curStreaks[trainerId];
                    }
                } else {
                    curStreaks[trainerId] = 0;
                }
            });
        } catch (e) {
            // Ошибка чтения метрик
        }
        return result;
    }

    function getTrainerRecords() {
        let records = {};
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                records = JSON.parse(raw) || {};
            }
        } catch (e) {
            records = {};
        }

        // Подгружаем историю из studyMetrics, если там есть данные выше
        const historical = scanHistoricalStreaksFromMetrics();

        TRAINERS.forEach(t => {
            if (!records[t.id]) {
                const hist = historical[t.id];
                const histStreak = hist ? hist.maxStreak : 0;
                records[t.id] = {
                    maxStreak: histStreak,
                    maxRank: histStreak > 0 ? getRankForStreak(t.id, histStreak) : 'Не начат',
                    totalSolved: hist ? hist.totalSolved : 0,
                    updatedAt: null
                };
            } else {
                const hist = historical[t.id];
                if (hist && hist.maxStreak > (records[t.id].maxStreak || 0)) {
                    records[t.id].maxStreak = hist.maxStreak;
                    records[t.id].maxRank = getRankForStreak(t.id, hist.maxStreak);
                }
                if (hist && hist.totalSolved > (records[t.id].totalSolved || 0)) {
                    records[t.id].totalSolved = hist.totalSolved;
                }
            }
        });

        return records;
    }

    function saveTrainerRecord(trainerId, streak, isCorrect) {
        const records = getTrainerRecords();
        const current = records[trainerId] || {
            maxStreak: 0,
            maxRank: 'Не начат',
            totalSolved: 0,
            updatedAt: null
        };

        if (isCorrect) {
            current.totalSolved = (current.totalSolved || 0) + 1;
        }

        if (streak > (current.maxStreak || 0)) {
            current.maxStreak = streak;
            current.maxRank = getRankForStreak(trainerId, streak);
            current.updatedAt = new Date().toISOString();
        }

        records[trainerId] = current;

        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
        } catch (e) {
            // Storage full or unavailable
        }

        return current;
    }

    function recordAttempt(trainerId, isCorrect) {
        try {
            if (typeof window !== 'undefined' && window.DailyStreak && typeof window.DailyStreak.recordProgress === 'function') {
                window.DailyStreak.recordProgress(1);
            } else if (typeof localStorage !== 'undefined') {
                const d = new Date();
                const t = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                const st = JSON.parse(localStorage.getItem('studyDailyStreak_v1') || '{}');
                if (st.today !== t) {
                    const y = new Date(d.getTime() - 86400000);
                    const yStr = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
                    if (st.lastCompletedDay && st.lastCompletedDay !== yStr && st.lastCompletedDay !== t) st.streak = 0;
                    st.today = t;
                    st.todayCount = 0;
                    if (st.freezes === undefined) st.freezes = 1;
                }
                st.todayCount = Number(st.todayCount || 0) + 1;
                if (st.todayCount >= 3 && st.lastCompletedDay !== t) {
                    st.streak = Number(st.streak || 0) + 1;
                    st.lastCompletedDay = t;
                    if (st.streak > Number(st.bestStreak || 0)) st.bestStreak = st.streak;
                    if (st.streak % 7 === 0) st.freezes = Math.min(3, Number(st.freezes || 0) + 1);
                }
                localStorage.setItem('studyDailyStreak_v1', JSON.stringify(st));
            }
        } catch (e) {}
        if (sessionStreaks[trainerId] === undefined) {
            sessionStreaks[trainerId] = 0;
        }

        let shieldUsed = false;
        if (isCorrect) {
            sessionStreaks[trainerId]++;
        } else {
            // Проверка наличия буста «Щит серии»
            try {
                const rawInv = localStorage.getItem('study_boosts_inventory');
                const inv = rawInv ? JSON.parse(rawInv) : {};
                if (inv && inv.streak_shield > 0 && sessionStreaks[trainerId] > 0) {
                    inv.streak_shield--;
                    localStorage.setItem('study_boosts_inventory', JSON.stringify(inv));
                    shieldUsed = true;
                    showGiftToast(`🛡️ «Щит серии» защитил комбо! Ваша серия ${sessionStreaks[trainerId]} 🔥 сохранена! (Осталось щитов: ${inv.streak_shield})`, 'info');
                    window.dispatchEvent(new CustomEvent('study-boost-consumed', { detail: { boostId: 'streak_shield', remaining: inv.streak_shield } }));
                } else {
                    sessionStreaks[trainerId] = 0;
                }
            } catch (e) {
                sessionStreaks[trainerId] = 0;
            }
        }

        const streak = sessionStreaks[trainerId];
        const record = saveTrainerRecord(trainerId, streak, isCorrect || shieldUsed);

        // Проверка действия временного буста 2x XP
        let doubleXpActive = false;
        try {
            const doubleUntil = parseInt(localStorage.getItem('study_buff_double_xp_until') || '0', 10);
            if (doubleUntil > Date.now() && isCorrect) {
                doubleXpActive = true;
                const curBonus = parseInt(localStorage.getItem('studyBonusXp') || '0', 10) || 0;
                localStorage.setItem('studyBonusXp', String(curBonus + 10)); // Дополнительные +10 XP за 2x
            }
        } catch(e) {}

        // Автоматическая запись попытки в журнал заданий и автосинхронизация
        try {
            const rawMetrics = localStorage.getItem(METRICS_STORAGE_KEY);
            let metrics = rawMetrics ? JSON.parse(rawMetrics) : [];
            if (!Array.isArray(metrics)) metrics = [];
            const config = getTrainerConfig(trainerId);
            metrics.push({
                timestamp: new Date().toISOString(),
                subject: config ? (config.subject || 'Математика') : 'Математика',
                skill: config ? (config.shortName || config.name || trainerId) : trainerId,
                taskId: config ? (config.profileUrl || config.url || window.location.pathname) : window.location.pathname,
                correct: !!(isCorrect || shieldUsed)
            });
            if (metrics.length > 300) {
                metrics.splice(0, metrics.length - 300);
            }
            localStorage.setItem(METRICS_STORAGE_KEY, JSON.stringify(metrics));

            if (isCorrect) {
                const total = parseInt(localStorage.getItem('totalSolvedTasks') || '0', 10) || 0;
                localStorage.setItem('totalSolvedTasks', String(total + 1));
                maybeShowTelegramCta(trainerId);
            }

            window.dispatchEvent(new CustomEvent('study-task-solved', {
                detail: { trainerId, isCorrect: isCorrect || shieldUsed, streak, shieldUsed, doubleXpActive }
            }));
        } catch (e) {
            // Ignore storage warnings
        }

        return {
            currentStreak: streak,
            maxStreak: record.maxStreak,
            maxRank: record.maxRank,
            shieldUsed
        };
    }

    function skipWithShield(trainerId) {
        try {
            const rawInv = localStorage.getItem('study_boosts_inventory');
            const inv = rawInv ? JSON.parse(rawInv) : {};
            if (inv && inv.streak_shield > 0) {
                inv.streak_shield--;
                localStorage.setItem('study_boosts_inventory', JSON.stringify(inv));
                showGiftToast(`🛡️ Задание пропущено со «Щитом серии»! Комбо сохранено! (Осталось: ${inv.streak_shield})`, 'success');
                window.dispatchEvent(new CustomEvent('study-boost-consumed', { detail: { boostId: 'streak_shield', remaining: inv.streak_shield } }));
                return true;
            }
        } catch(e) {}
        return false;
    }

    function setSessionStreak(trainerId, streak) {
        sessionStreaks[trainerId] = streak;
        saveTrainerRecord(trainerId, streak, false);
    }

    // Вспомогательная функция для всплывающего уведомления о подарке
    let __sessionSolvedForCta = 0;
    const TG_CTA_BOT = 'screpishik_ege_bot';
    const TG_CTA_KEY = 'neshkola_tg_cta_dismissed_v1';

    function maybeShowTelegramCta(trainerId) {
        if (typeof window === 'undefined' || typeof document === 'undefined') return;
        const path = String(window.location.pathname || '').toLowerCase();
        if (path.includes('homework.html') || path.includes('teacher.html') || path.includes('profile.html')) return;
        try {
            if (localStorage.getItem(TG_CTA_KEY) === '1') return;
        } catch (e) {}

        __sessionSolvedForCta++;
        if (__sessionSolvedForCta !== 7) return;
        if (document.getElementById('neshkola-tg-cta-card')) return;

        const safeId = String(trainerId || 'general').replace(/[^a-z0-9_-]/gi, '').slice(0, 40) || 'general';
        const botUrl = `https://t.me/${TG_CTA_BOT}?start=trainer_${encodeURIComponent(safeId)}`;

        const card = document.createElement('aside');
        card.id = 'neshkola-tg-cta-card';
        card.setAttribute('aria-label', 'Шпаргалка ОГЭ в Telegram');
        card.style.cssText = [
            'position:fixed',
            'right:18px',
            'bottom:18px',
            'z-index:9990',
            'max-width:340px',
            'width:calc(100vw - 36px)',
            'background:#ffffff',
            'color:#1e293b',
            'border:1px solid #cbd5e1',
            'border-radius:14px',
            'box-shadow:0 16px 36px rgba(15,23,42,0.22)',
            'padding:14px 16px',
            'font-family:Inter,Segoe UI,Arial,sans-serif',
            'line-height:1.45',
            'font-size:14px'
        ].join(';');

        card.innerHTML =
            '<button type="button" id="neshkola-tg-cta-close" aria-label="Закрыть" ' +
            'style="position:absolute;top:8px;right:10px;border:0;background:transparent;color:#64748b;font-size:20px;line-height:1;cursor:pointer;padding:2px 6px;">×</button>' +
            '<div style="font-weight:700;font-size:15px;color:#0f172a;margin:0 22px 6px 0;">Отличный темп — уже 7 задач!</div>' +
            '<div style="color:#334155;margin-bottom:10px;">Заберите бесплатную шпаргалку ОГЭ с главными формулами или запишитесь на разбор ошибок в Telegram.</div>' +
            `<a href="${botUrl}" target="_blank" rel="noopener noreferrer" id="neshkola-tg-cta-link" ` +
            'style="display:inline-flex;align-items:center;gap:6px;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:600;padding:8px 14px;border-radius:9px;font-size:13.5px;">Открыть бота в Telegram ↗</a>';

        document.body.appendChild(card);

        const dismiss = () => {
            try { localStorage.setItem(TG_CTA_KEY, '1'); } catch (e) {}
            card.remove();
        };
        const closeBtn = card.querySelector('#neshkola-tg-cta-close');
        const ctaLink = card.querySelector('#neshkola-tg-cta-link');
        if (closeBtn) closeBtn.addEventListener('click', dismiss);
        if (ctaLink) ctaLink.addEventListener('click', dismiss);
    }

    function showGiftToast(message, type) {
        let toast = document.getElementById('trainer-gift-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'trainer-gift-toast';
            toast.className = 'trainer-gift-toast';
            document.body.appendChild(toast);
        }

        toast.className = `trainer-gift-toast show ${type || 'info'}`;
        toast.innerHTML = `
            <div class="toast-content">
                <span class="toast-icon">${type === 'success' ? '🎁' : (type === 'locked' ? '🔒' : 'ℹ️')}</span>
                <span class="toast-text">${message}</span>
            </div>
        `;

        clearTimeout(window.__giftToastTimer);
        window.__giftToastTimer = setTimeout(() => {
            toast.classList.remove('show');
        }, 4500);
    }

    // Рендер вкладки «Серии и звания» в профиле
    function renderRanksSection(containerEl) {
        if (!containerEl) return;

        const records = getTrainerRecords();
        const trainers = getAllTrainers();

        let topStreak = 0;
        let topRank = 'Не начат';
        let activeCount = 0;
        let totalSolvedAll = 0;

        trainers.forEach(t => {
            const rec = records[t.id] || { maxStreak: 0, maxRank: 'Не начат', totalSolved: 0 };
            if (rec.maxStreak > topStreak) {
                topStreak = rec.maxStreak;
                topRank = rec.maxRank;
            }
            if (rec.maxStreak > 0 || rec.totalSolved > 0) {
                activeCount++;
            }
            totalSolvedAll += (rec.totalSolved || 0);
        });

        const claimedGifts = JSON.parse(localStorage.getItem('studyClaimedTrainerGifts') || '{}');

        // Карточки тренажёров
        const trainerCardsHtml = trainers.map(t => {
            const rec = records[t.id] || { maxStreak: 0, maxRank: 'Не начат', totalSolved: 0 };
            const streak = rec.maxStreak || 0;
            const rank = rec.maxRank && rec.maxRank !== 'Не начат' ? rec.maxRank : (streak > 0 ? getRankForStreak(t.id, streak) : 'Не начат');
            const nextTier = getNextTier(t.id, streak);

            // Состояние подарка (серия >= 50)
            const isClaimed = !!claimedGifts[t.id];
            const isUnlocked = streak >= 50 && !isClaimed;
            const isLocked = streak < 50 && !isClaimed;

            let giftClass = 'locked';
            let giftTitle = `Подарок заблокирован. Достигните серии = 50 (сейчас: ${streak}/50)`;
            if (isClaimed) {
                giftClass = 'claimed';
                giftTitle = 'Подарок уже получен (+500 XP)!';
            } else if (isUnlocked) {
                giftClass = 'unlocked';
                giftTitle = 'Подарок разблокирован! Нажмите, чтобы забрать +500 XP! 🎁';
            }

            const giftBtnHtml = `
                <button type="button" class="trainer-gift-btn ${giftClass}" data-trainer-id="${t.id}" data-trainer-name="${t.name}" data-streak="${streak}" title="${giftTitle}" aria-label="Подарок за серию 50 в тренажёре ${t.name}">
                    <span class="gift-icon">🎁</span>
                </button>
            `;

            let progressHtml = '';
            if (nextTier) {
                const diff = nextTier.min - streak;
                const prevMin = streak >= 1 ? (t.rankTiers.slice().reverse().find(tier => streak >= tier.min)?.min || 0) : 0;
                const range = nextTier.min - prevMin;
                const currentInRange = Math.max(0, streak - prevMin);
                const percent = Math.min(100, Math.round((currentInRange / range) * 100));

                progressHtml = `
                    <div class="trainer-progress-bar" title="Прогресс до звания: ${nextTier.title}">
                        <div class="trainer-progress-fill" style="width: ${percent}%;"></div>
                    </div>
                    <div class="trainer-next-target">
                        До «${nextTier.title}»: ещё <strong>${diff}</strong> подряд
                    </div>
                `;
            } else if (streak >= 25) {
                progressHtml = `
                    <div class="trainer-progress-bar">
                        <div class="trainer-progress-fill" style="width: 100%; background: linear-gradient(90deg, #f59e0b, #eab308);"></div>
                    </div>
                    <div class="trainer-next-target" style="color: #eab308; font-weight: bold;">
                        👑 Высшее звание достигнуто!
                    </div>
                `;
            } else {
                progressHtml = `
                    <div class="trainer-progress-bar">
                        <div class="trainer-progress-fill" style="width: 0%;"></div>
                    </div>
                    <div class="trainer-next-target">
                        Решай примеры без ошибок, чтобы открыть звания!
                    </div>
                `;
            }

            const streakBadgeClass = streak > 0 ? 'streak-highlight' : 'streak-muted';
            const totalSolved = rec.totalSolved || 0;
            const solvedBadgeClass = totalSolved > 0 ? 'solved-highlight' : 'streak-muted';

            return `
                <article class="trainer-item-card">
                    <div class="trainer-card-header">
                        <div class="trainer-card-title-group">
                            <span class="trainer-card-icon" aria-hidden="true">${t.icon}</span>
                            <div class="trainer-title-wrap">
                                <h3 class="trainer-card-name">${t.name}</h3>
                                <span class="trainer-card-badge">${t.category} · ${t.classNum}</span>
                            </div>
                        </div>
                        ${giftBtnHtml}
                    </div>

                    <p class="trainer-card-desc">${t.description}</p>

                    <div class="trainer-stats-row">
                        <div class="trainer-stat-col">
                            <span class="trainer-stat-title">Макс. серия:</span>
                            <div class="trainer-stat-value ${streakBadgeClass}">
                                <span>🔥</span>
                                <span>${streak}</span>
                            </div>
                        </div>
                        <div class="trainer-stat-col">
                            <span class="trainer-stat-title">Всего решено:</span>
                            <div class="trainer-stat-value ${solvedBadgeClass}">
                                <span>✅</span>
                                <span>${totalSolved}</span>
                            </div>
                        </div>
                        <div class="trainer-stat-col full-width">
                            <span class="trainer-stat-title">Макс. звание:</span>
                            <div class="trainer-stat-value" style="font-size: 13px; font-weight: 700;">
                                ${rank !== 'Не начат' ? rank : '<span style="color: var(--profile-muted);">—</span>'}
                            </div>
                        </div>
                    </div>

                    <div style="margin-bottom: 16px;">
                        ${progressHtml}
                    </div>

                    <a href="${t.profileUrl}" class="trainer-card-action">
                        <span>Тренироваться</span>
                        <span aria-hidden="true">➔</span>
                    </a>
                </article>
            `;
        }).join('');

        containerEl.innerHTML = `
            <div class="trainer-ranks-card">
                <div class="trainer-ranks-header">
                    <h2 class="profile-heading" style="margin-bottom: 6px;">Серии и звания в тренажёрах</h2>
                    <p class="profile-subtitle" style="margin-bottom: 0;">
                        Твои рекорды непрерывных правильных ответов и звания во всех тренажёрах платформы.
                    </p>
                </div>

                <div class="trainer-ranks-summary">
                    <div class="trainer-summary-item">
                        <div class="trainer-summary-label">Лучшая серия на платформе</div>
                        <div class="trainer-summary-val" style="color: #ea580c;">
                            <span>🔥</span>
                            <span>${topStreak}</span>
                        </div>
                    </div>
                    <div class="trainer-summary-item">
                        <div class="trainer-summary-label">Высшее звание</div>
                        <div class="trainer-summary-val" style="font-size: 17px;">
                            ${topRank !== 'Не начат' ? topRank : '<span style="color: var(--profile-muted);">Пока не получено</span>'}
                        </div>
                    </div>
                    <div class="trainer-summary-item">
                        <div class="trainer-summary-label">Решено задач за всё время</div>
                        <div class="trainer-summary-val" style="color: #10b981;">
                            <span>✅</span>
                            <span>${totalSolvedAll}</span>
                        </div>
                    </div>
                    <div class="trainer-summary-item">
                        <div class="trainer-summary-label">Активных тренажёров</div>
                        <div class="trainer-summary-val">
                            <span>🎯</span>
                            <span>${activeCount} / ${trainers.length}</span>
                        </div>
                    </div>
                </div>

                <div class="trainer-grid-list">
                    ${trainerCardsHtml}
                </div>
            </div>
        `;

        // Обработка кликов по кнопкам подарков
        containerEl.querySelectorAll('.trainer-gift-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();

                const trainerId = btn.getAttribute('data-trainer-id');
                const trainerName = btn.getAttribute('data-trainer-name') || 'Тренажёр';
                const streakVal = parseInt(btn.getAttribute('data-streak') || '0', 10);
                const currentClaimed = JSON.parse(localStorage.getItem('studyClaimedTrainerGifts') || '{}');

                if (currentClaimed[trainerId]) {
                    showGiftToast(`✓ Награда (+500 XP) за серию 50 в тренажёре «${trainerName}» уже получена!`, 'info');
                    return;
                }

                if (streakVal < 50) {
                    showGiftToast(`🔒 Подарок заблокирован. Достигните серии = 50 в тренажёре «${trainerName}» (текущая серия: ${streakVal}/50 🔥).`, 'locked');
                    return;
                }

                // Серия >= 50: выдаём +500 XP!
                currentClaimed[trainerId] = true;
                localStorage.setItem('studyClaimedTrainerGifts', JSON.stringify(currentClaimed));

                if (typeof window.addProfileBonusXp === 'function') {
                    window.addProfileBonusXp(500);
                } else {
                    const curBonus = parseInt(localStorage.getItem('studyBonusXp') || '0', 10) || 0;
                    localStorage.setItem('studyBonusXp', String(curBonus + 500));
                    if (typeof window.refreshProfileExperience === 'function') {
                        window.refreshProfileExperience();
                    } else {
                        const expTotal = document.getElementById('experience-total');
                        if (expTotal) {
                            const curText = expTotal.textContent || '0';
                            const curNum = parseInt(curText.replace(/\D/g, '') || '0', 10);
                            expTotal.textContent = `${curNum + 500} XP`;
                        }
                    }
                }

                // Обновляем визуальное состояние кнопки
                btn.classList.remove('unlocked');
                btn.classList.add('claimed');
                btn.title = 'Подарок уже получен (+500 XP)!';

                showGiftToast(`🎉 Поздравляем! Вы получили +500 XP за серию 50 в тренажёре «${trainerName}»!`, 'success');
            });
        });
    }

    function getStats(trainerId) {
        const records = getTrainerRecords();
        const cur = records[trainerId] || { maxStreak: 0, totalSolved: 0, maxRank: 'Не начат' };
        const streak = sessionStreaks[trainerId] || 0;
        return {
            streak,
            maxStreak: cur.maxStreak || 0,
            totalSolved: cur.totalSolved || 0,
            currentRank: { title: (cur.maxRank && cur.maxRank !== 'Не начат') ? cur.maxRank.replace(/[👑🧙💎🥇🥈🥉]/g, '').trim() : 'Новичок' }
        };
    }

    function getSessionStreak(trainerId) {
        return sessionStreaks[trainerId] || 0;
    }

    function getRecord(trainerId) {
        const records = getTrainerRecords();
        return records[trainerId] || { maxStreak: 0, totalSolved: 0, maxRank: 'Не начат' };
    }

    function getRank(trainerId, streak) {
        return getRankForStreak(trainerId, streak);
    }

    return {
        TRAINERS,
        getTrainerConfig,
        getAllTrainers,
        getRankForStreak,
        getNextTier,
        getTrainerRecords,
        getRecord,
        getRank,
        saveTrainerRecord,
        recordAttempt,
        recordAnswer: recordAttempt,
        getStats,
        getSessionStreak,
        skipWithShield,
        setSessionStreak,
        renderRanksSection
    };
}));
