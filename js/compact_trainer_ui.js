/**
 * compact_trainer_ui.js
 * Единая лёгкая оболочка интерфейса для новых интерактивных тренажёров
 * (фильтры категорий, ?cat=..., шпаргалка, режимы выбора 1–4 / ручного ввода,
 * горячие клавиши, тёмная/светлая тема и трекинг рангов).
 */
(function () {
  'use strict';

  window.mountCompactTrainer = function (cfg) {
    const TRAINER_ID = cfg.trainerId;
    const engine = cfg.engine;
    const manualOnly = cfg.manualOnly === true;
    const lockSolutionUntilAttempt = cfg.lockSolutionUntilAttempt === true;
    const inputModeAllowed = manualOnly || cfg.allowManual !== false;
    let currentCategory = 'mixed_all';
    let currentTask = null;
    let mode = manualOnly ? 'manual' : 'choice';
    let answered = false;

    const cats = Array.isArray(engine.categories) ? engine.categories : [{ id: 'mixed_all', title: 'Все темы' }];
    const root = document.getElementById('trainer-app');
    if (!root) return;

    root.innerHTML = `
      <div class="ct-stats">
        <div class="ct-stat"><div class="ct-lbl">Решено</div><div class="ct-val" id="ct-solved">0</div></div>
        <div class="ct-stat"><div class="ct-lbl">Серия</div><div class="ct-val" id="ct-streak">0</div></div>
        <div class="ct-stat"><div class="ct-lbl">Рекорд</div><div class="ct-val" id="ct-best">0</div></div>
        <div class="ct-stat"><div class="ct-lbl">Звание</div><div class="ct-val" id="ct-rank" style="font-size:0.9rem;">Новичок</div></div>
      </div>
      <div class="ct-cats" id="ct-cats">
        ${cats.map((c, i) => `<button type="button" class="cat-btn ${i === 0 ? 'active' : ''}" data-cat="${c.id}">${c.title}</button>`).join('')}
      </div>
      <div class="ct-tools">
        ${inputModeAllowed && !manualOnly ? `
          <button type="button" class="ct-tool active" id="ct-mode-choice">Выбор ответа (1–4)</button>
          <button type="button" class="ct-tool" id="ct-mode-manual">Ручной ввод</button>
        ` : ''}
        ${cfg.cheatHtml ? `<button type="button" class="ct-tool" id="ct-cheat-btn">📌 Шпаргалка</button>` : ''}
      </div>
      ${cfg.cheatHtml ? `<section class="ct-cheat" id="ct-cheat">${cfg.cheatHtml}</section>` : ''}
      <section class="ct-card">
        <div class="ct-meta">
          <span class="ct-badge" id="ct-badge">...</span>
          <button type="button" class="ct-ghost" id="ct-new" style="min-height:34px;font-size:12.5px;">↻ Новая задача</button>
        </div>
        <div class="ct-q" id="ct-q"></div>
        <div class="ct-opts" id="ct-opts"></div>
        ${inputModeAllowed ? `
          <div class="ct-manual" id="ct-manual">
            <input type="text" class="ct-inp" id="ct-inp" placeholder="${cfg.placeholder || 'Введите ответ'}" autocomplete="off" />
            <button type="button" class="ct-accent" id="ct-check">Проверить</button>
          </div>
          ${Array.isArray(cfg.symbolButtons) && cfg.symbolButtons.length ? `
            <div class="ct-sym-bar" id="ct-sym-bar" style="display:flex;gap:6px;flex-wrap:wrap;margin:-4px 0 12px;">
              ${cfg.symbolButtons.map(sym => `<button type="button" class="ct-ghost ct-sym-btn" data-sym="${sym}" style="min-height:32px;padding:0 12px;font-weight:700;">${sym}</button>`).join('')}
            </div>
          ` : ''}
        ` : ''}
        <div class="ct-actions">
          <button type="button" class="ct-primary" id="ct-next">Следующая задача →</button>
          <button type="button" class="ct-ghost" id="ct-hint-btn">💡 Подсказка</button>
          <button type="button" class="ct-ghost" id="ct-sol-btn">🔍 Разбор</button>
        </div>
        <div class="ct-fb" id="ct-fb" role="status" aria-live="polite"></div>
        <div class="ct-hint" id="ct-hint"></div>
        <div class="ct-sol" id="ct-sol"><strong>Пошаговое решение:</strong><ol id="ct-steps"></ol></div>
      </section>
      <p class="ct-hotkeys">Горячие клавиши: ${manualOnly ? '' : '<code>1–4</code> выбор ответа · '}<code>Enter</code> проверить / дальше · <code>Space</code> новая задача</p>
    `;

    const elSolved = document.getElementById('ct-solved');
    const elStreak = document.getElementById('ct-streak');
    const elBest = document.getElementById('ct-best');
    const elRank = document.getElementById('ct-rank');
    const elBadge = document.getElementById('ct-badge');
    const elQ = document.getElementById('ct-q');
    const elOpts = document.getElementById('ct-opts');
    const elManual = document.getElementById('ct-manual');
    const elInp = document.getElementById('ct-inp');
    const elFb = document.getElementById('ct-fb');
    const elHint = document.getElementById('ct-hint');
    const elSol = document.getElementById('ct-sol');
    const elSolBtn = document.getElementById('ct-sol-btn');
    const elSteps = document.getElementById('ct-steps');
    const elHotkeys = root.querySelector('.ct-hotkeys');
    let sessionSolvedCount = 0;

    function setSolLocked(locked) {
      if (!elSolBtn) return;
      elSolBtn.disabled = locked;
      elSolBtn.style.opacity = locked ? '0.52' : '';
      elSolBtn.style.cursor = locked ? 'not-allowed' : '';
      elSolBtn.title = locked ? 'Сначала введите хотя бы один ответ' : '';
    }

    function syncStats() {
      if (!window.TrainerTracker) return;
      const st = window.TrainerTracker.getStats(TRAINER_ID);
      if (!st) return;
      elSolved.textContent = st.totalSolved || 0;
      elStreak.textContent = st.currentStreak || 0;
      elBest.textContent = st.maxStreak || 0;
      const r = typeof window.TrainerTracker.getRank === 'function'
        ? window.TrainerTracker.getRank(TRAINER_ID, st.maxStreak || 0)
        : (typeof window.TrainerTracker.getRankForStreak === 'function'
            ? window.TrainerTracker.getRankForStreak(TRAINER_ID, st.maxStreak || 0)
            : null);
      elRank.textContent = typeof r === 'string' ? (r || 'Новичок') : (r && r.title ? r.title : 'Новичок');
    }

    function applyMode() {
      const bc = document.getElementById('ct-mode-choice');
      const bm = document.getElementById('ct-mode-manual');
      if (!inputModeAllowed || mode === 'choice') {
        elOpts.style.display = 'grid';
        if (elManual) elManual.style.display = 'none';
        if (bc) bc.classList.add('active');
        if (bm) bm.classList.remove('active');
      } else {
        elOpts.style.display = 'none';
        if (elManual) elManual.style.display = 'flex';
        if (bm) bm.classList.add('active');
        if (bc) bc.classList.remove('active');
        if (elInp) elInp.focus();
      }
    }

    let wrongAttempts = 0;

    function finish(ok) {
      answered = true;
      setSolLocked(false);
      if (ok) {
        sessionSolvedCount += 1;
        if (sessionSolvedCount >= 2 && elHotkeys) {
          elHotkeys.classList.add('is-faded');
        }
      }
      if (window.TrainerTracker) { window.TrainerTracker.recordAttempt(TRAINER_ID, ok); syncStats(); }
      elFb.className = ok ? 'ct-fb ok' : 'ct-fb err';
      if (ok) {
        const strat = currentTask && currentTask.successStrategy ? ` ${currentTask.successStrategy}` : '';
        const prefix = wrongAttempts > 0 ? 'Верно — ошибка исправлена!' : 'Верно!';
        elFb.textContent = `${prefix} Ответ: ${currentTask.displayAnswer}.${strat}`;
      } else {
        elFb.textContent = `Неверно. Правильный ответ: ${currentTask.displayAnswer}. Изучи разбор ниже.`;
        elSol.classList.add('open');
      }
    }

    function diagnoseManualError(val) {
      if (window.TrainerFeedbackEngine && typeof window.TrainerFeedbackEngine.diagnoseError === 'function') {
        return window.TrainerFeedbackEngine.diagnoseError(val, currentTask);
      }
      if (engine && typeof engine.diagnoseError === 'function') {
        return engine.diagnoseError(val, currentTask);
      }
      const u = parseFloat(String(val || '').trim().replace(/\s+/g, '').replace(/−|—/g, '-').replace(',', '.'));
      const c = parseFloat(String(currentTask && currentTask.answer !== undefined ? currentTask.answer : '').trim().replace(/−|—/g, '-').replace(',', '.'));
      if (!Number.isNaN(u) && !Number.isNaN(c) && c !== 0) {
        if (Math.abs(u + c) < 0.0001) {
          return { label: 'Ошибка в знаке', feedback: 'Модуль значения найден верно, но потерян или лишний знак минус.' };
        }
        if (Math.abs(u - c * 10) < 0.0001 || Math.abs(u - c / 10) < 0.0001 || Math.abs(u - c * 100) < 0.0001 || Math.abs(u - c / 100) < 0.0001) {
          return { label: 'Сдвиг разряда / запятой', feedback: 'Цифры похожи на верные, но сбился разряд или перевод единиц.' };
        }
      }
      return null;
    }

    function checkChoice(idx, btn) {
      if (answered || !currentTask) return;
      const ok = idx === currentTask.correctOptionIndex;
      const btns = elOpts.querySelectorAll('.ct-opt');
      if (!ok && wrongAttempts === 0 && btns.length > 2) {
        wrongAttempts++;
        btn.disabled = true;
        btn.classList.add('wrong');
        if (currentTask.hint) elHint.classList.add('open');
        elFb.className = 'ct-fb err';
        elFb.textContent = 'Пока неверно (попытка 1 из 2). Посмотри подсказку и выбери другой вариант.';
        return;
      }
      btns.forEach(b => b.disabled = true);
      btn.classList.add(ok ? 'correct' : 'wrong');
      if (!ok && btns[currentTask.correctOptionIndex]) btns[currentTask.correctOptionIndex].classList.add('correct');
      finish(ok);
    }

    function checkManual() {
      if (!inputModeAllowed || answered || !currentTask || !elInp) return;
      const val = elInp.value.trim();
      if (!val) return;
      const ok = engine.checkAnswer(currentTask, val);
      if (!ok && wrongAttempts === 0) {
        wrongAttempts++;
        setSolLocked(false);
        const diag = diagnoseManualError(val);
        if (currentTask.hint) elHint.classList.add('open');
        elFb.className = 'ct-fb err';
        elFb.textContent = (diag && diag.feedback)
          ? `🔍 ${diag.label}: ${diag.feedback} Исправь и проверь ещё раз.`
          : 'Пока неверно (попытка 1 из 2). Сверь решение с подсказкой и попробуй ещё раз.';
        elInp.focus();
        elInp.select();
        return;
      }
      finish(ok);
    }

    function loadNew() {
      currentTask = engine.generateTask(currentCategory);
      answered = false;
      wrongAttempts = 0;
      elBadge.textContent = currentTask.categoryName || '';
      elQ.innerHTML = currentTask.questionHtml || '';
      elFb.className = 'ct-fb'; elFb.textContent = '';
      elHint.className = 'ct-hint'; elHint.innerHTML = `<strong>Подсказка:</strong> ${currentTask.hint || ''}`;
      elSol.className = 'ct-sol'; elSteps.innerHTML = (currentTask.solutionSteps || []).map(s => `<li>${s}</li>`).join('');
      setSolLocked(lockSolutionUntilAttempt);
      if (elInp) elInp.value = '';
      elOpts.innerHTML = '';
      (currentTask.options || []).forEach((opt, idx) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'ct-opt';
        b.innerHTML = `<span class="ct-key">${idx + 1}</span><span>${opt}</span>`;
        b.addEventListener('click', () => checkChoice(idx, b));
        elOpts.appendChild(b);
      });
      applyMode();
    }

    root.querySelectorAll('.cat-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        root.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active'); currentCategory = btn.dataset.cat; loadNew();
      });
    });

    if (inputModeAllowed) {
      const bc = document.getElementById('ct-mode-choice');
      const bm = document.getElementById('ct-mode-manual');
      if (bc) bc.addEventListener('click', () => { mode = 'choice'; applyMode(); });
      if (bm) bm.addEventListener('click', () => { mode = 'manual'; applyMode(); });
      document.getElementById('ct-check').addEventListener('click', checkManual);
      root.querySelectorAll('.ct-sym-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          if (!elInp || answered) return;
          const sym = btn.dataset.sym || '';
          const start = elInp.selectionStart ?? elInp.value.length;
          const end = elInp.selectionEnd ?? elInp.value.length;
          elInp.value = elInp.value.slice(0, start) + sym + elInp.value.slice(end);
          elInp.focus();
          try { elInp.setSelectionRange(start + sym.length, start + sym.length); } catch (_) {}
        });
      });
    }
    const cheatBtn = document.getElementById('ct-cheat-btn');
    if (cheatBtn) cheatBtn.addEventListener('click', () => document.getElementById('ct-cheat').classList.toggle('open'));
    document.getElementById('ct-next').addEventListener('click', loadNew);
    document.getElementById('ct-new').addEventListener('click', loadNew);
    document.getElementById('ct-hint-btn').addEventListener('click', () => elHint.classList.toggle('open'));
    document.getElementById('ct-sol-btn').addEventListener('click', () => elSol.classList.toggle('open'));

    document.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT') {
        if (e.key === 'Enter') { e.preventDefault(); answered ? loadNew() : checkManual(); }
        return;
      }
      if (mode === 'choice' && !answered && ['1','2','3','4'].includes(e.key)) {
        const b = elOpts.querySelectorAll('.ct-opt')[Number(e.key) - 1];
        if (b) checkChoice(Number(e.key) - 1, b);
      } else if (e.key === 'Enter' && answered) { e.preventDefault(); loadNew(); }
      else if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); loadNew(); }
    });

    try {
      const initCat = new URLSearchParams(window.location.search).get('cat');
      if (initCat) {
        const m = root.querySelector(`.cat-btn[data-cat="${initCat}"]`);
        if (m) { root.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active')); m.classList.add('active'); currentCategory = initCat; }
      }
    } catch (e) {}

    syncStats();
    loadNew();
  };
})();
