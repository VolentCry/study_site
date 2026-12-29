'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const BASE_URL = 'https://my-neshkola.ru';
const TASKS_DIR = path.join(ROOT, 'tasks');
const DATE_MODIFIED = '2026-12-29';

function toPosix(p) {
  return p.split(path.sep).join('/');
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtNum(n) {
  if (Number.isInteger(n)) return String(n);
  return String(Number(n.toFixed(2))).replace('.', ',');
}

function fmtAttrNum(n) {
  if (Number.isInteger(n)) return String(n);
  return String(Number(n.toFixed(2)));
}

function gcd(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b !== 0) {
    const t = b;
    b = a % b;
    a = t;
  }
  return a || 1;
}

const SECTION_META = {
  complex_conditions_tasks: {
    name: 'Задачи со сложными условиями',
    anchor: 'complex-conditions-section',
    level: '4–5 класс',
    teaches: 'Решение многошаговых текстовых задач на части и остаток',
    related: { url: 'pages/maths/math_4.html', label: 'Тренажёры и темы 4 класса' },
  },
  cost_tasks: {
    name: 'Формула стоимости',
    anchor: 'cost-section',
    level: '3–4 класс',
    teaches: 'Применение формулы стоимости C = a × n',
    related: { url: 'tasks/cost_tasks/theory.html', label: 'Теория: формула стоимости' },
  },
  equations_tasks: {
    name: 'Текстовые задачи на уравнения',
    anchor: 'expressions-section',
    level: '4–5 класс',
    teaches: 'Составление и решение линейных уравнений по тексту задачи',
    related: { url: 'pages/maths/math_5.html', label: 'Тренажёры и темы 5 класса' },
  },
  expressions_tasks: {
    name: 'Выражения и уравнения',
    anchor: 'expressions-section',
    level: '4–5 класс',
    teaches: 'Порядок действий в выражениях и нахождение корня уравнения',
    related: { url: 'pages/maths/math_4.html', label: 'Тренажёры и темы 4 класса' },
  },
  inequalities_tasks: {
    name: 'Неравенства',
    anchor: 'inequalities-section',
    level: '4–5 класс',
    teaches: 'Работа со строгими и нестрогими неравенствами на целых числах',
    related: { url: 'pages/maths/math_4.html', label: 'Тренажёры и темы 4 класса' },
  },
  logics_tasks: {
    name: 'Логические задачи',
    anchor: 'logics-section',
    level: '3–4 класс',
    teaches: 'Логическое рассуждение и текстовые задачи на сравнение',
    related: { url: 'pages/maths/math_4.html', label: 'Тренажёры и темы 4 класса' },
  },
  multiplication_tasks: {
    name: 'Умножение и деление',
    anchor: 'multiplication-section',
    level: '3–4 класс',
    teaches: 'Применение умножения, деления, периметра и объёма в задачах',
    related: { url: 'pages/maths/math_4.html', label: 'Тренажёры и темы 4 класса' },
  },
  reduction_of_fractions: {
    name: 'Сокращение дробей',
    anchor: 'reduction-of-fractions-section',
    level: '5 класс',
    teaches: 'Сокращение обыкновенных дробей с помощью наибольшего общего делителя (НОД)',
    related: { url: 'pages/maths/math_5.html', label: 'Тренажёры и темы 5 класса' },
  },
  sales_tasks: {
    name: 'Скидки и выгодная покупка',
    anchor: 'sales-section',
    level: '5–6 класс',
    teaches: 'Вычисление скидок в процентах и выбор минимальной стоимости покупки',
    related: { url: 'pages/maths/math_5.html', label: 'Тренажёры и темы 5 класса' },
  },
  shares_and_percentages: {
    name: 'Доли и проценты',
    anchor: 'shares-and-percentages',
    level: '4–5 класс',
    teaches: 'Нахождение доли, дроби и процента от числа',
    related: { url: 'pages/maths/math_5.html', label: 'Тренажёры и темы 5 класса' },
  },
  way_tasks: {
    name: 'Формула пути',
    anchor: 'way-section',
    level: '3–4 класс',
    teaches: 'Применение формулы пути S = v × t',
    related: { url: 'pages/maths/math_4.html', label: 'Тренажёры и темы 4 класса' },
  },
};

// Exact duplicate pages -> canonical original path
const DUPLICATES = new Map();
for (let i = 7; i <= 15; i++) {
  DUPLICATES.set(
    `tasks/logics_tasks/medium_tasks/task${i}.html`,
    `tasks/logics_tasks/easy_tasks/task${i}.html`
  );
}
for (let i = 1; i <= 6; i++) {
  DUPLICATES.set(
    `tasks/shares_and_percentages/shares/medium_tasks/task${i}.html`,
    `tasks/shares_and_percentages/shares/easy_tasks/task${i}.html`
  );
}

