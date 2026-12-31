(function () {
    'use strict';

    var CATALOG = {
        '1_3': {
            label: '1–3 класс',
            backHref: 'math_1_3.html',
            backLabel: '← Все тренажёры 1–3 класса',
            lessons: [
                { file: 'math_1_3_perimeter_lesson.html', topic: 'Геометрия · Основы', title: 'Периметр и площадь' }
            ]
        },
        '4': {
            label: '4 класс',
            backHref: 'math_4.html#notes',
            backLabel: '← Все конспекты 4 класса',
            lessons: [
                { file: 'math_4_mult_lesson.html', topic: 'Арифметика', title: 'Быстрое умножение и деление' },
                { file: 'math_4_equations_lesson.html', topic: 'Алгебра · База', title: 'Уравнения через «весы»' },
                { file: 'math_4_fractions_lesson.html', topic: 'Дроби · Основы', title: 'Дроби, сокращение и общий знаменатель' }
            ]
        },
        '5': {
            label: '5 класс',
            backHref: 'math_5.html#notes',
            backLabel: '← Все конспекты 5 класса',
            lessons: [
                { file: 'math_5_divisibility_lesson.html', topic: 'Делимость', title: 'Признаки делимости: почему работают' },
                { file: 'math_5_mixed_lesson.html', topic: 'Смешанные дроби', title: 'Неправильные дроби и смешанные числа' },
                { file: 'math_5_complex_fractions_lesson.html', topic: 'Многоэтажные дроби', title: 'Многоэтажные дроби без паники' },
                { file: 'math_5_parallelepiped_lesson.html', topic: '3D-геометрия', title: 'Прямоугольный параллелепипед и куб' },
                { file: 'math_5_sets_lesson.html', topic: 'Логика и множества', title: 'Множества и диаграммы Эйлера–Венна' },
                { file: 'math_5_divisors_multiples_lesson.html', topic: 'Простые множители', title: 'Делители, кратные и простые множители' }
            ]
        },
        '6': {
            label: '6 класс',
            backHref: 'math_6.html#notes',
            backLabel: '← Все конспекты 6 класса',
            lessons: [
                { file: 'math_6_negatives_lesson.html', topic: 'Знаки и ось', title: 'Отрицательные числа и координатная прямая' },
                { file: 'math_6_proportions_lesson.html', topic: 'Задачи и проценты', title: 'Пропорции и проценты в жизни' }
            ]
        },
        '7': {
            label: '7 класс',
            backHref: 'math_7.html#notes',
            backLabel: '← Все конспекты 7 класса',
            lessons: [
                { file: 'math_7_linear_lesson.html', topic: 'Алгебра · Функции', title: 'Функция. Линейная функция', group: 'Алгебра' },
                { file: 'math_7_monomials_lesson.html', topic: 'Алгебра · Выражения', title: 'Одночлены', group: 'Алгебра' },
                { file: 'math_7_powers_lesson.html', topic: 'Алгебра · Степени', title: 'Свойства степеней', group: 'Алгебра' },
                { file: 'math_7_fsu_lesson.html', topic: 'Алгебра · ФСУ', title: 'Формулы сокращённого умножения', group: 'Алгебра' },
                { file: 'math_7_polynomials_lesson.html', topic: 'Алгебра · Разложение', title: 'Многочлены и группировка', group: 'Алгебра' },
                { file: 'math_7_triangle_congruence_lesson.html', topic: 'Геометрия · Треугольники', title: 'Три признака равенства треугольников', group: 'Геометрия' },
                { file: 'math_7_triangle_lines_lesson.html', topic: 'Геометрия · Замечательные точки', title: 'Высота, медиана и биссектриса', group: 'Геометрия' }
            ]
        },
        '8': {
            label: '8 класс',
            backHref: 'math_8.html#notes',
            backLabel: '← Все конспекты 8 класса',
            lessons: [
                { file: 'math_8_roots_lesson.html', topic: 'Алгебра · Корни', title: 'Квадратные корни и ловушка √(a²) = |a|' },
                { file: 'math_8_quadratic_lesson.html', topic: 'Алгебра · Уравнения', title: 'Квадратные уравнения: Дискриминант и парабола' },
                { file: 'math_8_inequalities_lesson.html', topic: 'Алгебра · Неравенства', title: 'Линейные неравенства и переворот знака' }
            ]
        },
        '9': {
            label: '9 класс · ОГЭ',
            backHref: 'math_9.html#notes',
            backLabel: '← Все конспекты 9 класса',
            lessons: [
                { file: 'math_9_intervals_lesson.html', topic: 'ОГЭ №13 и №20', title: 'Метод интервалов: знаки, квадраты и ОДЗ' },
                { file: 'math_9_graphs_param_lesson.html', topic: 'ОГЭ №11 и №22', title: 'Прямая, гипербола, парабола, кусочные функции и параметр' },
                { file: 'math_9_probability_lesson.html', topic: 'ОГЭ №10', title: 'Теория вероятностей на пальцах' },
                { file: 'math_9_geometry_traps_lesson.html', topic: 'ОГЭ №18 и №19', title: 'Геометрия на клетках и ловушки №19' }
            ]
        },
        '10_11': {
            label: '10–11 класс',
            backHref: 'math_10_11.html#notes',
            backLabel: '← Все конспекты 10–11 класса',
            lessons: [
                { file: 'math_10_11_trig_circle_lesson.html', topic: 'Тригонометрия 1/3', title: 'Единичная окружность, радианы и знаки', group: 'Алгебра' },
                { file: 'math_10_11_trig_formulas_lesson.html', topic: 'Тригонометрия 2/3', title: 'Основное тождество, приведение и двойной угол', group: 'Алгебра' },
                { file: 'math_10_11_trig_graphs_lesson.html', topic: 'Тригонометрия 3/3', title: 'Графики sin, cos, tg и ctg', group: 'Алгебра' },
                { file: 'math_10_11_log_exp_lesson.html', topic: 'Логарифмы', title: 'Логарифмы и показательная функция', group: 'Алгебра' },
                { file: 'math_10_11_derivative_lesson.html', topic: 'Анализ', title: 'Производная и касательная', group: 'Алгебра' },
                { file: 'math_10_11_stereo_volumes_lesson.html', topic: 'Стереометрия 1/4', title: 'Объёмы и площади поверхностей', group: 'Геометрия' },
                { file: 'math_10_11_stereo_sections_lesson.html', topic: 'Стереометрия 2/4', title: 'Сечения многогранников', group: 'Геометрия' },
                { file: 'math_10_11_stereo_angles_lesson.html', topic: 'Стереометрия 3/4', title: 'Углы и расстояния в пространстве', group: 'Геометрия' },
                { file: 'math_10_11_stereo_coords_lesson.html', topic: 'Стереометрия 4/4', title: 'Координатный и векторный метод в 3D', group: 'Геометрия' }
            ]
        }
    };

    function detectGrade(fileName) {
        if (/^math_10_11_/.test(fileName)) return '10_11';
        if (/^math_1_3_/.test(fileName)) return '1_3';
        var m = fileName.match(/^math_([4-9])_/);
        return m ? m[1] : null;
    }

    function injectStyles() {
        if (document.getElementById('ns-lesson-sidebar-styles')) return;
        var style = document.createElement('style');
        style.id = 'ns-lesson-sidebar-styles';
        style.textContent = [
            '.ns-sb-trigger {',
            '  position: fixed; left: 0; top: 86px; z-index: 480;',
            '  display: inline-flex; align-items: center; gap: 8px;',
            '  padding: 10px 14px 10px 12px;',
            '  border-radius: 0 12px 12px 0;',
            '  border: 1px solid rgba(122, 72, 84, 0.28); border-left: 0;',
            '  background: rgba(255, 255, 255, 0.94);',
            '  backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);',
            '  color: #5b323d;',
            '  font-family: "Onest", "Golos Text", system-ui, sans-serif;',
            '  font-size: 13px; font-weight: 700; line-height: 1;',
            '  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.1);',
            '  cursor: pointer;',
            '  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), padding-left 0.22s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.2s, color 0.2s, border-color 0.2s, box-shadow 0.2s;',
            '}',
            '.ns-sb-trigger:hover {',
            '  padding-left: 18px;',
            '  border-color: rgba(122, 72, 84, 0.55);',
            '  background: #ffffff;',
            '  color: #7a4854;',
            '  box-shadow: 0 10px 28px rgba(122, 72, 84, 0.22);',
            '}',
            '.ns-sb-trigger:focus-visible {',
            '  outline: 2px solid #7a4854; outline-offset: 2px;',
            '}',
            'html[data-theme="dark"] .ns-sb-trigger {',
            '  background: rgba(16, 21, 34, 0.92);',
            '  border-color: rgba(244, 237, 218, 0.24);',
            '  color: #f4edda;',
            '  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.42);',
            '}',
            'html[data-theme="dark"] .ns-sb-trigger:hover {',
            '  background: #171f30;',
            '  border-color: rgba(244, 237, 218, 0.5);',
            '  color: #ffffff;',
            '}',
            '.ns-sb-trigger-icon { flex-shrink: 0; display: block; }',
            '@media (max-width: 960px) {',
            '  .ns-sb-trigger { top: auto; bottom: 20px; padding: 11px 13px 11px 11px; }',
            '  .ns-sb-trigger-text { display: none; }',
            '}',
            '',
            '.ns-sb-backdrop {',
            '  position: fixed; inset: 0; z-index: 890;',
            '  background: rgba(9, 12, 19, 0.42);',
            '  backdrop-filter: blur(2px); -webkit-backdrop-filter: blur(2px);',
            '  opacity: 0; visibility: hidden;',
            '  transition: opacity 0.24s ease, visibility 0.24s ease;',
            '}',
            '.ns-sb-backdrop.is-open { opacity: 1; visibility: visible; }',
            '',
            '.ns-sb-drawer {',
            '  position: fixed; top: 0; left: 0; bottom: 0; z-index: 900;',
            '  width: min(336px, 88vw);',
            '  display: flex; flex-direction: column;',
            '  background: #ffffff;',
            '  border-right: 1px solid rgba(15, 23, 42, 0.12);',
            '  box-shadow: 0 24px 64px rgba(15, 23, 42, 0.22);',
            '  transform: translateX(-102%);',
            '  transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);',
            '  font-family: "Onest", "Golos Text", system-ui, sans-serif;',
            '  color: #0f172a;',
            '}',
            '.ns-sb-drawer.is-open { transform: translateX(0); }',
            'html[data-theme="dark"] .ns-sb-drawer {',
            '  background: #101522;',
            '  border-right-color: rgba(255, 255, 255, 0.12);',
            '  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.62);',
            '  color: #f8fafc;',
            '}',
            '',
            '.ns-sb-head {',
            '  display: flex; align-items: flex-start; justify-content: space-between; gap: 12px;',
            '  padding: 18px 18px 14px;',
            '  border-bottom: 1px solid rgba(15, 23, 42, 0.1);',
            '}',
            'html[data-theme="dark"] .ns-sb-head { border-bottom-color: rgba(255, 255, 255, 0.1); }',
            '.ns-sb-head-meta { display: flex; flex-direction: column; gap: 4px; min-width: 0; }',
            '.ns-sb-kicker {',
            '  font-family: "JetBrains Mono", ui-monospace, monospace;',
            '  font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase;',
            '  color: #7a4854;',
            '}',
            'html[data-theme="dark"] .ns-sb-kicker { color: #d9a4b0; }',
            '.ns-sb-title {',
            '  margin: 0; font-family: "Unbounded", "Onest", system-ui, sans-serif;',
            '  font-size: 17px; font-weight: 800; line-height: 1.25; color: inherit;',
            '}',
            '.ns-sb-count { font-size: 12.5px; color: #64748b; }',
            'html[data-theme="dark"] .ns-sb-count { color: #94a3b8; }',
            '.ns-sb-close {',
            '  width: 34px; height: 34px; flex-shrink: 0;',
            '  display: inline-flex; align-items: center; justify-content: center;',
            '  border-radius: 999px; border: 1px solid rgba(15, 23, 42, 0.12);',
            '  background: transparent; color: #334155;',
            '  font-size: 20px; line-height: 1; cursor: pointer;',
            '  transition: border-color 0.18s, color 0.18s, background-color 0.18s;',
            '}',
            '.ns-sb-close:hover { border-color: #7a4854; color: #7a4854; background: rgba(122, 72, 84, 0.08); }',
            'html[data-theme="dark"] .ns-sb-close { border-color: rgba(255, 255, 255, 0.16); color: #e2e8f0; }',
            'html[data-theme="dark"] .ns-sb-close:hover { border-color: #f4edda; color: #f4edda; background: rgba(244, 237, 218, 0.1); }',
            '',
            '.ns-sb-list {',
            '  flex: 1 1 auto; overflow-y: auto;',
            '  padding: 12px 14px 16px;',
            '  display: flex; flex-direction: column; gap: 6px;',
            '}',
            '.ns-sb-group {',
            '  margin: 10px 4px 4px;',
            '  font-family: "JetBrains Mono", ui-monospace, monospace;',
            '  font-size: 10.5px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase;',
            '  color: #64748b;',
            '}',
            '.ns-sb-group:first-child { margin-top: 2px; }',
            'html[data-theme="dark"] .ns-sb-group { color: #94a3b8; }',
            '',
            '.ns-sb-item {',
            '  display: grid; grid-template-columns: 28px minmax(0, 1fr); gap: 10px; align-items: start;',
            '  padding: 10px 12px; border-radius: 12px;',
            '  border: 1px solid transparent;',
            '  text-decoration: none; color: inherit;',
            '  background: transparent;',
            '  transition: background-color 0.16s, border-color 0.16s, transform 0.16s;',
            '}',
            '.ns-sb-item:hover {',
            '  background: #f4f6fa;',
            '  border-color: rgba(122, 72, 84, 0.24);',
            '  transform: translateX(2px);',
            '}',
            'html[data-theme="dark"] .ns-sb-item:hover {',
            '  background: #171f30;',
            '  border-color: rgba(244, 237, 218, 0.28);',
            '}',
            '.ns-sb-item.is-current {',
            '  background: linear-gradient(135deg, rgba(122, 72, 84, 0.12), rgba(244, 237, 218, 0.65));',
            '  border-color: rgba(122, 72, 84, 0.38);',
            '}',
            'html[data-theme="dark"] .ns-sb-item.is-current {',
            '  background: linear-gradient(135deg, rgba(122, 72, 84, 0.32), rgba(244, 237, 218, 0.12));',
            '  border-color: rgba(244, 237, 218, 0.42);',
            '}',
            '.ns-sb-num {',
            '  width: 26px; height: 26px; border-radius: 8px;',
            '  display: grid; place-items: center;',
            '  font-family: "JetBrains Mono", ui-monospace, monospace;',
            '  font-size: 11px; font-weight: 700;',
            '  background: rgba(15, 23, 42, 0.06); color: #475569;',
            '  margin-top: 1px;',
            '}',
            'html[data-theme="dark"] .ns-sb-num { background: rgba(255, 255, 255, 0.08); color: #cbd5e1; }',
            '.ns-sb-item.is-current .ns-sb-num {',
            '  background: linear-gradient(135deg, #7a4854 0%, #a46a76 100%);',
            '  color: #ffffff;',
            '}',
            '.ns-sb-item-body { display: flex; flex-direction: column; gap: 2px; min-width: 0; }',
            '.ns-sb-item-topic {',
            '  font-family: "JetBrains Mono", ui-monospace, monospace;',
            '  font-size: 10.5px; font-weight: 700; color: #7a4854;',
            '  letter-spacing: 0.02em;',
            '}',
            'html[data-theme="dark"] .ns-sb-item-topic { color: #d9a4b0; }',
            '.ns-sb-item-title {',
            '  font-size: 13.5px; font-weight: 700; line-height: 1.32; color: inherit;',
            '}',
            '.ns-sb-item-badge {',
            '  display: inline-block; width: fit-content; margin-top: 3px;',
            '  padding: 1px 7px; border-radius: 999px;',
            '  font-size: 10.5px; font-weight: 700;',
            '  background: #7a4854; color: #ffffff;',
            '}',
            'html[data-theme="dark"] .ns-sb-item-badge { background: #f4edda; color: #191014; }',
            '',
            '.ns-sb-foot {',
            '  padding: 14px 16px;',
            '  border-top: 1px solid rgba(15, 23, 42, 0.1);',
            '}',
            'html[data-theme="dark"] .ns-sb-foot { border-top-color: rgba(255, 255, 255, 0.1); }',
            '.ns-sb-back {',
            '  display: flex; align-items: center; justify-content: center;',
            '  width: 100%; padding: 10px 14px; border-radius: 999px;',
            '  border: 1px solid rgba(122, 72, 84, 0.3);',
            '  background: transparent; color: #5b323d;',
            '  font-size: 13px; font-weight: 700; text-decoration: none;',
            '  transition: background-color 0.18s, border-color 0.18s, color 0.18s;',
            '}',
            '.ns-sb-back:hover { background: rgba(122, 72, 84, 0.1); border-color: #7a4854; }',
            'html[data-theme="dark"] .ns-sb-back { border-color: rgba(244, 237, 218, 0.3); color: #f4edda; }',
            'html[data-theme="dark"] .ns-sb-back:hover { background: rgba(244, 237, 218, 0.12); border-color: #f4edda; }',
            '',
            '@media (prefers-reduced-motion: reduce) {',
            '  .ns-sb-trigger, .ns-sb-backdrop, .ns-sb-drawer, .ns-sb-item { transition-duration: 0.01ms !important; }',
            '}'
        ].join('\n');
        document.head.appendChild(style);
    }

    function pluralizeLessons(n) {
        var mod10 = n % 10;
        var mod100 = n % 100;
        if (mod10 === 1 && mod100 !== 11) return n + ' конспект';
        if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return n + ' конспекта';
        return n + ' конспектов';
    }

    function init() {
        var parts = window.location.pathname.split('/');
        var fileName = parts[parts.length - 1] || '';
        var gradeKey = detectGrade(fileName);
        if (!gradeKey || !CATALOG[gradeKey]) return;
        if (document.getElementById('ns-lesson-sidebar')) return;

        var data = CATALOG[gradeKey];
        injectStyles();

        // Trigger button on the left edge
        var trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.className = 'ns-sb-trigger';
        trigger.id = 'ns-sb-trigger';
        trigger.setAttribute('aria-haspopup', 'dialog');
        trigger.setAttribute('aria-expanded', 'false');
        trigger.setAttribute('aria-controls', 'ns-lesson-sidebar');
        trigger.setAttribute('aria-label', 'Конспекты: ' + data.label);
        trigger.title = 'Быстрое переключение конспектов (' + data.label + ')';
        trigger.innerHTML =
            '<svg class="ns-sb-trigger-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>' +
            '<path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>' +
            '<path d="M9 7h7M9 11h5"/>' +
            '</svg>' +
            '<span class="ns-sb-trigger-text">Конспекты</span>';

        // Backdrop
        var backdrop = document.createElement('div');
        backdrop.className = 'ns-sb-backdrop';
        backdrop.setAttribute('aria-hidden', 'true');

        // Drawer
        var drawer = document.createElement('aside');
        drawer.className = 'ns-sb-drawer';
        drawer.id = 'ns-lesson-sidebar';
        drawer.setAttribute('role', 'dialog');
        drawer.setAttribute('aria-modal', 'true');
        drawer.setAttribute('aria-labelledby', 'ns-sb-title');
        drawer.setAttribute('aria-hidden', 'true');

        var head = document.createElement('div');
        head.className = 'ns-sb-head';
        head.innerHTML =
            '<div class="ns-sb-head-meta">' +
            '<span class="ns-sb-kicker">' + data.label + '</span>' +
            '<h2 class="ns-sb-title" id="ns-sb-title">Конспекты</h2>' +
            '<span class="ns-sb-count">' + pluralizeLessons(data.lessons.length) + '</span>' +
            '</div>' +
            '<button type="button" class="ns-sb-close" id="ns-sb-close" aria-label="Закрыть меню конспектов">×</button>';

        var list = document.createElement('nav');
        list.className = 'ns-sb-list';
        list.setAttribute('aria-label', 'Конспекты для ' + data.label);

        var lastGroup = null;
        data.lessons.forEach(function (lesson, idx) {
            if (lesson.group && lesson.group !== lastGroup) {
                var grp = document.createElement('div');
                grp.className = 'ns-sb-group';
                grp.textContent = lesson.group;
                list.appendChild(grp);
                lastGroup = lesson.group;
            }
            var isCurrent = lesson.file === fileName;
            var a = document.createElement('a');
            a.className = 'ns-sb-item' + (isCurrent ? ' is-current' : '');
            a.href = lesson.file;
            if (isCurrent) a.setAttribute('aria-current', 'page');

            var num = String(idx + 1).padStart(2, '0');
            var badge = isCurrent ? '<span class="ns-sb-item-badge">Вы здесь</span>' : '';
            a.innerHTML =
                '<span class="ns-sb-num">' + num + '</span>' +
                '<span class="ns-sb-item-body">' +
                '<span class="ns-sb-item-topic">' + lesson.topic + '</span>' +
                '<span class="ns-sb-item-title">' + lesson.title + '</span>' +
                badge +
                '</span>';
            list.appendChild(a);
        });

        var foot = document.createElement('div');
        foot.className = 'ns-sb-foot';
        foot.innerHTML = '<a class="ns-sb-back" href="' + data.backHref + '">' + data.backLabel + '</a>';

        drawer.appendChild(head);
        drawer.appendChild(list);
        drawer.appendChild(foot);

        document.body.appendChild(trigger);
        document.body.appendChild(backdrop);
        document.body.appendChild(drawer);

        var closeBtn = drawer.querySelector('#ns-sb-close');
        var prevOverflow = '';

        function openSidebar() {
            drawer.classList.add('is-open');
            backdrop.classList.add('is-open');
            drawer.setAttribute('aria-hidden', 'false');
            trigger.setAttribute('aria-expanded', 'true');
            prevOverflow = document.body.style.overflow;
            document.body.style.overflow = 'hidden';
            var activeItem = list.querySelector('.is-current');
            if (activeItem && typeof activeItem.scrollIntoView === 'function') {
                activeItem.scrollIntoView({ block: 'nearest' });
            }
            setTimeout(function () {
                if (closeBtn) closeBtn.focus();
            }, 60);
        }

        function closeSidebar(restoreFocus) {
            if (!drawer.classList.contains('is-open')) return;
            drawer.classList.remove('is-open');
            backdrop.classList.remove('is-open');
            drawer.setAttribute('aria-hidden', 'true');
            trigger.setAttribute('aria-expanded', 'false');
            document.body.style.overflow = prevOverflow;
            if (restoreFocus) trigger.focus();
        }

        trigger.addEventListener('click', openSidebar);
        closeBtn.addEventListener('click', function () { closeSidebar(true); });
        backdrop.addEventListener('click', function () { closeSidebar(true); });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && drawer.classList.contains('is-open')) {
                closeSidebar(true);
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
