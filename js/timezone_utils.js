/**
 * timezone_utils.js
 * Единый модуль работы с часовыми поясами для учителей и учеников (UTC-смещения в минутах, напр. 180 = МСК, 300 = МСК+2).
 * Умеет корректно пересчитывать и старые «наивные» ISO-строки уроков (2026-12-28T18:00),
 * и строки с явным смещением (2026-12-28T18:00+05:00).
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) define([], factory);
  else if (typeof module === 'object' && module.exports) {
    const e = factory(); module.exports = e; if (root) root.StudyTZ = e;
  } else root.StudyTZ = factory();
}(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this), function () {
  'use strict';

  // Минуты к UTC (восточнее Гринвича = положительные)
  const RUSSIA_TIMEZONES = [
    { offset: 120, short: 'МСК−1', label: 'МСК−1 (UTC+2) · Калининград' },
    { offset: 180, short: 'МСК',   label: 'МСК (UTC+3) · Москва, СПб, Казань' },
    { offset: 240, short: 'МСК+1', label: 'МСК+1 (UTC+4) · Самара, Ижевск' },
    { offset: 300, short: 'МСК+2', label: 'МСК+2 (UTC+5) · Екатеринбург, Тюмень, Уфа' },
    { offset: 360, short: 'МСК+3', label: 'МСК+3 (UTC+6) · Омск' },
    { offset: 420, short: 'МСК+4', label: 'МСК+4 (UTC+7) · Новосибирск, Красноярск' },
    { offset: 480, short: 'МСК+5', label: 'МСК+5 (UTC+8) · Иркутск, Улан-Удэ' },
    { offset: 540, short: 'МСК+6', label: 'МСК+6 (UTC+9) · Чита, Якутск' },
    { offset: 600, short: 'МСК+7', label: 'МСК+7 (UTC+10) · Владивосток, Хабаровск' },
    { offset: 660, short: 'МСК+8', label: 'МСК+8 (UTC+11) · Магадан, Сахалин' },
    { offset: 720, short: 'МСК+9', label: 'МСК+9 (UTC+12) · Камчатка' }
  ];

  function getBrowserOffsetMin() {
    // JS getTimezoneOffset() возвращает (UTC - local), поэтому инвертируем знак
    return -new Date().getTimezoneOffset();
  }

  function formatShortLabel(offsetMin) {
    if (offsetMin === null || offsetMin === undefined || offsetMin === '') return '';
    const num = Number(offsetMin);
    if (!Number.isFinite(num)) return '';
    const hit = RUSSIA_TIMEZONES.find(z => z.offset === num);
    if (hit) return hit.short;
    const diffMsk = (num - 180) / 60;
    if (Number.isInteger(diffMsk)) {
      if (diffMsk === 0) return 'МСК';
      return diffMsk > 0 ? `МСК+${diffMsk}` : `МСК−${Math.abs(diffMsk)}`;
    }
    const hrs = num / 60;
    const sign = hrs >= 0 ? '+' : '−';
    return `UTC${sign}${Math.abs(hrs)}`;
  }

  function formatIsoOffset(offsetMin) {
    const num = Number(offsetMin);
    if (!Number.isFinite(num)) return '+03:00';
    const sign = num >= 0 ? '+' : '-';
    const abs = Math.abs(Math.round(num));
    const hh = String(Math.floor(abs / 60)).padStart(2, '0');
    const mm = String(abs % 60).padStart(2, '0');
    return `${sign}${hh}:${mm}`;
  }

  function parseToUtcMs(rawIso, fallbackSourceOffsetMin) {
    const s = String(rawIso || '').trim();
    if (!s) return null;
    // Если строка уже содержит Z или ±HH:MM
    if (/(Z|[+-]\d{2}:\d{2})$/i.test(s)) {
      const d = new Date(s);
      return Number.isFinite(d.getTime()) ? d.getTime() : null;
    }
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
    if (!m) {
      const d = new Date(s);
      return Number.isFinite(d.getTime()) ? d.getTime() : null;
    }
    const [, yy, mo, dd, hh, mi] = m.map(Number);
    const srcOff = (fallbackSourceOffsetMin !== null && fallbackSourceOffsetMin !== undefined && Number.isFinite(Number(fallbackSourceOffsetMin)))
      ? Number(fallbackSourceOffsetMin)
      : getBrowserOffsetMin();
    return Date.UTC(yy, mo - 1, dd, hh, mi) - srcOff * 60000;
  }

  function formatInOffset(utcMs, targetOffsetMin) {
    if (!Number.isFinite(utcMs)) return null;
    const off = (targetOffsetMin !== null && targetOffsetMin !== undefined && Number.isFinite(Number(targetOffsetMin)))
      ? Number(targetOffsetMin)
      : getBrowserOffsetMin();
    const shifted = new Date(utcMs + off * 60000);
    const yy = shifted.getUTCFullYear();
    const mo = shifted.getUTCMonth() + 1;
    const dd = shifted.getUTCDate();
    const hh = shifted.getUTCHours();
    const mi = shifted.getUTCMinutes();
    const months = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
    return {
      dateIso: `${yy}-${String(mo).padStart(2, '0')}-${String(dd).padStart(2, '0')}`,
      time: `${String(hh).padStart(2, '0')}:${String(mi).padStart(2, '0')}`,
      shortDate: `${dd} ${months[mo - 1]}`,
      offsetMin: off,
      label: formatShortLabel(off)
    };
  }

  function convertLessonTime(rawIso, sourceOffsetMin, targetOffsetMin) {
    const utcMs = parseToUtcMs(rawIso, sourceOffsetMin);
    if (utcMs === null) return null;
    const src = formatInOffset(utcMs, sourceOffsetMin);
    const dst = formatInOffset(utcMs, targetOffsetMin);
    if (!src || !dst) return null;

    // Вычисляем разницу календарных дней (чтобы показать +1 дн. / -1 дн.)
    const srcDay = Date.UTC(...src.dateIso.split('-').map((v, i) => i === 1 ? Number(v) - 1 : Number(v)));
    const dstDay = Date.UTC(...dst.dateIso.split('-').map((v, i) => i === 1 ? Number(v) - 1 : Number(v)));
    const dayDiff = Math.round((dstDay - srcDay) / 86400000);
    return {
      utcMs,
      source: src,
      target: dst,
      dayDiff,
      sameTime: src.time === dst.time && dayDiff === 0
    };
  }

  function buildSelectOptionsHtml(selectedOffset, includeAutoOption) {
    const parts = [];
    if (includeAutoOption) {
      const sel = (selectedOffset === null || selectedOffset === undefined || selectedOffset === '') ? ' selected' : '';
      const autoLbl = formatShortLabel(getBrowserOffsetMin());
      parts.push(`<option value=""${sel}>Авто (браузер: ${autoLbl})</option>`);
    }
    RUSSIA_TIMEZONES.forEach(z => {
      const sel = (selectedOffset !== null && selectedOffset !== undefined && selectedOffset !== '' && Number(selectedOffset) === z.offset) ? ' selected' : '';
      parts.push(`<option value="${z.offset}"${sel}>${z.label}</option>`);
    });
    return parts.join('');
  }

  function attachOffsetToLocalIso(localIso, offsetMin) {
    const s = String(localIso || '').trim();
    if (!s) return s;
    if (/(Z|[+-]\d{2}:\d{2})$/i.test(s)) return s;
    return s.slice(0, 16) + formatIsoOffset(offsetMin);
  }

  return {
    RUSSIA_TIMEZONES,
    getBrowserOffsetMin,
    formatShortLabel,
    formatIsoOffset,
    parseToUtcMs,
    formatInOffset,
    convertLessonTime,
    buildSelectOptionsHtml,
    attachOffsetToLocalIso
  };
}));