// Explicit verified solutions for word/logic tasks
// Format: [answer (string), [step1, step2, ...], displayAnswer (optional)]
const EXPLICIT_SOLUTIONS = {
  // complex_conditions_tasks/easy_tasks
  'tasks/complex_conditions_tasks/easy_tasks/task1.html': ['1', [
    'Найдём массу 10 пакетов по 2 кг: 10 × 2 = 20 кг.',
    'Вычтем эту массу из общего веса: 24 − 20 = 4 кг приходится на пакеты по 4 кг.',
    'Найдём количество пакетов по 4 кг: 4 ÷ 4 = 1 пакет.',
  ], '1 пакет'],
  'tasks/complex_conditions_tasks/easy_tasks/task2.html': ['5', [
    'Переведём общий вес в граммы: 3 кг = 3000 г.',
    'Найдём массу 5 пачек по 400 г: 5 × 400 = 2000 г.',
    'Найдём остаток: 3000 − 2000 = 1000 г.',
    'Разделим на вес одной маленькой пачки: 1000 ÷ 200 = 5 пачек.',
  ], '5 пачек'],
  'tasks/complex_conditions_tasks/easy_tasks/task3.html': ['4', [
    'Найдём объём сока в 8 пакетах по 2 л: 8 × 2 = 16 л.',
    'Вычтем из общего объёма: 20 − 16 = 4 л.',
    'Так как оставшийся сок разлит по 1 литру, получаем 4 ÷ 1 = 4 пакета.',
  ], '4 пакета'],
  'tasks/complex_conditions_tasks/easy_tasks/task4.html': ['4', [
    'Найдём стоимость 4 билетов по 900 рублей: 4 × 900 = 3600 рублей.',
    'Найдём оставшуюся сумму: 6000 − 3600 = 2400 рублей.',
    'Разделим на цену одного билета по 600 рублей: 2400 ÷ 600 = 4 билета.',
  ], '4 билета'],
  'tasks/complex_conditions_tasks/easy_tasks/task5.html': ['20', [
    'Переведём общий вес в граммы: 15 кг = 15 000 г.',
    'Найдём массу 20 коробок по 500 г: 20 × 500 = 10 000 г.',
    'Остаток массы: 15 000 − 10 000 = 5000 г.',
    'Количество коробок по 250 г: 5000 ÷ 250 = 20 коробок.',
  ], '20 коробок'],
  'tasks/complex_conditions_tasks/easy_tasks/task6.html': ['10', [
    'Найдём массу 15 мешков по 4 кг: 15 × 4 = 60 кг.',
    'Остаток массы: 80 − 60 = 20 кг.',
    'Количество мешков по 2 кг: 20 ÷ 2 = 10 мешков.',
  ], '10 мешков'],
  'tasks/complex_conditions_tasks/easy_tasks/task7.html': ['5', [
    'Найдём общую длину 6 лент по 5 м: 6 × 5 = 30 м.',
    'Остаток длины: 40 − 30 = 10 м.',
    'Количество лент по 2 м: 10 ÷ 2 = 5 лент.',
  ], '5 лент'],
  'tasks/complex_conditions_tasks/easy_tasks/task8.html': ['6', [
    'Переведём общий вес в граммы: 5 кг = 5000 г.',
    'Найдём массу 4 упаковок по 800 г: 4 × 800 = 3200 г.',
    'Остаток массы: 5000 − 3200 = 1800 г.',
    'Количество упаковок по 300 г: 1800 ÷ 300 = 6 упаковок.',
  ], '6 упаковок'],
  'tasks/complex_conditions_tasks/easy_tasks/task9.html': ['2', [
    'Найдём число книг на первых 4 полках: 4 × 25 = 100 книг.',
    'Осталось расставить: 140 − 100 = 40 книг.',
    'Количество полок по 20 книг: 40 ÷ 20 = 2 полки.',
  ], '2 полки'],
  'tasks/complex_conditions_tasks/easy_tasks/task10.html': ['3', [
    'Найдём массу 3 посылок по 4 кг: 3 × 4 = 12 кг.',
    'Остаток массы: 18 − 12 = 6 кг.',
    'Количество посылок по 2 кг: 6 ÷ 2 = 3 посылки.',
  ], '3 посылки'],

  // cost_tasks/easy_tasks
  'tasks/cost_tasks/easy_tasks/task1.html': ['100', ['Используем формулу стоимости C = a × n.', 'Умножаем цену одного меча на количество: 20 × 5 = 100 изумрудов.'], '100 изумрудов'],
  'tasks/cost_tasks/easy_tasks/task2.html': ['36', ['Используем формулу стоимости C = a × n.', 'Умножаем цену за один стак на число стаков: 12 × 3 = 36 железных слитков.'], '36 железных слитков'],
  'tasks/cost_tasks/easy_tasks/task3.html': ['42', ['Одна полка стоит 6 изумрудов, нужно 7 полок.', '6 × 7 = 42 изумруда.'], '42 изумруда'],
  'tasks/cost_tasks/easy_tasks/task4.html': ['50', ['Одно яблоко стоит 5 алмазов, куплено 10 яблок.', '5 × 10 = 50 алмазов.'], '50 алмазов'],
  'tasks/cost_tasks/easy_tasks/task5.html': ['32', ['Одно ведро лавы стоит 4 железных слитка, нужно 8 вёдер.', '4 × 8 = 32 железных слитка.'], '32 железных слитка'],
  'tasks/cost_tasks/easy_tasks/task6.html': ['6', ['Узнаём, сколько наборов по 5 стрел содержится в 15 стрелах: 15 ÷ 5 = 3 набора.', 'Каждый набор стоит 2 изумруда: 3 × 2 = 6 изумрудов.'], '6 изумрудов'],
  'tasks/cost_tasks/easy_tasks/task7.html': ['18', ['Одна книга стоит 3 изумруда, куплено 6 книг.', '3 × 6 = 18 изумрудов.'], '18 изумрудов'],
  'tasks/cost_tasks/easy_tasks/task8.html': ['72', ['Одна алмазная кирка стоит 18 изумрудов, нужно 4 кирки.', '18 × 4 = 72 изумруда.'], '72 изумруда'],
  'tasks/cost_tasks/easy_tasks/task9.html': ['48', ['Одна книга стоит 12 изумрудов, нужно 4 книги.', '12 × 4 = 48 изумрудов.'], '48 изумрудов'],
  'tasks/cost_tasks/easy_tasks/task10.html': ['28', ['Стоимость 8 тыкв: 8 × 2 = 16 изумрудов.', 'Стоимость 4 арбузов: 4 × 3 = 12 изумрудов.', 'Итого: 16 + 12 = 28 изумрудов.'], '28 изумрудов'],
  'tasks/cost_tasks/easy_tasks/task11.html': ['25', ['Цена алмазной кирки — 15 изумрудов, алмазной лопаты — 10 изумрудов.', 'Складываем стоимости нужных предметов (меч не покупаем): 15 + 10 = 25 изумрудов.'], '25 изумрудов'],
  'tasks/cost_tasks/easy_tasks/task12.html': ['52', ['Один лук стоит 20 изумрудов.', 'Четыре колчана стрел стоят: 4 × 8 = 32 изумруда.', 'Общая стоимость: 20 + 32 = 52 изумруда.'], '52 изумруда'],
  'tasks/cost_tasks/easy_tasks/task13.html': ['60', ['Цена железного нагрудника — 25 изумрудов, шлема — 35 изумрудов.', 'Складываем стоимости (ботинки не покупаем): 25 + 35 = 60 изумрудов.'], '60 изумрудов'],
  'tasks/cost_tasks/easy_tasks/task14.html': ['42', ['Стоимость 3 карт сокровищ: 3 × 12 = 36 изумрудов.', 'Стоимость 1 компаса — 6 изумрудов.', 'Итого: 36 + 6 = 42 изумруда.'], '42 изумруда'],
  'tasks/cost_tasks/easy_tasks/task15.html': ['64', ['Один блок стоит 4 изумруда, нужно 16 блоков.', '4 × 16 = 64 изумруда.'], '64 изумруда'],
  'tasks/cost_tasks/easy_tasks/task16.html': ['55', ['Стоимость 5 красной шерсти: 5 × 5 = 25 изумрудов.', 'Стоимость 5 синей шерсти: 5 × 6 = 30 изумрудов.', 'Итого (жёлтая шерсть не нужна): 25 + 30 = 55 изумрудов.'], '55 изумрудов'],
  'tasks/cost_tasks/easy_tasks/task17.html': ['85', ['Одно зелье силы стоит 35 изумрудов.', 'Два зелья регенерации стоят: 2 × 25 = 50 изумрудов.', 'Общая стоимость: 35 + 50 = 85 изумрудов.'], '85 изумрудов'],
  'tasks/cost_tasks/medium_tasks/task1.html': ['59, 1', [
    'Стоимость 3 алмазных мечей: 3 × 15 = 45 изумрудов.',
    'Стоимость 2 золотых яблок: 2 × 7 = 14 изумрудов.',
    'Всего потрачено: 45 + 14 = 59 изумрудов.',
    'Остаток: 60 − 59 = 1 изумруд.',
  ], '59, 1'],

  // equations_tasks/easy_tasks
  'tasks/equations_tasks/easy_tasks/task1.html': ['9', ['Пусть x — задуманное число.', 'По условию: 5x − 3x = 18.', '2x = 18 ⇒ x = 18 ÷ 2 = 9.', 'Проверка: 3 × 9 = 27, 5 × 9 = 45, 45 − 27 = 18.'], '9'],
  'tasks/equations_tasks/easy_tasks/task2.html': ['9', ['Пусть x — исходное количество яблок.', 'По условию: 4x = x + 27.', '3x = 27 ⇒ x = 27 ÷ 3 = 9.', 'Проверка: 4 × 9 = 36, 36 − 9 = 27.'], '9 яблок'],
  'tasks/equations_tasks/easy_tasks/task3.html': ['10', ['Пусть x — задуманное число.', 'Составим уравнение: 3 × (x + 7) = 2x + 31.', 'Раскроем скобки: 3x + 21 = 2x + 31.', 'x = 31 − 21 = 10.'], '10'],
  'tasks/equations_tasks/easy_tasks/task4.html': ['6', ['Пусть x — исходное число.', 'Составим уравнение: 6 × (x − 4) = 2x.', 'Раскроем скобки: 6x − 24 = 2x ⇒ 4x = 24.', 'x = 24 ÷ 4 = 6.'], '6'],
  'tasks/equations_tasks/easy_tasks/task5.html': ['5', ['Пусть x — задуманное число.', 'Составим уравнение: 2x + 15 = 5x.', '3x = 15 ⇒ x = 15 ÷ 3 = 5.'], '5'],
  'tasks/equations_tasks/easy_tasks/task6.html': ['18', ['Пусть x — исходное число.', 'По условию: x − x ÷ 3 = 12, то есть 2/3 числа равны 12.', 'Тогда 1/3 числа равна 12 ÷ 2 = 6.', 'Само число: x = 6 × 3 = 18.'], '18'],
  'tasks/equations_tasks/easy_tasks/task7.html': ['10', ['Пусть x — число на доске.', 'Составим уравнение: 6x − 2x = 40.', '4x = 40 ⇒ x = 40 ÷ 4 = 10.'], '10'],
  'tasks/equations_tasks/easy_tasks/task8.html': ['18', ['Пусть x — задуманное число.', 'Тогда x + 0,5x = 27, то есть 1,5x = 27.', 'x = 27 ÷ 1,5 = 18.', 'Проверка: 18 + 9 = 27.'], '18'],
  'tasks/equations_tasks/easy_tasks/task9.html': ['12', ['Пусть x — меньшее число, тогда большее равно 4x.', 'Сумма чисел: x + 4x = 60 ⇒ 5x = 60.', 'x = 60 ÷ 5 = 12.'], '12'],
  'tasks/equations_tasks/easy_tasks/task10.html': ['17', ['Пусть x — задуманное число.', 'Составим уравнение: 3 × (x − 5) = 2x + 2.', 'Раскроем скобки: 3x − 15 = 2x + 2.', 'x = 2 + 15 = 17.'], '17'],

  // logics_tasks/easy_tasks
  'tasks/logics_tasks/easy_tasks/task1.html': ['8', ['У Стива 6 домов, у Алекс на 2 больше.', '6 + 2 = 8 домов.'], '8 домов'],
  'tasks/logics_tasks/easy_tasks/task2.html': ['4', ['У Стива 7 алмазов, у Алекс на 3 меньше.', '7 − 3 = 4 алмаза.'], '4 алмаза'],
  'tasks/logics_tasks/easy_tasks/task3.html': ['12', ['Внимательно читаем вопрос: спрашивают только про овощи.', 'Яблоки — это фрукты, поэтому их не учитываем.', 'Овощи: 5 морковок + 7 картошек = 12 овощей.'], '12 овощей'],
  'tasks/logics_tasks/easy_tasks/task4.html': ['6', ['Всего посажено 10 деревьев, выросли 4.', 'Не выросло: 10 − 4 = 6 деревьев.'], '6 деревьев'],
  'tasks/logics_tasks/easy_tasks/task5.html': ['6', ['У Стива 3 кирки, а «в 2 раза больше» означает умножение на 2.', '3 × 2 = 6 кирок.'], '6 кирок'],
  'tasks/logics_tasks/easy_tasks/task6.html': ['9', ['Складываем количество железных и золотых руд.', '5 + 4 = 9 руд.'], '9 руд'],
  'tasks/logics_tasks/easy_tasks/task7.html': ['5', ['Было 9 буханок, отдали 4.', '9 − 4 = 5 буханок.'], '5 буханок'],
  'tasks/logics_tasks/easy_tasks/task8.html': ['8', ['Стив поймал 6 рыб, Алекс — на 2 больше.', '6 + 2 = 8 рыб.'], '8 рыб'],
  'tasks/logics_tasks/easy_tasks/task9.html': ['11', ['В соседней деревне: 3 + 5 = 8 жителей.', 'В двух деревнях вместе: 3 + 8 = 11 жителей.'], '11 жителей'],
  'tasks/logics_tasks/easy_tasks/task10.html': ['7', ['Было 12 блоков, сломали 5.', '12 − 5 = 7 блоков.'], '7 блоков'],
  'tasks/logics_tasks/easy_tasks/task11.html': ['3', ['Было 10 стрел, потрачено 7.', '10 − 7 = 3 стрелы.'], '3 стрелы'],
  'tasks/logics_tasks/easy_tasks/task12.html': ['6', ['Чтобы узнать, на сколько больше, вычитаем меньшее число из большего.', '8 − 2 = 6 цветов.'], 'на 6 цветов'],
  'tasks/logics_tasks/easy_tasks/task13.html': ['7', ['Складываем железные и золотые мечи.', '4 + 3 = 7 мечей.'], '7 мечей'],
  'tasks/logics_tasks/easy_tasks/task14.html': ['10', ['Алекс взяла столько же, сколько Стив — 5 факелов.', 'Вместе: 5 + 5 = 10 факелов.'], '10 факелов'],
  'tasks/logics_tasks/easy_tasks/task15.html': ['4', ['Алекс построила 7 лестниц, Стив — на 3 меньше.', '7 − 3 = 4 лестницы.'], '4 лестницы'],

  // logics_tasks/medium_tasks (unique 1..6)
  'tasks/logics_tasks/medium_tasks/task1.html': ['Крипер', ['Стив работал дольше всех (1-е место по времени).', 'Алекс работала меньше всех (3-е место).', 'Значит, среднее время (2-е место) работал Крипер.'], 'Крипер'],
  'tasks/logics_tasks/medium_tasks/task2.html': ['7', ['Всего слитков в сундуке: 3 + 5 + 7 = 15.', 'Стив взял столько железных, сколько было золотых: 3 слитка.', 'Алекс взяла столько алмазных, сколько изначально было железных: 5 слитков.', 'Осталось: 15 − 3 − 5 = 7 слитков.'], '7 слитков'],
  'tasks/logics_tasks/medium_tasks/task3.html': ['Стив', ['У Стива стало: 8 − 1 = 7 яблок.', 'У Алекс стало: 6 + 1 − 2 = 5 яблок.', 'У Эндермена стало: 4 + 2 = 6 яблок.', 'Больше всего яблок (7) у Стива.'], 'Стив'],
  'tasks/logics_tasks/medium_tasks/task4.html': ['9', ['В 3 домах живёт по 2 жителя: 3 × 2 = 6 жителей.', 'В четвёртом доме живут 3 жителя.', 'Всего: 6 + 3 = 9 жителей.'], '9 жителей'],
  'tasks/logics_tasks/medium_tasks/task5.html': ['Пятый', ['Песок должен стоять между камнем и землёй — образуется тройка «камень, песок, земля» (позиции 1, 2, 3).', 'Дерево не может стоять рядом с камнем, поэтому оно ставится на 4-е место.', 'Для глины остаётся 5-е место — она стоит пятой.'], 'Пятый'],
  'tasks/logics_tasks/medium_tasks/task6.html': ['Каменная', ['По условию железная кирка не самая тяжёлая, а деревянная — не самая лёгкая.', 'Подходит порядок убывания веса: каменная → деревянная → железная.', 'Значит, самая тяжёлая кирка — каменная.'], 'Каменная'],

  // multiplication_tasks/easy_tasks
  'tasks/multiplication_tasks/easy_tasks/task1.html': ['48', ['В каждом ряду 8 блоков, всего 6 рядов.', '8 × 6 = 48 блоков.'], '48 блоков'],
  'tasks/multiplication_tasks/easy_tasks/task2.html': ['36', ['Находим площадь дорожки: длина × ширина.', '12 × 3 = 36 блоков.'], '36 блоков'],
  'tasks/multiplication_tasks/easy_tasks/task3.html': ['21', ['На 1 полку нужно 3 книги, всего 7 полок.', '3 × 7 = 21 книга.'], '21 книга'],
  'tasks/multiplication_tasks/easy_tasks/task4.html': ['576', ['В 1 стаке 64 доски, всего 9 стаков.', '9 × 64 = 9 × 60 + 9 × 4 = 540 + 36 = 576 досок.'], '576 досок'],
  'tasks/multiplication_tasks/easy_tasks/task5.html': ['30', ['Стив и Алекс строят по 3 лодки каждый: 2 × 3 = 6 лодок.', 'На каждую нужно 5 досок: 6 × 5 = 30 досок.'], '30 досок'],
  'tasks/multiplication_tasks/easy_tasks/task6.html': ['20', ['Считаем количество блоков грядки (площадь).', '4 × 5 = 20 семян.'], '20 семян'],
  'tasks/multiplication_tasks/easy_tasks/task7.html': ['15', ['Делим нужный объём на объём одного ведра.', '15 ÷ 1 = 15 вёдер.'], '15 вёдер'],
  'tasks/multiplication_tasks/easy_tasks/task8.html': ['42', ['В стене 7 рядов по 6 кирпичей.', '7 × 6 = 42 кирпича.'], '42 кирпича'],
  'tasks/multiplication_tasks/easy_tasks/task9.html': ['36', ['Считаем площадь крыши: длина × ширина.', '9 × 4 = 36 блоков.'], '36 блоков'],
  'tasks/multiplication_tasks/easy_tasks/task10.html': ['40', ['На 1 яблоко нужно 8 слитков, нужно 5 яблок.', '8 × 5 = 40 слитков золота.'], '40 слитков'],
  'tasks/multiplication_tasks/easy_tasks/task11.html': ['40', ['5 грядок по 8 морковок в каждой.', '5 × 8 = 40 морковок.'], '40 морковок'],
  'tasks/multiplication_tasks/easy_tasks/task12.html': ['42', ['На 1 портал нужно 14 блоков обсидиана, нужно 3 портала.', '14 × 3 = 42 блока.'], '42 блока'],
  'tasks/multiplication_tasks/easy_tasks/task13.html': ['148', ['В 4 сундуках поместится: 4 × 27 = 108 предметов.', 'В 2 бочках поместится: 2 × 20 = 40 предметов.', 'Всего: 108 + 40 = 148 предметов.'], '148 предметов'],
  'tasks/multiplication_tasks/easy_tasks/task14.html': ['36', ['На 1 кровать нужно 3 + 3 = 6 блоков (досок и шерсти).', 'Для 6 кроватей: 6 × 6 = 36 блоков (18 досок и 18 шерсти).'], '36 блоков'],
  'tasks/multiplication_tasks/easy_tasks/task15.html': ['48', ['На 1 лестницу нужно 6 досок, всего 8 лестниц.', '6 × 8 = 48 досок.'], '48 досок'],
  'tasks/multiplication_tasks/easy_tasks/task16.html': ['60', ['Находим объём пола: длина × ширина × толщина.', '6 × 5 × 2 = 60 блоков шерсти.'], '60 блоков'],
  'tasks/multiplication_tasks/easy_tasks/task17.html': ['40', ['10 столбов по 4 блока в каждом.', '10 × 4 = 40 блоков.'], '40 блоков'],
  'tasks/multiplication_tasks/easy_tasks/task18.html': ['19', ['На 5 вёдер нужно: 5 × 3 = 15 слитков.', 'На 2 ножниц нужно: 2 × 2 = 4 слитка.', 'Всего: 15 + 4 = 19 слитков.'], '19 слитков'],
  'tasks/multiplication_tasks/easy_tasks/task19.html': ['44', ['Считаем площадь стены: высота × длина.', '4 × 11 = 44 блока.'], '44 блока'],
  'tasks/multiplication_tasks/easy_tasks/task20.html': ['384', ['6 стаков по 64 угля в каждом.', '6 × 64 = 6 × 60 + 6 × 4 = 360 + 24 = 384 угля.'], '384'],
  'tasks/multiplication_tasks/easy_tasks/task21.html': ['56', ['На 1 карту нужно 8 листов, всего 7 карт.', '8 × 7 = 56 листов.'], '56 листов'],
  'tasks/multiplication_tasks/easy_tasks/task22.html': ['30', ['Считаем площадь дорожки: длина × ширина.', '15 × 2 = 30 блоков.'], '30 блоков'],
  'tasks/multiplication_tasks/easy_tasks/task23.html': ['60', ['12 лодок по 5 досок на каждую.', '12 × 5 = 60 досок.'], '60 досок'],
  'tasks/multiplication_tasks/easy_tasks/task24.html': ['28', ['Забор идёт по периметру прямоугольника 8 × 6.', 'P = 2 × (8 + 6) = 2 × 14 = 28 блоков.'], '28 блоков'],
  'tasks/multiplication_tasks/easy_tasks/task25.html': ['7', ['Делим общее число предметов на число предметов за 1 уголь.', '56 ÷ 8 = 7 углей.'], '7'],
  'tasks/multiplication_tasks/easy_tasks/task26.html': ['27', ['3 ряда по 9 арбузов.', '3 × 9 = 27 арбузов.'], '27 арбузов'],
  'tasks/multiplication_tasks/easy_tasks/task27.html': ['120', ['10 этажей по 12 блоков на каждом.', '10 × 12 = 120 блоков.'], '120 блоков'],
  'tasks/multiplication_tasks/easy_tasks/task28.html': ['72', ['На 1 рамку нужно 8 палок, всего 9 рамок.', '8 × 9 = 72 палки.'], '72 палки'],
  'tasks/multiplication_tasks/easy_tasks/task29.html': ['20', ['4 набора по 5 предметов в каждом.', '4 × 5 = 20 инструментов.'], '20 инструментов'],
  'tasks/multiplication_tasks/easy_tasks/task30.html': ['60', ['Считаем площадь моста: длина × ширина.', '20 × 3 = 60 блоков.'], '60 блоков'],
  'tasks/multiplication_tasks/easy_tasks/task31.html': ['28', ['Ограда идёт по периметру прямоугольника 10 × 4.', 'P = 2 × (10 + 4) = 2 × 14 = 28 блоков.'], '28 блоков'],
  'tasks/multiplication_tasks/easy_tasks/task32.html': ['448', ['7 стаков по 64 блока.', '7 × 64 = 7 × 60 + 7 × 4 = 420 + 28 = 448 блоков.'], '448 блоков'],
  'tasks/multiplication_tasks/easy_tasks/task33.html': ['48', ['На 1 сундук нужно 8 досок, всего 6 сундуков.', '8 × 6 = 48 досок.'], '48 досок'],
  'tasks/multiplication_tasks/easy_tasks/task34.html': ['24', ['12 ступеней по 2 блока на каждую.', '12 × 2 = 24 блока.'], '24 блока'],
  'tasks/multiplication_tasks/easy_tasks/task35.html': ['6', ['3 друга, на каждый меч нужно 2 алмаза.', '3 × 2 = 6 алмазов.'], '6 алмазов'],
  'tasks/multiplication_tasks/easy_tasks/task36.html': ['5', ['На 1 торт нужно 1 ведро молока, нужно 5 тортов.', '5 × 1 = 5 вёдер молока.'], '5 вёдер'],
  'tasks/multiplication_tasks/easy_tasks/task37.html': ['12', ['Вместимость увеличили в 3 раза: умножаем 4 на 3.', '4 × 3 = 12 человек.'], '12 человек'],

  // multiplication_tasks/medium_tasks
  'tasks/multiplication_tasks/medium_tasks/task1.html': ['36000', ['Находим объём бассейна: 6 × 3 × 2 = 36 м³.', 'Переводим кубические метры в литры (в 1 м³ — 1000 л): 36 × 1000 = 36 000 литров.'], '36 000 литров'],
  'tasks/multiplication_tasks/medium_tasks/task2.html': ['84', ['Всего кустов: 4 × 7 = 28 кустов.', 'Общий урожай: 28 × 3 = 84 кг картофеля.'], '84 кг'],
  'tasks/multiplication_tasks/medium_tasks/task3.html': ['30', ['Считаем площадь дорожки: 15 × 2 = 30 м².', 'Так как каждый блок покрывает 1 м², понадобится 30 блоков.'], '30 блоков'],
  'tasks/multiplication_tasks/medium_tasks/task4.html': ['192', ['Всего блоков в башне: 12 × 8 = 96 блоков.', 'Масса всей башни: 96 × 2 = 192 кг.'], '192 кг'],
  'tasks/multiplication_tasks/medium_tasks/task5.html': ['10', ['Воды в 5 вёдрах: 5 × 10 = 50 литров.', 'До полного чана объёмом 60 л не хватает: 60 − 50 = 10 литров.'], '10 литров'],
  'tasks/multiplication_tasks/medium_tasks/task6.html': ['32', ['Периметр огорода 10 × 6 м: P = 2 × (10 + 6) = 32 м.', 'На каждый метр уходит 1 блок, значит нужно 32 блока.'], '32 блока'],
  'tasks/multiplication_tasks/medium_tasks/task7.html': ['128', ['Всего блоков руды: 4 × 64 = 256 блоков.', 'Из 2 блоков получается 1 слиток: 256 ÷ 2 = 128 слитков.'], '128 слитков'],
  'tasks/multiplication_tasks/medium_tasks/task8.html': ['300', ['Площадь моста: 20 × 3 = 60 м².', 'На каждый квадратный метр уходит 5 досок: 60 × 5 = 300 досок.'], '300 досок'],
  'tasks/multiplication_tasks/medium_tasks/task9.html': ['3000', ['В вопросе нужно перевести пройденное расстояние в метры (вес и количество лодок — лишние данные).', '1 км = 1000 м, поэтому 3 км = 3 × 1000 = 3000 метров.'], '3000 метров'],
  'tasks/multiplication_tasks/medium_tasks/task10.html': ['120', ['Количество стеклянных блоков: 8 × 5 = 40 блоков.', 'Масса всей крыши: 40 × 3 = 120 кг.'], '120 кг'],
  'tasks/multiplication_tasks/medium_tasks/task11.html': ['180', ['Всего кустов моркови: 5 × 9 = 45 кустов.', 'Общий урожай: 45 × 4 = 180 морковок.'], '180 морковок'],

  // shares_and_percentages/percentages/easy_tasks
  'tasks/shares_and_percentages/percentages/easy_tasks/task1.html': ['50', ['25% = 25/100 = 1/4.', 'Находим 25% от 200: 200 × 25 ÷ 100 = 50 отличников.'], '50 отличников'],
  'tasks/shares_and_percentages/percentages/easy_tasks/task2.html': ['4', ['10% = 10/100 = 1/10.', 'Находим 10% от 40: 40 ÷ 10 = 4 зелёных яблока.'], '4 яблока'],
  'tasks/shares_and_percentages/percentages/easy_tasks/task3.html': ['150', ['1% от 3000 рублей равен 3000 ÷ 100 = 30 рублям.', '5% от 3000 рублей: 30 × 5 = 150 рублей.'], '150 рублей'],
  'tasks/shares_and_percentages/percentages/easy_tasks/task4.html': ['100', ['1% от 500 рублей равен 500 ÷ 100 = 5 рублям.', '20% от 500 рублей: 5 × 20 = 100 рублей.'], '100 рублей'],
  'tasks/shares_and_percentages/percentages/easy_tasks/task5.html': ['30', ['50% — это половина числа (1/2).', '60 ÷ 2 = 30 шоколадных конфет.'], '30 конфет'],
  'tasks/shares_and_percentages/percentages/easy_tasks/task6.html': ['50', ['25% = 1/4 от общего количества.', '200 ÷ 4 = 50 сказок.'], '50 сказок'],
  'tasks/shares_and_percentages/percentages/easy_tasks/task7.html': ['20', ['50% — это половина.', '40 ÷ 2 = 20 яблок.'], '20 яблок'],
  'tasks/shares_and_percentages/percentages/easy_tasks/task8.html': ['18', ['75% = 3/4 от числа учеников.', '1/4 от 24 равна 6, тогда 3/4 равны 6 × 3 = 18 учеников.'], '18 учеников'],
  'tasks/shares_and_percentages/percentages/easy_tasks/task9.html': ['20', ['25% = 1/4 от суммы.', '80 ÷ 4 = 20 рублей.'], '20 рублей'],
  'tasks/shares_and_percentages/percentages/easy_tasks/task10.html': ['12', ['10% от 60 равно 6.', '20% от 60: 6 × 2 = 12 яблонь.'], '12 яблонь'],

  // shares_and_percentages/shares/easy_tasks
  'tasks/shares_and_percentages/shares/easy_tasks/task1.html': ['3/8', ['Всего в пицце 8 равных кусочков (знаменатель).', 'Саша съел 3 кусочка (числитель).', 'Получается дробь 3/8.'], '3/8'],
  'tasks/shares_and_percentages/shares/easy_tasks/task2.html': ['4/15', ['Всего в корзине 15 груш (знаменатель).', 'Петя взял 4 груши (числитель).', 'Получается дробь 4/15.'], '4/15'],
  'tasks/shares_and_percentages/shares/easy_tasks/task3.html': ['7/17', ['Сначала найдём общее число печений: 10 + 7 = 17 печений.', 'Во втором пакете 7 печений, значит это 7/17 от всех печений.'], '7/17'],
  'tasks/shares_and_percentages/shares/easy_tasks/task4.html': ['3/13', ['Всего в стае 13 птиц (знаменатель), улетели 3 птицы (числитель).', 'Получается дробь 3/13.'], '3/13'],
  'tasks/shares_and_percentages/shares/easy_tasks/task5.html': ['9/25', ['Всего было 25 ягод (знаменатель), съедено 9 (числитель).', 'Получается дробь 9/25.'], '9/25'],
  'tasks/shares_and_percentages/shares/easy_tasks/task6.html': ['5/8', ['Весь огород — 8 равных грядок (знаменатель), морковью занято 5 (числитель).', 'Получается дробь 5/8.'], '5/8'],
  'tasks/shares_and_percentages/shares/easy_tasks/task7.html': ['6', ['Чтобы найти 1/4 от 24, делим 24 на 4.', '24 ÷ 4 = 6 яблок.'], '6 яблок'],
  'tasks/shares_and_percentages/shares/easy_tasks/task8.html': ['10', ['Чтобы найти 1/3 от 30, делим 30 на 3.', '30 ÷ 3 = 10 метров.'], '10 метров'],
  'tasks/shares_and_percentages/shares/easy_tasks/task9.html': ['3', ['Чтобы найти 1/6 от 18, делим 18 на 6.', '18 ÷ 6 = 3 литра.'], '3 литра'],
  'tasks/shares_and_percentages/shares/easy_tasks/task10.html': ['8', ['Чтобы найти 1/5 от 40, делим 40 на 5.', '40 ÷ 5 = 8 кустов.'], '8 кустов'],
  'tasks/shares_and_percentages/shares/easy_tasks/task11.html': ['5', ['Чтобы найти 1/7 от 35, делим 35 на 7.', '35 ÷ 7 = 5 конфет.'], '5 конфет'],
};

