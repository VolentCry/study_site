/**
 * daily_streak.js
 * Ежедневный ударный режим (норма дня: ≥ 3 решённых примера или 1 сданное ДЗ)
 * с автовыдачей 1 «заморозки серии» за каждые 7 дней подряд
 * и виджетом «Умная тренировка (5 минут)» в личном кабинете.
 */
(function (root) {
  'use strict';

  const KEY = 'studyDailyStreak_v1';
  const DAILY_GOAL = 3;

  function todayStr(offsetDays) {
    const d = new Date();
    if (offsetDays) d.setDate(d.getDate() + offsetDays);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
      return {
        streak: Number(raw.streak || 0),
        bestStreak: Number(raw.bestStreak || 0),
        freezes: Number(raw.freezes !== undefined ? raw.freezes : 1),
        today: raw.today || todayStr(0),
        todayCount: Number(raw.todayCount || 0),
        lastCompletedDay: raw.lastCompletedDay || ''
      };
    } catch (e) {
      return { streak: 0, bestStreak: 0, freezes: 1, today: todayStr(0), todayCount: 0, lastCompletedDay: '' };
    }
  }

  function save(st) {
    try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {}
  }

  function normalizeRollover(st) {
    const t = todayStr(0);
    if (st.today !== t) {
      const y = todayStr(-1);
      const y2 = todayStr(-2);
      if (st.lastCompletedDay && st.lastCompletedDay !== y && st.lastCompletedDay !== t) {
        if (st.lastCompletedDay === y2 && st.freezes > 0) {
          st.freezes -= 1;
          st.lastCompletedDay = y; // спасено заморозкой!
        } else {
          st.streak = 0;
        }
      }
      st.today = t;
      st.todayCount = 0;
      save(st);
    }
    return st;
  }

  function recordProgress(delta) {
    const st = normalizeRollover(load());
    st.todayCount += Math.max(1, Number(delta || 1));
    const t = todayStr(0);
    if (st.todayCount >= DAILY_GOAL && st.lastCompletedDay !== t) {
      st.streak += 1;
      st.lastCompletedDay = t;
      if (st.streak > st.bestStreak) st.bestStreak = st.streak;
      if (st.streak % 7 === 0) st.freezes = Math.min(3, st.freezes + 1);
    }
    save(st);
    return st;
  }

  function getState() {
    return normalizeRollover(load());
  }

  function pickSmartTrainer() {
    try {
      const recs = JSON.parse(localStorage.getItem('studyTrainerRecords') || '{}');
      const catalog = (window.TrainerTracker && Array.isArray(window.TrainerTracker.TRAINERS))
        ? window.TrainerTracker.TRAINERS
        : [];
      if (catalog.length === 0) {
        return { name: 'Уравнения и дроби', url: 'math_moduls/oge_task_6_trainer.html', reason: 'Отличная разминка на 5 минут' };
      }
      let best = null;
      let bestScore = Infinity;
      catalog.forEach(tr => {
        const r = recs[tr.id] || {};
        const solved = Number(r.totalSolved || 0);
        const streak = Number(r.maxStreak || 0);
        const priority = solved === 0 ? 50 : Math.min(solved, 40) + streak * 2;
        if (priority < bestScore) {
          bestScore = priority;
          best = {
            name: tr.shortName || tr.name,
            url: tr.profileUrl || tr.url,
            reason: solved === 0 ? 'Ещё не начат — самое время попробовать!' : `Рекорд серии: ${streak} · стоит закрепить тему`
          };
        }
      });
      return best || { name: catalog[0].name, url: catalog[0].profileUrl, reason: 'Рекомендованная практика' };
    } catch (e) {
      return { name: 'Числа и вычисления (№6)', url: 'math_moduls/oge_task_6_trainer.html', reason: 'Быстрая разминка' };
    }
  }

  function mountProfileWidget() {
    const grid = document.getElementById('study-dashboard-grid');
    if (!grid || document.getElementById('daily-streak-widget')) return;
    const st = getState();
    const pct = Math.min(100, Math.round((st.todayCount / DAILY_GOAL) * 100));
    const smart = pickSmartTrainer();
    const card = document.createElement('section');
    card.id = 'daily-streak-widget';
    card.style.cssText = 'grid-column:1 / -1;display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;margin-bottom:14px;';
    card.innerHTML = `
      <div style="background:var(--surface, #1e293b);border:1px solid var(--line, rgba(148,163,184,0.22));border-radius:16px;padding:16px 20px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
          <strong style="font-size:0.98rem;">🔥 Ударный режим</strong>
          <span style="font-size:0.82rem;opacity:0.8;">❄️ Заморозок: ${st.freezes}</span>
        </div>
        <div style="font-size:1.35rem;font-weight:800;margin-bottom:6px;">${st.streak} дн. подряд <span style="font-size:0.82rem;font-weight:600;opacity:0.7;">(рекорд: ${st.bestStreak})</span></div>
        <div style="height:8px;border-radius:999px;background:rgba(148,163,184,0.2);overflow:hidden;margin-bottom:6px;">
          <div style="height:100%;width:${pct}%;background:linear-gradient(90deg,#f59e0b,#ef4444);transition:width .3s;"></div>
        </div>
        <div style="font-size:0.82rem;opacity:0.78;">Сегодня: ${Math.min(st.todayCount, DAILY_GOAL)} из ${DAILY_GOAL} задач${st.todayCount >= DAILY_GOAL ? ' — норма дня выполнена!' : ''}</div>
      </div>
      <div style="background:var(--surface, #1e293b);border:1px solid var(--line, rgba(148,163,184,0.22));border-radius:16px;padding:16px 20px;display:flex;flex-direction:column;justify-content:space-between;gap:10px;">
        <div>
          <strong style="font-size:0.98rem;">🎯 Умная тренировка · 5 минут</strong>
          <div style="font-size:0.88rem;opacity:0.85;margin-top:4px;"><strong>${smart.name}</strong> — ${smart.reason}</div>
        </div>
        <a href="${smart.url}" style="align-self:flex-start;padding:8px 16px;border-radius:10px;background:#263f61;color:#fff;font-weight:700;font-size:0.86rem;text-decoration:none;">Закрыть пробел →</a>
      </div>
    `;
    const slot = document.getElementById('daily-streak-slot');
    if (slot) {
      card.style.marginBottom = '0';
      slot.innerHTML = '';
      slot.appendChild(card);
    } else {
      grid.parentNode.insertBefore(card, grid);
    }
  }

  root.DailyStreak = { getState, recordProgress, mountProfileWidget };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', mountProfileWidget);
    } else {
      mountProfileWidget();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
