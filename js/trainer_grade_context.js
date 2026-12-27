/**
 * trainer_grade_context.js
 * Когда тренажёр ОГЭ открывается из разделов 7 или 8 класса (?grade=7 / ?grade=8),
 * скрывает переключатель заданий ОГЭ, кнопку «Роадмап» и экзаменационные подписи
 * («ОГЭ Математика», «ОГЭ 2026», «Задание №15:»), заменяя их на контекст нужного класса.
 * Без параметра ?grade=... поведение страниц ОГЭ остаётся полностью прежним.
 */
(function () {
  'use strict';
  try {
    const params = new URLSearchParams(window.location.search);
    let grade = params.get('grade');
    if (grade !== '7' && grade !== '8') {
      const ref = document.referrer || '';
      if (/math_7\.html/i.test(ref)) grade = '7';
      else if (/math_8\.html/i.test(ref)) grade = '8';
    }
    if (grade !== '7' && grade !== '8') return;

    const gradePage = `../pages/maths/math_${grade}.html`;
    const gradeLabel = `Математика · ${grade} класс`;

    const apply = () => {
      // 1. Скрываем верхний переключатель заданий ОГЭ
      document.querySelectorAll('.nav-task-switcher').forEach(el => {
        el.style.display = 'none';
      });

      // 2. Обновляем логотип: ссылка на страницу класса и подпись без «ОГЭ»
      const brand = document.querySelector('a.brand');
      if (brand) {
        brand.setAttribute('href', gradePage);
        brand.setAttribute('aria-label', `Вернуться в ${gradeLabel}`);
      }
      const brandSub = document.querySelector('.brand-sub');
      if (brandSub) {
        brandSub.textContent = gradeLabel;
      }

      // 3. Скрываем кнопку «Роадмап» ОГЭ
      document.querySelectorAll('a[href*="oge_roadmap.html"]').forEach(el => {
        el.style.display = 'none';
      });

      // 4. Меняем «В лобби» на возврат в свой класс
      document.querySelectorAll('.nav-actions a[href="../index.html"]').forEach(el => {
        el.setAttribute('href', gradePage);
        el.textContent = `← ${grade} класс`;
      });

      // 5. Убираем упоминания «ОГЭ 2026» и «Задание №X:» из заголовка и кикера
      const kicker = document.querySelector('.trainer-kicker');
      if (kicker) {
        const raw = kicker.textContent || '';
        if (/геометр/i.test(raw)) {
          kicker.textContent = `Геометрия · ${grade} класс`;
        } else {
          kicker.textContent = `Алгебра · ${grade} класс`;
        }
      }

      const title = document.querySelector('.trainer-title');
      if (title) {
        const cleaned = (title.textContent || '').replace(/^Задание\s*№\s*\d+\s*[:·—-]\s*/i, '').trim();
        if (cleaned) {
          title.textContent = cleaned;
        }
      }

      // 6. Чистим динамический бейдж карточки («Задание №9 · Квадратные уравнения»)
      const cleanBadge = () => {
        const badge = document.getElementById('task-badge');
        if (!badge) return;
        const txt = (badge.textContent || '').trim();
        const next = txt
          .replace(/^Задание\s*№\s*\d+\s*·\s*/i, '')
          .replace(/\s*·\s*ОГЭ$/i, '')
          .trim();
        if (next && next !== txt) badge.textContent = next;
      };
      cleanBadge();
      const badgeEl = document.getElementById('task-badge');
      if (badgeEl && typeof MutationObserver === 'function') {
        const obs = new MutationObserver(cleanBadge);
        obs.observe(badgeEl, { childList: true, characterData: true, subtree: true });
      }

      // 7. Фильтрация кнопок категорий: ?cats=a,b,c оставляет только нужный набор,
      // а одиночный ?cat=... (при отсутствии ?cats=...) скрывает весь ряд переключателей.
      const catsParam = params.get('cats');
      const cat = params.get('cat');
      if (catsParam) {
        const allowed = new Set(catsParam.split(',').map(s => s.trim()).filter(Boolean));
        const allBtns = Array.from(document.querySelectorAll('.cat-btn[data-cat]'));
        let firstAllowed = null;
        allBtns.forEach(btn => {
          const btnCat = btn.getAttribute('data-cat');
          if (allowed.has(btnCat)) {
            if (!firstAllowed) firstAllowed = btn;
          } else {
            btn.style.display = 'none';
          }
        });
        if (firstAllowed && (!cat || !allowed.has(cat))) {
          setTimeout(() => firstAllowed.click(), 0);
        }
      } else if (cat && cat !== 'mixed_all') {
        const matchBtn = document.querySelector(`.cat-btn[data-cat="${cat}"]`);
        if (matchBtn) {
          // Скрываем весь ряд переключателей категорий, чтобы не было лишних тем
          const bar = matchBtn.parentElement;
          if (bar) {
            bar.style.display = 'none';
          }
          // Подставляем точное название подтемы в заголовок H1
          const catTitle = (matchBtn.textContent || '')
            .replace(/^[^\p{L}\p{N}]+/u, '')
            .trim();
          const titleEl = document.querySelector('.trainer-title');
          if (titleEl && catTitle) {
            titleEl.textContent = catTitle;
          }
          // Скрываем общий подзаголовок со списком всех тем ОГЭ
          const subEl = document.querySelector('.trainer-subtitle');
          if (subEl) {
            subEl.style.display = 'none';
          }
        }
      }

      // 8. Чистим <title> вкладки браузера
      document.title = document.title
        .replace(/Задание\s*№\s*\d+\s*[:·—-]\s*/i, '')
        .replace(/ОГЭ\s*\d*\s*·?\s*/gi, '')
        .trim();
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', apply);
    } else {
      apply();
    }
  } catch (e) {}
})();
