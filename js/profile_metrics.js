document.addEventListener('DOMContentLoaded', () => {
    const metricsStorageKey = 'studyMetrics';
    const chartColors = {
        'Математика': '#b7464e',
        'Информатика': '#0ea5e9',
        'Английский': '#456f9f',
        'Физика': '#168c82'
    };
    const chartSubjects = Object.keys(chartColors);
    const subjectSkills = {
        'Математика': [
            { id: 'multiplication', label: 'Умножение и деление' },
            { id: 'arithmetic', label: 'Арифметика' },
            { id: 'equations', label: 'Уравнения' },
            { id: 'geometry', label: 'Площади и объёмы' },
            { id: 'rounding', label: 'Округление дробей' },
            { id: 'primes', label: 'Простые числа' },
            { id: 'expressions', label: 'Выражения' },
            { id: 'inequalities', label: 'Неравенства' },
            { id: 'logic', label: 'Логика' },
            { id: 'fractionsPercentages', label: 'Дроби и проценты' },
            { id: 'practicalMath', label: 'Практические задачи' },
            { id: 'multistep', label: 'Сложные условия' },
            { id: 'wordProblems', label: 'Текстовые задачи' },
            { id: 'general', label: 'Другие задачи' }
        ],
        'Английский': [
            { id: 'prepositions', label: 'Предлоги места' },
            { id: 'emotions', label: 'Эмоции' },
            { id: 'food', label: 'Еда и напитки' },
            { id: 'tenses', label: 'Времена глаголов' },
            { id: 'weather', label: 'Погода' },
            { id: 'pronouns', label: 'Местоимения' },
            { id: 'generalVocabulary', label: 'Другие слова' }
        ],
        'Физика': [
            { id: 'mechanics', label: 'Механика' },
            { id: 'thermal', label: 'Тепловые явления' },
            { id: 'electricity', label: 'Электричество' },
            { id: 'magnetism', label: 'Магнетизм' },
            { id: 'waves', label: 'Колебания и волны' },
            { id: 'optics', label: 'Оптика' },
            { id: 'modernPhysics', label: 'Атомная и квантовая физика' },
            { id: 'measurement', label: 'Измерения' },
            { id: 'generalPhysics', label: 'Другие темы физики' }
        ],
        'Информатика': [
            { id: 'inf_encoding', label: 'Объём и кодирование (№1–2)' },
            { id: 'inf_logic', label: 'Алгебра логики (№3)' },
            { id: 'inf_graphs', label: 'Графы и пути (№4, №9)' },
            { id: 'inf_algorithms', label: 'Алгоритмы исполнителя (№5)' },
            { id: 'inf_programming', label: 'Программирование (№6)' },
            { id: 'inf_ict', label: 'ИКТ и поиск (№7–8)' },
            { id: 'inf_numsys', label: 'Системы счисления (№10)' }
        ]
    };
    const svgNamespace = 'http://www.w3.org/2000/svg';
    const skillsSelect = document.getElementById('skills-subject');

    function getMathSkillFromTask(taskId) {
        const path = taskId.toLowerCase();
        if (path.includes('/multiplication_tasks/')) return 'multiplication';
        if (path.includes('/equations_tasks/')) return 'equations';
        if (path.includes('/expressions_tasks/')) return 'expressions';
        if (path.includes('/inequalities_tasks/')) return 'inequalities';
        if (path.includes('/logics_tasks/')) return 'logic';
        if (path.includes('/shares_and_percentages/') || path.includes('/reduction_of_fractions/') || path.includes('fraction')) return 'fractionsPercentages';
        if (path.includes('/cost_tasks/') || path.includes('/sales_tasks/')) return 'practicalMath';
        if (path.includes('/complex_conditions_tasks/')) return 'multistep';
        if (path.includes('/way_tasks/')) return 'wordProblems';
        return 'general';
    }

    function getAttemptSkill(attempt) {
        if (attempt.skill) return attempt.skill;
        if (attempt.subject === 'Математика') return getMathSkillFromTask(attempt.taskId);
        if (attempt.subject === 'Физика') return 'generalPhysics';
        if (attempt.taskId.startsWith('english-weather-')) return 'weather';
        const taskPrefix = attempt.taskId.split('-').slice(0, 3).join('-');
        return ({
            'english-task-1': 'prepositions',
            'english-task-2': 'emotions',
            'english-task-3': 'food',
            'english-task-4': 'tenses',
            'english-task-6': 'pronouns'
        }[taskPrefix] || 'generalVocabulary');
    }

    function createSvgElement(name, attributes = {}) {
        const element = document.createElementNS(svgNamespace, name);
        Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, String(value)));
        return element;
    }

    function readAttempts() {
        const storedAttempts = localStorage.getItem(metricsStorageKey);
        if (!storedAttempts) return [];
        try {
            const attempts = JSON.parse(storedAttempts);
            if (!Array.isArray(attempts)) throw new TypeError('Ожидался список попыток.');
            return attempts.filter(attempt =>
                attempt &&
                typeof attempt.timestamp === 'string' &&
                Number.isFinite(Date.parse(attempt.timestamp)) &&
                chartSubjects.includes(attempt.subject) &&
                typeof attempt.taskId === 'string' &&
                typeof attempt.correct === 'boolean' &&
                (attempt.skill === undefined || typeof attempt.skill === 'string')
            );
        } catch (error) {
            console.error('Не удалось прочитать статистику учебных задач.', error);
            const note = document.querySelector('.metrics-note'); if (note) note.textContent = 'Не удалось прочитать сохранённую статистику. Проверьте консоль браузера.';
            return [];
        }
    }

    function startOfWeek(date) {
        const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
        start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
        return start;
    }

    function formatDate(date) {
        return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' }).format(date);
    }

    function formatRange(start) {
        const end = new Date(start);
        end.setDate(end.getDate() + 6);
        return `${formatDate(start)} – ${formatDate(end)}`;
    }

    function recordsInRange(attempts, start, end) {
        return attempts.filter(attempt => {
            const timestamp = Date.parse(attempt.timestamp);
            return timestamp >= start.getTime() && timestamp < end.getTime();
        });
    }

    function countSolvedTasks(attempts) {
        return new Set(
            attempts.filter(attempt => attempt.correct)
                .map(attempt => `${attempt.subject}:${attempt.taskId}`)
        ).size;
    }

    function updateExperience(attempts) {
        const xpPerLevel = 100;
        const xpByTask = new Map();
        attempts.forEach(attempt => {
            const taskKey = `${attempt.subject}:${attempt.taskId}`;
            const taskXp = attempt.correct ? 10 : 2;
            xpByTask.set(taskKey, Math.max(xpByTask.get(taskKey) || 0, taskXp));
        });
        const bonusXp = parseInt(localStorage.getItem('studyBonusXp') || '0', 10) || 0;
        let earnedXp = [...xpByTask.values()].reduce((total, taskXp) => total + taskXp, 0) + bonusXp;

        const directXp = parseInt(localStorage.getItem('user_xp') || '0', 10) || 0;
        if (directXp > earnedXp) earnedXp = directXp;

        // Фиксация опыта уровня на максимальном когда-либо достигнутом значении (peak XP)
        let peakXp = parseInt(localStorage.getItem('study_peak_xp') || '0', 10) || 0;
        peakXp = Math.max(peakXp, earnedXp, directXp);
        localStorage.setItem('study_peak_xp', String(peakXp));

        // Уровень и прогресс до следующего уровня рассчитываются исключительно по пиковому опыту!
        const level = Math.floor(peakXp / xpPerLevel) + 1;
        const currentLevelXp = peakXp % xpPerLevel;
        const levelNames = ['Новичок', 'Ученик', 'Исследователь', 'Знаток', 'Мастер', 'Эксперт', 'Архитектор', 'Профессор', 'Квантовый разум', 'Легенда космоса'];
        const levelName = levelNames[Math.min(level - 1, levelNames.length - 1)];

        const expHeading = document.getElementById('experience-heading');
        if (expHeading) expHeading.textContent = `Уровень ${level} · ${levelName}`;
        const expTotal = document.getElementById('experience-total');
        if (expTotal) expTotal.textContent = `${earnedXp} XP`;
        const expProgress = document.getElementById('experience-progress');
        if (expProgress) expProgress.style.width = `${currentLevelXp}%`;
        const expBar = document.getElementById('experience-progressbar');
        if (expBar) expBar.setAttribute('aria-valuenow', String(currentLevelXp));
        const expDetail = document.getElementById('experience-detail');
        if (expDetail) {
            expDetail.textContent = `${currentLevelXp} / ${xpPerLevel} XP до ур. ${level + 1}`;
        }
        const mobileLvlBadge = document.getElementById('mobile-level-badge');
        if (mobileLvlBadge) {
            mobileLvlBadge.textContent = `Ур. ${level} · ${earnedXp} XP`;
        }

        try {
            localStorage.setItem('user_xp', String(earnedXp));
            const totalSolved = countSolvedTasks(attempts);
            localStorage.setItem('totalSolvedTasks', String(totalSolved));
            if (window.AuthSync && typeof window.AuthSync.scheduleSync === 'function') {
                window.AuthSync.scheduleSync(1500);
            }
        } catch (e) {}
    }

    function getAchievements(attempts) {
        const solvedCount = countSolvedTasks(attempts);
        const correctAnswers = attempts.filter(attempt => attempt.correct).length;
        const accuracy = attempts.length ? correctAnswers / attempts.length : 0;
        const testKeys = [
            { key: 'arithmetic', name: 'Мастер арифметики', icon: 'abacus' },
            { key: 'equations', name: 'Укротитель уравнений', icon: 'scroll' },
            { key: 'geometry', name: 'Геометр', icon: 'cube' },
            { key: 'rounding', name: 'Точность до десятых', icon: 'chart-bar' },
            { key: 'primes', name: 'Искатель простых чисел', icon: 'diamond' }
        ];
        const completedTests = new Set();
        testKeys.forEach(({ key }) => {
            const completedQuestions = new Set(
                attempts
                    .filter(attempt => attempt.subject === 'Математика')
                    .map(attempt => {
                        const match = attempt.taskId.match(new RegExp(`^math-test-${key}-question-(\\d+)$`));
                        return match ? Number(match[1]) : null;
                    })
                    .filter(question => question !== null && question >= 1 && question <= 15)
            );
            if (completedQuestions.size === 15) completedTests.add(key);
        });

        return [
            { name: 'Первый шаг', description: 'Реши свою первую задачу правильно.', icon: 'rocket', earned: solvedCount >= 1 },
            { name: 'Ученик', description: 'Реши правильно 10 разных задач.', icon: 'star', earned: solvedCount >= 10 },
            { name: 'Знаток', description: 'Реши правильно 50 разных задач.', icon: 'trophy', earned: solvedCount >= 50 },
            { name: 'Верные ответы', description: 'Дай 10 правильных ответов.', icon: 'sparkles', earned: correctAnswers >= 10 },
            { name: 'Меткость', description: 'Ответь правильно минимум на 80% из 10 проверенных вопросов.', icon: 'target', earned: attempts.length >= 10 && accuracy >= 0.8 },
            ...testKeys.map(test => ({
                name: test.name,
                description: 'Пройди все 15 вопросов этого тестирования.',
                icon: test.icon,
                earned: completedTests.has(test.key)
            }))
        ];
    }

    let currentAchievementFilter = 'all';

    function renderProfileAchievementsPage(activeFilter) {
        const grid = document.getElementById('achievements-full-grid') || document.getElementById('achievements-list');
        if (!grid) return;
        if (activeFilter) {
            currentAchievementFilter = activeFilter;
        }
        const filter = currentAchievementFilter;

        const attempts = readAttempts();
        const achievements = getAchievements(attempts);
        const totalCount = achievements.length;
        const earnedCount = achievements.filter(a => a.earned).length;
        const lockedCount = totalCount - earnedCount;
        const percent = totalCount > 0 ? Math.round((earnedCount / totalCount) * 100) : 0;
        const solvedCount = countSolvedTasks(attempts);

        // Calculate collector rank tier
        let tierName = 'Новичок';
        let tierIcon = 'medal-bronze';
        if (earnedCount === totalCount) {
            tierName = 'Легенда наград';
            tierIcon = 'crown';
        } else if (earnedCount >= 7) {
            tierName = 'Мастер трофеев';
            tierIcon = 'medal-gold';
        } else if (earnedCount >= 4) {
            tierName = 'Знаток наград';
            tierIcon = 'medal-silver';
        } else if (earnedCount >= 1) {
            tierName = 'Искатель наград';
            tierIcon = 'medal-bronze';
        }

        // Summary metrics
        const statEarnedTotal = document.getElementById('ach-stat-earned-total');
        if (statEarnedTotal) statEarnedTotal.textContent = `${earnedCount} / ${totalCount}`;

        const statPercent = document.getElementById('ach-stat-percent');
        if (statPercent) statPercent.textContent = `${percent}%`;

        const statSolved = document.getElementById('ach-stat-solved');
        if (statSolved) statSolved.textContent = String(solvedCount);

        const statTier = document.getElementById('ach-stat-tier');
        if (statTier) {
            statTier.innerHTML = `${tierName} <img src="assets/icons/woopicx/${tierIcon}.png" class="woopicx-icon inline-tier-icon" alt="" aria-hidden="true" width="22" height="22" loading="lazy" />`;
        }

        // Hero badge sync
        const heroMedalsCount = document.getElementById('hero-medals-count');
        if (heroMedalsCount) heroMedalsCount.textContent = `${earnedCount} / ${totalCount}`;

        // Filter button texts and active states
        const filterBtns = document.querySelectorAll('.ach-filter-btn');
        filterBtns.forEach(btn => {
            const btnFilter = btn.getAttribute('data-filter');
            if (btnFilter === 'all') {
                btn.textContent = `Все награды (${totalCount})`;
            } else if (btnFilter === 'earned') {
                btn.textContent = `Разблокированные (${earnedCount})`;
            } else if (btnFilter === 'locked') {
                btn.textContent = `В процессе (${lockedCount})`;
            }

            if (btnFilter === filter) {
                btn.classList.add('active');
                btn.setAttribute('aria-pressed', 'true');
            } else {
                btn.classList.remove('active');
                btn.setAttribute('aria-pressed', 'false');
            }
        });

        // Visible achievements
        const visibleAchievements = achievements.filter(achievement => {
            if (filter === 'earned') return achievement.earned;
            if (filter === 'locked') return !achievement.earned;
            return true;
        });

        if (grid) {
            grid.replaceChildren();

            if (visibleAchievements.length === 0) {
                const emptyItem = document.createElement('li');
                emptyItem.className = 'achievements-empty-msg';
                emptyItem.textContent = filter === 'earned'
                    ? 'Пока нет разблокированных наград. Решай задания в тестах и тренажёрах!'
                    : 'Все награды уже разблокированы! Превосходный результат!';
                grid.appendChild(emptyItem);
            } else {
                visibleAchievements.forEach(achievement => {
                    const item = document.createElement('li');
                    item.className = `achievement-item ${achievement.earned ? 'is-earned' : 'is-locked'}`;

                    const iconWrap = document.createElement('div');
                    iconWrap.className = 'achievement-icon-wrap';
                    iconWrap.setAttribute('aria-hidden', 'true');

                    const iconImg = document.createElement('img');
                    iconImg.src = `assets/icons/woopicx/${achievement.icon}.png`;
                    iconImg.alt = '';
                    iconImg.className = 'woopicx-icon achievement-3d-icon';
                    iconImg.width = 36;
                    iconImg.height = 36;
                    iconImg.loading = 'lazy';
                    iconWrap.appendChild(iconImg);

                    const details = document.createElement('div');
                    details.className = 'achievement-details';

                    const name = document.createElement('h3');
                    name.className = 'achievement-name';
                    name.textContent = achievement.name;

                    const description = document.createElement('p');
                    description.className = 'achievement-desc';
                    description.textContent = achievement.description;

                    const badge = document.createElement('span');
                    badge.className = `achievement-badge ${achievement.earned ? 'earned' : 'locked'}`;
                    badge.innerHTML = achievement.earned 
                        ? '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg> Разблокировано'
                        : '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg> Заблокировано';

                    details.append(name, description, badge);
                    item.append(iconWrap, details);
                    grid.appendChild(item);
                });
            }
        }
    }

    function renderAchievements() {
        renderProfileAchievementsPage();
    }

    function errorRate(attempts) {
        if (attempts.length === 0) return null;
        return attempts.filter(attempt => !attempt.correct).length / attempts.length * 100;
    }

    function formatCount(count, forms) {
        const remainder100 = count % 100;
        const remainder10 = count % 10;
        if (remainder100 >= 11 && remainder100 <= 14) return `${count} ${forms[2]}`;
        if (remainder10 === 1) return `${count} ${forms[0]}`;
        if (remainder10 >= 2 && remainder10 <= 4) return `${count} ${forms[1]}`;
        return `${count} ${forms[2]}`;
    }

    function showErrorRate(elementId, detailId, attempts, range) {
        const rateElement = document.getElementById(elementId);
        const detailElement = document.getElementById(detailId);
        if (!rateElement || !detailElement) return errorRate(attempts);
        const rate = errorRate(attempts);
        if (rate === null) {
            rateElement.textContent = '—';
            detailElement.textContent = `Нет проверенных ответов за ${range}`;
            return null;
        }
        rateElement.textContent = `${Math.round(rate)}%`;
        const errors = attempts.filter(attempt => !attempt.correct).length;
        detailElement.textContent = `${formatCount(errors, ['ошибка', 'ошибки', 'ошибок'])} из ${formatCount(attempts.length, ['ответа', 'ответов', 'ответов'])} · ${range}`;
        return rate;
    }

    function renderWeeklyAccuracy(attempts, range) {
        const accEl = document.getElementById('weekly-accuracy');
        const accDetail = document.getElementById('weekly-accuracy-detail');
        if (!accEl || !accDetail) return;
        if (attempts.length === 0) {
            accEl.textContent = '—';
            accEl.className = 'overview-kpi-value neutral';
            accDetail.textContent = `Нет проверенных ответов за ${range}`;
            return;
        }
        const correctCount = attempts.filter(a => a.correct).length;
        const pct = Math.round((correctCount / attempts.length) * 100);
        accEl.textContent = `${pct}%`;
        accEl.className = `overview-kpi-value ${pct >= 75 ? 'good' : (pct < 50 ? 'bad' : 'neutral')}`;
        accDetail.textContent = `${formatCount(correctCount, ['верный ответ', 'верных ответа', 'верных ответов'])} из ${attempts.length}`;
    }

    function renderSubjectBars(totals, weekStart) {
        const listEl = document.getElementById('subject-bars-list');
        if (!listEl) return;
        const total = [...totals.values()].reduce((sum, c) => sum + c, 0);
        listEl.replaceChildren();
        if (total === 0) {
            const empty = document.createElement('div');
            empty.className = 'growth-empty-box';
            empty.textContent = `За неделю (${formatRange(weekStart)}) пока нет решённых задач.`;
            listEl.appendChild(empty);
            return;
        }
        chartSubjects
            .filter(subj => totals.get(subj) > 0)
            .sort((a, b) => totals.get(b) - totals.get(a))
            .forEach(subj => {
                const count = totals.get(subj);
                const pct = Math.round((count / total) * 100);
                const row = document.createElement('div');
                row.className = 'subject-bar-row';
                row.innerHTML = `
                    <div class="subject-bar-head">
                        <span class="subject-bar-name"></span>
                        <span class="subject-bar-count">${formatCount(count, ['задача', 'задачи', 'задач'])} (${pct}%)</span>
                    </div>
                    <div class="subject-bar-track">
                        <div class="subject-bar-fill" style="width:${pct}%; background:${chartColors[subj]};"></div>
                    </div>
                `;
                row.querySelector('.subject-bar-name').textContent = subj;
                listEl.appendChild(row);
            });
    }

    function renderGrowthFocus(allAttempts) {
        const listEl = document.getElementById('growth-focus-list');
        if (!listEl) return;

        const subjectUrls = {
            'Математика': 'math_tasks.html',
            'Информатика': 'inf_oge.html',
            'Физика': 'physics_tasks.html',
            'Английский': 'index.html#trainers'
        };

        const topicRows = [];
        Object.entries(subjectSkills).forEach(([subj, skills]) => {
            if (subj === 'Английский') return;
            skills.forEach(skill => {
                const skillAttempts = allAttempts.filter(a => a.subject === subj && getAttemptSkill(a) === skill.id);
                if (skillAttempts.length === 0) return;
                const correctCount = skillAttempts.filter(a => a.correct).length;
                const pct = Math.round((correctCount / skillAttempts.length) * 100);
                topicRows.push({
                    subject: subj,
                    label: skill.label,
                    attempts: skillAttempts.length,
                    pct,
                    url: subjectUrls[subj] || 'index.html#trainers'
                });
            });
        });

        if (topicRows.length === 0) {
            listEl.innerHTML = `
                <div class="growth-empty-box">
                    <span>Решите несколько задач в тренажёрах, и здесь появятся темы для повторения.</span>
                    <a href="index.html#trainers" class="growth-focus-btn">Перейти к тренажёрам</a>
                </div>
            `;
            return;
        }

        // Prioritize topics with lowest accuracy first, then most attempts
        topicRows.sort((a, b) => a.pct - b.pct || b.attempts - a.attempts);
        const topFocus = topicRows.slice(0, 4);

        listEl.replaceChildren();
        topFocus.forEach(item => {
            const color = item.pct < 60 ? 'var(--danger)' : (item.pct < 80 ? 'var(--accent-gold)' : 'var(--accent-cyan)');
            const row = document.createElement('div');
            row.className = 'growth-focus-item';
            row.innerHTML = `
                <div class="growth-focus-main">
                    <div class="growth-focus-top">
                        <span class="growth-focus-name"></span>
                        <span class="growth-focus-pct" style="color:${color};">${item.pct}%</span>
                    </div>
                    <div class="growth-focus-sub">
                        <div class="growth-focus-track">
                            <div class="growth-focus-fill" style="width:${Math.max(4, item.pct)}%; background:${color};"></div>
                        </div>
                        <span class="growth-focus-meta"></span>
                    </div>
                </div>
                <a class="growth-focus-btn" href="${item.url}">Тренировать</a>
            `;
            row.querySelector('.growth-focus-name').textContent = item.label;
            row.querySelector('.growth-focus-meta').textContent = `${item.subject} · ${item.attempts} поп.`;
            listEl.appendChild(row);
        });
    }

    function updateSubjectChart(attempts, weekStart) {
        const totals = new Map(chartSubjects.map(subject => [subject, 0]));
        const solvedKeysBySubject = new Map(chartSubjects.map(subject => [subject, new Set()]));
        attempts.filter(attempt => attempt.correct).forEach(attempt => {
            solvedKeysBySubject.get(attempt.subject).add(attempt.taskId);
        });
        solvedKeysBySubject.forEach((taskIds, subject) => totals.set(subject, taskIds.size));

        renderSubjectBars(totals, weekStart);

        const chart = document.getElementById('subject-chart');
        const legend = document.getElementById('chart-legend');
        const emptyMessage = document.getElementById('chart-empty');
        const periodEl = document.getElementById('chart-period');
        if (periodEl) periodEl.textContent = `Текущая неделя · ${formatRange(weekStart)}`;
        if (!chart || !legend || !emptyMessage) return;
        const total = [...totals.values()].reduce((sum, count) => sum + count, 0);
        let currentPercentage = 0;
        const segments = [];

        chartSubjects.forEach(subject => {
            const count = totals.get(subject);
            if (count === 0 || total === 0) return;
            const nextPercentage = currentPercentage + count / total * 100;
            segments.push(`${chartColors[subject]} ${currentPercentage}% ${nextPercentage}%`);
            currentPercentage = nextPercentage;
        });
        chart.style.background = total
            ? `conic-gradient(${segments.join(', ')})`
            : 'conic-gradient(rgba(255, 255, 255, 0.08) 0% 100%)';
        chart.classList.toggle('empty', total === 0);
        chart.setAttribute('aria-label', total
            ? `Решено за неделю: ${chartSubjects.map(subject => `${subject}: ${totals.get(subject)}`).join(', ')}`
            : 'За эту неделю пока нет решённых задач.');

        legend.replaceChildren();
        chartSubjects.filter(subject => totals.get(subject) > 0).forEach(subject => {
            const item = document.createElement('div');
            item.className = 'legend-item';
            const swatch = document.createElement('span');
            swatch.className = 'legend-swatch';
            swatch.style.backgroundColor = chartColors[subject];
            const label = document.createElement('span');
            label.textContent = subject;
            const count = document.createElement('span');
            count.className = 'legend-count';
            count.textContent = String(totals.get(subject));
            item.append(swatch, label, count);
            legend.appendChild(item);
        });
        emptyMessage.classList.toggle('hidden', total > 0);
    }

    function updateSkillsChart(attempts, subject) {
        const skills = subjectSkills[subject];
        const svg = document.getElementById('skills-radar');
        const summary = document.getElementById('skills-summary');
        const width = 460;
        const height = 420;
        const centerX = width / 2;
        const centerY = 190;
        const radius = 126;
        const angleFor = index => -Math.PI / 2 + index * Math.PI * 2 / skills.length;
        const pointFor = (index, scale) => ({
            x: centerX + Math.cos(angleFor(index)) * radius * scale,
            y: centerY + Math.sin(angleFor(index)) * radius * scale
        });
        const skillValues = skills.map(skill => {
            const skillAttempts = attempts.filter(attempt =>
                attempt.subject === subject && getAttemptSkill(attempt) === skill.id
            );
            const correctCount = skillAttempts.filter(attempt => attempt.correct).length;
            return {
                ...skill,
                attempts: skillAttempts.length,
                percentage: skillAttempts.length ? Math.round(correctCount / skillAttempts.length * 100) : 0
            };
        });
        const hasData = skillValues.some(skill => skill.attempts > 0);

        svg.replaceChildren();
        svg.setAttribute('aria-label', `Карта навыков по предмету «${subject}»`);
        [0.2, 0.4, 0.6, 0.8, 1].forEach(scale => {
            const points = skills.map((skill, index) => {
                const point = pointFor(index, scale);
                return `${point.x},${point.y}`;
            }).join(' ');
            svg.appendChild(createSvgElement('polygon', {
                points,
                class: 'skills-grid-line'
            }));
        });

        skills.forEach((skill, index) => {
            const point = pointFor(index, 1);
            svg.appendChild(createSvgElement('line', {
                x1: centerX,
                y1: centerY,
                x2: point.x,
                y2: point.y,
                class: 'skills-axis'
            }));
        });

        const areaPoints = skillValues.map((skill, index) => {
            const point = pointFor(index, skill.percentage / 100);
            return `${point.x},${point.y}`;
        }).join(' ');
        svg.appendChild(createSvgElement('polygon', {
            points: areaPoints,
            class: hasData ? 'skills-area' : 'skills-area no-data'
        }));

        skillValues.forEach((skill, index) => {
            const point = pointFor(index, skill.percentage / 100);
            if (skill.attempts > 0) {
                svg.appendChild(createSvgElement('circle', {
                    cx: point.x,
                    cy: point.y,
                    r: 4,
                    class: 'skills-point'
                }));
            }

            const labelPoint = pointFor(index, 1.28);
            const anchor = Math.cos(angleFor(index)) > 0.35
                ? 'start'
                : Math.cos(angleFor(index)) < -0.35 ? 'end' : 'middle';
            const label = createSvgElement('text', {
                x: labelPoint.x,
                y: labelPoint.y,
                'text-anchor': anchor,
                class: 'skills-label'
            });
            label.textContent = skill.label;
            svg.appendChild(label);

            const valuePoint = pointFor(index, 1.1);
            const value = createSvgElement('text', {
                x: valuePoint.x,
                y: valuePoint.y,
                'text-anchor': anchor,
                class: 'skills-value'
            });
            value.textContent = skill.attempts > 0 ? `${skill.percentage}%` : '—';
            svg.appendChild(value);
        });

        const skillsWithData = skillValues.filter(skill => skill.attempts > 0);
        if (!hasData) {
            summary.textContent = `Пока нет проверенных ответов по предмету «${subject}». Решай задачи, чтобы карта навыков начала заполняться.`;
            return;
        }
        summary.textContent = `Данные есть по ${skillsWithData.length} из ${skills.length} навыков. Процент показывает долю правильных ответов; «—» означает, что навык ещё не проверялся.`;
    }

    const attempts = readAttempts();
    const now = new Date();
    const currentWeekStart = startOfWeek(now);
    const nextWeekStart = new Date(currentWeekStart);
    nextWeekStart.setDate(nextWeekStart.getDate() + 7);
    const lastWeekStart = new Date(currentWeekStart);
    lastWeekStart.setDate(lastWeekStart.getDate() - 7);
    const earlierWeekStart = new Date(currentWeekStart);
    earlierWeekStart.setDate(earlierWeekStart.getDate() - 14);

    const currentWeekAttempts = recordsInRange(attempts, currentWeekStart, nextWeekStart);
    const lastWeekAttempts = recordsInRange(attempts, lastWeekStart, currentWeekStart);
    const earlierWeekAttempts = recordsInRange(attempts, earlierWeekStart, lastWeekStart);

    const tasksCountEl = document.getElementById('tasks-count');
    if (tasksCountEl) {
        tasksCountEl.textContent = String(
            attempts.length
                ? countSolvedTasks(attempts)
                : Number.parseInt(localStorage.getItem('totalSolvedTasks') || '0', 10) || 0
        );
    }
    updateExperience(attempts);

    const currentSolvedWeek = countSolvedTasks(currentWeekAttempts);
    const lastSolvedWeek = countSolvedTasks(lastWeekAttempts);
    const weeklySolvedEl = document.getElementById('weekly-solved');
    if (weeklySolvedEl) weeklySolvedEl.textContent = String(currentSolvedWeek);
    const weeklyRangeEl = document.getElementById('weekly-range');
    if (weeklyRangeEl) weeklyRangeEl.textContent = formatRange(currentWeekStart);

    renderWeeklyAccuracy(currentWeekAttempts, formatRange(currentWeekStart));

    showErrorRate(
        'current-error-rate',
        'current-error-detail',
        currentWeekAttempts,
        formatRange(currentWeekStart)
    );
    const lastWeekRate = showErrorRate(
        'error-week-rate',
        'error-week-detail',
        lastWeekAttempts,
        formatRange(lastWeekStart)
    );
    const currentWeekRate = errorRate(currentWeekAttempts);
    const changeElement = document.getElementById('error-week-change');
    const changeDetail = document.getElementById('error-week-change-detail');
    if (changeElement && changeDetail) {
        if (lastWeekRate === null || currentWeekRate === null) {
            const solvedDelta = currentSolvedWeek - lastSolvedWeek;
            if (currentSolvedWeek > 0 && lastSolvedWeek === 0) {
                changeElement.textContent = `+${currentSolvedWeek}`;
                changeElement.className = 'overview-kpi-value good';
                changeDetail.textContent = 'Активный старт на этой неделе';
            } else if (lastSolvedWeek > 0) {
                changeElement.textContent = `${solvedDelta >= 0 ? '+' : ''}${solvedDelta} зад.`;
                changeElement.className = `overview-kpi-value ${solvedDelta >= 0 ? 'good' : 'neutral'}`;
                changeDetail.textContent = `Прошлая неделя: ${lastSolvedWeek} зад.`;
            } else {
                changeElement.textContent = '—';
                changeElement.className = 'overview-kpi-value neutral';
                changeDetail.textContent = 'Сравнение появится после решений за 2 недели';
            }
        } else {
            const currentAcc = Math.round(100 - currentWeekRate);
            const lastAcc = Math.round(100 - lastWeekRate);
            const accDiff = currentAcc - lastAcc;
            changeElement.textContent = `${accDiff > 0 ? '+' : ''}${accDiff} п.п.`;
            changeElement.className = `overview-kpi-value ${accDiff > 0 ? 'good' : (accDiff < 0 ? 'bad' : 'neutral')}`;
            changeDetail.textContent = `Точность: ${lastAcc}% → ${currentAcc}%`;
        }
    }

    renderGrowthFocus(attempts);
    updateSubjectChart(currentWeekAttempts, currentWeekStart);
    if (skillsSelect) {
        updateSkillsChart(attempts, skillsSelect.value);
        skillsSelect.addEventListener('change', () => updateSkillsChart(attempts, skillsSelect.value));
    }

    // Medals page filters setup & initial render
    const achFilterBtns = document.querySelectorAll('.ach-filter-btn');
    achFilterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const f = btn.getAttribute('data-filter');
            renderProfileAchievementsPage(f);
        });
    });

    // Make global for tab switcher and external updates
    window.renderProfileAchievementsPage = renderProfileAchievementsPage;
    window.renderAchievements = renderProfileAchievementsPage;
    renderProfileAchievementsPage('all');

    // Backwards compatibility for old dialog if ever invoked
    const achievementsDialog = document.getElementById('achievements-dialog');
    const oldAchOpen = document.getElementById('achievements-open');
    if (achievementsDialog && oldAchOpen) {
        oldAchOpen.addEventListener('click', () => {
            renderAchievements();
            achievementsDialog.showModal();
        });
        const oldAchClose = document.getElementById('achievements-close');
        if (oldAchClose) oldAchClose.addEventListener('click', () => achievementsDialog.close());
    }

    // Глобальное обновление опыта при получении подарков или наград
    window.refreshProfileExperience = function() {
        const currentAttempts = readAttempts();
        updateExperience(currentAttempts);
    };

    window.addProfileBonusXp = function(amount) {
        const cur = parseInt(localStorage.getItem('studyBonusXp') || '0', 10) || 0;
        const updated = cur + amount;
        localStorage.setItem('studyBonusXp', String(updated));
        window.refreshProfileExperience();
        return updated;
    };
});
