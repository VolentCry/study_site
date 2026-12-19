/* НЕШкола — Общая логика UI для страниц математики 1–9 класс (тема «Свиток») */
(function () {
  'use strict';

  function initClassDropdown() {
    var dd = document.getElementById('class-dropdown');
    if (!dd) return;
    var trig = dd.querySelector('.class-trigger');
    if (!trig) return;
    var items = Array.from(dd.querySelectorAll('.class-item'));

    function setOpen(open, focusFirst) {
      dd.classList.toggle('open', open);
      trig.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open && focusFirst && items.length) {
        var target = items.find(function (el) { return el.classList.contains('active'); }) || items[0];
        requestAnimationFrame(function () { target.focus(); });
      }
    }

    trig.addEventListener('click', function (e) {
      e.stopPropagation();
      setOpen(!dd.classList.contains('open'), false);
    });
    trig.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        setOpen(true, true);
      }
    });
    dd.addEventListener('keydown', function (e) {
      if (!dd.classList.contains('open')) return;
      var idx = items.indexOf(document.activeElement);
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false, false);
        trig.focus();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        items[(idx + 1) % items.length].focus();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        items[(idx - 1 + items.length) % items.length].focus();
      } else if (e.key === 'Home') {
        e.preventDefault();
        items[0].focus();
      } else if (e.key === 'End') {
        e.preventDefault();
        items[items.length - 1].focus();
      }
    });
    document.addEventListener('click', function (e) {
      if (!dd.contains(e.target)) setOpen(false, false);
    });
  }

  function syncThemeMeta() {
    var meta = document.querySelector('meta[name="theme-color"]');
    var isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (meta) meta.setAttribute('content', isDark ? '#0E141F' : '#F4EFE6');
  }

  function initLabTabs() {
    var tabs = Array.from(document.querySelectorAll('.lab-tab[data-tab]'));
    if (!tabs.length) return;
    var panels = Array.from(document.querySelectorAll('.lab-panel[id^="panel-"]'));
    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        var target = 'panel-' + tab.dataset.tab;
        tabs.forEach(function (t) {
          t.setAttribute('aria-selected', t === tab ? 'true' : 'false');
        });
        panels.forEach(function (p) {
          if (p.id === target) p.removeAttribute('hidden');
          else p.setAttribute('hidden', '');
        });
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initClassDropdown();
    initLabTabs();
    syncThemeMeta();

    var obs = new MutationObserver(syncThemeMeta);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  });
})();
