/**
 * oge_full_exam_engine.js
 * Движок «Полный пробник ОГЭ по математике» (Часть 1: №1–19 + Часть 2: №20–23).
 * Подсчитывает баллы раздельно по алгебре и геометрии, проверяет обязательный
 * порог ФИПИ (минимум 2 балла по геометрии) и формирует карту западающих тем.
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.OgeFullExamEngine = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const STORAGE_KEY = 'oge_full_exam_draft_v1';

  const EXAM_SLOTS = [
    { num: '1–5', part: 1, subject: 'algebra', maxPts: 1, global: 'OgeTask1_5Trainer', title: 'Практическая задача', url: 'oge_task_1_5_trainer.html' },
    { num: '6', part: 1, subject: 'algebra', maxPts: 1, global: 'OgeTask6Trainer', title: 'Числа и вычисления', url: 'oge_task_6_trainer.html' },
    { num: '7', part: 1, subject: 'algebra', maxPts: 1, global: 'OgeTask7Trainer', title: 'Координатная прямая', url: 'oge_task_7_trainer.html' },
    { num: '8', part: 1, subject: 'algebra', maxPts: 1, global: 'OgeTask8Trainer', title: 'Степени и корни', url: 'oge_task_8_trainer.html' },
    { num: '9', part: 1, subject: 'algebra', maxPts: 1, global: 'OgeTask9Trainer', title: 'Уравнения и системы', url: 'oge_task_9_trainer.html' },
    { num: '10', part: 1, subject: 'algebra', maxPts: 1, global: 'OgeTask10Trainer', title: 'Теория вероятностей', url: 'oge_task_10_trainer.html' },
    { num: '11', part: 1, subject: 'algebra', maxPts: 1, global: 'OgeTask11Trainer', title: 'Графики функций', url: 'oge_task_11_trainer.html' },
    { num: '12', part: 1, subject: 'algebra', maxPts: 1, global: 'OgeTask12Trainer', title: 'Расчёты по формулам', url: 'oge_task_12_trainer.html' },
    { num: '13', part: 1, subject: 'algebra', maxPts: 1, global: 'OgeTask13Trainer', title: 'Неравенства и системы', url: 'oge_task_13_trainer.html' },
    { num: '14', part: 1, subject: 'algebra', maxPts: 1, global: 'OgeTask14Trainer', title: 'Прогрессии', url: 'oge_task_14_trainer.html' },
    { num: '15', part: 1, subject: 'geometry', maxPts: 1, global: 'OgeTask15Trainer', title: 'Треугольники и многоугольники', url: 'oge_task_15_trainer.html' },
    { num: '16', part: 1, subject: 'geometry', maxPts: 1, global: 'OgeTask16Trainer', title: 'Окружность и круг', url: 'oge_task_16_trainer.html' },
    { num: '17', part: 1, subject: 'geometry', maxPts: 1, global: 'OgeTask17Trainer', title: 'Площади фигур', url: 'oge_task_17_trainer.html' },
    { num: '18', part: 1, subject: 'geometry', maxPts: 1, global: 'OgeTask18Trainer', title: 'Геометрия на клетках', url: 'oge_task_18_trainer.html' },
    { num: '19', part: 1, subject: 'geometry', maxPts: 1, global: 'OgeTask19Trainer', title: 'Геометрические высказывания', url: 'oge_task_19_trainer.html' },
    { num: '20', part: 2, subject: 'algebra', maxPts: 2, global: 'OgeTask20Trainer', title: 'Сложное уравнение/неравенство (Часть 2)', url: 'oge_task_20_trainer.html' },
    { num: '21', part: 2, subject: 'algebra', maxPts: 2, global: 'OgeTask21Trainer', title: 'Текстовая задача (Часть 2)', url: 'oge_task_21_trainer.html' },
    { num: '22', part: 2, subject: 'algebra', maxPts: 2, global: 'OgeTask22Trainer', title: 'График с параметром (Часть 2)', url: 'oge_task_22_trainer.html' },
    { num: '23', part: 2, subject: 'geometry', maxPts: 2, global: 'OgeTask23Trainer', title: 'Геометрическая задача (Часть 2)', url: 'oge_task_23_trainer.html' }
  ];

  function computeGrade(algScore, geoScore) {
    const total = Number(algScore || 0) + Number(geoScore || 0);
    const geoPassed = Number(geoScore || 0) >= 2;
    let grade = 2;
    if (!geoPassed || total < 8) {
      grade = 2;
    } else if (total <= 14) {
      grade = 3;
    } else if (total <= 21) {
      grade = 4;
    } else {
      grade = 5;
    }
    return { total, algScore, geoScore, geoPassed, grade };
  }

  function norm(s) {
    return String(s === undefined || s === null ? '' : s)
      .trim()
      .toLowerCase()
      .replace(/−/g, '-')
      .replace(/–/g, '-')
      .replace(/,/g, '.')
      .replace(/\s+/g, '');
  }

  function checkItemAnswer(slot, task, userRaw) {
    const u = norm(userRaw);
    if (!u || !task) return false;
    const trainer = (typeof window !== 'undefined' && window[slot.global]) || null;
    if (trainer && typeof trainer.checkAnswer === 'function') {
      try {
        const r1 = trainer.checkAnswer(task, userRaw);
        if (r1 === true || (r1 && typeof r1 === 'object' && (r1.ok || r1.isCorrect || r1.correct))) return true;
        const r2 = trainer.checkAnswer(userRaw, task);
        if (r2 === true || (r2 && typeof r2 === 'object' && (r2.ok || r2.isCorrect || r2.correct))) return true;
      } catch (e) {}
    }
    const canon = norm(task.answer ?? task.expectedAnswer ?? task.canonicalAnswerStr ?? task.displayAnswer);
    if (!canon) return false;
    if (u === canon) return true;
    const un = Number(u);
    const cn = Number(canon);
    return Number.isFinite(un) && Number.isFinite(cn) && Math.abs(un - cn) < 1e-6;
  }

  function buildVariant() {
    const items = [];
    for (const slot of EXAM_SLOTS) {
      const trainer = (typeof window !== 'undefined' && window[slot.global]) || null;
      if (!trainer || typeof trainer.generateTask !== 'function') continue;
      let task = null;
      try {
        task = trainer.generateTask(slot.num === '19' || slot.num === '22' ? 'all' : 'mixed_all');
      } catch (e) {
        try { task = trainer.generateTask(); } catch (e2) {}
      }
      if (!task) continue;
      items.push({ slot, task });
    }
    return {
      createdAt: new Date().toISOString(),
      durationSec: 235 * 60, // 3 часа 55 минут
      items
    };
  }

  function evaluateVariant(variant, userAnswers) {
    let algScore = 0;
    let geoScore = 0;
    const details = [];
    const weaknesses = [];

    for (const entry of variant.items) {
      const { slot, task } = entry;
      const userAns = (userAnswers && userAnswers[slot.num]) || '';
      const isCorrect = checkItemAnswer(slot, task, userAns);
      const pts = isCorrect ? slot.maxPts : 0;
      if (slot.subject === 'geometry') geoScore += pts;
      else algScore += pts;
      const correctStr = String(task.displayAnswer ?? task.answer ?? task.expectedAnswer ?? task.canonicalAnswerStr ?? '—');
      details.push({ slot, task, userAns, isCorrect, pts, correctStr });
      if (!isCorrect) {
        weaknesses.push({ num: slot.num, title: slot.title, url: slot.url, subject: slot.subject });
      }
    }

    return {
      ...computeGrade(algScore, geoScore),
      details,
      weaknesses
    };
  }

  return {
    STORAGE_KEY,
    EXAM_SLOTS,
    computeGrade,
    buildVariant,
    evaluateVariant
  };
}));