const SALES_ITEMS = {
  'tasks/sales_tasks/easy_tasks/task1.html': [
    ['Молоко', [['деревенское', 85], ['Кудымкарское', 92]]],
    ['Кофе', [['арабика', 340], ['Бразилия', 410]]],
    ['Яблоки (1 кг)', [['120 руб. со скидкой 15%', 120 * 0.85, '120 × 0,85 = 102 руб.']]],
    ['Картофель (2 кг)', [['80 руб.', 80]]],
    ['Яблочный сок', [['«Добрый»', 95], ['«Фруктовый сад»', 78]]],
  ],
  'tasks/sales_tasks/easy_tasks/task2.html': [
    ['Семена огурцов', [['«Зозуля»', 45], ['«Конкурент»', 38]]],
    ['Семена помидоров', [['«Бычье сердце»', 52], ['«Розовый гигант»', 47]]],
    ['Лопата', [['штыковая (890 × 0,8 = 712 руб.)', 890 * 0.8, '890 × 0,8 = 712 руб.'], ['совковая', 750]]],
    ['Лейка', [['пластиковая', 320], ['металлическая (580 × 0,75 = 435 руб.)', 580 * 0.75, '580 × 0,75 = 435 руб.']]],
    ['Перчатки садовые', [['120 руб.', 120]]],
  ],
  'tasks/sales_tasks/easy_tasks/task3.html': [
    ['Удочка', [['телескопическая', 1200], ['карбоновая (1900 × 0,7 = 1330 руб.)', 1900 * 0.7, '1900 × 0,7 = 1330 руб.']]],
    ['Леска', [['100 м', 180], ['150 м (300 × 0,6 = 180 руб.)', 300 * 0.6, '300 × 0,6 = 180 руб.']]],
    ['Крючки (набор)', [['95 руб.', 95]]],
    ['Наживка', [['червь', 60], ['опарыш', 75]]],
    ['Термос', [['1 л', 450], ['1,5 л (600 × 0,82 = 492 руб.)', 600 * 0.82, '600 × 0,82 = 492 руб.']]],
  ],
  'tasks/sales_tasks/easy_tasks/task4.html': [
    ['Тетради (10 шт.)', [['в клетку (10 × 25 = 250 руб.)', 250], ['в линейку (10 × 22 × 0,88 = 193,6 руб.)', 220 * 0.88, '10 × 22 × 0,88 = 193,6 руб.']]],
    ['Ручки (5 шт.)', [['синие (5 × 18 = 90 руб.)', 90], ['чёрные (5 × 20 × 0,8 = 80 руб.)', 100 * 0.8, '5 × 20 × 0,8 = 80 руб.']]],
    ['Карандаши (3 шт.)', [['простые (3 × 12 = 36 руб.)', 36], ['цветные (3 × 15 = 45 руб.)', 45]]],
    ['Ластик', [['8 руб.', 8]]],
    ['Линейка', [['20 см', 25], ['30 см (35 × 0,75 = 26,25 руб.)', 35 * 0.75, '35 × 0,75 = 26,25 руб.']]],
  ],
  'tasks/sales_tasks/easy_tasks/task5.html': [
    ['Рюкзак', [['60 л', 2400], ['80 л (3200 × 0,65 = 2080 руб.)', 3200 * 0.65, '3200 × 0,65 = 2080 руб.']]],
    ['Спальный мешок', [['летний (1800 × 0,8 = 1440 руб.)', 1800 * 0.8, '1800 × 0,8 = 1440 руб.'], ['зимний', 2900]]],
    ['Фонарик', [['светодиодный', 380], ['налобный (520 × 0,85 = 442 руб.)', 520 * 0.85, '520 × 0,85 = 442 руб.']]],
    ['Котелок', [['алюминиевый', 290], ['стальной', 450]]],
    ['Компас туристический', [['180 руб.', 180]]],
  ],
  'tasks/sales_tasks/easy_tasks/task6.html': [
    ['Курица (1 кг)', [['охлаждённая', 320], ['замороженная (280 × 0,82 = 229,6 руб.)', 280 * 0.82, '280 × 0,82 = 229,6 руб.']]],
    ['Салат', [['«Оливье»', 180], ['«Цезарь»', 220]]],
    ['Торт', [['«Наполеон» (450 × 0,75 = 337,5 руб.)', 450 * 0.75, '450 × 0,75 = 337,5 руб.'], ['«Прага»', 380]]],
    ['Напитки (2 бут.)', [['сок (2 × 95 = 190 руб.)', 190], ['лимонад (2 × 75 × 0,9 = 135 руб.)', 150 * 0.9, '2 × 75 × 0,9 = 135 руб.']]],
    ['Фрукты (2 кг)', [['бананы (2 × 140 = 280 руб.)', 280], ['апельсины (2 × 160 × 0,8 = 256 руб.)', 320 * 0.8, '2 × 160 × 0,8 = 256 руб.']]],
  ],
  'tasks/sales_tasks/easy_tasks/task7.html': [
    ['Гантели', [['5 кг', 1200], ['8 кг (1600 × 0,7 = 1120 руб.)', 1600 * 0.7, '1600 × 0,7 = 1120 руб.']]],
    ['Коврик', [['для йоги (890 × 0,85 = 756,5 руб.)', 890 * 0.85, '890 × 0,85 = 756,5 руб.'], ['туристический', 650]]],
    ['Скакалка', [['простая', 180], ['со счётчиком', 320]]],
    ['Эспандер', [['резиновый', 250], ['пружинный (380 × 0,8 = 304 руб.)', 380 * 0.8, '380 × 0,8 = 304 руб.']]],
    ['Секундомер электронный', [['420 руб.', 420]]],
  ],
  'tasks/sales_tasks/easy_tasks/task8.html': [
    ['Крем для лица', [['увлажняющий', 680], ['питательный (750 × 0,78 = 585 руб.)', 750 * 0.78, '750 × 0,78 = 585 руб.']]],
    ['Шампунь', [['для жирных волос (320 × 0,85 = 272 руб.)', 320 * 0.85, '320 × 0,85 = 272 руб.'], ['для сухих волос', 380]]],
    ['Мыло (3 куска)', [['туалетное (3 × 45 = 135 руб.)', 135], ['детское (3 × 38 × 0,88 = 100,32 руб.)', 114 * 0.88, '3 × 38 × 0,88 = 100,32 руб.']]],
    ['Лак для ногтей', [['красный', 180], ['розовый', 195]]],
    ['Помада', [['матовая (450 × 0,75 = 337,5 руб.)', 450 * 0.75, '450 × 0,75 = 337,5 руб.'], ['глянцевая', 380]]],
  ],
  'tasks/sales_tasks/easy_tasks/task9.html': [
    ['Чехлы', [['кожаные (2800 × 0,72 = 2016 руб.)', 2800 * 0.72, '2800 × 0,72 = 2016 руб.'], ['тканевые', 1900]]],
    ['Коврики', [['резиновые', 650], ['текстильные (890 × 0,8 = 712 руб.)', 890 * 0.8, '890 × 0,8 = 712 руб.']]],
    ['Освежитель', [['«Ёлочка»', 85], ['гелевый', 120]]],
    ['Зарядное устройство', [['USB (380 × 0,85 = 323 руб.)', 380 * 0.85, '380 × 0,85 = 323 руб.'], ['беспроводное', 580]]],
    ['Видеорегистратор', [['HD', 2200], ['4K (3500 × 0,65 = 2275 руб.)', 3500 * 0.65, '3500 × 0,65 = 2275 руб.']]],
  ],
  'tasks/sales_tasks/easy_tasks/task10.html': [
    ['Коляска', [['трансформер (15 000 × 0,75 = 11 250 руб.)', 15000 * 0.75, '15 000 × 0,75 = 11 250 руб.'], ['прогулочная', 8500]]],
    ['Кроватка', [['деревянная', 12000], ['пластиковая (7800 × 0,82 = 6396 руб.)', 7800 * 0.82, '7800 × 0,82 = 6396 руб.']]],
    ['Комбинезон (2 шт.)', [['летний (2 × 890 = 1780 руб.)', 1780], ['зимний (2 × 1200 × 0,8 = 1920 руб.)', 2400 * 0.8, '2 × 1200 × 0,8 = 1920 руб.']]],
    ['Бутылочка (4 шт.)', [['250 мл (4 × 180 × 0,85 = 612 руб.)', 720 * 0.85, '4 × 180 × 0,85 = 612 руб.'], ['150 мл (4 × 145 = 580 руб.)', 580]]],
    ['Игрушка', [['мягкая', 350], ['развивающая (480 × 0,7 = 336 руб.)', 480 * 0.7, '480 × 0,7 = 336 руб.']]],
  ],
};

