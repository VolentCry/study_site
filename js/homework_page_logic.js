(function() {
    // Theme setup
    const themeToggleBtn = document.getElementById('theme-toggle');
    const themeIcon = document.getElementById('theme-icon');
    function updateHomeworkThemeUI(th) {
        const isLight = th === 'light';
        document.documentElement.setAttribute('data-theme', th);
        document.documentElement.dataset.theme = th;
        if (themeIcon) themeIcon.textContent = isLight ? '🌙' : '☀️';
    }
    const savedTheme = window.StudyTheme ? window.StudyTheme.get() : (localStorage.getItem('profileTheme') || localStorage.getItem('site_theme') || 'dark');
    updateHomeworkThemeUI(savedTheme);

    if (themeToggleBtn) {
        themeToggleBtn.addEventListener('click', () => {
            if (window.StudyTheme) {
                const next = window.StudyTheme.toggle(true);
                updateHomeworkThemeUI(next);
            } else {
                const cur = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
                const next = cur === 'dark' ? 'light' : 'dark';
                localStorage.setItem('profileTheme', next);
                localStorage.setItem('site_theme', next);
                updateHomeworkThemeUI(next);
            }
        });
    }

    window.addEventListener('study-theme-changed', (e) => {
        updateHomeworkThemeUI(e.detail);
    });

    // Parse URL parameters
    const urlParams = new URLSearchParams(window.location.search);
    const homeworkId = urlParams.get('id');
    const studentIdParam = urlParams.get('student_id');
    const solveModeParam = urlParams.get('mode') === 'solve';
    let isTeacherSolveMode = false;
    let teacherSolveSubmitted = false;

    const loader = document.getElementById('hw-loader');
    const errorBox = document.getElementById('hw-error');
    const errorMsg = document.getElementById('error-message');
    const content = document.getElementById('hw-content');
    const tasksContainer = document.getElementById('tasks-container');
    const bottomBar = document.getElementById('hw-bottom-bar');
    const saveIndicator = document.getElementById('save-indicator');
    const saveIndicatorText = document.getElementById('save-indicator-text');
    const btnSaveDraft = document.getElementById('btn-save-draft');
    const btnSubmitHw = document.getElementById('btn-submit-hw');
    const submitModal = document.getElementById('submit-confirm-modal');
    const btnCancelModal = document.getElementById('btn-cancel-modal');
    const btnConfirmSubmit = document.getElementById('btn-confirm-submit');
    const toast = document.getElementById('toast');

    const pendingBanner = document.getElementById('hw-pending-banner');
    const pendingScoreEl = document.getElementById('hw-pending-score');
    const scoreLabel = document.getElementById('hw-score-label');
    const resultModal = document.getElementById('submit-result-modal');
    const modalResultScore = document.getElementById('modal-result-score');
    const btnCloseResultModal = document.getElementById('btn-close-result-modal');

    let hwData = null;
    let currentAnswers = {};
    let errorWorkMap = {};
    let isSavingDraft = false;
    let draftDebounceTimer = null;
    const loadedTrainerScripts = new Set();

    function loadScriptOnce(src) {
        if (loadedTrainerScripts.has(src)) return Promise.resolve();
        const existing = document.querySelector(`script[src="${src}"]`);
        if (existing) {
            loadedTrainerScripts.add(src);
            return Promise.resolve();
        }
        return new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = src;
            s.onload = () => { loadedTrainerScripts.add(src); resolve(); };
            s.onerror = () => reject(new Error(`Не удалось загрузить ${src}`));
            document.head.appendChild(s);
        });
    }

    function parseErrorWorkNum(raw) {
        if (raw === null || raw === undefined) return NaN;
        const norm = String(raw).trim().replace(/\s+/g, '').replace(/−|—/g, '-').replace(',', '.');
        if (!norm || !/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(norm)) return NaN;
        return parseFloat(norm);
    }

    function diagnoseTaskError(studentVal, task) {
        if (window.TrainerFeedbackEngine && typeof window.TrainerFeedbackEngine.diagnoseError === 'function') {
            return window.TrainerFeedbackEngine.diagnoseError(studentVal, task);
        }
        if (!task || !Array.isArray(task.commonErrors) || !task.commonErrors.length) return null;
        const parsed = parseErrorWorkNum(studentVal);
        if (isNaN(parsed)) return null;
        for (const err of task.commonErrors) {
            if (err && typeof err.value === 'number' && Math.abs(parsed - err.value) < 0.0001) {
                return err;
            }
        }
        return null;
    }

    function checkParallelTaskAnswer(userRaw, pTask, engine) {
        if (!userRaw || !String(userRaw).trim()) return false;
        const val = String(userRaw).trim();
        if (engine && typeof engine.checkAnswer === 'function') {
            try {
                if (engine.checkAnswer(val, pTask.answer)) return true;
            } catch (e) {}
        }
        const norm = s => String(s || '').trim().replace(/\s+/g, '').replace(/−|—/g, '-').replace(',', '.').toLowerCase();
        const target = pTask.answer !== undefined && pTask.answer !== null ? String(pTask.answer) : String(pTask.displayAnswer || '');
        if (norm(val) === norm(target)) return true;
        const uNum = parseErrorWorkNum(val);
        const cNum = parseErrorWorkNum(target);
        if (!isNaN(uNum) && !isNaN(cNum) && Math.abs(uNum - cNum) < 0.0001) return true;
        const accepted = pTask.acceptedAnswers || pTask.accepted_answers;
        if (Array.isArray(accepted)) {
            if (accepted.some(a => norm(a) === norm(val))) return true;
        }
        return false;
    }

    function resolveTrainerGeneratorSpec(task) {
        if (!task) return null;
        const tt = String(task.trainerType || '');
        const tid = String(task.taskId || task.id || '');
        const subType = String(task.subType || '');
        const cat = String(task.category || '');

        // OGE Task 9 (supports exact subType consolidation + full inner-loop!)
        const oge9SubTypes = new Set([
            'linear_simple', 'linear_brackets_simple', 'linear_brackets_minus', 'linear_brackets_both',
            'linear_fractions', 'quad_incomplete_c', 'quad_incomplete_b', 'quad_full',
            'quad_brackets_diff', 'quad_brackets_sq', 'rational_simple', 'rational_proportion',
            'system_linear', 'system_diff_sq'
        ]);
        if (tt.startsWith('oge9_') || tid.startsWith('oge9_') || oge9SubTypes.has(subType) ||
            ['linear_equations', 'quadratic_equations', 'rational_equations', 'equation_systems'].includes(cat)) {
            const catMap = {
                'oge9_all': 'mixed_all', 'oge9_linear': 'linear_equations',
                'oge9_quadratic': 'quadratic_equations', 'oge9_rational': 'rational_equations',
                'oge9_systems': 'equation_systems'
            };
            return {
                script: 'js/oge_task_9_trainer.js',
                globalName: 'OgeTask9Trainer',
                generate: (eng) => subType && typeof eng.generateTaskBySubType === 'function'
                    ? eng.generateTaskBySubType(subType)
                    : eng.generateTask(catMap[tt] || cat || 'mixed_all')
            };
        }

        // Standard OGE math trainers (6, 7, 8, 10, 11, 12, 13, 14, 15, 16, 17, 18)
        const ogeNumMatch = (tt || tid).match(/^oge(\d+)_/);
        if (ogeNumMatch) {
            const num = parseInt(ogeNumMatch[1], 10);
            if ([6, 7, 8, 10, 11, 12, 13, 14, 15, 16, 17, 18].includes(num)) {
                return {
                    script: `js/oge_task_${num}_trainer.js`,
                    globalName: `OgeTask${num}Trainer`,
                    generate: (eng) => eng.generateTask(cat || 'mixed_all')
                };
            }
        }

        // Other popular school trainers
        const prefixSpecs = [
            ['fsu_', 'js/fsu_trainer.js', 'FsuTrainer'],
            ['monomials_', 'js/monomials_trainer.js', 'MonomialsTrainer'],
            ['polynomials_', 'js/polynomials_trainer.js', 'PolynomialsTrainer'],
            ['linear_', 'js/linear_function_trainer.js', 'LinearFunctionTrainer'],
            ['triangle_lines_', 'js/triangle_lines_trainer.js', 'TriangleLinesTrainer'],
            ['tc_', 'js/triangle_congruence_trainer.js', 'TriangleCongruenceTrainer'],
            ['powers_', 'js/powers_trainer.js', 'PowersTrainer'],
            ['units14_', 'js/units_conversion_1_4_trainer.js', 'UnitsConversion14Trainer'],
            ['units_', 'js/units_conversion_trainer.js', 'UnitsConversionTrainer'],
            ['divisibility_', 'js/divisibility_trainer.js', 'DivisibilityTrainer'],
            ['divadv_', 'js/divisors_advanced_5_trainer.js', 'DivisorsAdvanced5Trainer'],
            ['extract_whole_', 'js/extract_whole_advanced_trainer.js', 'ExtractWholeAdvancedTrainer'],
            ['sets5_', 'js/sets_5_trainer.js', 'Sets5Trainer']
        ];
        for (const [pref, script, globalName] of prefixSpecs) {
            if (tt.startsWith(pref)) {
                return {
                    script,
                    globalName,
                    generate: (eng) => eng.generateTask(tt)
                };
            }
        }
        return null;
    }

    function updateErrorWorkSummaryBanner() {
        const banner = document.getElementById('hw-error-work-banner');
        if (!banner || !hwData) return;

        const sub = hwData.submission || {};
        const isTeacher = Boolean(window.isTeacher || (hwData && hwData.isTeacherView)) && !isTeacherSolveMode;
        if (sub.status !== 'checked') {
            banner.style.display = 'none';
            return;
        }

        const allTasks = Array.isArray(hwData.tasks) ? hwData.tasks : [];
        const wrongIndices = [];
        allTasks.forEach((task, idx) => {
            const isBonus = Boolean(task && (task.isBonus || task.is_bonus));
            const isCorrect = (task.is_correct === true || task.isCorrect === true);
            const studentVal = String(task.studentAnswer || currentAnswers[idx] || '').trim();
            const isSkippedBonus = isBonus && !isCorrect && !studentVal;
            if (!isCorrect && !isSkippedBonus) {
                wrongIndices.push(idx);
            }
        });

        if (wrongIndices.length === 0) {
            banner.style.display = 'none';
            return;
        }

        const resolvedCount = wrongIndices.filter(idx => {
            const entry = errorWorkMap[String(idx)];
            return entry && entry.status === 'done';
        }).length;
        const pct = Math.round((resolvedCount / wrongIndices.length) * 100);
        const isDone = resolvedCount >= wrongIndices.length;

        banner.style.display = 'flex';
        banner.classList.toggle('is-complete', isDone);

        const iconEl = document.getElementById('hw-ew-icon');
        const titleEl = document.getElementById('hw-ew-title');
        const subEl = document.getElementById('hw-ew-sub');
        const counterEl = document.getElementById('hw-ew-counter');
        const fillEl = document.getElementById('hw-ew-bar-fill');

        if (iconEl) iconEl.textContent = isDone ? '🎉' : '🛠️';
        if (counterEl) counterEl.textContent = `${resolvedCount} / ${wrongIndices.length}`;
        if (fillEl) fillEl.style.width = `${pct}%`;

        if (isTeacher) {
            if (titleEl) titleEl.textContent = isDone ? 'Ученик отработал все ошибки' : 'Прогресс работы над ошибками ученика';
            if (subEl) subEl.textContent = isDone
                ? `Отработаны все ${wrongIndices.length} ошибочных задания. Исходный балл за работу сохранён без изменений.`
                : `Ученик отработал ${resolvedCount} из ${wrongIndices.length} неверных заданий.`;
        } else {
            if (titleEl) titleEl.textContent = isDone ? 'Все ошибки отработаны!' : 'Работа над ошибками';
            if (subEl) subEl.textContent = isDone
                ? 'Отличная работа: ты разобрал и закрепил каждый ошибочный номер. При желании можно потренировать ещё.'
                : 'Нажми «Отработать ошибку» в неверных карточках ниже и реши похожий пример — исходная оценка не изменится, но пробел будет закрыт.';
        }
    }

    async function saveErrorWorkProgress(taskIndex, payload) {
        const res = await fetch(`/api/student/homeworks/${encodeURIComponent(homeworkId)}/error-work`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(Object.assign({ taskIndex }, payload || {}))
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
            throw new Error(data.error || 'Не удалось сохранить прогресс работы над ошибками.');
        }
        if (data.errorWork && typeof data.errorWork === 'object') {
            errorWorkMap = data.errorWork;
            if (hwData && hwData.submission) {
                hwData.submission.errorWork = errorWorkMap;
            }
        }
        updateErrorWorkSummaryBanner();
        return data;
    }

    function markCardErrorWorkDone(card, index) {
        const headerLeft = card.querySelector('.task-header-left');
        if (headerLeft && !headerLeft.querySelector('.ew-done-badge')) {
            const badge = document.createElement('span');
            badge.className = 'ew-done-badge';
            badge.textContent = '✓ Ошибка отработана';
            headerLeft.appendChild(badge);
        }
        const launchBtn = card.querySelector(`.ew-launch-btn[data-index="${index}"]`);
        if (launchBtn) {
            launchBtn.classList.add('is-done');
            launchBtn.innerHTML = '<span>🔁</span> <span>Потренировать ещё похожую</span>';
        }
    }

    async function openErrorWorkPanel(card, task, index) {
        const panel = card.querySelector(`#ew-panel-${index}`);
        if (!panel) return;

        if (panel.classList.contains('active')) {
            panel.classList.remove('active');
            return;
        }
        panel.classList.add('active');
        panel.innerHTML = '<div style="font-size:0.9rem; color:var(--muted);">Готовим похожую задачу для отработки...</div>';

        const spec = resolveTrainerGeneratorSpec(task);
        let engine = null;
        let parallelTask = null;

        if (spec) {
            try {
                await loadScriptOnce(spec.script);
                engine = window[spec.globalName];
                if (engine && typeof spec.generate === 'function') {
                    for (let attempt = 0; attempt < 8; attempt++) {
                        const cand = spec.generate(engine);
                        if (!cand) break;
                        parallelTask = cand;
                        if (cand.questionHtml && cand.questionHtml !== task.questionHtml) break;
                    }
                }
            } catch (e) {
                parallelTask = null;
            }
        }

        const renderMath = (el) => {
            if (el && window.StudyMath && typeof window.StudyMath.renderMathInElement === 'function') {
                window.StudyMath.renderMathInElement(el);
            }
        };

        // --- РЕЖИМ A: Свежая похожая задача из генератора (с inner-loop подсказками, если есть) ---
        if (parallelTask && (parallelTask.questionHtml || parallelTask.text)) {
            let ewAttempts = 0;
            let ewHintsUsed = 0;
            let ewSolved = false;
            let lastErrorTag = '';
            const ladder = Array.isArray(parallelTask.hintLadder) ? parallelTask.hintLadder : [];

            panel.innerHTML = `
                <div class="ew-panel-header">
                    <span class="ew-panel-title">🔁 Похожая задача для отработки ошибки</span>
                    <button type="button" class="ew-panel-close">Свернуть</button>
                </div>
                <div class="ew-problem-box">${parallelTask.questionHtml ? formatMathHtml(parallelTask.questionHtml) : formatMathHtml(escapeHtml(parallelTask.text || ''))}</div>
                <div class="ew-input-row">
                    <input type="text" class="ew-input" placeholder="Введите ответ..." autocomplete="off">
                    <button type="button" class="ew-btn-primary ew-check-btn">Проверить</button>
                </div>
                <div class="ew-feedback"></div>
                <div class="ew-hints-list"></div>
                <div class="ew-tools-row">
                    ${ladder.length > 0
                        ? `<button type="button" class="ew-btn-secondary ew-hint-btn">🧭 Подсказка (0/${ladder.length})</button>`
                        : (parallelTask.hint ? `<button type="button" class="ew-btn-secondary ew-hint-btn">🧭 Подсказка</button>` : '')}
                    ${Array.isArray(parallelTask.solutionSteps) && parallelTask.solutionSteps.length
                        ? `<button type="button" class="ew-btn-secondary ew-sol-btn">💡 Разбор</button>`
                        : ''}
                    <button type="button" class="ew-btn-secondary ew-regen-btn">🔄 Другой пример</button>
                </div>
                <div class="ew-solution-box" style="display:none;"></div>
            `;
            renderMath(panel);

            const inputEl = panel.querySelector('.ew-input');
            const checkBtn = panel.querySelector('.ew-check-btn');
            const fbEl = panel.querySelector('.ew-feedback');
            const hintsListEl = panel.querySelector('.ew-hints-list');
            const hintBtn = panel.querySelector('.ew-hint-btn');
            const solBtn = panel.querySelector('.ew-sol-btn');
            const solBox = panel.querySelector('.ew-solution-box');
            const regenBtn = panel.querySelector('.ew-regen-btn');
            const closeBtn = panel.querySelector('.ew-panel-close');

            closeBtn.addEventListener('click', () => panel.classList.remove('active'));
            regenBtn.addEventListener('click', () => {
                panel.classList.remove('active');
                openErrorWorkPanel(card, task, index);
            });

            if (hintBtn) {
                hintBtn.addEventListener('click', () => {
                    if (ladder.length > 0) {
                        if (ewHintsUsed >= ladder.length) return;
                        const h = ladder[ewHintsUsed];
                        ewHintsUsed++;
                        const cardEl = document.createElement('div');
                        cardEl.className = 'ew-hint-card';
                        const metaText = `Уровень ${h.level} · ${h.title || 'Подсказка'}`;
                        if (h.type === 'step_check' && Array.isArray(h.options)) {
                            cardEl.innerHTML = `<div class="ew-hint-meta">🪜 ${escapeHtml(metaText)}</div><div>${h.prompt}</div><div class="ew-step-opts"></div><div class="ew-feedback" style="margin-top:8px;"></div>`;
                            const optsWrap = cardEl.querySelector('.ew-step-opts');
                            const stepFb = cardEl.querySelector('.ew-feedback');
                            h.options.forEach(optText => {
                                const b = document.createElement('button');
                                b.type = 'button';
                                b.className = 'ew-opt-btn';
                                b.innerHTML = optText;
                                b.addEventListener('click', () => {
                                    if (optText === h.correctOption) {
                                        b.classList.add('is-correct');
                                        optsWrap.querySelectorAll('.ew-opt-btn').forEach(x => { x.disabled = true; });
                                        stepFb.className = 'ew-feedback show ok';
                                        stepFb.innerHTML = `✓ ${h.afterSuccess}`;
                                        inputEl.focus();
                                    } else {
                                        b.classList.add('is-wrong');
                                        b.disabled = true;
                                        stepFb.className = 'ew-feedback show diag';
                                        stepFb.innerHTML = `↺ ${h.wrongFeedback || 'Попробуй другой вариант.'}`;
                                    }
                                    renderMath(stepFb);
                                });
                                optsWrap.appendChild(b);
                            });
                        } else {
                            cardEl.innerHTML = `<div class="ew-hint-meta">🧭 ${escapeHtml(metaText)}</div><div>${h.text}</div>`;
                        }
                        hintsListEl.appendChild(cardEl);
                        renderMath(cardEl);
                        if (ewHintsUsed >= ladder.length) {
                            hintBtn.textContent = `🧭 Все подсказки (${ewHintsUsed}/${ladder.length})`;
                            hintBtn.disabled = true;
                        } else {
                            hintBtn.textContent = `🧭 Подсказка (${ewHintsUsed}/${ladder.length})`;
                        }
                    } else if (parallelTask.hint && ewHintsUsed === 0) {
                        ewHintsUsed = 1;
                        const cardEl = document.createElement('div');
                        cardEl.className = 'ew-hint-card';
                        cardEl.innerHTML = `<div class="ew-hint-meta">🧭 Подсказка</div><div>${formatMathHtml(escapeHtml(parallelTask.hint))}</div>`;
                        hintsListEl.appendChild(cardEl);
                        renderMath(cardEl);
                        hintBtn.disabled = true;
                    }
                });
            }

            if (solBtn && solBox) {
                solBtn.addEventListener('click', () => {
                    if (solBox.style.display === 'none') {
                        const stepsLi = parallelTask.solutionSteps.map(s => `<li>${formatSolutionStep(s)}</li>`).join('');
                        solBox.innerHTML = `<div class="solution-steps" style="margin-top:4px;"><ol>${stepsLi}</ol></div>`;
                        solBox.style.display = 'block';
                        renderMath(solBox);
                    } else {
                        solBox.style.display = 'none';
                    }
                });
            }

            const doCheck = async () => {
                if (ewSolved) return;
                const val = inputEl.value.trim();
                if (!val) { inputEl.focus(); return; }
                ewAttempts++;

                if (checkParallelTaskAnswer(val, parallelTask, engine)) {
                    ewSolved = true;
                    inputEl.disabled = true;
                    checkBtn.disabled = true;
                    fbEl.className = 'ew-feedback show ok';
                    const strat = parallelTask.successStrategy ? ` ${parallelTask.successStrategy}` : '';
                    fbEl.innerHTML = `<strong>✓ Верно! Ошибка отработана.</strong>${strat}`;
                    try {
                        await saveErrorWorkProgress(index, {
                            mode: 'parallel',
                            attempts: ewAttempts,
                            hintsUsed: ewHintsUsed,
                            errorTag: lastErrorTag
                        });
                        markCardErrorWorkDone(card, index);
                        showToast('✓ Ошибка отработана и сохранена!');
                    } catch (err) {
                        showToast(err.message || 'Ответ верный, но не удалось сохранить статус.');
                    }
                    return;
                }

                // Неверный ответ — пробуем адресную диагностику!
                const diag = (engine && typeof engine.diagnoseError === 'function')
                    ? engine.diagnoseError(val, parallelTask)
                    : diagnoseTaskError(val, parallelTask);
                if (diag && diag.feedback) {
                    lastErrorTag = diag.tag || lastErrorTag;
                    fbEl.className = 'ew-feedback show diag';
                    fbEl.innerHTML = `<strong>🔍 ${escapeHtml(diag.label || 'Обрати внимание')}:</strong> ${diag.feedback} Попробуй исправить и проверить снова.`;
                } else {
                    fbEl.className = 'ew-feedback show err';
                    fbEl.innerHTML = `Пока неверно (попытка ${ewAttempts}). ${hintBtn && !hintBtn.disabled ? 'Нажми «Подсказка», чтобы разобрать следующий шаг.' : 'Проверь вычисления или посмотри разбор и попробуй другой пример.'}`;
                }
                renderMath(fbEl);
                inputEl.select();
                inputEl.focus();
            };

            checkBtn.addEventListener('click', doCheck);
            inputEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') doCheck(); });
            inputEl.focus();
            return;
        }

        // --- РЕЖИМ B (фолбэк для ручных задач и задач из банка без генератора): осознанный разбор + причина ошибки ---
        const rc = task.reflectionCheck;
        if (rc && Array.isArray(rc.options) && rc.options.length >= 2) {
            panel.innerHTML = `
                <div class="ew-panel-header">
                    <span class="ew-panel-title">🧠 Закрепление принципа (проверка понимания)</span>
                    <button type="button" class="ew-panel-close">Свернуть</button>
                </div>
                <div class="ew-problem-box">${rc.prompt}</div>
                <div class="ew-step-opts"></div>
                <div class="ew-feedback"></div>
            `;
            renderMath(panel);
            panel.querySelector('.ew-panel-close').addEventListener('click', () => panel.classList.remove('active'));
            const optsWrap = panel.querySelector('.ew-step-opts');
            const fbEl = panel.querySelector('.ew-feedback');
            let tries = 0;
            rc.options.forEach(optText => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'ew-opt-btn';
                b.innerHTML = optText;
                b.addEventListener('click', async () => {
                    tries++;
                    if (optText === rc.correctOption) {
                        b.classList.add('is-correct');
                        optsWrap.querySelectorAll('.ew-opt-btn').forEach(x => { x.disabled = true; });
                        fbEl.className = 'ew-feedback show ok';
                        fbEl.innerHTML = `✓ Верно! ${rc.explanation || ''}`;
                        try {
                            await saveErrorWorkProgress(index, { mode: 'reflection', attempts: tries, hintsUsed: 0 });
                            markCardErrorWorkDone(card, index);
                            showToast('✓ Ошибка отработана!');
                        } catch (err) {}
                    } else {
                        b.classList.add('is-wrong');
                        b.disabled = true;
                        fbEl.className = 'ew-feedback show diag';
                        fbEl.innerHTML = '↺ Не совсем — перечитай разбор выше и выбери другой вариант.';
                    }
                    renderMath(fbEl);
                });
                optsWrap.appendChild(b);
            });
            return;
        }

        let chosenReason = '';
        panel.innerHTML = `
            <div class="ew-panel-header">
                <span class="ew-panel-title">📝 Осознанный разбор ошибки</span>
                <button type="button" class="ew-panel-close">Свернуть</button>
            </div>
            <div style="font-size:0.9rem; color:var(--muted-bright); line-height:1.5;">
                Открой «Разбор и ход решения задачи» выше, сравни со своим решением и отметь, что именно вызвало ошибку:
            </div>
            <div class="ew-step-opts">
                <button type="button" class="ew-opt-btn" data-reason="calc_slip">Вычислительная описка / знак</button>
                <button type="button" class="ew-opt-btn" data-reason="formula_rule">Перепутал формулу или правило</button>
                <button type="button" class="ew-opt-btn" data-reason="misread_condition">Невнимательно прочитал условие</button>
            </div>
            <div class="ew-tools-row">
                <button type="button" class="ew-btn-primary ew-confirm-review-btn" disabled>✓ Разобрал решение и понял ошибку</button>
            </div>
            <div class="ew-feedback"></div>
        `;
        panel.querySelector('.ew-panel-close').addEventListener('click', () => panel.classList.remove('active'));
        const confirmBtn = panel.querySelector('.ew-confirm-review-btn');
        const fbEl = panel.querySelector('.ew-feedback');
        panel.querySelectorAll('.ew-opt-btn[data-reason]').forEach(btn => {
            btn.addEventListener('click', () => {
                panel.querySelectorAll('.ew-opt-btn[data-reason]').forEach(b => b.classList.remove('is-selected'));
                btn.classList.add('is-selected');
                chosenReason = btn.dataset.reason || '';
                confirmBtn.disabled = false;
            });
        });
        confirmBtn.addEventListener('click', async () => {
            confirmBtn.disabled = true;
            try {
                await saveErrorWorkProgress(index, { mode: 'review', attempts: 1, hintsUsed: 0, errorTag: chosenReason });
                markCardErrorWorkDone(card, index);
                fbEl.className = 'ew-feedback show ok';
                fbEl.innerHTML = '✓ Отлично! Причина ошибки зафиксирована, задание отмечено как отработанное.';
                showToast('✓ Ошибка отработана!');
            } catch (err) {
                confirmBtn.disabled = false;
                fbEl.className = 'ew-feedback show err';
                fbEl.textContent = err.message || 'Не удалось сохранить.';
            }
        });
    }

    function escapeHtml(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function formatMathHtml(raw) {
        if (!raw) return '';
        let str = String(raw);

        // If KaTeX module is loaded, try KaTeX formatting
        if (window.StudyMath && typeof window.StudyMath.formatMath === 'function') {
            const mathRendered = window.StudyMath.formatMath(str);
            if (mathRendered && mathRendered !== str) {
                return mathRendered;
            }
        }

        // Fallback: Convert caret power notation:
        // 1) Enclosed exponent in parentheses: 2^(3+2), x^(-2), (a+b)^(n+1)
        str = str.replace(/([a-zA-Z0-9_\)\]\}]+)\^\(([^)]+)\)/g, '$1<sup>$2</sup>');
        // 2) Simple exponent: 2^3, x^2, 10^-5, a^n
        str = str.replace(/([a-zA-Z0-9_\)\]\}]+)\^([+-]?\d+|[a-zA-Z])/g, '$1<sup>$2</sup>');

        // 3) Common unicode superscripts
        const supMap = { '⁰':'0', '¹':'1', '²':'2', '³':'3', '⁴':'4', '⁵':'5', '⁶':'6', '⁷':'7', '⁸':'8', '⁹':'9', '⁺':'+', '⁻':'-' };
        str = str.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+/g, match => {
            const converted = Array.from(match).map(ch => supMap[ch] || ch).join('');
            return `<sup>${converted}</sup>`;
        });

        // 4) Clean malformed &frac; entities and LaTeX fractions
        str = str.replace(/&frac;\s*([^{;\s]+)\s*;\s*\{?([^}]+)\}?/g, '<span class="fraction"><span class="num">$1</span><span class="den">$2</span></span>');
        str = str.replace(/\\?frac\{([^}]+)\}\{([^}]+)\}/g, '<span class="fraction"><span class="num">$1</span><span class="den">$2</span></span>');

        return str;
    }

    function cleanDisplayAnswer(raw) {
        if (!raw) return '';
        let str = String(raw);
        str = str.replace(/<span class="fraction"><span class="num">([^<]+)<\/span><span class="den">([^<]+)<\/span><\/span>/g, '$1/$2');
        str = str.replace(/&frac;\s*([^{;\s]+)\s*;\s*\{?([^}]+)\}?/g, '$1/$2');
        str = str.replace(/\\?frac\{([^}]+)\}\{([^}]+)\}/g, '$1/$2');
        str = str.replace(/<[^>]+>/g, '').trim();
        return str;
    }

    function formatSolutionStep(step) {
        if (!step) return '';
        let s = String(step).replace(/^\s*\d+\.\s+/, '');
        const hasTags = /<[a-z][\s\S]*>/i.test(s);
        if (!hasTags) {
            s = escapeHtml(s);
        }
        return formatMathHtml(s);
    }

    window.formatMathHtml = formatMathHtml;
    window.formatSolutionStep = formatSolutionStep;

    function showToast(msg) {
        toast.textContent = msg;
        toast.classList.add('visible');
        setTimeout(() => toast.classList.remove('visible'), 2800);
    }

    if (!homeworkId) {
        loader.style.display = 'none';
        errorBox.style.display = 'block';
        errorMsg.textContent = 'ID домашнего задания не указан в ссылке.';
        return;
    }

    async function loadHomework() {
        try {
            const queryStr = studentIdParam ? `?student_id=${encodeURIComponent(studentIdParam)}` : '';
            const res = await fetch(`/api/student/homeworks/${encodeURIComponent(homeworkId)}${queryStr}`);
            const data = await res.json();
            if (!data.success) {
                loader.style.display = 'none';
                errorBox.style.display = 'block';
                errorMsg.textContent = data.error || 'Ошибка загрузки задания';
                return;
            }

            hwData = data.homework;
            window.hwData = hwData;
            window.userRole = data.userRole || (hwData && hwData.viewerRole) || 'student';
            const isTeacherAccount = Boolean(data.isTeacher || (hwData && hwData.isTeacherView) || window.userRole === 'teacher' || window.userRole === 'admin');
            isTeacherSolveMode = Boolean(isTeacherAccount && solveModeParam && !studentIdParam);
            teacherSolveSubmitted = false;
            window.isTeacher = isTeacherAccount && !isTeacherSolveMode;
            window.isTeacherSolveMode = isTeacherSolveMode;
            currentAnswers = {};
            if (isTeacherSolveMode) {
                hwData.isTeacherView = false;
                hwData.submission = null;
                errorWorkMap = {};
            } else {
                errorWorkMap = (hwData.submission && (hwData.submission.errorWork || hwData.submission.error_work)) || {};
                if (hwData.submission && hwData.submission.answers) {
                    const raw = hwData.submission.answers;
                    Object.keys(raw).forEach(k => {
                        const val = raw[k];
                        currentAnswers[k] = (typeof val === 'object' && val !== null) ? String(val.answer || '') : String(val || '');
                    });
                }
            }
            renderHomework();
        } catch (err) {
            loader.style.display = 'none';
            errorBox.style.display = 'block';
            errorMsg.textContent = 'Не удалось подключиться к серверу.';
        }
    }

    function renderHomework() {
        loader.style.display = 'none';
        content.style.display = 'block';

        const isCheckpoint = (hwData.hwType || hwData.hw_type) === 'checkpoint';
        const allTasks = Array.isArray(hwData.tasks) ? hwData.tasks : [];
        const bonusTasksCount = (hwData.bonusCount != null)
            ? hwData.bonusCount
            : allTasks.filter(t => Boolean(t && (t.isBonus || t.is_bonus))).length;
        const mandatoryTasksCount = (hwData.mandatoryCount != null)
            ? hwData.mandatoryCount
            : Math.max(0, allTasks.length - bonusTasksCount);
        const baseMaxScore = mandatoryTasksCount > 0 ? mandatoryTasksCount : allTasks.length;

        const cpThreshold = hwData.passThreshold ?? hwData.pass_threshold ?? 70;
        document.title = `${hwData.title} · ${isCheckpoint ? 'Контрольная точка' : 'Домашнее задание'}`;
        document.getElementById('hw-title').textContent = hwData.title;
        document.getElementById('hw-subject').textContent = hwData.subject || 'Предмет';
        document.getElementById('hw-class').textContent = hwData.class_name || hwData.className || 'Класс';
        document.getElementById('hw-tasks-count').textContent = bonusTasksCount > 0
            ? `${mandatoryTasksCount} обяз. + ${bonusTasksCount} доп.`
            : allTasks.length;
        document.getElementById('hw-teacher-name').textContent = hwData.teacher_name || hwData.teacherName || 'Учитель';

        const cpBadgeEl = document.getElementById('hw-checkpoint-badge');
        if (cpBadgeEl) cpBadgeEl.style.display = isCheckpoint ? 'inline-flex' : 'none';
        const thWrapEl = document.getElementById('hw-threshold-wrap');
        const thValEl = document.getElementById('hw-threshold-val');
        if (thWrapEl) thWrapEl.style.display = isCheckpoint ? '' : 'none';
        if (thValEl) thValEl.textContent = `${cpThreshold}%`;

        const confirmTitleEl = document.getElementById('confirm-modal-title');
        const confirmDescEl = document.getElementById('confirm-modal-desc');
        if (isCheckpoint) {
            if (confirmTitleEl) confirmTitleEl.textContent = 'Завершить контрольную точку?';
            if (confirmDescEl) confirmDescEl.textContent = 'После отправки контрольная точка будет проверена автоматически: вы сразу увидите баллы, оценку и разбор задач. Изменить ответы будет нельзя.';
        }

        if (hwData.description && hwData.description.trim()) {
            const descEl = document.getElementById('hw-description');
            descEl.textContent = hwData.description;
            descEl.style.display = 'block';
        }

        const rawConspect = hwData.conspectUrls || hwData.conspect_urls || hwData.conspectUrl || hwData.conspect_url || '';
        const conspectUrls = (() => {
            if (Array.isArray(rawConspect)) return rawConspect.map(u => String(u || '').trim()).filter(Boolean);
            const str = String(rawConspect).trim();
            if (!str) return [];
            if (str.startsWith('[')) {
                try {
                    const parsed = JSON.parse(str);
                    if (Array.isArray(parsed)) return parsed.map(u => String(u || '').trim()).filter(Boolean);
                } catch (_) { /* fallback to single string */ }
            }
            return [str];
        })();
        const conspectWrap = document.getElementById('hw-conspect-wrap');
        if (conspectUrls.length > 0 && conspectWrap) {
            const conspectLabels = {
                'pages/maths/math_4_equations_lesson.html': '4 кл. — Уравнения',
                'pages/maths/math_4_fractions_lesson.html': '4 кл. — Дроби',
                'pages/maths/math_4_mult_lesson.html': '4 кл. — Умножение и деление',
                'pages/maths/math_5_complex_fractions_lesson.html': '5 кл. — Сложные дроби',
                'pages/maths/math_5_divisibility_lesson.html': '5 кл. — Признаки делимости',
                'pages/maths/math_5_divisors_multiples_lesson.html': '5 кл. — Делители, кратные и разложение на простые',
                'pages/maths/math_5_mixed_lesson.html': '5 кл. — Смешанные числа',
                'pages/maths/math_5_parallelepiped_lesson.html': '5 кл. — Параллелепипед',
                'pages/maths/math_5_sets_lesson.html': '5 кл. — Множества',
                'pages/maths/math_6_negatives_lesson.html': '6 кл. — Отрицательные числа',
                'pages/maths/math_6_proportions_lesson.html': '6 кл. — Пропорции',
                'pages/maths/math_7_fsu_lesson.html': '7 кл. — Формулы сокращённого умножения',
                'pages/maths/math_7_linear_lesson.html': '7 кл. — Линейная функция',
                'pages/maths/math_7_monomials_lesson.html': '7 кл. — Одночлены',
                'pages/maths/math_7_polynomials_lesson.html': '7 кл. — Многочлены',
                'pages/maths/math_7_powers_lesson.html': '7 кл. — Степени',
                'pages/maths/math_7_triangle_congruence_lesson.html': '7 кл. — Равенство треугольников',
                'pages/maths/math_7_triangle_lines_lesson.html': '7 кл. — Замечательные линии треугольника',
                'pages/maths/math_8_inequalities_lesson.html': '8 кл. — Неравенства',
                'pages/maths/math_8_quadratic_lesson.html': '8 кл. — Квадратные уравнения',
                'pages/maths/math_8_roots_lesson.html': '8 кл. — Квадратные корни',
                'pages/maths/math_9_geometry_traps_lesson.html': '9 кл. — Ловушки геометрии ОГЭ',
                'pages/maths/math_9_graphs_param_lesson.html': '9 кл. — Графики с параметром',
                'pages/maths/math_9_intervals_lesson.html': '9 кл. — Метод интервалов',
                'pages/maths/math_9_probability_lesson.html': '9 кл. — Теория вероятностей',
                'pages/physics.html': 'Физика — теория и симуляции',
                'pages/physics/all_simulations.html': 'Физика — все симуляции'
            };
            conspectWrap.style.display = 'flex';
            conspectWrap.style.flexWrap = 'wrap';
            conspectWrap.style.gap = '8px';
            conspectWrap.innerHTML = '';
            conspectUrls.forEach((url, idx) => {
                const a = document.createElement('a');
                a.href = url.startsWith('/') ? url : `/${url}`;
                a.target = '_blank';
                a.rel = 'noopener noreferrer';
                a.className = 'btn btn-secondary';
                a.style.cssText = 'display: inline-flex; align-items: center; gap: 6px; text-decoration: none;';
                const label = conspectLabels[url] || `Конспект #${idx + 1}`;
                a.textContent = conspectUrls.length === 1 ? '📖 Открыть конспект темы' : `📖 ${label}`;
                conspectWrap.appendChild(a);
            });
        }

        const rawCheatsheets = hwData.cheatsheets || hwData.cheatsheetsJson || hwData.cheatsheets_json || [];
        const cheatsheetsList = window.HwCheatsheets ? window.HwCheatsheets.normalizeList(rawCheatsheets) : [];
        const csWrap = document.getElementById('hw-cheatsheets-wrap');
        const csFab = document.getElementById('btn-hwcs-fab');
        if (cheatsheetsList.length > 0 && csWrap && window.HwCheatsheets) {
            csWrap.style.display = 'flex';
            csWrap.innerHTML = '';
            const lbl = document.createElement('span');
            lbl.className = 'hw-cheatsheets-label';
            lbl.textContent = cheatsheetsList.length === 1 ? 'Шпаргалка:' : 'Шпаргалки:';
            csWrap.appendChild(lbl);
            cheatsheetsList.forEach(item => {
                const meta = window.HwCheatsheets.getItemMeta(item);
                if (!meta) return;
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'hw-cs-btn';
                btn.textContent = `${meta.icon} ${meta.title}`;
                btn.addEventListener('click', () => {
                    window.HwCheatsheets.openDrawer(cheatsheetsList, meta.id, { mode: 'drawer' });
                });
                csWrap.appendChild(btn);
            });
            if (csFab) {
                csFab.textContent = cheatsheetsList.length === 1 ? '📎 Шпаргалка' : `📎 Шпаргалки (${cheatsheetsList.length})`;
                csFab.onclick = () => {
                    window.HwCheatsheets.openDrawer(cheatsheetsList, null, { mode: 'drawer' });
                };
                if (!csFab.dataset.hwcsScrollBound) {
                    csFab.dataset.hwcsScrollBound = '1';
                    const syncFab = () => {
                        csFab.classList.toggle('is-visible', window.scrollY > 180);
                    };
                    window.addEventListener('scroll', syncFab, { passive: true });
                    syncFab();
                } else {
                    csFab.classList.toggle('is-visible', window.scrollY > 180);
                }
            }
        }

        const rawCreated = hwData.created_at || hwData.createdAt;
        if (rawCreated) {
            const cd = new Date(rawCreated);
            document.getElementById('hw-created-at').textContent = cd.toLocaleString('ru-RU', {
                day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit'
            });
        } else {
            document.getElementById('hw-created-at').textContent = '—';
        }

        const rawDeadline = hwData.deadline || hwData.deadlineAt || hwData.deadline_at;
        if (rawDeadline) {
            const d = new Date(rawDeadline);
            document.getElementById('hw-deadline').textContent = d.toLocaleString('ru-RU', {
                day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit'
            });
        } else {
            document.getElementById('hw-deadline').textContent = 'Без ограничений';
        }

        // Status Badge & Scores
        const statusBadge = document.getElementById('hw-status-badge');
        const scoreWrap = document.getElementById('hw-score-wrap');
        const scoreEl = document.getElementById('hw-score');
        const feedbackBanner = document.getElementById('hw-feedback-banner');
        const feedbackText = document.getElementById('hw-feedback-text');

        const sub = hwData.submission || {};
        const status = sub.status || 'pending';
        const hasStudentSubmission = Boolean(sub.id && (sub.status === 'submitted' || sub.status === 'checked'));
        const isTeacher = Boolean(window.isTeacher || (hwData && hwData.isTeacherView)) && !isTeacherSolveMode;
        const isFinal = (status === 'submitted' || status === 'checked');

        const submittedWrap = document.getElementById('hw-submitted-wrap');
        const submittedAtEl = document.getElementById('hw-submitted-at');
        const rawSubmitted = sub.submitted_at || sub.submittedAt;
        if (submittedWrap && submittedAtEl) {
            if (rawSubmitted) {
                const sd = new Date(rawSubmitted);
                const formattedSub = sd.toLocaleString('ru-RU', {
                    day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit'
                });
                const isLate = rawDeadline && !isNaN(sd.getTime()) && sd > new Date(rawDeadline);
                submittedAtEl.innerHTML = isLate
                    ? `${escapeHtml(formattedSub)} <span style="color: var(--danger); font-size: 0.85em; font-weight: 600;">(после дедлайна)</span>`
                    : escapeHtml(formattedSub);
                submittedWrap.style.display = '';
            } else if (isTeacher && (studentIdParam || hwData.studentId)) {
                submittedAtEl.innerHTML = '<span style="color: var(--muted); font-weight: 500;">ещё не сдано</span>';
                submittedWrap.style.display = '';
            } else {
                submittedWrap.style.display = 'none';
            }
        }

        if (isTeacher) {
            bottomBar.style.display = 'none';
        }

        if (status === 'checked') {
            statusBadge.className = 'badge badge-status status-checked';
            const maxScore = (sub.max_score != null && sub.max_score > 0) ? sub.max_score : ((sub.maxScore != null && sub.maxScore > 0) ? sub.maxScore : baseMaxScore);
            const curSc = sub.score || 0;
            const bonusSuffix = bonusTasksCount > 0 ? ` (+${bonusTasksCount}⭐ доп.)` : '';
            if (isCheckpoint) {
                const pct = (sub.percent != null) ? sub.percent : (maxScore > 0 ? Math.min(100, Math.round(curSc / maxScore * 100)) : 0);
                const grade = (sub.grade != null) ? sub.grade : (pct >= 85 ? 5 : (pct >= 70 ? 4 : (pct >= 60 ? 3 : 2)));
                const passed = (sub.passed != null) ? sub.passed : (pct >= cpThreshold);
                statusBadge.className = `badge badge-status ${passed ? 'status-checked' : 'status-pending'}`;
                if (!passed) {
                    statusBadge.style.background = 'rgba(239, 68, 68, 0.15)';
                    statusBadge.style.color = '#ef4444';
                    statusBadge.style.border = '1px solid rgba(239, 68, 68, 0.35)';
                }
                statusBadge.textContent = isTeacher
                    ? `${passed ? '✓ Зачёт' : '✕ Незачёт'} · Оценка ${grade} (${escapeHtml(hwData.studentName || hwData.student_name || 'Ученик')})`
                    : `${passed ? '✓ Зачёт' : '✕ Незачёт'} · Оценка: ${grade}`;
                if (scoreLabel) scoreLabel.textContent = 'Итог:';
                scoreWrap.style.display = 'block';
                scoreEl.style.color = passed ? 'var(--accent-emerald)' : '#ef4444';
                scoreEl.textContent = `${curSc} / ${maxScore} б.${bonusSuffix} (${pct}%) · Оценка ${grade}`;
            } else {
                statusBadge.textContent = isTeacherSolveMode
                    ? '✍️ Самопроверка учителя · завершено'
                    : (isTeacher ? `Проверено (ученик: ${escapeHtml(hwData.studentName || hwData.student_name || 'Ученик')})` : 'Проверено');
                if (isTeacherSolveMode) {
                    statusBadge.style.background = 'rgba(99, 102, 241, 0.14)';
                    statusBadge.style.color = '#6366f1';
                    statusBadge.style.border = '1px solid rgba(99, 102, 241, 0.35)';
                }
                if (scoreLabel) scoreLabel.textContent = isTeacherSolveMode ? 'Ваш результат:' : 'Итоговая оценка:';
                scoreWrap.style.display = 'block';
                scoreEl.style.color = 'var(--accent-emerald)';
                scoreEl.textContent = `${curSc} / ${maxScore} баллов${bonusSuffix}`;
            }

            if (pendingBanner) pendingBanner.style.display = 'none';

            const teacherFb = sub.teacher_feedback || sub.teacherFeedback;
            if (teacherFb && teacherFb.trim() && !isTeacherSolveMode) {
                feedbackBanner.style.display = 'flex';
                feedbackText.textContent = teacherFb;
            } else {
                feedbackBanner.style.display = 'none';
            }
            if (isTeacherSolveMode && teacherSolveSubmitted) {
                bottomBar.style.display = 'flex';
                if (saveIndicator) {
                    saveIndicator.className = 'save-indicator saved';
                }
                if (saveIndicatorText) {
                    saveIndicatorText.textContent = 'Локальная проверка · в журнал не сохраняется';
                }
                if (btnSaveDraft) btnSaveDraft.style.display = 'none';
                if (btnSubmitHw) {
                    btnSubmitHw.textContent = '↺ Решить заново';
                    btnSubmitHw.dataset.solveAction = 'reset';
                }
            } else {
                bottomBar.style.display = 'none';
            }
        } else if (status === 'submitted') {
            statusBadge.className = 'badge badge-status status-submitted';
            statusBadge.textContent = isTeacher ? `Сдано на проверку (ученик: ${escapeHtml(hwData.studentName || hwData.student_name || 'Ученик')})` : 'На проверке';
            bottomBar.style.display = 'none';

            const maxScore = (sub.max_score != null && sub.max_score > 0) ? sub.max_score : ((sub.maxScore != null && sub.maxScore > 0) ? sub.maxScore : baseMaxScore);
            const curScore = (sub.score != null) ? sub.score : 0;
            const bonusSuffix = bonusTasksCount > 0 ? ` (+${bonusTasksCount}⭐ доп.)` : '';

            if (scoreLabel) {
                scoreLabel.textContent = isTeacher ? 'Авто-балл ученика:' : 'Первоначальная оценка:';
            }
            if (scoreEl) {
                scoreEl.style.color = 'var(--accent-gold)';
                scoreEl.textContent = `${curScore} / ${maxScore} баллов${bonusSuffix}`;
            }
            scoreWrap.style.display = 'block';

            if (feedbackBanner) feedbackBanner.style.display = 'none';

            if (pendingBanner) {
                if (!isTeacher) {
                    pendingBanner.style.display = 'flex';
                    if (pendingScoreEl) {
                        pendingScoreEl.textContent = `${curScore} / ${maxScore} баллов${bonusSuffix}`;
                    }
                } else {
                    pendingBanner.style.display = 'none';
                }
            }
        } else if (isTeacher) {
            statusBadge.className = 'badge badge-status';
            statusBadge.style.background = 'rgba(16, 185, 129, 0.15)';
            statusBadge.style.color = 'var(--accent-emerald)';
            statusBadge.style.border = '1px solid rgba(16, 185, 129, 0.35)';
            statusBadge.innerHTML = '👀 Режим просмотра учителя · Ответы открыты';
            if (scoreWrap) scoreWrap.style.display = 'none';
            if (pendingBanner) pendingBanner.style.display = 'none';
            bottomBar.style.display = 'none';
        } else {
            if (isTeacherSolveMode) {
                statusBadge.className = 'badge badge-status';
                statusBadge.style.background = 'rgba(99, 102, 241, 0.14)';
                statusBadge.style.color = '#6366f1';
                statusBadge.style.border = '1px solid rgba(99, 102, 241, 0.35)';
                statusBadge.innerHTML = '✍️ Режим самопроверки учителя · Ответы скрыты';
                if (scoreWrap) scoreWrap.style.display = 'none';
                if (pendingBanner) pendingBanner.style.display = 'none';
                bottomBar.style.display = 'flex';
                if (saveIndicator) {
                    saveIndicator.className = 'save-indicator';
                }
                if (saveIndicatorText) {
                    saveIndicatorText.textContent = 'Локальная проверка · без записи в журнал';
                }
                if (btnSaveDraft) btnSaveDraft.style.display = 'none';
                if (btnSubmitHw) {
                    btnSubmitHw.textContent = '✅ Проверить мои ответы';
                    btnSubmitHw.dataset.solveAction = 'check';
                }
            } else {
                statusBadge.className = 'badge badge-status status-pending';
                const hasAnyAns = Object.values(currentAnswers).some(v => v && String(v).trim().length > 0);
                statusBadge.textContent = hasAnyAns ? 'В процессе' : 'Не начато';
                if (scoreWrap) scoreWrap.style.display = 'none';
                if (pendingBanner) pendingBanner.style.display = 'none';
                if (!isTeacher) bottomBar.style.display = 'flex';
                if (btnSaveDraft) btnSaveDraft.style.display = '';
                if (btnSubmitHw) {
                    btnSubmitHw.textContent = 'Сдать работу';
                    delete btnSubmitHw.dataset.solveAction;
                }
            }
        }

        // Teacher Review Panel setup
        const teacherReviewBar = document.getElementById('teacher-review-bar');
        const navBackBtn = document.getElementById('hw-nav-back');
        if ((isTeacher || isTeacherSolveMode) && navBackBtn) {
            navBackBtn.href = 'teacher.html';
            navBackBtn.innerHTML = '<span>← В панель учителя</span>';
        }

        if (isTeacher && sub && (sub.id || studentIdParam || hwData.studentId)) {
            if (teacherReviewBar) {
                teacherReviewBar.style.display = 'flex';
                const studentDisplayName = hwData.studentName || hwData.student_name || 'Ученик';
                document.getElementById('teacher-grade-student-name').textContent = studentDisplayName;

                const maxScore = (sub.max_score != null && sub.max_score > 0) ? sub.max_score : ((sub.maxScore != null && sub.maxScore > 0) ? sub.maxScore : baseMaxScore);
                const maxWithBonus = Math.max(maxScore, allTasks.length);
                document.getElementById('teacher-grade-max-score').textContent = bonusTasksCount > 0 ? `${maxScore} (+${bonusTasksCount} доп.)` : maxScore;
                document.getElementById('teacher-max-score-label').textContent = bonusTasksCount > 0 ? `${maxScore}, с доп. до ${maxWithBonus}` : maxScore;

                // Calculate auto-score (count of correct answers)
                let autoScore = 0;
                if (hwData.tasks) {
                    autoScore = hwData.tasks.filter(t => t.is_correct === true || t.isCorrect === true).length;
                }
                if (sub.score != null) {
                    autoScore = sub.score;
                }
                document.getElementById('teacher-grade-calc-score').textContent = autoScore;

                const scoreInput = document.getElementById('teacher-score-input');
                scoreInput.max = maxWithBonus;
                scoreInput.value = (sub.score != null) ? sub.score : autoScore;

                const feedbackInput = document.getElementById('teacher-feedback-input');
                feedbackInput.value = sub.teacher_feedback || sub.teacherFeedback || '';

                const hintEl = document.getElementById('teacher-grade-status-hint');
                if (hintEl) {
                    hintEl.textContent = (status === 'checked')
                        ? 'Работа уже проверена. Вы можете скорректировать оценку или комментарий.'
                        : 'Работа сдана учеником. Ознакомьтесь с решениями и сохраните результат.';
                }
            }
        } else if (teacherReviewBar) {
            teacherReviewBar.style.display = 'none';
        }

        // Render task cards (mandatory part first, then optional bonus part)
        tasksContainer.innerHTML = '';
        const indexedTasks = allTasks.map((task, index) => ({
            task,
            index,
            isBonus: Boolean(task && (task.isBonus || task.is_bonus))
        }));
        const mandatoryList = indexedTasks.filter(item => !item.isBonus);
        const bonusList = indexedTasks.filter(item => item.isBonus);
        const hasSplitParts = bonusList.length > 0 && mandatoryList.length > 0;

        const appendSectionHeader = (title, subtitle, isBonusSection) => {
            const hdr = document.createElement('div');
            hdr.className = `hw-section-divider${isBonusSection ? ' hw-section-bonus' : ''}`;
            hdr.innerHTML = `
                <div class="hw-section-divider-title">${title}</div>
                <div class="hw-section-divider-sub">${subtitle}</div>
            `;
            tasksContainer.appendChild(hdr);
        };

        const renderTaskEntry = ({ task, index, isBonus }) => {
            const card = document.createElement('div');
            card.className = `task-card${isBonus ? ' is-bonus' : ''}`;
            card.id = `task-card-${index}`;

            // Extract student answer
            let studentVal = '';
            if (task.studentAnswer !== undefined && task.studentAnswer !== null && String(task.studentAnswer).trim() !== '') {
                studentVal = String(task.studentAnswer).trim();
            } else if (currentAnswers[index] !== undefined && currentAnswers[index] !== null && String(currentAnswers[index]).trim() !== '') {
                studentVal = String(currentAnswers[index]).trim();
            } else if (currentAnswers[String(index)] !== undefined && currentAnswers[String(index)] !== null && String(currentAnswers[String(index)]).trim() !== '') {
                studentVal = String(currentAnswers[String(index)]).trim();
            } else if (task.taskId && currentAnswers[task.taskId] !== undefined && String(currentAnswers[task.taskId]).trim() !== '') {
                studentVal = String(currentAnswers[task.taskId]).trim();
            } else if (currentAnswers[`task_${index + 1}`] !== undefined && String(currentAnswers[`task_${index + 1}`]).trim() !== '') {
                studentVal = String(currentAnswers[`task_${index + 1}`]).trim();
            }
            currentAnswers[index] = studentVal;

            let answerUiHtml = '';
            let solutionHtml = '';

            const rawAns = task.displayAnswer || task.answer || '';
            const correctAnsDisplay = formatMathHtml(escapeHtml(cleanDisplayAnswer(rawAns) || String(rawAns)));

            if (isTeacher && !hasStudentSubmission) {
                card.classList.add('is-teacher-view');
                answerUiHtml = `
                    <div class="answer-box teacher-answer-box" style="background:rgba(16, 185, 129, 0.08); border:1px solid rgba(16, 185, 129, 0.3); border-radius:12px; padding:12px 16px;">
                        <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px;">
                            <div class="submitted-pill pill-correct" style="margin:0; background:rgba(16, 185, 129, 0.15); border:1px solid rgba(16, 185, 129, 0.4);">
                                <span class="submitted-pill-label" style="font-weight:700; color:var(--accent-emerald);">Правильный ответ:</span>
                                <strong class="submitted-pill-val" style="font-size:1.1rem; color:var(--accent-emerald);">${correctAnsDisplay || '—'}</strong>
                            </div>
                            <span class="task-result-status res-correct" style="font-weight:700; font-size:0.82rem;">
                                ✓ Ответ для учителя
                            </span>
                        </div>
                    </div>
                `;

                if (task.solutionSteps && task.solutionSteps.length > 0) {
                    const stepsLi = task.solutionSteps.map(s => `<li>${formatSolutionStep(s)}</li>`).join('');
                    solutionHtml = `
                        <details class="solution-details" open style="margin-top:12px;">
                            <summary style="cursor:pointer; font-weight:700; color:var(--accent-cyan);">💡 Разбор и ход решения задачи</summary>
                            <div class="solution-steps" style="margin-top:8px;">
                                <ol>${stepsLi}</ol>
                            </div>
                        </details>
                    `;
                }
            } else if (status === 'checked') {
                const isCorrect = (task.is_correct === true || task.isCorrect === true);
                const isSkippedBonus = isBonus && !isCorrect && !studentVal;
                const ewEntry = errorWorkMap[String(index)] || task.errorWork || null;
                const isEwDone = Boolean(ewEntry && ewEntry.status === 'done');
                if (isCorrect) {
                    card.classList.add('is-correct');
                } else if (!isSkippedBonus) {
                    card.classList.add('is-incorrect');
                }

                const diagMatch = (!isCorrect && !isSkippedBonus && studentVal)
                    ? diagnoseTaskError(studentVal, task)
                    : null;
                const diagCalloutHtml = diagMatch
                    ? `<div class="ew-diag-callout"><strong class="ew-diag-head">🔍 Вероятная причина ошибки (${escapeHtml(diagMatch.label || 'ловушка')}):</strong>${diagMatch.feedback}</div>`
                    : '';

                const ewControlsHtml = (!isCorrect && !isSkippedBonus && !isTeacher && !isTeacherSolveMode)
                    ? `
                        <div class="ew-action-row">
                            <button type="button" class="ew-launch-btn${isEwDone ? ' is-done' : ''}" data-index="${index}">
                                <span>🔁</span> <span>${isEwDone ? 'Потренировать ещё похожую' : 'Отработать ошибку'}</span>
                            </button>
                        </div>
                        <div class="ew-panel" id="ew-panel-${index}"></div>
                    `
                    : '';

                answerUiHtml = `
                    <div class="answer-box">
                        <div class="submitted-pill ${isCorrect ? 'pill-correct' : (isSkippedBonus ? '' : 'pill-incorrect')}">
                            <span class="submitted-pill-label">${isTeacher ? 'Ответ ученика:' : 'Ваш ответ:'}</span>
                            <strong class="submitted-pill-val">${escapeHtml(studentVal || '— (не решено)')}</strong>
                        </div>
                        <span class="task-result-status ${isCorrect ? 'res-correct' : (isSkippedBonus ? '' : 'res-incorrect')}" ${isSkippedBonus ? 'style="color:var(--accent-gold); font-weight:600;"' : ''}>
                            ${isCorrect 
                                ? (isBonus ? '✓ Верно (+1 доп. балл)' : '✓ Верно (+1 балл)')
                                : (isSkippedBonus
                                    ? `⭐ Не решалось (по желанию · Правильный ответ: <strong>${correctAnsDisplay}</strong>)`
                                    : `✗ Неверно (Правильный ответ: <strong>${correctAnsDisplay}</strong>)`)}
                        </span>
                    </div>
                    ${diagCalloutHtml}
                    ${ewControlsHtml}
                `;

                // Solution steps if available
                if (task.solutionSteps && task.solutionSteps.length > 0) {
                    const stepsLi = task.solutionSteps.map(s => `<li>${formatSolutionStep(s)}</li>`).join('');
                    solutionHtml = `
                        <details class="solution-details">
                            <summary>Разбор и ход решения задачи</summary>
                            <div class="solution-steps">
                                <ol>${stepsLi}</ol>
                            </div>
                        </details>
                    `;
                }
            } else if (status === 'submitted') {
                let isCorrect = (task.is_correct === true || task.isCorrect === true);
                if (!isCorrect) {
                    const parseRational = (raw) => {
                        if (raw === null || raw === undefined) return null;
                        const str = String(raw).trim().replace(/−|—/g, '-').replace(',', '.');
                        if (!str) return null;
                        const gcd = (x, y) => {
                            x = Math.abs(x);
                            y = Math.abs(y);
                            while (y) { const t = y; y = x % y; x = t; }
                            return x || 1;
                        };
                        const reduce = (n, d, kind) => {
                            if (!d) return null;
                            if (d < 0) { n = -n; d = -d; }
                            const g = gcd(n, d);
                            return { n: n / g, d: d / g, kind };
                        };

                        let m = str.match(/^([+-]?\d+)\s+(?:\+\s*)?(\d+)\s*\/\s*(\d+)$/) || str.match(/^([+-]?\d+)\s*\+\s*(\d+)\s*\/\s*(\d+)$/);
                        if (m) {
                            const w = parseInt(m[1], 10);
                            const num = parseInt(m[2], 10);
                            const den = parseInt(m[3], 10);
                            if (!den) return null;
                            const totalNum = Math.abs(w) * den + num;
                            const signedNum = (w < 0 || m[1].startsWith('-')) ? -totalNum : totalNum;
                            return reduce(signedNum, den, 'mixed');
                        }
                        m = str.match(/^([+-]?\d+)\s*\/\s*(\d+)$/);
                        if (m) {
                            return reduce(parseInt(m[1], 10), parseInt(m[2], 10), 'fraction');
                        }
                        m = str.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+))$/);
                        if (m) {
                            const dec = m[1];
                            const dot = dec.indexOf('.');
                            if (dot === -1) return reduce(parseInt(dec, 10), 1, 'decimal');
                            const fracLen = dec.length - dot - 1;
                            const den = Math.pow(10, fracLen);
                            const num = parseInt(dec.replace('.', ''), 10);
                            return reduce(num, den, 'decimal');
                        }
                        return null;
                    };

                    const catStr = `${task.catName || ''} ${task.category || ''}`.toLowerCase();
                    const isExtractWhole = catStr.includes('выделение целой части') || catStr.includes('extract_whole');

                    const equiv = (uStr, cStr) => {
                        if (!uStr || !cStr) return false;
                        const norm = str => str.replace(/\s+/g, '').replace(',', '.').toLowerCase();
                        if (norm(uStr) === norm(cStr)) return true;
                        const ru = parseRational(uStr);
                        const rc = parseRational(cStr);
                        if (ru && rc) {
                            if (isExtractWhole && rc.kind === 'mixed' && ru.kind === 'fraction' && Math.abs(ru.n) >= ru.d) {
                                return false;
                            }
                            return ru.n === rc.n && ru.d === rc.d;
                        }
                        return false;
                    };

                    const s = String(studentVal || '').trim();
                    const a = String(task.answer || '').trim();
                    const d = String(task.displayAnswer || '').trim();
                    if (s && (a || d)) {
                        isCorrect = equiv(s, a) || equiv(s, d);
                        if (!isCorrect && Array.isArray(task.acceptedAnswers)) {
                            isCorrect = task.acceptedAnswers.some(acc => equiv(s, String(acc)));
                        }
                        if (!isCorrect && window.OgeTask23Trainer && (String(task.id || '').startsWith('oge23_') || catStr.includes('№23'))) {
                            const r23 = window.OgeTask23Trainer.checkAnswer(s, task);
                            if (r23 && r23.isCorrect) isCorrect = true;
                        }
                        if (!isCorrect && window.OgeTask21Trainer && (String(task.id || '').startsWith('oge21_') || catStr.includes('№21'))) {
                            const r21 = window.OgeTask21Trainer.checkAnswer(s, task);
                            if (r21 && r21.isCorrect) isCorrect = true;
                        }
                    }
                }

                if (isTeacher) {
                    const isSkippedBonus = isBonus && !isCorrect && !studentVal;
                    if (isCorrect) {
                        card.classList.add('is-correct');
                    } else if (!isSkippedBonus) {
                        card.classList.add('is-incorrect');
                    }

                    answerUiHtml = `
                        <div class="answer-box">
                            <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px;">
                                <div class="submitted-pill ${isCorrect ? 'pill-correct' : (isSkippedBonus ? '' : 'pill-incorrect')}">
                                    <span class="submitted-pill-label">Ответ ученика:</span>
                                    <strong class="submitted-pill-val">${escapeHtml(studentVal || '— (не заполнено)')}</strong>
                                </div>
                                <span class="task-result-status ${isCorrect ? 'res-correct' : (isSkippedBonus ? '' : 'res-incorrect')}" style="font-weight:700; font-size:0.85rem;${isSkippedBonus ? ' color:var(--accent-gold);' : ''}">
                                    ${isCorrect
                                        ? (isBonus ? '✓ Ответ совпал (+1 доп. балл)' : '✓ Ответ совпал (+1 балл)')
                                        : (isSkippedBonus ? '⭐ Не решалось (необязательно)' : '✗ Ответ не совпал (0 баллов)')}
                                </span>
                            </div>
                            <div class="submitted-pill pill-correct" style="margin-top:8px; display:inline-flex;">
                                <span class="submitted-pill-label">Правильный ответ:</span>
                                <strong class="submitted-pill-val">${correctAnsDisplay || '—'}</strong>
                            </div>
                        </div>
                    `;
                } else {
                    answerUiHtml = `
                        <div class="answer-box">
                            <div class="submitted-pill">
                                <span class="submitted-pill-label">Ваш отправленный ответ:</span>
                                <strong class="submitted-pill-val">${escapeHtml(studentVal || '— (не заполнено)')}</strong>
                            </div>
                            <span class="task-result-status" style="color:var(--accent-gold); font-size:0.85rem; font-weight:600;">
                                ⏳ Ожидает проверки учителя · Правильный ответ скрыт
                            </span>
                        </div>
                    `;
                }

                if (isTeacher && task.solutionSteps && task.solutionSteps.length > 0) {
                    const stepsLi = task.solutionSteps.map(s => `<li>${formatSolutionStep(s)}</li>`).join('');
                    solutionHtml = `
                        <details class="solution-details" style="margin-top:12px;">
                            <summary style="cursor:pointer; font-weight:700; color:var(--accent-cyan);">💡 Разбор и ход решения задачи</summary>
                            <div class="solution-steps" style="margin-top:8px;">
                                <ol>${stepsLi}</ol>
                            </div>
                        </details>
                    `;
                }
            } else {
                const isTask20 = Boolean(
                    (task.type === 'equation' || task.type === 'inequality' || task.type === 'system') ||
                    (task.answerData && (task.answerData.type === 'equation' || task.answerData.type === 'inequality' || task.answerData.type === 'system')) ||
                    (task.id && (String(task.id).startsWith('eq_') || String(task.id).startsWith('ineq_') || String(task.id).startsWith('sys_') || String(task.id).startsWith('oge20_'))) ||
                    (task.catName && (task.catName.includes('№20') || task.catName.includes('Биквадратное') || task.catName.includes('Неравенство') || task.catName.includes('Система уравнений')))
                );

                const isDivSelect = Boolean(
                    task.type === 'divisibility_select' && Array.isArray(task.selectNumbers) && task.selectNumbers.length > 0
                );
                const isSingleChoice = Boolean(
                    task.forceChoice && Array.isArray(task.options) && task.options.length > 0
                );

                if (isTask20 && window.OgeTask20Trainer) {
                    answerUiHtml = `
                        <div class="answer-box task20-hw-answer-box" style="padding:14px; background:rgba(38,63,97,0.03); border:1px solid rgba(38,63,97,0.12); border-radius:14px; width:100%;">
                            <div id="task20-widget-container-${index}" style="width:100%;"></div>
                        </div>
                    `;
                } else if (isSingleChoice) {
                    const savedChoice = String(studentVal || '').trim();
                    const choiceBtnsHtml = task.options.map((opt) => {
                        const optVal = typeof opt === 'string' ? opt : (opt.text || '');
                        const optLabel = typeof opt === 'string' ? escapeHtml(opt) : (opt.html || escapeHtml(opt.text || ''));
                        const isSel = savedChoice !== '' && savedChoice === optVal;
                        return `<button type="button" class="hw-choice-btn${isSel ? ' selected' : ''}" data-val="${escapeHtml(optVal)}" style="padding:10px 16px; border-radius:10px; border:2px solid ${isSel ? '#263f61' : 'rgba(38,63,97,0.22)'}; background:${isSel ? '#263f61' : 'rgba(38,63,97,0.04)'}; color:${isSel ? '#fff' : 'inherit'}; font-weight:700; font-size:15px; cursor:pointer; transition:all .15s; text-align:left;">${optLabel}</button>`;
                    }).join('');
                    answerUiHtml = `
                        <div class="answer-box hw-choice-box" id="hw-choice-box-${index}" style="display:flex; flex-wrap:wrap; gap:10px; align-items:center; width:100%;">
                            ${choiceBtnsHtml}
                        </div>
                    `;
                } else if (isDivSelect) {
                    const selectedNums = new Set(
                        String(studentVal || '')
                            .split(/[\s,;]+/)
                            .map(s => parseInt(s, 10))
                            .filter(n => !isNaN(n))
                    );
                    const btnsHtml = task.selectNumbers.map(num => {
                        const isSel = selectedNums.has(num);
                        const fmt = String(num).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
                        return `<button type="button" class="div-select-hw-btn${isSel ? ' selected' : ''}" data-num="${num}" style="padding:10px 16px; border-radius:10px; border:2px solid ${isSel ? '#263f61' : 'rgba(38,63,97,0.22)'}; background:${isSel ? '#263f61' : 'rgba(38,63,97,0.04)'}; color:${isSel ? '#fff' : 'inherit'}; font-weight:800; font-size:16px; cursor:pointer; transition:all .15s;">${fmt}</button>`;
                    }).join('');
                    answerUiHtml = `
                        <div class="answer-box div-select-hw-box" id="div-select-box-${index}" style="display:flex; flex-wrap:wrap; gap:10px; align-items:center; width:100%;">
                            ${btnsHtml}
                        </div>
                    `;
                } else {
                    const isOnlyDigits = /^-?\d+([.,]\d+)?$/.test(String(task.answer || task.displayAnswer || '').trim());
                    const inputModeAttr = isOnlyDigits ? 'decimal' : 'text';
                    const isTask23 = Boolean(
                        (task.id && String(task.id).startsWith('oge23_')) ||
                        (task.catName && String(task.catName).includes('№23'))
                    );
                    const isTask21 = Boolean(
                        (task.id && String(task.id).startsWith('oge21_')) ||
                        (task.catName && String(task.catName).includes('№21'))
                    );
                    const rawAnsStrForUi = String(task.answer || task.displayAnswer || '');
                    const taskCatStrForUi = `${task.catName || ''} ${task.category || ''} ${task.id || ''} ${task.taskId || ''}`.toLowerCase();
                    const isTrigTask = Boolean(
                        !isTask23 && !isTask21 && (
                            /\btrig_|trig1011|тригоном|радианы|табличные значения|знак и четверть|основное тождество|приведени/i.test(taskCatStrForUi) ||
                            /[πα]/.test(rawAnsStrForUi)
                        )
                    );
                    const isAlgebraExponentTask = Boolean(
                        !isTask23 && !isTask21 && !isTrigTask && !isOnlyDigits && (
                            /\^|[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]|<sup>/i.test(rawAnsStrForUi) ||
                            /(monomial|polynomial|fsu|одночлен|многочлен|фсу|степен)/i.test(taskCatStrForUi)
                        )
                    );
                    const quickBarStyle = 'padding:4px 10px; border-radius:6px; border:1px solid var(--line); background:var(--surface-card, rgba(255,255,255,0.06)); color:var(--ink); font-size:0.84rem; font-weight:700; cursor:pointer; transition:border-color .15s, background .15s;';
                    const quickBar23 = isTrigTask ? `
                        <div class="hw-quick-chars" style="display:flex; gap:6px; margin-top:8px; align-items:center; flex-wrap:wrap;">
                            <span style="font-size:0.78rem; color:var(--muted); margin-right:2px;">Символы:</span>
                            <button type="button" class="hw-qchar-btn" data-target="input-task-${index}" data-sym="π" title="Число π (пи)" style="${quickBarStyle}">π</button>
                            <button type="button" class="hw-qchar-btn" data-target="input-task-${index}" data-sym="α" title="Угол α (альфа)" style="${quickBarStyle}">α</button>
                            <button type="button" class="hw-qchar-btn" data-target="input-task-${index}" data-sym="²" title="Квадрат" style="${quickBarStyle}">²</button>
                            <button type="button" class="hw-qchar-btn" data-target="input-task-${index}" data-sym="√" title="Квадратный корень" style="${quickBarStyle}">√</button>
                            <button type="button" class="hw-qchar-btn" data-target="input-task-${index}" data-sym="+" title="Плюс" style="${quickBarStyle}">+</button>
                            <button type="button" class="hw-qchar-btn" data-target="input-task-${index}" data-sym="−" title="Минус" style="${quickBarStyle}">−</button>
                            <button type="button" class="hw-qchar-btn" data-target="input-task-${index}" data-sym="/" title="Дробная черта" style="${quickBarStyle}">/</button>
                            <button type="button" class="hw-qchar-btn" data-target="input-task-${index}" data-sym="°" title="Градусы" style="${quickBarStyle}">°</button>
                        </div>
                        <div style="margin-top:4px; font-size:0.78rem; color:var(--muted);">Можно вводить <code>pi</code> / <code>пи</code> вместо <code>π</code>, <code>a</code> вместо <code>α</code> и <code>^2</code> вместо <code>²</code>.</div>
                    ` : (isTask23 ? `
                        <div class="hw-quick-chars" style="display:flex; gap:6px; margin-top:8px; flex-wrap:wrap;">
                            <button type="button" class="hw-qchar-btn" data-target="input-task-${index}" data-sym="√" style="${quickBarStyle}">√ (корень)</button>
                            <button type="button" class="hw-qchar-btn" data-target="input-task-${index}" data-sym="; " style="${quickBarStyle}">; (разделитель)</button>
                        </div>
                    ` : (isTask21 ? `
                        <div class="hw-quick-chars" style="display:flex; gap:6px; margin-top:8px; flex-wrap:wrap;">
                            <button type="button" class="hw-qchar-btn" data-target="input-task-${index}" data-sym=":" style="${quickBarStyle}">: (отношение)</button>
                        </div>
                    ` : (isAlgebraExponentTask ? `
                        <div class="hw-alg-controls" style="margin-top:8px; display:flex; flex-direction:column; gap:6px;">
                            <div class="hw-quick-chars" style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                                <span style="font-size:0.78rem; color:var(--muted); margin-right:2px;">Степень:</span>
                                <button type="button" class="hw-qchar-btn" data-target="input-task-${index}" data-sym="^" title="Знак степени (например: a^2)" style="${quickBarStyle}">^ (степень)</button>
                                <button type="button" class="hw-qchar-btn" data-target="input-task-${index}" data-sym="²" style="${quickBarStyle}">x²</button>
                                <button type="button" class="hw-qchar-btn" data-target="input-task-${index}" data-sym="³" style="${quickBarStyle}">x³</button>
                                <button type="button" class="hw-qchar-btn" data-target="input-task-${index}" data-sym="⁴" style="${quickBarStyle}">x⁴</button>
                                <button type="button" class="hw-qchar-btn" data-target="input-task-${index}" data-sym="⁵" style="${quickBarStyle}">x⁵</button>
                                <button type="button" class="hw-qchar-btn" data-target="input-task-${index}" data-sym="⁶" style="${quickBarStyle}">x⁶</button>
                                <button type="button" class="hw-qchar-btn" data-target="input-task-${index}" data-sym="⁷" style="${quickBarStyle}">x⁷</button>
                                <button type="button" class="hw-qchar-btn" data-target="input-task-${index}" data-sym="⁸" style="${quickBarStyle}">x⁸</button>
                                <button type="button" class="hw-qchar-btn" data-target="input-task-${index}" data-sym="⁹" style="${quickBarStyle}">x⁹</button>
                            </div>
                            <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap; font-size:0.78rem; color:var(--muted);">
                                <span>Можно писать через <code>^</code> (например, <code>20a^2b^6</code>) или верхним индексом (<code>20a²b⁶</code>)</span>
                                <span id="alg-preview-${index}" class="hw-alg-preview" style="display:none; padding:2px 8px; border-radius:6px; background:rgba(99,102,241,0.12); color:var(--ink); border:1px solid rgba(99,102,241,0.28); font-weight:700; font-size:0.9rem;"></span>
                            </div>
                        </div>
                    ` : '')));
                    answerUiHtml = `
                        <div class="answer-box">
                            <div class="input-group">
                                <input type="text"
                                    class="answer-input"
                                    id="input-task-${index}"
                                    placeholder="${isTrigTask ? 'Например: 4π/3, 1/2, −0,8 или 240°' : (isTask23 ? 'Например: 16 или 16√2 или 60; 120' : (isTask21 ? 'Например: 18 или 76,5 или 3:1' : (isAlgebraExponentTask ? 'Например: 20a^2b^6 или 20a²b⁶' : 'Ваш ответ...')))}"
                                    value="${escapeHtml(studentVal)}"
                                    autocomplete="off"
                                    autocapitalize="none"
                                    spellcheck="false"
                                    inputmode="${inputModeAttr}">
                            </div>
                            ${quickBar23}
                        </div>
                    `;
                }
            }

            const categoryName = task.catName || task.category || 'Задание';
            const ewEntryForHeader = (status === 'checked') ? (errorWorkMap[String(index)] || task.errorWork || null) : null;
            const isEwDoneHeader = Boolean(ewEntryForHeader && ewEntryForHeader.status === 'done');

            card.innerHTML = `
                <div class="task-header">
                    <div class="task-header-left" style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                        <span class="task-number">Задание №${index + 1}</span>
                        ${isBonus ? '<span class="task-bonus-badge">⭐ На доп. балл</span>' : ''}
                        ${isEwDoneHeader ? '<span class="ew-done-badge">✓ Ошибка отработана</span>' : ''}
                    </div>
                    <span class="task-cat">${escapeHtml(categoryName)}</span>
                </div>
                <div class="task-body">
                    ${task.questionHtml ? formatMathHtml(task.questionHtml) : formatMathHtml(escapeHtml(task.text || ''))}
                </div>
                ${answerUiHtml}
                ${solutionHtml}
            `;

            tasksContainer.appendChild(card);

            const ewLaunchBtn = card.querySelector(`.ew-launch-btn[data-index="${index}"]`);
            if (ewLaunchBtn) {
                ewLaunchBtn.addEventListener('click', () => openErrorWorkPanel(card, task, index));
            }

            // Render KaTeX within card if available
            if (window.StudyMath && typeof window.StudyMath.renderMathInElement === 'function') {
                window.StudyMath.renderMathInElement(card);
            }

            // Input change event (only for students solving)
            if (!isFinal && !isTeacher) {
                const widgetContainer = card.querySelector(`#task20-widget-container-${index}`);
                if (widgetContainer && window.OgeTask20Trainer) {
                    window.OgeTask20Trainer.createInputWidget({
                        container: widgetContainer,
                        task: task,
                        initialValue: studentVal,
                        onChange: (canonicalVal) => {
                            currentAnswers[index] = canonicalVal.trim();
                            triggerAutoSaveDraft();
                        }
                    });
                } else if (card.querySelector(`#hw-choice-box-${index}`)) {
                    const box = card.querySelector(`#hw-choice-box-${index}`);
                    box.querySelectorAll('.hw-choice-btn').forEach(btn => {
                        btn.addEventListener('click', () => {
                            box.querySelectorAll('.hw-choice-btn').forEach(b => {
                                b.classList.remove('selected');
                                b.style.borderColor = 'rgba(38,63,97,0.22)';
                                b.style.background = 'rgba(38,63,97,0.04)';
                                b.style.color = 'inherit';
                            });
                            btn.classList.add('selected');
                            btn.style.borderColor = '#263f61';
                            btn.style.background = '#263f61';
                            btn.style.color = '#fff';
                            currentAnswers[index] = (btn.dataset.val || '').trim();
                            triggerAutoSaveDraft();
                        });
                    });
                } else if (card.querySelector(`#div-select-box-${index}`)) {
                    const box = card.querySelector(`#div-select-box-${index}`);
                    box.querySelectorAll('.div-select-hw-btn').forEach(btn => {
                        btn.addEventListener('click', () => {
                            btn.classList.toggle('selected');
                            const isSel = btn.classList.contains('selected');
                            btn.style.borderColor = isSel ? '#263f61' : 'rgba(38,63,97,0.22)';
                            btn.style.background = isSel ? '#263f61' : 'rgba(38,63,97,0.04)';
                            btn.style.color = isSel ? '#fff' : 'inherit';

                            const chosen = Array.from(box.querySelectorAll('.div-select-hw-btn.selected'))
                                .map(b => parseInt(b.dataset.num, 10))
                                .filter(n => !isNaN(n))
                                .sort((a, b) => a - b);
                            currentAnswers[index] = chosen.join(', ');
                            triggerAutoSaveDraft();
                        });
                    });
                } else {
                    const input = card.querySelector(`#input-task-${index}`);
                    const previewEl = card.querySelector(`#alg-preview-${index}`);
                    const refreshAlgPreview = () => {
                        if (!previewEl || !input) return;
                        const raw = input.value.trim();
                        if (!raw) {
                            previewEl.style.display = 'none';
                            previewEl.textContent = '';
                            return;
                        }
                        const supDigits = { '0':'⁰', '1':'¹', '2':'²', '3':'³', '4':'⁴', '5':'⁵', '6':'⁶', '7':'⁷', '8':'⁸', '9':'⁹', '+':'⁺', '-':'⁻' };
                        const pretty = raw
                            .replace(/\*/g, '')
                            .replace(/\^([+-]?\d+)/g, (_, d) => Array.from(d).map(ch => supDigits[ch] || ch).join(''));
                        previewEl.textContent = `Превью: ${pretty}`;
                        previewEl.style.display = 'inline-block';
                    };
                    if (input) {
                        refreshAlgPreview();
                        input.addEventListener('input', (e) => {
                            currentAnswers[index] = e.target.value.trim();
                            refreshAlgPreview();
                            triggerAutoSaveDraft();
                        });
                        card.querySelectorAll('.hw-qchar-btn').forEach(qBtn => {
                            qBtn.addEventListener('click', () => {
                                const sym = qBtn.dataset.sym || '';
                                const start = input.selectionStart != null ? input.selectionStart : input.value.length;
                                const end = input.selectionEnd != null ? input.selectionEnd : input.value.length;
                                input.value = input.value.slice(0, start) + sym + input.value.slice(end);
                                input.focus();
                                input.selectionStart = input.selectionEnd = start + sym.length;
                                currentAnswers[index] = input.value.trim();
                                refreshAlgPreview();
                                triggerAutoSaveDraft();
                            });
                        });
                    }
                }
            }
        };

        if (hasSplitParts) {
            appendSectionHeader(
                `📋 Обязательная часть (${mandatoryList.length})`,
                'Эти задания формируют основной балл за работу',
                false
            );
            mandatoryList.forEach(renderTaskEntry);

            appendSectionHeader(
                `⭐ Дополнительная часть · на дополнительный балл (${bonusList.length})`,
                'По желанию: верное решение добавляет баллы сверх обязательной нормы',
                true
            );
            bonusList.forEach(renderTaskEntry);
        } else {
            indexedTasks.forEach(renderTaskEntry);
        }

        if (!isTeacherSolveMode) {
            updateErrorWorkSummaryBanner();
        }
    }

    function evaluateAnswerLocally(task, studentVal) {
        const parseRational = (raw) => {
            if (raw === null || raw === undefined) return null;
            const str = String(raw).trim().replace(/−|—/g, '-').replace(',', '.');
            if (!str) return null;
            const gcd = (x, y) => {
                x = Math.abs(x);
                y = Math.abs(y);
                while (y) { const t = y; y = x % y; x = t; }
                return x || 1;
            };
            const reduce = (n, d, kind) => {
                if (!d) return null;
                if (d < 0) { n = -n; d = -d; }
                const g = gcd(n, d);
                return { n: n / g, d: d / g, kind };
            };

            let m = str.match(/^([+-]?\d+)\s+(?:\+\s*)?(\d+)\s*\/\s*(\d+)$/) || str.match(/^([+-]?\d+)\s*\+\s*(\d+)\s*\/\s*(\d+)$/);
            if (m) {
                const w = parseInt(m[1], 10);
                const num = parseInt(m[2], 10);
                const den = parseInt(m[3], 10);
                if (!den) return null;
                const totalNum = Math.abs(w) * den + num;
                const signedNum = (w < 0 || m[1].startsWith('-')) ? -totalNum : totalNum;
                return reduce(signedNum, den, 'mixed');
            }
            m = str.match(/^([+-]?\d+)\s*\/\s*(\d+)$/);
            if (m) {
                return reduce(parseInt(m[1], 10), parseInt(m[2], 10), 'fraction');
            }
            m = str.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+))$/);
            if (m) {
                const dec = m[1];
                const dot = dec.indexOf('.');
                if (dot === -1) return reduce(parseInt(dec, 10), 1, 'decimal');
                const fracLen = dec.length - dot - 1;
                const den = Math.pow(10, fracLen);
                const num = parseInt(dec.replace('.', ''), 10);
                return reduce(num, den, 'decimal');
            }
            return null;
        };

        const catStr = `${task.catName || ''} ${task.category || ''}`.toLowerCase();
        const isExtractWhole = catStr.includes('выделение целой части') || catStr.includes('extract_whole');

        const supMap = { '⁰':'0', '¹':'1', '²':'2', '³':'3', '⁴':'4', '⁵':'5', '⁶':'6', '⁷':'7', '⁸':'8', '⁹':'9', '⁺':'+', '⁻':'-' };
        const cyrToLat = { 'а':'a', 'в':'b', 'с':'c', 'х':'x', 'у':'y', 'е':'e', 'о':'o', 'р':'p', 'к':'k', 'м':'m' };
        const normAlg = (val) => String(val || '')
            .replace(/<sup>(.*?)<\/sup>/gi, '^$1')
            .replace(/<[^>]+>/g, '')
            .replace(/[−—–]/g, '-')
            .replace(/,/g, '.')
            .replace(/[×·*]/g, '')
            .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+/g, m => '^' + Array.from(m).map(ch => supMap[ch] || ch).join(''))
            .replace(/\s+/g, '')
            .toLowerCase()
            .replace(/[авсхуеоркм]/g, ch => cyrToLat[ch] || ch);

        const parsePoly = (val) => {
            const s = normAlg(val);
            if (!s || /[()[\]{}√:=;∪<>]/.test(s)) return null;
            const rawTerms = s.match(/[+-]?(?:\^[+-]|[^+-])+/g);
            if (!rawTerms || rawTerms.join('') !== s) return null;
            const terms = new Map();
            for (const term of rawTerms) {
                if (!term) continue;
                const cm = term.match(/^([+-]?(?:\d+(?:\.\d+)?|\.\d+))/);
                let coeff = 1;
                let rest = term;
                if (cm) {
                    coeff = parseFloat(cm[1]);
                    if (isNaN(coeff)) return null;
                    rest = term.slice(cm[1].length);
                } else if (term.startsWith('-')) {
                    coeff = -1;
                    rest = term.slice(1);
                } else if (term.startsWith('+')) {
                    coeff = 1;
                    rest = term.slice(1);
                }
                if (rest.startsWith('^')) return null;
                const vdict = {};
                const re = /([a-z])(?:\^([+-]?\d+)|(\d+))?/g;
                let m;
                let pos = 0;
                while ((m = re.exec(rest)) !== null) {
                    if (m.index !== pos) return null;
                    pos = re.lastIndex;
                    const vname = m[1];
                    const exp = m[2] !== undefined ? parseInt(m[2], 10) : (m[3] !== undefined ? parseInt(m[3], 10) : 1);
                    if (exp !== 0) vdict[vname] = (vdict[vname] || 0) + exp;
                }
                if (pos !== rest.length) return null;
                const key = Object.keys(vdict)
                    .filter(k => vdict[k] !== 0)
                    .sort()
                    .map(k => `${k}^${vdict[k]}`)
                    .join('');
                terms.set(key, (terms.get(key) || 0) + coeff);
            }
            const cleaned = new Map();
            terms.forEach((v, k) => {
                if (Math.abs(v) > 1e-6) cleaned.set(k, v);
            });
            return cleaned;
        };

        const polyEqual = (uStr, cStr) => {
            const pu = parsePoly(uStr);
            const pc = parsePoly(cStr);
            if (!pu || !pc) return null;
            if (pu.size !== pc.size) return false;
            for (const [k, v] of pc.entries()) {
                if (!pu.has(k) || Math.abs(pu.get(k) - v) > 1e-5) return false;
            }
            return true;
        };

        const equiv = (uStr, cStr) => {
            if (!uStr || !cStr) return false;
            const norm = str => str.replace(/\s+/g, '').replace(',', '.').toLowerCase();
            if (norm(uStr) === norm(cStr)) return true;
            const au = normAlg(uStr);
            const ac = normAlg(cStr);
            if (au && ac && au === ac) return true;
            if (/[a-z^]/.test(ac)) {
                const pe = polyEqual(uStr, cStr);
                if (pe !== null) return pe;
            }
            const ru = parseRational(uStr);
            const rc = parseRational(cStr);
            if (ru && rc) {
                if (isExtractWhole && rc.kind === 'mixed' && ru.kind === 'fraction' && Math.abs(ru.n) >= ru.d) {
                    return false;
                }
                return ru.n === rc.n && ru.d === rc.d;
            }
            return false;
        };

        const s = String(studentVal || '').trim();
        const a = String(task.answer || '').trim();
        const d = String(task.displayAnswer || '').trim();
        if (!s || (!a && !d && !(Array.isArray(task.acceptedAnswers) && task.acceptedAnswers.length))) {
            return false;
        }
        if (equiv(s, a) || equiv(s, d)) return true;
        if (Array.isArray(task.acceptedAnswers) && task.acceptedAnswers.some(acc => equiv(s, String(acc)))) {
            return true;
        }
        if (window.MonomialsTrainer && typeof window.MonomialsTrainer.areMonomialsEqual === 'function' && (task.type === 'monomials' || catStr.includes('одночлен'))) {
            if (window.MonomialsTrainer.areMonomialsEqual(s, a || d)) return true;
        }
        if (window.OgeTask23Trainer && (String(task.id || '').startsWith('oge23_') || catStr.includes('№23'))) {
            const r23 = window.OgeTask23Trainer.checkAnswer(s, task);
            if (r23 && r23.isCorrect) return true;
        }
        if (window.OgeTask21Trainer && (String(task.id || '').startsWith('oge21_') || catStr.includes('№21'))) {
            const r21 = window.OgeTask21Trainer.checkAnswer(s, task);
            if (r21 && r21.isCorrect) return true;
        }
        if (window.OgeTask20Trainer && typeof window.OgeTask20Trainer.checkAnswer === 'function' && (task.type === 'equation' || task.type === 'inequality' || task.type === 'system' || catStr.includes('№20'))) {
            const r20 = window.OgeTask20Trainer.checkAnswer(s, task);
            if (r20 && r20.isCorrect) return true;
        }
        return false;
    }

    function triggerAutoSaveDraft() {
        if (isTeacherSolveMode) return;
        saveIndicator.className = 'save-indicator saving';
        saveIndicatorText.textContent = 'Сохранение черновика...';
        if (draftDebounceTimer) clearTimeout(draftDebounceTimer);
        draftDebounceTimer = setTimeout(saveDraft, 1200);
    }

    async function saveDraft() {
        if (isTeacherSolveMode) return;
        if (isSavingDraft) return;
        isSavingDraft = true;
        try {
            const res = await fetch(`/api/student/homeworks/${encodeURIComponent(homeworkId)}/draft`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ answers: currentAnswers })
            });
            const data = await res.json();
            if (data.success) {
                saveIndicator.className = 'save-indicator saved';
                saveIndicatorText.textContent = 'Черновик сохранён';
            }
        } catch (e) {
            saveIndicator.className = 'save-indicator';
            saveIndicatorText.textContent = 'Ошибка сохранения';
        } finally {
            isSavingDraft = false;
        }
    }

    btnSaveDraft.addEventListener('click', async () => {
        await saveDraft();
        showToast('Черновик успешно сохранён');
    });

    btnSubmitHw.addEventListener('click', () => {
        if (isTeacherSolveMode) {
            if (teacherSolveSubmitted || btnSubmitHw.dataset.solveAction === 'reset') {
                currentAnswers = {};
                teacherSolveSubmitted = false;
                hwData.submission = null;
                if (Array.isArray(hwData.tasks)) {
                    hwData.tasks.forEach(t => {
                        delete t.isCorrect;
                        delete t.is_correct;
                    });
                }
                renderHomework();
                window.scrollTo({ top: 0, behavior: 'smooth' });
                showToast('↺ Можно решать заново!');
                return;
            }

            const tasks = Array.isArray(hwData.tasks) ? hwData.tasks : [];
            const bonusCnt = tasks.filter(t => Boolean(t && (t.isBonus || t.is_bonus))).length;
            const mandatoryCnt = Math.max(0, tasks.length - bonusCnt);
            const baseMax = mandatoryCnt > 0 ? mandatoryCnt : tasks.length;
            let totalScore = 0;

            tasks.forEach((task, idx) => {
                const val = String(currentAnswers[idx] || currentAnswers[String(idx)] || '').trim();
                const isOk = evaluateAnswerLocally(task, val);
                task.isCorrect = isOk;
                task.is_correct = isOk;
                if (isOk) totalScore++;
            });

            const pct = baseMax > 0 ? Math.min(100, Math.round((totalScore / baseMax) * 100)) : 0;
            const grade = pct >= 85 ? 5 : (pct >= 70 ? 4 : (pct >= 60 ? 3 : 2));
            const cpThreshold = hwData.passThreshold ?? hwData.pass_threshold ?? 70;
            const passed = pct >= cpThreshold;

            hwData.submission = {
                status: 'checked',
                score: totalScore,
                max_score: baseMax,
                maxScore: baseMax,
                percent: pct,
                grade,
                passed,
                answers: { ...currentAnswers }
            };
            teacherSolveSubmitted = true;
            renderHomework();
            window.scrollTo({ top: 0, behavior: 'smooth' });
            showToast(`✅ Результат самопроверки: ${totalScore} / ${baseMax} б.`);
            return;
        }

        // Check if any answers filled
        const totalTasks = hwData.tasks ? hwData.tasks.length : 0;
        const filledCount = Object.values(currentAnswers).filter(v => v !== '').length;
        if (filledCount === 0) {
            alert('Пожалуйста, решите хотя бы одно задание перед отправкой.');
            return;
        }
        submitModal.style.display = 'flex';
    });

    btnCancelModal.addEventListener('click', () => {
        submitModal.style.display = 'none';
    });

    btnConfirmSubmit.addEventListener('click', async () => {
        btnConfirmSubmit.disabled = true;
        btnConfirmSubmit.textContent = 'Отправка...';

        try {
            const res = await fetch(`/api/student/homeworks/${encodeURIComponent(homeworkId)}/submit`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ answers: currentAnswers })
            });
            const data = await res.json();
            if (data.success) {
                submitModal.style.display = 'none';
                
                const scoreVal = (data.score != null) ? data.score : 0;
                const maxVal = (data.maxScore != null) ? data.maxScore : (hwData && hwData.tasks ? hwData.tasks.length : 0);
                const resBonusCnt = (data.bonusCount != null) ? data.bonusCount : (hwData && hwData.bonusCount != null ? hwData.bonusCount : 0);
                const resBonusNote = resBonusCnt > 0 ? ` (+${resBonusCnt}⭐ доп.)` : '';

                if (resultModal && modalResultScore) {
                    if (data.hwType === 'checkpoint' || data.status === 'checked') {
                        const pct = (data.percent != null) ? data.percent : (maxVal > 0 ? Math.min(100, Math.round(scoreVal / maxVal * 100)) : 0);
                        const grade = (data.grade != null) ? data.grade : (pct >= 85 ? 5 : (pct >= 70 ? 4 : (pct >= 60 ? 3 : 2)));
                        const passed = !!data.passed;
                        const iconEl = document.getElementById('result-modal-icon');
                        const titleEl = document.getElementById('result-modal-title');
                        const subEl = document.getElementById('result-modal-subtitle');
                        const lblEl = document.getElementById('result-modal-score-label');
                        const subLblEl = document.getElementById('result-modal-score-sub');
                        const noteEl = document.getElementById('result-modal-note');
                        if (iconEl) iconEl.textContent = passed ? '🏆' : '📝';
                        if (titleEl) titleEl.textContent = passed ? 'Контрольная точка сдана: Зачёт!' : 'Контрольная точка завершена: Незачёт';
                        if (subEl) subEl.textContent = `Порог зачёта: ${data.passThreshold ?? 70}%. Ваш результат рассчитан автоматически.`;
                        if (lblEl) lblEl.textContent = `Оценка: ${grade} · ${passed ? 'Зачёт' : 'Незачёт'}`;
                        modalResultScore.style.color = passed ? 'var(--accent-emerald)' : '#ef4444';
                        modalResultScore.textContent = `${scoreVal} / ${maxVal}${resBonusNote} (${pct}%)`;
                        if (subLblEl) subLblEl.textContent = 'Шкала: <60% → 2 · 60–69% → 3 · 70–84% → 4 · 85–100% → 5';
                        if (noteEl) noteEl.innerHTML = '🔓 <strong>Правильные ответы и разбор уже открыты</strong> — закройте окно, чтобы посмотреть подробности по каждой задаче.';
                    } else {
                        modalResultScore.textContent = `${scoreVal} / ${maxVal} баллов${resBonusNote}`;
                    }
                    resultModal.style.display = 'flex';
                } else {
                    showToast(`Работа успешно сдана! Первоначальная оценка: ${scoreVal}/${maxVal} баллов${resBonusNote}`);
                    setTimeout(() => {
                        window.location.reload();
                    }, 1200);
                }
            } else {
                alert(data.error || 'Ошибка при отправке работы');
                btnConfirmSubmit.disabled = false;
                btnConfirmSubmit.textContent = 'Да, сдать работу';
            }
        } catch (e) {
            alert('Не удалось отправить работу на сервер.');
            btnConfirmSubmit.disabled = false;
            btnConfirmSubmit.textContent = 'Да, сдать работу';
        }
    });

    if (btnCloseResultModal) {
        btnCloseResultModal.addEventListener('click', () => {
            if (resultModal) resultModal.style.display = 'none';
            window.location.reload();
        });
    }

    if (resultModal) {
        resultModal.addEventListener('click', (e) => {
            if (e.target === resultModal) {
                resultModal.style.display = 'none';
                window.location.reload();
            }
        });
    }

    // Teacher Grading form submission
    const teacherGradeForm = document.getElementById('teacher-grade-form');
    if (teacherGradeForm) {
        teacherGradeForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const scoreInput = document.getElementById('teacher-score-input');
            const feedbackInput = document.getElementById('teacher-feedback-input');
            const saveBtn = document.getElementById('btn-save-grade');

            const score = parseInt(scoreInput.value, 10);
            const feedback = (feedbackInput.value || '').trim();

            const sub = (hwData && hwData.submission) || {};
            const subId = sub.id || sub.submissionId || 0;
            const studentId = hwData.studentId || hwData.student_id || studentIdParam;

            saveBtn.disabled = true;
            saveBtn.textContent = 'Сохранение...';

            try {
                const res = await fetch(`/api/teacher/submissions/${subId}/grade`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        score,
                        teacher_feedback: feedback,
                        teacherFeedback: feedback,
                        manualScores: window.__hwManualScores || undefined,
                        student_id: studentId,
                        homework_id: homeworkId
                    })
                });
                const data = await res.json();
                if (data.success) {
                    showToast('✓ Оценка и отзыв успешно сохранены!');
                    const statusBadge = document.getElementById('hw-status-badge');
                    if (statusBadge) {
                        statusBadge.className = 'badge badge-status status-checked';
                        statusBadge.textContent = `Проверено (ученик: ${escapeHtml(hwData.studentName || 'Ученик')})`;
                    }
                    const scoreWrap = document.getElementById('hw-score-wrap');
                    const scoreEl = document.getElementById('hw-score');
                    if (scoreWrap && scoreEl) {
                        scoreWrap.style.display = 'block';
                        const maxSc = (sub.max_score != null) ? sub.max_score : (hwData.tasks ? hwData.tasks.length : score);
                        scoreEl.textContent = `${score} / ${maxSc}`;
                    }
                    const hintEl = document.getElementById('teacher-grade-status-hint');
                    if (hintEl) {
                        hintEl.textContent = 'Оценка обновлена! Вы можете изменить её при необходимости.';
                    }
                    try {
                        if (window.opener) {
                            window.opener.postMessage({ type: 'hw-graded', homeworkId, studentId }, '*');
                        }
                    } catch (postErr) {}
                } else {
                    alert(data.error || 'Ошибка при сохранении оценки');
                }
            } catch (err) {
                alert('Не удалось подключиться к серверу');
            } finally {
                saveBtn.disabled = false;
                saveBtn.textContent = '💾 Сохранить оценку и отзыв';
            }
        });
    }

    // Delegated handler for Informatics OGE code language tabs (Python / АлгЯз / Pascal)
    document.addEventListener('click', (e) => {
        const langBtn = e.target.closest('.inf-lang-btn');
        if (!langBtn) return;
        const group = langBtn.closest('.inf-code-tabs');
        if (!group) return;
        const lang = langBtn.dataset.lang;
        group.querySelectorAll('.inf-lang-btn').forEach(b => b.classList.toggle('active', b === langBtn));
        group.querySelectorAll('.inf-code-pre').forEach(p => {
            p.style.display = p.dataset.lang === lang ? 'block' : 'none';
        });
    });

    // Scroll to top button
    const scrollTopBtn = document.getElementById('btn-hw-scroll-top');
    if (scrollTopBtn) {
        const toggleScrollTopBtn = () => {
            scrollTopBtn.classList.toggle('is-visible', window.scrollY > 260);
        };
        window.addEventListener('scroll', toggleScrollTopBtn, { passive: true });
        toggleScrollTopBtn();
        scrollTopBtn.addEventListener('click', () => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }

    // Start loading
    loadHomework();
})();