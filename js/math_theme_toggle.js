(function () {
    'use strict';

    function getCurrentTheme() {
        if (window.StudyTheme && typeof window.StudyTheme.get === 'function') {
            return window.StudyTheme.get();
        }
        return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    }

    function applyTheme(next) {
        var theme = next === 'dark' ? 'dark' : 'light';
        if (window.StudyTheme && typeof window.StudyTheme.set === 'function') {
            window.StudyTheme.set(theme, true);
        } else {
            document.documentElement.setAttribute('data-theme', theme);
            document.documentElement.dataset.theme = theme;
            try {
                localStorage.setItem('profileTheme', theme);
                localStorage.setItem('site_theme', theme);
            } catch (e) {}
        }
        var btn = document.getElementById('theme-toggle-btn');
        if (btn) {
            btn.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
            btn.title = theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему';
        }
    }

    document.addEventListener('DOMContentLoaded', function () {
        var btn = document.getElementById('theme-toggle-btn');
        if (!btn) return;
        btn.setAttribute('aria-pressed', getCurrentTheme() === 'dark' ? 'true' : 'false');
        btn.addEventListener('click', function () {
            var next = getCurrentTheme() === 'dark' ? 'light' : 'dark';
            applyTheme(next);
        });
    });
})();
