/**
 * Единый тренажёр таблицы умножения (easy / medium / hard + режим теста)
 * Объединяет бывшие файлы multiplication_trainer.js, multiplication_trainer_medium.js,
 * multiplication_trainer_hard.js и multiplication_test.js.
 * UMD-экспорт: window.MultiplicationTrainer / module.exports
 */
(function (root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.MultiplicationTrainer = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const LEVELS = {
        easy: {
            id: 'easy',
            trackerId: 'multiplication_easy',
            name: 'Лёгкий (1–9 × 1–9)'
        },
        medium: {
            id: 'medium',
            trackerId: 'multiplication_medium',
            name: 'Средний (однозначные и двузначные)'
        },
        hard: {
            id: 'hard',
            trackerId: 'multiplication_hard',
            name: 'Сложный (до 99 × 99)'
        }
    };

    function randInt(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }

    function normalizeLevel(level) {
        const key = String(level || 'easy').toLowerCase();
        return LEVELS[key] ? key : 'easy';
    }

    function generateProblem(level) {
        const lvl = normalizeLevel(level);
        let num1, num2;

        if (lvl === 'easy') {
            num1 = randInt(1, 9);
            num2 = randInt(1, 9);
        } else if (lvl === 'medium') {
            if (Math.random() < 0.5) {
                num1 = randInt(1, 9);
                num2 = randInt(10, 99);
            } else {
                num1 = randInt(1, 9);
                num2 = randInt(1, 9);
            }
        } else {
            const roll = Math.random();
            if (roll < 0.33) {
                num1 = randInt(1, 9);
                num2 = randInt(1, 9);
            } else if (roll < 0.66) {
                num1 = randInt(1, 9);
                num2 = randInt(10, 99);
            } else {
                num1 = randInt(10, 99);
                num2 = randInt(10, 99);
            }
        }

        return {
            level: lvl,
            trackerId: LEVELS[lvl].trackerId,
            num1: num1,
            num2: num2,
            correctAnswer: num1 * num2
        };
    }

    function generateTestSet(count, level) {
        const total = Math.max(1, parseInt(count, 10) || 20);
        const list = [];
        for (let i = 0; i < total; i++) {
            list.push(generateProblem(level));
        }
        return list;
    }

    function checkAnswer(userRaw, correctAnswer) {
        if (userRaw === null || userRaw === undefined) return false;
        const parsed = parseInt(String(userRaw).trim(), 10);
        if (isNaN(parsed)) return false;
        return parsed === Number(correctAnswer);
    }

    // Автоматическая привязка к DOM (если на странице есть legacy-элементы тренажёра или теста)
    if (typeof document !== 'undefined') {
        document.addEventListener('DOMContentLoaded', () => {
            const num1El = document.getElementById('num1');
            const num2El = document.getElementById('num2');
            const answerInput = document.getElementById('trainer-answer-input');
            const checkBtn = document.getElementById('trainer-check-button');
            const feedbackEl = document.getElementById('trainer-feedback');

            // 1) Режим одиночного тренажёра с переключателем уровней
            if (num1El && num2El && answerInput && checkBtn && feedbackEl) {
                const params = new URLSearchParams(window.location.search);
                const levelSwitch = document.getElementById('level-select');
                let currentLevel = normalizeLevel(
                    params.get('level') ||
                    document.body.dataset.multLevel ||
                    (levelSwitch ? levelSwitch.value : 'easy')
                );
                let currentProblem = null;

                function loadNext() {
                    currentProblem = generateProblem(currentLevel);
                    num1El.textContent = currentProblem.num1;
                    num2El.textContent = currentProblem.num2;
                    answerInput.value = '';
                    feedbackEl.textContent = '';
                    answerInput.classList.remove('correct', 'incorrect');
                    checkBtn.disabled = false;
                    answerInput.focus();
                }

                function handleCheck() {
                    const raw = answerInput.value;
                    answerInput.classList.remove('correct', 'incorrect');
                    feedbackEl.textContent = '';

                    if (raw.trim() === '' || isNaN(parseInt(raw, 10))) {
                        feedbackEl.textContent = 'Нужно ввести число!';
                        feedbackEl.style.color = '#FFcc00';
                        answerInput.classList.add('incorrect');
                        return;
                    }

                    const ok = checkAnswer(raw, currentProblem.correctAnswer);
                    if (window.TrainerTracker && typeof window.TrainerTracker.recordAttempt === 'function') {
                        window.TrainerTracker.recordAttempt(currentProblem.trackerId, ok);
                    }

                    if (ok) {
                        feedbackEl.textContent = 'Правильно! Молодец!';
                        feedbackEl.style.color = '#7FFF7F';
                        answerInput.classList.add('correct');
                        checkBtn.disabled = true;
                        setTimeout(loadNext, 1200);
                    } else {
                        feedbackEl.textContent = 'Неправильно, попробуй ещё раз!';
                        feedbackEl.style.color = '#FF7F7F';
                        answerInput.classList.add('incorrect');
                        answerInput.focus();
                        answerInput.select();
                    }
                }

                if (levelSwitch) {
                    levelSwitch.value = currentLevel;
                    levelSwitch.addEventListener('change', () => {
                        currentLevel = normalizeLevel(levelSwitch.value);
                        loadNext();
                    });
                }

                document.querySelectorAll('[data-mult-level-btn]').forEach((btn) => {
                    btn.classList.toggle('active', btn.dataset.multLevelBtn === currentLevel);
                    btn.addEventListener('click', () => {
                        currentLevel = normalizeLevel(btn.dataset.multLevelBtn);
                        document.querySelectorAll('[data-mult-level-btn]').forEach((b) => {
                            b.classList.toggle('active', b.dataset.multLevelBtn === currentLevel);
                        });
                        loadNext();
                    });
                });

                checkBtn.addEventListener('click', handleCheck);
                answerInput.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        handleCheck();
                    }
                });
                answerInput.addEventListener('input', () => {
                    answerInput.classList.remove('correct', 'incorrect');
                    feedbackEl.textContent = '';
                });

                loadNext();
            }

            // 2) Режим теста (20 примеров), если присутствует контейнер теста
            const problemsContainer = document.getElementById('test-problems-container');
            const testCheckBtn = document.getElementById('check-test-button');
            const resultsContainer = document.getElementById('test-results-container');
            const resultsSummary = document.getElementById('results-summary');
            const backToMenuBtn = document.getElementById('back-to-menu-button');

            if (problemsContainer && testCheckBtn && resultsContainer && resultsSummary) {
                const params = new URLSearchParams(window.location.search);
                const testLevel = normalizeLevel(params.get('level') || 'easy');
                const problems = generateTestSet(20, testLevel).map((p, i) => ({
                    num1: p.num1,
                    num2: p.num2,
                    correctAnswer: p.correctAnswer,
                    inputId: `test-answer-${i}`,
                    iconId: `result-icon-${i}`
                }));

                problemsContainer.innerHTML = '';
                problems.forEach((p, i) => {
                    const row = document.createElement('div');
                    row.classList.add('problem-item');
                    row.innerHTML =
                        `<span>${p.num1}</span>` +
                        `<span>&times;</span> <span>${p.num2}</span>` +
                        `<span>=</span>` +
                        `<input type="number" id="${p.inputId}" data-index="${i}">` +
                        `<span class="result-icon" id="${p.iconId}"></span>`;
                    problemsContainer.appendChild(row);
                });

                testCheckBtn.addEventListener('click', () => {
                    let correctCount = 0;
                    let incorrectCount = 0;
                    problems.forEach((p) => {
                        const inputEl = document.getElementById(p.inputId);
                        const iconEl = document.getElementById(p.iconId);
                        if (!inputEl || !iconEl) return;
                        inputEl.readOnly = true;
                        if (checkAnswer(inputEl.value, p.correctAnswer)) {
                            correctCount++;
                            inputEl.classList.add('correct');
                            iconEl.textContent = '✔️';
                            iconEl.classList.add('correct');
                            iconEl.classList.remove('incorrect');
                        } else {
                            incorrectCount++;
                            inputEl.classList.add('incorrect');
                            iconEl.textContent = '❌';
                            iconEl.classList.add('incorrect');
                            iconEl.classList.remove('correct');
                            inputEl.title = `Правильный ответ: ${p.correctAnswer}`;
                        }
                    });
                    resultsSummary.textContent = `Правильно: ${correctCount}, Неправильно: ${incorrectCount}`;
                    resultsContainer.style.display = 'block';
                    testCheckBtn.style.display = 'none';
                    if (backToMenuBtn) backToMenuBtn.style.display = 'inline-block';
                });
            }
        });
    }

    return {
        LEVELS: LEVELS,
        normalizeLevel: normalizeLevel,
        generateProblem: generateProblem,
        generateTestSet: generateTestSet,
        checkAnswer: checkAnswer
    };
}));
