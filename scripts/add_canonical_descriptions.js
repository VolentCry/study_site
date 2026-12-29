'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const BASE_URL = 'https://my-neshkola.ru';
const SITEMAP_PATH = path.join(ROOT, 'sitemap.xml');

const DESCRIPTIONS = {
  'math_moduls/oge_full_exam.html':
    'Полный пробный вариант ОГЭ по математике онлайн: все задания экзамена с таймером, автоматической проверкой и разбором решений в НЕШколе.',
  'inf_moduls/inf_oge_task_14_trainer.html':
    'Тренажёр задания №14 ОГЭ по информатике: электронные таблицы, формулы СУММ, СЧЁТЕСЛИ, МАКС и МИН по диапазонам ячеек с автопроверкой.',
  'inf_moduls/inf_oge_task_15_trainer.html':
    'Онлайн-тренажёр задания №15 ОГЭ по информатике «Исполнитель Робот»: пишите алгоритмы в браузере и закрашивайте клетки с автоматической проверкой.',
  'inf_moduls/inf_oge_task_16_trainer.html':
    'Практикум задания №16 ОГЭ по информатике на Python прямо в браузере (Skulpt): автопроверка решений на скрытых тестах.',
  'math_moduls/oge_task_24_trainer.html':
    'Тренажёр задания №24 ОГЭ по математике: задачи на доказательство по планиметрии с чертежами и полными обоснованиями ключевых шагов.',
  'math_moduls/oge_task_25_trainer.html':
    'Тренажёр задания №25 ОГЭ по математике: сложная планиметрия, метод площадей, медианы, среднее гармоническое в трапеции и вписанная окружность.',
  'math_moduls/trig_10_11_trainer.html':
    'Тренажёр по тригонометрии для 10–11 класса: радианы и градусы, табличные значения на SVG-окружности, знаки по четвертям и формулы приведения.',
  'pages/physics/oge_calc_trainer.html':
    'Расчётные задачи ОГЭ по физике: механика, теплота, электричество и оптика с пошаговым разбором «Дано → СИ → Формула → Ответ».',
  'math_moduls/brackets_like_terms_6_trainer.html':
    'Тренажёр для 6 класса: раскрытие скобок, распределительный закон со знаками, приведение подобных слагаемых и упрощение выражений.',
  'math_moduls/coord_plane_6_trainer.html':
    'Тренажёр по координатной плоскости (6 класс): координаты точек, четверти, симметрия относительно осей Ox/Oy, расстояния и площади на сетке.',
  'math_moduls/derivative_10_11_trainer.html':
    'Тренажёр по производной для 10–11 класса и ЕГЭ: вычисление f\'(x₀), угловой коэффициент касательной и поиск точек минимума и максимума.',
  'math_moduls/log_exp_10_11_trainer.html':
    'Тренажёр по логарифмам и показательным уравнениям (10–11 класс): вычисления, свойства суммы и разности логарифмов с автопроверкой.',
  'math_moduls/mental_math_1_3_trainer.html':
    'Тренажёр для 1–3 класса: устный счёт, сложение и вычитание через десяток, задачи на стоимость и движение, периметр и площадь прямоугольника.',
  'math_moduls/oge_blitz_sprint.html':
    'Блиц-спринт ОГЭ по математике на 60 секунд: проверьте скорость решения базовых заданий экзамена и наберите максимум правильных ответов.',
  'math_moduls/stereometry_10_11_trainer.html':
    'Тренажёр по стереометрии для 10–11 класса и ЕГЭ: объёмы и площади поверхности куба, призмы, пирамиды, конуса, шара и подобие тел.',
  'pages/maths/math_1_3_perimeter_lesson.html':
    'Интерактивный урок для 1–3 класса: периметр и площадь прямоугольника с ползунками и наглядным примером забора и плитки.',
  'pages/maths/math_10_11_derivative_lesson.html':
    'Конспект для 10–11 класса: производная и её геометрический смысл, таблица производных, угловой коэффициент касательной и экстремумы.',
  'pages/maths/math_10_11_log_exp_lesson.html':
    'Конспект для 10–11 класса: определение и ОДЗ логарифма, основные свойства логарифмов и решение показательных уравнений.',
  'pages/maths/math_10_11_trig_circle_lesson.html':
    'Интерактивный конспект по тригонометрической окружности: синус и косинус как координаты точки, перевод градусов в радианы и знаки по четвертям.',
  'pages/maths/math_10_11_trig_formulas_lesson.html':
    'Шпаргалка по тригонометрии для 10–11 класса и ЕГЭ: основное тождество, формулы приведения и двойного угла.',
};

function escapeAttr(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function main() {
  const sm = fs.readFileSync(SITEMAP_PATH, 'utf8');
  const locs = [...sm.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);

  let addedDesc = 0;
  let addedCanon = 0;
  let touchedFiles = 0;

  for (const loc of locs) {
    if (!loc.startsWith(BASE_URL)) continue;
    const rawRel = loc.slice(BASE_URL.length).replace(/^\/+/, '');
    const rel = rawRel === '' ? 'index.html' : rawRel;
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs)) continue;

    const html = fs.readFileSync(abs, 'utf8');
    const headMatch = html.match(/<head[^>]*>[\s\S]*?<\/head>/i);
    if (!headMatch) {
      console.warn('No <head> found:', rel);
      continue;
    }

    let head = headMatch[0];
    const hasDesc = /<meta[^>]+name=["']description["'][^>]*>/i.test(head);
    const hasCanon = /<link[^>]+rel=["']canonical["'][^>]*>/i.test(head);
    if (hasDesc && hasCanon) continue;

    const toInsert = [];
    if (!hasDesc) {
      const desc = DESCRIPTIONS[rel];
      if (!desc) {
        console.warn('Missing manual description entry for:', rel);
      } else {
        toInsert.push(`<meta name="description" content="${escapeAttr(desc)}" />`);
        addedDesc++;
      }
    }
    if (!hasCanon) {
      toInsert.push(`<link rel="canonical" href="${escapeAttr(loc)}" />`);
      addedCanon++;
    }

    if (!toInsert.length) continue;

    const eol = html.includes('\r\n') ? '\r\n' : '\n';
    const insertion = toInsert.map((line) => `  ${line}`).join(eol);

    if (/<title[^>]*>[\s\S]*?<\/title>/i.test(head)) {
      head = head.replace(/(<title[^>]*>[\s\S]*?<\/title>)/i, `$1${eol}${insertion}`);
    } else {
      head = head.replace(/<\/head>/i, `${insertion}${eol}</head>`);
    }

    const updated = html.replace(headMatch[0], () => head);
    if (updated !== html) {
      fs.writeFileSync(abs, updated, 'utf8');
      touchedFiles++;
    }
  }

  console.log(`Touched files: ${touchedFiles}, Added descriptions: ${addedDesc}, Added canonicals: ${addedCanon}`);
}

main();
