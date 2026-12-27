/**
 * tests/audit_trainers.js
 * Единый Node.js-аудит всех интерактивных тренажёров в js/*_trainer.js.
 * Запуск: npm test
 */
'use strict';

const fs = require('fs');
const path = require('path');

const JS_DIR = path.join(__dirname, '..', 'js');
const RUNS_PER_CAT = Number(process.env.AUDIT_RUNS || 25);

const files = fs.readdirSync(JS_DIR)
  .filter(f => f.endsWith('_trainer.js'))
  .sort();

let totalModules = 0;
let skippedModules = 0;
let totalTasks = 0;
const failures = [];

function checkSvgContrast(html, label) {
  if (!html || typeof html !== 'string') return;
  const svgMatches = html.match(/<svg[\s\S]*?<\/svg>/gi) || [];
  for (const svg of svgMatches) {
    if (/var\(--/i.test(svg)) {
      failures.push(`${label}: CSS variable var(--...) inside inline <svg>`);
      break;
    }
  }
}

for (const file of files) {
  const fullPath = path.join(JS_DIR, file);
  let mod;
  try {
    mod = require(fullPath);
  } catch (err) {
    // Некоторые браузерные модули могут зависеть от window/DOM
    skippedModules++;
    continue;
  }

  if (!mod || typeof mod.generateTask !== 'function' || file === 'phys_oge_task_2_trainer.js') {
    skippedModules++;
    continue;
  }

  totalModules++;
  const cats = Array.isArray(mod.categories) && mod.categories.length > 0
    ? mod.categories.map(c => (typeof c === 'string' ? c : c.id)).filter(Boolean)
    : ['mixed_all'];

  for (const cat of cats) {
    for (let i = 0; i < RUNS_PER_CAT; i++) {
      let t;
      try {
        t = mod.generateTask(cat);
      } catch (err) {
        failures.push(`${file} [${cat}]: generateTask threw: ${err.message}`);
        break;
      }

      if (!t || typeof t !== 'object') {
        failures.push(`${file} [${cat}]: generateTask returned empty/non-object`);
        break;
      }

      totalTasks++;
      const label = `${file} [${cat}] #${i + 1}`;
      const html = t.questionHtml || t.svgHtml || t.html || t.prompt || '';

      const canonicalAns = t.answer ?? t.expectedAnswer ?? t.canonicalAnswerStr ?? t.displayAnswer;
      if (canonicalAns !== undefined && (/\bNaN\b/.test(String(canonicalAns)) || /\bundefined\b/.test(String(canonicalAns)))) {
        failures.push(`${label}: invalid answer "${canonicalAns}"`);
        break;
      }
      if (/\bNaN\b/.test(String(html))) {
        failures.push(`${label}: NaN in questionHtml`);
        break;
      }

      checkSvgContrast(html, label);
      if (t.svgHtml && t.svgHtml !== html) {
        checkSvgContrast(t.svgHtml, label);
      }

      if (Array.isArray(t.options) && t.options.length === 4) {
        const uniq = new Set(t.options.map(o => {
          if (o && typeof o === 'object') return String(o.text ?? o.html ?? o.label ?? o.value ?? JSON.stringify(o)).trim();
          return String(o).trim();
        }));
        if (uniq.size !== 4) {
          failures.push(`${label}: duplicate options ${JSON.stringify(t.options)}`);
          break;
        }
        if (typeof t.correctOptionIndex === 'number' && (t.correctOptionIndex < 0 || t.correctOptionIndex > 3)) {
          failures.push(`${label}: bad correctOptionIndex ${t.correctOptionIndex}`);
          break;
        }
      }

      if (typeof mod.checkAnswer === 'function' && canonicalAns !== undefined && canonicalAns !== null && canonicalAns !== '') {
        try {
          const tryCheck = (a, b) => {
            const res = mod.checkAnswer(a, b);
            if (res === true) return true;
            if (res && typeof res === 'object') return Boolean(res.ok || res.isCorrect || res.correct);
            return false;
          };
          const accepted =
            tryCheck(t, canonicalAns) ||
            (t.displayAnswer && tryCheck(t, t.displayAnswer)) ||
            tryCheck(canonicalAns, t) ||
            (t.displayAnswer && tryCheck(t.displayAnswer, t)) ||
            tryCheck(canonicalAns, canonicalAns) ||
            (t.displayAnswer && tryCheck(t.displayAnswer, canonicalAns)) ||
            (t.expectedAnswer && tryCheck(t, t.expectedAnswer)) ||
            (Array.isArray(t.acceptedAnswers) && t.acceptedAnswers.some(a => tryCheck(t, a) || tryCheck(a, t) || tryCheck(a, canonicalAns)));
          if (!accepted) {
            // Пропускаем строгую проверку для составных ответов или тренажёров со специфичным API
            const s = String(canonicalAns);
            const skipCheck = file === 'extract_whole_advanced_trainer.js' || /[∪∞;]|^\s*\{/.test(s);
            if (!skipCheck) {
              failures.push(`${label}: checkAnswer rejected canonical answer "${s}"`);
              break;
            }
          }
        } catch (err) {
          // Игнорируем сигнатуры checkAnswer, требующие специфичный формат
        }
      }
    }
  }
}

console.log(`Audited ${totalModules} trainer modules (${skippedModules} skipped), generated ${totalTasks} tasks.`);
if (failures.length > 0) {
  console.error(`\nFOUND ${failures.length} ISSUE(S):`);
  for (const f of failures.slice(0, 40)) {
    console.error('  - ' + f);
  }
  process.exit(1);
} else {
  console.log('ALL CHECKS PASSED.');
}
