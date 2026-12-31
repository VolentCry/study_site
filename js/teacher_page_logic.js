(function() {
    'use strict';

    let currentTeacher = null;
    let currentClasses = [];
    let allUsersCache = [];
    let activeClassId = null;
    let currentTab = 'classes';

    // --- Theme handling ---
    const themeBtn = document.getElementById('theme-toggle-btn');
    function updateThemeBtnIcon(th) {
        if (themeBtn) themeBtn.textContent = th === 'light' ? '🌙' : '☀️';
    }
    function applyTheme(th, sync = true) {
        if (window.StudyTheme) {
            window.StudyTheme.set(th, sync);
        } else {
            document.documentElement.dataset.theme = th;
            document.documentElement.setAttribute('data-theme', th);
            try {
                localStorage.setItem('profileTheme', th);
                localStorage.setItem('site_theme', th);
            } catch(e) {}
        }
        updateThemeBtnIcon(th);
    }
    const savedTheme = window.StudyTheme
        ? window.StudyTheme.get()
        : (localStorage.getItem('profileTheme') || localStorage.getItem('site_theme') || document.documentElement.dataset.theme || 'light');
    document.documentElement.dataset.theme = savedTheme;
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeBtnIcon(savedTheme);
    if (themeBtn) {
        themeBtn.addEventListener('click', () => {
            if (window.StudyTheme) {
                const next = window.StudyTheme.toggle(true);
                updateThemeBtnIcon(next);
            } else {
                const cur = document.documentElement.dataset.theme || 'light';
                applyTheme(cur === 'dark' ? 'light' : 'dark');
            }
        });
    }
    window.addEventListener('study-theme-changed', (e) => {
        updateThemeBtnIcon(e.detail);
    });

    // --- Initialize Dashboard ---
    let lastKnownUnreviewedWorks = null;
    let gradingPollTimer = null;

    async function resolveCurrentUserRole() {
        try {
            if (window.AuthSync && typeof window.AuthSync.getUser === 'function') {
                const u = window.AuthSync.getUser();
                if (u && u.role) return u.role;
            }
            const res = await fetch('/api/auth/me', { cache: 'no-store' });
            if (res.ok) {
                const d = await res.json();
                if (d && d.loggedIn && d.user && d.user.role) return d.user.role;
            }
        } catch (e) {}
        return 'student';
    }

    async function init() {
        try {
            // Сначала проверяем сессию через /api/auth/me (200 OK), чтобы не генерировать 401 в гостевом режиме
            let meUser = (window.AuthSync && typeof window.AuthSync.getUser === 'function')
                ? window.AuthSync.getUser()
                : null;
            if (!meUser) {
                const meRes = await fetch('/api/auth/me', { cache: 'no-store' });
                if (meRes.ok) {
                    const meData = await meRes.json();
                    if (meData && meData.loggedIn && meData.user) {
                        meUser = meData.user;
                    }
                }
            }
            if (!meUser) {
                showGate('guest');
                return;
            }
            if (meUser.role !== 'teacher' && meUser.role !== 'admin') {
                showGate('student', meUser.role || 'student');
                return;
            }

            const res = await fetch('/api/teacher/dashboard', { cache: 'no-store' });
            if (res.status === 401) {
                // Not logged in
                showGate('guest');
                return;
            }
            if (res.status === 403) {
                const role = await resolveCurrentUserRole();
                showGate('student', role);
                return;
            }

            const data = await res.json();
            if (!data.success) {
                const role = await resolveCurrentUserRole();
                showGate('student', role);
                return;
            }

            currentTeacher = data.teacher;
            showDashboard(data.stats, data.siteSettings);
            loadClasses();
            refreshGradingTabBadge();
            if (currentTeacher && currentTeacher.role === 'admin') {
                refreshDiagnosticLeadsBadge();
            }

            document.getElementById('grading-notify-open-btn')?.addEventListener('click', () => {
                activeGradingFilter = 'needs_review';
                gradingCurrentPage = 1;
                document.querySelectorAll('.grading-filter-btn').forEach(b => {
                    b.classList.toggle('active', b.getAttribute('data-filter') === 'needs_review');
                });
                switchTab('grading');
            });

            if (!gradingPollTimer) {
                gradingPollTimer = setInterval(() => {
                    if (currentTeacher && !document.hidden) {
                        refreshGradingTabBadge();
                        if (currentTeacher.role === 'admin') {
                            refreshDiagnosticLeadsBadge();
                        }
                    }
                }, 60000);
            }
        } catch(err) {
            console.error('Error init teacher dashboard:', err);
            showGate('guest');
        }
    }

    function getPendingInviteToken() {
        try {
            const urlToken = new URLSearchParams(window.location.search).get('invite');
            if (urlToken && urlToken.trim()) {
                const clean = urlToken.trim();
                sessionStorage.setItem('pending_teacher_invite', clean);
                return clean;
            }
            return (sessionStorage.getItem('pending_teacher_invite') || '').trim();
        } catch (e) {
            return '';
        }
    }

    function clearPendingInviteToken() {
        try {
            sessionStorage.removeItem('pending_teacher_invite');
            const url = new URL(window.location.href);
            if (url.searchParams.has('invite')) {
                url.searchParams.delete('invite');
                window.history.replaceState({}, '', url.toString());
            }
        } catch (e) {}
    }

    async function renderLandingInviteBanner(gate) {
        const banner = document.getElementById('landing-invite-banner');
        const iconEl = document.getElementById('landing-invite-icon');
        const titleEl = document.getElementById('landing-invite-title');
        const descEl = document.getElementById('landing-invite-desc');
        const actionsEl = document.getElementById('landing-invite-actions');
        if (!banner || !iconEl || !titleEl || !descEl || !actionsEl) return;

        const token = getPendingInviteToken();
        if (!token) {
            banner.classList.add('hidden');
            return;
        }

        banner.classList.remove('hidden', 'is-error');
        iconEl.textContent = '✉️';
        titleEl.textContent = 'Проверка приглашения…';
        descEl.textContent = 'Проверяем вашу одноразовую инвайт-ссылку.';
        actionsEl.innerHTML = '';

        try {
            const res = await fetch(`/api/teacher-invites/preview?token=${encodeURIComponent(token)}`, { cache: 'no-store' });
            const d = await res.json();
            if (!res.ok || !d.valid) {
                banner.classList.add('is-error');
                iconEl.textContent = '⚠️';
                titleEl.textContent = 'Приглашение недоступно';
                descEl.textContent = d.error || 'Ссылка недействительна или уже использована.';
                actionsEl.innerHTML = '<button type="button" class="btn btn-secondary btn-sm" id="btn-dismiss-invite">Скрыть</button>';
                document.getElementById('btn-dismiss-invite')?.addEventListener('click', () => {
                    clearPendingInviteToken();
                    banner.classList.add('hidden');
                });
                return;
            }

            iconEl.textContent = '🎉';
            titleEl.textContent = 'Вы приглашены стать преподавателем НЕШколы!';
            const expText = d.expiresAt ? ` · Действует до ${formatDate(d.expiresAt)}` : '';
            descEl.textContent = `Тариф: ${d.tierLabel || (d.tier === 'full' ? 'Полный' : 'Базовый 2×5')}${expText}`;

            if (gate === 'guest') {
                actionsEl.innerHTML = `
                    <button type="button" class="btn btn-emerald btn-sm" id="btn-invite-login">Войти и принять</button>
                    <button type="button" class="btn btn-secondary btn-sm" id="btn-invite-register">Создать аккаунт</button>
                `;
                document.getElementById('btn-invite-login')?.addEventListener('click', () => {
                    if (window.AuthSync) window.AuthSync.openModal('login');
                });
                document.getElementById('btn-invite-register')?.addEventListener('click', () => {
                    if (window.AuthSync) window.AuthSync.openModal('register');
                });
            } else {
                actionsEl.innerHTML = `<button type="button" class="btn btn-emerald btn-sm" id="btn-accept-invite">✅ Принять приглашение</button>`;
                document.getElementById('btn-accept-invite')?.addEventListener('click', async (ev) => {
                    const btn = ev.currentTarget;
                    btn.disabled = true;
                    btn.textContent = 'Активация…';
                    try {
                        const accRes = await fetch('/api/teacher-invites/accept', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ token })
                        });
                        const accData = await safeParseJsonResponse(accRes);
                        if (!accRes.ok || !accData.success) {
                            throw new Error(accData.error || 'Не удалось активировать приглашение.');
                        }
                        clearPendingInviteToken();
                        showToast('Добро пожаловать в кабинет преподавателя!');
                        window.location.href = '/teacher.html';
                    } catch (err) {
                        banner.classList.add('is-error');
                        titleEl.textContent = 'Не удалось активировать приглашение';
                        descEl.textContent = err.message || 'Ошибка активации.';
                        btn.disabled = false;
                        btn.textContent = '✅ Принять приглашение';
                    }
                });
            }
        } catch (err) {
            banner.classList.add('is-error');
            iconEl.textContent = '⚠️';
            titleEl.textContent = 'Ошибка проверки приглашения';
            descEl.textContent = 'Не удалось связаться с сервером. Попробуйте обновить страницу.';
        }
    }

    function showGate(gate, userRole = 'student') {
        document.documentElement.classList.remove('has-cached-auth');
        document.getElementById('teacher-landing')?.classList.remove('hidden');
        document.getElementById('gate-guest')?.classList.toggle('hidden', gate !== 'guest');
        document.getElementById('teacher-dashboard')?.classList.add('hidden');

        renderLandingInviteBanner(gate);
    }

    let adminDecorInitialized = false;

    function applyAdminDecorToggleUI(enabled) {
        const toggle = document.getElementById('admin-ny-decor-toggle');
        const statusEl = document.getElementById('admin-ny-decor-status');
        const isOn = Boolean(enabled);
        if (toggle) {
            toggle.checked = isOn;
        }
        if (statusEl) {
            statusEl.textContent = isOn ? 'Включено' : 'Выключено';
            statusEl.classList.toggle('is-on', isOn);
            statusEl.classList.toggle('is-off', !isOn);
        }
    }

    async function initAdminSiteSettingsUI(siteSettings) {
        const isAdmin = Boolean(currentTeacher && currentTeacher.role === 'admin');
        const rolePill = document.getElementById('teacher-role-pill');
        const card = document.getElementById('admin-site-settings-card');
        const tabBtnUsers = document.getElementById('tab-btn-users');
        const tabBtnLeads = document.getElementById('tab-btn-leads');
        if (rolePill) rolePill.classList.toggle('hidden', !isAdmin);
        if (card) card.classList.toggle('hidden', !isAdmin);
        if (tabBtnUsers) tabBtnUsers.classList.toggle('hidden', !isAdmin);
        if (tabBtnLeads) tabBtnLeads.classList.toggle('hidden', !isAdmin);
        if (!isAdmin) {
            document.getElementById('pane-users')?.classList.add('hidden');
            document.getElementById('pane-leads')?.classList.add('hidden');
        }

        if (!isAdmin) return;

        if (siteSettings && typeof siteSettings.newYearDecor === 'boolean') {
            applyAdminDecorToggleUI(siteSettings.newYearDecor);
        } else {
            try {
                const res = await fetch('/api/site-settings', { cache: 'no-store' });
                const d = await res.json();
                if (d && d.success && d.settings) {
                    applyAdminDecorToggleUI(d.settings.newYearDecor !== false);
                }
            } catch (e) {}
        }

        if (adminDecorInitialized) return;
        adminDecorInitialized = true;

        const toggle = document.getElementById('admin-ny-decor-toggle');
        const tumblerLabel = toggle ? toggle.closest('.admin-tumbler') : null;
        if (!toggle) return;

        toggle.addEventListener('change', async () => {
            if (!currentTeacher || currentTeacher.role !== 'admin') {
                toggle.checked = !toggle.checked;
                return;
            }
            const nextEnabled = Boolean(toggle.checked);
            const prevEnabled = !nextEnabled;
            toggle.disabled = true;
            if (tumblerLabel) tumblerLabel.classList.add('is-saving');
            applyAdminDecorToggleUI(nextEnabled);

            try {
                const res = await fetch('/api/admin/site-settings', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ newYearDecor: nextEnabled })
                });
                const data = await safeParseJsonResponse(res);
                if (!res.ok || !data.success) {
                    throw new Error((data && data.error) || 'Не удалось обновить настройку');
                }
                const savedVal = Boolean(data.settings && data.settings.newYearDecor);
                applyAdminDecorToggleUI(savedVal);
                try {
                    localStorage.setItem(
                        'neshkola_site_settings_sync',
                        JSON.stringify({ newYearDecor: savedVal, ts: Date.now() })
                    );
                } catch (e) {}
                showToast(
                    savedVal
                        ? 'Новогодний декор на главной включён'
                        : 'Новогодний декор на главной выключен'
                );
            } catch (err) {
                applyAdminDecorToggleUI(prevEnabled);
                alert('Ошибка: ' + (err && err.message ? err.message : 'Не удалось сохранить настройку'));
            } finally {
                toggle.disabled = false;
                if (tumblerLabel) tumblerLabel.classList.remove('is-saving');
            }
        });
    }

    function getCurrentTariff() {
        if (currentTeacher && currentTeacher.role === 'admin') {
            return { tier: 'full', isUnlimited: true, maxClasses: null, maxStudentsPerClass: null, maxActiveHomeworks: null, maxTasksPerHomework: null, label: 'Безлимит (Админ)' };
        }
        if (currentTeacher && currentTeacher.tariff && typeof currentTeacher.tariff === 'object') {
            return currentTeacher.tariff;
        }
        const rawTier = (currentTeacher && currentTeacher.teacherTier) || 'basic';
        if (rawTier === 'full') {
            return { tier: 'full', isUnlimited: true, maxClasses: null, maxStudentsPerClass: null, maxActiveHomeworks: null, maxTasksPerHomework: null, label: 'Полный' };
        }
        return { tier: 'basic', isUnlimited: false, maxClasses: 2, maxStudentsPerClass: 5, maxActiveHomeworks: 30, maxTasksPerHomework: 50, label: 'Базовый' };
    }

    function updateTariffUI(classesCount) {
        const tariff = getCurrentTariff();
        const isAdmin = Boolean(currentTeacher && currentTeacher.role === 'admin');
        const tierPill = document.getElementById('teacher-tier-pill');
        if (tierPill) {
            if (isAdmin) {
                tierPill.classList.add('hidden');
            } else if (tariff.isUnlimited) {
                tierPill.textContent = '⭐ Полный тариф';
                tierPill.className = 'badge badge-tier-full';
                tierPill.title = 'Без ограничений по числу классов и учеников';
            } else {
                tierPill.textContent = `Базовый тариф: до ${tariff.maxClasses} кл. · до ${tariff.maxStudentsPerClass} уч./кл.`;
                tierPill.className = 'badge badge-tier-basic';
                tierPill.title = `До ${tariff.maxClasses} кл., до ${tariff.maxStudentsPerClass} уч./кл., до ${tariff.maxActiveHomeworks || 30} активных Д/З и до ${tariff.maxTasksPerHomework || 50} заданий в Д/З`;
            }
        }

        const count = typeof classesCount === 'number' ? classesCount : currentClasses.length;
        const hudClasses = document.getElementById('hud-my-classes');
        if (hudClasses) {
            hudClasses.textContent = (!tariff.isUnlimited && tariff.maxClasses)
                ? `${count} / ${tariff.maxClasses}`
                : String(count);
        }

        const createBtn = document.getElementById('open-create-class-modal-btn');
        if (createBtn) {
            const atClassLimit = !tariff.isUnlimited && tariff.maxClasses && count >= tariff.maxClasses;
            createBtn.classList.toggle('btn-limit-reached', Boolean(atClassLimit));
            createBtn.title = atClassLimit
                ? `Достигнут лимит базового тарифа (${tariff.maxClasses} класса). Обратитесь к администратору для перехода на полный тариф.`
                : '';
        }

        const proLocked = !tariff.isUnlimited;
        const tplBtn = document.getElementById('btn-open-apply-template');
        if (tplBtn) {
            tplBtn.classList.toggle('btn-limit-reached', proLocked);
            tplBtn.title = proLocked
                ? 'Автозаполнение расписания доступно только на полном тарифе.'
                : '';
        }
        const shiftBtn = document.getElementById('btn-open-shift-schedule');
        if (shiftBtn) {
            shiftBtn.classList.toggle('btn-limit-reached', proLocked);
            shiftBtn.title = proLocked
                ? 'Сдвиг расписания доступен только на полном тарифе.'
                : '';
        }
    }

    function showDashboard(stats, siteSettings) {
        clearPendingInviteToken();
        document.getElementById('teacher-landing')?.classList.add('hidden');
        document.getElementById('gate-guest')?.classList.add('hidden');
        document.getElementById('teacher-dashboard')?.classList.remove('hidden');

        if (currentTeacher) {
            const greet = document.getElementById('teacher-greeting');
            if (greet) greet.textContent = `Преподаватель: ${currentTeacher.displayName || currentTeacher.username} (@${currentTeacher.username})`;
        }

        if (stats) {
            updateTariffUI(stats.totalTeacherClasses || 0);
            document.getElementById('hud-students-count').textContent = stats.totalStudentsInClasses || 0;
            document.getElementById('hud-total-users').textContent = stats.totalPlatformUsers || 0;
            document.getElementById('hud-tasks-solved').textContent = stats.totalTasksSolved || 0;
        }

        initAdminSiteSettingsUI(siteSettings);

        // Тихая фоновая подгрузка генераторов Д/З после первичного рендера кабинета
        if (typeof window.requestIdleCallback === 'function') {
            window.requestIdleCallback(() => ensureConstructorAssetsLoaded(), { timeout: 2500 });
        } else {
            setTimeout(() => ensureConstructorAssetsLoaded(), 1200);
        }
    }

    // --- Gate 1 Action ---
    document.getElementById('gate-login-btn')?.addEventListener('click', () => {
        if (window.AuthSync) window.AuthSync.openModal('login');
    });
    document.getElementById('gate-register-btn')?.addEventListener('click', () => {
        if (window.AuthSync) window.AuthSync.openModal('register');
    });

    // --- Tabs Switching ---
    const tabBtns = [
        { id: 'classes', btn: document.getElementById('tab-btn-classes'), pane: document.getElementById('pane-classes') },
        { id: 'schedule', btn: document.getElementById('tab-btn-schedule'), pane: document.getElementById('pane-schedule') },
        { id: 'constructor', btn: document.getElementById('tab-btn-constructor'), pane: document.getElementById('pane-constructor') },
        { id: 'grading', btn: document.getElementById('tab-btn-grading'), pane: document.getElementById('pane-grading') },
        { id: 'users', btn: document.getElementById('tab-btn-users'), pane: document.getElementById('pane-users') },
        { id: 'leads', btn: document.getElementById('tab-btn-leads'), pane: document.getElementById('pane-leads') }
    ];

    function switchTab(targetId) {
        const isAdmin = Boolean(currentTeacher && currentTeacher.role === 'admin');
        if ((targetId === 'users' || targetId === 'leads') && !isAdmin) {
            targetId = 'classes';
        }
        currentTab = targetId;
        tabBtns.forEach(t => {
            const isTarget = t.id === targetId;
            if (t.btn) {
                t.btn.classList.toggle('active', isTarget);
                t.btn.setAttribute('aria-selected', String(isTarget));
            }
            if (t.pane) {
                t.pane.classList.toggle('hidden', !isTarget);
            }
        });

        if (targetId === 'classes') loadClasses();
        if (targetId === 'schedule') loadSchedule();
        if (targetId === 'constructor') loadConstructor();
        if (targetId === 'grading') loadGrading();
        if (targetId === 'users') {
            loadAdminInvites();
            loadAllUsers();
        }
        if (targetId === 'leads') loadDiagnosticLeads();
    }

    tabBtns.forEach(t => {
        if (t.btn) t.btn.addEventListener('click', () => switchTab(t.id));
    });

    // --- Classes Logic ---
    async function loadClasses() {
        try {
            const res = await fetch('/api/teacher/classes', { cache: 'no-store' });
            const data = await res.json();
            if (!data.success) return;
            currentClasses = data.classes || [];
            updateTariffUI(currentClasses.length);
            updateUsersClassFilterOptions();
            renderClassesGrid(currentClasses);
        } catch(err) {
            console.error('Failed to load classes:', err);
        }
    }

    function renderClassesGrid(classes) {
        const container = document.getElementById('classes-grid-container');
        if (!container) return;

        if (!classes.length) {
            container.innerHTML = `
                <div class="empty-state" style="grid-column: 1 / -1;">
                    <div class="empty-icon">🏫</div>
                    <div style="font-weight:700; margin-bottom:4px;">У вас пока нет созданных классов</div>
                    <p style="font-size:0.85rem; margin-bottom:14px;">Создайте свой первый класс, чтобы добавить в него учеников и отслеживать их прогресс.</p>
                    <button type="button" class="btn btn-emerald" onclick="document.getElementById('open-create-class-modal-btn').click()">
                        ➕ Создать класс
                    </button>
                </div>
            `;
            return;
        }

        const tariff = getCurrentTariff();
        const studentLimitSuffix = (!tariff.isUnlimited && tariff.maxStudentsPerClass)
            ? ` / ${tariff.maxStudentsPerClass}`
            : '';

        container.innerHTML = classes.map(c => `
            <div class="class-card" data-class-id="${c.id}">
                <div class="class-head">
                    <h3 class="class-name">${escapeHtml(c.name)}</h3>
                    <span class="badge badge-student">${c.studentCount}${studentLimitSuffix} уч.</span>
                </div>
                <p class="class-desc">${escapeHtml(c.description || 'Без описания')}</p>
                <div class="class-meta-row">
                    <span>Создан: ${formatDate(c.createdAt)}</span>
                </div>
                <div class="class-actions">
                    <button type="button" class="btn btn-emerald btn-sm btn-open-class" data-id="${c.id}" style="flex:1;">
                        👥 Открыть класс
                    </button>
                    <button type="button" class="btn btn-secondary btn-sm btn-quick-add-student" data-id="${c.id}" title="Добавить ученика">
                        ➕
                    </button>
                    <button type="button" class="btn btn-danger-outline btn-sm btn-delete-class" data-id="${c.id}" title="Удалить класс">
                        🗑️
                    </button>
                </div>
            </div>
        `).join('');

        // Bind card buttons
        container.querySelectorAll('.btn-open-class').forEach(b => {
            b.addEventListener('click', () => openClassDetail(parseInt(b.getAttribute('data-id'))));
        });
        container.querySelectorAll('.btn-quick-add-student').forEach(b => {
            b.addEventListener('click', () => openAddStudentModal(parseInt(b.getAttribute('data-id'))));
        });
        container.querySelectorAll('.btn-delete-class').forEach(b => {
            b.addEventListener('click', () => deleteClass(parseInt(b.getAttribute('data-id'))));
        });
    }

    // Search classes
    document.getElementById('classes-search-input')?.addEventListener('input', (e) => {
        const term = e.target.value.toLowerCase().trim();
        const filtered = currentClasses.filter(c => c.name.toLowerCase().includes(term) || (c.description || '').toLowerCase().includes(term));
        renderClassesGrid(filtered);
    });

    let activeClassData = null;

    function formatSchoolGradeLabel(grade) {
        const val = String(grade || '').trim();
        if (!val) return '';
        return /^\d+$/.test(val) ? `${val} класс` : val;
    }

    function buildGradeOptionsHtml(selectedGrade) {
        const sel = String(selectedGrade || '').trim();
        let opts = `<option value=""${sel === '' ? ' selected' : ''}>—</option>`;
        for (let g = 1; g <= 11; g++) {
            const gStr = String(g);
            opts += `<option value="${gStr}"${sel === gStr ? ' selected' : ''}>${gStr} класс</option>`;
        }
        opts += `<option value="Колледж"${sel === 'Колледж' ? ' selected' : ''}>Колледж</option>`;
        return opts;
    }

    async function safeParseJsonResponse(res) {
        const text = await res.text();
        try {
            return JSON.parse(text);
        } catch (_) {
            if (text.trim().startsWith('<')) {
                throw new Error(`Сервер вернул HTML вместо JSON (HTTP ${res.status}). Перезагрузите веб-приложение (Reload) на PythonAnywhere, чтобы применились изменения в main.py и db.py.`);
            }
            throw new Error(`Некорректный ответ сервера (HTTP ${res.status}).`);
        }
    }

    async function saveStudentSchoolGrade(studentId, schoolGrade) {
        const res = await fetch(`/api/teacher/students/${studentId}/school-grade`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ schoolGrade: String(schoolGrade || '') })
        });
        const data = await safeParseJsonResponse(res);
        if (!res.ok || !data.success) {
            throw new Error(data.error || 'Не удалось сохранить класс обучения');
        }
        if (activeClassData && Array.isArray(activeClassData.students)) {
            const stu = activeClassData.students.find(x => Number(x.id) === Number(studentId));
            if (stu) stu.schoolGrade = data.schoolGrade || '';
        }
        if (currentDossierUser && Number(currentDossierUser.id) === Number(studentId)) {
            currentDossierUser.schoolGrade = data.schoolGrade || '';
        }
        return data.schoolGrade || '';
    }

    // Open Class Detail View
    async function openClassDetail(classId) {
        activeClassId = classId;
        try {
            const tzOffset = encodeURIComponent(new Date().getTimezoneOffset());
            const res = await fetch(`/api/teacher/classes/${classId}?tzOffset=${tzOffset}`, { cache: 'no-store' });
            const data = await res.json();
            if (!data.success) throw new Error(data.error);

            const c = data.class;
            activeClassData = c;
            const tariff = getCurrentTariff();
            const stuCount = Array.isArray(c.students) ? c.students.length : (c.studentCount || 0);
            const descBase = c.description || 'Учебный класс';
            document.getElementById('single-class-title').textContent = c.name;
            document.getElementById('single-class-desc').textContent = (!tariff.isUnlimited && tariff.maxStudentsPerClass)
                ? `${descBase} · Учеников: ${stuCount} / ${tariff.maxStudentsPerClass}`
                : descBase;
            const addBtn = document.getElementById('btn-add-student-to-open-class');
            if (addBtn) {
                const atStuLimit = !tariff.isUnlimited && tariff.maxStudentsPerClass && stuCount >= tariff.maxStudentsPerClass;
                addBtn.classList.toggle('btn-limit-reached', Boolean(atStuLimit));
                addBtn.title = atStuLimit
                    ? `Достигнут лимит базового тарифа (${tariff.maxStudentsPerClass} учеников в классе).`
                    : '';
            }
            
            const tbody = document.getElementById('single-class-students-tbody');
            if (!c.students || !c.students.length) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="7" style="text-align:center; padding:2rem; color:var(--muted);">
                            В этом классе пока нет учеников. Нажмите «➕ Добавить ученика» выше.
                        </td>
                    </tr>
                `;
            } else {
                tbody.innerHTML = c.students.map(s => `
                    <tr>
                        <td>
                            <div class="user-cell">
                                <div class="avatar-circle">${escapeHtml((s.displayName || s.username || 'У')[0].toUpperCase())}</div>
                                <div class="user-names">
                                    <span class="user-disp-name">${escapeHtml(s.displayName || s.username)}</span>
                                    <span class="user-uname">@${escapeHtml(s.username)}</span>
                                </div>
                            </div>
                        </td>
                        <td>
                            <select class="form-select class-student-grade-select" data-user-id="${s.id}" aria-label="Класс обучения" style="width:auto; min-width:96px; padding:4px 8px; font-size:0.82rem; height:32px; border-radius:var(--r-sm);">
                                ${buildGradeOptionsHtml(s.schoolGrade)}
                            </select>
                        </td>
                        <td><strong style="color:var(--accent);">${s.userXP || 0} XP</strong></td>
                        <td><strong style="color:var(--accent-cyan);">${s.totalSolved || 0}</strong></td>
                        <td style="font-size:0.8rem; color:var(--muted);">${formatRelativeTime(s.lastLogin)}</td>
                        <td style="font-size:0.8rem; color:var(--muted);">${formatDate(s.joinedAt)}</td>
                        <td style="text-align: right;">
                            <button type="button" class="btn btn-secondary btn-sm btn-dossier" data-user-id="${s.id}">
                                📊 Досье
                            </button>
                            <button type="button" class="btn btn-danger-outline btn-sm btn-remove-student" data-user-id="${s.id}" data-name="${escapeHtml(s.displayName || s.username)}" title="Исключить из класса">
                                ✕
                            </button>
                        </td>
                    </tr>
                `).join('');

                tbody.querySelectorAll('.class-student-grade-select').forEach(sel => {
                    sel.addEventListener('change', async () => {
                        const uid = parseInt(sel.getAttribute('data-user-id'), 10);
                        const val = sel.value;
                        sel.disabled = true;
                        try {
                            const saved = await saveStudentSchoolGrade(uid, val);
                            if (typeof showToast === 'function') {
                                showToast(saved ? `Класс обучения сохранён: ${formatSchoolGradeLabel(saved)}` : 'Класс обучения очищен');
                            }
                        } catch (err) {
                            alert(err.message);
                        } finally {
                            sel.disabled = false;
                        }
                    });
                });
                tbody.querySelectorAll('.btn-dossier').forEach(btn => {
                    btn.addEventListener('click', () => openStudentDossier(parseInt(btn.getAttribute('data-user-id'))));
                });
                tbody.querySelectorAll('.btn-remove-student').forEach(btn => {
                    btn.addEventListener('click', () => removeStudentFromClass(parseInt(btn.getAttribute('data-user-id')), btn.getAttribute('data-name')));
                });
            }

            document.getElementById('classes-list-view').classList.add('hidden');
            document.getElementById('single-class-view').classList.remove('hidden');
        } catch(err) {
            alert('Не удалось открыть класс: ' + err.message);
        }
    }

    function buildClassReceiptHtml(cls) {
        const students = Array.isArray(cls.students) ? cls.students : [];
        const nowStr = new Date().toLocaleDateString('ru-RU', { day: '2-digit', month: 'long', year: 'numeric' });
        let totalPassed = 0;
        let totalPaid = 0;
        let totalDebt = 0;

        const rowsHtml = students.length
            ? students.map((s, idx) => {
                const name = s.displayName || s.username || `Ученик #${s.id}`;
                const grade = s.schoolGrade ? String(s.schoolGrade) : '—';
                const passed = Number(s.passedLessons || 0);
                const paid = Number(s.paidLessons || 0);
                const price = Number(s.lessonPrice ?? 700);
                const debt = Number(s.debtAmount || 0);
                totalPassed += passed;
                totalPaid += paid;
                totalDebt += debt;
                return `
                    <tr>
                        <td class="col-num">${idx + 1}</td>
                        <td class="col-name">${escapeHtml(name)}</td>
                        <td class="col-center">${escapeHtml(grade)}</td>
                        <td class="col-center">${passed}</td>
                        <td class="col-center">${paid}</td>
                        <td class="col-right">${price.toLocaleString('ru-RU')} ₽</td>
                        <td class="col-right ${debt > 0 ? 'debt-pos' : 'debt-zero'}">${debt.toLocaleString('ru-RU')} ₽</td>
                    </tr>
                `;
            }).join('')
            : `<tr><td colspan="7" style="text-align:center; padding:24px; color:#64748b;">В классе пока нет учеников</td></tr>`;

        return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <title>Квитанция · ${escapeHtml(cls.name || 'Класс')}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #19273c; background: #f8fafc; padding: 28px;
    }
    .sheet {
      max-width: 960px; margin: 0 auto; background: #ffffff;
      border: 1px solid #cbd5e1; border-radius: 12px; padding: 28px 32px;
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.06);
    }
    .toolbar {
      display: flex; justify-content: flex-end; gap: 10px; margin-bottom: 18px;
    }
    .print-btn {
      padding: 9px 18px; border-radius: 8px; border: none; cursor: pointer;
      background: #263f61; color: #ffffff; font-size: 13.5px; font-weight: 700;
    }
    .print-btn:hover { background: #19273c; }
    .doc-head {
      display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap;
      gap: 12px; border-bottom: 2px solid #263f61; padding-bottom: 14px; margin-bottom: 20px;
    }
    .doc-brand { font-size: 12px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: #b7464e; margin-bottom: 4px; }
    .doc-title { font-size: 22px; font-weight: 800; color: #19273c; }
    .doc-meta { font-size: 13px; color: #475569; text-align: right; }
    table { width: 100%; border-collapse: collapse; font-size: 13.5px; }
    th, td { border: 1px solid #cbd5e1; padding: 10px 12px; }
    th {
      background: #f1f5f9; color: #19273c; font-weight: 700; text-align: left; font-size: 12.5px;
    }
    th.col-center, td.col-center { text-align: center; }
    th.col-right, td.col-right { text-align: right; font-variant-numeric: tabular-nums; }
    td.col-num { width: 38px; text-align: center; color: #64748b; }
    td.col-name { font-weight: 600; }
    .debt-pos { color: #b91c1c; font-weight: 800; }
    .debt-zero { color: #15803d; font-weight: 700; }
    tfoot td {
      background: #f8fafc; font-weight: 800; color: #19273c; border-top: 2px solid #263f61;
    }
    .doc-foot {
      margin-top: 18px; display: flex; justify-content: space-between; flex-wrap: wrap;
      gap: 12px; font-size: 12px; color: #64748b;
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      .sheet { border: none; box-shadow: none; padding: 0; max-width: 100%; }
      .toolbar { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="toolbar">
      <button type="button" class="print-btn" onclick="window.print()">🖨️ Распечатать / Сохранить в PDF</button>
    </div>
    <div class="doc-head">
      <div>
        <div class="doc-brand">НЕШкола · Ведомость и квитанция</div>
        <h1 class="doc-title">Класс: ${escapeHtml(cls.name || 'Без названия')}</h1>
      </div>
      <div class="doc-meta">
        <div>Дата формирования: <strong>${escapeHtml(nowStr)}</strong></div>
        <div>Учеников в списке: <strong>${students.length}</strong></div>
      </div>
    </div>
    <table>
      <thead>
        <tr>
          <th class="col-center">№</th>
          <th>Имя</th>
          <th class="col-center">Класс обучения</th>
          <th class="col-center">Кол-во пройденных занятий</th>
          <th class="col-center">Кол-во оплаченных занятий</th>
          <th class="col-right">Стоимость занятия</th>
          <th class="col-right">Задолженность</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
      ${students.length ? `
      <tfoot>
        <tr>
          <td colspan="3">Итого по классу</td>
          <td class="col-center">${totalPassed}</td>
          <td class="col-center">${totalPaid}</td>
          <td class="col-right">—</td>
          <td class="col-right ${totalDebt > 0 ? 'debt-pos' : 'debt-zero'}">${totalDebt.toLocaleString('ru-RU')} ₽</td>
        </tr>
      </tfoot>` : ''}
    </table>
    <div class="doc-foot">
      <span>Сформировано в учительской панели НЕШкола</span>
      <span>Подпись преподавателя: _______________________</span>
    </div>
  </div>
</body>
</html>`;
    }

    async function printActiveClassReceipt() {
        if (!activeClassId) return;
        const btn = document.getElementById('btn-print-class-receipt');
        if (btn) btn.disabled = true;
        try {
            const tzOffset = encodeURIComponent(new Date().getTimezoneOffset());
            const res = await fetch(`/api/teacher/classes/${activeClassId}?tzOffset=${tzOffset}`, { cache: 'no-store' });
            const data = await res.json();
            if (!res.ok || !data.success) throw new Error(data.error || 'Не удалось загрузить данные класса');
            const cls = data.class;
            activeClassData = cls;
            const html = buildClassReceiptHtml(cls);

            const win = window.open('', '_blank');
            if (win) {
                win.document.open();
                win.document.write(html);
                win.document.close();
                win.focus();
                setTimeout(() => {
                    try { win.print(); } catch (_) {}
                }, 250);
            } else {
                const iframe = document.createElement('iframe');
                iframe.style.position = 'fixed';
                iframe.style.right = '0';
                iframe.style.bottom = '0';
                iframe.style.width = '0';
                iframe.style.height = '0';
                iframe.style.border = '0';
                document.body.appendChild(iframe);
                const idoc = iframe.contentWindow.document;
                idoc.open();
                idoc.write(html);
                idoc.close();
                setTimeout(() => {
                    iframe.contentWindow.focus();
                    iframe.contentWindow.print();
                    setTimeout(() => iframe.remove(), 1000);
                }, 250);
            }
        } catch (err) {
            alert('Не удалось сформировать квитанцию: ' + err.message);
        } finally {
            if (btn) btn.disabled = false;
        }
    }

    document.getElementById('btn-print-class-receipt')?.addEventListener('click', printActiveClassReceipt);

    document.getElementById('btn-back-to-classes')?.addEventListener('click', () => {
        document.getElementById('single-class-view').classList.add('hidden');
        document.getElementById('classes-list-view').classList.remove('hidden');
        activeClassId = null;
        loadClasses();
    });

    document.getElementById('btn-add-student-to-open-class')?.addEventListener('click', () => {
        if (activeClassId) openAddStudentModal(activeClassId);
    });

    document.getElementById('btn-delete-current-class')?.addEventListener('click', () => {
        if (activeClassId) deleteClass(activeClassId);
    });

    // Create Class Modal & Form
    const modalCreateClass = document.getElementById('modal-create-class');
    document.getElementById('open-create-class-modal-btn')?.addEventListener('click', () => {
        const tariff = getCurrentTariff();
        if (!tariff.isUnlimited && tariff.maxClasses && currentClasses.length >= tariff.maxClasses) {
            alert(`На базовом тарифе можно создать не более ${tariff.maxClasses} классов. Для перехода на полный тариф обратитесь к администратору.`);
            return;
        }
        document.getElementById('input-class-name').value = '';
        document.getElementById('input-class-desc').value = '';
        modalCreateClass.showModal();
    });

    document.getElementById('form-create-class')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('input-class-name').value.trim();
        const description = document.getElementById('input-class-desc').value.trim();
        try {
            const res = await fetch('/api/teacher/classes', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, description })
            });
            const d = await res.json();
            if (!res.ok) throw new Error(d.error);
            modalCreateClass.close();
            await loadClasses();
            // Open newly created class immediately
            if (d.class && d.class.id) {
                openClassDetail(d.class.id);
            }
        } catch(err) {
            alert('Ошибка создания класса: ' + err.message);
        }
    });

    async function deleteClass(classId) {
        if (!confirm('Вы уверены, что хотите удалить этот класс? Ученики останутся в системе.')) return;
        try {
            const res = await fetch(`/api/teacher/classes/${classId}`, { method: 'DELETE' });
            const d = await res.json();
            if (!res.ok) throw new Error(d.error);
            if (activeClassId === classId) {
                document.getElementById('btn-back-to-classes').click();
            } else {
                loadClasses();
            }
        } catch(err) {
            alert('Ошибка при удалении: ' + err.message);
        }
    }

    // --- Add Student Modal Logic ---
    const modalAddStudent = document.getElementById('modal-add-student');
    let targetAddClassId = null;

    async function openAddStudentModal(classId) {
        const cls = currentClasses.find(c => c.id === classId);
        const tariff = getCurrentTariff();
        const curCount = (activeClassData && activeClassData.id === classId && Array.isArray(activeClassData.students))
            ? activeClassData.students.length
            : (cls ? Number(cls.studentCount || 0) : 0);
        if (!tariff.isUnlimited && tariff.maxStudentsPerClass && curCount >= tariff.maxStudentsPerClass) {
            alert(`На базовом тарифе в одном классе может быть не более ${tariff.maxStudentsPerClass} учеников. Для перехода на полный тариф обратитесь к администратору.`);
            return;
        }
        targetAddClassId = classId;
        const title = document.getElementById('modal-add-student-title');
        if (title && cls) title.textContent = `Добавить ученика в «${cls.name}»`;

        modalAddStudent.showModal();
        loadAddStudentCandidates('');
    }

    async function loadAddStudentCandidates(search) {
        const list = document.getElementById('add-student-candidates-list');
        list.innerHTML = '<div style="padding:1rem; text-align:center; color:var(--muted);">Загрузка учеников...</div>';
        try {
            const res = await fetch(`/api/teacher/users?role=student&q=${encodeURIComponent(search)}`, { cache: 'no-store' });
            const d = await res.json();
            if (!d.success) return;

            const users = (d.users || []).filter(u => (u.role || 'student') === 'student');
            if (!users.length) {
                list.innerHTML = '<div style="padding:1.5rem; text-align:center; color:var(--muted);">Ученики не найдены.</div>';
                return;
            }

            list.innerHTML = users.map(u => {
                const isInThisClass = u.classes && u.classes.some(c => c.classId === targetAddClassId);
                return `
                    <div style="display:flex; align-items:center; justify-content:space-between; padding:8px 10px; border-bottom:1px solid var(--line);">
                        <div class="user-cell">
                            <div class="avatar-circle" style="width:32px; height:32px; font-size:0.85rem;">
                                ${escapeHtml((u.displayName || u.username)[0].toUpperCase())}
                            </div>
                            <div class="user-names">
                                <span class="user-disp-name">${escapeHtml(u.displayName || u.username)}</span>
                                <span class="user-uname">@${escapeHtml(u.username)} · XP: ${u.userXP}</span>
                            </div>
                        </div>
                        ${isInThisClass ? `
                            <span class="badge badge-success">Уже в классе</span>
                        ` : `
                            <button type="button" class="btn btn-emerald btn-sm btn-do-add" data-user-id="${u.id}">
                                ➕ Добавить
                            </button>
                        `}
                    </div>
                `;
            }).join('');

            list.querySelectorAll('.btn-do-add').forEach(btn => {
                btn.addEventListener('click', async () => {
                    const uid = parseInt(btn.getAttribute('data-user-id'));
                    btn.disabled = true;
                    btn.textContent = 'Добавление...';
                    try {
                        const addRes = await fetch(`/api/teacher/classes/${targetAddClassId}/students`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ studentId: uid })
                        });
                        const addData = await addRes.json();
                        if (!addRes.ok) throw new Error(addData.error);
                        
                        modalAddStudent.close();
                        if (activeClassId === targetAddClassId) {
                            openClassDetail(targetAddClassId);
                        }
                        loadClasses();
                    } catch(e) {
                        alert('Ошибка добавления: ' + e.message);
                        btn.disabled = false;
                        btn.textContent = '➕ Добавить';
                    }
                });
            });
        } catch(e) {
            list.innerHTML = '<div style="color:var(--danger); padding:1rem;">Ошибка загрузки.</div>';
        }
    }

    document.getElementById('add-student-search-input')?.addEventListener('input', (e) => {
        loadAddStudentCandidates(e.target.value);
    });

    async function removeStudentFromClass(studentId, name) {
        if (!confirm(`Исключить ученика ${name} из этого класса?`)) return;
        try {
            const res = await fetch(`/api/teacher/classes/${activeClassId}/students/${studentId}`, { method: 'DELETE' });
            const d = await res.json();
            if (!res.ok) throw new Error(d.error);
            openClassDetail(activeClassId);
        } catch(err) {
            alert('Ошибка: ' + err.message);
        }
    }

    // --- All Users Table Logic & Rich Filters ---
    let currentUsersFilter = '';
    let usersCurrentPage = 1;
    const USERS_PAGE_SIZE = 20;

    function renderPaginationBar(containerId, totalItems, currentPage, pageSize, onPageChange) {
        const bar = document.getElementById(containerId);
        if (!bar) return;

        const totalPages = Math.ceil(totalItems / pageSize);
        if (totalItems <= pageSize || totalPages <= 1) {
            bar.innerHTML = '';
            bar.classList.add('hidden');
            return;
        }

        const safePage = Math.min(Math.max(1, currentPage), totalPages);
        const startIdx = (safePage - 1) * pageSize + 1;
        const endIdx = Math.min(totalItems, safePage * pageSize);

        const pages = [];
        for (let p = 1; p <= totalPages; p++) {
            if (p === 1 || p === totalPages || Math.abs(p - safePage) <= 1) {
                pages.push(p);
            } else if (pages[pages.length - 1] !== '...') {
                pages.push('...');
            }
        }

        bar.classList.remove('hidden');
        bar.innerHTML = `
            <div>Показано <strong>${startIdx}–${endIdx}</strong> из <strong>${totalItems}</strong></div>
            <div class="pagination-controls">
                <button type="button" class="btn btn-secondary btn-sm" data-page="${safePage - 1}" ${safePage <= 1 ? 'disabled' : ''}>← Назад</button>
                ${pages.map(p => p === '...'
                    ? '<span style="padding:0 4px;">…</span>'
                    : `<button type="button" class="btn ${p === safePage ? 'btn-emerald' : 'btn-secondary'} btn-sm" data-page="${p}">${p}</button>`
                ).join('')}
                <button type="button" class="btn btn-secondary btn-sm" data-page="${safePage + 1}" ${safePage >= totalPages ? 'disabled' : ''}>Вперёд →</button>
            </div>
        `;

        bar.querySelectorAll('button[data-page]').forEach(btn => {
            btn.addEventListener('click', () => {
                const targetPage = parseInt(btn.getAttribute('data-page'), 10);
                if (!isNaN(targetPage) && targetPage >= 1 && targetPage <= totalPages && targetPage !== safePage) {
                    onPageChange(targetPage);
                }
            });
        });
    }

    function updateUsersClassFilterOptions() {
        const optgroup = document.getElementById('users-filter-classes-group');
        if (!optgroup) return;
        if (!currentClasses || !currentClasses.length) {
            optgroup.innerHTML = '<option value="" disabled>(Нет созданных классов)</option>';
            return;
        }
        optgroup.innerHTML = currentClasses.map(c => `<option value="class_${c.id}">${escapeHtml(c.name)}</option>`).join('');
    }

    function applyUsersFiltersAndRender(resetPage = true) {
        if (resetPage) usersCurrentPage = 1;
        const totalEl = document.getElementById('users-count-total');
        const currEl = document.getElementById('users-count-current');
        if (totalEl) totalEl.textContent = allUsersCache.length;

        let list = [...allUsersCache];

        // 1. Search filter (name, username, ID)
        const searchInput = document.getElementById('users-search-input');
        const q = searchInput ? searchInput.value.trim().toLowerCase() : '';
        if (q) {
            list = list.filter(u => {
                const disp = (u.displayName || '').toLowerCase();
                const uname = (u.username || '').toLowerCase();
                const uid = String(u.id);
                return disp.includes(q) || uname.includes(q) || uid === q || ('#' + uid) === q;
            });
        }

        // 2. Role filter
        if (currentUsersFilter) {
            list = list.filter(u => (u.role || 'student') === currentUsersFilter);
        }

        // 3. Class enrollment filter
        const classFilter = document.getElementById('users-filter-class')?.value || '';
        if (classFilter === 'my_students') {
            list = list.filter(u => Boolean(u.isInMyClass));
        } else if (classFilter === 'no_class') {
            list = list.filter(u => !u.classes || u.classes.length === 0);
        } else if (classFilter.startsWith('class_')) {
            const targetClassId = parseInt(classFilter.replace('class_', ''), 10);
            list = list.filter(u => u.classes && u.classes.some(c => c.classId === targetClassId));
        }

        // 4. Activity filter
        const actFilter = document.getElementById('users-filter-activity')?.value || '';
        if (actFilter) {
            const now = Date.now();
            const ms7Days = 7 * 24 * 60 * 60 * 1000;
            const ms30Days = 30 * 24 * 60 * 60 * 1000;

            list = list.filter(u => {
                if (!u.lastLogin) {
                    return actFilter === 'inactive';
                }
                const t = new Date(u.lastLogin.replace(' ', 'T')).getTime();
                if (isNaN(t)) {
                    return actFilter === 'inactive';
                }
                const diff = now - t;
                if (actFilter === 'active_7') return diff <= ms7Days;
                if (actFilter === 'active_30') return diff <= ms30Days;
                if (actFilter === 'inactive') return diff > ms30Days;
                return true;
            });
        }

        // 5. Sort order
        const sortVal = document.getElementById('users-sort-select')?.value || 'xp_desc';
        list.sort((a, b) => {
            if (sortVal === 'xp_desc') {
                return (b.userXP || 0) - (a.userXP || 0) || (b.id - a.id);
            }
            if (sortVal === 'xp_asc') {
                return (a.userXP || 0) - (b.userXP || 0) || (a.id - b.id);
            }
            if (sortVal === 'solved_desc') {
                return (b.totalSolved || 0) - (a.totalSolved || 0) || (b.id - a.id);
            }
            if (sortVal === 'name_asc') {
                const nameA = a.displayName || a.username || '';
                const nameB = b.displayName || b.username || '';
                return nameA.localeCompare(nameB, 'ru');
            }
            if (sortVal === 'name_desc') {
                const nameA = a.displayName || a.username || '';
                const nameB = b.displayName || b.username || '';
                return nameB.localeCompare(nameA, 'ru');
            }
            if (sortVal === 'last_active') {
                const timeA = a.lastLogin ? new Date(a.lastLogin.replace(' ', 'T')).getTime() : 0;
                const timeB = b.lastLogin ? new Date(b.lastLogin.replace(' ', 'T')).getTime() : 0;
                return timeB - timeA || (b.id - a.id);
            }
            if (sortVal === 'newest') {
                return b.id - a.id;
            }
            return 0;
        });

        if (currEl) currEl.textContent = list.length;
        renderUsersTable(list);
    }

    async function loadAllUsers() {
        const tbody = document.getElementById('all-users-tbody');
        if (!tbody) return;

        updateUsersClassFilterOptions();
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:2rem; color:var(--muted);">Загрузка пользователей...</td></tr>';
        try {
            const res = await fetch('/api/teacher/users', { cache: 'no-store' });
            const d = await res.json();
            if (!d.success) return;

            allUsersCache = d.users || [];
            applyUsersFiltersAndRender();
        } catch(err) {
            tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:2rem; color:var(--danger);">Ошибка загрузки.</td></tr>';
        }
    }

    function renderUsersTable(users) {
        const tbody = document.getElementById('all-users-tbody');
        if (!tbody) return;

        if (!users.length) {
            tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:2rem; color:var(--muted);">Пользователи не найдены.</td></tr>';
            renderPaginationBar('users-pagination-bar', 0, 1, USERS_PAGE_SIZE, () => {});
            return;
        }

        const totalPages = Math.max(1, Math.ceil(users.length / USERS_PAGE_SIZE));
        if (usersCurrentPage > totalPages) usersCurrentPage = totalPages;
        const startIdx = (usersCurrentPage - 1) * USERS_PAGE_SIZE;
        const pageUsers = users.slice(startIdx, startIdx + USERS_PAGE_SIZE);

        tbody.innerHTML = pageUsers.map(u => {
            const role = u.role || 'student';
            const roleBadgeClass = role === 'admin' ? 'badge-admin' : (role === 'teacher' ? 'badge-teacher' : (role === 'parent' ? 'badge-parent' : 'badge-student'));
            const roleLabel = role === 'admin' ? 'Админ' : (role === 'teacher' ? 'Учитель' : (role === 'parent' ? 'Родитель' : 'Ученик'));
            const classesNames = u.classes && u.classes.length ? u.classes.map(c => escapeHtml(c.className)).join(', ') : '—';
            const isSelf = currentTeacher && currentTeacher.id === u.id;
            const isParent = role === 'parent';
            const isAdminViewer = Boolean(currentTeacher && currentTeacher.role === 'admin');
            const isTeacherRow = role === 'teacher';
            const teacherTier = u.teacherTier || 'basic';
            const tierBadgeHtml = isTeacherRow
                ? (teacherTier === 'full'
                    ? '<span class="badge badge-tier-full" title="Полный тариф: без ограничений">⭐ Полный</span>'
                    : '<span class="badge badge-tier-basic" title="Базовый тариф: до 2 классов и до 5 учеников в классе">Базовый 2×5</span>')
                : '';

            return `
                <tr id="user-row-${u.id}">
                    <td>
                        <div class="user-cell">
                            <div class="avatar-circle">${escapeHtml((u.displayName || u.username)[0].toUpperCase())}</div>
                            <div class="user-names">
                                <span class="user-disp-name">${escapeHtml(u.displayName || u.username)}</span>
                                <span class="user-uname">@${escapeHtml(u.username)}</span>
                            </div>
                        </div>
                    </td>
                    <td>
                        <span class="role-cell-stack">
                            <span class="badge ${roleBadgeClass}">${roleLabel}</span>
                            ${tierBadgeHtml}
                        </span>
                    </td>
                    <td><strong style="color:var(--accent);">${u.userXP || 0} XP</strong></td>
                    <td><strong style="color:var(--accent-cyan);">${u.totalSolved || 0}</strong></td>
                    <td style="font-size:0.8rem; color:var(--muted); max-width:180px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${classesNames}">
                        ${classesNames}
                    </td>
                    <td style="font-size:0.8rem; color:var(--muted);">${formatRelativeTime(u.lastLogin)}</td>
                    <td style="text-align: right; white-space: nowrap;">
                        ${isParent ? '' : `
                        <button type="button" class="btn btn-secondary btn-sm btn-dossier" data-user-id="${u.id}">
                            📊 Досье
                        </button>
                        `}
                        ${role === 'student' ? `
                        <button type="button" class="btn btn-emerald btn-sm btn-add-user-to-class" data-user-id="${u.id}" data-name="${escapeHtml(u.displayName || u.username)}" data-uname="${escapeHtml(u.username)}">
                            ➕ В класс
                        </button>
                        ` : ''}
                        ${(isAdminViewer && isTeacherRow) ? `
                        <button type="button" class="btn btn-sm ${teacherTier === 'full' ? 'btn-secondary' : 'btn-tier-upgrade'} btn-toggle-tier" data-user-id="${u.id}" data-next-tier="${teacherTier === 'full' ? 'basic' : 'full'}" data-name="${escapeHtml(u.displayName || u.username)}" title="${teacherTier === 'full' ? 'Понизить до базового тарифа' : 'Повысить до полного тарифа'}">
                            ${teacherTier === 'full' ? '↩ Базовый' : '⭐ Полный'}
                        </button>
                        ` : ''}
                        ${isAdminViewer ? `
                        <button type="button" class="btn btn-secondary btn-sm btn-toggle-role" data-user-id="${u.id}" data-role="${role}" title="Сменить роль">
                            👑
                        </button>
                        ` : ''}
                        ${isSelf ? '' : `
                        <button type="button" class="btn btn-danger-outline btn-sm btn-delete-user" data-user-id="${u.id}" data-name="${escapeHtml(u.displayName || u.username)}" data-uname="${escapeHtml(u.username)}" title="Удалить пользователя">
                            🗑️
                        </button>
                        `}
                    </td>
                </tr>
            `;
        }).join('');

        renderPaginationBar('users-pagination-bar', users.length, usersCurrentPage, USERS_PAGE_SIZE, (nextPage) => {
            usersCurrentPage = nextPage;
            renderUsersTable(users);
        });

        tbody.querySelectorAll('.btn-dossier').forEach(b => {
            b.addEventListener('click', () => openStudentDossier(parseInt(b.getAttribute('data-user-id'))));
        });
        tbody.querySelectorAll('.btn-add-user-to-class').forEach(b => {
            b.addEventListener('click', () => {
                const uid = parseInt(b.getAttribute('data-user-id'));
                const name = b.getAttribute('data-name');
                const uname = b.getAttribute('data-uname');
                openQuickEnrollModal(uid, name, uname);
            });
        });
        tbody.querySelectorAll('.btn-toggle-role').forEach(b => {
            b.addEventListener('click', () => toggleUserRole(parseInt(b.getAttribute('data-user-id')), b.getAttribute('data-role')));
        });
        tbody.querySelectorAll('.btn-toggle-tier').forEach(b => {
            b.addEventListener('click', () => {
                const uid = parseInt(b.getAttribute('data-user-id'), 10);
                const nextTier = b.getAttribute('data-next-tier') || 'full';
                const name = b.getAttribute('data-name') || '';
                toggleUserTeacherTier(uid, nextTier, name);
            });
        });
        tbody.querySelectorAll('.btn-delete-user').forEach(b => {
            b.addEventListener('click', async () => {
                const uid = parseInt(b.getAttribute('data-user-id'), 10);
                const name = b.getAttribute('data-name');
                const uname = b.getAttribute('data-uname');

                if (!confirm(`Вы действительно хотите удалить пользователя "${name}" (@${uname}) и всю его историю решений?`)) {
                    return;
                }

                try {
                    const res = await fetch(`/api/teacher/users/${uid}`, { method: 'DELETE' });
                    const data = await res.json();
                    if (data.success) {
                        showToast(`Пользователь ${name} успешно удалён`);
                        loadAllUsers();
                        loadClasses();
                    } else {
                        alert(data.error || 'Ошибка при удалении пользователя');
                    }
                } catch(e) {
                    alert('Ошибка сети при удалении пользователя');
                }
            });
        });
    }

    document.getElementById('users-search-input')?.addEventListener('input', () => applyUsersFiltersAndRender());
    document.getElementById('users-filter-class')?.addEventListener('change', () => applyUsersFiltersAndRender());
    document.getElementById('users-filter-activity')?.addEventListener('change', () => applyUsersFiltersAndRender());
    document.getElementById('users-sort-select')?.addEventListener('change', () => applyUsersFiltersAndRender());

    document.querySelectorAll('.filter-role-btn').forEach(b => {
        b.addEventListener('click', () => {
            document.querySelectorAll('.filter-role-btn').forEach(btn => btn.classList.remove('active'));
            b.classList.add('active');
            currentUsersFilter = b.getAttribute('data-role') || '';
            applyUsersFiltersAndRender();
        });
    });

    // --- Admin One-Time Teacher Invites ---
    let adminInvitesBound = false;

    async function copyInviteUrl(url) {
        try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(url);
            } else {
                const ta = document.createElement('textarea');
                ta.value = url;
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                ta.remove();
            }
            showToast('Ссылка скопирована в буфер обмена');
        } catch (e) {
            prompt('Скопируйте ссылку приглашения:', url);
        }
    }

    function bindAdminInvitesEvents() {
        if (adminInvitesBound) return;
        adminInvitesBound = true;

        document.getElementById('btn-refresh-invites')?.addEventListener('click', () => loadAdminInvites());

        document.getElementById('btn-copy-created-invite')?.addEventListener('click', () => {
            const url = document.getElementById('invite-created-url')?.value || '';
            if (url) copyInviteUrl(url);
        });

        document.getElementById('form-create-invite')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!currentTeacher || currentTeacher.role !== 'admin') return;
            const btn = document.getElementById('btn-create-invite');
            const tier = document.getElementById('invite-tier-select')?.value || 'basic';
            const expiresRaw = document.getElementById('invite-expires-select')?.value || '7';
            const note = (document.getElementById('invite-note-input')?.value || '').trim();
            if (btn) {
                btn.disabled = true;
                btn.textContent = 'Создание…';
            }
            try {
                const res = await fetch('/api/admin/teacher-invites', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        tier,
                        expiresDays: expiresRaw === 'never' ? null : parseInt(expiresRaw, 10),
                        note
                    })
                });
                const d = await safeParseJsonResponse(res);
                if (!res.ok || !d.success) throw new Error(d.error || 'Не удалось создать ссылку');

                const createdBox = document.getElementById('invite-created-box');
                const createdInput = document.getElementById('invite-created-url');
                if (createdInput && d.invite && d.invite.inviteUrl) {
                    createdInput.value = d.invite.inviteUrl;
                    createdBox?.classList.remove('hidden');
                }
                const noteEl = document.getElementById('invite-note-input');
                if (noteEl) noteEl.value = '';
                showToast('Инвайт-ссылка создана');
                loadAdminInvites();
            } catch (err) {
                alert('Ошибка создания инвайт-ссылки: ' + err.message);
            } finally {
                if (btn) {
                    btn.disabled = false;
                    btn.textContent = '➕ Создать ссылку';
                }
            }
        });
    }

    async function loadAdminInvites() {
        if (!currentTeacher || currentTeacher.role !== 'admin') return;
        bindAdminInvitesEvents();
        const tbody = document.getElementById('admin-invites-tbody');
        if (!tbody) return;
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:var(--muted); padding:1rem;">Загрузка ссылок…</td></tr>';
        try {
            const res = await fetch('/api/admin/teacher-invites', { cache: 'no-store' });
            const d = await safeParseJsonResponse(res);
            if (!res.ok || !d.success) throw new Error(d.error || 'Ошибка загрузки');
            renderAdminInvitesTable(d.invites || []);
        } catch (err) {
            tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--danger); padding:1rem;">${escapeHtml(err.message || 'Ошибка загрузки')}</td></tr>`;
        }
    }

    function renderAdminInvitesTable(invites) {
        const tbody = document.getElementById('admin-invites-tbody');
        if (!tbody) return;
        if (!invites.length) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:var(--muted); padding:1rem;">Инвайт-ссылки пока не создавались.</td></tr>';
            return;
        }
        const statusMap = {
            active: { label: 'Активна', cls: 'invite-status-active' },
            used: { label: 'Использована', cls: 'invite-status-used' },
            expired: { label: 'Истекла', cls: 'invite-status-expired' },
            revoked: { label: 'Отозвана', cls: 'invite-status-revoked' }
        };
        tbody.innerHTML = invites.map(inv => {
            const st = statusMap[inv.status] || statusMap.active;
            const tierBadge = inv.tier === 'full'
                ? '<span class="badge badge-tier-full">⭐ Полный</span>'
                : '<span class="badge badge-tier-basic">Базовый 2×5</span>';
            const expText = inv.expiresAt ? formatDate(inv.expiresAt) : 'Без срока';
            const usedText = inv.usedByUsername
                ? `${escapeHtml(inv.usedByName || inv.usedByUsername)} (@${escapeHtml(inv.usedByUsername)})`
                : '—';
            const actionsHtml = inv.status === 'active'
                ? `
                    <button type="button" class="btn btn-secondary btn-sm btn-copy-invite" data-url="${escapeHtml(inv.inviteUrl)}">📋</button>
                    <button type="button" class="btn btn-danger-outline btn-sm btn-revoke-invite" data-id="${inv.id}">Отозвать</button>
                `
                : '<span style="color:var(--muted); font-size:0.8rem;">—</span>';
            return `
                <tr>
                    <td>${tierBadge}</td>
                    <td><span class="badge ${st.cls}">${st.label}</span></td>
                    <td style="font-size:0.84rem; color:var(--muted);">${escapeHtml(inv.note || '—')}</td>
                    <td style="font-size:0.82rem; color:var(--muted); white-space:nowrap;">${escapeHtml(expText)}</td>
                    <td style="font-size:0.82rem; color:var(--muted);">${usedText}</td>
                    <td style="text-align:right; white-space:nowrap;">${actionsHtml}</td>
                </tr>
            `;
        }).join('');

        tbody.querySelectorAll('.btn-copy-invite').forEach(b => {
            b.addEventListener('click', () => copyInviteUrl(b.getAttribute('data-url') || ''));
        });
        tbody.querySelectorAll('.btn-revoke-invite').forEach(b => {
            b.addEventListener('click', async () => {
                const id = parseInt(b.getAttribute('data-id'), 10);
                if (!confirm('Отозвать эту инвайт-ссылку? После отзыва ею нельзя будет воспользоваться.')) return;
                try {
                    const res = await fetch(`/api/admin/teacher-invites/${id}`, { method: 'DELETE' });
                    const d = await safeParseJsonResponse(res);
                    if (!res.ok || !d.success) throw new Error(d.error || 'Не удалось отозвать');
                    showToast('Инвайт-ссылка отозвана');
                    loadAdminInvites();
                } catch (err) {
                    alert('Ошибка: ' + err.message);
                }
            });
        });
    }

    document.getElementById('btn-refresh-users')?.addEventListener('click', () => {
        loadAllUsers();
    });

    document.getElementById('btn-refresh-single-class')?.addEventListener('click', () => {
        if (activeClassId) openClassDetail(activeClassId);
    });

    // Auto-refresh when tab is focused or periodically
    window.addEventListener('focus', () => {
        if (currentTab === 'users') {
            loadAllUsers();
        } else if (currentTab === 'classes' && activeClassId) {
            openClassDetail(activeClassId);
        }
    });

    setInterval(() => {
        if (document.hidden) return;
        if (currentTab === 'users') {
            loadAllUsers();
        } else if (currentTab === 'classes' && activeClassId) {
            openClassDetail(activeClassId);
        }
    }, 30000);

    document.getElementById('btn-reset-users-filters')?.addEventListener('click', () => {
        const sInput = document.getElementById('users-search-input');
        if (sInput) sInput.value = '';

        document.querySelectorAll('.filter-role-btn').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-role') === '');
        });
        currentUsersFilter = '';

        const classSelect = document.getElementById('users-filter-class');
        if (classSelect) classSelect.value = '';

        const actSelect = document.getElementById('users-filter-activity');
        if (actSelect) actSelect.value = '';

        const sortSelect = document.getElementById('users-sort-select');
        if (sortSelect) sortSelect.value = 'xp_desc';

        applyUsersFiltersAndRender();
    });

    // --- Modal Quick Enroll Logic ---
    const modalQuickEnroll = document.getElementById('modal-quick-enroll');
    let quickEnrollTargetStudent = null;

    async function openQuickEnrollModal(studentId, studentName, studentUname) {
        quickEnrollTargetStudent = { id: studentId, name: studentName, uname: studentUname };

        document.getElementById('quick-enroll-name').textContent = studentName;
        document.getElementById('quick-enroll-sub').textContent = `@${studentUname} · ID: #${studentId}`;
        document.getElementById('quick-enroll-avatar').textContent = (studentName || studentUname || 'У')[0].toUpperCase();

        const feedback = document.getElementById('quick-enroll-feedback');
        feedback.className = 'hidden';
        feedback.textContent = '';
        feedback.style.display = 'none';

        const container = document.getElementById('quick-enroll-content');
        container.innerHTML = '<div style="text-align:center; padding:24px; color:var(--muted);">Загрузка доступных классов...</div>';

        if (modalQuickEnroll && typeof modalQuickEnroll.showModal === 'function') {
            modalQuickEnroll.showModal();
        }

        try {
            const res = await fetch('/api/teacher/classes', { cache: 'no-store' });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Ошибка загрузки классов');
            currentClasses = data.classes || [];
            renderQuickEnrollClassesList();
        } catch(e) {
            container.innerHTML = `
                <div style="padding:16px; text-align:center;">
                    <div style="color:var(--accent-red); margin-bottom:8px;">Не удалось загрузить классы</div>
                    <button type="button" class="btn btn-secondary btn-sm" id="btn-retry-classes">Повторить</button>
                </div>
            `;
            document.getElementById('btn-retry-classes')?.addEventListener('click', () => {
                openQuickEnrollModal(studentId, studentName, studentUname);
            });
        }
    }

    function renderQuickEnrollClassesList() {
        const container = document.getElementById('quick-enroll-content');
        if (!container || !quickEnrollTargetStudent) return;

        if (!currentClasses.length) {
            container.innerHTML = `
                <div style="text-align:center; padding:12px 6px;">
                    <div style="font-size:2.2rem; margin-bottom:8px;">🏫</div>
                    <div style="font-weight:700; font-size:1rem; margin-bottom:6px;">У вас пока нет созданных классов</div>
                    <p style="font-size:0.82rem; color:var(--muted); margin-bottom:14px; line-height:1.4;">
                        Введите название нового класса, и <strong>${escapeHtml(quickEnrollTargetStudent.name)}</strong> будет сразу зачислен в него:
                    </p>
                    <form id="quick-create-class-form" style="display:flex; flex-direction:column; gap:10px;">
                        <input type="text" id="quick-new-class-input" class="gate-input" style="text-align:left;" placeholder="Например: 9-А Математика" required maxlength="60">
                        <button type="submit" class="btn btn-emerald" id="quick-new-class-submit">
                            ➕ Создать класс и зачислить
                        </button>
                    </form>
                </div>
            `;
            document.getElementById('quick-create-class-form')?.addEventListener('submit', async (e) => {
                e.preventDefault();
                const inp = document.getElementById('quick-new-class-input');
                const name = (inp?.value || '').trim();
                if (!name) return;
                await createClassAndEnroll(name, quickEnrollTargetStudent.id, quickEnrollTargetStudent.name);
            });
            return;
        }

        const tariff = getCurrentTariff();
        const studentLimitSuffix = (!tariff.isUnlimited && tariff.maxStudentsPerClass)
            ? ` / ${tariff.maxStudentsPerClass}`
            : '';

        container.innerHTML = `
            <div style="font-size:0.82rem; color:var(--muted); margin-bottom:10px;">
                Выберите класс для зачисления ученика:
            </div>
            <div style="display:flex; flex-direction:column; gap:8px; max-height:260px; overflow-y:auto; padding-right:4px;" id="quick-classes-list">
                ${currentClasses.map(c => `
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; padding:10px 12px; border:1px solid var(--line); border-radius:var(--r); background:rgba(255,255,255,0.02);">
                        <div style="min-width:0; flex:1;">
                            <div style="font-weight:700; font-size:0.9rem; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                                ${escapeHtml(c.name)}
                            </div>
                            <div style="font-size:0.75rem; color:var(--muted);">
                                Учеников: ${c.studentCount || 0}${studentLimitSuffix} ${c.description ? '· ' + escapeHtml(c.description) : ''}
                            </div>
                        </div>
                        <button type="button" class="btn btn-emerald btn-sm btn-enroll-action" data-class-id="${c.id}" data-class-name="${escapeHtml(c.name)}">
                            Зачислить
                        </button>
                    </div>
                `).join('')}
            </div>
            <div style="margin-top:14px; padding-top:12px; border-top:1px solid var(--line); display:flex; justify-content:space-between; align-items:center;">
                <button type="button" class="btn btn-secondary btn-sm" id="btn-show-inline-create">+ Создать новый класс</button>
                <button type="button" class="btn btn-secondary btn-sm" data-close-modal="modal-quick-enroll">Закрыть</button>
            </div>
            <div id="box-inline-create-class" class="hidden" style="margin-top:12px; padding:12px; background:rgba(255,255,255,0.02); border:1px dashed var(--line); border-radius:var(--r);">
                <form id="form-inline-create" style="display:flex; gap:8px;">
                    <input type="text" id="input-inline-class-name" class="gate-input" style="text-align:left; flex:1;" placeholder="Название нового класса..." required maxlength="60">
                    <button type="submit" class="btn btn-emerald btn-sm" style="white-space:nowrap;">Создать</button>
                </form>
            </div>
        `;

        container.querySelectorAll('.btn-enroll-action').forEach(btn => {
            btn.addEventListener('click', async () => {
                const classId = parseInt(btn.getAttribute('data-class-id'));
                const className = btn.getAttribute('data-class-name');
                await doEnrollStudent(classId, className, quickEnrollTargetStudent.id, quickEnrollTargetStudent.name, btn);
            });
        });

        const btnToggle = document.getElementById('btn-show-inline-create');
        const boxInline = document.getElementById('box-inline-create-class');
        if (btnToggle && boxInline) {
            btnToggle.addEventListener('click', () => {
                boxInline.classList.toggle('hidden');
                if (!boxInline.classList.contains('hidden')) {
                    document.getElementById('input-inline-class-name')?.focus();
                }
            });
        }

        document.getElementById('form-inline-create')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const inp = document.getElementById('input-inline-class-name');
            const name = (inp?.value || '').trim();
            if (!name) return;
            await createClassAndEnroll(name, quickEnrollTargetStudent.id, quickEnrollTargetStudent.name);
        });
    }

    async function doEnrollStudent(classId, className, studentId, studentName, triggerBtn) {
        const feedback = document.getElementById('quick-enroll-feedback');
        if (triggerBtn) {
            triggerBtn.disabled = true;
            triggerBtn.textContent = '...';
        }

        try {
            const res = await fetch(`/api/teacher/classes/${classId}/students`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ studentId })
            });
            const d = await res.json();
            if (!res.ok) throw new Error(d.error || 'Ошибка добавления');

            feedback.className = 'badge-correct';
            feedback.style.display = 'block';
            feedback.textContent = `✓ Ученик ${studentName} успешно зачислен в класс «${className}»!`;

            loadAllUsers();
            loadClasses();

            setTimeout(() => {
                modalQuickEnroll?.close();
            }, 1100);
        } catch(err) {
            feedback.className = 'badge-wrong';
            feedback.style.display = 'block';
            feedback.textContent = 'Ошибка: ' + err.message;
            if (triggerBtn) {
                triggerBtn.disabled = false;
                triggerBtn.textContent = 'Зачислить';
            }
        }
    }

    async function createClassAndEnroll(className, studentId, studentName) {
        const feedback = document.getElementById('quick-enroll-feedback');
        try {
            const createRes = await fetch('/api/teacher/classes', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: className })
            });
            const createData = await createRes.json();
            if (!createRes.ok) throw new Error(createData.error || 'Ошибка создания класса');

            const newClassId = createData.class.id;
            await doEnrollStudent(newClassId, className, studentId, studentName, null);
        } catch(err) {
            feedback.className = 'badge-wrong';
            feedback.style.display = 'block';
            feedback.textContent = 'Ошибка: ' + err.message;
        }
    }

    async function toggleUserTeacherTier(userId, nextTier, displayName) {
        if (!currentTeacher || currentTeacher.role !== 'admin') {
            alert('Изменять тариф учителя может только администратор.');
            return;
        }
        const label = displayName ? ` «${displayName}»` : '';
        const msg = nextTier === 'full'
            ? `Повысить учителя${label} до полного тарифа (без ограничений по классам и ученикам)?`
            : `Понизить учителя${label} до базового тарифа (до 2 классов и до 5 учеников в классе)?`;
        if (!confirm(msg)) return;

        try {
            const res = await fetch(`/api/admin/users/${userId}/tier`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ tier: nextTier })
            });
            const d = await safeParseJsonResponse(res);
            if (!res.ok || !d.success) throw new Error(d.error || 'Не удалось изменить тариф');
            showToast(nextTier === 'full' ? `Учитель${label} переведён на полный тариф` : `Учитель${label} переведён на базовый тариф`);
            loadAllUsers();
        } catch(e) {
            alert('Ошибка изменения тарифа: ' + e.message);
        }
    }

    async function toggleUserRole(userId, curRole) {
        if (!currentTeacher || currentTeacher.role !== 'admin') {
            alert('Назначать роли может только администратор.');
            return;
        }
        const nextRole = curRole === 'teacher' ? 'student' : 'teacher';
        const msg = nextRole === 'teacher'
            ? 'Назначить этого пользователя учителем? Он получит доступ к панели учителя.'
            : 'Вернуть пользователю роль ученика?';
        if (!confirm(msg)) return;

        try {
            const res = await fetch(`/api/teacher/users/${userId}/role`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ role: nextRole })
            });
            const d = await res.json();
            if (!res.ok) throw new Error(d.error);
            loadAllUsers();
        } catch(e) {
            alert('Ошибка изменения роли: ' + e.message);
        }
    }

    // --- Student Dossier Modal Logic ---
    const dossierModal = document.getElementById('student-dossier-modal');
    window.openStudentDossier = openStudentDossier;

    let currentDossierStudentId = null;
    let currentDossierUser = null;
    let currentDossierHasParent = false;
    let currentDossierParents = [];
    let currentDossierBilling = null;
    let currentDossierRecurringSchedule = null;
    let currentDossierMonthlyReport = null;
    let dossierReportControlsBound = false;

    function renderDossierMonthlyReport(report) {
        currentDossierMonthlyReport = report || null;
        const monthSel = document.getElementById('dossier-report-month-select');
        const statusPill = document.getElementById('dossier-report-status-pill');
        const gateBox = document.getElementById('dossier-report-gate-box');
        const gateText = document.getElementById('dossier-report-gate-text');
        const gateFill = document.getElementById('dossier-report-gate-fill');
        const readyBox = document.getElementById('dossier-report-ready-box');
        const previewEl = document.getElementById('dossier-report-preview');
        const commentInp = document.getElementById('dossier-report-comment');
        const copyBtn = document.getElementById('dossier-btn-copy-parent-report');

        if (!report) {
            if (gateBox) gateBox.classList.add('hidden');
            if (readyBox) readyBox.classList.add('hidden');
            return;
        }

        if (monthSel) {
            const months = Array.isArray(report.availableMonths) ? report.availableMonths : [];
            monthSel.innerHTML = months.map(m => {
                const badge = m.eligible ? '✓ отчёт готов' : `${m.lessonsPassed}/4 ур.`;
                return `<option value="${escapeHtml(m.month)}" ${m.month === report.month ? 'selected' : ''}>${escapeHtml(m.label)} (${badge})</option>`;
            }).join('');
        }

        const passed = Number(report.lessonsPassed || 0);
        const minReq = Number(report.minLessonsRequired || 4);

        if (!report.eligible) {
            if (statusPill) {
                statusPill.textContent = `⏳ ${passed} / ${minReq} зан.`;
                statusPill.style.background = 'rgba(245, 158, 11, 0.16)';
                statusPill.style.color = 'var(--accent-gold, #fbbf24)';
            }
            if (gateBox) gateBox.classList.remove('hidden');
            if (readyBox) readyBox.classList.add('hidden');
            if (gateText) {
                gateText.textContent = report.reason || `Для формирования ежемесячного отчёта за ${report.monthLabel} должно пройти не менее ${minReq} занятий (сейчас ${passed} из ${minReq}).`;
            }
            if (gateFill) {
                gateFill.style.width = `${Math.min(100, Math.round((passed / minReq) * 100))}%`;
            }
            if (copyBtn) copyBtn.disabled = true;
            return;
        }

        if (statusPill) {
            statusPill.textContent = `✓ Готов (${passed} зан.)`;
            statusPill.style.background = 'rgba(16, 185, 129, 0.16)';
            statusPill.style.color = 'var(--accent-emerald, #10b981)';
        }
        if (gateBox) gateBox.classList.add('hidden');
        if (readyBox) readyBox.classList.remove('hidden');
        if (copyBtn) copyBtn.disabled = false;

        const updatePreviewText = () => {
            if (!previewEl) return;
            const baseText = report.formattedText || '';
            const extra = (commentInp ? commentInp.value : '').trim();
            previewEl.textContent = extra
                ? `${baseText}\n\n💬 Комментарий преподавателя: ${extra}`
                : baseText;
        };
        updatePreviewText();

        if (commentInp) {
            commentInp.oninput = updatePreviewText;
        }
    }

    async function loadDossierMonthlyReport(studentId, monthStr = null) {
        if (!studentId) return;
        if (!dossierReportControlsBound) {
            dossierReportControlsBound = true;

            document.getElementById('dossier-btn-scroll-report')?.addEventListener('click', () => {
                document.getElementById('dossier-monthly-report-block')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            });

            document.getElementById('dossier-report-month-select')?.addEventListener('change', (e) => {
                if (currentDossierStudentId) {
                    loadDossierMonthlyReport(currentDossierStudentId, e.target.value);
                }
            });

            document.getElementById('dossier-btn-copy-parent-report')?.addEventListener('click', async () => {
                const previewEl = document.getElementById('dossier-report-preview');
                const text = previewEl ? previewEl.textContent : '';
                if (!text || !currentDossierMonthlyReport || !currentDossierMonthlyReport.eligible) return;
                try {
                    await navigator.clipboard.writeText(text);
                    if (typeof showToast === 'function') {
                        showToast('✓ Ежемесячный отчёт для родителя скопирован');
                    }
                } catch (err) {
                    alert('Не удалось скопировать в буфер обмена');
                }
            });
        }

        try {
            const tzOff = new Date().getTimezoneOffset();
            let url = `/api/teacher/students/${studentId}/monthly-report?tzOffset=${encodeURIComponent(tzOff)}`;
            if (monthStr) url += `&month=${encodeURIComponent(monthStr)}`;
            const res = await fetch(url, { cache: 'no-store' });
            const d = await res.json();
            if (res.ok && d && d.success && d.report) {
                renderDossierMonthlyReport(d.report);
            }
        } catch (err) {
            console.error('Failed to load monthly report:', err);
        }
    }

    function renderDossierIdentity(u) {
        if (!u) return;
        const effectiveName = u.displayName || u.username;
        const origName = u.originalDisplayName || u.username;
        const customName = u.teacherCustomName || '';

        const nameEl = document.getElementById('dossier-name');
        const subEl = document.getElementById('dossier-sub');
        const avatarEl = document.getElementById('dossier-avatar');
        const hintEl = document.getElementById('dossier-original-name-hint');
        const displayRow = document.getElementById('dossier-name-display-row');
        const editRow = document.getElementById('dossier-name-edit-row');
        const resetBtn = document.getElementById('btn-dossier-reset-name');

        if (nameEl) nameEl.textContent = effectiveName;
        if (subEl) subEl.textContent = `@${u.username} · ID: #${u.id} · Рамка: ${u.avatarFrame || 'Орбита'}`;
        if (avatarEl) avatarEl.textContent = (effectiveName || 'У')[0].toUpperCase();

        if (hintEl) {
            if (customName && customName !== origName) {
                hintEl.textContent = `В профиле ученика: ${origName} (видно только вам)`;
                hintEl.classList.remove('hidden');
            } else {
                hintEl.textContent = '';
                hintEl.classList.add('hidden');
            }
        }
        if (resetBtn) {
            resetBtn.classList.toggle('hidden', !customName);
        }
        if (editRow) editRow.classList.add('hidden');
        if (displayRow) displayRow.classList.remove('hidden');
    }

    async function saveDossierStudentName(rawName) {
        if (!currentDossierStudentId || !currentDossierUser) return;
        const saveBtn = document.getElementById('btn-dossier-save-name');
        const resetBtn = document.getElementById('btn-dossier-reset-name');
        const inputEl = document.getElementById('dossier-name-input');
        if (saveBtn) saveBtn.disabled = true;
        if (resetBtn) resetBtn.disabled = true;

        try {
            const res = await fetch(`/api/teacher/students/${currentDossierStudentId}/display-name`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ displayName: rawName })
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.error || 'Не удалось сохранить имя');
            }

            currentDossierUser.displayName = data.displayName;
            currentDossierUser.originalDisplayName = data.originalDisplayName;
            currentDossierUser.teacherCustomName = data.teacherCustomName || '';
            renderDossierIdentity(currentDossierUser);

            // Обновляем кеш пользователей и открытый класс, если нужно
            if (Array.isArray(allUsersCache) && allUsersCache.length) {
                const cached = allUsersCache.find(item => item.id === currentDossierStudentId);
                if (cached) {
                    cached.displayName = data.displayName;
                    cached.originalDisplayName = data.originalDisplayName;
                    cached.teacherCustomName = data.teacherCustomName || '';
                    applyUsersFiltersAndRender();
                }
            }
            const singleClassView = document.getElementById('single-class-view');
            if (activeClassId && singleClassView && !singleClassView.classList.contains('hidden')) {
                openClassDetail(activeClassId);
            }

            if (typeof showToast === 'function') {
                showToast(data.teacherCustomName
                    ? '✓ Отображаемое имя обновлено (только для вас)'
                    : '✓ Возвращено имя из профиля ученика');
            }
        } catch (err) {
            alert('Ошибка при сохранении имени: ' + err.message);
        } finally {
            if (saveBtn) saveBtn.disabled = false;
            if (resetBtn) resetBtn.disabled = false;
            if (inputEl) inputEl.disabled = false;
        }
    }

    function initDossierNameEditEvents() {
        const editBtn = document.getElementById('btn-dossier-edit-name');
        const saveBtn = document.getElementById('btn-dossier-save-name');
        const resetBtn = document.getElementById('btn-dossier-reset-name');
        const cancelBtn = document.getElementById('btn-dossier-cancel-name');
        const displayRow = document.getElementById('dossier-name-display-row');
        const editRow = document.getElementById('dossier-name-edit-row');
        const inputEl = document.getElementById('dossier-name-input');

        if (!editBtn || editBtn.dataset.bound === '1') return;
        editBtn.dataset.bound = '1';

        editBtn.addEventListener('click', () => {
            if (!currentDossierUser || !editRow || !displayRow || !inputEl) return;
            displayRow.classList.add('hidden');
            editRow.classList.remove('hidden');
            inputEl.value = currentDossierUser.teacherCustomName || currentDossierUser.displayName || '';
            inputEl.focus();
            inputEl.select();
        });

        if (cancelBtn) {
            cancelBtn.addEventListener('click', () => {
                if (editRow) editRow.classList.add('hidden');
                if (displayRow) displayRow.classList.remove('hidden');
            });
        }

        if (saveBtn && inputEl) {
            saveBtn.addEventListener('click', () => saveDossierStudentName(inputEl.value));
        }

        if (resetBtn) {
            resetBtn.addEventListener('click', () => saveDossierStudentName(''));
        }

        if (inputEl) {
            inputEl.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    saveDossierStudentName(inputEl.value);
                } else if (e.key === 'Escape') {
                    e.preventDefault();
                    if (editRow) editRow.classList.add('hidden');
                    if (displayRow) displayRow.classList.remove('hidden');
                }
            });
        }
    }
    let billingEventsInitialized = false;

    function setupDossierBilling(studentId, billing) {
        currentDossierStudentId = studentId;
        const b = billing || {};
        currentDossierBilling = b;
        currentDossierHasParent = Boolean(b.hasParent);
        currentDossierParents = Array.isArray(b.parents) ? b.parents : [];

        const priceInput = document.getElementById('dossier-billing-price-input');
        const paidInput = document.getElementById('dossier-billing-paid-input');
        const passedInput = document.getElementById('dossier-billing-passed-input');
        const payerToggle = document.getElementById('dossier-payer-toggle');
        const tumblerLabel = document.getElementById('dossier-tumbler-label');
        const optStudent = document.getElementById('dossier-payer-label-student');
        const optParent = document.getElementById('dossier-payer-label-parent');

        if (priceInput) priceInput.value = b.lessonPrice != null ? b.lessonPrice : 700;
        if (paidInput) paidInput.value = b.paidLessons != null ? b.paidLessons : 0;
        if (passedInput) passedInput.value = b.passedLessons != null ? b.passedLessons : 0;

        const currentPayer = (currentDossierHasParent && b.payer === 'parent') ? 'parent' : 'student';

        if (payerToggle) {
            payerToggle.disabled = !currentDossierHasParent;
            payerToggle.checked = (currentPayer === 'parent');
        }

        if (tumblerLabel) {
            if (currentDossierHasParent) {
                tumblerLabel.classList.remove('disabled');
                tumblerLabel.title = "Кто производит оплату: Ребёнок (слева) / Родитель (справа)";
            } else {
                tumblerLabel.classList.add('disabled');
                tumblerLabel.title = "Родитель не зарегистрирован. Оплата закреплена за ребёнком.";
            }
        }

        if (optParent) {
            optParent.classList.toggle('disabled', !currentDossierHasParent);
        }

        updateDossierPayerUI(currentPayer, currentDossierHasParent, currentDossierParents);
        recalcDossierBillingUI();
        initDossierBillingEvents();
    }

    function updateDossierPayerUI(payer, hasParent, parents) {
        const optStudent = document.getElementById('dossier-payer-label-student');
        const optParent = document.getElementById('dossier-payer-label-parent');
        const hint = document.getElementById('dossier-payer-hint');

        if (optStudent) {
            optStudent.classList.toggle('active', payer === 'student');
        }
        if (optParent) {
            optParent.classList.toggle('active', payer === 'parent');
        }

        if (hint) {
            if (!hasParent) {
                hint.innerHTML = '<span class="payer-hint-warn">🔒 Родитель не зарегистрирован (прикрепление по коду отсутствует). Оплата закреплена за ребёнком.</span>';
            } else {
                const names = Array.isArray(parents) && parents.length > 0
                    ? parents.map(p => p.displayName || p.username).join(', ')
                    : 'Зарегистрирован';
                hint.innerHTML = `<span class="payer-hint-success">✓ Прикреплён родитель: <strong>${escapeHtml(names)}</strong></span>`;
            }
        }
    }

    function recalcDossierBillingUI() {
        const priceInput = document.getElementById('dossier-billing-price-input');
        const paidInput = document.getElementById('dossier-billing-paid-input');
        const passedInput = document.getElementById('dossier-billing-passed-input');

        const passed = Math.max(0, parseInt(passedInput ? passedInput.value : 0, 10) || 0);
        const paid = Math.max(0, parseInt(paidInput ? paidInput.value : 0, 10) || 0);
        const price = Math.max(0, parseInt(priceInput ? priceInput.value : 700, 10) || 0);

        const unpaid = Math.max(0, passed - paid);
        const debt = unpaid * price;
        const prepaid = Math.max(0, paid - passed);
        const prepaidSum = prepaid * price;
        const paidSum = paid * price;

        const passedVal = document.getElementById('dossier-billing-passed-val');
        const paidVal = document.getElementById('dossier-billing-paid-val');
        const paidSub = document.getElementById('dossier-billing-paid-sub');
        const unpaidVal = document.getElementById('dossier-billing-unpaid-val');
        const unpaidSub = document.getElementById('dossier-billing-unpaid-sub');
        const badge = document.getElementById('dossier-billing-badge');
        const unpaidBox = document.getElementById('dossier-billing-unpaid-box');

        if (passedVal) passedVal.textContent = passed;
        if (paidVal) paidVal.textContent = paid;
        if (paidSub) paidSub.textContent = `${paidSum.toLocaleString('ru-RU')} ₽`;
        if (unpaidVal) unpaidVal.textContent = unpaid;

        if (badge && unpaidSub) {
            if (unpaid > 0) {
                unpaidSub.textContent = `Долг: ${debt.toLocaleString('ru-RU')} ₽`;
                unpaidSub.style.color = 'var(--danger)';
                badge.className = 'dossier-billing-badge status-debt';
                badge.innerHTML = `⚠️ Не оплачено: <strong>${unpaid} ур. (${debt.toLocaleString('ru-RU')} ₽)</strong>`;
                if (unpaidBox) unpaidBox.style.borderColor = 'rgba(239, 68, 68, 0.45)';
            } else if (prepaid > 0) {
                unpaidSub.textContent = 'Оплачено полностью';
                unpaidSub.style.color = 'var(--accent-emerald)';
                badge.className = 'dossier-billing-badge status-prepaid';
                badge.innerHTML = `✨ Аванс: <strong>+${prepaid} ур. (+${prepaidSum.toLocaleString('ru-RU')} ₽)</strong>`;
                if (unpaidBox) unpaidBox.style.borderColor = 'rgba(44, 230, 214, 0.35)';
            } else {
                unpaidSub.textContent = 'Все уроки оплачены';
                unpaidSub.style.color = 'var(--accent-emerald)';
                badge.className = 'dossier-billing-badge status-ok';
                badge.innerHTML = '✅ Все уроки оплачены';
                if (unpaidBox) unpaidBox.style.borderColor = 'rgba(16, 185, 129, 0.35)';
            }
        }
    }

    async function saveDossierBilling(showToastMsg = true) {
        if (!currentDossierStudentId) return;
        const priceInput = document.getElementById('dossier-billing-price-input');
        const paidInput = document.getElementById('dossier-billing-paid-input');
        const passedInput = document.getElementById('dossier-billing-passed-input');
        const saveBtn = document.getElementById('dossier-billing-btn-save');

        const price = Math.max(0, parseInt(priceInput ? priceInput.value : 700, 10) || 700);
        const paid = Math.max(0, parseInt(paidInput ? paidInput.value : 0, 10) || 0);
        const passed = Math.max(0, parseInt(passedInput ? passedInput.value : 0, 10) || 0);
        const payerToggle = document.getElementById('dossier-payer-toggle');
        const payer = (payerToggle && payerToggle.checked && !payerToggle.disabled) ? 'parent' : 'student';

        if (saveBtn) {
            saveBtn.disabled = true;
            saveBtn.textContent = 'Сохранение...';
        }

        try {
            const res = await fetch(`/api/teacher/students/${currentDossierStudentId}/billing`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    lessonPrice: price,
                    paidLessons: paid,
                    passedLessons: passed,
                    payer: payer,
                    tzOffset: new Date().getTimezoneOffset()
                })
            });
            const d = await res.json();
            if (d.success) {
                if (showToastMsg && typeof showToast === 'function') {
                    const payerText = payer === 'parent' ? 'Родитель' : 'Ребёнок';
                    showToast(`✓ Данные об оплате сохранены! (Плательщик: ${payerText}, Оплачено: ${paid}, Цена: ${price} ₽)`);
                }
                if (saveBtn) {
                    saveBtn.textContent = '✓ Сохранено';
                    saveBtn.classList.remove('btn-emerald');
                    saveBtn.classList.add('btn-secondary');
                    setTimeout(() => {
                        saveBtn.disabled = false;
                        saveBtn.textContent = '💾 Сохранить';
                        saveBtn.classList.add('btn-emerald');
                        saveBtn.classList.remove('btn-secondary');
                    }, 1400);
                }
                // Refresh schedule timeline if visible to sync payment badges
                if (typeof loadSchedule === 'function') {
                    loadSchedule();
                }
            } else {
                alert(d.error || 'Ошибка сохранения данных об оплате');
                if (saveBtn) {
                    saveBtn.disabled = false;
                    saveBtn.textContent = '💾 Сохранить';
                }
            }
        } catch(err) {
            alert('Сетевая ошибка при сохранении: ' + err.message);
            if (saveBtn) {
                saveBtn.disabled = false;
                saveBtn.textContent = '💾 Сохранить';
            }
        }
    }

    function initDossierBillingEvents() {
        if (billingEventsInitialized) return;
        billingEventsInitialized = true;

        const priceInput = document.getElementById('dossier-billing-price-input');
        const paidInput = document.getElementById('dossier-billing-paid-input');
        const passedInput = document.getElementById('dossier-billing-passed-input');
        const payerToggle = document.getElementById('dossier-payer-toggle');
        const optStudent = document.getElementById('dossier-payer-label-student');
        const optParent = document.getElementById('dossier-payer-label-parent');

        if (payerToggle) {
            payerToggle.addEventListener('change', () => {
                if (payerToggle.disabled) return;
                const payer = payerToggle.checked ? 'parent' : 'student';
                updateDossierPayerUI(payer, currentDossierHasParent, currentDossierParents);
                saveDossierBilling(false);
            });
        }

        if (optStudent) {
            optStudent.addEventListener('click', () => {
                if (payerToggle && !payerToggle.disabled && payerToggle.checked) {
                    payerToggle.checked = false;
                    payerToggle.dispatchEvent(new Event('change'));
                }
            });
        }

        if (optParent) {
            optParent.addEventListener('click', () => {
                if (payerToggle && !payerToggle.disabled && !payerToggle.checked) {
                    payerToggle.checked = true;
                    payerToggle.dispatchEvent(new Event('change'));
                }
            });
        }

        const paidMinus = document.getElementById('dossier-billing-paid-minus');
        const paidPlus = document.getElementById('dossier-billing-paid-plus');
        const passedMinus = document.getElementById('dossier-billing-passed-minus');
        const passedPlus = document.getElementById('dossier-billing-passed-plus');
        const syncBtn = document.getElementById('dossier-billing-btn-sync');
        const allPaidBtn = document.getElementById('dossier-billing-btn-all-paid');
        const saveBtn = document.getElementById('dossier-billing-btn-save');

        if (syncBtn) {
            syncBtn.addEventListener('click', async () => {
                if (!currentDossierStudentId) return;
                try {
                    syncBtn.disabled = true;
                    syncBtn.textContent = '⏳ Синхронизация...';

                    // Запрашиваем актуальные данные досье/биллинга с сервера
                    const res = await fetch(`/api/teacher/students/${currentDossierStudentId}/dossier?tzOffset=${encodeURIComponent(new Date().getTimezoneOffset())}`, { cache: 'no-store' });
                    const d = await res.json();
                    if (!res.ok || !d.success) throw new Error(d.error || 'Ошибка загрузки данных');

                    const billing = (d.dossier && d.dossier.billing) ? d.dossier.billing : {};
                    currentDossierBilling = billing;

                    // Берём данные именно из расписания (schedulePassedCount и schedulePaidCount)
                    const schedPassed = billing.schedulePassedCount != null ? billing.schedulePassedCount : (billing.passedLessons || 0);
                    const schedPaid = billing.schedulePaidCount != null ? billing.schedulePaidCount : (billing.paidLessons || 0);

                    if (passedInput) passedInput.value = schedPassed;
                    if (paidInput) paidInput.value = schedPaid;

                    recalcDossierBillingUI();
                    await saveDossierBilling(false);

                    if (typeof showToast === 'function') {
                        showToast(`✓ Синхронизировано с расписанием: проведено ${schedPassed}, оплачено ${schedPaid}`);
                    }
                } catch(err) {
                    alert('Не удалось синхронизировать с расписанием: ' + err.message);
                } finally {
                    syncBtn.disabled = false;
                    syncBtn.textContent = '🔄 Синхронизировать с расписанием';
                }
            });
        }

        if (priceInput) {
            priceInput.addEventListener('input', recalcDossierBillingUI);
            priceInput.addEventListener('change', () => saveDossierBilling(false));
        }
        if (paidInput) {
            paidInput.addEventListener('input', recalcDossierBillingUI);
            paidInput.addEventListener('change', () => saveDossierBilling(false));
        }
        if (passedInput) {
            passedInput.addEventListener('input', recalcDossierBillingUI);
            passedInput.addEventListener('change', () => saveDossierBilling(false));
        }

        if (paidMinus) {
            paidMinus.addEventListener('click', () => {
                if (paidInput) {
                    paidInput.value = Math.max(0, (parseInt(paidInput.value, 10) || 0) - 1);
                    recalcDossierBillingUI();
                    saveDossierBilling(false);
                }
            });
        }
        if (paidPlus) {
            paidPlus.addEventListener('click', () => {
                if (paidInput) {
                    paidInput.value = (parseInt(paidInput.value, 10) || 0) + 1;
                    recalcDossierBillingUI();
                    saveDossierBilling(false);
                }
            });
        }

        if (passedMinus) {
            passedMinus.addEventListener('click', () => {
                if (passedInput) {
                    passedInput.value = Math.max(0, (parseInt(passedInput.value, 10) || 0) - 1);
                    recalcDossierBillingUI();
                    saveDossierBilling(false);
                }
            });
        }
        if (passedPlus) {
            passedPlus.addEventListener('click', () => {
                if (passedInput) {
                    passedInput.value = (parseInt(passedInput.value, 10) || 0) + 1;
                    recalcDossierBillingUI();
                    saveDossierBilling(false);
                }
            });
        }

        if (allPaidBtn) {
            allPaidBtn.addEventListener('click', () => {
                const passed = parseInt(passedInput ? passedInput.value : 0, 10) || 0;
                if (paidInput) {
                    paidInput.value = passed;
                    recalcDossierBillingUI();
                    saveDossierBilling(true);
                }
            });
        }

        if (saveBtn) {
            saveBtn.addEventListener('click', () => saveDossierBilling(true));
        }
    }

    async function openStudentDossier(studentId) {
        try {
            const res = await fetch(`/api/teacher/students/${studentId}/dossier?tzOffset=${encodeURIComponent(new Date().getTimezoneOffset())}`, { cache: 'no-store' });
            const d = await res.json();
            if (!res.ok || !d.success) throw new Error(d.error || 'Не удалось открыть досье');

            const dossier = d.dossier;
            const u = dossier.user;
            const stats = dossier.stats;

            currentDossierStudentId = u.id;
            currentDossierUser = u;
            currentDossierRecurringSchedule = dossier.recurringSchedule || null;
            renderDossierIdentity(u);
            initDossierNameEditEvents();
            const reportCommentInp = document.getElementById('dossier-report-comment');
            if (reportCommentInp) reportCommentInp.value = '';
            loadDossierMonthlyReport(u.id);

            const dossierGradeSel = document.getElementById('dossier-school-grade');
            if (dossierGradeSel) {
                dossierGradeSel.value = u.schoolGrade || '';
                dossierGradeSel.onchange = async () => {
                    if (!currentDossierStudentId) return;
                    const prevVal = u.schoolGrade || '';
                    dossierGradeSel.disabled = true;
                    try {
                        const saved = await saveStudentSchoolGrade(currentDossierStudentId, dossierGradeSel.value);
                        u.schoolGrade = saved;
                        if (activeClassId && currentTab === 'classes') {
                            openClassDetail(activeClassId);
                        }
                        if (typeof showToast === 'function') {
                            showToast(saved ? `Класс обучения сохранён: ${formatSchoolGradeLabel(saved)}` : 'Класс обучения очищен');
                        }
                    } catch (err) {
                        dossierGradeSel.value = prevVal;
                        alert(err.message);
                    } finally {
                        dossierGradeSel.disabled = false;
                    }
                };
            }

            // Отображение индивидуального кода ученика
            if (window.StudyTZ) {
                const tzSel = document.getElementById('dossier-tz-offset');
                if (tzSel) {
                    const currentStudentTz = u.tzOffsetMin !== undefined && u.tzOffsetMin !== null ? u.tzOffsetMin : '';
                    tzSel.innerHTML = window.StudyTZ.buildSelectOptionsHtml(currentStudentTz, true);
                    tzSel.onchange = async () => {
                        const rawVal = tzSel.value === '' ? null : Number(tzSel.value);
                        try {
                            const r = await fetch(`/api/teacher/students/${u.id}/timezone`, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                credentials: 'same-origin',
                                body: JSON.stringify({ tzOffsetMin: rawVal })
                            });
                            const d = await r.json().catch(() => ({}));
                            if (r.ok && d.success) {
                                u.tzOffsetMin = d.tzOffsetMin;
                                if (typeof showToast === 'function') {
                                    const lbl = d.tzOffsetMin !== null ? window.StudyTZ.formatShortLabel(d.tzOffsetMin) : 'авто';
                                    showToast(`Часовой пояс ученика обновлён: ${lbl}`);
                                }
                                if (typeof loadScheduleLessons === 'function') loadScheduleLessons();
                            }
                        } catch (e) {}
                    };
                }
            }
            const studentCode = u.parentCode || u.parent_code || '';
            const resetPwBtn = document.getElementById('dossier-btn-reset-password');
            if (resetPwBtn) {
                resetPwBtn.onclick = () => {
                    if (typeof window.openResetPasswordModal === 'function') {
                        window.openResetPasswordModal(u);
                    }
                };
            }
            const codeEl = document.getElementById('dossier-student-code');
            const codeRow = document.getElementById('dossier-code-row');
            const copyCodeBtn = document.getElementById('btn-copy-dossier-code');

            if (codeEl) {
                codeEl.textContent = studentCode || '—';
            }
            if (codeRow) {
                codeRow.style.display = studentCode ? 'flex' : 'none';
            }
            if (copyCodeBtn && studentCode) {
                copyCodeBtn.onclick = async () => {
                    try {
                        await navigator.clipboard.writeText(studentCode);
                        copyCodeBtn.textContent = '✓ Скопировано';
                        copyCodeBtn.classList.remove('btn-secondary');
                        copyCodeBtn.classList.add('btn-emerald');
                        setTimeout(() => {
                            copyCodeBtn.textContent = '📋 Копировать';
                            copyCodeBtn.classList.remove('btn-emerald');
                            copyCodeBtn.classList.add('btn-secondary');
                        }, 2000);
                        if (typeof showToast === 'function') {
                            showToast(`Код ученика ${studentCode} скопирован в буфер`);
                        }
                    } catch (e) {
                        prompt('Скопируйте код ученика:', studentCode);
                    }
                };
            }

            const dossierPlanBtn = document.getElementById('btn-dossier-methodical-plan') || document.getElementById('dossier-btn-plan');
            if (dossierPlanBtn) {
                dossierPlanBtn.onclick = () => {
                    if (window.MethodicalPlanManager) {
                        window.MethodicalPlanManager.openForStudent(u.id, u.displayName || u.username, u.schoolGrade || '');
                    } else if (window.MethodicalPlan) {
                        window.MethodicalPlan.open(u.id, u.displayName || u.username, u.schoolGrade || '');
                    }
                };
            }

            const dossierLinkPlanBtn = document.getElementById('dossier-btn-link-plan');
            if (dossierLinkPlanBtn) {
                dossierLinkPlanBtn.onclick = () => {
                    if (window.MethodicalPlanManager && window.MethodicalPlanManager.openAttachModal) {
                        window.MethodicalPlanManager.openAttachModal(u.id, u.displayName || u.username);
                    } else if (window.MethodicalPlan && window.MethodicalPlan.openAttachModal) {
                        window.MethodicalPlan.openAttachModal(u.id, u.displayName || u.username);
                    }
                };
            }

            const dossierRecurringBtn = document.getElementById('dossier-btn-recurring-schedule');
            if (dossierRecurringBtn) {
                dossierRecurringBtn.onclick = () => {
                    openRecurringScheduleModal(u, dossier.classes || [], currentDossierRecurringSchedule);
                };
            }

            document.getElementById('dossier-xp').textContent = `${u.userXP || 0} XP`;
            document.getElementById('dossier-accuracy').textContent = `${stats.accuracyPercent || 0}%`;
            document.getElementById('dossier-correct-count').textContent = stats.correctAttempts || 0;
            document.getElementById('dossier-attempts-count').textContent = stats.totalAttempts || 0;

            // Render Subject Breakdown
            const barsCont = document.getElementById('dossier-subjects-bars');
            if (stats.subjectBreakdown && stats.subjectBreakdown.length) {
                barsCont.innerHTML = stats.subjectBreakdown.map(sb => `
                    <div class="dossier-subject-row">
                        <div class="dossier-subject-meta">
                            <span class="dossier-subject-name">${escapeHtml(sb.subject)}: <strong>${sb.correct}/${sb.total} верно</strong></span>
                            <strong class="dossier-subject-pct">${sb.percent}%</strong>
                        </div>
                        <div class="dossier-subject-track">
                            <div class="dossier-subject-fill" style="width:${sb.percent}%;"></div>
                        </div>
                    </div>
                `).join('');
            } else {
                barsCont.innerHTML = '<div style="font-size:0.82rem; color:var(--muted);">Нет данных по предметам.</div>';
            }

            // Render Checkpoints Summary & History
            const cpSummaryEl = document.getElementById('dossier-checkpoints-summary');
            const cpTbody = document.getElementById('dossier-checkpoints-tbody');
            const cpList = Array.isArray(dossier.checkpoints) ? dossier.checkpoints : [];
            const cpSum = dossier.checkpointSummary || { total: cpList.length, completed: 0, passed: 0, failed: 0, pending: cpList.length, avgPercent: 0 };

            if (cpSummaryEl) {
                if (cpSum.total > 0) {
                    cpSummaryEl.innerHTML = `
                        <span class="badge" style="background:rgba(148,163,184,0.12); color:var(--ink);">Всего: ${cpSum.total}</span>
                        <span class="badge" style="background:rgba(16,185,129,0.15); color:var(--accent-emerald);">✓ Зачёт: ${cpSum.passed}</span>
                        <span class="badge" style="background:rgba(239,68,68,0.15); color:#ef4444;">✕ Незачёт: ${cpSum.failed}</span>
                        <span class="badge" style="background:rgba(245,158,11,0.15); color:var(--accent-gold);">Ср. балл: ${cpSum.avgPercent}%</span>
                    `;
                } else {
                    cpSummaryEl.innerHTML = '';
                }
            }

            if (cpTbody) {
                if (cpList.length > 0) {
                    cpTbody.innerHTML = cpList.map(cp => {
                        const isDone = (cp.status === 'checked' || cp.status === 'submitted');
                        const scoreCell = isDone
                            ? `<strong>${cp.score}/${cp.maxScore}</strong> (${cp.percent}%)`
                            : `<span style="color:var(--muted);">— / ${cp.maxScore}</span>`;
                        const gradeCell = (isDone && cp.grade != null)
                            ? `<span class="badge" style="font-weight:800; background:${cp.grade >= 4 ? 'rgba(16,185,129,0.15)' : (cp.grade === 3 ? 'rgba(245,158,11,0.15)' : 'rgba(239,68,68,0.15)')}; color:${cp.grade >= 4 ? 'var(--accent-emerald)' : (cp.grade === 3 ? 'var(--accent-gold)' : '#ef4444')};">${cp.grade}</span>`
                            : '—';
                        let stBadge = `<span class="badge badge-status status-pending">⏳ Не сдано</span>`;
                        if (isDone) {
                            stBadge = cp.passed
                                ? `<span class="badge badge-status status-checked">✓ Зачёт (≥${cp.passThreshold}%)</span>`
                                : `<span class="badge badge-wrong">✕ Незачёт (&lt;${cp.passThreshold}%)</span>`;
                        }
                        return `
                            <tr>
                                <td><a href="homework.html?id=${cp.id}&student_id=${u.id}" target="_blank" style="color:var(--ink); font-weight:700; text-decoration:none;">🏁 ${escapeHtml(cp.title)} ↗</a></td>
                                <td>${escapeHtml(cp.subject || '—')}</td>
                                <td>${scoreCell}</td>
                                <td>${gradeCell}</td>
                                <td style="text-align:right;">${stBadge}</td>
                            </tr>
                        `;
                    }).join('');
                } else {
                    cpTbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:var(--muted);">Нет назначенных контрольных точек</td></tr>';
                }
            }

            // Render Tasks Log (Журнал выполненных заданий)
            const tasksTbody = document.getElementById('dossier-tasks-tbody');
            if (dossier.recentTasks && dossier.recentTasks.length) {
                tasksTbody.innerHTML = dossier.recentTasks.map(t => {
                    const isCorr = !!t.correct;
                    const badge = isCorr
                        ? '<span class="badge badge-success">✅ Верно</span>'
                        : '<span class="badge badge-wrong">❌ Ошибка</span>';
                    const isHw = t.source === 'homework';
                    const typeBadge = isHw
                        ? '<span class="dossier-task-badge-hw">📚 Домашняя работа</span>'
                        : '';
                    const linkText = isHw ? 'К Д/З ↗' : 'Открыть ↗';
                    const link = t.taskId ? `<a href="${escapeHtml(t.taskId)}" target="_blank" class="dossier-task-link">${linkText}</a>` : '—';
                    return `
                        <tr>
                            <td class="dossier-task-time">${formatDateTime(t.timestamp)}</td>
                            <td class="dossier-task-subject">${escapeHtml(t.subject || '—')}</td>
                            <td class="dossier-task-skill">${typeBadge}<strong>${escapeHtml(t.skill || t.taskId || 'Задание')}</strong></td>
                            <td class="dossier-task-result">${badge}</td>
                            <td class="dossier-task-action">${link}</td>
                        </tr>
                    `;
                }).join('');
            } else {
                tasksTbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:1.5rem; color:var(--muted);">Ученик пока не решал задания в системе.</td></tr>';
            }



            // Подготовка и отображение блока учёта занятий и оплат
            setupDossierBilling(studentId, dossier.billing);

            dossierModal.showModal();
        } catch(err) {
            alert('Ошибка при открытии досье: ' + err.message);
        }
    }

    // Close modal utility (кнопки закрытия / «Отмена» — клик мимо карточки не закрывает окно)
    document.querySelectorAll('[data-close-modal]').forEach(b => {
        b.addEventListener('click', () => {
            const mid = b.getAttribute('data-close-modal');
            const m = document.getElementById(mid);
            if (m && m.open) m.close();
        });
    });


    // =========================================================================
    // RECURRING SCHEDULE (DOSSIER) & APPLY TEMPLATE (SCHEDULE)
    // =========================================================================
    const WEEKDAY_SHORT_LABELS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
    const modalRecurringSchedule = document.getElementById('modal-recurring-schedule');
    const formRecurringSchedule = document.getElementById('form-recurring-schedule');
    let recurringModalEventsBound = false;
    let recurringTargetStudentId = null;

    function initRecurringScheduleModalEvents() {
        if (recurringModalEventsBound) return;
        recurringModalEventsBound = true;

        const weekList = document.getElementById('recurring-week-list');
        if (weekList) {
            weekList.querySelectorAll('.recurring-day-row').forEach(row => {
                const cb = row.querySelector('.recurring-day-checkbox');
                const timeInp = row.querySelector('.recurring-day-time');
                if (!cb || !timeInp) return;

                cb.addEventListener('change', () => {
                    timeInp.disabled = !cb.checked;
                    row.classList.toggle('active', cb.checked);
                    if (cb.checked) {
                        timeInp.focus();
                    }
                });
            });
        }

        const clearBtn = document.getElementById('btn-clear-recurring-schedule');
        if (clearBtn) {
            clearBtn.addEventListener('click', async () => {
                if (!recurringTargetStudentId) return;
                clearBtn.disabled = true;
                try {
                    const res = await fetch(`/api/teacher/students/${recurringTargetStudentId}/recurring-schedule`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ slots: [] })
                    });
                    const data = await res.json();
                    if (!res.ok || !data.success) throw new Error(data.error || 'Не удалось очистить шаблон');
                    if (currentDossierStudentId === recurringTargetStudentId) {
                        currentDossierRecurringSchedule = null;
                    }
                    if (modalRecurringSchedule && modalRecurringSchedule.open) modalRecurringSchedule.close();
                    if (typeof showToast === 'function') showToast('Постоянное расписание очищено');
                } catch (err) {
                    alert('Ошибка: ' + err.message);
                } finally {
                    clearBtn.disabled = false;
                }
            });
        }

        if (formRecurringSchedule) {
            formRecurringSchedule.addEventListener('submit', async (e) => {
                e.preventDefault();
                if (!recurringTargetStudentId) return;

                const slots = [];
                document.querySelectorAll('#recurring-week-list .recurring-day-row').forEach(row => {
                    const cb = row.querySelector('.recurring-day-checkbox');
                    const timeInp = row.querySelector('.recurring-day-time');
                    if (cb && cb.checked && timeInp && timeInp.value) {
                        slots.push({
                            weekday: parseInt(cb.getAttribute('data-weekday'), 10),
                            time: timeInp.value
                        });
                    }
                });

                if (!slots.length) {
                    alert('Выберите хотя бы один день недели и укажите время занятия.');
                    return;
                }

                const classSel = document.getElementById('recurring-schedule-class');
                const durInp = document.getElementById('recurring-schedule-duration');
                const saveBtn = document.getElementById('btn-save-recurring-schedule');
                if (saveBtn) saveBtn.disabled = true;

                try {
                    const res = await fetch(`/api/teacher/students/${recurringTargetStudentId}/recurring-schedule`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            slots,
                            classId: classSel && classSel.value ? parseInt(classSel.value, 10) : null,
                            durationMin: durInp ? parseInt(durInp.value || '60', 10) : 60
                        })
                    });
                    const data = await res.json();
                    if (!res.ok || !data.success) throw new Error(data.error || 'Ошибка сохранения расписания');

                    if (currentDossierStudentId === recurringTargetStudentId) {
                        currentDossierRecurringSchedule = data.schedule;
                    }
                    if (modalRecurringSchedule && modalRecurringSchedule.open) modalRecurringSchedule.close();
                    if (typeof showToast === 'function') showToast('✓ Постоянное расписание сохранено');
                } catch (err) {
                    alert('Ошибка при сохранении: ' + err.message);
                } finally {
                    if (saveBtn) saveBtn.disabled = false;
                }
            });
        }
    }

    async function openRecurringScheduleModal(userObj, studentClasses, existingSchedule) {
        if (!modalRecurringSchedule || !userObj) return;
        initRecurringScheduleModalEvents();
        recurringTargetStudentId = userObj.id;

        const subtitle = document.getElementById('recurring-schedule-student-subtitle');
        if (subtitle) {
            subtitle.textContent = `${userObj.displayName || userObj.username} (@${userObj.username})`;
        }

        // Load latest schedule from backend in case it changed
        let sched = existingSchedule;
        try {
            const res = await fetch(`/api/teacher/students/${userObj.id}/recurring-schedule`, { cache: 'no-store' });
            const d = await res.json();
            if (d.success) sched = d.schedule;
        } catch (e) { /* fallback to passed */ }

        const classSel = document.getElementById('recurring-schedule-class');
        if (classSel) {
            classSel.innerHTML = '<option value="">Автоматически (класс ученика)</option>';
            try {
                const resCl = await fetch('/api/teacher/classes', { cache: 'no-store' });
                const dataCl = await resCl.json();
                if (dataCl.success && Array.isArray(dataCl.classes)) {
                    classSel.innerHTML += dataCl.classes.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
                }
            } catch (e) { /* ignore */ }

            if (sched && sched.classId) {
                classSel.value = String(sched.classId);
            } else if (Array.isArray(studentClasses)) {
                const ownCls = studentClasses.find(c => !currentTeacher || c.teacherId === currentTeacher.id);
                if (ownCls) classSel.value = String(ownCls.id);
            }
        }

        const durInp = document.getElementById('recurring-schedule-duration');
        if (durInp) durInp.value = (sched && sched.durationMin) ? sched.durationMin : 60;

        // Reset week rows
        const slotsMap = {};
        if (sched && Array.isArray(sched.slots)) {
            sched.slots.forEach(s => {
                slotsMap[s.weekday] = s.time;
            });
        }

        document.querySelectorAll('#recurring-week-list .recurring-day-row').forEach(row => {
            const wd = parseInt(row.getAttribute('data-weekday'), 10);
            const cb = row.querySelector('.recurring-day-checkbox');
            const timeInp = row.querySelector('.recurring-day-time');
            const hasSlot = Object.prototype.hasOwnProperty.call(slotsMap, wd);
            if (cb) cb.checked = hasSlot;
            if (timeInp) {
                timeInp.disabled = !hasSlot;
                timeInp.value = hasSlot ? slotsMap[wd] : (wd >= 5 ? '12:00' : '16:00');
            }
            row.classList.toggle('active', hasSlot);
        });

        const clearBtn = document.getElementById('btn-clear-recurring-schedule');
        if (clearBtn) {
            clearBtn.classList.toggle('hidden', !(sched && Array.isArray(sched.slots) && sched.slots.length > 0));
        }

        modalRecurringSchedule.showModal();
    }

    // Apply Template Modal (Schedule tab)
    const modalApplyTemplate = document.getElementById('modal-apply-schedule-template');
    const formApplyTemplate = document.getElementById('form-apply-schedule-template');
    const btnOpenApplyTemplate = document.getElementById('btn-open-apply-template');
    let applyTemplateSchedulesCache = [];
    let applyTemplateEventsBound = false;

    function getLocalDateIso(dt = new Date()) {
        const y = dt.getFullYear();
        const m = String(dt.getMonth() + 1).padStart(2, '0');
        const d = String(dt.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    function countTemplateOccurrencesInRange(slots, startDateStr, period) {
        if (!Array.isArray(slots) || !slots.length || !startDateStr) return { count: 0, endStr: '' };
        const parts = startDateStr.split('-').map(Number);
        if (parts.length !== 3 || parts.some(isNaN)) return { count: 0, endStr: '' };
        const startD = new Date(parts[0], parts[1] - 1, parts[2]);
        let endD;
        if (period === 'week') {
            endD = new Date(startD.getFullYear(), startD.getMonth(), startD.getDate() + 6);
        } else {
            const nextM = new Date(startD.getFullYear(), startD.getMonth() + 1, 1);
            const maxDay = new Date(nextM.getFullYear(), nextM.getMonth() + 1, 0).getDate();
            const target = new Date(nextM.getFullYear(), nextM.getMonth(), Math.min(startD.getDate(), maxDay));
            endD = new Date(target.getFullYear(), target.getMonth(), target.getDate() - 1);
        }
        const weekdayCounts = {};
        slots.forEach(s => {
            weekdayCounts[s.weekday] = (weekdayCounts[s.weekday] || 0) + 1;
        });
        let total = 0;
        const cur = new Date(startD.getTime());
        while (cur <= endD) {
            const pyWd = (cur.getDay() + 6) % 7; // JS 0=Sun -> Python 0=Mon..6=Sun
            total += weekdayCounts[pyWd] || 0;
            cur.setDate(cur.getDate() + 1);
        }
        return { count: total, endStr: getLocalDateIso(endD) };
    }

    function updateApplyTemplatePreview() {
        const stuSel = document.getElementById('apply-template-student');
        const previewEl = document.getElementById('apply-template-preview');
        const classSel = document.getElementById('apply-template-class');
        const startInp = document.getElementById('apply-template-start-date');
        const warningBox = document.getElementById('apply-template-warning');
        if (warningBox) warningBox.classList.add('hidden');
        if (!stuSel || !previewEl) return;

        const sid = parseInt(stuSel.value, 10);
        const sched = applyTemplateSchedulesCache.find(s => s.studentId === sid);
        if (!sched) {
            previewEl.classList.add('hidden');
            previewEl.innerHTML = '';
            return;
        }

        if (classSel && sched.classId) {
            classSel.value = String(sched.classId);
        }

        const periodRadio = document.querySelector('input[name="apply-template-period"]:checked');
        const period = periodRadio ? periodRadio.value : 'week';
        const startStr = startInp ? startInp.value : getLocalDateIso();
        const calc = countTemplateOccurrencesInRange(sched.slots, startStr, period);

        const slotLabels = sched.slots.map(s => `${WEEKDAY_SHORT_LABELS[s.weekday] || '?'} ${s.time}`).join(' · ');
        const availCount = typeof sched.availableTopicsCount === 'number' ? sched.availableTopicsCount : null;
        const topicsBadge = availCount !== null
            ? `<div style="color:${availCount < calc.count ? 'var(--danger, #ef4444)' : 'var(--accent-emerald, #10b981)'}; font-weight:600;">Свободных тем в метод. плане: ${availCount} (нужно: ${calc.count})</div>`
            : '';

        previewEl.innerHTML = `
            <div><strong>Шаблон:</strong> ${escapeHtml(slotLabels)} (${sched.durationMin || 60} мин)</div>
            <div><strong>Период:</strong> ${escapeHtml(startStr)} — ${escapeHtml(calc.endStr)} · Занятий: <strong>${calc.count}</strong></div>
            ${topicsBadge}
        `;
        previewEl.classList.remove('hidden');
    }

    function initApplyTemplateEvents() {
        if (applyTemplateEventsBound) return;
        applyTemplateEventsBound = true;

        const stuSel = document.getElementById('apply-template-student');
        const startInp = document.getElementById('apply-template-start-date');
        const openPlanBtn = document.getElementById('btn-apply-template-open-plan');

        if (stuSel) stuSel.addEventListener('change', updateApplyTemplatePreview);
        if (startInp) startInp.addEventListener('change', updateApplyTemplatePreview);
        document.querySelectorAll('input[name="apply-template-period"]').forEach(r => {
            r.addEventListener('change', updateApplyTemplatePreview);
        });

        if (openPlanBtn) {
            openPlanBtn.addEventListener('click', () => {
                const sid = parseInt(stuSel ? stuSel.value : '', 10);
                const sched = applyTemplateSchedulesCache.find(s => s.studentId === sid);
                if (!sid) return;
                if (modalApplyTemplate && modalApplyTemplate.open) modalApplyTemplate.close();
                if (window.MethodicalPlanManager) {
                    window.MethodicalPlanManager.openForStudent(sid, sched ? sched.studentName : '');
                } else if (window.MethodicalPlan) {
                    window.MethodicalPlan.open(sid, sched ? sched.studentName : '');
                }
            });
        }

        if (formApplyTemplate) {
            formApplyTemplate.addEventListener('submit', async (e) => {
                e.preventDefault();
                const sid = parseInt(stuSel ? stuSel.value : '', 10);
                const periodRadio = document.querySelector('input[name="apply-template-period"]:checked');
                const period = periodRadio ? periodRadio.value : 'week';
                const startDate = startInp ? startInp.value : '';
                const classSel = document.getElementById('apply-template-class');
                const classId = classSel && classSel.value ? parseInt(classSel.value, 10) : null;
                const submitBtn = document.getElementById('btn-submit-apply-template');
                const warningBox = document.getElementById('apply-template-warning');
                const warningText = document.getElementById('apply-template-warning-text');

                if (!sid || !startDate || !classId) {
                    alert('Выберите ученика, дату начала и учебный класс.');
                    return;
                }

                if (warningBox) warningBox.classList.add('hidden');
                if (submitBtn) submitBtn.disabled = true;

                try {
                    const res = await fetch('/api/teacher/recurring-schedules/apply', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ studentId: sid, period, startDate, classId })
                    });
                    const data = await res.json();
                    if (!res.ok || !data.success) {
                        const msg = data.error || 'Не удалось вставить шаблон.';
                        if (warningBox && warningText) {
                            warningText.textContent = msg;
                            warningBox.classList.remove('hidden');
                            if (openPlanBtn) {
                                openPlanBtn.classList.toggle('hidden', !msg.toLowerCase().includes('методический план'));
                            }
                        } else {
                            alert(msg);
                        }
                        return;
                    }

                    if (modalApplyTemplate && modalApplyTemplate.open) modalApplyTemplate.close();
                    if (typeof loadSchedule === 'function') loadSchedule();
                    if (typeof showToast === 'function') {
                        showToast(`✓ Добавлено занятий по шаблону: ${data.createdCount}`);
                    }
                } catch (err) {
                    alert('Ошибка при вставке шаблона: ' + err.message);
                } finally {
                    if (submitBtn) submitBtn.disabled = false;
                }
            });
        }
    }

    async function openApplyTemplateModal() {
        if (!modalApplyTemplate) return;
        initApplyTemplateEvents();

        const stuSel = document.getElementById('apply-template-student');
        const classSel = document.getElementById('apply-template-class');
        const startInp = document.getElementById('apply-template-start-date');
        const emptyHint = document.getElementById('apply-template-empty-hint');
        const submitBtn = document.getElementById('btn-submit-apply-template');
        const warningBox = document.getElementById('apply-template-warning');

        if (warningBox) warningBox.classList.add('hidden');
        if (startInp) startInp.value = getLocalDateIso();
        const weekRadio = document.querySelector('input[name="apply-template-period"][value="week"]');
        if (weekRadio) weekRadio.checked = true;

        try {
            const [resSched, resCls] = await Promise.all([
                fetch('/api/teacher/recurring-schedules', { cache: 'no-store' }),
                fetch('/api/teacher/classes', { cache: 'no-store' })
            ]);
            const dataSched = await resSched.json();
            const dataCls = await resCls.json();

            applyTemplateSchedulesCache = (dataSched.success && Array.isArray(dataSched.schedules)) ? dataSched.schedules : [];
            const classesList = (dataCls.success && Array.isArray(dataCls.classes)) ? dataCls.classes : [];

            if (classSel) {
                classSel.innerHTML = '<option value="">Выберите класс...</option>' +
                    classesList.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
                if (classesList.length === 1) classSel.value = String(classesList[0].id);
            }

            if (stuSel) {
                if (applyTemplateSchedulesCache.length === 0) {
                    stuSel.innerHTML = '<option value="">Нет учеников с постоянным расписанием</option>';
                    if (emptyHint) emptyHint.classList.remove('hidden');
                    if (submitBtn) submitBtn.disabled = true;
                } else {
                    if (emptyHint) emptyHint.classList.add('hidden');
                    if (submitBtn) submitBtn.disabled = false;
                    stuSel.innerHTML = applyTemplateSchedulesCache.map(s => {
                        const slotSummary = s.slots.map(sl => `${WEEKDAY_SHORT_LABELS[sl.weekday]} ${sl.time}`).join(', ');
                        return `<option value="${s.studentId}">${escapeHtml(s.studentName)} (${escapeHtml(slotSummary)})</option>`;
                    }).join('');

                    const filteredStudentVal = document.getElementById('schedule-filter-student')?.value || '';
                    if (filteredStudentVal && filteredStudentVal.startsWith('student:')) {
                        const preSid = filteredStudentVal.replace('student:', '');
                        if (applyTemplateSchedulesCache.some(s => String(s.studentId) === preSid)) {
                            stuSel.value = preSid;
                        }
                    }
                }
            }

            updateApplyTemplatePreview();
            modalApplyTemplate.showModal();
        } catch (err) {
            alert('Не удалось загрузить шаблоны расписания: ' + err.message);
        }
    }

    if (btnOpenApplyTemplate) {
        btnOpenApplyTemplate.addEventListener('click', () => {
            if (!getCurrentTariff().isUnlimited) {
                alert('Функция «Автозаполнение расписания» доступна только на полном тарифе. Для перехода обратитесь к администратору.');
                return;
            }
            openApplyTemplateModal();
        });
    }

    // =========================================================================
    // SHIFT STUDENT SCHEDULE MODAL ("СДВИГ")
    // =========================================================================
    const modalShiftSchedule = document.getElementById('modal-shift-schedule');
    const formShiftSchedule = document.getElementById('form-shift-schedule');
    const btnOpenShiftSchedule = document.getElementById('btn-open-shift-schedule');
    let shiftRecurringMap = new Map();
    let shiftModalEventsBound = false;

    function parseLessonIsoLocal(raw) {
        const s = String(raw || '').trim();
        const dateIso = s.slice(0, 10);
        const timeHm = (s.length >= 16 && (s[10] === 'T' || s[10] === ' ')) ? s.slice(11, 16) : '12:00';
        const parts = dateIso.split('-').map(Number);
        const tParts = timeHm.split(':').map(Number);
        const dateObj = (parts.length === 3 && !parts.some(isNaN))
            ? new Date(parts[0], parts[1] - 1, parts[2], tParts[0] || 0, tParts[1] || 0)
            : new Date(s);
        return { dateIso, timeHm, dateObj };
    }

    function formatRuShortDateTime(dateIso, timeHm) {
        const parts = String(dateIso || '').split('-').map(Number);
        if (parts.length !== 3 || parts.some(isNaN)) return `${dateIso} ${timeHm}`;
        const d = new Date(parts[0], parts[1] - 1, parts[2]);
        const months = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
        const pyWd = (d.getDay() + 6) % 7;
        const wd = WEEKDAY_SHORT_LABELS[pyWd] || '';
        return `${d.getDate()} ${months[d.getMonth()]} (${wd}) · ${timeHm}`;
    }

    function addDaysToIso(dateIso, days) {
        const parts = String(dateIso || '').split('-').map(Number);
        const d = new Date(parts[0], parts[1] - 1, parts[2] + days);
        return getLocalDateIso(d);
    }

    function getStudentSortedLessons(studentId) {
        const sid = Number(studentId);
        return (currentScheduleLessons || [])
            .filter(l => Number(l.student_id) === sid)
            .map(l => {
                const parsed = parseLessonIsoLocal(l.scheduled_at || l.scheduledAt || l.starts_at);
                return { ...l, _parsed: parsed };
            })
            .sort((a, b) => (a._parsed.dateObj - b._parsed.dateObj) || (Number(a.id) - Number(b.id)));
    }

    function updateShiftPreview() {
        const stuSel = document.getElementById('shift-student-select');
        const previewBox = document.getElementById('shift-preview-box');
        const previewItems = document.getElementById('shift-preview-items');
        const submitBtn = document.getElementById('btn-submit-shift-schedule');
        if (!stuSel || !previewBox || !previewItems) return;

        const sid = parseInt(stuSel.value, 10);
        const checkedRadio = document.querySelector('input[name="shift-start-lesson"]:checked');
        if (!sid || !checkedRadio) {
            previewBox.classList.add('hidden');
            previewItems.innerHTML = '';
            if (submitBtn) submitBtn.disabled = true;
            return;
        }

        const startId = parseInt(checkedRadio.value, 10);
        const allStudentLessons = getStudentSortedLessons(sid);
        const startIdx = allStudentLessons.findIndex(l => Number(l.id) === startId);
        if (startIdx === -1) {
            previewBox.classList.add('hidden');
            if (submitBtn) submitBtn.disabled = true;
            return;
        }

        const chain = allStudentLessons.slice(startIdx);
        const rec = shiftRecurringMap.get(sid);
        const hasRec = Boolean(rec && Array.isArray(rec.slots) && rec.slots.length > 0);

        const targets = [];
        for (let i = 0; i < chain.length - 1; i++) {
            targets.push(chain[i + 1]._parsed);
        }

        const lastParsed = chain[chain.length - 1]._parsed;
        let lastTarget = {
            dateIso: addDaysToIso(lastParsed.dateIso, 1),
            timeHm: lastParsed.timeHm
        };
        if (hasRec) {
            const slotsByWd = {};
            rec.slots.forEach(sl => {
                const wd = Number(sl.weekday);
                if (!slotsByWd[wd]) slotsByWd[wd] = [];
                slotsByWd[wd].push(String(sl.time));
            });
            for (let offset = 1; offset <= 21; offset++) {
                const candIso = addDaysToIso(lastParsed.dateIso, offset);
                const p = candIso.split('-').map(Number);
                const candD = new Date(p[0], p[1] - 1, p[2]);
                const pyWd = (candD.getDay() + 6) % 7;
                const times = (slotsByWd[pyWd] || []).slice().sort();
                if (times.length > 0) {
                    lastTarget = { dateIso: candIso, timeHm: times[0] };
                    break;
                }
            }
        }
        targets.push(lastTarget);

        const firstEmptyLabel = formatRuShortDateTime(chain[0]._parsed.dateIso, chain[0]._parsed.timeHm);
        let html = `<div style="font-size:0.8rem; color:var(--muted); margin-bottom:2px;">Дата <strong>${escapeHtml(firstEmptyLabel)}</strong> станет пустой:</div>`;
        chain.forEach((l, i) => {
            const fromStr = formatRuShortDateTime(l._parsed.dateIso, l._parsed.timeHm);
            const toStr = formatRuShortDateTime(targets[i].dateIso, targets[i].timeHm);
            const suffix = (i === chain.length - 1)
                ? (hasRec ? ' <span style="color:var(--muted);">(по пост. расписанию)</span>' : ' <span style="color:var(--muted);">(след. день)</span>')
                : '';
            html += `<div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap; padding:3px 0; border-bottom:1px dashed var(--line);">
                <span style="font-weight:600;">${escapeHtml(l.title || 'Урок')}</span>
                <span>${escapeHtml(fromStr)} → <strong>${escapeHtml(toStr)}</strong>${suffix}</span>
            </div>`;
        });

        previewItems.innerHTML = html;
        previewBox.classList.remove('hidden');
        if (submitBtn) submitBtn.disabled = false;
    }

    function renderShiftStudentLessons() {
        const stuSel = document.getElementById('shift-student-select');
        const listEl = document.getElementById('shift-lessons-list');
        const recBadge = document.getElementById('shift-recurring-badge');
        const submitBtn = document.getElementById('btn-submit-shift-schedule');
        if (!stuSel || !listEl) return;

        const sid = parseInt(stuSel.value, 10);
        if (!sid) {
            if (recBadge) recBadge.classList.add('hidden');
            listEl.innerHTML = '<div style="color:var(--muted); font-size:0.86rem; padding:10px; text-align:center; border:1px dashed var(--line); border-radius:var(--r-sm);">Выберите ученика, чтобы увидеть список его уроков.</div>';
            updateShiftPreview();
            return;
        }

        const rec = shiftRecurringMap.get(sid);
        if (recBadge) {
            if (rec && Array.isArray(rec.slots) && rec.slots.length > 0) {
                const slotText = rec.slots.map(sl => `${WEEKDAY_SHORT_LABELS[sl.weekday] || '?'} ${sl.time}`).join(' · ');
                recBadge.innerHTML = `🗓️ <strong>Постоянное расписание:</strong> ${escapeHtml(slotText)} — последний урок сдвинется на ближайший день по этому графику.`;
            } else {
                recBadge.innerHTML = `ℹ️ <strong>Постоянное расписание не задано</strong> — последний урок сдвинется на следующий день.`;
            }
            recBadge.classList.remove('hidden');
        }

        const now = new Date();
        const minIso = getLocalDateIso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 10));
        const maxIso = getLocalDateIso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 4));

        const windowLessons = getStudentSortedLessons(sid).filter(l => {
            const dIso = l._parsed.dateIso;
            return dIso >= minIso && dIso <= maxIso;
        });

        if (windowLessons.length === 0) {
            listEl.innerHTML = `<div style="color:var(--muted); font-size:0.86rem; padding:12px; text-align:center; border:1px dashed var(--line); border-radius:var(--r-sm);">У этого ученика нет уроков в окне ${escapeHtml(minIso)} — ${escapeHtml(maxIso)}.</div>`;
            if (submitBtn) submitBtn.disabled = true;
            updateShiftPreview();
            return;
        }

        const firstUpcomingIdx = windowLessons.findIndex(l => !l.is_completed);
        const defaultIdx = firstUpcomingIdx >= 0 ? firstUpcomingIdx : 0;

        listEl.innerHTML = windowLessons.map((l, idx) => {
            const dateLabel = formatRuShortDateTime(l._parsed.dateIso, l._parsed.timeHm);
            const statusTag = l.is_completed
                ? '<span style="font-size:0.72rem; padding:2px 7px; border-radius:4px; background:rgba(16,185,129,0.14); color:var(--accent-emerald, #10b981); font-weight:700;">Проведён</span>'
                : '<span style="font-size:0.72rem; padding:2px 7px; border-radius:4px; background:rgba(99,102,241,0.14); color:var(--accent, #6366f1); font-weight:700;">Предстоящий</span>';
            return `
                <label style="display:flex; align-items:center; justify-content:space-between; gap:10px; padding:9px 12px; border:1px solid var(--line); border-radius:var(--r-sm); background:var(--surface, rgba(255,255,255,0.03)); cursor:pointer;">
                    <span style="display:flex; align-items:center; gap:9px; min-width:0;">
                        <input type="radio" name="shift-start-lesson" value="${l.id}" ${idx === defaultIdx ? 'checked' : ''} style="accent-color:var(--accent-emerald, #10b981); flex-shrink:0;">
                        <span style="display:flex; flex-direction:column; min-width:0;">
                            <span style="font-size:0.86rem; font-weight:700; color:var(--ink);">${escapeHtml(dateLabel)}</span>
                            <span style="font-size:0.8rem; color:var(--muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(l.title || 'Без названия')}</span>
                        </span>
                    </span>
                    ${statusTag}
                </label>
            `;
        }).join('');

        listEl.querySelectorAll('input[name="shift-start-lesson"]').forEach(r => {
            r.addEventListener('change', updateShiftPreview);
        });
        updateShiftPreview();
    }

    function initShiftScheduleModalEvents() {
        if (shiftModalEventsBound) return;
        shiftModalEventsBound = true;

        const stuSel = document.getElementById('shift-student-select');
        if (stuSel) {
            stuSel.addEventListener('change', renderShiftStudentLessons);
        }

        if (formShiftSchedule) {
            formShiftSchedule.addEventListener('submit', async (e) => {
                e.preventDefault();
                const sid = parseInt(stuSel ? stuSel.value : '', 10);
                const checkedRadio = document.querySelector('input[name="shift-start-lesson"]:checked');
                const startLessonId = checkedRadio ? parseInt(checkedRadio.value, 10) : NaN;
                if (!sid || Number.isNaN(startLessonId)) return;

                const submitBtn = document.getElementById('btn-submit-shift-schedule');
                if (submitBtn) submitBtn.disabled = true;

                try {
                    const res = await fetch('/api/teacher/schedule/shift', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ studentId: sid, startLessonId })
                    });
                    const data = await res.json();
                    if (!res.ok || !data.success) {
                        alert(data.error || 'Не удалось выполнить сдвиг расписания.');
                        return;
                    }

                    if (modalShiftSchedule && modalShiftSchedule.open) modalShiftSchedule.close();
                    if (typeof loadSchedule === 'function') await loadSchedule();
                    if (typeof showToast === 'function') {
                        showToast(`⏩ Сдвинуто уроков: ${data.shiftedCount}`);
                    }
                } catch (err) {
                    alert('Ошибка при сдвиге расписания: ' + err.message);
                } finally {
                    if (submitBtn) submitBtn.disabled = false;
                }
            });
        }
    }

    async function openShiftScheduleModal() {
        if (!modalShiftSchedule) return;
        initShiftScheduleModalEvents();

        const stuSel = document.getElementById('shift-student-select');
        try {
            const [resLessons, resRec] = await Promise.all([
                fetch('/api/teacher/lessons', { cache: 'no-store' }),
                fetch('/api/teacher/recurring-schedules', { cache: 'no-store' })
            ]);
            const dataLessons = await resLessons.json();
            const dataRec = await resRec.json();

            if (dataLessons.success && Array.isArray(dataLessons.lessons)) {
                currentScheduleLessons = dataLessons.lessons;
            }
            shiftRecurringMap = new Map();
            if (dataRec.success && Array.isArray(dataRec.schedules)) {
                dataRec.schedules.forEach(s => shiftRecurringMap.set(Number(s.studentId), s));
            }

            const studentsMap = new Map();
            currentScheduleLessons.forEach(l => {
                if (l.student_id) {
                    const name = l.student_name || l.student_username || `Ученик #${l.student_id}`;
                    studentsMap.set(String(l.student_id), name);
                }
            });
            if (Array.isArray(allUsersCache)) {
                allUsersCache.forEach(u => {
                    if (u.role === 'student' || u.isInMyClass) {
                        const name = u.displayName || u.username || `Ученик #${u.id}`;
                        if (!studentsMap.has(String(u.id))) studentsMap.set(String(u.id), name);
                    }
                });
            }

            if (stuSel) {
                const sorted = Array.from(studentsMap.entries()).sort((a, b) => a[1].localeCompare(b[1], 'ru'));
                stuSel.innerHTML = '<option value="">Выберите ученика...</option>' +
                    sorted.map(([id, name]) => `<option value="${id}">${escapeHtml(name)}</option>`).join('');

                const filteredVal = document.getElementById('schedule-filter-student')?.value || '';
                if (filteredVal && !['group', 'individual'].includes(filteredVal)) {
                    const cleanSid = filteredVal.replace('student:', '');
                    if (studentsMap.has(cleanSid)) stuSel.value = cleanSid;
                }
            }

            renderShiftStudentLessons();
            modalShiftSchedule.showModal();
        } catch (err) {
            alert('Не удалось загрузить данные для сдвига: ' + err.message);
        }
    }

    if (btnOpenShiftSchedule) {
        btnOpenShiftSchedule.addEventListener('click', () => {
            if (!getCurrentTariff().isUnlimited) {
                alert('Функция «Сдвиг расписания» доступна только на полном тарифе. Для перехода обратитесь к администратору.');
                return;
            }
            openShiftScheduleModal();
        });
    }


    // =========================================================================
    // SCHEDULE & LESSONS MANAGEMENT
    // =========================================================================
    const modalCreateLesson = document.getElementById('modal-create-lesson');
    const formCreateLesson = document.getElementById('form-create-lesson');
    const btnOpenCreateLesson = document.getElementById('btn-open-create-lesson');
    const btnOpenTeacherMethodicalPlan = document.getElementById('btn-open-teacher-methodical-plan');
    if (btnOpenTeacherMethodicalPlan) {
        btnOpenTeacherMethodicalPlan.addEventListener('click', () => {
            if (window.MethodicalPlanManager) {
                window.MethodicalPlanManager.openModal();
            } else if (window.MethodicalPlan) {
                window.MethodicalPlan.open();
            }
        });
    }
    const lessonsTimelineContainer = document.getElementById('lessons-timeline-container');
    const lessonTargetClass = document.getElementById('lesson-target-class');
    const lessonTargetStudent = document.getElementById('lesson-target-student');
    const lessonAttachHw = document.getElementById('lesson-attach-hw');
    const lessonAttachedHwsList = document.getElementById('lesson-attached-hws-list');
    const lessonPlanTopicGroup = document.getElementById('lesson-methodical-plan-topic-group');
    const lessonPlanTopicSelect = document.getElementById('lesson-plan-topic-select');
    const lessonInputTitle = document.getElementById('lesson-input-title');

    let selectedLessonHomeworkIds = [];
    let availableLessonHomeworks = [];

    function formatShortDateRu(raw) {
        if (!raw) return '';
        try {
            const d = new Date(raw);
            if (isNaN(d.getTime())) return '';
            return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
        } catch (e) {
            return '';
        }
    }

    function formatHwDateRange(h) {
        if (!h) return '';
        const issued = formatShortDateRu(h.createdAt || h.created_at) || '—';
        const rawDeadline = h.deadlineAt || h.deadline || h.deadline_at;
        const deadline = rawDeadline ? (formatShortDateRu(rawDeadline) || '—') : 'без срока';
        return `${issued} – ${deadline}`;
    }

    function getFilteredLessonHomeworks() {
        const cid = lessonTargetClass && lessonTargetClass.value ? parseInt(lessonTargetClass.value, 10) : null;
        const sid = lessonTargetStudent && lessonTargetStudent.value ? parseInt(lessonTargetStudent.value, 10) : null;
        if (!cid && !sid) return [];

        return availableLessonHomeworks.filter(h => {
            const hwCid = h.classId != null ? Number(h.classId) : (h.class_id != null ? Number(h.class_id) : null);
            const hwSid = h.studentId != null ? Number(h.studentId) : (h.student_id != null ? Number(h.student_id) : null);
            if (sid) {
                if (hwSid === sid) return true;
                return hwSid == null && cid != null && hwCid === cid;
            }
            return hwSid == null && hwCid === cid;
        });
    }

    function renderAttachedLessonHomeworks() {
        if (!lessonAttachedHwsList) return;
        if (selectedLessonHomeworkIds.length === 0) {
            lessonAttachedHwsList.innerHTML = '<span style="font-size:0.8rem; color:var(--muted);">Нет прикреплённых Д/З</span>';
        } else {
            lessonAttachedHwsList.innerHTML = selectedLessonHomeworkIds.map(hwId => {
                const hwObj = availableLessonHomeworks.find(h => Number(h.id) === Number(hwId));
                const dateRange = hwObj ? formatHwDateRange(hwObj) : '';
                const label = hwObj
                    ? `${hwObj.title}${dateRange ? ` (${dateRange})` : ''}`
                    : `Д/З #${hwId}`;
                return `
                    <span class="lesson-hw-chip" style="display:inline-flex; align-items:center; gap:6px; padding:4px 10px; border-radius:9999px; background:rgba(99,102,241,0.12); border:1px solid rgba(99,102,241,0.35); color:var(--ink); font-size:0.8rem; font-weight:600;">
                        <span>📝 ${escapeHtml(label)}</span>
                        <button type="button" class="btn-remove-lesson-hw" data-hw-id="${hwId}" title="Убрать Д/З" style="background:none; border:none; color:var(--muted); cursor:pointer; font-size:0.85rem; line-height:1; padding:0 2px;">✕</button>
                    </span>
                `;
            }).join('');

            lessonAttachedHwsList.querySelectorAll('.btn-remove-lesson-hw').forEach(btn => {
                btn.addEventListener('click', () => {
                    const idToRemove = parseInt(btn.getAttribute('data-hw-id'), 10);
                    selectedLessonHomeworkIds = selectedLessonHomeworkIds.filter(id => id !== idToRemove);
                    renderAttachedLessonHomeworks();
                    refreshLessonAttachHwSelectOptions();
                });
            });
        }
    }

    function refreshLessonAttachHwSelectOptions() {
        if (!lessonAttachHw) return;
        const selectedSet = new Set(selectedLessonHomeworkIds.map(Number));
        const filteredHws = getFilteredLessonHomeworks();
        const cid = lessonTargetClass && lessonTargetClass.value ? lessonTargetClass.value : '';
        const sid = lessonTargetStudent && lessonTargetStudent.value ? lessonTargetStudent.value : '';

        let placeholder = '➕ Выбрать Д/З для прикрепления...';
        if (!cid && !sid) {
            placeholder = 'Сначала выберите класс или ученика...';
        } else if (filteredHws.length === 0) {
            placeholder = 'Нет выданных Д/З для выбранного ученика';
        }

        lessonAttachHw.innerHTML = `<option value="">${placeholder}</option>` +
            filteredHws.map(h => {
                const isSelected = selectedSet.has(Number(h.id));
                const dateRange = formatHwDateRange(h);
                return `<option value="${h.id}" ${isSelected ? 'disabled' : ''}>${escapeHtml(h.title)} (${escapeHtml(dateRange)})${isSelected ? ' ✓' : ''}</option>`;
            }).join('');
        lessonAttachHw.value = '';
    }

    if (lessonAttachHw && !lessonAttachHw.__hasMultiHwListener) {
        lessonAttachHw.__hasMultiHwListener = true;
        lessonAttachHw.addEventListener('change', () => {
            const val = lessonAttachHw.value ? parseInt(lessonAttachHw.value, 10) : null;
            if (val && !selectedLessonHomeworkIds.includes(val)) {
                selectedLessonHomeworkIds.push(val);
                renderAttachedLessonHomeworks();
                refreshLessonAttachHwSelectOptions();
            }
            lessonAttachHw.value = '';
        });
    }

    async function updateLessonMethodicalPlanTopics() {
        if (!lessonPlanTopicGroup || !lessonPlanTopicSelect) return;
        if (!getCurrentTariff().isUnlimited) {
            lessonPlanTopicGroup.style.display = 'none';
            lessonPlanTopicSelect.innerHTML = '<option value="">-- Выберите тему из методического плана --</option>';
            return;
        }
        const studentIdVal = lessonTargetStudent ? lessonTargetStudent.value : '';
        if (!studentIdVal) {
            lessonPlanTopicGroup.style.display = 'none';
            lessonPlanTopicSelect.innerHTML = '<option value="">-- Выберите тему из методического плана --</option>';
            return;
        }

        try {
            const res = await fetch(`/api/methodical-plans?student_id=${studentIdVal}`, { cache: 'no-store' });
            const data = await res.json();
            if (data.success && Array.isArray(data.plans) && data.plans.length > 0) {
                let optionsHtml = '<option value="">-- Выберите тему для автозаполнения --</option>';
                data.plans.forEach(plan => {
                    const planTitle = escapeHtml(plan.title || 'Метод. план');
                    // Monthly lessons
                    const monthly = plan.monthlyLessons || {};
                    let hasLessons = false;
                    let lessonsGroup = `<optgroup label="📅 ${planTitle} · Уроки по календарю">`;
                    Object.entries(monthly).forEach(([month, lessons]) => {
                        if (Array.isArray(lessons)) {
                            lessons.forEach(les => {
                                if (les && les.title && les.title.trim()) {
                                    hasLessons = true;
                                    const doneMark = les.isConducted ? '✓ ' : '';
                                    lessonsGroup += `<option value="${escapeHtml(les.title.trim())}">${escapeHtml(month)}: Урок ${les.num || ''} — ${doneMark}${escapeHtml(les.title.trim())}</option>`;
                                }
                            });
                        }
                    });
                    lessonsGroup += `</optgroup>`;
                    if (hasLessons) optionsHtml += lessonsGroup;

                    // Topics list
                    const topics = plan.topics || [];
                    if (Array.isArray(topics) && topics.length > 0) {
                        optionsHtml += `<optgroup label="📚 ${planTitle} · Разделы курса">`;
                        topics.forEach(top => {
                            if (top && top.title && top.title.trim()) {
                                optionsHtml += `<option value="${escapeHtml(top.title.trim())}">${top.num ? `№${top.num}. ` : ''}${escapeHtml(top.title.trim())}</option>`;
                            }
                        });
                        optionsHtml += `</optgroup>`;
                    }
                });

                lessonPlanTopicSelect.innerHTML = optionsHtml;
                lessonPlanTopicGroup.style.display = 'block';
            } else {
                lessonPlanTopicGroup.style.display = 'none';
                lessonPlanTopicSelect.innerHTML = '<option value="">-- У ученика нет прикреплённого плана --</option>';
            }
        } catch(e) {
            console.error('Error fetching student methodical plan topics', e);
            lessonPlanTopicGroup.style.display = 'none';
        }
    }

    if (lessonTargetStudent) {
        lessonTargetStudent.addEventListener('change', () => {
            updateLessonMethodicalPlanTopics();
            refreshLessonAttachHwSelectOptions();
        });
    }
    if (lessonPlanTopicSelect && lessonInputTitle) {
        lessonPlanTopicSelect.addEventListener('change', () => {
            const val = lessonPlanTopicSelect.value;
            if (val) {
                lessonInputTitle.value = val;
                lessonInputTitle.classList.remove('lesson-plan-topic-highlight');
                void lessonInputTitle.offsetWidth; // trigger reflow
                lessonInputTitle.classList.add('lesson-plan-topic-highlight');
                lessonInputTitle.focus();
            }
        });
    }

    if (btnOpenCreateLesson) {
        btnOpenCreateLesson.addEventListener('click', async () => {
            document.getElementById('lesson-edit-id').value = '';
            document.getElementById('modal-lesson-title').textContent = 'Запланировать занятие';
            document.getElementById('btn-submit-lesson').textContent = 'Сохранить занятие';
            if (lessonPlanTopicGroup) lessonPlanTopicGroup.style.display = 'none';
            if (lessonPlanTopicSelect) lessonPlanTopicSelect.innerHTML = '<option value="">-- Выберите тему из методического плана --</option>';
            selectedLessonHomeworkIds = [];
            await populateLessonModalSelects();
            formCreateLesson.reset();
            const trialCb = document.getElementById('lesson-input-trial');
            if (trialCb) trialCb.checked = false;
            renderAttachedLessonHomeworks();
            refreshLessonAttachHwSelectOptions();
            document.getElementById('lesson-edit-id').value = '';
            if (lessonTargetStudent) {
                lessonTargetStudent.innerHTML = '<option value="">👥 Всему классу (групповой урок)</option>';
            }
            // Set default date to tomorrow 16:00
            const tmrw = new Date();
            tmrw.setDate(tmrw.getDate() + 1);
            tmrw.setHours(16, 0, 0, 0);
            const isoLocal = new Date(tmrw.getTime() - tmrw.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
            document.getElementById('lesson-input-date').value = isoLocal;
            modalCreateLesson.showModal();
        });
    }

    async function populateLessonModalSelects() {
        try {
            // Populate classes
            const resCl = await fetch('/api/teacher/classes', { cache: 'no-store' });
            const dataCl = await resCl.json();
            if (dataCl.success && dataCl.classes) {
                lessonTargetClass.innerHTML = '<option value="">Выберите класс...</option>' +
                    dataCl.classes.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
            }

            // Class change listener to populate students for individual lessons
            if (lessonTargetClass && !lessonTargetClass.__hasStudentListener) {
                lessonTargetClass.__hasStudentListener = true;
                lessonTargetClass.addEventListener('change', async () => {
                    const cid = lessonTargetClass.value;
                    if (!lessonTargetStudent) {
                        refreshLessonAttachHwSelectOptions();
                        return;
                    }
                    lessonTargetStudent.innerHTML = '<option value="">👥 Всему классу (групповой урок)</option>';
                    refreshLessonAttachHwSelectOptions();
                    if (!cid) return;

                    try {
                        const res = await fetch(`/api/teacher/classes/${cid}`, { cache: 'no-store' });
                        const data = await res.json();
                        if (data.success && data.class && Array.isArray(data.class.students)) {
                            if (data.class.students.length > 0) {
                                lessonTargetStudent.innerHTML = '<option value="">👥 Всему классу (групповой урок)</option>' +
                                    data.class.students.map(s => `<option value="${s.id}">👤 Индивидуально: ${escapeHtml(s.display_name || s.username)} (@${escapeHtml(s.username)})</option>`).join('');
                            } else {
                                lessonTargetStudent.innerHTML = '<option value="">👥 Всему классу (в классе пока нет учеников)</option>';
                            }
                        }
                    } catch(e) {
                        console.error('Error fetching students for class', e);
                    }
                    refreshLessonAttachHwSelectOptions();
                });
            }

            // Populate homeworks
            const resHw = await fetch('/api/teacher/homeworks', { cache: 'no-store' });
            const dataHw = await resHw.json();
            if (dataHw.success && dataHw.homeworks) {
                availableLessonHomeworks = dataHw.homeworks;
            } else {
                availableLessonHomeworks = [];
            }
            renderAttachedLessonHomeworks();
            refreshLessonAttachHwSelectOptions();
        } catch(e) {
            console.error('Error populating lesson modal', e);
        }
    }

    if (formCreateLesson) {
        formCreateLesson.addEventListener('submit', async (e) => {
            e.preventDefault();
            const editId = document.getElementById('lesson-edit-id').value;
            const classId = lessonTargetClass.value;
            const studentIdVal = lessonTargetStudent ? lessonTargetStudent.value : '';
            const studentId = studentIdVal ? parseInt(studentIdVal, 10) : null;
            const title = document.getElementById('lesson-input-title').value.trim();
            const rawStartsAt = document.getElementById('lesson-input-date').value;
            const tTz = (window.__teacherTzOffsetMin !== undefined && window.__teacherTzOffsetMin !== null)
                ? window.__teacherTzOffsetMin
                : (window.StudyTZ ? window.StudyTZ.getBrowserOffsetMin() : -new Date().getTimezoneOffset());
            const startsAt = (window.StudyTZ && rawStartsAt)
                ? window.StudyTZ.attachOffsetToLocalIso(rawStartsAt, tTz)
                : rawStartsAt;
            const homeworkIds = [...selectedLessonHomeworkIds];
            const homeworkId = homeworkIds.length > 0 ? homeworkIds[0] : null;
            const notes = document.getElementById('lesson-input-notes').value.trim();
            const isTrial = Boolean(document.getElementById('lesson-input-trial')?.checked);

            if (!classId || !title || !startsAt) {
                alert('Пожалуйста, заполните класс, название и дату занятия.');
                return;
            }

            const submitBtn = document.getElementById('btn-submit-lesson');
            submitBtn.disabled = true;

            try {
                const url = editId ? `/api/teacher/lessons/${editId}` : '/api/teacher/lessons';
                const method = editId ? 'PUT' : 'POST';
                const res = await fetch(url, {
                    method,
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        class_id: parseInt(classId, 10),
                        student_id: studentId,
                        title,
                        starts_at: startsAt,
                        homework_id: homeworkId,
                        homework_ids: homeworkIds,
                        notes,
                        is_trial: isTrial
                    })
                });
                const data = await res.json();
                if (data.success) {
                    modalCreateLesson.close();
                    showToast(editId ? '✓ Занятие успешно обновлено!' : '✓ Занятие успешно запланировано!');
                    loadSchedule();
                } else {
                    alert(data.error || 'Ошибка при сохранении урока');
                }
            } catch(err) {
                console.error('SERVER ERR:', err); alert('ERR: ' + err.message);
            } finally {
                submitBtn.disabled = false;
            }
        });
    }

    let currentScheduleLessons = [];
    let scheduleFilterEventsInitialized = false;
    let showAllScheduleLessons = false;

    const btnBackToTop = document.getElementById('btn-back-to-top');
    if (btnBackToTop) {
        btnBackToTop.addEventListener('click', () => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }

    async function loadSchedule() {
        if (!lessonsTimelineContainer) return;
        lessonsTimelineContainer.innerHTML = '<div style="text-align:center; padding:2rem; color:var(--muted);">Загрузка расписания...</div>';

        try {
            const res = await fetch('/api/teacher/lessons', { cache: 'no-store' });
            const data = await res.json();
            if (!data.success) {
                lessonsTimelineContainer.innerHTML = `<div style="text-align:center; color:var(--danger); padding:2rem;">${data.error || 'Ошибка загрузки расписания'}</div>`;
                return;
            }

            const lessons = Array.isArray(data.lessons) ? data.lessons : [];
            currentScheduleLessons = lessons;

            // Sort lessons chronologically
            currentScheduleLessons.sort((a, b) => {
                const da = new Date(a.starts_at || a.scheduled_at || a.scheduledAt || 0);
                const db = new Date(b.starts_at || b.scheduled_at || b.scheduledAt || 0);
                return da - db;
            });

            initScheduleFilterEvents();
            updateScheduleStudentFilterOptions();
            applyScheduleFiltersAndRender();
        } catch(err) {
            lessonsTimelineContainer.innerHTML = '<div style="text-align:center; color:var(--danger); padding:2rem;">Ошибка загрузки расписания.</div>';
        }
    }

    function initScheduleFilterEvents() {
        if (scheduleFilterEventsInitialized) return;
        scheduleFilterEventsInitialized = true;

        const searchInput = document.getElementById('schedule-search-input');
        const studentSelect = document.getElementById('schedule-filter-student');
        const statusSelect = document.getElementById('schedule-filter-status');
        const paymentSelect = document.getElementById('schedule-filter-payment');
        const resetBtn = document.getElementById('btn-reset-schedule-filters');
        const refreshBtn = document.getElementById('btn-refresh-schedule');
        const toggleAllBtn = document.getElementById('btn-toggle-all-schedule-lessons');

        if (searchInput) searchInput.addEventListener('input', applyScheduleFiltersAndRender);
        if (studentSelect) studentSelect.addEventListener('change', applyScheduleFiltersAndRender);

        if (statusSelect) {
            statusSelect.addEventListener('change', () => {
                syncSchedulePills();
                applyScheduleFiltersAndRender();
            });
        }

        if (paymentSelect) {
            paymentSelect.addEventListener('change', () => {
                syncSchedulePills();
                applyScheduleFiltersAndRender();
            });
        }

        // Quick filter pill buttons
        document.querySelectorAll('.schedule-pill-btn').forEach(pill => {
            pill.addEventListener('click', () => {
                const type = pill.getAttribute('data-pill-type');
                const val = pill.getAttribute('data-pill-value') || '';

                if (type === 'all') {
                    if (statusSelect) statusSelect.value = '';
                    if (paymentSelect) paymentSelect.value = '';
                } else if (type === 'status') {
                    if (statusSelect) statusSelect.value = val;
                    if (paymentSelect) paymentSelect.value = '';
                } else if (type === 'payment') {
                    if (paymentSelect) paymentSelect.value = val;
                    if (statusSelect) statusSelect.value = '';
                }

                syncSchedulePills();
                applyScheduleFiltersAndRender();
            });
        });

        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                resetScheduleFilters();
            });
        }

        if (refreshBtn) {
            refreshBtn.addEventListener('click', () => {
                loadSchedule();
            });
        }

        if (toggleAllBtn) {
            toggleAllBtn.addEventListener('click', () => {
                showAllScheduleLessons = !showAllScheduleLessons;
                applyScheduleFiltersAndRender();
            });
        }
    }

    function syncSchedulePills() {
        const statusVal = document.getElementById('schedule-filter-status')?.value || '';
        const paymentVal = document.getElementById('schedule-filter-payment')?.value || '';

        document.querySelectorAll('.schedule-pill-btn').forEach(pill => {
            const type = pill.getAttribute('data-pill-type');
            const val = pill.getAttribute('data-pill-value') || '';

            let isActive = false;
            if (type === 'all' && !statusVal && !paymentVal) {
                isActive = true;
            } else if (type === 'status' && statusVal === val && !paymentVal) {
                isActive = true;
            } else if (type === 'payment' && paymentVal === val && !statusVal) {
                isActive = true;
            }
            pill.classList.toggle('active', isActive);
        });
    }

    function resetScheduleFilters() {
        const searchInput = document.getElementById('schedule-search-input');
        const studentSelect = document.getElementById('schedule-filter-student');
        const statusSelect = document.getElementById('schedule-filter-status');
        const paymentSelect = document.getElementById('schedule-filter-payment');

        if (searchInput) searchInput.value = '';
        if (studentSelect) studentSelect.value = '';
        if (statusSelect) statusSelect.value = '';
        if (paymentSelect) paymentSelect.value = '';
        showAllScheduleLessons = false;

        syncSchedulePills();
        applyScheduleFiltersAndRender();
    }

    function updateScheduleStudentFilterOptions() {
        const groupEl = document.getElementById('schedule-filter-students-group');
        if (!groupEl) return;
        const currentVal = document.getElementById('schedule-filter-student')?.value || '';

        const studentsMap = new Map();
        // 1. Collect from current loaded lessons
        currentScheduleLessons.forEach(l => {
            if (l.student_id) {
                const name = l.student_name || l.student_username || `Ученик #${l.student_id}`;
                const uname = l.student_username ? ` (@${l.student_username})` : '';
                studentsMap.set(String(l.student_id), `${name}${uname}`);
            }
        });

        // 2. Also collect from allUsersCache if available
        if (Array.isArray(allUsersCache)) {
            allUsersCache.forEach(u => {
                if (u.role === 'student' || u.isInMyClass) {
                    const name = u.displayName || u.username || `Ученик #${u.id}`;
                    const uname = u.username ? ` (@${u.username})` : '';
                    studentsMap.set(String(u.id), `${name}${uname}`);
                }
            });
        }

        if (studentsMap.size === 0) {
            groupEl.innerHTML = '<option value="" disabled>(Индивидуальных учеников пока нет)</option>';
        } else {
            const sorted = Array.from(studentsMap.entries()).sort((a, b) => a[1].localeCompare(b[1], 'ru'));
            groupEl.innerHTML = sorted.map(([id, name]) => `<option value="${id}">👤 ${escapeHtml(name)}</option>`).join('');
        }

        if (currentVal && document.getElementById('schedule-filter-student')) {
            document.getElementById('schedule-filter-student').value = currentVal;
        }
    }

    function applyScheduleFiltersAndRender() {
        if (!lessonsTimelineContainer) return;

        const studentFilter = document.getElementById('schedule-filter-student')?.value || '';
        const statusFilter = document.getElementById('schedule-filter-status')?.value || '';
        const paymentFilter = document.getElementById('schedule-filter-payment')?.value || '';
        const searchQuery = (document.getElementById('schedule-search-input')?.value || '').trim().toLowerCase();

        const now = new Date();
        const minDateIso = getLocalDateIso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 15));
        const maxDateIso = getLocalDateIso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 15));

        const windowLessons = currentScheduleLessons.filter(l => {
            const parsed = parseLessonIsoLocal(l.scheduled_at || l.scheduledAt || l.starts_at);
            return parsed.dateIso >= minDateIso && parsed.dateIso <= maxDateIso;
        });

        const baseLessons = showAllScheduleLessons ? currentScheduleLessons : windowLessons;
        let filtered = [...baseLessons];

        // Подсчёт скрытых занятий (вне окна ±15 дней) с учётом выбранного ученика/формата
        const matchesStudentFilter = (l) => {
            if (studentFilter === 'group') return !l.student_id;
            if (studentFilter === 'individual') return Boolean(l.student_id);
            if (studentFilter) return String(l.student_id) === String(studentFilter);
            return true;
        };
        const totalForStudent = currentScheduleLessons.filter(matchesStudentFilter).length;
        const visibleInWindowForStudent = windowLessons.filter(matchesStudentFilter).length;
        const hiddenOutsideWindow = Math.max(0, totalForStudent - visibleInWindowForStudent);

        const toggleAllBtn = document.getElementById('btn-toggle-all-schedule-lessons');
        const toggleAllText = document.getElementById('btn-toggle-all-schedule-text');
        const toggleAllIcon = document.getElementById('btn-toggle-all-schedule-icon');
        const hiddenHintEl = document.getElementById('schedule-hidden-hint');

        if (toggleAllBtn) {
            toggleAllBtn.classList.toggle('active', showAllScheduleLessons);
            toggleAllBtn.setAttribute('aria-pressed', showAllScheduleLessons ? 'true' : 'false');
        }
        if (toggleAllIcon) {
            toggleAllIcon.textContent = showAllScheduleLessons ? '✓' : '📅';
        }
        if (toggleAllText) {
            const isSpecificStudent = Boolean(studentFilter && studentFilter !== 'group' && studentFilter !== 'individual');
            if (showAllScheduleLessons) {
                toggleAllText.textContent = isSpecificStudent
                    ? 'Показаны все занятия ученика · Скрыть старые/дальние'
                    : 'Показаны все занятия · Вернуть окно ±15 дней';
            } else {
                toggleAllText.textContent = isSpecificStudent
                    ? 'Отобразить все занятия ученика (даже скрытые)'
                    : 'Отобразить все занятия (даже скрытые)';
            }
        }
        if (hiddenHintEl) {
            if (showAllScheduleLessons) {
                hiddenHintEl.textContent = `Показаны все даты (всего: ${totalForStudent})`;
            } else if (hiddenOutsideWindow > 0) {
                hiddenHintEl.textContent = `Скрыто за пределами ±15 дней: ${hiddenOutsideWindow}`;
            } else {
                hiddenHintEl.textContent = 'Все занятия за выбранный фильтр уже в окне ±15 дней';
            }
        }

        // 1. Фильтр по ученикам / формату
        if (studentFilter === 'group') {
            filtered = filtered.filter(l => !l.student_id);
        } else if (studentFilter === 'individual') {
            filtered = filtered.filter(l => Boolean(l.student_id));
        } else if (studentFilter) {
            filtered = filtered.filter(l => String(l.student_id) === String(studentFilter));
        }

        // 2. Фильтр по проведению (проведённые / непроведённые)
        if (statusFilter === 'completed') {
            filtered = filtered.filter(l => Boolean(l.isCompleted || l.is_completed));
        } else if (statusFilter === 'not_completed') {
            filtered = filtered.filter(l => !Boolean(l.isCompleted || l.is_completed));
        }

        // 3. Фильтр по оплате (оплаченные / неоплаченные / пробные бесплатные)
        if (paymentFilter === 'paid') {
            filtered = filtered.filter(l => !Boolean(l.isTrial || l.is_trial) && Boolean(l.isPaid || l.is_paid));
        } else if (paymentFilter === 'unpaid') {
            filtered = filtered.filter(l => !Boolean(l.isTrial || l.is_trial) && !Boolean(l.isPaid || l.is_paid));
        } else if (paymentFilter === 'trial') {
            filtered = filtered.filter(l => Boolean(l.isTrial || l.is_trial));
        }

        // 4. Текстовый поиск
        if (searchQuery) {
            filtered = filtered.filter(l => {
                const title = (l.title || '').toLowerCase();
                const cName = (l.class_name || l.className || '').toLowerCase();
                const sName = (l.student_name || '').toLowerCase();
                const sUname = (l.student_username || '').toLowerCase();
                const notes = (l.notes || l.description || '').toLowerCase();
                const trialTag = (l.isTrial || l.is_trial) ? 'пробный урок бесплатный бесплатно' : '';
                const hwTitles = (Array.isArray(l.homeworks) && l.homeworks.length > 0)
                    ? l.homeworks.map(h => (h.title || '').toLowerCase()).join(' ')
                    : (l.homework_title || l.homeworkTitle || '').toLowerCase();
                return title.includes(searchQuery) ||
                       cName.includes(searchQuery) ||
                       sName.includes(searchQuery) ||
                       sUname.includes(searchQuery) ||
                       notes.includes(searchQuery) ||
                       trialTag.includes(searchQuery) ||
                       hwTitles.includes(searchQuery);
            });
        }

        // Обновление счетчиков
        const countCurrentEl = document.getElementById('schedule-count-current');
        const countTotalEl = document.getElementById('schedule-count-total');
        if (countCurrentEl) countCurrentEl.textContent = filtered.length;
        if (countTotalEl) countTotalEl.textContent = baseLessons.length;

        renderLessonsTimeline(filtered);
    }

    function renderLessonsTimeline(lessons) {
        if (!lessonsTimelineContainer) return;

        if (currentScheduleLessons.length === 0) {
            lessonsTimelineContainer.innerHTML = `
                <div style="text-align:center; padding:3.5rem 1rem; background:var(--surface-card); border:1px solid var(--line); border-radius:var(--r); color:var(--muted);">
                    <div style="font-size:2.5rem; margin-bottom:0.75rem;">📅</div>
                    <div style="font-weight:700; font-size:1.1rem; color:var(--ink); margin-bottom:0.4rem;">У вас пока нет запланированных занятий</div>
                    <div style="font-size:0.9rem; margin-bottom:1.25rem;">Нажмите кнопку выше, чтобы назначить урок классу и прикрепить домашку.</div>
                    <button type="button" class="btn btn-emerald btn-sm" onclick="document.getElementById('btn-open-create-lesson').click()">
                        ➕ Запланировать занятие
                    </button>
                </div>
            `;
            return;
        }

        if (lessons.length === 0) {
            lessonsTimelineContainer.innerHTML = `
                <div style="text-align:center; padding:3rem 1rem; background:var(--surface-card); border:1px solid var(--line); border-radius:var(--r); color:var(--muted);">
                    <div style="font-size:2.2rem; margin-bottom:0.5rem;">🔍</div>
                    <div style="font-weight:700; color:var(--ink); font-size:1.05rem; margin-bottom:0.4rem;">По выбранным фильтрам уроки не найдены</div>
                    <div style="font-size:0.85rem; margin-bottom:1.25rem;">Попробуйте изменить параметры фильтрации или сбросить фильтры</div>
                    <button type="button" class="btn btn-secondary btn-sm" id="btn-empty-reset-schedule">
                        ✕ Сбросить фильтры
                    </button>
                </div>
            `;
            document.getElementById('btn-empty-reset-schedule')?.addEventListener('click', resetScheduleFilters);
            return;
        }

        const now = new Date();
        lessonsTimelineContainer.innerHTML = lessons.map(les => {
            const rawDate = les.starts_at || les.scheduled_at || les.scheduledAt;
            const d = rawDate ? new Date(rawDate) : null;
            const isToday = !!(d && (
                d.getFullYear() === now.getFullYear() &&
                d.getMonth() === now.getMonth() &&
                d.getDate() === now.getDate()
            ));
            const dateStr = d ? d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', weekday: 'short' }) : '—';
            const teacherTzOff = (les.teacherTzOffsetMin !== null && les.teacherTzOffsetMin !== undefined)
                ? Number(les.teacherTzOffsetMin)
                : (window.__teacherTzOffsetMin !== undefined && window.__teacherTzOffsetMin !== null
                    ? Number(window.__teacherTzOffsetMin)
                    : (window.StudyTZ ? window.StudyTZ.getBrowserOffsetMin() : -new Date().getTimezoneOffset()));
            const studentTzOff = (les.studentTzOffsetMin !== null && les.studentTzOffsetMin !== undefined)
                ? Number(les.studentTzOffsetMin)
                : null;
            let timeStr = d ? d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : '—';
            let studentTzBadgeHtml = '';
            if (window.StudyTZ && rawDate) {
                const tFmt = window.StudyTZ.convertLessonTime(rawDate, teacherTzOff, teacherTzOff);
                if (tFmt && tFmt.target) timeStr = tFmt.target.time;
                if (studentTzOff !== null && studentTzOff !== teacherTzOff) {
                    const sFmt = window.StudyTZ.convertLessonTime(rawDate, teacherTzOff, studentTzOff);
                    if (sFmt && sFmt.target) {
                        const dayTag = sFmt.dayDiff > 0 ? ' (+1 дн.)' : (sFmt.dayDiff < 0 ? ' (−1 дн.)' : '');
                        studentTzBadgeHtml = `<div style="margin-top:4px;font-size:0.72rem;font-weight:700;color:#0284c7;background:rgba(2,132,199,0.1);border:1px solid rgba(2,132,199,0.28);padding:2px 6px;border-radius:6px;white-space:nowrap;" title="Локальное время ученика">🕒 У ученика: ${sFmt.target.time}${dayTag} (${sFmt.target.label})</div>`;
                    }
                }
            }
            const todayBadge = isToday ? '<span class="lesson-today-pill">Сегодня</span> ' : '';

            const attachedHws = (Array.isArray(les.homeworks) && les.homeworks.length > 0)
                ? les.homeworks
                : ((les.homework_id || les.homeworkId) && (les.homework_title || les.homeworkTitle)
                    ? [{ id: les.homework_id || les.homeworkId, title: les.homework_title || les.homeworkTitle }]
                    : []);
            const cName = les.class_name || les.className || '';
            const notes = les.notes || les.description || '';

            const hwBadgeHtml = attachedHws.map(hw =>
                `<a href="homework.html?id=${hw.id}" target="_blank" class="lesson-hw-badge" title="Смотреть домашнее задание с ответами">👀 Д/З: ${escapeHtml(hw.title)} ↗</a>`
            ).join('');

            let studentBadgeHtml = '';
            if (les.student_id && (les.student_name || les.student_username)) {
                studentBadgeHtml = `<span class="lesson-student-badge student-individual">👤 Индивидуально: ${escapeHtml(les.student_name || les.student_username)}</span>`;
            } else {
                studentBadgeHtml = `<span class="lesson-student-badge student-all">👥 Весь класс</span>`;
            }

            const isPast = d && (d.getTime() < Date.now() - 3600000);
            const isCompleted = !!(les.isCompleted || les.is_completed);
            const isTrial = !!(les.isTrial || les.is_trial);
            const isPaid = !isTrial && !!(les.isPaid || les.is_paid);
            const statusBadge = isCompleted
                ? '<span class="lesson-status-badge status-completed">✅ Проведено</span>'
                : (isPast ? '<span class="lesson-status-badge status-past">Прошедший</span>' : '<span class="lesson-status-badge status-planned">Запланирован</span>');

            const paymentBadgeHtml = isTrial
                ? '<span class="lesson-payment-badge pay-trial" title="Пробный урок проводится бесплатно и не учитывается в оплате">🎁 Пробный · Бесплатно</span>'
                : (isPaid
                    ? '<span class="lesson-payment-badge pay-paid" title="Занятие оплачено">💳 Оплачено</span>'
                    : '<span class="lesson-payment-badge pay-unpaid" title="Занятие ещё не оплачено">⚠️ Не оплачено</span>');

            const paymentActionHtml = isTrial
                ? `<span class="lesson-action-free-pill" title="Пробный урок проводится бесплатно — оплата не требуется (изменить можно через ✏️)">🎁 Бесплатно</span>`
                : `<button type="button" class="btn btn-sm ${isPaid ? 'btn-emerald' : 'btn-secondary'} btn-toggle-lesson-paid" data-lesson-id="${les.id}" data-paid="${isPaid ? '1' : '0'}" title="${isPaid ? 'Снять отметку об оплате' : 'Отметить как оплаченное занятие'}">
                            ${isPaid ? '💳 Оплачено' : '💳 Не оплачено'}
                        </button>`;

            return `
                <div class="lesson-card ${isToday ? 'lesson-card-today' : ''} ${isCompleted ? 'lesson-card-completed' : ''} ${isTrial ? 'lesson-card-trial' : ''}" id="lesson-card-${les.id}" style="${isPast && !isCompleted ? 'opacity:0.8;' : ''}">
                    <div class="lesson-time-box">
                        <div class="lesson-time-main">${timeStr}</div>
                        <div class="lesson-time-sub">${todayBadge}${dateStr}</div>
                        ${studentTzBadgeHtml}
                    </div>
                    <div class="lesson-info">
                        <div class="lesson-title">
                            <span class="lesson-title-text">${escapeHtml(les.title)}</span>
                            ${statusBadge}
                        </div>
                        <div class="lesson-badges-row">
                            <span class="lesson-class-badge">🏫 ${escapeHtml(cName)}</span>
                            ${studentBadgeHtml}
                            ${paymentBadgeHtml}
                            ${hwBadgeHtml}
                            ${notes ? `<span class="lesson-notes">${escapeHtml(notes)}</span>` : ''}
                        </div>
                    </div>
                    <div class="lesson-actions">
                        <button type="button" class="btn btn-sm ${isCompleted ? 'btn-emerald' : 'btn-secondary'} btn-toggle-lesson-complete" data-lesson-id="${les.id}" data-completed="${isCompleted ? '1' : '0'}" title="${isCompleted ? 'Снять отметку о проведении' : 'Отметить как проведённое занятие'}">
                            ${isCompleted ? '✓ Проведено' : '⏳ Провести'}
                        </button>
                        ${paymentActionHtml}
                        <button type="button" class="btn btn-secondary btn-sm btn-edit-lesson" data-lesson-id="${les.id}" title="Редактировать занятие">
                            ✏️
                        </button>
                        <button type="button" class="btn btn-danger-outline btn-sm btn-delete-lesson" data-lesson-id="${les.id}" title="Отменить занятие">
                            🗑️
                        </button>
                    </div>
                </div>
            `;
        }).join('');

        attachLessonActionListeners();
    }

    function attachLessonActionListeners() {
        if (!lessonsTimelineContainer) return;

        // Attach completion toggle listeners
        lessonsTimelineContainer.querySelectorAll('.btn-toggle-lesson-complete').forEach(b => {
            b.addEventListener('click', async () => {
                const lid = b.getAttribute('data-lesson-id');
                const wasCompleted = b.getAttribute('data-completed') === '1';
                try {
                    const res = await fetch(`/api/teacher/lessons/${lid}/toggle-conducted`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ isCompleted: !wasCompleted })
                    });
                    const d = await res.json();
                    if (d.success) {
                        showToast(!wasCompleted ? 'Занятие отмечено проведённым!' : 'Отметка о проведении снята');
                        loadSchedule();
                    } else {
                        alert(d.error || 'Ошибка обновления статуса занятия');
                    }
                } catch(e) {
                    alert('Ошибка сети при обновлении статуса занятия');
                }
            });
        });

        // Attach payment toggle listeners
        lessonsTimelineContainer.querySelectorAll('.btn-toggle-lesson-paid').forEach(b => {
            b.addEventListener('click', async () => {
                const lid = b.getAttribute('data-lesson-id');
                const wasPaid = b.getAttribute('data-paid') === '1';
                try {
                    const res = await fetch(`/api/teacher/lessons/${lid}/toggle-payment`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ isPaid: !wasPaid })
                    });
                    const d = await res.json();
                    if (d.success) {
                        showToast(!wasPaid ? 'Занятие отмечено как оплаченное!' : 'Отметка об оплате снята');
                        loadSchedule();
                    } else {
                        alert(d.error || 'Ошибка обновления статуса оплаты');
                    }
                } catch(e) {
                    alert('Ошибка сети при обновлении статуса оплаты');
                }
            });
        });

        // Attach edit listeners
        lessonsTimelineContainer.querySelectorAll('.btn-edit-lesson').forEach(b => {
            b.addEventListener('click', async () => {
                const lid = parseInt(b.getAttribute('data-lesson-id'), 10);
                const les = currentScheduleLessons.find(l => (l.id === lid));
                if (!les) return;

                document.getElementById('lesson-edit-id').value = String(les.id);
                document.getElementById('modal-lesson-title').textContent = 'Редактировать занятие';
                document.getElementById('btn-submit-lesson').textContent = 'Сохранить изменения';

                await populateLessonModalSelects();

                const cid = String(les.class_id || les.classId || '');
                lessonTargetClass.value = cid;

                // Populate students for selected class and select the lesson student
                const targetStudentId = les.student_id || les.studentId;
                if (cid) {
                    try {
                        const res = await fetch(`/api/teacher/classes/${cid}`, { cache: 'no-store' });
                        const data = await res.json();
                        if (data.success && data.class && Array.isArray(data.class.students)) {
                            if (data.class.students.length > 0) {
                                lessonTargetStudent.innerHTML = '<option value="">👥 Всему классу (групповой урок)</option>' +
                                    data.class.students.map(s => `<option value="${s.id}">👤 Индивидуально: ${escapeHtml(s.display_name || s.username)} (@${escapeHtml(s.username)})</option>`).join('');
                            } else {
                                lessonTargetStudent.innerHTML = '<option value="">👥 Всему классу (в классе пока нет учеников)</option>';
                            }
                        }
                    } catch(e) {}
                }
                lessonTargetStudent.value = targetStudentId ? String(targetStudentId) : '';
                await updateLessonMethodicalPlanTopics();

                document.getElementById('lesson-input-title').value = les.title || '';

                // Format datetime to YYYY-MM-DDTHH:MM local
                const rawDt = les.starts_at || les.scheduled_at || les.scheduledAt;
                if (rawDt) {
                    const dt = new Date(rawDt);
                    const localIso = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
                    document.getElementById('lesson-input-date').value = localIso;
                } else {
                    document.getElementById('lesson-input-date').value = '';
                }

                if (Array.isArray(les.homeworkIds) && les.homeworkIds.length > 0) {
                    selectedLessonHomeworkIds = les.homeworkIds.map(Number).filter(n => n > 0);
                } else if (Array.isArray(les.homeworks) && les.homeworks.length > 0) {
                    selectedLessonHomeworkIds = les.homeworks.map(h => Number(h.id)).filter(n => n > 0);
                } else if (les.homework_id || les.homeworkId) {
                    selectedLessonHomeworkIds = [Number(les.homework_id || les.homeworkId)];
                } else {
                    selectedLessonHomeworkIds = [];
                }
                renderAttachedLessonHomeworks();
                refreshLessonAttachHwSelectOptions();
                document.getElementById('lesson-input-notes').value = les.notes || les.description || '';
                const editTrialCb = document.getElementById('lesson-input-trial');
                if (editTrialCb) editTrialCb.checked = Boolean(les.isTrial || les.is_trial);

                modalCreateLesson.showModal();
            });
        });

        // Attach delete listeners
        lessonsTimelineContainer.querySelectorAll('.btn-delete-lesson').forEach(b => {
            b.addEventListener('click', async () => {
                const lid = b.getAttribute('data-lesson-id');
                if (!confirm('Отменить и удалить это занятие из расписания?')) return;
                try {
                    const delRes = await fetch(`/api/teacher/lessons/${lid}`, { method: 'DELETE' });
                    const delData = await delRes.json();
                    if (delData.success) {
                        showToast('Занятие отменено');
                        loadSchedule();
                    } else {
                        alert(delData.error || 'Ошибка при удалении урока');
                    }
                } catch(e) { alert('Ошибка сети'); }
            });
        });
    }


    // =========================================================================
    // HOMEWORK CONSTRUCTOR
    // =========================================================================
    const hwTargetClass = document.getElementById('hw-target-class');
    const hwTargetStudent = document.getElementById('hw-target-student');
    const hwSpacedReviewBox = document.getElementById('hw-spaced-review-box');

    async function loadStudentSpacedReviews(studentId) {
        if (!hwSpacedReviewBox) return;
        const sid = String(studentId || '').trim();
        if (!sid) {
            hwSpacedReviewBox.style.display = 'none';
            hwSpacedReviewBox.innerHTML = '';
            return;
        }
        try {
            const res = await fetch(`/api/methodical-plans?student_id=${encodeURIComponent(sid)}`, { cache: 'no-store' });
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const data = await res.json();
            const plans = Array.isArray(data.plans) ? data.plans : [];
            if (!plans.length || !window.MethodicalPlan || typeof window.MethodicalPlan.getReviewSummary !== 'function') {
                hwSpacedReviewBox.style.display = 'none';
                hwSpacedReviewBox.innerHTML = '';
                return;
            }
            // Берём первый план ученика с невыполненными повторениями (или самый свежий)
            let targetPlan = null;
            let summary = null;
            for (const p of plans) {
                const s = window.MethodicalPlan.getReviewSummary(p);
                if (s.dueNow.length > 0 || s.upcomingSoon.length > 0) {
                    targetPlan = p;
                    summary = s;
                    break;
                }
            }
            if (!targetPlan || !summary || (summary.dueNow.length === 0 && summary.upcomingSoon.length === 0)) {
                hwSpacedReviewBox.style.display = 'none';
                hwSpacedReviewBox.innerHTML = '';
                return;
            }
            if (hwTargetStudent && String(hwTargetStudent.value || '').trim() !== sid) return;

            const studentLabel = hwTargetStudent && hwTargetStudent.selectedOptions && hwTargetStudent.selectedOptions[0]
                ? hwTargetStudent.selectedOptions[0].textContent.trim()
                : (targetPlan.studentName || '');

            hwSpacedReviewBox.style.display = 'block';
            hwSpacedReviewBox.innerHTML = `
                <div style="padding:12px 14px; border-radius:10px; border:1px solid ${summary.dueNow.length ? 'rgba(245, 158, 11, 0.45)' : 'rgba(59, 130, 246, 0.35)'}; background:${summary.dueNow.length ? 'rgba(245, 158, 11, 0.08)' : 'rgba(59, 130, 246, 0.06)'};">
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-bottom:6px;">
                        <strong style="font-size:0.86rem;">
                            ${summary.dueNow.length ? `🔁 Пора повторить в ДЗ (${summary.dueNow.length})` : '⏳ Скоро повторение в ДЗ'}
                        </strong>
                        <button type="button" class="btn btn-secondary btn-sm" id="btn-hw-open-student-plan" style="font-size:0.75rem; padding:3px 9px;">
                            📋 Открыть план
                        </button>
                    </div>
                    ${summary.dueNow.map(item => `
                        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; padding:6px 8px; border-radius:7px; background:rgba(128,128,128,0.08); margin-top:5px;">
                            <div style="flex:1; min-width:180px;">
                                <div style="font-size:0.84rem; font-weight:700;">${escapeHtml(item.title)}</div>
                                <div style="font-size:0.74rem; color:var(--muted);">
                                    ${item.label}${item.diffDays < 0 ? ` · просрочено на ${Math.abs(item.diffDays)} дн.` : ' · сегодня'}
                                </div>
                            </div>
                            <button type="button" class="btn btn-secondary btn-sm btn-hw-mark-review"
                                data-topic-idx="${item.topicIdx}" data-interval="${item.intervalDays}"
                                style="font-size:0.74rem; padding:4px 9px; white-space:nowrap;">
                                ✓ Включено в ДЗ
                            </button>
                        </div>
                    `).join('')}
                    ${summary.upcomingSoon.length ? `
                        <div style="margin-top:8px; font-size:0.76rem; color:var(--muted);">
                            Ближайшие: ${summary.upcomingSoon.map(i => `<strong>${escapeHtml(i.title)}</strong> (${i.intervalDays === 7 ? '+7д' : '+30д'} · ${i.shortDate})`).join(', ')}
                        </div>
                    ` : ''}
                </div>
            `;

            hwSpacedReviewBox.querySelector('#btn-hw-open-student-plan')?.addEventListener('click', () => {
                if (window.MethodicalPlan && typeof window.MethodicalPlan.openForStudent === 'function') {
                    window.MethodicalPlan.openForStudent(sid, studentLabel);
                }
            });

            hwSpacedReviewBox.querySelectorAll('.btn-hw-mark-review').forEach(btn => {
                btn.addEventListener('click', async () => {
                    const tIdx = parseInt(btn.getAttribute('data-topic-idx'), 10);
                    const interval = parseInt(btn.getAttribute('data-interval'), 10);
                    if (!targetPlan || !targetPlan.id || !Array.isArray(targetPlan.topics) || !targetPlan.topics[tIdx]) return;
                    btn.disabled = true;
                    btn.textContent = 'Сохранение...';
                    try {
                        if (interval === 7) targetPlan.topics[tIdx].review7Done = true;
                        if (interval === 30) targetPlan.topics[tIdx].review30Done = true;
                        const putRes = await fetch(`/api/methodical-plans/${targetPlan.id}`, {
                            method: 'PUT',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(targetPlan)
                        });
                        if (!putRes.ok) throw new Error('HTTP ' + putRes.status);
                        showToast('Повторение отмечено в методическом плане!');
                        await loadStudentSpacedReviews(sid);
                    } catch (e) {
                        btn.disabled = false;
                        btn.textContent = '✓ Включено в ДЗ';
                        alert('Не удалось обновить методический план: ' + e.message);
                    }
                });
            });
        } catch (err) {
            hwSpacedReviewBox.style.display = 'none';
            hwSpacedReviewBox.innerHTML = '';
        }
    }
    const hwInputTitle = document.getElementById('hw-input-title');
    const hwInputSubject = document.getElementById('hw-input-subject');
    const hwInputDeadline = document.getElementById('hw-input-deadline');
    const hwInputDesc = document.getElementById('hw-input-desc');
    const hwInputConspect = document.getElementById('hw-input-conspect');
    const btnAddConspect = document.getElementById('btn-add-conspect');
    const hwConspectsList = document.getElementById('hw-conspects-list');
    let selectedConspectUrls = [];

    function parseConspectUrls(raw) {
        if (Array.isArray(raw)) {
            return raw.map(u => String(u || '').trim()).filter(Boolean);
        }
        const str = String(raw || '').trim();
        if (!str) return [];
        if (str.startsWith('[')) {
            try {
                const parsed = JSON.parse(str);
                if (Array.isArray(parsed)) {
                    return parsed.map(u => String(u || '').trim()).filter(Boolean);
                }
            } catch (_) { /* fallback to single string */ }
        }
        return [str];
    }

    function serializeConspectUrls(urls) {
        const clean = (Array.isArray(urls) ? urls : []).map(u => String(u || '').trim()).filter(Boolean);
        if (clean.length === 0) return '';
        if (clean.length === 1) return clean[0];
        return JSON.stringify(clean);
    }

    function getConspectLabel(url) {
        if (hwInputConspect) {
            const opt = Array.from(hwInputConspect.options).find(o => o.value === url);
            if (opt) return opt.textContent.trim();
        }
        return url.split('/').pop() || url;
    }

    function renderSelectedConspects() {
        if (!hwConspectsList) return;
        hwConspectsList.innerHTML = selectedConspectUrls.map((url, idx) => `
            <span class="conspect-chip" style="display:inline-flex; align-items:center; gap:6px; padding:4px 10px; border-radius:9999px; font-size:0.82rem; font-weight:600; background:rgba(16, 185, 129, 0.14); color:#10b981; border:1px solid rgba(16, 185, 129, 0.32);">
                <span>📖 ${escapeHtml(getConspectLabel(url))}</span>
                <button type="button" data-remove-conspect="${idx}" title="Убрать конспект" style="background:transparent; border:none; color:inherit; cursor:pointer; font-size:1rem; line-height:1; padding:0 2px;">×</button>
            </span>
        `).join('');
        hwConspectsList.querySelectorAll('[data-remove-conspect]').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = parseInt(btn.getAttribute('data-remove-conspect'), 10);
                if (!isNaN(idx)) {
                    selectedConspectUrls.splice(idx, 1);
                    renderSelectedConspects();
                }
            });
        });
    }

    function addConspectFromSelect() {
        if (!hwInputConspect) return;
        const val = hwInputConspect.value.trim();
        if (!val) return;
        if (!selectedConspectUrls.includes(val)) {
            selectedConspectUrls.push(val);
            renderSelectedConspects();
        }
        hwInputConspect.value = '';
    }

    if (hwInputConspect) {
        hwInputConspect.addEventListener('change', addConspectFromSelect);
    }
    if (btnAddConspect) {
        btnAddConspect.addEventListener('click', addConspectFromSelect);
    }

    // --- Шпаргалки к домашнему заданию ---
    const hwInputCheatsheet = document.getElementById('hw-input-cheatsheet');
    const btnAddCheatsheet = document.getElementById('btn-add-cheatsheet');
    const hwCheatsheetsList = document.getElementById('hw-cheatsheets-list');
    const hwCheatsheetsQuickPicks = document.getElementById('hw-cheatsheets-quick-picks');
    const btnToggleCustomCs = document.getElementById('btn-toggle-custom-cheatsheet');
    const hwCustomCsForm = document.getElementById('hw-custom-cheatsheet-form');
    const hwCustomCsTitle = document.getElementById('hw-custom-cs-title');
    const hwCustomCsContent = document.getElementById('hw-custom-cs-content');
    const btnCancelCustomCs = document.getElementById('btn-cancel-custom-cs');
    const btnSaveCustomCs = document.getElementById('btn-save-custom-cs');
    const MAX_HW_CHEATSHEETS = 8;
    const QUICK_PICK_CS_IDS = ['oge_math_ref', 'trig_circle', 'trig_formulas', 'planimetry', 'stereometry', 'fsu_powers_roots', 'quadratic_progressions'];
    let selectedCheatsheets = [];

    function getCheatsheetItemId(item) {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object') return String(item.id || '');
        return '';
    }

    function populateCheatsheetSelect() {
        if (!hwInputCheatsheet || !window.HwCheatsheets) return;
        const groups = new Map();
        window.HwCheatsheets.LIBRARY.forEach(item => {
            const g = item.group || 'Другое';
            if (!groups.has(g)) groups.set(g, []);
            groups.get(g).push(item);
        });
        hwInputCheatsheet.innerHTML = '<option value="">— Выберите шпаргалку (окружность, формулы…) —</option>';
        groups.forEach((items, groupName) => {
            const og = document.createElement('optgroup');
            og.label = groupName;
            items.forEach(it => {
                const opt = document.createElement('option');
                opt.value = it.id;
                opt.textContent = `${it.icon} ${it.title}`;
                og.appendChild(opt);
            });
            hwInputCheatsheet.appendChild(og);
        });
    }

    function renderCheatsheetQuickPicks() {
        if (!hwCheatsheetsQuickPicks || !window.HwCheatsheets) return;
        const activeIds = new Set(selectedCheatsheets.map(getCheatsheetItemId));
        hwCheatsheetsQuickPicks.innerHTML = QUICK_PICK_CS_IDS.map(id => {
            const item = window.HwCheatsheets.getById(id);
            if (!item) return '';
            const cls = activeIds.has(id) ? 'hwcs-quick-pick is-selected' : 'hwcs-quick-pick';
            return `<button type="button" class="${cls}" data-quick-cs="${escapeHtml(id)}">${activeIds.has(id) ? '✓ ' : '+ '}${escapeHtml(item.icon)} ${escapeHtml(item.title.split(':')[0])}</button>`;
        }).join('');
        hwCheatsheetsQuickPicks.querySelectorAll('[data-quick-cs]').forEach(btn => {
            btn.addEventListener('click', () => {
                const id = btn.getAttribute('data-quick-cs');
                const idx = selectedCheatsheets.findIndex(it => getCheatsheetItemId(it) === id);
                if (idx >= 0) {
                    selectedCheatsheets.splice(idx, 1);
                } else {
                    if (selectedCheatsheets.length >= MAX_HW_CHEATSHEETS) {
                        alert(`Можно прикрепить не более ${MAX_HW_CHEATSHEETS} шпаргалок к одному Д/З.`);
                        return;
                    }
                    selectedCheatsheets.push(id);
                }
                renderSelectedCheatsheets();
            });
        });
    }

    function renderSelectedCheatsheets() {
        if (!hwCheatsheetsList) return;
        hwCheatsheetsList.innerHTML = selectedCheatsheets.map((item, idx) => {
            const meta = window.HwCheatsheets
                ? window.HwCheatsheets.getItemMeta(item)
                : { id: getCheatsheetItemId(item), icon: '📎', title: getCheatsheetItemId(item) };
            return `
                <span class="hwcs-teacher-chip">
                    <span>${escapeHtml(meta.icon)} ${escapeHtml(meta.title)}</span>
                    <button type="button" data-preview-cs="${idx}" title="Предпросмотр шпаргалки" aria-label="Предпросмотр шпаргалки">👁</button>
                    <button type="button" data-remove-cs="${idx}" title="Убрать шпаргалку" aria-label="Убрать шпаргалку">×</button>
                </span>
            `;
        }).join('');

        hwCheatsheetsList.querySelectorAll('[data-preview-cs]').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = parseInt(btn.getAttribute('data-preview-cs'), 10);
                if (!isNaN(idx) && window.HwCheatsheets) {
                    const targetId = getCheatsheetItemId(selectedCheatsheets[idx]);
                    window.HwCheatsheets.openDrawer(selectedCheatsheets, targetId, { mode: 'modal' });
                }
            });
        });

        hwCheatsheetsList.querySelectorAll('[data-remove-cs]').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = parseInt(btn.getAttribute('data-remove-cs'), 10);
                if (!isNaN(idx)) {
                    selectedCheatsheets.splice(idx, 1);
                    renderSelectedCheatsheets();
                }
            });
        });

        renderCheatsheetQuickPicks();
    }

    function addCheatsheetFromSelect() {
        if (!hwInputCheatsheet) return;
        const val = hwInputCheatsheet.value.trim();
        if (!val) return;
        if (selectedCheatsheets.some(it => getCheatsheetItemId(it) === val)) {
            hwInputCheatsheet.value = '';
            return;
        }
        if (selectedCheatsheets.length >= MAX_HW_CHEATSHEETS) {
            alert(`Можно прикрепить не более ${MAX_HW_CHEATSHEETS} шпаргалок к одному Д/З.`);
            hwInputCheatsheet.value = '';
            return;
        }
        selectedCheatsheets.push(val);
        hwInputCheatsheet.value = '';
        renderSelectedCheatsheets();
    }

    function resetCheatsheetsState() {
        selectedCheatsheets = [];
        if (hwInputCheatsheet) hwInputCheatsheet.value = '';
        if (hwCustomCsForm) hwCustomCsForm.style.display = 'none';
        if (hwCustomCsTitle) hwCustomCsTitle.value = '';
        if (hwCustomCsContent) hwCustomCsContent.value = '';
        renderSelectedCheatsheets();
    }

    populateCheatsheetSelect();
    renderSelectedCheatsheets();

    if (hwInputCheatsheet) hwInputCheatsheet.addEventListener('change', addCheatsheetFromSelect);
    if (btnAddCheatsheet) btnAddCheatsheet.addEventListener('click', addCheatsheetFromSelect);
    if (btnToggleCustomCs && hwCustomCsForm) {
        btnToggleCustomCs.addEventListener('click', () => {
            const visible = hwCustomCsForm.style.display !== 'none';
            hwCustomCsForm.style.display = visible ? 'none' : 'flex';
            if (!visible && hwCustomCsTitle) hwCustomCsTitle.focus();
        });
    }
    if (btnCancelCustomCs && hwCustomCsForm) {
        btnCancelCustomCs.addEventListener('click', () => {
            hwCustomCsForm.style.display = 'none';
            if (hwCustomCsTitle) hwCustomCsTitle.value = '';
            if (hwCustomCsContent) hwCustomCsContent.value = '';
        });
    }
    if (btnSaveCustomCs) {
        btnSaveCustomCs.addEventListener('click', () => {
            const title = (hwCustomCsTitle ? hwCustomCsTitle.value : '').trim();
            const content = (hwCustomCsContent ? hwCustomCsContent.value : '').trim();
            if (!title && !content) {
                alert('Введите название или текст шпаргалки.');
                return;
            }
            if (selectedCheatsheets.length >= MAX_HW_CHEATSHEETS) {
                alert(`Можно прикрепить не более ${MAX_HW_CHEATSHEETS} шпаргалок к одному Д/З.`);
                return;
            }
            selectedCheatsheets.push({
                type: 'custom',
                id: 'custom_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
                title: (title || 'Шпаргалка от учителя').slice(0, 80),
                content: content.slice(0, 4000)
            });
            if (hwCustomCsTitle) hwCustomCsTitle.value = '';
            if (hwCustomCsContent) hwCustomCsContent.value = '';
            if (hwCustomCsForm) hwCustomCsForm.style.display = 'none';
            renderSelectedCheatsheets();
        });
    }
    const genTrainerType = document.getElementById('gen-trainer-type');
    const genFilterSubject = document.getElementById('gen-filter-subject');
    const genFilterGrade = document.getElementById('gen-filter-grade');
    const genTrainerCount = document.getElementById('gen-trainer-count');
    const mixTopicsList = document.getElementById('mix-topics-list');
    const mixTasksPerTopic = document.getElementById('mix-tasks-per-topic');
    const mixSelectedBadge = document.getElementById('mix-selected-badge');
    const mixSummaryHint = document.getElementById('mix-summary-hint');
    const btnMixSelectAll = document.getElementById('btn-mix-select-all');
    const btnMixClearAll = document.getElementById('btn-mix-clear-all');
    const btnGenerateMix = document.getElementById('btn-generate-mix');

    const selectedMixTypes = new Set();

    if (genTrainerType && genFilterSubject && genFilterGrade) {
        const allTrainerOptgroups = Array.from(genTrainerType.querySelectorAll('optgroup'))
            .map(og => og.cloneNode(true));

        const gradeLabels = {
            '1_4': '1–3 класс',
            '5': '5 класс',
            '6': '6 класс',
            '7': '7 класс',
            '8': '8 класс',
            'oge': '9 класс (ОГЭ)',
            '10_11': '10–11 класс',
            'base': 'Базовая арифметика'
        };

        const subjectDisplayNames = {
            'math': 'Математика',
            'inf': 'Информатика',
            'physics': 'Физика'
        };

        function syncSubjectFromTrainer() {
            if (!hwInputSubject) return;
            const selectedOpt = genTrainerType.options[genTrainerType.selectedIndex];
            const optgroup = selectedOpt ? selectedOpt.parentElement : null;
            const subjectCode = (optgroup && optgroup.dataset && optgroup.dataset.subject)
                || (genFilterSubject.value !== 'all' ? genFilterSubject.value : '');
            if (subjectCode && subjectDisplayNames[subjectCode]) {
                hwInputSubject.value = subjectDisplayNames[subjectCode];
            }
        }

        function updateMixSummary() {
            if (!mixTopicsList) return;
            const visibleCheckboxes = Array.from(mixTopicsList.querySelectorAll('input[type="checkbox"]'));
            const checkedCount = visibleCheckboxes.filter(cb => cb.checked).length;
            const perTopic = mixTasksPerTopic
                ? Math.max(1, Math.min(10, parseInt(mixTasksPerTopic.value, 10) || 2))
                : 2;

            if (mixSelectedBadge) {
                mixSelectedBadge.textContent = `Выбрано: ${checkedCount}`;
            }
            if (mixSummaryHint) {
                if (checkedCount === 0) {
                    mixSummaryHint.textContent = 'Выберите хотя бы одну тему выше.';
                } else {
                    mixSummaryHint.textContent = `Будет добавлено: ${checkedCount * perTopic} задач (${checkedCount} тем × ${perTopic})`;
                }
            }
        }

        function renderMixTopicsList(matchingGroups) {
            if (!mixTopicsList) return;
            const items = [];
            matchingGroups.forEach(og => {
                const subjectCode = og.dataset.subject || '';
                Array.from(og.querySelectorAll('option')).forEach(opt => {
                    if (opt.value.endsWith('_all') || opt.value.startsWith('mult_')) {
                        items.push({
                            value: opt.value,
                            label: opt.textContent.trim(),
                            subject: subjectCode
                        });
                    }
                });
            });

            if (items.length === 0) {
                mixTopicsList.innerHTML = '<div style="font-size:0.8rem; color:var(--muted); padding:6px;">Нет тем для выбранных фильтров</div>';
                updateMixSummary();
                return;
            }

            mixTopicsList.innerHTML = items.map(item => {
                const checked = selectedMixTypes.has(item.value) ? 'checked' : '';
                return `
                    <label style="display:flex; align-items:flex-start; gap:8px; padding:6px 8px; border-radius:6px; cursor:pointer; font-size:0.8rem; line-height:1.3; color:var(--ink); background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.06);">
                        <input type="checkbox" class="mix-topic-checkbox" value="${escapeHtml(item.value)}" data-subject="${escapeHtml(item.subject)}" ${checked} style="margin-top:2px; accent-color: var(--accent-emerald);">
                        <span>${escapeHtml(item.label)}</span>
                    </label>
                `;
            }).join('');

            mixTopicsList.querySelectorAll('.mix-topic-checkbox').forEach(cb => {
                cb.addEventListener('change', () => {
                    if (cb.checked) {
                        selectedMixTypes.add(cb.value);
                    } else {
                        selectedMixTypes.delete(cb.value);
                    }
                    updateMixSummary();
                });
            });

            updateMixSummary();
        }

        function updateGradeFilterOptions() {
            const subject = genFilterSubject.value;
            const prevGrade = genFilterGrade.value;
            const availableGrades = [];

            allTrainerOptgroups.forEach(og => {
                if (subject !== 'all' && og.dataset.subject !== subject) return;
                const g = og.dataset.grade;
                if (g && !availableGrades.includes(g)) {
                    availableGrades.push(g);
                }
            });

            const order = ['1_4', '5', '7', 'oge', 'base'];
            availableGrades.sort((a, b) => order.indexOf(a) - order.indexOf(b));

            genFilterGrade.innerHTML = '<option value="all">Все классы</option>' +
                availableGrades.map(g => `<option value="${g}">${gradeLabels[g] || g}</option>`).join('');

            if (prevGrade !== 'all' && availableGrades.includes(prevGrade)) {
                genFilterGrade.value = prevGrade;
            } else {
                genFilterGrade.value = 'all';
            }
        }

        function filterTrainerOptions() {
            const subject = genFilterSubject.value;
            const grade = genFilterGrade.value;
            const prevValue = genTrainerType.value;

            const matchingGroups = allTrainerOptgroups.filter(og => {
                const matchSubject = subject === 'all' || og.dataset.subject === subject;
                const matchGrade = grade === 'all' || og.dataset.grade === grade;
                return matchSubject && matchGrade;
            });

            genTrainerType.innerHTML = '';
            let optionCount = 0;
            let hasPrevValue = false;

            matchingGroups.forEach(og => {
                const cloned = og.cloneNode(true);
                const opts = cloned.querySelectorAll('option');
                optionCount += opts.length;
                opts.forEach(opt => {
                    if (opt.value === prevValue) hasPrevValue = true;
                });
                genTrainerType.appendChild(cloned);
            });

            if (hasPrevValue) {
                genTrainerType.value = prevValue;
            } else if (genTrainerType.options.length > 0) {
                genTrainerType.selectedIndex = 0;
            }

            if (genTrainerCount) {
                genTrainerCount.textContent = `(доступно: ${optionCount})`;
            }

            renderMixTopicsList(matchingGroups);
        }

        genFilterSubject.addEventListener('change', () => {
            updateGradeFilterOptions();
            filterTrainerOptions();
            syncSubjectFromTrainer();
        });

        genFilterGrade.addEventListener('change', () => {
            filterTrainerOptions();
            syncSubjectFromTrainer();
        });

        genTrainerType.addEventListener('change', syncSubjectFromTrainer);

        if (btnMixSelectAll && mixTopicsList) {
            btnMixSelectAll.addEventListener('click', () => {
                mixTopicsList.querySelectorAll('.mix-topic-checkbox').forEach(cb => {
                    cb.checked = true;
                    selectedMixTypes.add(cb.value);
                });
                updateMixSummary();
            });
        }

        if (btnMixClearAll && mixTopicsList) {
            btnMixClearAll.addEventListener('click', () => {
                mixTopicsList.querySelectorAll('.mix-topic-checkbox').forEach(cb => {
                    cb.checked = false;
                    selectedMixTypes.delete(cb.value);
                });
                updateMixSummary();
            });
        }

        if (mixTasksPerTopic) {
            mixTasksPerTopic.addEventListener('input', updateMixSummary);
        }

        updateGradeFilterOptions();
        filterTrainerOptions();
    }
    const genTasksCount = document.getElementById('gen-tasks-count');
    const btnGenerateTasks = document.getElementById('btn-generate-tasks');
    const draftTasksList = document.getElementById('draft-tasks-list');
    const draftCountBadge = document.getElementById('draft-count-badge');
    const btnClearDraftTasks = document.getElementById('btn-clear-draft-tasks');
    const btnPublishHomework = document.getElementById('btn-publish-homework');
    const btnAddManualTask = document.getElementById('btn-add-manual-task');

    let editingHomeworkId = null;
    let selectedHwType = 'homework';
    const hwTypeSelector = document.getElementById('hw-type-selector');
    const hwCheckpointSettings = document.getElementById('hw-checkpoint-settings');
    const hwInputPassThreshold = document.getElementById('hw-input-pass-threshold');
    const hwEditModeBanner = document.getElementById('hw-edit-mode-banner');
    const hwEditModeBadge = document.getElementById('hw-edit-mode-badge');
    const hwEditModeSubtitle = document.getElementById('hw-edit-mode-subtitle');
    const btnCancelEditHw = document.getElementById('btn-cancel-edit-hw');

    function setConstructorHwType(type, thresholdVal = 70) {
        selectedHwType = (type === 'checkpoint') ? 'checkpoint' : 'homework';
        if (hwTypeSelector) {
            hwTypeSelector.querySelectorAll('.hw-type-btn').forEach(btn => {
                const isAct = btn.getAttribute('data-hw-type') === selectedHwType;
                btn.classList.toggle('active', isAct);
                if (isAct) {
                    const accentCol = selectedHwType === 'checkpoint' ? 'var(--accent-gold)' : 'var(--accent)';
                    const bgCol = selectedHwType === 'checkpoint' ? 'rgba(245,158,11,0.14)' : 'rgba(99,102,241,0.12)';
                    btn.style.border = `2px solid ${accentCol}`;
                    btn.style.background = bgCol;
                    btn.style.color = 'var(--ink)';
                } else {
                    btn.style.border = '';
                    btn.style.background = '';
                    btn.style.color = '';
                }
            });
        }
        if (hwCheckpointSettings) {
            hwCheckpointSettings.style.display = (selectedHwType === 'checkpoint') ? 'block' : 'none';
        }
        if (hwInputPassThreshold && thresholdVal !== null && thresholdVal !== undefined) {
            hwInputPassThreshold.value = String(thresholdVal);
        }
        if (btnPublishHomework) {
            if (editingHomeworkId) {
                btnPublishHomework.textContent = selectedHwType === 'checkpoint'
                    ? '💾 Сохранить контрольную точку'
                    : '💾 Сохранить изменения в задании';
            } else {
                btnPublishHomework.textContent = selectedHwType === 'checkpoint'
                    ? '🏁 Опубликовать контрольную точку'
                    : '🚀 Опубликовать домашнее задание';
            }
        }
    }

    if (hwTypeSelector) {
        hwTypeSelector.querySelectorAll('.hw-type-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                setConstructorHwType(btn.getAttribute('data-hw-type'), hwInputPassThreshold ? hwInputPassThreshold.value : 70);
            });
        });
    }
    document.querySelectorAll('.cp-threshold-preset').forEach(btn => {
        btn.addEventListener('click', () => {
            if (hwInputPassThreshold) {
                hwInputPassThreshold.value = btn.getAttribute('data-val') || '70';
            }
        });
    });

    async function populateClassesSelect(targetClassId = null) {
        if (!hwTargetClass) return;
        try {
            const res = await fetch('/api/teacher/classes', { cache: 'no-store' });
            const data = await res.json();
            if (data.success && Array.isArray(data.classes)) {
                const currentVal = (targetClassId != null && targetClassId !== '') ? String(targetClassId) : hwTargetClass.value;
                hwTargetClass.innerHTML = '<option value="">Выберите класс...</option>' +
                    data.classes.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
                if (currentVal) {
                    hwTargetClass.value = currentVal;
                }
            }
        } catch(e) {
            console.error('Error populating classes select', e);
        }
    }

    async function loadStudentsForHwClass(classId, selectedStudentId = null) {
        if (!hwTargetStudent) return;
        hwTargetStudent.innerHTML = '<option value="">👥 Всему классу (все ученики)</option>';
        if (!classId) {
            syncFullBankLink();
            return;
        }

        try {
            const res = await fetch(`/api/teacher/classes/${classId}`, { cache: 'no-store' });
            const data = await res.json();
            if (data.success && data.class && Array.isArray(data.class.students)) {
                if (data.class.students.length > 0) {
                    hwTargetStudent.innerHTML = '<option value="">👥 Всему классу (все ученики)</option>' +
                        data.class.students.map(s => `<option value="${s.id}">👤 Индивидуально: ${escapeHtml(s.displayName || s.display_name || s.username)} (@${escapeHtml(s.username)})</option>`).join('');
                } else {
                    hwTargetStudent.innerHTML = '<option value="">👥 Всему классу (в классе пока нет учеников)</option>';
                }
                if (selectedStudentId != null && selectedStudentId !== '') {
                    hwTargetStudent.value = String(selectedStudentId);
                }
            }
        } catch(e) {
            console.error('Error fetching students for homework target class', e);
        } finally {
            syncFullBankLink();
        }
    }

    async function startEditingHomework(hwId) {
        try {
            showToast('Загрузка задания для редактирования...');
            const res = await fetch(`/api/teacher/homeworks/${hwId}`, { cache: 'no-store' });
            const data = await res.json();
            if (!data.success || !data.homework) {
                alert(data.error || 'Не удалось загрузить данные домашнего задания');
                return;
            }
            const hw = data.homework;
            editingHomeworkId = hw.id;

            switchTab('constructor');

            const targetClassId = (hw.class_id || hw.classId) ? String(hw.class_id || hw.classId) : '';
            const targetStudentId = (hw.student_id || hw.studentId) ? String(hw.student_id || hw.studentId) : null;

            await populateClassesSelect(targetClassId);
            if (hwTargetClass && targetClassId) {
                hwTargetClass.value = targetClassId;
            }

            if (targetClassId) {
                await loadStudentsForHwClass(targetClassId, targetStudentId);
            } else if (hwTargetStudent) {
                hwTargetStudent.innerHTML = '<option value="">👥 Всему классу (все ученики)</option>';
            }

            if (hwInputTitle) hwInputTitle.value = hw.title || '';
            if (hwInputSubject) hwInputSubject.value = hw.subject || 'Математика';
            if (hwInputDeadline) {
                const dl = hw.deadline_at || hw.deadlineAt;
                hwInputDeadline.value = dl ? dl.slice(0, 16) : '';
            }
            if (hwInputDesc) hwInputDesc.value = hw.description || '';
            selectedConspectUrls = parseConspectUrls(hw.conspectUrls || hw.conspect_urls || hw.conspectUrl || hw.conspect_url || '');
            if (hwInputConspect) hwInputConspect.value = '';
            renderSelectedConspects();
            selectedCheatsheets = window.HwCheatsheets
                ? window.HwCheatsheets.normalizeList(hw.cheatsheets || hw.cheatsheetsJson || hw.cheatsheets_json || [])
                : [];
            if (hwInputCheatsheet) hwInputCheatsheet.value = '';
            if (hwCustomCsForm) hwCustomCsForm.style.display = 'none';
            renderSelectedCheatsheets();
            setConstructorHwType(hw.hwType || hw.hw_type || 'homework', hw.passThreshold ?? hw.pass_threshold ?? 70);

            constructorDraftTasks = Array.isArray(hw.tasks) ? JSON.parse(JSON.stringify(hw.tasks)) : [];
            renderConstructorDraft();

            if (hwEditModeBanner) hwEditModeBanner.style.display = 'flex';
            if (hwEditModeBadge) hwEditModeBadge.textContent = `ID: #${hw.id}`;
            if (hwEditModeSubtitle) hwEditModeSubtitle.textContent = `«${escapeHtml(hw.title)}» (${escapeHtml(hw.class_name || '')})`;
            setConstructorHwType(selectedHwType, hwInputPassThreshold ? hwInputPassThreshold.value : 70);

            showToast(`Редактирование Д/З #${hw.id}`);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch(err) {
            console.error('Error starting homework edit', err);
            alert('Ошибка сети при загрузке домашнего задания.');
        }
    }

    function cancelEditingHomework() {
        editingHomeworkId = null;
        if (hwEditModeBanner) hwEditModeBanner.style.display = 'none';
        setConstructorHwType('homework', 70);
        if (hwInputTitle) hwInputTitle.value = '';
        if (hwInputDesc) hwInputDesc.value = '';
        selectedConspectUrls = [];
        if (hwInputConspect) hwInputConspect.value = '';
        renderSelectedConspects();
        resetCheatsheetsState();
        if (hwTargetClass) hwTargetClass.value = '';
        if (hwTargetStudent) hwTargetStudent.innerHTML = '<option value="">👥 Всему классу (все ученики)</option>';
        syncFullBankLink();
        loadDraftFromStorage();
        renderConstructorDraft();
        showToast('Режим редактирования отменён');
    }

    if (btnCancelEditHw) {
        btnCancelEditHw.addEventListener('click', cancelEditingHomework);
    }

    // Bank of Tasks elements
    const bankTopicSelect = document.getElementById('bank-topic-select');
    const bankTasksCount = document.getElementById('bank-tasks-count');
    const btnAddBankRandom = document.getElementById('btn-add-bank-random');
    const btnOpenBankPicker = document.getElementById('btn-open-bank-picker');
    const bankTopicStatsText = document.getElementById('bank-topic-stats-text');
    const linkFullBankTasks = document.getElementById('link-full-bank-tasks');

    const studentBankHistoryCache = new Map();

    function syncFullBankLink() {
        const sid = hwTargetStudent ? String(hwTargetStudent.value || '').trim() : '';
        loadStudentSpacedReviews(sid);
        if (!linkFullBankTasks) return;
        if (sid) {
            linkFullBankTasks.href = `bank_tasks.html?student_id=${encodeURIComponent(sid)}#catalog-section`;
            linkFullBankTasks.textContent = 'Весь Банк задач (с историей ученика) ↗';
            linkFullBankTasks.title = 'Открыть полный Банк задач с пометками по задачам этого ученика';
        } else {
            linkFullBankTasks.href = 'bank_tasks.html';
            linkFullBankTasks.textContent = 'Весь Банк задач ↗';
            linkFullBankTasks.title = 'Открыть полный Банк задач в новой вкладке';
        }
    }

    async function fetchStudentBankHistory(studentId) {
        const sid = String(studentId || '').trim();
        if (!sid) return null;
        if (studentBankHistoryCache.has(sid)) {
            return studentBankHistoryCache.get(sid);
        }
        try {
            const res = await fetch(`/api/teacher/students/${encodeURIComponent(sid)}/bank-history`, { cache: 'no-store' });
            if (!res.ok) return null;
            const data = await res.json();
            if (!data || !data.success) return null;
            const parsed = {
                student: data.student || null,
                history: data.history || {},
                selfSolvedSet: new Set(Array.isArray(data.selfSolvedIds) ? data.selfSolvedIds : [])
            };
            studentBankHistoryCache.set(sid, parsed);
            return parsed;
        } catch (e) {
            console.error('Error fetching student bank history', e);
            return null;
        }
    }

    // Modal Bank Picker elements
    const modalBankTasksPicker = document.getElementById('modal-bank-tasks-picker');
    const modalBankTopicSelect = document.getElementById('modal-bank-topic-select');
    const modalBankSearch = document.getElementById('modal-bank-search');
    const btnBankSelectAll = document.getElementById('btn-bank-select-all');
    const btnBankDeselectAll = document.getElementById('btn-bank-deselect-all');
    const modalBankTasksList = document.getElementById('modal-bank-tasks-list');
    const modalBankSelectedCount = document.getElementById('modal-bank-selected-count');
    const btnConfirmAddBankTasks = document.getElementById('btn-confirm-add-bank-tasks');

    let constructorDraftTasks = [];

    function loadDraftFromStorage() {
        try {
            const raw = localStorage.getItem('teacher_hw_draft_tasks');
            if (raw) {
                const list = JSON.parse(raw);
                constructorDraftTasks = Array.isArray(list) ? list : [];
            } else {
                constructorDraftTasks = [];
            }
        } catch(e) {
            console.error('Error loading draft tasks from storage', e);
            constructorDraftTasks = [];
        }
    }

    function saveDraftToStorage() {
        try {
            if (constructorDraftTasks && constructorDraftTasks.length > 0) {
                localStorage.setItem('teacher_hw_draft_tasks', JSON.stringify(constructorDraftTasks));
            } else {
                localStorage.removeItem('teacher_hw_draft_tasks');
            }
        } catch(e) {
            console.error('Error saving draft tasks to storage', e);
        }
    }

    let constructorAssetsPromise = null;

    function loadScriptOnce(src) {
        return new Promise((resolve) => {
            const existing = document.querySelector(`script[data-lazy-src="${src}"]`);
            if (existing) {
                if (existing.dataset.loaded === '1') {
                    resolve();
                } else {
                    existing.addEventListener('load', () => resolve(), { once: true });
                    existing.addEventListener('error', () => resolve(), { once: true });
                }
                return;
            }
            const s = document.createElement('script');
            s.src = src;
            s.async = true;
            s.dataset.lazySrc = src;
            s.addEventListener('load', () => {
                s.dataset.loaded = '1';
                resolve();
            }, { once: true });
            s.addEventListener('error', () => resolve(), { once: true });
            document.body.appendChild(s);
        });
    }

    function ensureConstructorAssetsLoaded() {
        if (constructorAssetsPromise) return constructorAssetsPromise;

        const trainerScripts = [
            'js/oge_task_1_5_trainer.js',
            'js/oge_task_6_trainer.js',
            'js/oge_task_7_trainer.js',
            'js/oge_task_8_trainer.js',
            'js/oge_task_9_trainer.js',
            'js/oge_task_10_trainer.js',
            'js/oge_task_11_trainer.js',
            'js/oge_task_12_trainer.js',
            'js/oge_task_13_trainer.js',
            'js/oge_task_14_trainer.js',
            'js/oge_task_15_trainer.js',
            'js/oge_task_16_trainer.js',
            'js/oge_task_17_trainer.js',
            'js/oge_task_18_trainer.js',
            'js/oge_task_19_trainer.js',
            'js/oge_task_20_trainer.js',
            'js/oge_task_21_trainer.js',
            'js/oge_task_22_trainer.js',
            'js/oge_task_23_trainer.js',
            'js/phys_oge_task_1_trainer.js',
            'js/phys_oge_task_2_trainer.js',
            'js/phys_oge_task_4_trainer.js',
            'js/phys_oge_task_6_trainer.js',
            'js/phys_oge_task_7_trainer.js',
            'js/phys_oge_task_8_trainer.js',
            'js/phys_oge_task_9_trainer.js',
            'js/phys_oge_task_10_trainer.js',
            'js/phys_oge_task_11_trainer.js',
            'js/phys_oge_task_12_trainer.js',
            'js/phys_oge_task_13_trainer.js',
            'js/phys_oge_task_14_trainer.js',
            'js/phys_oge_task_15_trainer.js',
            'js/phys_oge_task_16_trainer.js',
            'js/inf_oge_task_1_trainer.js',
            'js/inf_oge_task_2_trainer.js',
            'js/inf_oge_task_3_trainer.js',
            'js/inf_oge_task_4_trainer.js',
            'js/inf_oge_task_5_trainer.js',
            'js/inf_oge_task_6_trainer.js',
            'js/inf_oge_task_7_trainer.js',
            'js/inf_oge_task_8_trainer.js',
            'js/inf_oge_task_9_trainer.js',
            'js/inf_oge_task_10_trainer.js',
            'js/powers_trainer.js',
            'js/powers_compare_trainer.js',
            'js/fractions_compare_trainer.js',
            'js/complex_fractions_trainer.js',
            'js/complex_fractions_powers_trainer.js',
            'js/divisibility_trainer.js',
            'js/extract_whole_advanced_trainer.js',
            'js/units_conversion_trainer.js',
            'js/units_conversion_1_4_trainer.js',
            'js/visual_geometry_5_trainer.js',
            'js/sets_5_trainer.js',
            'js/math_theory_quiz_data.js',
            'js/divisors_advanced_5_trainer.js',
            'js/monomials_trainer.js',
            'js/polynomials_trainer.js',
            'js/linear_function_trainer.js',
            'js/vieta_trainer.js',
            'js/negatives_6_trainer.js',
            'js/proportions_6_trainer.js',
            'js/coord_plane_6_trainer.js',
            'js/brackets_like_terms_6_trainer.js',
            'js/mental_math_1_3_trainer.js',
            'js/oge_task_24_trainer.js',
            'js/oge_task_25_trainer.js',
            'js/trig_10_11_trainer.js',
            'js/log_exp_10_11_trainer.js',
            'js/derivative_10_11_trainer.js',
            'js/stereometry_10_11_trainer.js',
            'js/triangle_lines_trainer.js',
            'js/triangle_congruence_trainer.js'
        ];

        const bankChain = loadScriptOnce('js/physics_tests_8.js')
            .then(() => loadScriptOnce('js/bank_tasks_data.js'))
            .then(() => loadScriptOnce('js/bank_tasks_runner.js'));

        constructorAssetsPromise = Promise.all([
            ...trainerScripts.map(loadScriptOnce),
            bankChain
        ]);
        return constructorAssetsPromise;
    }

    async function loadConstructor() {
        await ensureConstructorAssetsLoaded();
        if (!editingHomeworkId) {
            loadDraftFromStorage();
        }
        initBankTopics();
        const preserveClassId = editingHomeworkId && hwTargetClass ? hwTargetClass.value : null;
        await populateClassesSelect(preserveClassId);

        if (hwTargetClass && !hwTargetClass.__hasStudentListener) {
            hwTargetClass.__hasStudentListener = true;
            hwTargetClass.addEventListener('change', () => {
                loadStudentsForHwClass(hwTargetClass.value);
            });
        }
        if (hwTargetStudent && !hwTargetStudent.__hasBankLinkListener) {
            hwTargetStudent.__hasBankLinkListener = true;
            hwTargetStudent.addEventListener('change', () => {
                syncFullBankLink();
            });
        }
        syncFullBankLink();
        if (!editingHomeworkId) {
            renderConstructorDraft();
        }
    }

    if (draftTasksList) {
        draftTasksList.addEventListener('click', (e) => {
            const toggleBonusBtn = e.target.closest('.btn-toggle-bonus-task');
            if (toggleBonusBtn) {
                const idx = parseInt(toggleBonusBtn.getAttribute('data-draft-idx'), 10);
                if (!Number.isNaN(idx) && idx >= 0 && idx < constructorDraftTasks.length) {
                    const cur = Boolean(constructorDraftTasks[idx].isBonus || constructorDraftTasks[idx].is_bonus);
                    constructorDraftTasks[idx].isBonus = !cur;
                    delete constructorDraftTasks[idx].is_bonus;
                    renderConstructorDraft();
                }
                return;
            }
            const delBtn = e.target.closest('.btn-delete-draft-task');
            if (!delBtn) return;
            const idx = parseInt(delBtn.getAttribute('data-draft-idx'), 10);
            if (!Number.isNaN(idx) && idx >= 0 && idx < constructorDraftTasks.length) {
                constructorDraftTasks.splice(idx, 1);
                renderConstructorDraft();
            }
        });
    }

    function renderConstructorDraft() {
        draftCountBadge.textContent = constructorDraftTasks.length;

        const partsSummaryEl = document.getElementById('draft-parts-summary');
        const mandatoryCountEl = document.getElementById('draft-mandatory-count');
        const bonusCountEl = document.getElementById('draft-bonus-count');
        const bonusCount = constructorDraftTasks.filter(t => Boolean(t && (t.isBonus || t.is_bonus))).length;
        const mandatoryCount = constructorDraftTasks.length - bonusCount;

        if (partsSummaryEl) {
            if (constructorDraftTasks.length > 0) {
                partsSummaryEl.style.display = 'flex';
                if (mandatoryCountEl) mandatoryCountEl.textContent = mandatoryCount;
                if (bonusCountEl) bonusCountEl.textContent = bonusCount;
            } else {
                partsSummaryEl.style.display = 'none';
            }
        }

        if (constructorDraftTasks.length === 0) {
            draftTasksList.innerHTML = `
                <div style="text-align: center; padding: 3rem 1rem; color: var(--muted);" id="draft-empty-state">
                    Задачи ещё не добавлены.<br>Используйте генератор слева для быстрого наполнения.
                </div>
            `;
            if (!editingHomeworkId) saveDraftToStorage();
            return;
        }

        draftTasksList.innerHTML = constructorDraftTasks.map((t, idx) => {
            const isBonus = Boolean(t && (t.isBonus || t.is_bonus));
            return `
            <div class="draft-task-item${isBonus ? ' is-bonus' : ''}" id="draft-task-${idx}">
                <div class="draft-task-header">
                    <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                        <span class="draft-task-num">№${idx + 1} · ${escapeHtml(t.catName || t.category || 'Задание')}</span>
                        ${isBonus ? '<span class="draft-bonus-badge">⭐ На доп. балл</span>' : ''}
                    </div>
                    <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                        <button type="button" class="btn-toggle-bonus-task${isBonus ? ' active' : ''}" data-draft-idx="${idx}" title="${isBonus ? 'Сделать обязательной задачей' : 'Перенести в дополнительную часть (на доп. балл)'}">
                            ${isBonus ? '⭐ Доп. балл ✓' : '☆ На доп. балл'}
                        </button>
                        <button type="button" class="btn btn-secondary btn-sm btn-delete-draft-task" data-draft-idx="${idx}" style="padding:2px 8px; font-size:0.75rem;">
                            ✕ Удалить
                        </button>
                    </div>
                </div>
                <div class="draft-task-body">
                    ${t.questionHtml ? formatMathHtml(t.questionHtml) : formatMathHtml(escapeHtml(t.text || ''))}
                </div>
                <div class="draft-task-footer">
                    <span class="draft-task-ans">Ответ: ${escapeHtml(cleanDisplayAnswer(t.displayAnswer || t.answer))}</span>
                    ${t.unit ? `<span style="color:var(--muted); font-size:0.75rem;">Ед. изм.: ${escapeHtml(t.unit)}</span>` : ''}
                    ${t.solutionSteps && t.solutionSteps.length ? `<span style="color:var(--muted); font-size:0.75rem;">Шагов разбора: ${t.solutionSteps.length}</span>` : ''}
                </div>
            </div>
        `;
        }).join('');

        if (!editingHomeworkId) saveDraftToStorage();
    }

    if (btnClearDraftTasks) {
        btnClearDraftTasks.addEventListener('click', () => {
            if (constructorDraftTasks.length === 0) return;
            if (confirm('Очистить все добавленные задачи из текущего черновика?')) {
                constructorDraftTasks = [];
                saveDraftToStorage();
                renderConstructorDraft();
            }
        });
    }

    // Task Fingerprint helper for deduplication
    function getTaskFingerprint(task) {
        if (!task) return '';
        if (task.category && String(task.category).startsWith('multiplication')) {
            const str = (task.questionHtml || task.text || '').replace(/<[^>]*>/g, ' ');
            const match = str.match(/(\d+)\s*[×*x]\s*(\d+)/i);
            if (match) {
                const n1 = parseInt(match[1], 10);
                const n2 = parseInt(match[2], 10);
                const pair = [n1, n2].sort((a, b) => a - b).join('x');
                return `mult:${pair}`;
            }
        }
        const rawContent = (task.questionHtml || task.text || '')
            .replace(/id="[^"]*"/gi, '')
            .replace(/class="[^"]*"/gi, '');
        const cleanText = rawContent
            .replace(/<svg[\s\S]*?<\/svg>/gi, (svg) => {
                const coords = (svg.match(/[\d.]+/g) || []).slice(0, 8).join(',');
                return `[svg:${coords}]`;
            })
            .replace(/<[^>]*>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();

        const cleanAns = String(task.answer !== undefined ? task.answer : (task.displayAnswer || '')).trim().toLowerCase();
        return `${task.category || ''}:${cleanText}|ans:${cleanAns}`;
    }

    // Task Generators
    function generateMultiplicationTask(mode) {
        if (mode === 'mult_table') {
            const a = Math.floor(Math.random() * 8) + 2;
            const b = Math.floor(Math.random() * 8) + 2;
            const ans = a * b;
            return {
                category: 'multiplication',
                catName: 'Таблица умножения',
                questionHtml: `<div class="math-expr">${a} × ${b} = ?</div>`,
                answer: ans,
                displayAnswer: String(ans),
                solutionSteps: [`${a} умножить на ${b} равно ${ans}`]
            };
        } else {
            const a = Math.floor(Math.random() * 90) + 10;
            const b = Math.floor(Math.random() * 8) + 2;
            const ans = a * b;
            return {
                category: 'multiplication_hard',
                catName: 'Устный счёт (двузначные)',
                questionHtml: `<div class="math-expr">${a} × ${b} = ?</div>`,
                answer: ans,
                displayAnswer: String(ans),
                solutionSteps: [
                    `Раскладываем ${a} на ${Math.floor(a/10)*10} и ${a%10}`,
                    `${Math.floor(a/10)*10} × ${b} = ${Math.floor(a/10)*10 * b}`,
                    `${a%10} × ${b} = ${(a%10) * b}`,
                    `Суммируем: ${Math.floor(a/10)*10 * b} + ${(a%10) * b} = <strong>${ans}</strong>`
                ]
            };
        }
    }

    function createPhysicsOgeHomeworkTask(rawTask, lineNumber, shuffle) {
        const answer = String(rawTask.answer || '');
        const letters = ['А', 'Б', 'В'];
        const combinations = [];

        function collect(prefix) {
            if (prefix.length === rawTask.left.length) {
                combinations.push(prefix);
                return;
            }
            for (let number = 1; number <= rawTask.right.length; number++) {
                if (!rawTask.allowRepeat && prefix.includes(String(number))) continue;
                collect(prefix + number);
            }
        }

        collect('');
        const distractors = shuffle(combinations.filter((combination) => combination !== answer));
        const answerCodes = shuffle([answer].concat(distractors.slice(0, 11)));

        const leftItems = rawTask.left.map((text) => `<li>${escapeHtml(text)}</li>`).join('');
        const rightItems = rawTask.right.map((text) => `<li>${escapeHtml(text)}</li>`).join('');
        const questionHtml = `
            <div style="margin-bottom:12px;">
                <p>${escapeHtml(rawTask.prompt)} Запишите код в порядке букв, без пробелов.</p>
                <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(230px,1fr)); gap:16px; margin-top:12px;">
                    <div><strong>${escapeHtml(rawTask.leftTitle)}</strong><ol type="A">${leftItems}</ol></div>
                    <div><strong>${escapeHtml(rawTask.rightTitle)}</strong><ol>${rightItems}</ol></div>
                </div>
            </div>
        `;
        const solutionSteps = answer.split('').map((digit, index) =>
            `${letters[index]}) ${rawTask.left[index]} → ${rawTask.right[Number(digit) - 1]}`
        );

        return {
            id: `phys_oge${lineNumber}_${rawTask.num}`,
            category: `phys_oge_task_${lineNumber}`,
            catName: `ОГЭ Физика №${lineNumber} · Задание ${rawTask.num}`,
            questionHtml: questionHtml,
            answer: answer,
            displayAnswer: answer,
            forceChoice: true,
            options: answerCodes.map((code) => ({
                text: code,
                html: code.split('').map((digit, index) => `${letters[index]} — ${digit}`).join(' · ')
            })),
            solutionSteps: solutionSteps,
            hint: rawTask.hint || ''
        };
    }

    function generateSingleTaskByType(type) {
        let t = null;
        if (type === 'phys_oge1_all' && window.PhysOgeTask1Trainer) {
            const tasks = window.PhysOgeTask1Trainer.getTasks('all');
            const rawTask = tasks[Math.floor(Math.random() * tasks.length)];
            if (rawTask) t = createPhysicsOgeHomeworkTask(rawTask, 1, window.PhysOgeTask1Trainer.shuffle);
        } else if (type === 'phys_oge2_all' && window.PhysOgeTask2Trainer) {
            const rawTask = window.PhysOgeTask2Trainer.generateTask('all');
            if (rawTask) t = createPhysicsOgeHomeworkTask(rawTask, 2, window.PhysOgeTask2Trainer.shuffle);
        } else if (/^phys_oge(\d+)_all$/.test(type)) {
            const m = type.match(/^phys_oge(\d+)_all$/);
            const num = m ? Number(m[1]) : 0;
            const engine = window[`PhysOgeTask${num}Trainer`];
            if (engine && typeof engine.generateTask === 'function') {
                t = engine.generateTask('mixed_all');
                if (t && [4, 12, 13, 14, 15, 16].includes(num)) {
                    t.forceChoice = true;
                }
            }
        } else if (type.startsWith('oge1_5_')) {
            if (window.OgeTask1_5Trainer) {
                const catMap = {
                    'oge1_5_all': 'mixed_all',
                    'oge1_5_paper': 'paper',
                    'oge1_5_plot': 'plot',
                    'oge1_5_apartment': 'apartment',
                    'oge1_5_tariff': 'tariff',
                    'oge1_5_roads': 'roads',
                    'oge1_5_tires': 'tires',
                    'oge1_5_stove': 'stove',
                    'oge1_5_greenhouse': 'greenhouse',
                    'oge1_5_terrace': 'terrace',
                    'oge1_5_umbrella': 'umbrella'
                };
                t = window.OgeTask1_5Trainer.generateTask(catMap[type] || 'mixed_all');
            }
        } else if (type.startsWith('oge6_')) {
            if (window.OgeTask6Trainer) {
                const catMap = {
                    'oge6_all': 'mixed_all',
                    'oge6_common': 'common_fractions',
                    'oge6_decimal': 'decimal_fractions',
                    'oge6_multistory': 'multistory_fractions',
                    'oge6_powers': 'powers_of_ten_mixed'
                };
                t = window.OgeTask6Trainer.generateTask(catMap[type] || 'mixed_all');
            }
        } else if (type.startsWith('oge7_')) {
            if (window.OgeTask7Trainer) {
                const catMap = {
                    'oge7_all': 'mixed_all',
                    'oge7_roots': 'roots_on_line',
                    'oge7_fractions': 'fractions_and_intervals',
                    'oge7_variables': 'variable_inequalities',
                    'oge7_differences': 'differences_comparison'
                };
                t = window.OgeTask7Trainer.generateTask(catMap[type] || 'mixed_all');
            }
        } else if (type.startsWith('oge8_')) {
            if (window.OgeTask8Trainer) {
                const catMap = {
                    'oge8_all': 'mixed_all',
                    'oge8_roots': 'roots_numbers',
                    'oge8_powers': 'powers_properties'
                };
                t = window.OgeTask8Trainer.generateTask(catMap[type] || 'mixed_all');
            }
        } else if (type.startsWith('oge9_')) {
            if (window.OgeTask9Trainer) {
                const catMap = {
                    'oge9_all': 'mixed_all',
                    'oge9_linear': 'linear_equations',
                    'oge9_quadratic': 'quadratic_equations',
                    'oge9_rational': 'rational_equations',
                    'oge9_systems': 'equation_systems'
                };
                t = window.OgeTask9Trainer.generateTask(catMap[type] || 'mixed_all');
            }
        } else if (type.startsWith('oge10_')) {
            if (window.OgeTask10Trainer) {
                const catMap = {
                    'oge10_all': 'mixed_all',
                    'oge10_classic': 'fipi_classic',
                    'oge10_athletes': 'athletes_draw',
                    'oge10_taxis': 'taxis_colors',
                    'oge10_tickets': 'exam_tickets',
                    'oge10_quality': 'quality_defect',
                    'oge10_dice': 'dice_coins'
                };
                t = window.OgeTask10Trainer.generateTask(catMap[type] || 'mixed_all');
            }
        } else if (type.startsWith('oge11_')) {
            if (window.OgeTask11Trainer) {
                const catMap = {
                    'oge11_all': 'mixed_all',
                    'oge11_parabolas': 'parabolas',
                    'oge11_linear': 'linear',
                    'oge11_hyperbolas': 'hyperbolas',
                    'oge11_mixed_types': 'mixed_types',
                    'oge11_find_value': 'find_value'
                };
                t = window.OgeTask11Trainer.generateTask(catMap[type] || 'mixed_all');
            }
        } else if (type.startsWith('oge12_')) {
            if (window.OgeTask12Trainer) {
                const catMap = {
                    'oge12_all': 'mixed_all',
                    'oge12_physics': 'physics_energy',
                    'oge12_electricity': 'electricity',
                    'oge12_geometry': 'geometry_formulas',
                    'oge12_everyday': 'everyday'
                };
                t = window.OgeTask12Trainer.generateTask(catMap[type] || 'mixed_all');
            }
        } else if (type.startsWith('oge13_')) {
            if (window.OgeTask13Trainer) {
                const catMap = {
                    'oge13_all': 'mixed_all',
                    'oge13_linear': 'linear',
                    'oge13_systems': 'systems',
                    'oge13_quadratic': 'quadratic',
                    'oge13_special': 'no_solution_or_all'
                };
                t = window.OgeTask13Trainer.generateTask(catMap[type] || 'mixed_all');
            }
        } else if (type.startsWith('oge14_')) {
            if (window.OgeTask14Trainer) {
                const catMap = {
                    'oge14_all': 'mixed_all',
                    'oge14_arith_term': 'arith_term',
                    'oge14_arith_sum': 'arith_sum',
                    'oge14_geom_term': 'geom_term',
                    'oge14_geom_sum': 'geom_sum'
                };
                t = window.OgeTask14Trainer.generateTask(catMap[type] || 'mixed_all');
            }
        } else if (type.startsWith('oge15_')) {
            if (window.OgeTask15Trainer) {
                const catMap = {
                    'oge15_all': 'mixed_all',
                    'oge15_angles': 'angles_triangle',
                    'oge15_lines': 'lines_similarity',
                    'oge15_right': 'right_trig_area',
                    'oge15_parallelogram': 'parallelogram_angles'
                };
                t = window.OgeTask15Trainer.generateTask(catMap[type] || 'mixed_all');
            }
        } else if (type.startsWith('oge16_')) {
            if (window.OgeTask16Trainer) {
                const catMap = {
                    'oge16_all': 'mixed_all',
                    'oge16_angles': 'central_inscribed',
                    'oge16_tangents': 'tangents_secants_chords',
                    'oge16_quad': 'inscribed_quad',
                    'oge16_triangle': 'circle_triangle'
                };
                t = window.OgeTask16Trainer.generateTask(catMap[type] || 'mixed_all');
            }
        } else if (type.startsWith('oge17_')) {
            if (window.OgeTask17Trainer) {
                const catMap = {
                    'oge17_all': 'mixed_all',
                    'oge17_triangle': 'triangle',
                    'oge17_parallelogram': 'parallelogram',
                    'oge17_rhombus': 'rhombus',
                    'oge17_trapezoid': 'trapezoid',
                    'oge17_rect_square': 'rect_square'
                };
                t = window.OgeTask17Trainer.generateTask(catMap[type] || 'mixed_all');
            }
        } else if (type.startsWith('oge18_')) {
            if (window.OgeTask18Trainer) {
                const catMap = {
                    'oge18_all': 'mixed_all',
                    'oge18_triangle': 'area_triangle',
                    'oge18_trapezoid': 'area_trapezoid',
                    'oge18_parallelogram': 'area_parallelogram',
                    'oge18_tangent': 'angle_tangent',
                    'oge18_midline': 'midline',
                    'oge18_distance': 'distance'
                };
                t = window.OgeTask18Trainer.generateTask(catMap[type] || 'mixed_all');
            }
        } else if (type.startsWith('oge19_')) {
            if (window.OgeTask19Trainer) {
                const catMap = {
                    'oge19_all': 'all',
                    'oge19_triangles': 'triangles',
                    'oge19_quadrilaterals': 'quadrilaterals',
                    'oge19_circles': 'circles',
                    'oge19_areas': 'areas',
                    'oge19_lines': 'lines'
                };
                const raw = window.OgeTask19Trainer.generateTask(catMap[type] || 'all');
                if (raw) {
                    const permDigits = Array.isArray(raw.correctIndices) ? raw.correctIndices : [];
                    const permSet = new Set();
                    (function permute(arr, prefix) {
                        if (arr.length === 0) {
                            if (prefix) permSet.add(prefix);
                            return;
                        }
                        for (let i = 0; i < arr.length; i++) {
                            permute(arr.slice(0, i).concat(arr.slice(i + 1)), prefix + String(arr[i]));
                        }
                    })(permDigits, '');
                    const expectedAns = String(raw.expectedAnswer || permDigits.join(''));
                    const prompt = raw.promptText || 'Какое из следующих утверждений верно?';
                    t = {
                        ...raw,
                        catName: raw.catName ? `ОГЭ №19 · ${raw.catName}` : 'ОГЭ №19 · Геометрические утверждения',
                        questionHtml: `<div style="margin-bottom:8px; font-weight:600;">${escapeHtml(prompt)} В ответ запишите номера выбранных утверждений без пробелов, запятых и других дополнительных символов.</div>${raw.questionHtml || ''}`,
                        answer: expectedAns,
                        displayAnswer: expectedAns,
                        acceptedAnswers: Array.from(permSet)
                    };
                }
            }
        } else if (type.startsWith('oge20_')) {
            if (window.OgeTask20Trainer) {
                const catMap = {
                    'oge20_all': 'mixed_all',
                    'oge20_equations': 'equations',
                    'oge20_inequalities': 'inequalities',
                    'oge20_systems': 'systems'
                };
                t = window.OgeTask20Trainer.generateTask(catMap[type] || 'mixed_all');
            }
        } else if (type.startsWith('oge21_')) {
            if (window.OgeTask21Trainer) {
                const catMap = {
                    'oge21_all': 'mixed_all',
                    'oge21_water': 'water_motion',
                    'oge21_road': 'road_motion',
                    'oge21_work': 'work_pipes',
                    'oge21_mixtures': 'mixtures_fruits'
                };
                const raw = window.OgeTask21Trainer.generateTask(catMap[type] || 'mixed_all');
                if (raw) {
                    const canonical = raw.canonicalAnswerStr || String(raw.answer !== undefined ? raw.answer : '');
                    t = {
                        ...raw,
                        catName: raw.catName ? `ОГЭ №21 · ${raw.catName}` : 'ОГЭ №21 · Текстовые задачи (Часть 2)',
                        answer: canonical,
                        displayAnswer: raw.displayAnswer || canonical
                    };
                }
            }
        } else if (type.startsWith('oge22_')) {
            if (window.OgeTask22Trainer) {
                const catMap = {
                    'oge22_all': 'all',
                    'oge22_piecewise': 'piecewise',
                    'oge22_rational': 'rational',
                    'oge22_parabola': 'parabola',
                    'oge22_module': 'module'
                };
                const raw = window.OgeTask22Trainer.generateTask(catMap[type] || 'all');
                if (raw) {
                    const canonical = raw.canonicalAnswerStr || (Array.isArray(raw.expectedValues) ? raw.expectedValues.join('; ') : '');
                    const prompt = raw.promptText || 'Постройте график функции и определите значения параметра:';
                    const steps = Array.isArray(raw.solutionSteps) ? raw.solutionSteps.slice() : [];
                    if (raw.svgGraph) {
                        steps.push(`<div style="margin-top:8px; max-width:520px; background:#ffffff; border-radius:8px; padding:8px; overflow-x:auto;">${raw.svgGraph}</div>`);
                    }
                    t = {
                        ...raw,
                        catName: raw.catName ? `ОГЭ №22 · ${raw.catName}` : 'ОГЭ №22 · Графики функций с параметром',
                        questionHtml: `<div style="margin-bottom:10px;">${escapeHtml(prompt)}</div>${raw.questionHtml || ''}`,
                        answer: canonical,
                        displayAnswer: canonical || raw.displayAnswer || '',
                        solutionSteps: steps
                    };
                }
            }
        } else if (type.startsWith('oge23_')) {
            if (window.OgeTask23Trainer) {
                const catMap = {
                    'oge23_all': 'mixed_all',
                    'oge23_triangles': 'triangles',
                    'oge23_quadrilaterals': 'quadrilaterals',
                    'oge23_circles': 'circles'
                };
                const raw = window.OgeTask23Trainer.generateTask(catMap[type] || 'mixed_all');
                if (raw) {
                    const canonical = raw.canonicalAnswerStr || String(raw.answer !== undefined ? raw.answer : '');
                    t = {
                        ...raw,
                        catName: raw.catName ? `ОГЭ №23 · ${raw.catName}` : 'ОГЭ №23 · Геометрия (Часть 2)',
                        answer: canonical,
                        displayAnswer: raw.displayAnswer || canonical
                    };
                }
            }
        } else if (type.startsWith('inf_oge')) {
            const infMap = {
                'inf_oge1_all': window.InfOgeTask1Trainer,
                'inf_oge2_all': window.InfOgeTask2Trainer,
                'inf_oge3_all': window.InfOgeTask3Trainer,
                'inf_oge4_all': window.InfOgeTask4Trainer,
                'inf_oge5_all': window.InfOgeTask5Trainer,
                'inf_oge6_all': window.InfOgeTask6Trainer,
                'inf_oge7_all': window.InfOgeTask7Trainer,
                'inf_oge8_all': window.InfOgeTask8Trainer,
                'inf_oge9_all': window.InfOgeTask9Trainer,
                'inf_oge10_all': window.InfOgeTask10Trainer
            };
            const engine = infMap[type];
            if (engine) {
                t = engine.generateTask('mixed_all');
            }
        } else if (type.startsWith('mult_')) {
            t = generateMultiplicationTask(type);
        } else if (type.startsWith('powers_compare')) {
            if (window.PowersCompareTrainer) {
                t = window.PowersCompareTrainer.generateTask('compare_all');
            }
        } else if (type.startsWith('fractions_compare')) {
            if (window.FractionCompareTrainer) {
                t = window.FractionCompareTrainer.generateTask(type);
            }
        } else if (type.startsWith('powers_')) {
            if (window.PowersTrainer) {
                t = window.PowersTrainer.generateTask(type);
            }
        } else if (type.startsWith('complex_fractions_powers')) {
            if (window.ComplexFractionsPowersTrainer) {
                t = window.ComplexFractionsPowersTrainer.generateTask(type);
            }
        } else if (type.startsWith('complex_fractions')) {
            if (window.ComplexFractionsTrainer) {
                t = window.ComplexFractionsTrainer.generateTask(type);
            }
        } else if (type.startsWith('divisibility_')) {
            if (window.DivisibilityTrainer) {
                t = window.DivisibilityTrainer.generateTask(type);
            }
        } else if (type.startsWith('extract_whole_adv_')) {
            if (window.ExtractWholeAdvancedTrainer) {
                t = window.ExtractWholeAdvancedTrainer.generateTask(type);
            }
        } else if (type.startsWith('monomials_')) {
            if (window.MonomialsTrainer) {
                t = window.MonomialsTrainer.generateTask(type);
            }
        } else if (type.startsWith('polynomials_')) {
            if (window.PolynomialsTrainer) {
                t = window.PolynomialsTrainer.generateTask(type);
            }
        } else if (type.startsWith('trig1011_')) {
            if (window.Trig1011Trainer) t = window.Trig1011Trainer.generateTask(type.replace(/^trig1011_/, ''));
        } else if (type.startsWith('log1011_')) {
            if (window.LogExp1011Trainer) t = window.LogExp1011Trainer.generateTask(type.replace(/^log1011_/, ''));
        } else if (type.startsWith('der1011_')) {
            if (window.Derivative1011Trainer) t = window.Derivative1011Trainer.generateTask(type.replace(/^der1011_/, ''));
        } else if (type.startsWith('stereo1011_')) {
            if (window.Stereometry1011Trainer) t = window.Stereometry1011Trainer.generateTask(type.replace(/^stereo1011_/, ''));
        } else if (type.startsWith('cp6_')) {
            if (window.CoordPlane6Trainer) {
                t = window.CoordPlane6Trainer.generateTask(type.replace(/^cp6_/, ''));
            }
        } else if (type.startsWith('blt6_')) {
            if (window.BracketsLikeTerms6Trainer) {
                t = window.BracketsLikeTerms6Trainer.generateTask(type.replace(/^blt6_/, ''));
            }
        } else if (type.startsWith('mm13_')) {
            if (window.MentalMath13Trainer) {
                t = window.MentalMath13Trainer.generateTask(type.replace(/^mm13_/, ''));
            }
        } else if (type.startsWith('neg6_')) {
            if (window.Negatives6Trainer) {
                t = window.Negatives6Trainer.generateTask(type.replace(/^neg6_/, ''));
            }
        } else if (type.startsWith('prop6_')) {
            if (window.Proportions6Trainer) {
                t = window.Proportions6Trainer.generateTask(type.replace(/^prop6_/, ''));
            }
        } else if (type.startsWith('vieta_')) {
            if (window.VietaTrainer) {
                t = window.VietaTrainer.generateTask(type.replace(/^vieta_/, ''));
            }
        } else if (type.startsWith('linear_')) {
            if (window.LinearFunctionTrainer) {
                t = window.LinearFunctionTrainer.generateTask(type);
            }
        } else if (type.startsWith('triangle_lines_')) {
            if (window.TriangleLinesTrainer) {
                t = window.TriangleLinesTrainer.generateTask(type);
            }
        } else if (type.startsWith('units14_')) {
            if (window.UnitsConversion14Trainer) {
                t = window.UnitsConversion14Trainer.generateTask(type);
            }
        } else if (type.startsWith('units_')) {
            if (window.UnitsConversionTrainer) {
                t = window.UnitsConversionTrainer.generateTask(type);
            }
        } else if (type.startsWith('geo5_')) {
            if (window.VisualGeometry5Trainer) {
                t = window.VisualGeometry5Trainer.generateTask(type, { numericOnly: true });
            }
        } else if (type.startsWith('sets5_')) {
            if (window.Sets5Trainer) {
                t = window.Sets5Trainer.generateTask(type);
            }
        } else if (type.startsWith('tc_')) {
            if (window.TriangleCongruenceTrainer) {
                t = window.TriangleCongruenceTrainer.generateTask(type);
            }
        } else if (type.startsWith('theory_')) {
            if (window.MathTheoryQuizTrainer) {
                t = window.MathTheoryQuizTrainer.generateTask(type);
            }
        } else if (type.startsWith('divadv_')) {
            if (window.DivisorsAdvanced5Trainer) {
                t = window.DivisorsAdvanced5Trainer.generateTask(type);
            }
        }
        return t;
    }

    function generateUniqueTasksForType(type, count, existingFPs, batchFPs) {
        const generated = [];
        let attempts = 0;
        const maxAttempts = count * 45;

        while (generated.length < count && attempts < maxAttempts) {
            attempts++;
            const t = generateSingleTaskByType(type);
            if (!t) break;

            const fp = getTaskFingerprint(t);
            if (!existingFPs.has(fp) && !batchFPs.has(fp)) {
                batchFPs.add(fp);
                existingFPs.add(fp);
                if (!t.taskId) {
                    t.taskId = (type.startsWith('oge') ? type.split('_')[0] : 'task') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 5);
                }
                if (!t.trainerType) {
                    t.trainerType = type;
                }
                generated.push(t);
            }
        }
        return generated;
    }

    if (btnGenerateTasks) {
        btnGenerateTasks.addEventListener('click', () => {
            const type = genTrainerType.value;
            const count = Math.max(1, Math.min(20, parseInt(genTasksCount.value, 10) || 5));

            const existingFPs = new Set(constructorDraftTasks.map(getTaskFingerprint));
            const batchFPs = new Set();
            const generated = generateUniqueTasksForType(type, count, existingFPs, batchFPs);

            if (generated.length === 0) {
                alert('Все доступные уникальные задачи этого типа уже добавлены в черновик.');
                return;
            }

            if (hwInputSubject) {
                if (type.startsWith('phys_oge')) {
                    hwInputSubject.value = 'Физика';
                } else if (type.startsWith('inf_oge')) {
                    hwInputSubject.value = 'Информатика';
                } else {
                    const selectedOpt = genTrainerType.options[genTrainerType.selectedIndex];
                    const optgroup = selectedOpt ? selectedOpt.parentElement : null;
                    if (optgroup && optgroup.dataset && optgroup.dataset.subject === 'math') {
                        hwInputSubject.value = 'Математика';
                    }
                }
            }

            constructorDraftTasks = constructorDraftTasks.concat(generated);
            renderConstructorDraft();
            if (generated.length < count) {
                showToast(`Добавлено ${generated.length} уникальных задач (все возможные без повторов)`, 'info');
            } else {
                showToast(`Сгенерировано и добавлено ${generated.length} уникальных задач без повторов!`);
            }
        });
    }

    if (btnGenerateMix && mixTopicsList) {
        btnGenerateMix.addEventListener('click', () => {
            const checkedBoxes = Array.from(mixTopicsList.querySelectorAll('.mix-topic-checkbox:checked'));
            if (checkedBoxes.length === 0) {
                alert('Выберите хотя бы одну тему для генерации микса.');
                return;
            }

            const perTopic = mixTasksPerTopic
                ? Math.max(1, Math.min(10, parseInt(mixTasksPerTopic.value, 10) || 2))
                : 2;

            const existingFPs = new Set(constructorDraftTasks.map(getTaskFingerprint));
            const batchFPs = new Set();
            const generatedAll = [];
            const subjectsUsed = new Set();

            checkedBoxes.forEach(cb => {
                const type = cb.value;
                if (cb.dataset.subject) subjectsUsed.add(cb.dataset.subject);
                const batch = generateUniqueTasksForType(type, perTopic, existingFPs, batchFPs);
                generatedAll.push(...batch);
            });

            if (generatedAll.length === 0) {
                alert('Все доступные уникальные задачи по выбранным темам уже добавлены в черновик.');
                return;
            }

            if (hwInputSubject && subjectsUsed.size === 1) {
                const onlySubj = Array.from(subjectsUsed)[0];
                if (onlySubj === 'inf') hwInputSubject.value = 'Информатика';
                else if (onlySubj === 'math') hwInputSubject.value = 'Математика';
            }

            constructorDraftTasks = constructorDraftTasks.concat(generatedAll);
            renderConstructorDraft();
            showToast(`🎲 Добавлен микс: ${generatedAll.length} задач из ${checkedBoxes.length} тем!`);
        });
    }

    // One-click OGE Mock Exam (Пробник ОГЭ) builder
    const btnBuildOgeMath = document.getElementById('btn-build-oge-math');
    const btnBuildOgeInf = document.getElementById('btn-build-oge-inf');
    const probnikIncludePart1_5 = document.getElementById('probnik-include-part1-5');
    const probnikPart1_5Theme = document.getElementById('probnik-part1-5-theme');
    const probnikIncludePart2 = document.getElementById('probnik-include-part2');
    const probnikMetaHint = document.getElementById('probnik-meta-hint');

    function getProbnikMathRangeLabel(withPart1_5, withPart2) {
        const startNum = withPart1_5 ? 1 : 6;
        const endNum = withPart2 ? 23 : 19;
        const total = endNum - startNum + 1;
        return {
            startNum,
            endNum,
            total,
            rangeText: withPart2 ? `№${startNum}–${endNum}` : `Часть 1: №${startNum}–${endNum}`
        };
    }

    function updateProbnikMetaHint() {
        const withPart1_5 = !probnikIncludePart1_5 || probnikIncludePart1_5.checked;
        const withPart2 = !probnikIncludePart2 || probnikIncludePart2.checked;
        if (probnikPart1_5Theme) {
            probnikPart1_5Theme.disabled = !withPart1_5;
            probnikPart1_5Theme.style.opacity = withPart1_5 ? '1' : '0.5';
        }
        const info = getProbnikMathRangeLabel(withPart1_5, withPart2);
        if (probnikMetaHint) {
            probnikMetaHint.textContent = `Математика: ${info.total} зад. (${info.rangeText}) · Информатика: 10 зад. (№1–10)`;
        }
        if (btnBuildOgeMath) {
            btnBuildOgeMath.title = `Собрать вариант ОГЭ по математике из всех доступных заданий (№${info.startNum}–${info.endNum})`;
        }
    }

    if (probnikIncludePart1_5) {
        probnikIncludePart1_5.addEventListener('change', updateProbnikMetaHint);
    }
    if (probnikIncludePart2) {
        probnikIncludePart2.addEventListener('change', updateProbnikMetaHint);
    }
    updateProbnikMetaHint();

    function buildOgeMockExam(mode) {
        const isMath = mode === 'math';
        const withPart1_5 = isMath && (!probnikIncludePart1_5 || probnikIncludePart1_5.checked);
        const withPart2 = isMath && (!probnikIncludePart2 || probnikIncludePart2.checked);
        const selectedTheme1_5 = (probnikPart1_5Theme && probnikPart1_5Theme.value) || 'mixed_all';

        if (constructorDraftTasks.length > 0) {
            const ok = confirm(`В черновике уже есть ${constructorDraftTasks.length} зад. Заменить текущий список новым пробником ОГЭ?`);
            if (!ok) return;
        }

        const existingFPs = new Set();
        const batchFPs = new Set();
        const assembled = [];
        const skipped = [];
        let part1_5Title = '';

        // Общий сюжет для заданий №1–5 (как в настоящем КИМ ОГЭ)
        if (isMath && withPart1_5) {
            if (window.OgeTask1_5Trainer && typeof window.OgeTask1_5Trainer.generateSet === 'function') {
                try {
                    const setObj = window.OgeTask1_5Trainer.generateSet(selectedTheme1_5);
                    if (setObj && Array.isArray(setObj.tasks) && setObj.tasks.length > 0) {
                        part1_5Title = setObj.title || '';
                        setObj.tasks.forEach(t => {
                            const label = `ОГЭ №${t.subNum}`;
                            const qHtml = typeof window.OgeTask1_5Trainer.wrapStandaloneQuestion === 'function'
                                ? window.OgeTask1_5Trainer.wrapStandaloneQuestion(setObj, t)
                                : `${setObj.contextHtml || ''}${setObj.svgHtml || ''}${setObj.tableHtml || ''}${t.questionHtml || ''}`;
                            const task = {
                                id: `oge1_5_${setObj.theme}_${t.subNum}_${Math.random().toString(36).slice(2, 7)}`,
                                theme: setObj.theme,
                                archived: Boolean(setObj.archived),
                                themeTitle: setObj.title,
                                subNum: t.subNum,
                                category: t.category,
                                catName: t.catName && t.catName.includes(label)
                                    ? t.catName
                                    : `${label} · ${setObj.title}${t.catName ? ' — ' + t.catName : ''}`,
                                answerType: t.answerType,
                                questionHtml: qHtml,
                                rawQuestionHtml: t.questionHtml,
                                contextHtml: setObj.contextHtml,
                                svgHtml: setObj.svgHtml,
                                tableHtml: setObj.tableHtml,
                                answer: t.answer,
                                displayAnswer: t.displayAnswer,
                                solutionSteps: t.solutionSteps,
                                hint: t.hint,
                                options: t.options,
                                correctOptionIndex: t.correctOptionIndex
                            };
                            assembled.push(task);
                        });
                    } else {
                        skipped.push('ОГЭ №1–5');
                    }
                } catch (err) {
                    console.error('Failed to generate OGE 1-5 set for probnik', err);
                    skipped.push('ОГЭ №1–5');
                }
            } else {
                skipped.push('ОГЭ №1–5');
            }
        }

        const specList = isMath
            ? [
                { type: 'oge6_all',  label: 'ОГЭ №6' },
                { type: 'oge7_all',  label: 'ОГЭ №7' },
                { type: 'oge8_all',  label: 'ОГЭ №8' },
                { type: 'oge9_all',  label: 'ОГЭ №9' },
                { type: 'oge10_all', label: 'ОГЭ №10' },
                { type: 'oge11_all', label: 'ОГЭ №11' },
                { type: 'oge12_all', label: 'ОГЭ №12' },
                { type: 'oge13_all', label: 'ОГЭ №13' },
                { type: 'oge14_all', label: 'ОГЭ №14' },
                { type: 'oge15_all', label: 'ОГЭ №15' },
                { type: 'oge16_all', label: 'ОГЭ №16' },
                { type: 'oge17_all', label: 'ОГЭ №17' },
                { type: 'oge18_all', label: 'ОГЭ №18' },
                { type: 'oge19_all', label: 'ОГЭ №19' },
                ...(withPart2 ? [
                    { type: 'oge20_all', label: 'ОГЭ №20' },
                    { type: 'oge21_all', label: 'ОГЭ №21' },
                    { type: 'oge22_all', label: 'ОГЭ №22' },
                    { type: 'oge23_all', label: 'ОГЭ №23' }
                ] : [])
            ]
            : [
                { type: 'inf_oge1_all',  label: 'Инф. ОГЭ №1' },
                { type: 'inf_oge2_all',  label: 'Инф. ОГЭ №2' },
                { type: 'inf_oge3_all',  label: 'Инф. ОГЭ №3' },
                { type: 'inf_oge4_all',  label: 'Инф. ОГЭ №4' },
                { type: 'inf_oge5_all',  label: 'Инф. ОГЭ №5' },
                { type: 'inf_oge6_all',  label: 'Инф. ОГЭ №6' },
                { type: 'inf_oge7_all',  label: 'Инф. ОГЭ №7' },
                { type: 'inf_oge8_all',  label: 'Инф. ОГЭ №8' },
                { type: 'inf_oge9_all',  label: 'Инф. ОГЭ №9' },
                { type: 'inf_oge10_all', label: 'Инф. ОГЭ №10' }
            ];

        specList.forEach(spec => {
            const items = generateUniqueTasksForType(spec.type, 1, existingFPs, batchFPs);
            if (items.length > 0) {
                const task = items[0];
                if (!task.catName) {
                    task.catName = spec.label;
                } else if (!task.catName.includes(spec.label)) {
                    task.catName = `${spec.label} · ${task.catName}`;
                }
                assembled.push(task);
            } else {
                skipped.push(spec.label);
            }
        });

        if (assembled.length === 0) {
            alert('Не удалось сгенерировать задания для пробника ОГЭ. Проверьте, что тренажёры загружены.');
            return;
        }

        constructorDraftTasks = assembled;

        const mathInfo = getProbnikMathRangeLabel(withPart1_5, withPart2);
        if (hwInputSubject) {
            hwInputSubject.value = isMath ? 'Математика' : 'Информатика';
        }
        if (hwInputTitle) {
            const curTitle = hwInputTitle.value.trim();
            if (!curTitle || curTitle.startsWith('Пробник ОГЭ')) {
                hwInputTitle.value = isMath
                    ? `Пробник ОГЭ по математике (${mathInfo.rangeText})`
                    : 'Пробник ОГЭ по информатике (№1–10)';
            }
        }
        if (hwInputDesc) {
            const curDesc = hwInputDesc.value.trim();
            if (!curDesc || curDesc.startsWith('Пробный вариант ОГЭ')) {
                if (isMath) {
                    const p15Desc = withPart1_5 ? `№1–5 (${part1_5Title || 'общий сюжет'}), ` : '';
                    const p2Desc = withPart2 ? ', №20–23 — Часть 2' : '';
                    hwInputDesc.value = `Пробный вариант ОГЭ по математике: ${p15Desc}№6–19 — Часть 1${p2Desc}.`;
                } else {
                    hwInputDesc.value = 'Пробный вариант ОГЭ по информатике: задания №1–10 (Часть 1).';
                }
            }
        }

        renderConstructorDraft();

        if (skipped.length > 0) {
            showToast(`Собран пробник: ${assembled.length} зад. (пропущено: ${skipped.join(', ')})`, 'info');
        } else {
            showToast(`🎯 Собран пробник ОГЭ (${isMath ? 'Математика' : 'Информатика'}): ${assembled.length} заданий!`);
        }
    }

    if (btnBuildOgeMath) {
        btnBuildOgeMath.addEventListener('click', () => buildOgeMockExam('math'));
    }
    if (btnBuildOgeInf) {
        btnBuildOgeInf.addEventListener('click', () => buildOgeMockExam('inf'));
    }

    // Manual task adder
    if (btnAddManualTask) {
        btnAddManualTask.addEventListener('click', () => {
            const condition = document.getElementById('manual-task-condition').value.trim();
            const cat = document.getElementById('manual-task-cat').value.trim() || 'Авторская задача';
            const ans = document.getElementById('manual-task-ans').value.trim();
            const sol = document.getElementById('manual-task-solution').value.trim();

            if (!condition || !ans) {
                alert('Пожалуйста, введите условие задачи и правильный ответ.');
                return;
            }

            const parsedAns = parseFloat(ans.replace(',', '.'));
            const finalAns = isNaN(parsedAns) ? ans : parsedAns;
            const manualBonusCb = document.getElementById('manual-task-is-bonus');
            const isBonus = Boolean(manualBonusCb && manualBonusCb.checked);

            constructorDraftTasks.push({
                category: 'custom',
                catName: cat,
                questionHtml: `<div>${formatMathHtml(escapeHtml(condition)).replace(/\n/g, '<br>')}</div>`,
                answer: finalAns,
                displayAnswer: ans,
                solutionSteps: sol ? [formatMathHtml(escapeHtml(sol))] : [],
                isBonus
            });

            // Clear fields
            document.getElementById('manual-task-condition').value = '';
            document.getElementById('manual-task-ans').value = '';
            document.getElementById('manual-task-solution').value = '';
            if (manualBonusCb) manualBonusCb.checked = false;

            renderConstructorDraft();
            showToast('Авторская задача добавлена в список');
        });
    }

    // Publish Homework
    if (btnPublishHomework) {
        btnPublishHomework.addEventListener('click', async () => {
            const classId = hwTargetClass.value;
            const studentIdVal = hwTargetStudent ? hwTargetStudent.value : '';
            const studentId = studentIdVal ? parseInt(studentIdVal, 10) : null;
            const title = hwInputTitle.value.trim();
            const subject = hwInputSubject.value.trim() || 'Математика';
            const deadline = hwInputDeadline.value || null;
            const desc = hwInputDesc.value.trim();
            if (hwInputConspect && hwInputConspect.value.trim()) addConspectFromSelect();
            const conspectUrl = serializeConspectUrls(selectedConspectUrls);
            if (hwInputCheatsheet && hwInputCheatsheet.value.trim()) addCheatsheetFromSelect();
            const cheatsheetsPayload = selectedCheatsheets.slice(0, MAX_HW_CHEATSHEETS);
            const hwType = selectedHwType || 'homework';
            const passThreshold = hwType === 'checkpoint'
                ? Math.max(0, Math.min(100, parseInt(hwInputPassThreshold?.value || '70', 10) || 70))
                : null;

            if (!classId) {
                alert('Пожалуйста, выберите класс для назначения задания.');
                hwTargetClass.focus();
                return;
            }
            if (!title) {
                alert('Пожалуйста, укажите название домашнего задания.');
                hwInputTitle.focus();
                return;
            }
            if (constructorDraftTasks.length === 0) {
                alert('Домашнее задание должно содержать хотя бы одну задачу.');
                return;
            }
            const mandatoryDraftCount = constructorDraftTasks.filter(t => !(t && (t.isBonus || t.is_bonus))).length;
            if (mandatoryDraftCount === 0) {
                alert('Домашнее задание должно содержать хотя бы одну обязательную задачу (не все задачи могут быть дополнительными).');
                return;
            }

            btnPublishHomework.disabled = true;
            btnPublishHomework.textContent = editingHomeworkId ? 'Сохранение изменений...' : 'Публикация...';

            try {
                if (editingHomeworkId) {
                    const res = await fetch(`/api/teacher/homeworks/${editingHomeworkId}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            class_id: parseInt(classId, 10),
                            title,
                            subject,
                            description: desc,
                            deadline,
                            student_id: studentId,
                            hw_type: hwType,
                            pass_threshold: passThreshold,
                            conspect_url: conspectUrl,
                            cheatsheets: cheatsheetsPayload,
                            tasks: constructorDraftTasks
                        })
                    });
                    const data = await res.json();
                    if (data.success) {
                        studentBankHistoryCache.clear();
                        showToast('✓ Домашнее задание успешно обновлено!');
                        cancelEditingHomework();
                        switchTab('grading');
                        loadGrading();
                    } else {
                        alert(data.error || 'Ошибка при обновлении домашнего задания');
                    }
                } else {
                    const res = await fetch('/api/teacher/homeworks', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            class_id: parseInt(classId, 10),
                            student_id: studentId,
                            title,
                            subject,
                            description: desc,
                            deadline,
                            hw_type: hwType,
                            pass_threshold: passThreshold,
                            conspect_url: conspectUrl,
                            cheatsheets: cheatsheetsPayload,
                            tasks: constructorDraftTasks
                        })
                    });
                    const data = await res.json();
                    if (data.success) {
                        studentBankHistoryCache.clear();
                        showToast(hwType === 'checkpoint' ? '🏁 Контрольная точка успешно опубликована!' : 'Домашнее задание успешно опубликовано!');
                        constructorDraftTasks = [];
                        saveDraftToStorage();
                        hwInputTitle.value = '';
                        hwInputDesc.value = '';
                        selectedConspectUrls = [];
                        if (hwInputConspect) hwInputConspect.value = '';
                        renderSelectedConspects();
                        resetCheatsheetsState();
                        setConstructorHwType('homework', 70);
                        if (hwTargetStudent) {
                            hwTargetStudent.innerHTML = '<option value="">👥 Всему классу (все ученики)</option>';
                        }
                        syncFullBankLink();
                        renderConstructorDraft();
                        switchTab('grading');
                        loadGrading();
                    } else {
                        alert(data.error || 'Ошибка при создании домашнего задания');
                    }
                }
            } catch(err) {
                console.error('SERVER ERR:', err); alert('ERR: ' + err.message);
            } finally {
                btnPublishHomework.disabled = false;
                btnPublishHomework.textContent = editingHomeworkId ? '💾 Сохранить изменения в задании' : '🚀 Опубликовать домашнее задание';
            }
        });
    }

    // -------------------------------------------------------------------------
    // Bank of Tasks Integration & Manual Picker
    // -------------------------------------------------------------------------
    function populateBankTopicSelect(selectEl, selectedId) {
        if (!selectEl || !window.BankTasksData || !Array.isArray(window.BankTasksData.topics)) return;
        const topics = window.BankTasksData.topics;

        const physicsTests = topics.filter(t => t.subject === 'physics' && t.isTest);
        const physicsProblems = topics.filter(t => t.subject === 'physics' && !t.isTest);
        const mathTopics = topics.filter(t => t.subject === 'math');
        const informaticsTopics = topics.filter(t => t.subject === 'informatics');
        const englishTopics = topics.filter(t => t.subject === 'english');
        const otherTopics = topics.filter(t => t.subject !== 'physics' && t.subject !== 'math' && t.subject !== 'english' && t.subject !== 'informatics');

        let html = '<option value="">-- Выберите тему из Банка задач --</option>';

        if (physicsTests.length > 0) {
            html += '<optgroup label="⚡ Физика 8 класс · Тестирования (по 15 вопросов)">';
            physicsTests.forEach(t => {
                const sel = t.id === selectedId ? 'selected' : '';
                html += `<option value="${t.id}" ${sel}>[Тест] ${escapeHtml(t.title)} (${t.tasks.length} вопр.)</option>`;
            });
            html += '</optgroup>';
        }

        if (physicsProblems.length > 0) {
            html += '<optgroup label="🔬 Физика 7, 9, 10 классы · Задачи">';
            physicsProblems.forEach(t => {
                const sel = t.id === selectedId ? 'selected' : '';
                html += `<option value="${t.id}" ${sel}>${escapeHtml(t.title)} (${t.tasks.length} зад.)</option>`;
            });
            html += '</optgroup>';
        }

        if (mathTopics.length > 0) {
            html += '<optgroup label="📐 Математика · Задачи и вычисления">';
            mathTopics.forEach(t => {
                const sel = t.id === selectedId ? 'selected' : '';
                html += `<option value="${t.id}" ${sel}>${escapeHtml(t.title)} (${t.tasks.length} зад.)</option>`;
            });
            html += '</optgroup>';
        }

        if (informaticsTopics.length > 0) {
            html += '<optgroup label="💻 Информатика · ОГЭ (задания 1–10)">';
            informaticsTopics.forEach(t => {
                const sel = t.id === selectedId ? 'selected' : '';
                html += `<option value="${t.id}" ${sel}>${escapeHtml(t.title)} (${t.tasks.length} зад.)</option>`;
            });
            html += '</optgroup>';
        }

        if (englishTopics.length > 0) {
            html += '<optgroup label="🇬🇧 Английский язык">';
            englishTopics.forEach(t => {
                const sel = t.id === selectedId ? 'selected' : '';
                html += `<option value="${t.id}" ${sel}>${escapeHtml(t.title)} (${t.tasks.length} зад.)</option>`;
            });
            html += '</optgroup>';
        }

        if (otherTopics.length > 0) {
            html += '<optgroup label="📚 Другие темы">';
            otherTopics.forEach(t => {
                const sel = t.id === selectedId ? 'selected' : '';
                html += `<option value="${t.id}" ${sel}>${escapeHtml(t.title)} (${t.tasks.length} зад.)</option>`;
            });
            html += '</optgroup>';
        }

        selectEl.innerHTML = html;
    }

    function updateBankTopicStats() {
        if (!bankTopicSelect || !bankTopicStatsText) return;
        const tid = bankTopicSelect.value;
        if (!tid || !window.BankTasksData) {
            bankTopicStatsText.textContent = 'Выберите тему для просмотра';
            return;
        }
        const topic = window.BankTasksData.getTopicById(tid);
        if (!topic) {
            bankTopicStatsText.textContent = '';
            return;
        }
        const typeLabel = topic.isTest ? 'тестовых вопросов' : 'заданий';
        bankTopicStatsText.innerHTML = `В теме: <strong>${topic.tasks.length}</strong> ${typeLabel} · Класс: <strong>${escapeHtml(topic.class || 'Все')}</strong>`;
    }

    let bankTopicsInitialized = false;
    function initBankTopics() {
        if (bankTopicsInitialized) return;
        if (!window.BankTasksData) return;
        bankTopicsInitialized = true;
        populateBankTopicSelect(bankTopicSelect);
        updateBankTopicStats();
    }

    if (bankTopicSelect) {
        bankTopicSelect.addEventListener('change', () => {
            updateBankTopicStats();
            const tid = bankTopicSelect.value;
            if (tid && window.BankTasksData) {
                const topic = window.BankTasksData.getTopicById(tid);
                if (topic && hwInputSubject) {
                    if (topic.subject === 'physics') {
                        hwInputSubject.value = 'Физика';
                    } else if (topic.subject === 'english') {
                        hwInputSubject.value = 'Английский язык';
                    } else if (topic.subject === 'math') {
                        hwInputSubject.value = 'Математика';
                    } else if (topic.subject === 'informatics') {
                        hwInputSubject.value = 'Информатика';
                    }
                }
            }
        });
    }

    if (btnAddBankRandom) {
        btnAddBankRandom.addEventListener('click', async () => {
            await ensureConstructorAssetsLoaded();
            const tid = bankTopicSelect ? bankTopicSelect.value : '';
            if (!tid) {
                alert('Пожалуйста, выберите тему из Банка задач.');
                if (bankTopicSelect) bankTopicSelect.focus();
                return;
            }
            if (!window.BankTasksData || !window.BankTasksRunner) {
                alert('Модуль Банка задач ещё загружается...');
                return;
            }
            const topic = window.BankTasksData.getTopicById(tid);
            if (!topic || !Array.isArray(topic.tasks) || topic.tasks.length === 0) {
                alert('В выбранной теме нет заданий.');
                return;
            }

            const count = Math.max(1, Math.min(topic.tasks.length, parseInt(bankTasksCount.value, 10) || 3));
            const existingBankIds = new Set(constructorDraftTasks.map(t => t.bankTaskId || t.id));
            const available = topic.tasks.filter(t => !existingBankIds.has(t.id));

            if (available.length === 0) {
                alert('Все задания из этой темы уже добавлены в ваше текущее домашнее задание!');
                return;
            }

            const shuffled = [...available].sort(() => 0.5 - Math.random());
            const toAdd = shuffled.slice(0, count);

            const converted = toAdd.map(t => window.BankTasksRunner.convertBankTaskToHomeworkTask(t, topic));
            constructorDraftTasks = constructorDraftTasks.concat(converted);
            renderConstructorDraft();
            showToast(`Добавлено ${converted.length} зад. из темы «${topic.title}»`);
        });
    }

    // --- Manual Task Picker Modal Logic ---
    let pickerCurrentTopic = null;
    let pickerSelectedTaskIds = new Set();
    let pickerStudentHistory = null;

    async function openBankPickerModal(topicId) {
        await ensureConstructorAssetsLoaded();
        if (!modalBankTasksPicker || !window.BankTasksData) return;
        const defaultTid = topicId || (bankTopicSelect ? bankTopicSelect.value : '') || (window.BankTasksData.topics[0] ? window.BankTasksData.topics[0].id : '');
        populateBankTopicSelect(modalBankTopicSelect, defaultTid);
        if (modalBankTopicSelect) {
            modalBankTopicSelect.value = defaultTid;
        }
        const selectedSid = hwTargetStudent ? String(hwTargetStudent.value || '').trim() : '';
        pickerStudentHistory = selectedSid ? (studentBankHistoryCache.get(selectedSid) || null) : null;
        loadPickerTopic(defaultTid);
        if (modalBankSearch) modalBankSearch.value = '';
        modalBankTasksPicker.showModal();
        if (selectedSid && !pickerStudentHistory) {
            fetchStudentBankHistory(selectedSid).then(hist => {
                if (hist && hwTargetStudent && String(hwTargetStudent.value || '').trim() === selectedSid) {
                    pickerStudentHistory = hist;
                    renderPickerTasks();
                }
            });
        }
    }

    function loadPickerTopic(topicId) {
        pickerSelectedTaskIds.clear();
        pickerCurrentTopic = window.BankTasksData ? window.BankTasksData.getTopicById(topicId) : null;
        const subtitle = document.getElementById('bank-picker-topic-subtitle');
        if (subtitle && pickerCurrentTopic) {
            subtitle.textContent = `${pickerCurrentTopic.title} · ${pickerCurrentTopic.tasks.length} заданий (Класс: ${pickerCurrentTopic.class || 'Все'})`;
        }
        renderPickerTasks();
    }

    function renderPickerTasks() {
        if (!modalBankTasksList) return;
        if (!pickerCurrentTopic || !Array.isArray(pickerCurrentTopic.tasks) || pickerCurrentTopic.tasks.length === 0) {
            modalBankTasksList.innerHTML = '<div style="text-align:center; padding:2rem; color:var(--muted);">В этой теме пока нет заданий</div>';
            updatePickerSelectionCount();
            return;
        }

        const searchQuery = modalBankSearch ? modalBankSearch.value.trim().toLowerCase() : '';
        const existingBankIds = new Set(constructorDraftTasks.map(t => t.bankTaskId || t.id));

        let visibleTasks = pickerCurrentTopic.tasks;
        if (searchQuery) {
            visibleTasks = visibleTasks.filter(t => {
                const raw = ((t.text || '') + ' ' + (t.html || '') + ' ' + (t.title || '') + ' ' + (t.explanation || '')).toLowerCase();
                return raw.includes(searchQuery);
            });
        }

        if (visibleTasks.length === 0) {
            modalBankTasksList.innerHTML = '<div style="text-align:center; padding:2rem; color:var(--muted);">Ничего не найдено по вашему поисковому запросу</div>';
            updatePickerSelectionCount();
            return;
        }

        modalBankTasksList.innerHTML = visibleTasks.map((t, idx) => {
            const isAlreadyInDraft = existingBankIds.has(t.id);
            const isChecked = pickerSelectedTaskIds.has(t.id);
            const itemBg = isAlreadyInDraft ? 'rgba(255, 255, 255, 0.02)' : 'var(--surface-card)';
            const itemBorder = isChecked ? 'var(--accent-cyan)' : 'var(--line)';

            let studentStatusBadge = '';
            if (pickerStudentHistory) {
                const hwInfo = pickerStudentHistory.history ? pickerStudentHistory.history[t.id] : null;
                const isSelfSolved = pickerStudentHistory.selfSolvedSet && pickerStudentHistory.selfSolvedSet.has(t.id);
                if (hwInfo) {
                    const delTag = hwInfo.lastHwDeleted ? ' · удалено' : '';
                    if (hwInfo.solvedInHw) {
                        studentStatusBadge = `<span style="font-size:0.72rem; padding:2px 7px; border-radius:4px; background:rgba(16,185,129,0.16); color:#34d399; font-weight:700;" title="ДЗ: ${escapeHtml(hwInfo.lastHwTitle)}${delTag}">✓ Выполнена в ДЗ${delTag}</span>`;
                    } else if (hwInfo.attemptedInHw) {
                        studentStatusBadge = `<span style="font-size:0.72rem; padding:2px 7px; border-radius:4px; background:rgba(245,158,11,0.18); color:#fbbf24; font-weight:700;" title="ДЗ: ${escapeHtml(hwInfo.lastHwTitle)}${delTag}">📌 Была в ДЗ (ошибка)${delTag}</span>`;
                    } else {
                        studentStatusBadge = `<span style="font-size:0.72rem; padding:2px 7px; border-radius:4px; background:rgba(99,102,241,0.18); color:#a5b4fc; font-weight:700;" title="ДЗ: ${escapeHtml(hwInfo.lastHwTitle)}${delTag}">📌 Была в ДЗ${delTag}</span>`;
                    }
                } else if (isSelfSolved) {
                    studentStatusBadge = `<span style="font-size:0.72rem; padding:2px 7px; border-radius:4px; background:rgba(56,189,248,0.15); color:#38bdf8; font-weight:700;" title="Ученик решал задачу самостоятельно на сайте">💡 Решена на сайте</span>`;
                }
            }

            const rawPreviewHtml = t.html ? t.html : (t.text || '');
            const previewTmp = document.createElement('div');
            previewTmp.innerHTML = rawPreviewHtml;
            let plainPreview = (previewTmp.textContent || previewTmp.innerText || '').replace(/\s+/g, ' ').trim();
            if (plainPreview.length > 250) {
                plainPreview = plainPreview.slice(0, 250).trim() + '...';
            }
            const previewText = formatMathHtml(escapeHtml(plainPreview));

            let optionsPreview = '';
            if (t.options && Array.isArray(t.options)) {
                const letters = ['А', 'Б', 'В', 'Г'];
                optionsPreview = `
                    <div style="margin-top:6px; font-size:0.8rem; color:var(--muted); display:flex; flex-wrap:wrap; gap:8px;">
                        ${t.options.map((opt, i) => `<span><strong style="color:var(--ink);">${letters[i] || (i+1)})</strong> ${escapeHtml(opt)}</span>`).join('')}
                    </div>
                `;
            }

            let thumbHtml = '';
            if (t.image) {
                const cleanPath = t.image.replace(/^(\.\.\/|\.\/)+/, '');
                thumbHtml = `<img src="${cleanPath}" alt="" style="width:54px; height:54px; object-fit:cover; border-radius:6px; border:1px solid var(--line); flex-shrink:0;">`;
            }

            return `
                <div class="bank-picker-task-card" data-task-id="${t.id}" style="display:flex; gap:12px; align-items:flex-start; flex-shrink:0; padding:10px 14px; background:${itemBg}; border:1px solid ${itemBorder}; border-radius:var(--r-sm); opacity:${isAlreadyInDraft ? 0.6 : 1};">
                    <input type="checkbox" class="bank-picker-cb" data-task-id="${t.id}" ${isAlreadyInDraft ? 'disabled' : ''} ${isChecked ? 'checked' : ''} style="margin-top:4px; width:18px; height:18px; cursor:${isAlreadyInDraft ? 'default' : 'pointer'}; accent-color:var(--accent-cyan);">
                    ${thumbHtml}
                    <div style="flex:1; min-width:0;">
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px; flex-wrap:wrap;">
                            <span style="font-weight:700; font-size:0.88rem; color:var(--ink);">
                                №${t.num || idx + 1}. ${escapeHtml(t.title || 'Задание')}
                            </span>
                            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                                ${studentStatusBadge}
                                ${isAlreadyInDraft ? '<span style="font-size:0.75rem; color:var(--accent-emerald); font-weight:700;">✓ Уже в Д/З</span>' : ''}
                            </div>
                        </div>
                        <div style="font-size:0.84rem; color:var(--ink); line-height:1.4;">${previewText}</div>
                        ${optionsPreview}
                        ${t.unit ? `<div style="font-size:0.78rem; color:var(--muted); margin-top:4px;">Ед. изм.: <strong>${escapeHtml(t.unit)}</strong></div>` : ''}
                    </div>
                </div>
            `;
        }).join('');

        modalBankTasksList.querySelectorAll('.bank-picker-cb').forEach(cb => {
            cb.addEventListener('change', () => {
                const tid = cb.getAttribute('data-task-id');
                if (cb.checked) {
                    pickerSelectedTaskIds.add(tid);
                } else {
                    pickerSelectedTaskIds.delete(tid);
                }
                const card = cb.closest('.bank-picker-task-card');
                if (card) {
                    card.style.borderColor = cb.checked ? 'var(--accent-cyan)' : 'var(--line)';
                }
                updatePickerSelectionCount();
            });
        });

        updatePickerSelectionCount();
    }

    function updatePickerSelectionCount() {
        if (modalBankSelectedCount) {
            modalBankSelectedCount.textContent = pickerSelectedTaskIds.size;
        }
    }

    if (btnOpenBankPicker) {
        btnOpenBankPicker.addEventListener('click', () => {
            const tid = bankTopicSelect ? bankTopicSelect.value : '';
            openBankPickerModal(tid);
        });
    }

    if (modalBankTopicSelect) {
        modalBankTopicSelect.addEventListener('change', () => {
            loadPickerTopic(modalBankTopicSelect.value);
        });
    }

    if (modalBankSearch) {
        modalBankSearch.addEventListener('input', () => {
            renderPickerTasks();
        });
    }

    if (btnBankSelectAll) {
        btnBankSelectAll.addEventListener('click', () => {
            if (!pickerCurrentTopic || !modalBankTasksList) return;
            modalBankTasksList.querySelectorAll('.bank-picker-cb:not(:disabled)').forEach(cb => {
                const tid = cb.getAttribute('data-task-id');
                cb.checked = true;
                pickerSelectedTaskIds.add(tid);
                const card = cb.closest('.bank-picker-task-card');
                if (card) card.style.borderColor = 'var(--accent-cyan)';
            });
            updatePickerSelectionCount();
        });
    }

    if (btnBankDeselectAll) {
        btnBankDeselectAll.addEventListener('click', () => {
            if (!modalBankTasksList) return;
            modalBankTasksList.querySelectorAll('.bank-picker-cb').forEach(cb => {
                const tid = cb.getAttribute('data-task-id');
                cb.checked = false;
                pickerSelectedTaskIds.delete(tid);
                const card = cb.closest('.bank-picker-task-card');
                if (card) card.style.borderColor = 'var(--line)';
            });
            updatePickerSelectionCount();
        });
    }

    if (btnConfirmAddBankTasks) {
        btnConfirmAddBankTasks.addEventListener('click', () => {
            if (pickerSelectedTaskIds.size === 0) {
                alert('Пожалуйста, отметьте галочками хотя бы одну задачу.');
                return;
            }
            if (!pickerCurrentTopic || !window.BankTasksRunner) return;

            const tasksToAdd = pickerCurrentTopic.tasks.filter(t => pickerSelectedTaskIds.has(t.id));
            const converted = tasksToAdd.map(t => window.BankTasksRunner.convertBankTaskToHomeworkTask(t, pickerCurrentTopic));

            constructorDraftTasks = constructorDraftTasks.concat(converted);
            renderConstructorDraft();
            modalBankTasksPicker.close();
            showToast(`Добавлено ${converted.length} задач в черновик Д/З!`);
        });
    }

    window.addEventListener('storage', (e) => {
        if (e.key === 'teacher_hw_draft_tasks' && !editingHomeworkId) {
            loadDraftFromStorage();
            renderConstructorDraft();
        }
    });


    // =========================================================================
    // HOMEWORK GRADING & REVIEW
    // =========================================================================
    const gradingHwGrid = document.getElementById('grading-hw-grid');
    const btnRefreshGrading = document.getElementById('btn-refresh-grading');
    const modalSubmissionsList = document.getElementById('modal-submissions-list');
    const submissionsTableBody = document.getElementById('submissions-table-body');
    const modalReviewSubmission = document.getElementById('modal-review-submission');
    const formGradeSubmission = document.getElementById('form-grade-submission');

    let currentReviewHw = null;
    let currentReviewSubmission = null;

    let gradingHomeworksCache = [];
    let gradingArchivedCount = 0;
    let activeGradingFilter = 'all';
    let gradingSearchQuery = '';

    let currentHwSubmissions = [];
    let currentSubmissionsFilter = 'all';
    let gradingToolbarBound = false;
    let submissionsToolbarBound = false;

    if (btnRefreshGrading) {
        btnRefreshGrading.addEventListener('click', loadGrading);
    }

    // Автообновление списка сданных работ при оценивании в новом окне
    window.addEventListener('message', (ev) => {
        if (ev.data && ev.data.type === 'hw-graded') {
            if (currentReviewHw) {
                openSubmissionsModal(currentReviewHw);
            }
            loadGrading();
        }
    });

    function getHwGradingPriority(h) {
        const subCount = h.submittedCount !== undefined ? h.submittedCount : (h.submissions_count || 0);
        const chkCount = h.checkedCount !== undefined ? h.checkedCount : (h.checked_count || 0);
        const unreviewed = Math.max(0, subCount - chkCount);

        // 0: Непроверенные работы (есть сданные, требующие проверки) -> В САМОМ ВЕРХУ!
        if (unreviewed > 0) return 0;
        // 1: Ожидают сдачи (пока 0 сданных работ)
        if (subCount === 0) return 1;
        // 2: Уже проверенные работы (все сданные проверены) -> ВНИЗ СПИСКА!
        return 2;
    }

    let gradingCurrentPage = 1;
    const GRADING_PAGE_SIZE = 12;

    function initGradingToolbar() {
        if (gradingToolbarBound) return;
        gradingToolbarBound = true;

        document.querySelectorAll('.grading-filter-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.grading-filter-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                const nextFilter = btn.getAttribute('data-filter') || 'all';
                const prevFilter = activeGradingFilter;
                activeGradingFilter = nextFilter;
                gradingCurrentPage = 1;
                if (nextFilter === 'archived' || prevFilter === 'archived') {
                    loadGrading();
                } else {
                    renderGradingGrid();
                }
            });
        });

        const archiveOldBtn = document.getElementById('btn-archive-old-hw');
        if (archiveOldBtn) {
            archiveOldBtn.addEventListener('click', async () => {
                if (!confirm('Перенести в архив все домашние задания, выданные более 30 дней назад? Все оценки и сданные работы останутся в досье учеников.')) return;
                archiveOldBtn.disabled = true;
                try {
                    const res = await fetch('/api/teacher/homeworks/archive-old', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ days: 30 })
                    });
                    const data = await res.json();
                    if (data && data.success) {
                        gradingArchivedCount = data.archivedCount || 0;
                        showToast(data.archived > 0 ? `Перенесено в архив: ${data.archived}` : 'Заданий старше 30 дней не найдено');
                        loadGrading();
                    } else {
                        alert((data && data.error) || 'Не удалось архивировать задания');
                    }
                } catch (e) {
                    alert('Ошибка сети');
                } finally {
                    archiveOldBtn.disabled = false;
                }
            });
        }

        const searchInput = document.getElementById('grading-search-input');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                gradingSearchQuery = (e.target.value || '').trim().toLowerCase();
                gradingCurrentPage = 1;
                renderGradingGrid();
            });
        }
    }

    function updateGradingTabBadge(homeworks) {
        const badge = document.getElementById('tab-grading-badge');
        const notifyBanner = document.getElementById('grading-notify-banner');
        const notifyText = document.getElementById('grading-notify-text');
        if (!badge || !Array.isArray(homeworks)) return;

        let totalUnreviewedWorks = 0;
        let unreviewedHwCount = 0;
        homeworks.forEach(h => {
            const subCount = h.submittedCount !== undefined ? h.submittedCount : (h.submissions_count || 0);
            const chkCount = h.checkedCount !== undefined ? h.checkedCount : (h.checked_count || 0);
            const diff = Math.max(0, subCount - chkCount);
            if (diff > 0) {
                totalUnreviewedWorks += diff;
                unreviewedHwCount++;
            }
        });

        if (lastKnownUnreviewedWorks !== null && totalUnreviewedWorks > lastKnownUnreviewedWorks) {
            const added = totalUnreviewedWorks - lastKnownUnreviewedWorks;
            if (window.AuthSync && typeof window.AuthSync.showToast === 'function') {
                window.AuthSync.showToast(`🔔 Новые сданные работы (+${added})`, 'success', 4500);
            }
        }
        lastKnownUnreviewedWorks = totalUnreviewedWorks;

        if (totalUnreviewedWorks > 0) {
            badge.textContent = totalUnreviewedWorks > 99 ? '99+' : String(totalUnreviewedWorks);
            badge.classList.remove('hidden');
            if (notifyBanner && notifyText) {
                notifyText.innerHTML = `🔔 Ожидают проверки: <strong>${totalUnreviewedWorks}</strong> раб. (по ${unreviewedHwCount} Д/З)`;
                notifyBanner.classList.remove('hidden');
            }
        } else {
            badge.textContent = '0';
            badge.classList.add('hidden');
            if (notifyBanner) notifyBanner.classList.add('hidden');
        }
    }

    async function refreshGradingTabBadge() {
        try {
            const res = await fetch('/api/teacher/homeworks', { cache: 'no-store' });
            const data = await res.json();
            if (data && data.success && Array.isArray(data.homeworks)) {
                gradingHomeworksCache = data.homeworks;
                updateGradingTabBadge(gradingHomeworksCache);
            }
        } catch (e) {
            console.error('Error refreshing grading tab badge:', e);
        }
    }

    function updateGradingCounters() {
        const total = gradingHomeworksCache.length;
        let unreviewed = 0;
        let checked = 0;
        let pending = 0;
        let checkpoints = 0;

        gradingHomeworksCache.forEach(h => {
            if ((h.hwType || h.hw_type) === 'checkpoint') checkpoints++;
            const p = getHwGradingPriority(h);
            if (p === 0) unreviewed++;
            else if (p === 2) checked++;
            else pending++;
        });

        const cntAll = document.getElementById('count-grading-all');
        const cntUnrev = document.getElementById('count-grading-unreviewed');
        const cntChk = document.getElementById('count-grading-checked');
        const cntPend = document.getElementById('count-grading-pending');
        const cntCp = document.getElementById('count-grading-checkpoints');
        const cntArch = document.getElementById('count-grading-archived');

        if (activeGradingFilter !== 'archived') {
            if (cntAll) cntAll.textContent = total;
            if (cntUnrev) cntUnrev.textContent = unreviewed;
            if (cntChk) cntChk.textContent = checked;
            if (cntPend) cntPend.textContent = pending;
            if (cntCp) cntCp.textContent = checkpoints;
            updateGradingTabBadge(gradingHomeworksCache);
        }
        if (cntArch) cntArch.textContent = gradingArchivedCount;
    }

    function renderGradingGrid() {
        if (!gradingHwGrid) return;

        if (gradingHomeworksCache.length === 0) {
            renderPaginationBar('grading-pagination-bar', 0, 1, GRADING_PAGE_SIZE, () => {});
            if (activeGradingFilter === 'archived') {
                gradingHwGrid.innerHTML = `
                    <div style="grid-column:1/-1; text-align:center; padding:3.5rem 1rem; background:var(--surface-card); border:1px solid var(--line); border-radius:var(--r); color:var(--muted);">
                        <div style="font-size:2.4rem; margin-bottom:0.75rem;">📦</div>
                        <div style="font-weight:700; font-size:1.1rem; color:var(--ink); margin-bottom:0.4rem;">Архив пуст</div>
                        <div style="font-size:0.9rem;">Домашние задания, выданные более 30 дней назад, автоматически попадают сюда — оценки учеников при этом сохраняются.</div>
                    </div>
                `;
                return;
            }
            gradingHwGrid.innerHTML = `
                <div style="grid-column:1/-1; text-align:center; padding:3.5rem 1rem; background:var(--surface-card); border:1px solid var(--line); border-radius:var(--r); color:var(--muted);">
                    <div style="font-size:2.5rem; margin-bottom:0.75rem;">📝</div>
                    <div style="font-weight:700; font-size:1.1rem; color:var(--ink); margin-bottom:0.4rem;">Вы пока не создали ни одного домашнего задания</div>
                    <div style="font-size:0.9rem; margin-bottom:1.25rem;">Используйте конструктор, чтобы быстро собрать Д/З из тренажёров ОГЭ.</div>
                    <button type="button" class="btn btn-emerald btn-sm" onclick="switchTab('constructor')">
                        🛠️ Перейти в конструктор
                    </button>
                </div>
            `;
            return;
        }

        // 1. Фильтрация по активной вкладке фильтра
        let filtered = gradingHomeworksCache.filter(h => {
            const p = getHwGradingPriority(h);
            if (activeGradingFilter === 'needs_review') return p === 0;
            if (activeGradingFilter === 'checked') return p === 2;
            if (activeGradingFilter === 'pending') return p === 1;
            if (activeGradingFilter === 'checkpoints') return (h.hwType || h.hw_type) === 'checkpoint';
            return true;
        });

        // 2. Поиск по строке
        if (gradingSearchQuery) {
            filtered = filtered.filter(h => {
                const title = (h.title || '').toLowerCase();
                const cls = (h.className || h.class_name || '').toLowerCase();
                const subj = (h.subject || '').toLowerCase();
                const student = (h.studentName || '').toLowerCase();
                return title.includes(gradingSearchQuery) ||
                       cls.includes(gradingSearchQuery) ||
                       subj.includes(gradingSearchQuery) ||
                       student.includes(gradingSearchQuery);
            });
        }

        if (filtered.length === 0) {
            renderPaginationBar('grading-pagination-bar', 0, 1, GRADING_PAGE_SIZE, () => {});
            gradingHwGrid.innerHTML = `
                <div style="grid-column:1/-1; text-align:center; padding:2.5rem 1rem; background:var(--surface-card); border:1px solid var(--line); border-radius:var(--r); color:var(--muted);">
                    <div style="font-size:2rem; margin-bottom:0.5rem;">🔍</div>
                    <div style="font-weight:700; font-size:1rem; color:var(--ink); margin-bottom:0.3rem;">В этой категории задания не найдены</div>
                    <div style="font-size:0.85rem;">Попробуйте переключить фильтр или изменить поисковый запрос</div>
                </div>
            `;
            return;
        }

        // 3. СОРТИРОВКА:
        // Priority 0 (Непроверенные работы) — вверху!
        // Priority 1 (Ожидают сдачи) — в середине
        // Priority 2 (Уже проверенные работы) — улетают вниз списка!
        filtered.sort((a, b) => {
            const pA = getHwGradingPriority(a);
            const pB = getHwGradingPriority(b);
            if (pA !== pB) return pA - pB;

            // Внутри группы "требуют проверки" сначала те, где больше непроверенных работ
            if (pA === 0) {
                const unrevA = Math.max(0, (a.submittedCount ?? a.submissions_count ?? 0) - (a.checkedCount ?? a.checked_count ?? 0));
                const unrevB = Math.max(0, (b.submittedCount ?? b.submissions_count ?? 0) - (b.checkedCount ?? b.checked_count ?? 0));
                if (unrevB !== unrevA) return unrevB - unrevA;
            }

            // Иначе сортируем по дате создания (свежие выше)
            const tA = new Date(a.created_at || a.createdAt || 0).getTime();
            const tB = new Date(b.created_at || b.createdAt || 0).getTime();
            return tB - tA;
        });

        // 4. Отрисовка карточек с пагинацией и визуальными разделителями групп
        const totalGradingPages = Math.max(1, Math.ceil(filtered.length / GRADING_PAGE_SIZE));
        if (gradingCurrentPage > totalGradingPages) gradingCurrentPage = totalGradingPages;
        const pageStart = (gradingCurrentPage - 1) * GRADING_PAGE_SIZE;
        const pageItems = filtered.slice(pageStart, pageStart + GRADING_PAGE_SIZE);

        let html = '';
        let lastPriority = null;
        const showDividers = (activeGradingFilter === 'all' && !gradingSearchQuery);

        pageItems.forEach(h => {
            const p = getHwGradingPriority(h);

            if (showDividers && p !== lastPriority) {
                if (p === 0) {
                    const unrevTotal = filtered.filter(x => getHwGradingPriority(x) === 0).length;
                    html += `
                        <div class="grading-group-divider" style="color:var(--accent-gold);">
                            <span>🔔 Непроверенные работы · Требуют проверки (${unrevTotal})</span>
                            <div style="flex:1; height:1px; background:rgba(245, 158, 11, 0.3);"></div>
                        </div>
                    `;
                } else if (p === 1) {
                    const pendTotal = filtered.filter(x => getHwGradingPriority(x) === 1).length;
                    html += `
                        <div class="grading-group-divider" style="color:var(--muted);">
                            <span>⏳ Ожидают сдачи учениками (${pendTotal})</span>
                            <div style="flex:1; height:1px; background:var(--line);"></div>
                        </div>
                    `;
                } else if (p === 2) {
                    const chkTotal = filtered.filter(x => getHwGradingPriority(x) === 2).length;
                    html += `
                        <div class="grading-group-divider" style="color:var(--accent-emerald);">
                            <span>✓ Уже проверенные работы (${chkTotal})</span>
                            <div style="flex:1; height:1px; background:rgba(16, 185, 129, 0.3);"></div>
                        </div>
                    `;
                }
                lastPriority = p;
            }

            const taskCount = h.tasks ? h.tasks.length : (h.tasksCount || 0);
            const bonusCnt = (h.bonusCount != null) ? h.bonusCount : (Array.isArray(h.tasks) ? h.tasks.filter(t => t && (t.isBonus || t.is_bonus)).length : 0);
            const mandatoryCnt = (h.mandatoryCount != null) ? h.mandatoryCount : Math.max(0, taskCount - bonusCnt);
            const taskCountDisplay = bonusCnt > 0 ? `${mandatoryCnt} <span style="font-size:0.75rem; color:var(--accent-gold);">+${bonusCnt}⭐</span>` : `${taskCount}`;
            const subCount = h.submittedCount !== undefined ? h.submittedCount : (h.submissions_count || 0);
            const chkCount = h.checkedCount !== undefined ? h.checkedCount : (h.checked_count || 0);
            const unreviewedCount = Math.max(0, subCount - chkCount);
            const rawDeadline = h.deadline || h.deadlineAt;
            const createdStr = (h.created_at || h.createdAt) ? formatDateTime(h.created_at || h.createdAt) : '—';
            const deadlineStr = rawDeadline ? formatDateTime(rawDeadline) : 'Бессрочно';
            const deadlineTime = rawDeadline ? new Date(rawDeadline).getTime() : NaN;
            const isOverdue = !isNaN(deadlineTime) && deadlineTime < Date.now() && p === 1;

            let cardExtraClass = '';
            let statusBadge = '';
            let submissionsBtnText = `👥 Сданные работы (${subCount})`;
            let submissionsBtnClass = 'btn-secondary';

            if (p === 0) {
                cardExtraClass = 'hw-card-needs-review';
                statusBadge = `<span class="badge" style="background:rgba(245,158,11,0.18); color:var(--accent-gold); font-weight:800; border:1px solid rgba(245,158,11,0.4);">🔔 Не проверено: ${unreviewedCount}</span>`;
                submissionsBtnText = `👥 Сданные работы (${subCount}) · 🔔 Проверить (${unreviewedCount})`;
                submissionsBtnClass = 'btn-emerald';
            } else if (p === 2) {
                cardExtraClass = 'hw-card-checked';
                statusBadge = `<span class="badge" style="background:rgba(16,185,129,0.15); color:var(--accent-emerald); font-weight:700; border:1px solid rgba(16,185,129,0.35);">✓ Все проверены</span>`;
                submissionsBtnText = `👥 Сданные работы (${subCount}) · ✓`;
                submissionsBtnClass = 'btn-secondary';
            } else if (isOverdue) {
                cardExtraClass = 'hw-card-overdue';
                statusBadge = `<span class="badge" style="background:rgba(239,68,68,0.16); color:#f87171; font-weight:700; border:1px solid rgba(239,68,68,0.4);">⏰ Просрочено</span>`;
                submissionsBtnText = `👥 Сданные работы (0)`;
                submissionsBtnClass = 'btn-secondary';
            } else {
                statusBadge = `<span class="badge" style="background:rgba(148,163,184,0.12); color:var(--muted); font-weight:600; border:1px solid var(--line);">⏳ Ожидает сдачи</span>`;
                submissionsBtnText = `👥 Сданные работы (0)`;
                submissionsBtnClass = 'btn-secondary';
            }

            const isCheckpoint = (h.hwType || h.hw_type) === 'checkpoint';
            const cpThreshold = h.passThreshold ?? h.pass_threshold ?? 70;
            const cpBadge = isCheckpoint
                ? `<span class="badge" style="background:rgba(245,158,11,0.16); color:var(--accent-gold); font-weight:800; border:1px solid rgba(245,158,11,0.4);">🏁 Контрольная точка · порог ${cpThreshold}%</span>`
                : '';

            const cardBorderStyle = isCheckpoint
                ? 'style="border-color:rgba(245,158,11,0.45);"'
                : (isOverdue ? 'style="border-color:rgba(239,68,68,0.4);"' : '');

            html += `
                <div class="hw-card ${cardExtraClass} ${isCheckpoint ? 'hw-card-checkpoint' : ''}" id="hw-card-${h.id}" ${cardBorderStyle}>
                    <div class="hw-card-top">
                        <div class="hw-card-meta">
                            ${cpBadge}
                            <span class="lesson-class-badge">🏫 ${escapeHtml(h.className || h.class_name)}</span>
                            ${h.studentName ? `<span class="lesson-class-badge" style="background:rgba(255,119,40,0.15); border-color:rgba(255,119,40,0.3); color:var(--accent);">👤 ${escapeHtml(h.studentName)}</span>` : ''}
                            ${statusBadge}
                            <span style="color:var(--accent-cyan); font-weight:700;">${escapeHtml(h.subject)}</span>
                            <span title="Дата создания задания" style="display:inline-flex; align-items:center; gap:3px;">📅 Выдано: <strong style="color:var(--ink);">${createdStr}</strong></span>
                            <span title="Срок сдачи задания" style="display:inline-flex; align-items:center; gap:3px; ${isOverdue ? 'color:#f87171;' : ''}">${isOverdue ? '⏰' : '⏳'} Срок: <strong style="color:${isOverdue ? '#f87171' : 'var(--ink)'};">${deadlineStr}</strong></span>
                        </div>
                        <h3 class="hw-card-title">${escapeHtml(h.title)}</h3>
                        ${h.description ? `<p style="font-size:0.85rem; color:var(--muted);">${escapeHtml(h.description)}</p>` : ''}
                    </div>

                    <div class="hw-card-stats">
                        <div>
                            <div class="hw-stat-val" style="color:var(--accent);">${taskCountDisplay}</div>
                            <div class="hw-stat-lbl">${bonusCnt > 0 ? 'Обяз. + доп.' : 'Заданий'}</div>
                        </div>
                        <div>
                            <div class="hw-stat-val" style="color:var(--accent-gold);">${subCount}</div>
                            <div class="hw-stat-lbl">Сдано работ</div>
                        </div>
                        <div>
                            <div class="hw-stat-val" style="color:var(--accent-emerald);">${chkCount}</div>
                            <div class="hw-stat-lbl">Проверено</div>
                        </div>
                    </div>

                    <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; flex-wrap:wrap;">
                        <div style="display:flex; gap:0.5rem; align-items:center; flex-wrap:wrap;">
                            <button type="button" class="btn ${submissionsBtnClass} btn-sm btn-view-submissions" data-hw-id="${h.id}">
                                ${submissionsBtnText}
                            </button>
                            <button type="button" class="btn btn-secondary btn-sm btn-edit-hw" data-hw-id="${h.id}" title="Редактировать условия, состав задач и параметры задания">
                                ✏️ Редактировать
                            </button>
                            <a href="homework.html?id=${h.id}&mode=solve" target="_blank" class="btn btn-secondary btn-sm" title="Прорешать задание самому в режиме ученика (ответы скрыты до проверки)" style="text-decoration:none; display:inline-flex; align-items:center; gap:4px;">
                                ✍️ Прорешать
                            </a>
                            <a href="homework.html?id=${h.id}" target="_blank" class="btn btn-secondary btn-sm" title="Смотреть домашнее задание с ответами" style="text-decoration:none; display:inline-flex; align-items:center; gap:4px;">
                                👀 Смотреть
                            </a>
                        </div>
                        <div style="display:flex; gap:0.4rem; align-items:center;">
                            <button type="button" class="btn btn-secondary btn-sm btn-toggle-archive-hw" data-hw-id="${h.id}" data-archived="${activeGradingFilter === 'archived' ? '1' : '0'}" title="${activeGradingFilter === 'archived' ? 'Восстановить из архива' : 'Отправить в архив'}">
                                ${activeGradingFilter === 'archived' ? '↩ Восстановить' : '📦'}
                            </button>
                            <button type="button" class="btn btn-danger-outline btn-sm btn-delete-hw" data-hw-id="${h.id}" title="Удалить Д/З">
                                🗑️
                            </button>
                        </div>
                    </div>
                </div>
            `;
        });

        gradingHwGrid.innerHTML = html;

        renderPaginationBar('grading-pagination-bar', filtered.length, gradingCurrentPage, GRADING_PAGE_SIZE, (nextPage) => {
            gradingCurrentPage = nextPage;
            renderGradingGrid();
        });

        // View submissions buttons
        gradingHwGrid.querySelectorAll('.btn-view-submissions').forEach(b => {
            b.addEventListener('click', () => {
                const hwId = parseInt(b.getAttribute('data-hw-id'), 10);
                const foundHw = gradingHomeworksCache.find(h => h.id === hwId);
                if (foundHw) openSubmissionsModal(foundHw);
            });
        });

        // Edit HW buttons
        gradingHwGrid.querySelectorAll('.btn-edit-hw').forEach(b => {
            b.addEventListener('click', async () => {
                const hwId = parseInt(b.getAttribute('data-hw-id'), 10);
                await startEditingHomework(hwId);
            });
        });

        // Archive / restore HW buttons
        gradingHwGrid.querySelectorAll('.btn-toggle-archive-hw').forEach(b => {
            b.addEventListener('click', async () => {
                const hwId = b.getAttribute('data-hw-id');
                const currentlyArchived = b.getAttribute('data-archived') === '1';
                try {
                    const res = await fetch(`/api/teacher/homeworks/${hwId}/archive`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ archived: !currentlyArchived })
                    });
                    const data = await res.json();
                    if (data && data.success) {
                        gradingArchivedCount = data.archivedCount || 0;
                        showToast(currentlyArchived ? 'Задание восстановлено из архива' : 'Задание перенесено в архив');
                        loadGrading();
                    } else {
                        alert((data && data.error) || 'Ошибка при обновлении архива');
                    }
                } catch (e) { alert('Ошибка сети'); }
            });
        });

        // Delete HW buttons
        gradingHwGrid.querySelectorAll('.btn-delete-hw').forEach(b => {
            b.addEventListener('click', async () => {
                const hwId = b.getAttribute('data-hw-id');
                if (!confirm('Вы действительно хотите удалить это домашнее задание? (История и прогресс сданных работ сохранятся в досье учеников)')) return;
                try {
                    const delRes = await fetch(`/api/teacher/homeworks/${hwId}`, { method: 'DELETE' });
                    const delData = await delRes.json();
                    if (delData.success) {
                        showToast('Домашнее задание удалено');
                        loadGrading();
                    } else {
                        alert(delData.error || 'Ошибка при удалении');
                    }
                } catch(e) { alert('Ошибка сети'); }
            });
        });
    }

    async function loadGrading() {
        if (!gradingHwGrid) return;
        initGradingToolbar();
        gradingHwGrid.innerHTML = '<div style="text-align:center; padding:2rem; color:var(--muted); grid-column:1/-1;">Загрузка домашних заданий...</div>';

        try {
            const url = activeGradingFilter === 'archived'
                ? '/api/teacher/homeworks?archived=1'
                : '/api/teacher/homeworks';
            const res = await fetch(url, { cache: 'no-store' });
            const data = await res.json();
            if (!data.success) {
                gradingHwGrid.innerHTML = `<div style="text-align:center; color:var(--danger); grid-column:1/-1;">${data.error || 'Ошибка загрузки заданий'}</div>`;
                return;
            }

            gradingHomeworksCache = data.homeworks || [];
            if (typeof data.archivedCount === 'number') {
                gradingArchivedCount = data.archivedCount;
            }
            updateGradingCounters();
            renderGradingGrid();
        } catch(err) {
            gradingHwGrid.innerHTML = '<div style="text-align:center; color:var(--danger); grid-column:1/-1;">Ошибка загрузки домашних заданий.</div>';
        }
    }

    function initSubmissionsToolbar(hw) {
        if (submissionsToolbarBound) return;
        submissionsToolbarBound = true;

        document.querySelectorAll('.sub-filter-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.sub-filter-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                currentSubmissionsFilter = btn.getAttribute('data-filter') || 'all';
                renderSubmissionsTable(currentReviewHw || hw);
            });
        });
    }

    function updateSubmissionsCounters() {
        const total = currentHwSubmissions.length;
        const submitted = currentHwSubmissions.filter(s => s.status === 'submitted').length;
        const checked = currentHwSubmissions.filter(s => s.status === 'checked').length;
        const pending = currentHwSubmissions.filter(s => !s.status || s.status === 'not_started').length;

        const cntAll = document.getElementById('sub-cnt-all');
        const cntSub = document.getElementById('sub-cnt-submitted');
        const cntChk = document.getElementById('sub-cnt-checked');
        const cntPend = document.getElementById('sub-cnt-pending');

        if (cntAll) cntAll.textContent = total;
        if (cntSub) cntSub.textContent = submitted;
        if (cntChk) cntChk.textContent = checked;
        if (cntPend) cntPend.textContent = pending;
    }

    function getSubPriority(s) {
        // 0: Непроверенные работы (сдано, ожидает проверки) -> В САМОМ ВЕРХУ!
        if (s.status === 'submitted') return 0;
        // 1: Уже проверенные работы -> ВНИЗ СПИСКА СДАННЫХ РАБОТ!
        if (s.status === 'checked') return 1;
        // 2: Не начато (ещё не сдали)
        if (s.status === 'not_started' || !s.status) return 2;
        // 3: Освобождён
        return 3;
    }

    function renderSubmissionsTable(hw) {
        if (!submissionsTableBody) return;

        let filtered = currentHwSubmissions.filter(s => {
            if (currentSubmissionsFilter === 'submitted') return s.status === 'submitted';
            if (currentSubmissionsFilter === 'checked') return s.status === 'checked';
            if (currentSubmissionsFilter === 'not_started') return (!s.status || s.status === 'not_started');
            return true;
        });

        if (filtered.length === 0) {
            submissionsTableBody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:2rem; color:var(--muted);">В этой категории нет работ.</td></tr>`;
            return;
        }

        // СОРТИРОВКА:
        // Непроверенные работы (status: submitted) -> ВСЕГДА ВВЕРХУ!
        // Уже проверенные работы (status: checked) -> УЛЕТАЮТ ВНИЗ!
        // Не начато -> в самом конце списка
        filtered.sort((a, b) => {
            const pA = getSubPriority(a);
            const pB = getSubPriority(b);
            if (pA !== pB) return pA - pB;

            // Внутри непроверенных — сначала те, кто сдал раньше (FIFO)
            if (pA === 0) {
                const tA = new Date(a.submittedAt || a.submitted_at || 0).getTime();
                const tB = new Date(b.submittedAt || b.submitted_at || 0).getTime();
                if (tA && tB && tA !== tB) return tA - tB;
            }

            // Внутри проверенных — сначала недавно проверенные
            if (pA === 1) {
                const tA = new Date(a.checkedAt || a.checked_at || 0).getTime();
                const tB = new Date(b.checkedAt || b.checked_at || 0).getTime();
                if (tA && tB && tA !== tB) return tB - tA;
            }

            // По алфавиту
            const nameA = (a.displayName || a.display_name || a.username || a.student_username || '').toLowerCase();
            const nameB = (b.displayName || b.display_name || b.username || b.student_username || '').toLowerCase();
            return nameA.localeCompare(nameB, 'ru');
        });

        let html = '';
        let lastPriority = null;
        const showSubDividers = (currentSubmissionsFilter === 'all');

        filtered.forEach(s => {
            const p = getSubPriority(s);

            if (showSubDividers && p !== lastPriority) {
                if (p === 0) {
                    const subCount = filtered.filter(x => getSubPriority(x) === 0).length;
                    html += `
                        <tr style="background: rgba(245, 158, 11, 0.08);">
                            <td colspan="5" style="padding: 6px 12px; font-weight: 800; font-size: 0.78rem; color: var(--accent-gold); text-transform: uppercase; letter-spacing: 0.04em;">
                                🔔 Непроверенные работы (${subCount})
                            </td>
                        </tr>
                    `;
                } else if (p === 1) {
                    const chkCount = filtered.filter(x => getSubPriority(x) === 1).length;
                    html += `
                        <tr style="background: rgba(16, 185, 129, 0.08);">
                            <td colspan="5" style="padding: 6px 12px; font-weight: 800; font-size: 0.78rem; color: var(--accent-emerald); text-transform: uppercase; letter-spacing: 0.04em;">
                                ✓ Уже проверенные работы (${chkCount})
                            </td>
                        </tr>
                    `;
                } else if (p === 2) {
                    const pendCount = filtered.filter(x => getSubPriority(x) === 2).length;
                    html += `
                        <tr style="background: rgba(148, 163, 184, 0.06);">
                            <td colspan="5" style="padding: 6px 12px; font-weight: 700; font-size: 0.78rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.04em;">
                                ⏳ Не сдано (${pendCount})
                            </td>
                        </tr>
                    `;
                }
                lastPriority = p;
            }

            let statusBadge = '';
            let rowClass = '';
            if (s.status === 'checked') {
                statusBadge = `<span class="badge badge-status status-checked">✓ Проверено</span>`;
                rowClass = 'sub-row-checked';
            } else if (s.status === 'submitted') {
                statusBadge = `<span class="badge badge-status status-submitted">🔔 Ждёт проверки</span>`;
                rowClass = 'sub-row-needs-review';
            } else {
                statusBadge = `<span class="badge badge-status status-pending">Не начато</span>`;
            }

            const hwTotalTasks = hw.tasks ? hw.tasks.length : (hw.tasksCount || 0);
            const hwBonusCnt = (hw.bonusCount != null) ? hw.bonusCount : (Array.isArray(hw.tasks) ? hw.tasks.filter(t => t && (t.isBonus || t.is_bonus)).length : 0);
            const hwMandatoryCnt = (hw.mandatoryCount != null) ? hw.mandatoryCount : Math.max(0, hwTotalTasks - hwBonusCnt);
            const maxSc = s.maxScore || s.max_score || (hwMandatoryCnt > 0 ? hwMandatoryCnt : hwTotalTasks);
            const bonusScoreTag = hwBonusCnt > 0 ? ` <span style="font-size:0.75rem; color:var(--accent-gold);">(+${hwBonusCnt}⭐)</span>` : '';
            const isCpHw = (hw.hwType || hw.hw_type) === 'checkpoint';
            let cpVerdictHtml = '';
            if (isCpHw && (s.status === 'checked' || s.status === 'submitted')) {
                const pct = (s.percent !== undefined && s.percent !== null) ? s.percent : (maxSc > 0 ? Math.min(100, Math.round((s.score || 0) / maxSc * 100)) : 0);
                const grade = (s.grade !== undefined && s.grade !== null) ? s.grade : (pct >= 85 ? 5 : (pct >= 70 ? 4 : (pct >= 60 ? 3 : 2)));
                const passed = (s.passed !== undefined) ? s.passed : (pct >= (hw.passThreshold ?? hw.pass_threshold ?? 70));
                cpVerdictHtml = ` <span class="badge" style="margin-left:4px; font-weight:800; background:${passed ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)'}; color:${passed ? 'var(--accent-emerald)' : '#ef4444'};">${passed ? '✓ Зачёт' : '✕ Незачёт'} (${pct}%, оц. ${grade})</span>`;
            }
            const scoreDisplay = s.status === 'checked'
                ? `<strong style="color:var(--accent-emerald); font-size:1rem;">${s.score}</strong> / ${maxSc}${bonusScoreTag}${cpVerdictHtml}`
                : (s.status === 'submitted' ? `<span style="color:var(--accent-gold); font-weight:700;">${s.score} / ${maxSc}${bonusScoreTag}</span> (авто)${cpVerdictHtml}` : '—');
            const submitTime = (s.submittedAt || s.submitted_at) ? formatDateTime(s.submittedAt || s.submitted_at) : '—';
            const sName = s.displayName || s.display_name || s.username || s.student_username;
            const sUname = s.username || s.student_username;
            const sId = s.studentId || s.student_id;

            let actionHtml = '';
            if (s.status === 'submitted') {
                actionHtml = `
                    <a href="homework.html?id=${hw.id}&student_id=${sId}" target="_blank" class="btn btn-emerald btn-sm" style="text-decoration:none; display:inline-flex; align-items:center; gap:5px; font-weight:600;" title="Проверить работу в отдельном окне на весь экран">
                        🔍 Проверить в новом окне
                    </a>
                    <button type="button" class="btn btn-secondary btn-sm btn-review-work" data-student-id="${sId}" title="Быстрый просмотр в компактном окне" style="margin-left:4px; padding:0.25rem 0.55rem; font-size:0.8rem;">
                        🗗 В окне
                    </button>
                `;
            } else if (s.status === 'checked') {
                actionHtml = `
                    <a href="homework.html?id=${hw.id}&student_id=${sId}" target="_blank" class="btn btn-secondary btn-sm" style="text-decoration:none; display:inline-flex; align-items:center; gap:5px; font-weight:600;" title="Проверить работу в отдельном окне на весь экран">
                        ✏️ Изменить в новом окне
                    </a>
                    <button type="button" class="btn btn-secondary btn-sm btn-review-work" data-student-id="${sId}" title="Быстрый просмотр в компактном окне" style="margin-left:4px; padding:0.25rem 0.55rem; font-size:0.8rem;">
                        🗗 В окне
                    </button>
                `;
            } else {
                actionHtml = `
                    <span style="color:var(--muted); font-size:0.82rem; font-style:italic;">Не сдано</span>
                    <button type="button" class="btn btn-secondary btn-sm btn-review-work" data-student-id="${sId}" title="Ручная проверка / оценивание" style="margin-left:6px; opacity:0.8; font-size:0.75rem; padding:3px 8px;">
                        🗗 Оценить
                    </button>
                `;
            }

            html += `
                <tr class="${rowClass}">
                    <td>
                        <div style="font-weight:700;">${escapeHtml(sName)}</div>
                        <div style="font-size:0.75rem; color:var(--muted);">@${escapeHtml(sUname)}</div>
                    </td>
                    <td>${statusBadge}</td>
                    <td style="font-size:0.85rem;">${submitTime}</td>
                    <td>${scoreDisplay}</td>
                    <td style="text-align:right; white-space:nowrap;">
                        ${actionHtml}
                    </td>
                </tr>
            `;
        });

        submissionsTableBody.innerHTML = html;

        // Attach review clicks
        submissionsTableBody.querySelectorAll('.btn-review-work').forEach(b => {
            b.addEventListener('click', () => {
                const sId = parseInt(b.getAttribute('data-student-id'), 10);
                const foundSub = currentHwSubmissions.find(s => (s.studentId || s.student_id) === sId);
                if (foundSub) openReviewSubmissionModal(foundSub, currentReviewHw || hw);
            });
        });
    }

    async function openSubmissionsModal(hw) {
        currentReviewHw = hw;
        initSubmissionsToolbar(hw);
        document.getElementById('submissions-modal-title').textContent = hw.title;
        const initialTaskCount = (hw.tasks && hw.tasks.length) ? hw.tasks.length : (hw.tasksCount || 0);
        const sNameInit = hw.studentName || (hw.student_name ? hw.student_name : '');
        const studentSubInit = sNameInit ? ` · 👤 Индивидуально: ${sNameInit}` : '';
        const crDateInit = (hw.created_at || hw.createdAt) ? formatDateTime(hw.created_at || hw.createdAt) : '—';
        document.getElementById('submissions-modal-subtitle').textContent = `Класс: ${hw.class_name || hw.className || ''}${studentSubInit} · 📅 Выдано: ${crDateInit} · Всего заданий: ${initialTaskCount}`;
        submissionsTableBody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:1.5rem; color:var(--muted);">Загрузка работ...</td></tr>';
        modalSubmissionsList.showModal();

        try {
            const res = await fetch(`/api/teacher/homeworks/${hw.id}/submissions`, { cache: 'no-store' });
            const data = await res.json();
            if (!data.success) {
                submissionsTableBody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:var(--danger);">${data.error || 'Ошибка загрузки'}</td></tr>`;
                return;
            }

            if (data.homework) {
                hw = Object.assign(hw, data.homework);
                currentReviewHw = hw;
                const updatedTaskCount = (hw.tasks && hw.tasks.length) ? hw.tasks.length : (hw.tasksCount || 0);
                const updBonusCnt = (hw.bonusCount != null) ? hw.bonusCount : (Array.isArray(hw.tasks) ? hw.tasks.filter(t => t && (t.isBonus || t.is_bonus)).length : 0);
                const updMandatoryCnt = (hw.mandatoryCount != null) ? hw.mandatoryCount : Math.max(0, updatedTaskCount - updBonusCnt);
                const updTasksLabel = updBonusCnt > 0 ? `Обяз.: ${updMandatoryCnt} · Доп.: ${updBonusCnt}⭐` : `Всего заданий: ${updatedTaskCount}`;
                const sNameUpd = hw.studentName || (hw.student_name ? hw.student_name : '');
                const studentSubUpd = sNameUpd ? ` · 👤 Индивидуально: ${sNameUpd}` : '';
                const crDateUpd = (hw.created_at || hw.createdAt) ? formatDateTime(hw.created_at || hw.createdAt) : '—';
                document.getElementById('submissions-modal-subtitle').textContent = `Класс: ${hw.class_name || hw.className || ''}${studentSubUpd} · 📅 Выдано: ${crDateUpd} · ${updTasksLabel}`;
            }

            currentHwSubmissions = data.submissions || [];
            updateSubmissionsCounters();
            renderSubmissionsHeatmap(hw, currentHwSubmissions);
            renderSubmissionsTable(hw);

        } catch(e) {
            submissionsTableBody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:var(--danger);">Ошибка при запросе к серверу</td></tr>';
        }
    }

    function evaluateStudentTaskAnswer(t, i, answers) {
        const taskId = t.taskId || t.id || `task_${i + 1}`;
        const safeAnswers = answers || {};
        const rawAns = (safeAnswers[i] !== undefined)
            ? safeAnswers[i]
            : (safeAnswers[String(i)] !== undefined
                ? safeAnswers[String(i)]
                : (safeAnswers[taskId] !== undefined
                    ? safeAnswers[taskId]
                    : (safeAnswers[`task_${i + 1}`] !== undefined ? safeAnswers[`task_${i + 1}`] : '')));

        const studentAns = (typeof rawAns === 'object' && rawAns !== null)
            ? String(rawAns.answer !== undefined ? rawAns.answer : '').trim()
            : String(rawAns !== undefined ? rawAns : '').trim();

        const primaryCorrectAns = String(t.answer !== undefined && String(t.answer).trim() !== '' ? t.answer : (t.displayAnswer || '')).trim();
        const correctAns = cleanDisplayAnswer(t.displayAnswer || t.answer || '').trim();

        const normStudent = studentAns.replace(/\s+/g, '').replace(',', '.');
        const normPrimary = primaryCorrectAns.replace(/\s+/g, '').replace(',', '.');
        const normDisplay = correctAns.replace(/\s+/g, '').replace(',', '.');
        let isCorrect = (typeof rawAns === 'object' && rawAns !== null && rawAns.isCorrect === true);

        if (!isCorrect && studentAns !== '' && (primaryCorrectAns !== '' || correctAns !== '')) {
            const parseRational = (raw) => {
                if (raw === null || raw === undefined) return null;
                const str = String(raw).trim().replace(/−|—/g, '-').replace(',', '.');
                if (!str) return null;
                const gcd = (x, y) => {
                    x = Math.abs(x);
                    y = Math.abs(y);
                    while (y) { const tmp = y; y = x % y; x = tmp; }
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

            const catStr = `${t.catName || ''} ${t.category || ''}`.toLowerCase();
            const isExtractWhole = catStr.includes('выделение целой части') || catStr.includes('extract_whole');

            const checkEquiv = (rawS, rawC) => {
                if (!rawS || !rawC) return false;
                const s = String(rawS).replace(/\s+/g, '').replace(',', '.');
                const c = String(rawC).replace(/\s+/g, '').replace(',', '.');
                if (s.toLowerCase() === c.toLowerCase()) return true;

                const rs = parseRational(rawS);
                const rc = parseRational(rawC);
                if (rs && rc) {
                    if (isExtractWhole && rc.kind === 'mixed' && rs.kind === 'fraction' && Math.abs(rs.n) >= rs.d) {
                        return false;
                    }
                    return rs.n === rc.n && rs.d === rc.d;
                }
                if (rs || rc) return false;

                const getNums = (str) => (str.replace(/−/g, '-').replace(/;/g, ' ').replace(/,/g, ' ').match(/[-+]?\d+(?:\.\d+)?/g) || []);
                const ns = getNums(s);
                const nc = getNums(c);
                if (ns.length && ns.length === nc.length && (ns.length === 2 || ns.length === 4)) {
                    return ns.every((val, idx) => Math.abs(parseFloat(val) - parseFloat(nc[idx])) < 0.0001);
                }
                return false;
            };
            isCorrect = checkEquiv(studentAns, primaryCorrectAns) || checkEquiv(studentAns, correctAns);
            if (!isCorrect && Array.isArray(t.acceptedAnswers)) {
                isCorrect = t.acceptedAnswers.some(acc => checkEquiv(studentAns, String(acc)));
            }
        }

        return { studentAns, correctAns, isCorrect };
    }

    function renderSubmissionsHeatmap(hw, submissions) {
        const container = document.getElementById('submissions-error-heatmap');
        if (!container) return;

        const tasks = (hw && Array.isArray(hw.tasks)) ? hw.tasks : [];
        const completedSubs = (submissions || []).filter(s => s.status === 'submitted' || s.status === 'checked');

        if (tasks.length === 0 || completedSubs.length === 0) {
            container.classList.add('hidden');
            container.innerHTML = '';
            return;
        }

        const stats = tasks.map((t, i) => {
            const isBonus = Boolean(t && (t.isBonus || t.is_bonus));
            let errorCount = 0;
            completedSubs.forEach(s => {
                const { isCorrect } = evaluateStudentTaskAnswer(t, i, s.answers);
                if (!isCorrect) errorCount++;
            });
            const errorPct = Math.round((errorCount / completedSubs.length) * 100);
            return {
                index: i + 1,
                isBonus,
                label: t.catName || t.category || `Задача №${i + 1}`,
                errorCount,
                total: completedSubs.length,
                errorPct
            };
        });

        const topHard = [...stats]
            .filter(st => st.errorPct > 0)
            .sort((a, b) => b.errorPct - a.errorPct)
            .slice(0, 2);

        const summaryLine = topHard.length === 0
            ? '<span style="color: var(--accent-emerald); font-weight: 700;">🎉 Все сдавшие решили задания без ошибок</span>'
            : `<span>Проблемные: ${topHard.map(st => `<strong style="color: ${st.errorPct >= 50 ? '#f87171' : '#fbbf24'};">№${st.index} (${st.errorPct}%)</strong>`).join(', ')}</span>`;

        container.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 6px; margin-bottom: 0.65rem;">
                <div style="font-size: 0.84rem; font-weight: 700; color: var(--ink);">
                    🔥 Тепловая карта ошибок по классу <span style="color: var(--muted); font-weight: 500;">(по ${completedSubs.length} сданным работам)</span>
                </div>
                <div style="font-size: 0.78rem; color: var(--muted);">${summaryLine}</div>
            </div>
            <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px;">
                ${stats.map(st => {
                    const color = st.errorPct >= 50 ? '#ef4444' : (st.errorPct >= 25 ? '#f59e0b' : '#10b981');
                    const bg = st.errorPct >= 50 ? 'rgba(239, 68, 68, 0.1)' : (st.errorPct >= 25 ? 'rgba(245, 158, 11, 0.1)' : 'rgba(16, 185, 129, 0.08)');
                    const border = st.errorPct >= 50 ? 'rgba(239, 68, 68, 0.35)' : (st.errorPct >= 25 ? 'rgba(245, 158, 11, 0.35)' : 'rgba(16, 185, 129, 0.3)');
                    return `
                        <div title="${escapeHtml(st.label)}: ${st.errorCount} ошибок из ${st.total}" style="padding: 7px 9px; border-radius: 8px; background: ${bg}; border: 1px solid ${border};">
                            <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.78rem; margin-bottom: 4px;">
                                <strong style="color: var(--ink);">Задача №${st.index}${st.isBonus ? ' ⭐' : ''}</strong>
                                <span style="font-weight: 800; color: ${color};">${st.errorPct}%</span>
                            </div>
                            <div style="height: 4px; background: rgba(255,255,255,0.08); border-radius: 999px; overflow: hidden; margin-bottom: 4px;">
                                <div style="width: ${st.errorPct}%; height: 100%; background: ${color}; border-radius: 999px;"></div>
                            </div>
                            <div style="font-size: 0.7rem; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                ${st.errorCount} из ${st.total} ош. · ${escapeHtml(st.label)}
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        `;
        container.classList.remove('hidden');
    }

    async function openReviewSubmissionModal(sub, hw) {
        currentReviewSubmission = sub;
        currentReviewHw = hw;
        document.getElementById('review-student-name').textContent = `Работа: ${sub.student_display_name || sub.student_username || sub.displayName || sub.username || ''}`;
        document.getElementById('review-hw-title').textContent = `${hw.title} (${hw.class_name || hw.className || ''})`;

        const btnOpenFull = document.getElementById('btn-review-modal-open-fullscreen');
        if (btnOpenFull) {
            const sId = sub.studentId || sub.student_id;
            btnOpenFull.href = `homework.html?id=${hw.id}&student_id=${sId}`;
        }

        const tasksContainer = document.getElementById('review-tasks-container');
        tasksContainer.innerHTML = '<div style="text-align:center; padding:1.5rem; color:var(--muted);">Загрузка заданий...</div>';

        if (modalSubmissionsList && modalSubmissionsList.open) modalSubmissionsList.close();
        modalReviewSubmission.showModal();

        if (!hw.tasks || hw.tasks.length === 0) {
            try {
                const res = await fetch(`/api/teacher/homeworks/${hw.id}`);
                const data = await res.json();
                if (data.success && data.homework && data.homework.tasks) {
                    hw = Object.assign(hw, data.homework);
                    currentReviewHw = hw;
                }
            } catch(e) {
                console.error('Error fetching homework tasks:', e);
            }
        }

        const tasks = hw.tasks || [];
        const answers = sub.answers || {};

        tasksContainer.innerHTML = '';

        if (tasks.length === 0) {
            tasksContainer.innerHTML = '<div style="text-align:center; padding:2rem; color:var(--muted);">В этом домашнем задании нет сохранённых вопросов.</div>';
            return;
        }

        let autoCorrectCount = 0;

        tasks.forEach((t, i) => {
            const { studentAns, correctAns, isCorrect } = evaluateStudentTaskAnswer(t, i, answers);
            const isBonus = Boolean(t && (t.isBonus || t.is_bonus));
            const isSkippedBonus = isBonus && !studentAns;

            if (isCorrect) autoCorrectCount++;

            const item = document.createElement('div');
            item.className = 'draft-task-item ' + (isCorrect ? 'task-item-correct' : (isSkippedBonus ? 'is-bonus' : 'task-item-incorrect'));
            if (isSkippedBonus) {
                item.style.borderLeft = '5px solid #f59e0b';
                item.style.borderColor = 'rgba(245, 158, 11, 0.4)';
                item.style.background = 'linear-gradient(180deg, rgba(245, 158, 11, 0.06) 0%, var(--surface-card) 100%)';
            } else {
                item.style.borderLeft = isCorrect ? '5px solid var(--accent-emerald)' : '5px solid var(--danger)';
                if (!isCorrect) {
                    item.style.borderColor = 'rgba(239, 68, 68, 0.55)';
                    item.style.background = 'linear-gradient(180deg, rgba(239, 68, 68, 0.08) 0%, var(--surface-card) 100%)';
                    item.style.boxShadow = '0 0 14px rgba(239, 68, 68, 0.08)';
                } else {
                    item.style.borderColor = 'rgba(16, 185, 129, 0.35)';
                    item.style.background = 'linear-gradient(180deg, rgba(16, 185, 129, 0.04) 0%, var(--surface-card) 100%)';
                }
            }

            const ansBoxBorder = isCorrect ? 'rgba(16, 185, 129, 0.35)' : (isSkippedBonus ? 'rgba(245, 158, 11, 0.35)' : 'rgba(239, 68, 68, 0.45)');
            const ansBoxBg = isCorrect ? 'rgba(16, 185, 129, 0.08)' : (isSkippedBonus ? 'rgba(245, 158, 11, 0.07)' : 'rgba(239, 68, 68, 0.08)');
            const statusColor = isCorrect ? 'var(--accent-emerald)' : (isSkippedBonus ? 'var(--accent-gold)' : 'var(--danger)');
            const statusText = isCorrect
                ? (isBonus ? '✓ Верно (+1 доп. балл)' : '✓ Ответ совпал')
                : (isSkippedBonus ? '⭐ Не решалось (необязательно)' : (studentAns ? '✗ Ответ не совпал' : '— Не решено'));

            item.innerHTML = `
                <div class="draft-task-header">
                    <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                        <span class="draft-task-num">Задание №${i + 1} · ${escapeHtml(t.catName || t.category || 'Задание')}</span>
                        ${isBonus ? '<span class="draft-bonus-badge">⭐ На доп. балл</span>' : ''}
                    </div>
                    <span style="font-weight:700; color:${statusColor};">
                        ${statusText}
                    </span>
                </div>
                <div class="draft-task-body" style="font-size:0.95rem; line-height:1.5; margin:0.5rem 0;">
                    ${t.questionHtml ? formatMathHtml(t.questionHtml) : formatMathHtml(escapeHtml(t.text || t.condition || ''))}
                </div>
                <div style="background:${ansBoxBg}; border:1px solid ${ansBoxBorder}; border-radius:var(--r-sm); padding:0.6rem 0.85rem; display:flex; justify-content:space-between; font-size:0.88rem; flex-wrap:wrap; gap:0.5rem;">
                    <div>Ответ ученика: <strong style="color:${isCorrect ? 'var(--accent-emerald)' : (studentAns ? 'var(--danger)' : 'var(--muted)')}; font-family:var(--f-mono);">${escapeHtml(studentAns || '(пусто)')}</strong></div>
                    <div>Правильный ответ: <strong style="color:var(--accent-cyan); font-family:var(--f-mono);">${escapeHtml(correctAns || '—')}</strong></div>
                </div>
            `;
            tasksContainer.appendChild(item);
        });

        // Set score and feedback
        const gradeScoreInput = document.getElementById('grade-input-score');
        const gradeFeedbackInput = document.getElementById('grade-input-feedback');

        gradeScoreInput.max = tasks.length;
        gradeScoreInput.value = (sub.score !== null && sub.score !== undefined && sub.status === 'checked') 
            ? sub.score 
            : autoCorrectCount;
        gradeFeedbackInput.value = sub.teacher_feedback || sub.teacherFeedback || '';
    }

    if (formGradeSubmission) {
        formGradeSubmission.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!currentReviewSubmission) return;

            const score = parseInt(document.getElementById('grade-input-score').value, 10);
            const feedback = document.getElementById('grade-input-feedback').value.trim();

            try {
                const targetSubId = currentReviewSubmission.submissionId || currentReviewSubmission.id || currentReviewSubmission.submission_id || 0;
                const studentId = currentReviewSubmission.studentId || currentReviewSubmission.student_id;
                const hwId = (currentReviewHw && currentReviewHw.id) ? currentReviewHw.id : null;

                const res = await fetch(`/api/teacher/submissions/${targetSubId}/grade`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        score,
                        teacher_feedback: feedback,
                        teacherFeedback: feedback,
                        student_id: studentId,
                        homework_id: hwId
                    })
                });
                const data = await res.json();
                if (data.success) {
                    modalReviewSubmission.close();
                    showToast('Оценка и отзыв сохранены');
                    if (currentReviewHw) openSubmissionsModal(currentReviewHw);
                    loadGrading();
                } else {
                    alert(data.error || 'Ошибка при сохранении оценки');
                }
            } catch(err) {
                alert('Ошибка подключения к серверу');
            }
        });
    }


    // --- Diagnostic Leads Logic ---
    let diagnosticLeadsCache = [];
    let diagnosticLeadCounts = { all: 0, new: 0, contacted: 0, scheduled: 0, archived: 0 };
    let activeLeadStatusFilter = 'all';
    let leadsToolbarBound = false;

    function updateDiagnosticLeadsCounters(counts) {
        const c = counts || diagnosticLeadCounts;
        const map = {
            'count-leads-all': c.all || 0,
            'count-leads-new': c.new || 0,
            'count-leads-contacted': c.contacted || 0,
            'count-leads-scheduled': c.scheduled || 0,
            'count-leads-archived': c.archived || 0
        };
        Object.keys(map).forEach(id => {
            const el = document.getElementById(id);
            if (el) el.textContent = String(map[id]);
        });

        const badge = document.getElementById('tab-leads-badge');
        if (badge) {
            const newCount = Number(c.new || 0);
            if (newCount > 0) {
                badge.textContent = newCount > 99 ? '99+' : String(newCount);
                badge.classList.remove('hidden');
            } else {
                badge.textContent = '0';
                badge.classList.add('hidden');
            }
        }
    }

    async function refreshDiagnosticLeadsBadge() {
        if (!currentTeacher || currentTeacher.role !== 'admin') return;
        try {
            const res = await fetch('/api/teacher/diagnostic-leads', { cache: 'no-store' });
            if (!res.ok) return;
            const data = await res.json();
            if (data && data.success) {
                diagnosticLeadsCache = Array.isArray(data.leads) ? data.leads : [];
                if (data.counts) diagnosticLeadCounts = data.counts;
                updateDiagnosticLeadsCounters(diagnosticLeadCounts);
            }
        } catch (e) {
            console.error('Error refreshing diagnostic leads badge:', e);
        }
    }

    function bindLeadsToolbarEvents() {
        if (leadsToolbarBound) return;
        leadsToolbarBound = true;

        document.querySelectorAll('.leads-filter-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                activeLeadStatusFilter = btn.getAttribute('data-status') || 'all';
                document.querySelectorAll('.leads-filter-btn').forEach(b => {
                    b.classList.toggle('active', b === btn);
                });
                renderDiagnosticLeads();
            });
        });

        document.getElementById('leads-search-input')?.addEventListener('input', () => {
            renderDiagnosticLeads();
        });

        document.getElementById('btn-refresh-leads')?.addEventListener('click', () => {
            loadDiagnosticLeads();
        });
    }

    function formatLeadContactHtml(rawContact) {
        const clean = String(rawContact || '').trim();
        if (!clean) return '—';
        if (clean.startsWith('@') && /^[A-Za-z0-9_]{3,40}$/.test(clean.slice(1))) {
            const handle = clean.slice(1);
            return `<a href="https://t.me/${encodeURIComponent(handle)}" target="_blank" rel="noopener noreferrer" style="color:var(--accent-cyan); font-weight:700; text-decoration:none;">${escapeHtml(clean)} ↗</a>`;
        }
        const digits = clean.replace(/[^\d+]/g, '');
        if (digits.length >= 10 && /^[+\d]/.test(clean)) {
            return `<a href="tel:${escapeHtml(digits)}" style="color:var(--accent-cyan); font-weight:700; text-decoration:none;">${escapeHtml(clean)}</a>`;
        }
        return `<strong>${escapeHtml(clean)}</strong>`;
    }

    async function loadDiagnosticLeads() {
        bindLeadsToolbarEvents();
        const grid = document.getElementById('leads-cards-grid');
        if (grid) {
            grid.innerHTML = '<div class="empty-state" style="grid-column:1 / -1;">Загрузка заявок...</div>';
        }
        try {
            const res = await fetch('/api/teacher/diagnostic-leads', { cache: 'no-store' });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error((data && data.error) || 'Не удалось загрузить заявки');
            }
            diagnosticLeadsCache = Array.isArray(data.leads) ? data.leads : [];
            if (data.counts) diagnosticLeadCounts = data.counts;
            updateDiagnosticLeadsCounters(diagnosticLeadCounts);
            renderDiagnosticLeads();
        } catch (err) {
            if (grid) {
                grid.innerHTML = `<div class="empty-state" style="grid-column:1 / -1;">Ошибка загрузки: ${escapeHtml(err.message || '')}</div>`;
            }
        }
    }

    function renderDiagnosticLeads() {
        const grid = document.getElementById('leads-cards-grid');
        if (!grid) return;

        const q = (document.getElementById('leads-search-input')?.value || '').trim().toLowerCase();
        const filtered = diagnosticLeadsCache.filter(item => {
            if (activeLeadStatusFilter !== 'all' && item.status !== activeLeadStatusFilter) {
                return false;
            }
            if (!q) return true;
            const haystack = [
                item.studentName,
                item.contact,
                item.trackTitle,
                item.studentGrade,
                item.preferredTime,
                item.comment,
                (item.gaps || []).join(' '),
                (item.strengths || []).join(' ')
            ].join(' ').toLowerCase();
            return haystack.includes(q);
        });

        if (!filtered.length) {
            grid.innerHTML = `
                <div class="empty-state" style="grid-column: 1 / -1;">
                    <div class="empty-icon">📋</div>
                    <div style="font-weight:700; margin-bottom:4px;">Заявок пока нет</div>
                    <div style="font-size:0.86rem; color:var(--muted);">Когда ученики или родители оставят контакт после прохождения диагностики, карточки появятся здесь.</div>
                </div>
            `;
            return;
        }

        const statusMeta = {
            new: { label: 'Новая', color: '#10b981' },
            contacted: { label: 'Связались', color: '#38bdf8' },
            scheduled: { label: 'Записан', color: '#B993D6' },
            archived: { label: 'Архив', color: '#94a3b8' }
        };

        grid.innerHTML = filtered.map(lead => {
            const st = statusMeta[lead.status] || statusMeta.new;
            const gapsList = Array.isArray(lead.gaps) ? lead.gaps : [];
            const strengthsList = Array.isArray(lead.strengths) ? lead.strengths : [];
            const answersList = Array.isArray(lead.answers) ? lead.answers : [];

            const answersHtml = answersList.length
                ? `<details style="margin-top:8px;">
                        <summary style="cursor:pointer; font-size:0.82rem; font-weight:600; color:var(--muted);">
                            Разбор ответов (${answersList.length} задач)
                        </summary>
                        <div style="display:grid; gap:6px; margin-top:8px; font-size:0.8rem;">
                            ${answersList.map((a, idx) => `
                                <div style="padding:6px 10px; border-radius:var(--r-sm); background:rgba(255,255,255,0.03); border:1px solid var(--line); display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap;">
                                    <span>${idx + 1}. ${escapeHtml(a.topic || '')}</span>
                                    <span style="font-family:var(--f-mono); color:${a.correct ? 'var(--accent-emerald)' : '#fbbf24'};">
                                        ${a.correct ? '✓ ' + escapeHtml(a.given || '') : '✗ ' + escapeHtml(a.given || '—') + ' (верно: ' + escapeHtml(a.expected || '') + ')'}
                                    </span>
                                </div>
                            `).join('')}
                        </div>
                   </details>`
                : '';

            return `
                <article class="class-card" data-lead-id="${lead.id}" style="display:flex; flex-direction:column; gap:10px; justify-content:space-between;">
                    <div style="display:flex; flex-direction:column; gap:8px;">
                        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; flex-wrap:wrap;">
                            <div>
                                <div style="font-weight:800; font-size:1.05rem;">
                                    ${escapeHtml(lead.studentName || 'Без имени')}
                                    <span style="font-size:0.78rem; color:var(--muted); font-weight:600;">#${lead.id}</span>
                                </div>
                                <div style="font-size:0.84rem; margin-top:2px;">
                                    Контакт: ${formatLeadContactHtml(lead.contact)}
                                </div>
                            </div>
                            <span style="padding:4px 10px; border-radius:999px; font-size:0.74rem; font-weight:700; border:1px solid ${st.color}; color:${st.color};">
                                ${st.label}
                            </span>
                        </div>

                        <div style="display:flex; flex-wrap:wrap; gap:6px; font-size:0.78rem;">
                            <span style="padding:3px 9px; border-radius:999px; background:var(--surface); border:1px solid var(--line); font-weight:600;">
                                ${escapeHtml(lead.trackTitle || lead.trackId)}
                            </span>
                            <span style="padding:3px 9px; border-radius:999px; background:var(--surface); border:1px solid var(--line); font-family:var(--f-mono); font-weight:700; color:var(--accent-cyan);">
                                ${Number(lead.correctCount || 0)} / ${Number(lead.totalCount || 0)} верно
                            </span>
                            ${lead.studentGrade ? `<span style="padding:3px 9px; border-radius:999px; background:var(--surface); border:1px solid var(--line);">${escapeHtml(lead.studentGrade)}</span>` : ''}
                            <span style="padding:3px 9px; border-radius:999px; background:var(--surface); border:1px solid var(--line); color:var(--muted);" title="${escapeHtml(formatDateTime(lead.createdAt))}">
                                ${escapeHtml(formatRelativeTime(lead.createdAt))}
                            </span>
                        </div>

                        ${lead.preferredTime ? `<div style="font-size:0.82rem; color:var(--muted);">🕒 Удобное время: <strong style="color:var(--ink);">${escapeHtml(lead.preferredTime)}</strong></div>` : ''}
                        ${lead.comment ? `<div style="font-size:0.82rem; color:var(--muted);">💬 Комментарий: <span style="color:var(--ink);">${escapeHtml(lead.comment)}</span></div>` : ''}

                        <div style="font-size:0.82rem; line-height:1.45;">
                            <div><strong style="color:var(--accent-emerald);">Уверенно:</strong> ${gapsList.length === (lead.totalCount || 0) && !strengthsList.length ? 'пока нужна базовая опора' : escapeHtml(strengthsList.join(', ') || '—')}</div>
                            <div><strong style="color:#fbbf24;">Пробелы:</strong> ${escapeHtml(gapsList.join(', ') || 'ошибок нет')}</div>
                        </div>

                        ${answersHtml}
                    </div>

                    <div style="display:flex; flex-direction:column; gap:8px; padding-top:10px; border-top:1px solid var(--line);">
                        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                            <select class="form-select lead-status-select" data-lead-id="${lead.id}" style="flex:1; min-width:140px; padding:6px 10px; font-size:0.84rem; height:36px;">
                                <option value="new" ${lead.status === 'new' ? 'selected' : ''}>🟢 Новая</option>
                                <option value="contacted" ${lead.status === 'contacted' ? 'selected' : ''}>💬 Связались</option>
                                <option value="scheduled" ${lead.status === 'scheduled' ? 'selected' : ''}>📅 Записан на урок</option>
                                <option value="archived" ${lead.status === 'archived' ? 'selected' : ''}>📦 В архиве</option>
                            </select>
                            <button type="button" class="btn btn-emerald btn-sm btn-save-lead" data-lead-id="${lead.id}">
                                Сохранить
                            </button>
                            <button type="button" class="btn btn-secondary btn-sm btn-delete-lead" data-lead-id="${lead.id}" title="Удалить заявку">
                                🗑
                            </button>
                        </div>
                        <input type="text" class="search-input lead-note-input" data-lead-id="${lead.id}" value="${escapeHtml(lead.teacherNote || '')}" placeholder="Заметка преподавателя (когда договорились, план...)" style="padding:7px 10px; font-size:0.82rem;">
                    </div>
                </article>
            `;
        }).join('');

        grid.querySelectorAll('.btn-save-lead').forEach(btn => {
            btn.addEventListener('click', async () => {
                const id = Number(btn.getAttribute('data-lead-id'));
                const card = grid.querySelector(`article.class-card[data-lead-id="${id}"]`);
                const statusSel = card ? card.querySelector('.lead-status-select') : null;
                const noteInp = card ? card.querySelector('.lead-note-input') : null;
                btn.disabled = true;
                try {
                    const res = await fetch(`/api/teacher/diagnostic-leads/${id}`, {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            status: statusSel ? statusSel.value : undefined,
                            teacherNote: noteInp ? noteInp.value : ''
                        })
                    });
                    const d = await res.json();
                    if (!res.ok || !d.success) throw new Error(d.error || 'Ошибка сохранения');
                    showToast('Заявка #' + id + ' обновлена');
                    await loadDiagnosticLeads();
                } catch (err) {
                    alert(err.message || 'Не удалось обновить заявку');
                } finally {
                    btn.disabled = false;
                }
            });
        });

        grid.querySelectorAll('.btn-delete-lead').forEach(btn => {
            btn.addEventListener('click', async () => {
                const id = Number(btn.getAttribute('data-lead-id'));
                if (!confirm('Удалить заявку #' + id + '?')) return;
                btn.disabled = true;
                try {
                    const res = await fetch(`/api/teacher/diagnostic-leads/${id}`, {
                        method: 'DELETE'
                    });
                    const d = await res.json();
                    if (!res.ok || !d.success) throw new Error(d.error || 'Ошибка удаления');
                    showToast('Заявка #' + id + ' удалена');
                    await loadDiagnosticLeads();
                } catch (err) {
                    alert(err.message || 'Не удалось удалить заявку');
                    btn.disabled = false;
                }
            });
        });
    }

    // --- Toast Notification Helper ---
    function showToast(msg) {
        let toast = document.getElementById('global-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'global-toast';
            toast.style.cssText = 'position:fixed; bottom:24px; right:24px; background:var(--surface-card); border:1px solid var(--accent-emerald); color:var(--ink); padding:10px 18px; border-radius:9999px; box-shadow:0 8px 24px rgba(0,0,0,0.3); font-size:0.9rem; z-index:9999; transition:all 0.3s; transform:translateY(20px); opacity:0; pointer-events:none; font-family:var(--f-body); font-weight:600; display:flex; align-items:center; gap:8px;';
            document.body.appendChild(toast);
        }
        toast.innerHTML = '<span>✓</span> <span>' + escapeHtml(msg) + '</span>';
        toast.style.transform = 'translateY(0)';
        toast.style.opacity = '1';
        setTimeout(() => {
            if (toast) {
                toast.style.transform = 'translateY(20px)';
                toast.style.opacity = '0';
            }
        }, 2800);
    }

    // --- Format Helpers ---
    function escapeHtml(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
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

        // Convert caret power notation:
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

    function formatDate(isoStr) {
        if (!isoStr) return '—';
        try {
            const d = new Date(isoStr);
            return d.toLocaleDateString('ru-RU');
        } catch(e) { return isoStr; }
    }

    function formatDateTime(isoStr) {
        if (!isoStr) return '—';
        try {
            const d = new Date(isoStr);
            return d.toLocaleDateString('ru-RU') + ' ' + d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
        } catch(e) { return isoStr; }
    }

    function formatRelativeTime(isoStr) {
        if (!isoStr) return '—';
        try {
            const d = new Date(isoStr);
            const now = new Date();
            const diffSec = Math.floor((now - d) / 1000);
            if (diffSec < 60) return 'только что';
            if (diffSec < 3600) return `${Math.floor(diffSec / 60)} мин. назад`;
            if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} ч. назад`;
            return d.toLocaleDateString('ru-RU');
        } catch(e) { return isoStr; }
    }

    // Delegated handler for Informatics OGE code language tabs in teacher previews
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

    window.addEventListener('study-auth-changed', () => init());
    window.addEventListener('study-cloud-synced', () => init());

    // Start on DOM ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();

/* ==========================================================================
   MODAL: СБРОС ПАРОЛЯ УЧЕНИКА (без закрытия по клику на фон!)
   ========================================================================== */
(function () {
    let activeStudent = null;
    let lastCredsText = '';

    function closeModal() {
        const modal = document.getElementById('reset-password-modal');
        if (!modal) return;
        modal.classList.add('hidden');
        modal.style.display = 'none';
        activeStudent = null;
        lastCredsText = '';
    }

    window.openResetPasswordModal = function (student) {
        const modal = document.getElementById('reset-password-modal');
        if (!modal || !student) return;
        activeStudent = student;
        lastCredsText = '';

        const lbl = document.getElementById('reset-pw-student-label');
        const input = document.getElementById('reset-pw-custom-input');
        const resBox = document.getElementById('reset-pw-result');
        const errBox = document.getElementById('reset-pw-error');
        const copyBtn = document.getElementById('reset-pw-copy-btn');
        const submitBtn = document.getElementById('reset-pw-submit-btn');

        if (lbl) lbl.textContent = `${student.displayName || student.display_name || student.username} (@${student.username})`;
        if (input) input.value = '';
        if (resBox) { resBox.textContent = ''; resBox.classList.add('hidden'); }
        if (errBox) { errBox.textContent = ''; errBox.classList.add('hidden'); }
        if (copyBtn) copyBtn.classList.add('hidden');
        if (submitBtn) submitBtn.disabled = false;

        modal.classList.remove('hidden');
        modal.style.display = 'flex';
    };

    document.addEventListener('DOMContentLoaded', () => {
        const modal = document.getElementById('reset-password-modal');
        if (!modal) return;
        const closeX = document.getElementById('reset-pw-close-x');
        const cancelBtn = document.getElementById('reset-pw-cancel-btn');
        const copyBtn = document.getElementById('reset-pw-copy-btn');
        const form = document.getElementById('reset-pw-form');

        if (closeX) closeX.addEventListener('click', closeModal);
        if (cancelBtn) cancelBtn.addEventListener('click', closeModal);

        // Закрытие по Esc (клик по фону намеренно НЕ закрывает модалку)
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && modal && modal.style.display === 'flex') {
                closeModal();
            }
        });

        if (copyBtn) {
            copyBtn.addEventListener('click', async () => {
                if (!lastCredsText) return;
                try {
                    await navigator.clipboard.writeText(lastCredsText);
                    copyBtn.textContent = '✓ Скопировано';
                    setTimeout(() => { copyBtn.textContent = '📋 Скопировать логин и пароль'; }, 1800);
                } catch (e) {
                    prompt('Скопируйте логин и пароль:', lastCredsText);
                }
            });
        }

        if (form) {
            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                if (!activeStudent) return;
                const input = document.getElementById('reset-pw-custom-input');
                const resBox = document.getElementById('reset-pw-result');
                const errBox = document.getElementById('reset-pw-error');
                const submitBtn = document.getElementById('reset-pw-submit-btn');

                if (errBox) { errBox.textContent = ''; errBox.classList.add('hidden'); }
                if (resBox) { resBox.textContent = ''; resBox.classList.add('hidden'); }
                if (submitBtn) submitBtn.disabled = true;

                try {
                    const res = await fetch(`/api/teacher/students/${activeStudent.id}/reset-password`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        credentials: 'same-origin',
                        body: JSON.stringify({ newPassword: input ? input.value.trim() : '' })
                    });
                    const data = await res.json().catch(() => ({}));
                    if (!res.ok || !data.success) {
                        if (errBox) { errBox.textContent = data.error || 'Не удалось сбросить пароль.'; errBox.classList.remove('hidden'); }
                    } else {
                        const tmp = data.temporaryPassword;
                        lastCredsText = `Логин: ${data.username}\nПароль: ${tmp}`;
                        if (resBox) {
                            resBox.innerHTML = `Готово! Новый пароль для <strong>@${data.username}</strong>: <code style="font-size:1.05rem;font-weight:800;user-select:all;">${tmp}</code>`;
                            resBox.classList.remove('hidden');
                        }
                        if (copyBtn) copyBtn.classList.remove('hidden');
                    }
                } catch (err) {
                    if (errBox) { errBox.textContent = 'Ошибка сети при сбросе пароля.'; errBox.classList.remove('hidden'); }
                } finally {
                    if (submitBtn) submitBtn.disabled = false;
                }
            });
        }
    });
})();

/* ==========================================================================
   ЧАСОВОЙ ПОЯС УЧИТЕЛЯ И ЖИВОЕ ПРЕВЬЮ ВРЕМЕНИ УЧЕНИКА В МОДАЛКЕ УРОКА
   ========================================================================== */
(function () {
    document.addEventListener('DOMContentLoaded', () => {
        if (!window.StudyTZ) return;
        const tSel = document.getElementById('teacher-tz-select');
        let teacherTz = window.StudyTZ.getBrowserOffsetMin();
        window.__teacherTzOffsetMin = teacherTz;

        if (tSel) {
            tSel.innerHTML = window.StudyTZ.buildSelectOptionsHtml(teacherTz, true);
        }

        let loadedForUserId = null;
        async function loadTeacherTimezone(user) {
            if (!user || !user.id || loadedForUserId === user.id) return;
            loadedForUserId = user.id;
            try {
                const res = await fetch('/api/user/timezone', { credentials: 'same-origin', cache: 'no-store' });
                const d = await res.json().catch(() => ({}));
                if (res.ok && d.success && d.tzOffsetMin !== null && d.tzOffsetMin !== undefined) {
                    teacherTz = Number(d.tzOffsetMin);
                    window.__teacherTzOffsetMin = teacherTz;
                    if (tSel) {
                        tSel.innerHTML = window.StudyTZ.buildSelectOptionsHtml(teacherTz, true);
                    }
                }
            } catch (e) {}
        }

        // Не вызываем /api/user/timezone без активной сессии, чтобы не генерировать 401 у гостей
        const initialUser = (window.AuthSync && typeof window.AuthSync.getUser === 'function')
            ? window.AuthSync.getUser()
            : null;
        if (initialUser) {
            loadTeacherTimezone(initialUser);
        }
        window.addEventListener('study-auth-changed', (e) => {
            const u = e && e.detail;
            if (u && u.id) {
                loadTeacherTimezone(u);
            } else {
                loadedForUserId = null;
                teacherTz = window.StudyTZ.getBrowserOffsetMin();
                window.__teacherTzOffsetMin = teacherTz;
            }
        });

        if (tSel) {
            tSel.addEventListener('change', async () => {
                const rawVal = tSel.value === '' ? null : Number(tSel.value);
                window.__teacherTzOffsetMin = rawVal !== null ? rawVal : window.StudyTZ.getBrowserOffsetMin();
                if (!window.AuthSync || typeof window.AuthSync.isAuthorized !== 'function' || !window.AuthSync.isAuthorized()) {
                    return;
                }
                try {
                    await fetch('/api/user/timezone', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        credentials: 'same-origin',
                        body: JSON.stringify({ tzOffsetMin: rawVal })
                    });
                    if (typeof showToast === 'function') {
                        showToast(`Ваш часовой пояс: ${window.StudyTZ.formatShortLabel(window.__teacherTzOffsetMin)}`);
                    }
                    const btnRefresh = document.getElementById('btn-refresh-schedule');
                    if (btnRefresh) btnRefresh.click();
                } catch (e) {}
            });
        }

        // Живое превью времени ученика при создании / редактировании урока
        const dateInp = document.getElementById('lesson-input-date');
        const studentSel = document.getElementById('lesson-input-student');
        const previewEl = document.getElementById('lesson-student-tz-preview');
        const studentTzCache = {};

        async function updatePreview() {
            if (!previewEl || !dateInp || !dateInp.value || !studentSel || !studentSel.value) {
                if (previewEl) previewEl.classList.add('hidden');
                return;
            }
            const sid = studentSel.value;
            if (!(sid in studentTzCache)) {
                try {
                    const r = await fetch(`/api/teacher/students/${sid}/timezone`, { credentials: 'same-origin', cache: 'no-store' });
                    const d = await r.json().catch(() => ({}));
                    studentTzCache[sid] = (r.ok && d.success && d.tzOffsetMin !== null) ? Number(d.tzOffsetMin) : null;
                } catch (e) {
                    studentTzCache[sid] = null;
                }
            }
            const sTz = studentTzCache[sid];
            const myTz = window.__teacherTzOffsetMin;
            if (sTz === null || sTz === myTz) {
                previewEl.classList.add('hidden');
                return;
            }
            const conv = window.StudyTZ.convertLessonTime(dateInp.value, myTz, sTz);
            if (!conv || !conv.target) {
                previewEl.classList.add('hidden');
                return;
            }
            const dayTag = conv.dayDiff > 0 ? ' (следующий день)' : (conv.dayDiff < 0 ? ' (предыдущий день)' : '');
            previewEl.textContent = `🕒 У ученика будет: ${conv.target.time}${dayTag} (${conv.target.label})`;
            previewEl.classList.remove('hidden');
        }

        if (dateInp) dateInp.addEventListener('input', updatePreview);
        if (studentSel) studentSel.addEventListener('change', updatePreview);
    });
})();