function computeSolution(rel, html, taskText) {
  if (EXPLICIT_SOLUTIONS[rel]) {
    const [ans, steps, displayAns] = EXPLICIT_SOLUTIONS[rel];
    return { ans, steps, displayAns: displayAns || ans };
  }

  if (SALES_ITEMS[rel]) {
    const groups = SALES_ITEMS[rel];
    const steps = [];
    const chosenVals = [];
    for (const [label, opts] of groups) {
      let best = opts[0];
      for (const o of opts) if (o[1] < best[1]) best = o;
      chosenVals.push(best[1]);
      if (opts.length === 1) {
        steps.push(`${label}: ${best[2] || fmtNum(best[1]) + ' руб.'}`);
      } else {
        const list = opts.map(o => `${o[0]} — ${fmtNum(o[1])} руб.`).join('; ');
        steps.push(`${label}: ${list} → выгоднее ${fmtNum(best[1])} руб.`);
      }
    }
    const total = chosenVals.reduce((a, b) => a + b, 0);
    const totalRounded = Number(total.toFixed(2));
    steps.push(`Складываем минимальные цены: ${chosenVals.map(fmtNum).join(' + ')} = ${fmtNum(totalRounded)} руб.`);
    return {
      ans: fmtAttrNum(totalRounded),
      steps,
      displayAns: `${fmtNum(totalRounded)} руб.`,
    };
  }

  if (rel.startsWith('tasks/expressions_tasks/easy_tasks/')) {
    const m = taskText.match(/(\d+)\s*×\s*\((\d+)\s*([+-])\s*x\s*÷\s*(\d+)\)\s*=\s*(\d+)/);
    if (!m) throw new Error(`Cannot parse expression easy: ${rel} => ${taskText}`);
    const a = +m[1], b = +m[2], op = m[3], c = +m[4], rhs = +m[5];
    const inside = rhs / a;
    const term = op === '+' ? inside - b : b - inside;
    const x = term * c;
    return {
      ans: String(x),
      steps: [
        `Разделим обе части уравнения на ${a}: ${b} ${op} x ÷ ${c} = ${rhs} ÷ ${a} = ${inside}.`,
        op === '+'
          ? `Найдём неизвестное слагаемое: x ÷ ${c} = ${inside} − ${b} = ${term}.`
          : `Найдём неизвестное вычитаемое: x ÷ ${c} = ${b} − ${inside} = ${term}.`,
        `Найдём делимое x: x = ${term} × ${c} = ${x}.`,
      ],
      displayAns: `x = ${x}`,
    };
  }

  if (rel.startsWith('tasks/expressions_tasks/medium_tasks/')) {
    const m = taskText.match(/\((\d+)\s*\+\s*(\d+)\)\s*×\s*(\d+)\s*-\s*(\d+)/);
    if (!m) throw new Error(`Cannot parse expression medium: ${rel} => ${taskText}`);
    const a = +m[1], b = +m[2], c = +m[3], d = +m[4];
    const s1 = a + b;
    const s2 = s1 * c;
    const s3 = s2 - d;
    return {
      ans: String(s3),
      steps: [
        `Сначала выполняем действие в скобках: ${a} + ${b} = ${s1}.`,
        `Затем выполняем умножение: ${s1} × ${c} = ${s2}.`,
        `В конце выполняем вычитание: ${s2} − ${d} = ${s3}.`,
      ],
      displayAns: String(s3),
    };
  }

  if (rel.startsWith('tasks/inequalities_tasks/easy_tasks/')) {
    let m;
    if ((m = taskText.match(/(\d+)\s*(<|≤)\s*([a-z])\s*(<|≤)\s*(\d+)/i))) {
      const a = +m[1], op1 = m[2], v = m[3], op2 = m[4], b = +m[5];
      const lo = op1 === '≤' ? a : a + 1;
      const hi = op2 === '≤' ? b : b - 1;
      const count = hi - lo + 1;
      const list = count <= 12
        ? Array.from({ length: count }, (_, i) => lo + i).join(', ')
        : `${lo}, ${lo + 1}, …, ${hi}`;
      return {
        ans: String(count),
        steps: [
          `Определяем границы для целого числа ${v}: наименьшее значение равно ${lo} (${op1 === '≤' ? `${a} включено` : `${a} не включено`}), наибольшее равно ${hi} (${op2 === '≤' ? `${b} включено` : `${b} не включено`}).`,
          `Подходящие целые числа: ${list}.`,
          `Считаем их количество: ${hi} − ${lo} + 1 = ${count}.`,
        ],
        displayAns: String(count),
      };
    }
    if ((m = taskText.match(/минимальное.*?([a-z])\s*(>|≥)\s*(\d+)/i))) {
      const v = m[1], op = m[2], n = +m[3];
      const ans = op === '≥' ? n : n + 1;
      return {
        ans: String(ans),
        steps: [
          op === '≥'
            ? `Знак «≥» означает «больше или равно», поэтому число ${n} подходит.`
            : `Знак «>» означает строго больше, поэтому число ${n} не подходит.`,
          `Наименьшее подходящее целое значение ${v} равно ${ans}.`,
        ],
        displayAns: String(ans),
      };
    }
    if ((m = taskText.match(/максимальное.*?([a-z])\s*(<|≤)\s*(\d+)/i))) {
      const v = m[1], op = m[2], n = +m[3];
      const ans = op === '≤' ? n : n - 1;
      return {
        ans: String(ans),
        steps: [
          op === '≤'
            ? `Знак «≤» означает «меньше или равно», поэтому число ${n} подходит.`
            : `Знак «<» означает строго меньше, поэтому число ${n} не подходит.`,
          `Наибольшее подходящее целое значение ${v} равно ${ans}.`,
        ],
        displayAns: String(ans),
      };
    }
    throw new Error(`Cannot parse inequality: ${rel} => ${taskText}`);
  }

  if (rel.startsWith('tasks/reduction_of_fractions/')) {
    const numM = html.match(/<span[^>]*class="numerator"[^>]*>([^<]+)<\/span>/i);
    const denM = html.match(/<span[^>]*class="denominator"[^>]*>([^<]+)<\/span>/i);
    if (!numM || !denM) throw new Error(`Cannot parse fraction: ${rel}`);
    const num = +numM[1].trim();
    const den = +denM[1].trim();
    const g = gcd(num, den);
    const rn = num / g;
    const rd = den / g;
    return {
      ans: `${rn}/${rd}`,
      steps: [
        `Находим наибольший общий делитель (НОД) числителя и знаменателя: НОД(${num}, ${den}) = ${g}.`,
        `Делим числитель и знаменатель на ${g}: ${num} ÷ ${g} = ${rn}, ${den} ÷ ${g} = ${rd}.`,
        `Числа ${rn} и ${rd} взаимно просты — дробь больше не сокращается.`,
      ],
      displayAns: `${rn}/${rd}`,
    };
  }

  throw new Error(`No solution handler for: ${rel}`);
}

