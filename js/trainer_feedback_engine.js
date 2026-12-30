/**
 * trainer_feedback_engine.js
 * Единый педагогический движок обратной связи для тренажёров НЕШколы.
 * Основан на принципах:
 * - Narciss (2008) Informative Tutoring Feedback (адресная диагностика ошибок + ступенчатые подсказки)
 * - Hattie & Timperley (2007) (фокус на задаче и стратегии вместо пустой похвалы личности)
 * - Shute (2008) (дозированная обратная связь, отложенный показ ответа до попытки исправления)
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TrainerFeedbackEngine = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function parseUserNumber(raw) {
    if (raw === null || raw === undefined) return NaN;
    const normalized = String(raw)
      .trim()
      .replace(/\s+/g, '')
      .replace(/−|—|–/g, '-')
      .replace(',', '.');
    if (!normalized) return NaN;
    if (/^[+-]?\d+\/\d+$/.test(normalized)) {
      const parts = normalized.split('/');
      const num = parseFloat(parts[0]);
      const den = parseFloat(parts[1]);
      return den !== 0 ? num / den : NaN;
    }
    if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(normalized)) return NaN;
    return parseFloat(normalized);
  }

  function normalizeText(raw) {
    return String(raw === null || raw === undefined ? '' : raw)
      .trim()
      .toLowerCase()
      .replace(/ё/g, 'е')
      .replace(/\s+/g, ' ');
  }

  /**
   * Очищает список типичных ошибок: оставляет валидные числовые или текстовые шаблоны,
   * не совпадающие с правильным ответом и без дубликатов.
   */
  function finalizeCommonErrors(candidates, correctAnswer) {
    if (!Array.isArray(candidates)) return [];
    const correctNum = typeof correctAnswer === 'number' ? correctAnswer : parseUserNumber(correctAnswer);
    const correctText = normalizeText(correctAnswer);
    const seenNums = [];
    const seenTexts = new Set();
    const result = [];

    for (const item of candidates) {
      if (!item || !item.feedback) continue;

      if (typeof item.value === 'number' && Number.isFinite(item.value)) {
        if (!Number.isNaN(correctNum) && Math.abs(item.value - correctNum) < 0.0001) continue;
        if (seenNums.some((v) => Math.abs(v - item.value) < 0.0001)) continue;
        seenNums.push(item.value);
        result.push({
          value: Math.round(item.value * 1000000) / 1000000,
          tag: item.tag || 'common_error',
          label: item.label || 'Типичная ошибка',
          feedback: item.feedback
        });
      } else if (typeof item.text === 'string' && item.text.trim()) {
        const norm = normalizeText(item.text);
        if (!norm || norm === correctText || seenTexts.has(norm)) continue;
        seenTexts.add(norm);
        result.push({
          text: item.text.trim(),
          tag: item.tag || 'common_error',
          label: item.label || 'Типичная ошибка',
          feedback: item.feedback
        });
      }
    }
    return result;
  }

  /**
   * Детерминированная диагностика ответа ученика:
   * 1) Сначала проверяет явный список task.commonErrors (числовой и текстовый).
   * 2) Затем применяет безопасные универсальные эвристики (знак, сдвиг разряда, обратная дробь).
   */
  function diagnoseError(studentVal, task) {
    if (!task) return null;
    const parsed = parseUserNumber(studentVal);
    const normStudent = normalizeText(studentVal);

    if (Array.isArray(task.commonErrors) && task.commonErrors.length > 0) {
      for (const err of task.commonErrors) {
        if (!err || !err.feedback) continue;
        if (typeof err.value === 'number' && !Number.isNaN(parsed)) {
          if (Math.abs(parsed - err.value) < 0.0001) return err;
        }
        if (typeof err.text === 'string' && normStudent) {
          if (normalizeText(err.text) === normStudent) return err;
        }
        if (Array.isArray(err.texts) && normStudent) {
          if (err.texts.some((t) => normalizeText(t) === normStudent)) return err;
        }
      }
    }

    const expected = typeof task.answer === 'number' ? task.answer : parseUserNumber(task.answer);
    if (!Number.isNaN(parsed) && !Number.isNaN(expected) && expected !== 0) {
      // 1. Ошибка знака
      if (Math.abs(parsed + expected) < 0.0001) {
        return {
          tag: 'sign_error',
          label: 'Ошибка в знаке',
          feedback: 'Значение по модулю найдено верно, но потерян или лишний знак минус. Проверь знаки при переносе, раскрытии скобок или умножении.'
        };
      }

      // 2. Сдвиг разряда / запятой (в 10 или 100 раз)
      const ratios = [10, 0.1, 100, 0.01];
      for (const r of ratios) {
        if (Math.abs(parsed - expected * r) < Math.max(0.0001, Math.abs(expected * r) * 1e-6)) {
          return {
            tag: 'decimal_shift',
            label: 'Сдвиг разряда / запятой',
            feedback: 'Цифры совпадают с верными, но сбился разряд (положение запятой или лишние/потерянные нули). Проверь перевод единиц, проценты или счёт знаков после запятой.'
          };
        }
      }

      // 3. Обратная дробь (перепутаны числитель и знаменатель)
      if (Math.abs(expected) !== 1 && Math.abs(parsed - (1 / expected)) < 0.0005) {
        return {
          tag: 'reciprocal_error',
          label: 'Перевёрнутая дробь',
          feedback: 'Похоже, получена обратная величина (числитель и знаменатель поменялись местами). Проверь порядок деления.'
        };
      }

      // 4. Ошибка на ±1 (только если включено для задач на подсчёт)
      if (task.detectOffByOne && Number.isInteger(expected) && Math.abs(parsed - expected) === 1) {
        return {
          tag: 'off_by_one',
          label: 'Ошибка на 1 (граница)',
          feedback: 'Ответ отличается от верного ровно на 1. Проверь строгое/нестрогое неравенство или подсчёт граничного элемента.'
        };
      }
    }

    return null;
  }

  /**
   * Возвращает ступенчатую лестницу подсказок (от мягкой к конкретной),
   * не раскрывая финальный ответ.
   */
  function getHintLadder(task) {
    if (!task) return [];
    if (Array.isArray(task.hintLadder) && task.hintLadder.length > 0) {
      return task.hintLadder;
    }
    const ladder = [];
    if (task.hint) {
      ladder.push({
        level: 1,
        type: 'strategic',
        title: 'Направление решения',
        text: task.hint
      });
    }
    if (Array.isArray(task.solutionSteps) && task.solutionSteps.length > 1) {
      ladder.push({
        level: ladder.length + 1,
        type: 'conceptual',
        title: 'Первый шаг разбора',
        text: task.solutionSteps[0]
      });
    }
    return ladder;
  }

  /**
   * Формирует педагогически корректную обратную связь для UI тренажёра.
   */
  function buildFeedback(opts) {
    const {
      studentVal,
      task,
      isCorrect,
      attemptCount = 1,
      maxAttempts = 2,
      isTimed = false
    } = opts || {};

    if (isCorrect) {
      const strategy = task && task.successStrategy ? ` ${task.successStrategy}` : '';
      const title = attemptCount > 1
        ? 'Верно — ошибка исправлена!'
        : 'Верно!';
      return {
        action: 'success',
        level: strategy ? 'process' : 'task',
        title,
        message: strategy.trim(),
        diagnosis: null,
        nextHint: null
      };
    }

    const diagnosis = diagnoseError(studentVal, task);
    const ladder = getHintLadder(task);
    const nextHint = ladder[Math.min(attemptCount - 1, ladder.length - 1)] || null;

    if (!isTimed && attemptCount < maxAttempts) {
      if (diagnosis) {
        return {
          action: 'retry',
          level: 'elaboration',
          title: `🔍 ${diagnosis.label} (попытка ${attemptCount} из ${maxAttempts})`,
          message: `${diagnosis.feedback} Исправь этот шаг и проверь ответ ещё раз.`,
          diagnosis,
          nextHint
        };
      }
      const hintLine = nextHint && nextHint.text
        ? ` Подсказка: ${nextHint.text}`
        : ' Проверь ход решения шаг за шагом и попробуй ещё раз.';
      return {
        action: 'retry',
        level: nextHint ? 'strategic' : 'verification',
        title: `Пока неверно (попытка ${attemptCount} из ${maxAttempts})`,
        message: hintLine.trim(),
        diagnosis: null,
        nextHint
      };
    }

    const expectedStr = task ? (task.displayAnswer !== undefined ? task.displayAnswer : task.answer) : '';
    const diagSuffix = diagnosis ? ` Причина ошибки: ${diagnosis.feedback}` : '';
    return {
      action: 'reveal',
      level: 'elaboration',
      title: 'Пока неверно.',
      message: `Правильный ответ: ${expectedStr}.${diagSuffix} Изучи пошаговый разбор ниже.`,
      diagnosis,
      nextHint
    };
  }

  return {
    parseUserNumber,
    finalizeCommonErrors,
    diagnoseError,
    getHintLadder,
    buildFeedback
  };
}));
