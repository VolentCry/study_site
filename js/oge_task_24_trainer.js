/**
 * oge_task_24_trainer.js
 * ОГЭ Математика · Задание №24 (Часть 2, доказательства по планиметрии).
 * Механика: выбор верного ключевого обоснования / шага доказательства с чертежом и полным разбором.
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) define([], factory);
  else if (typeof module === 'object' && module.exports) {
    const e = factory(); module.exports = e; if (root) root.OgeTask24Trainer = e;
  } else root.OgeTask24Trainer = factory();
}(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this), function () {
  'use strict';

  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = arr => {
    const c = [...arr];
    for (let i = c.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [c[i], c[j]] = [c[j], c[i]];
    }
    return c;
  };

  const PROOFS = [
    {
      id: 'trap_mid_diag',
      cat: 'quadrilaterals',
      catName: 'Четырёхугольники',
      prompt: 'В трапеции ABCD (BC ∥ AD) диагонали пересекаются в точке O. Докажите, что <strong>S<sub>△AOB</sub> = S<sub>△COD</sub></strong>. Какой ключевой шаг завершает доказательство?',
      svg: `<svg viewBox="0 0 280 150" width="280" height="150" style="background:#fff;border:1px solid #cbd5e1;border-radius:12px;display:block;margin:8px auto;">
        <polygon points="35,125 245,125 195,30 85,30" fill="rgba(38,63,97,0.06)" stroke="#263f61" stroke-width="2"/>
        <line x1="35" y1="125" x2="195" y2="30" stroke="#b7464e" stroke-width="1.8"/>
        <line x1="245" y1="125" x2="85" y2="30" stroke="#b7464e" stroke-width="1.8"/>
        <text x="24" y="132" font-size="12" font-weight="700" fill="#1e293b">A</text>
        <text x="250" y="132" font-size="12" font-weight="700" fill="#1e293b">D</text>
        <text x="72" y="25" font-size="12" font-weight="700" fill="#1e293b">B</text>
        <text x="198" y="25" font-size="12" font-weight="700" fill="#1e293b">C</text>
        <text x="136" y="72" font-size="11" font-weight="700" fill="#b7464e">O</text>
      </svg>`,
      correct: 'S△ABD = S△ACD (общее основание AD и равные высоты), вычитаем общую S△AOD',
      wrongs: [
        '△AOB ≅ △COD по двум сторонам и углу между ними',
        'BO = OC и AO = OD, так как диагонали трапеции точкой пересечения делятся пополам',
        '∠ABO = ∠DCO как соответственные углы при параллельных прямых'
      ],
      hint: 'Сравните площади треугольников ABD и ACD, опирающихся на одно основание AD.',
      steps: [
        'Треугольники △ABD и △ACD имеют общее основание AD.',
        'Их высоты к основанию AD равны высоте трапеции (BC ∥ AD), поэтому S△ABD = S△ACD.',
        'Вычтем из обеих площадей общую часть S△AOD.',
        'Получим S△AOB = S△COD. Ч.т.д.'
      ]
    },
    {
      id: 'inscribed_parallelogram',
      cat: 'circles',
      catName: 'Окружность',
      prompt: 'В окружность вписан параллелограмм ABCD. Докажите, что <strong>ABCD — прямоугольник</strong>. Какое утверждение является верным шагом доказательства?',
      svg: `<svg viewBox="0 0 240 160" width="240" height="160" style="background:#fff;border:1px solid #cbd5e1;border-radius:12px;display:block;margin:8px auto;">
        <circle cx="120" cy="80" r="62" fill="none" stroke="#263f61" stroke-width="2"/>
        <rect x="74" y="38" width="92" height="84" fill="rgba(38,63,97,0.08)" stroke="#b7464e" stroke-width="2"/>
        <text x="61" y="36" font-size="12" font-weight="700" fill="#1e293b">B</text>
        <text x="169" y="36" font-size="12" font-weight="700" fill="#1e293b">C</text>
        <text x="61" y="132" font-size="12" font-weight="700" fill="#1e293b">A</text>
        <text x="169" y="132" font-size="12" font-weight="700" fill="#1e293b">D</text>
      </svg>`,
      correct: '∠A + ∠C = 180° (вписанный четырёхугольник) и ∠A = ∠C (параллелограмм) ⇒ ∠A = 90°',
      wrongs: [
        'Стороны вписанного параллелограмма всегда равны между собой',
        'Сумма всех углов вписанного четырёхугольника равна 180°',
        'Касательная к окружности перпендикулярна радиусу в точке касания'
      ],
      hint: 'Вспомните одновременно свойство противоположных углов параллелограмма и вписанного четырёхугольника.',
      steps: [
        'Так как ABCD — вписанный четырёхугольник, сумма противоположных углов: ∠A + ∠C = 180°.',
        'Так как ABCD — параллелограмм, противоположные углы равны: ∠A = ∠C.',
        'Следовательно, 2∠A = 180°, откуда ∠A = ∠C = 90°.',
        'Аналогично ∠B = ∠D = 90°, значит ABCD — прямоугольник. Ч.т.д.'
      ]
    },
    {
      id: 'altitudes_cyclic',
      cat: 'triangles',
      catName: 'Треугольники',
      prompt: 'В остроугольном треугольнике ABC проведены высоты AA₁ и CC₁. Докажите, что <strong>△BA₁C₁ ∼ △BAC</strong>. Какой признак подобия используют?',
      svg: `<svg viewBox="0 0 260 155" width="260" height="155" style="background:#fff;border:1px solid #cbd5e1;border-radius:12px;display:block;margin:8px auto;">
        <polygon points="35,130 225,130 105,22" fill="rgba(38,63,97,0.06)" stroke="#263f61" stroke-width="2"/>
        <line x1="35" y1="130" x2="155" y2="66" stroke="#b7464e" stroke-width="1.6" stroke-dasharray="4,2"/>
        <line x1="225" y1="130" x2="77" y2="66" stroke="#b7464e" stroke-width="1.6" stroke-dasharray="4,2"/>
        <line x1="77" y1="66" x2="155" y2="66" stroke="#059669" stroke-width="2"/>
        <text x="23" y="138" font-size="12" font-weight="700" fill="#1e293b">A</text>
        <text x="230" y="138" font-size="12" font-weight="700" fill="#1e293b">C</text>
        <text x="102" y="16" font-size="12" font-weight="700" fill="#1e293b">B</text>
        <text x="160" y="66" font-size="11" font-weight="700" fill="#b7464e">A₁</text>
        <text x="58" y="66" font-size="11" font-weight="700" fill="#b7464e">C₁</text>
      </svg>`,
      correct: 'Из прямоугольных △BAA₁ и △BCC₁: BC₁/BC = cos B = BA₁/BA, и угол B общий (2-й признак)',
      wrongs: [
        'A₁C₁ — средняя линия треугольника ABC',
        'Треугольники равны по трём сторонам (ССС)',
        'AA₁ и CC₁ равны, так как треугольник равнобедренный'
      ],
      hint: 'Запишите cos ∠B двумя способами из прямоугольных треугольников BAA₁ и BCC₁.',
      steps: [
        'В прямоугольном △BAA₁: cos ∠B = BA₁ / BA.',
        'В прямоугольном △BCC₁: cos ∠B = BC₁ / BC.',
        'Приравняем отношения: BA₁ / BA = BC₁ / BC, при этом угол ∠B у треугольников общий.',
        'По второму признаку подобия (две стороны и угол между ними) △BA₁C₁ ∼ △BAC. Ч.т.д.'
      ]
    },
    {
      id: 'tangent_parallel_chord',
      cat: 'circles',
      catName: 'Окружность',
      prompt: 'Прямые p и q — параллельные касательные к окружности с точками касания A и B. Докажите, что <strong>отрезок AB — диаметр</strong>.',
      svg: `<svg viewBox="0 0 240 160" width="240" height="160" style="background:#fff;border:1px solid #cbd5e1;border-radius:12px;display:block;margin:8px auto;">
        <circle cx="120" cy="80" r="52" fill="none" stroke="#263f61" stroke-width="2"/>
        <line x1="30" y1="28" x2="210" y2="28" stroke="#059669" stroke-width="2"/>
        <line x1="30" y1="132" x2="210" y2="132" stroke="#059669" stroke-width="2"/>
        <line x1="120" y1="28" x2="120" y2="132" stroke="#b7464e" stroke-width="2"/>
        <circle cx="120" cy="80" r="3" fill="#263f61"/>
        <text x="126" y="84" font-size="11" font-weight="700" fill="#1e293b">O</text>
        <text x="116" y="21" font-size="11" font-weight="700" fill="#1e293b">A</text>
        <text x="116" y="148" font-size="11" font-weight="700" fill="#1e293b">B</text>
      </svg>`,
      correct: 'OA ⊥ p и OB ⊥ q; так как p ∥ q, оба радиуса лежат на одном перпендикуляре через O',
      wrongs: [
        'Любая хорда, соединяющая две точки касания, является диаметром',
        'Угол AOB равен 90° по теореме о вписанном угле',
        'Треугольник AOB равносторонний'
      ],
      hint: 'Вспомните, сколько прямых можно провести через точку O перпендикулярно заданной прямой.',
      steps: [
        'Радиус, проведённый в точку касания, перпендикулярен касательной: OA ⊥ p и OB ⊥ q.',
        'Поскольку p ∥ q, прямая OB также перпендикулярна p.',
        'Через точку O можно провести единственную прямую, перпендикулярную p, значит A, O и B лежат на одной прямой.',
        'Отрезок AB проходит через центр O — следовательно, это диаметр. Ч.т.д.'
      ]
    },
    {
      id: 'rhombus_midpoints',
      cat: 'quadrilaterals',
      catName: 'Четырёхугольники',
      prompt: 'Середины сторон ромба ABCD последовательно соединены отрезками. Докажите, что <strong>полученный четырёхугольник KLMN — прямоугольник</strong>.',
      svg: `<svg viewBox="0 0 260 155" width="260" height="155" style="background:#fff;border:1px solid #cbd5e1;border-radius:12px;display:block;margin:8px auto;">
        <polygon points="130,18 228,78 130,138 32,78" fill="rgba(38,63,97,0.06)" stroke="#263f61" stroke-width="2"/>
        <line x1="130" y1="18" x2="130" y2="138" stroke="#94a3b8" stroke-dasharray="4,3"/>
        <line x1="32" y1="78" x2="228" y2="78" stroke="#94a3b8" stroke-dasharray="4,3"/>
        <polygon points="81,48 179,48 179,108 81,108" fill="rgba(183,70,78,0.1)" stroke="#b7464e" stroke-width="2"/>
      </svg>`,
      correct: 'Стороны KLMN — средние линии △, они параллельны диагоналям ромба, а диагонали ⊥',
      wrongs: [
        'Диагонали ромба всегда равны между собой',
        'Углы ромба равны по 90°',
        'Средняя линия равна целой диагонали ромба'
      ],
      hint: 'Вспомните теорему о средней линии треугольника и угол между диагоналями ромба.',
      steps: [
        'KL и MN — средние линии, параллельные AC; KN и LM — параллельные BD.',
        'Значит KLMN — параллелограмм.',
        'Диагонали ромба перпендикулярны (AC ⊥ BD), следовательно, и смежные стороны KLMN перпендикулярны.',
        'Параллелограмм с прямым углом — прямоугольник. Ч.т.д.'
      ]
    }
  ];

  function generateTask(category = 'mixed_all') {
    const pool = (category && category !== 'mixed_all')
      ? PROOFS.filter(p => p.cat === category)
      : PROOFS;
    const item = pick(pool.length ? pool : PROOFS);
    const opts = shuffle([item.correct, ...item.wrongs]);
    const correctIdx = opts.indexOf(item.correct);
    return {
      id: `oge24_${item.id}_${Date.now()}`,
      category: item.cat,
      categoryName: item.catName,
      prompt: item.prompt,
      questionHtml: `<div style="margin-bottom:6px;">${item.prompt}</div>${item.svg}`,
      answer: String(correctIdx + 1),
      displayAnswer: item.correct,
      acceptedAnswers: [String(correctIdx + 1)],
      options: opts,
      correctOptionIndex: correctIdx,
      hint: item.hint,
      solutionSteps: item.steps
    };
  }

  function checkAnswer(task, ans) {
    if (!task) return false;
    return String(ans ?? '').trim() === String(task.answer);
  }

  return {
    generateTask,
    checkAnswer,
    categories: [
      { id: 'mixed_all', title: 'Все доказательства' },
      { id: 'quadrilaterals', title: 'Четырёхугольники' },
      { id: 'triangles', title: 'Треугольники' },
      { id: 'circles', title: 'Окружность' }
    ]
  };
}));