function walkFiles(dir, acc = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walkFiles(full, acc);
    else acc.push(full);
  }
  return acc;
}

function buildAssetIndex() {
  const map = new Map();
  for (const full of walkFiles(path.join(ROOT, 'assets'))) {
    const base = path.basename(full).toLowerCase();
    if (!map.has(base)) map.set(base, full);
  }
  return map;
}

function buildMetaHead({ title, description, canonicalUrl, robotsContent, jsonLdObj }) {
  const tags = [
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}" />`,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
  ];
  if (robotsContent) {
    tags.push(`<meta name="robots" content="${escapeHtml(robotsContent)}" />`);
  }
  tags.push(
    `<meta property="og:type" content="article" />`,
    `<meta property="og:site_name" content="НЕШкола" />`,
    `<meta property="og:locale" content="ru_RU" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    `<meta name="twitter:card" content="summary" />`,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`
  );
  if (jsonLdObj) {
    tags.push(
      `<script type="application/ld+json">\n${JSON.stringify(jsonLdObj, null, 2)}\n</script>`
    );
  }
  return tags.join('\n    ');
}

function cleanOldSeoTags(headInner) {
  return headInner
    .replace(/<title[^>]*>[\s\S]*?<\/title>\s*/gi, '')
    .replace(/<meta[^>]+name=["']description["'][^>]*>\s*/gi, '')
    .replace(/<meta[^>]+name=["']robots["'][^>]*>\s*/gi, '')
    .replace(/<link[^>]+rel=["']canonical["'][^>]*>\s*/gi, '')
    .replace(/<meta[^>]+property=["']og:[^"']+["'][^>]*>\s*/gi, '')
    .replace(/<meta[^>]+name=["']twitter:[^"']+["'][^>]*>\s*/gi, '')
    .replace(/<script[^>]+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>\s*/gi, '');
}

function fixImages(html, fileDir, assetIndex) {
  let fixed = 0;
  let removed = 0;
  let out = html.replace(/<div[^>]*id=["']animation-container["'][^>]*>\s*<img[^>]+src="([^"]+)"[^>]*>\s*<\/div>/gi, (full, src) => {
    if (/^https?:|^data:/.test(src)) return full;
    const resolved = path.resolve(fileDir, src);
    if (fs.existsSync(resolved)) return full;
    const altAsset = assetIndex.get(path.basename(src).toLowerCase());
    if (altAsset) {
      fixed++;
      const relSrc = toPosix(path.relative(fileDir, altAsset));
      return full.replace(`src="${src}"`, `src="${relSrc}"`);
    }
    removed++;
    return '';
  });
  out = out.replace(/<img[^>]+src="([^"]+)"[^>]*>/gi, (full, src) => {
    if (/^https?:|^data:/.test(src)) return full;
    const resolved = path.resolve(fileDir, src);
    if (fs.existsSync(resolved)) return full;
    const altAsset = assetIndex.get(path.basename(src).toLowerCase());
    if (altAsset) {
      fixed++;
      const relSrc = toPosix(path.relative(fileDir, altAsset));
      return full.replace(`src="${src}"`, `src="${relSrc}"`);
    }
    removed++;
    return '';
  });
  return { html: out, fixed, removed };
}

function main() {
  const assetIndex = buildAssetIndex();
  const allHtml = walkFiles(TASKS_DIR).filter(p => p.endsWith('.html')).sort();

  // Compute max task id per directory (only non-empty taskN.html)
  const dirMaxTask = new Map();
  for (const abs of allHtml) {
    if (fs.statSync(abs).size === 0) continue;
    const rel = toPosix(path.relative(ROOT, abs));
    const m = rel.match(/^(.*)\/task(\d+)\.html$/);
    if (!m) continue;
    const dir = m[1];
    const n = +m[2];
    if (!dirMaxTask.has(dir) || n > dirMaxTask.get(dir)) dirMaxTask.set(dir, n);
  }

  let upgradedTasks = 0;
  let updatedTheory = 0;
  let markedDup = 0;
  let skippedEmpty = 0;
  let answerFixes = 0;
  let imgFixedTotal = 0;
  let imgRemovedTotal = 0;
  let linkFixes = 0;

  for (const abs of allHtml) {
    const rel = toPosix(path.relative(ROOT, abs));
    if (rel === 'tasks/tasks.html') continue;
    if (fs.statSync(abs).size === 0) {
      skippedEmpty++;
      continue;
    }

    const fileDir = path.dirname(abs);
    let html = fs.readFileSync(abs, 'utf8');
    const parts = rel.split('/');
    const category = parts[1];
    const meta = SECTION_META[category];
    if (!meta) {
      console.warn('Unknown category:', rel);
      continue;
    }

    const depthToRoot = parts.length - 1;
    const rootPrefix = '../'.repeat(depthToRoot);
    const tasksHtmlRel = `${'../'.repeat(parts.length - 2)}tasks.html#${meta.anchor}`;

    // Fix known text typos before extracting text
    if (rel.startsWith('tasks/expressions_tasks/medium_tasks/')) {
      html = html.replace(/>(\s*)ычисли значение выражения:/g, '>$1Вычисли значение выражения:');
      html = html.replace(/<title>\s*адача\s+/g, '<title>Задача ');
    }
    if (rel === 'tasks/cost_tasks/easy_tasks/task12.html') {
      html = html.replace('Сколько изумрудов ему понадобится?', 'Сколько изумрудов ей понадобится?');
    }
    if (/theory\.html$/.test(rel)) {
      html = html.replace('Преступить к заданиям', 'Приступить к заданиям');
      if (rel === 'tasks/way_tasks/theory.html') {
        html = html.replace(
          'href="easy_tasks/task1.html" id="next-task-button" class="minecraft-button nav-button">Приступить к заданиям &gt;',
          `href="../tasks.html#way-section" id="next-task-button" class="minecraft-button nav-button">К каталогу задач &gt;`
        );
      }
      // Remove stray data-correct-answer on theory pages
      html = html.replace(/\s*data-correct-answer="[^"]*"/g, '');
    }

    // Fix broken backslash links
    const prevHtml = html;
    html = html.replace(/href="([^"]*\\[^"]*)"/g, (m, bad) => {
      linkFixes++;
      const fixed = bad.replace(/\\/g, '/');
      const taskMatch = fixed.match(/task(\d+)\.html$/i);
      if (taskMatch) return `href="task${taskMatch[1]}.html"`;
      return `href="${fixed}"`;
    });
    if (html === prevHtml) {
      // noop
    }

    // Fix/remove broken images
    const imgRes = fixImages(html, fileDir, assetIndex);
    html = imgRes.html;
    imgFixedTotal += imgRes.fixed;
    imgRemovedTotal += imgRes.removed;

    // Theory pages
    if (/\/theory\.html$/.test(rel)) {
      const canonicalUrl = `${BASE_URL}/${rel}`;
      const isCost = category === 'cost_tasks';
      const title = isCost
        ? 'Формула стоимости C = a × n — теория и пример | НЕШкола'
        : 'Формула пути S = v × t — теория и пример | НЕШкола';
      const description = isCost
        ? 'Что такое формула стоимости C = n × a: простое объяснение цены, количества и стоимости с примером из Minecraft.'
        : 'Формула пути S = v × t: как находить расстояние по скорости и времени на понятном примере из Minecraft.';

      const jsonLd = {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'LearningResource',
            name: title.replace(' | НЕШкола', ''),
            description,
            url: canonicalUrl,
            inLanguage: 'ru',
            isAccessibleForFree: true,
            educationalLevel: meta.level,
            teaches: meta.teaches,
            dateModified: DATE_MODIFIED,
            provider: { '@type': 'EducationalOrganization', name: 'НЕШкола', url: BASE_URL },
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'НЕШкола', item: `${BASE_URL}/` },
              { '@type': 'ListItem', position: 2, name: 'Задачи', item: `${BASE_URL}/tasks/tasks.html` },
              { '@type': 'ListItem', position: 3, name: meta.name, item: `${BASE_URL}/tasks/tasks.html#${meta.anchor}` },
              { '@type': 'ListItem', position: 4, name: 'Теория', item: canonicalUrl },
            ],
          },
        ],
      };

      html = html.replace(/<head>([\s\S]*?)<\/head>/i, (_, inner) => {
        const cleaned = cleanOldSeoTags(inner).trim();
        return `<head>\n    ${cleaned}\n    ${buildMetaHead({ title, description, canonicalUrl, jsonLdObj: jsonLd })}\n</head>`;
      });

      // Remove existing breadcrumbs before inserting
      html = html.replace(/<nav class="task-breadcrumbs"[\s\S]*?<\/nav>\s*/gi, '');
      const breadcrumbHtml = `<nav class="task-breadcrumbs" aria-label="Хлебные крошки"><a href="${rootPrefix}index.html">Главная</a><span>→</span><a href="${tasksHtmlRel}">Задачи</a><span>→</span><span>${escapeHtml(meta.name)}</span><span>→</span><span>Теория</span></nav>\n    `;
      html = html.replace(/<h1 class="task-title">[\s\S]*?<\/h1>/i, `${breadcrumbHtml}<h1 class="task-title">${escapeHtml(meta.name)} — теория</h1>`);
      fs.writeFileSync(abs, html, 'utf8');
      updatedTheory++;
      continue;
    }

    // Individual task pages
    const taskMatch = rel.match(/^(.*)\/task(\d+)\.html$/);
    if (!taskMatch) continue;
    const taskDir = taskMatch[1];
    const taskNum = +taskMatch[2];
    const maxTask = dirMaxTask.get(taskDir) || taskNum;

    // Handle exact duplicate pages
    if (DUPLICATES.has(rel)) {
      const canonicalTarget = `${BASE_URL}/${DUPLICATES.get(rel)}`;
      const dupTitle = `Задача ${taskNum} — ${meta.name} | НЕШкола`;
      const dupDesc = `Интерактивная задача №${taskNum} по теме «${meta.name}» с автоматической проверкой ответа.`;
      html = html.replace(/<head>([\s\S]*?)<\/head>/i, (_, inner) => {
        const cleaned = cleanOldSeoTags(inner).trim();
        return `<head>\n    ${cleaned}\n    ${buildMetaHead({ title: dupTitle, description: dupDesc, canonicalUrl: canonicalTarget, robotsContent: 'noindex, follow' })}\n</head>`;
      });
      html = html.replace(/<body([^>]*)>/i, (full, attrs) => {
        let a = attrs.replace(/\s*data-max-task="[^"]*"/g, '');
        return `<body${a} data-max-task="${maxTask}">`;
      });
      fs.writeFileSync(abs, html, 'utf8');
      markedDup++;
      continue;
    }

    const pMatch = html.match(/<p[^>]*class="task-text"[^>]*>([\s\S]*?)<\/p>/i);
    const taskText = pMatch ? pMatch[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : '';
    const sol = computeSolution(rel, html, taskText);

    const oldAnsMatch = html.match(/data-correct-answer="([^"]*)"/);
    const oldAns = oldAnsMatch ? oldAnsMatch[1] : '';
    if (oldAns !== sol.ans) {
      answerFixes++;
      console.log(`  [FIX ANS] ${rel}: "${oldAns}" -> "${sol.ans}"`);
      html = html.replace(/data-correct-answer="[^"]*"/, `data-correct-answer="${escapeHtml(sol.ans)}"`);
    }

    // Ensure decimal input is allowed on fractional/decimal numeric answers
    if (/^\d+\.\d+$/.test(sol.ans)) {
      html = html.replace(/<input([^>]*id="answer-input"[^>]*)>/i, (full, attrs) => {
        if (/step=/.test(attrs)) return full;
        return `<input${attrs} step="any">`;
      });
    }

    // Update data-max-task and ensure clean prev/next links
    html = html.replace(/<body([^>]*)>/i, (full, attrs) => {
      let a = attrs.replace(/\s*data-max-task="[^"]*"/g, '');
      return `<body${a} data-max-task="${maxTask}">`;
    });

    const prevLink = taskNum > 1
      ? `<a href="task${taskNum - 1}.html" id="prev-task-button" class="minecraft-button nav-button">&lt; Предыдущая</a>`
      : `<a id="prev-task-button" class="minecraft-button nav-button disabled">&lt; Предыдущая</a>`;
    const nextLink = taskNum < maxTask
      ? `<a href="task${taskNum + 1}.html" id="next-task-button" class="minecraft-button nav-button">Следующая &gt;</a>`
      : `<a id="next-task-button" class="minecraft-button nav-button disabled">Следующая &gt;</a>`;
    html = html.replace(
      /<div class="navigation-buttons">[\s\S]*?<\/div>/i,
      `<div class="navigation-buttons">\n        ${prevLink}\n        ${nextLink}\n    </div>`
    );

    // Ensure back button goes to the right section anchor
    html = html.replace(/<a[^>]*class="back-button"[^>]*>[\s\S]*?<\/a>/i, `<a href="${tasksHtmlRel}" class="back-button" aria-label="Назад к списку задач">&#x2190;</a>`);

    // Build SEO metadata
    const levelLabel = rel.includes('/medium_tasks/') ? ' (средний уровень)' : '';
    const fracMatch = rel.startsWith('tasks/reduction_of_fractions/')
      ? html.match(/<span[^>]*class="numerator"[^>]*>([^<]+)<\/span>[\s\S]*?<span[^>]*class="denominator"[^>]*>([^<]+)<\/span>/i)
      : null;
    const shortPrompt = fracMatch
      ? `Сократи дробь ${fracMatch[1].trim()}/${fracMatch[2].trim()} до несократимого вида`
      : taskText.slice(0, 130).replace(/\s+\S*$/, (m) => (taskText.length > 130 ? '' : m));
    const title = fracMatch
      ? `Сократить дробь ${fracMatch[1].trim()}/${fracMatch[2].trim()} — задача ${taskNum} с разбором | НЕШкола`
      : `${meta.name}${levelLabel}: задача ${taskNum} с разбором и ответом | НЕШкола`;
    const shortPromptClean = shortPrompt.replace(/[.!?]+$/, '');
    const description = `Условие, пошаговый разбор и ответ: ${shortPromptClean}${taskText.length > 130 && !fracMatch ? '…' : '.'} Интерактивная проверка в НЕШколе.`;
    const canonicalUrl = `${BASE_URL}/${rel}`;

    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'LearningResource',
          name: `${meta.name}${levelLabel} — задача ${taskNum}`,
          description,
          url: canonicalUrl,
          inLanguage: 'ru',
          isAccessibleForFree: true,
          educationalLevel: meta.level,
          learningResourceType: 'Practice problem',
          teaches: meta.teaches,
          dateModified: DATE_MODIFIED,
          provider: {
            '@type': 'EducationalOrganization',
            name: 'НЕШкола',
            url: BASE_URL,
          },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'НЕШкола', item: `${BASE_URL}/` },
            { '@type': 'ListItem', position: 2, name: 'Задачи', item: `${BASE_URL}/tasks/tasks.html` },
            { '@type': 'ListItem', position: 3, name: meta.name, item: `${BASE_URL}/tasks/tasks.html#${meta.anchor}` },
            { '@type': 'ListItem', position: 4, name: `Задача ${taskNum}`, item: canonicalUrl },
          ],
        },
      ],
    };

    html = html.replace(/<head>([\s\S]*?)<\/head>/i, (_, inner) => {
      const cleaned = cleanOldSeoTags(inner).trim();
      return `<head>\n    ${cleaned}\n    ${buildMetaHead({ title, description, canonicalUrl, jsonLdObj: jsonLd })}\n</head>`;
    });

    // Inject/refresh breadcrumbs and semantic H1
    html = html.replace(/<nav class="task-breadcrumbs"[\s\S]*?<\/nav>\s*/gi, '');
    const breadcrumbHtml = `<nav class="task-breadcrumbs" aria-label="Хлебные крошки"><a href="${rootPrefix}index.html">Главная</a><span>→</span><a href="${tasksHtmlRel}">Задачи</a><span>→</span><a href="${tasksHtmlRel}">${escapeHtml(meta.name)}</a><span>→</span><span>Задача ${taskNum}</span></nav>\n    `;
    const h1Text = fracMatch
      ? `Задача ${taskNum}: сократить дробь ${fracMatch[1].trim()}/${fracMatch[2].trim()}`
      : `Задача ${taskNum} — ${meta.name}${levelLabel}`;
    html = html.replace(/<h1 class="task-title">[\s\S]*?<\/h1>/i, `${breadcrumbHtml}<h1 class="task-title">${escapeHtml(h1Text)}</h1>`);

    // Inject/refresh <details class="task-solution"> right after answer-section
    html = html.replace(/\s*<details class="task-solution"[\s\S]*?<\/details>/gi, '');
    const stepsHtml = sol.steps.map(s => `            <li>${escapeHtml(s)}</li>`).join('\n');
    const relatedHtml = meta.related
      ? `\n            <p class="task-related-link">Ещё по теме: <a href="${rootPrefix}${meta.related.url}">${escapeHtml(meta.related.label)}</a> · <a href="${tasksHtmlRel}">Все задачи раздела</a></p>`
      : '';
    const solutionBlock = `\n\n    <details class="task-solution">
        <summary>Посмотреть пошаговый разбор и ответ</summary>
        <div class="task-solution-body">
            <ol class="task-solution-steps">
${stepsHtml}
            </ol>
            <p class="task-solution-answer">Ответ: ${escapeHtml(sol.displayAns)}</p>${relatedHtml}
        </div>
    </details>`;

    if (/<div class="navigation-buttons">/.test(html)) {
      html = html.replace(/\s*<div class="navigation-buttons">/, `${solutionBlock}\n\n    <div class="navigation-buttons">`);
    } else {
      html = html.replace(/<\/body>/i, `${solutionBlock}\n</body>`);
    }

    fs.writeFileSync(abs, html, 'utf8');
    upgradedTasks++;
  }

  console.log('--- UPGRADE SUMMARY ---');
  console.log(`Upgraded unique tasks: ${upgradedTasks}`);
  console.log(`Updated theory pages:  ${updatedTheory}`);
  console.log(`Marked duplicates:     ${markedDup}`);
  console.log(`Skipped empty (0B):    ${skippedEmpty}`);
  console.log(`Fixed wrong answers:   ${answerFixes}`);
  console.log(`Fixed backslash links: ${linkFixes}`);
  console.log(`Fixed image paths:     ${imgFixedTotal}`);
  console.log(`Removed broken <img>:  ${imgRemovedTotal}`);
}

main();
