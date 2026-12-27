/**
 * homework_extras.js
 * Независимое расширение для страницы homework.html:
 * 1) Выдвижной canvas-черновик для каждой задачи (мышь, стилус, тач, sessionStorage).
 * 2) Прикрепление до 2 фото тетради к любому заданию (клиентское сжатие в WebP ≤ 1280px).
 * 3) Превью фото с лайтбоксом для ученика и учителя, быстрые кнопки оценки 0/1/2 для учителя.
 */
(function () {
  'use strict';

  const MAX_PHOTOS_PER_TASK = 2;
  const MAX_IMAGE_WIDTH = 1280;
  const params = new URLSearchParams(window.location.search);
  const homeworkId = Number(params.get('id') || 0);
  const studentIdParam = Number(params.get('student_id') || params.get('studentId') || 0);
  const isTeacherMode = params.get('view') === 'teacher' || params.get('mode') === 'grade';

  let submissionId = 0;
  let attachmentsMap = {};
  let manualScoresMap = {};
  let isReadOnlyStudent = false;

  function compressImageToWebP(file) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (w > MAX_IMAGE_WIDTH) {
          h = Math.round((h * MAX_IMAGE_WIDTH) / w);
          w = MAX_IMAGE_WIDTH;
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob(
          (blob) => {
            if (!blob) reject(new Error('Не удалось сжать изображение'));
            else resolve(blob);
          },
          'image/webp',
          0.78
        );
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Файл не является корректным изображением'));
      };
      img.src = url;
    });
  }

  function ensureLightbox() {
    let lb = document.getElementById('hw-photo-lightbox');
    if (lb) return lb;
    lb = document.createElement('div');
    lb.id = 'hw-photo-lightbox';
    lb.style.cssText = 'position:fixed;inset:0;z-index:3000;background:rgba(15,23,42,0.88);display:none;align-items:center;justify-content:center;padding:20px;';
    lb.innerHTML = `
      <button type="button" id="hw-lb-close" aria-label="Закрыть фото" style="position:absolute;top:16px;right:20px;background:#fff;color:#0f172a;border:none;border-radius:999px;width:40px;height:40px;font-size:22px;cursor:pointer;font-weight:700;">×</button>
      <img id="hw-lb-img" alt="Фото решения" style="max-width:95vw;max-height:90vh;border-radius:10px;box-shadow:0 20px 60px rgba(0,0,0,0.5);background:#fff;" />
    `;
    document.body.appendChild(lb);
    lb.addEventListener('click', (e) => {
      if (e.target === lb || e.target.id === 'hw-lb-close') lb.style.display = 'none';
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && lb.style.display === 'flex') lb.style.display = 'none';
    });
    return lb;
  }

  function openLightbox(src) {
    const lb = ensureLightbox();
    lb.querySelector('#hw-lb-img').src = src;
    lb.style.display = 'flex';
  }

  function buildScratchpad(taskIdx) {
    const key = `hw_scratch_${homeworkId}_${taskIdx}`;
    const wrap = document.createElement('div');
    wrap.className = 'hw-scratchpad-wrap';
    wrap.style.cssText = 'display:none;margin-top:10px;border:1px solid #cbd5e1;border-radius:12px;background:#ffffff;padding:10px;';
    wrap.innerHTML = `
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px;font-size:12px;color:#334155;">
        <strong>Черновик:</strong>
        <button type="button" data-color="#1e293b" style="width:22px;height:22px;border-radius:50%;background:#1e293b;border:2px solid #94a3b8;cursor:pointer;" title="Тёмный"></button>
        <button type="button" data-color="#2563eb" style="width:22px;height:22px;border-radius:50%;background:#2563eb;border:2px solid transparent;cursor:pointer;" title="Синий"></button>
        <button type="button" data-color="#b7464e" style="width:22px;height:22px;border-radius:50%;background:#b7464e;border:2px solid transparent;cursor:pointer;" title="Красный"></button>
        <button type="button" data-tool="eraser" style="padding:3px 9px;border-radius:6px;border:1px solid #cbd5e1;background:#f8fafc;color:#1e293b;cursor:pointer;">Ластик</button>
        <button type="button" data-tool="clear" style="padding:3px 9px;border-radius:6px;border:1px solid #cbd5e1;background:#fef2f2;color:#b7464e;cursor:pointer;margin-left:auto;">Очистить</button>
      </div>
      <canvas width="760" height="260" style="width:100%;height:240px;display:block;border:1px dashed #cbd5e1;border-radius:8px;background:#ffffff;touch-action:none;cursor:crosshair;"></canvas>
    `;

    const canvas = wrap.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    let color = '#1e293b';
    let lineWidth = 2.4;
    let drawing = false;
    let lastPt = null;

    const saved = sessionStorage.getItem(key);
    if (saved) {
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0);
      img.src = saved;
    }

    function getPt(e) {
      const r = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - r.left) / r.width) * canvas.width,
        y: ((e.clientY - r.top) / r.height) * canvas.height
      };
    }

    canvas.addEventListener('pointerdown', (e) => {
      drawing = true;
      lastPt = getPt(e);
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!drawing || !lastPt) return;
      const pt = getPt(e);
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(lastPt.x, lastPt.y);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
      lastPt = pt;
    });
    const endDraw = () => {
      if (!drawing) return;
      drawing = false;
      lastPt = null;
      try { sessionStorage.setItem(key, canvas.toDataURL('image/png')); } catch (err) {}
    };
    canvas.addEventListener('pointerup', endDraw);
    canvas.addEventListener('pointercancel', endDraw);

    wrap.querySelectorAll('button[data-color]').forEach(btn => {
      btn.addEventListener('click', () => {
        color = btn.dataset.color;
        lineWidth = 2.4;
        wrap.querySelectorAll('button[data-color]').forEach(b => b.style.borderColor = 'transparent');
        btn.style.borderColor = '#0f172a';
      });
    });
    wrap.querySelector('button[data-tool="eraser"]').addEventListener('click', () => {
      color = '#ffffff';
      lineWidth = 18;
    });
    wrap.querySelector('button[data-tool="clear"]').addEventListener('click', () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      sessionStorage.removeItem(key);
    });

    return wrap;
  }

  function renderThumbs(container, taskIdx) {
    const list = attachmentsMap[String(taskIdx)] || [];
    container.innerHTML = '';
    list.forEach(item => {
      const url = `/api/submissions/${submissionId}/attachment/${encodeURIComponent(item.filename)}`;
      const pill = document.createElement('div');
      pill.style.cssText = 'position:relative;display:inline-flex;align-items:center;border:1px solid #cbd5e1;border-radius:8px;overflow:hidden;background:#fff;';
      pill.innerHTML = `<img src="${url}" alt="Фото решения" style="width:76px;height:56px;object-fit:cover;cursor:zoom-in;display:block;">`;
      pill.querySelector('img').addEventListener('click', () => openLightbox(url));
      if (!isTeacherMode && !isReadOnlyStudent) {
        const del = document.createElement('button');
        del.type = 'button';
        del.textContent = '×';
        del.title = 'Удалить фото';
        del.style.cssText = 'position:absolute;top:2px;right:2px;width:20px;height:20px;border-radius:50%;border:none;background:rgba(183,70,78,0.92);color:#fff;font-size:13px;line-height:1;cursor:pointer;';
        del.addEventListener('click', async () => {
          const res = await fetch(`/api/student/homeworks/${homeworkId}/attachment`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ taskIndex: String(taskIdx), filename: item.filename })
          });
          const data = await res.json().catch(() => ({}));
          if (res.ok && data.success) {
            attachmentsMap = data.attachments || attachmentsMap;
            renderThumbs(container, taskIdx);
          }
        });
        pill.appendChild(del);
      }
      container.appendChild(pill);
    });
  }

  function enhanceCard(card, taskIdx) {
    if (card.dataset.hwExtrasMounted === '1') return;
    card.dataset.hwExtrasMounted = '1';

    const bar = document.createElement('div');
    bar.style.cssText = 'margin-top:12px;padding-top:10px;border-top:1px dashed rgba(148,163,184,0.35);display:flex;flex-direction:column;gap:8px;';

    const controls = document.createElement('div');
    controls.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;';

    const scratchBtn = document.createElement('button');
    scratchBtn.type = 'button';
    scratchBtn.className = 'nav-btn';
    scratchBtn.style.cssText = 'font-size:12px;padding:5px 11px;min-height:32px;cursor:pointer;';
    scratchBtn.textContent = '✏️ Черновик';
    const scratchpad = buildScratchpad(taskIdx);
    scratchBtn.addEventListener('click', () => {
      scratchpad.style.display = scratchpad.style.display === 'none' ? 'block' : 'none';
    });
    controls.appendChild(scratchBtn);

    const thumbs = document.createElement('div');
    thumbs.className = 'hw-thumbs-row';
    thumbs.dataset.taskIdx = String(taskIdx);
    thumbs.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;';

    if (!isTeacherMode && homeworkId > 0) {
      const uploadLabel = document.createElement('label');
      uploadLabel.className = 'nav-btn';
      uploadLabel.style.cssText = 'font-size:12px;padding:5px 11px;min-height:32px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;';
      uploadLabel.innerHTML = '📷 Фото решения <input type="file" accept="image/*" style="display:none;">';
      const fileInput = uploadLabel.querySelector('input');
      const statusSpan = document.createElement('span');
      statusSpan.style.cssText = 'font-size:12px;color:#64748b;';

      fileInput.addEventListener('change', async () => {
        const file = fileInput.files && fileInput.files[0];
        fileInput.value = '';
        if (!file) return;
        const existing = attachmentsMap[String(taskIdx)] || [];
        if (existing.length >= MAX_PHOTOS_PER_TASK) {
          statusSpan.textContent = `Максимум ${MAX_PHOTOS_PER_TASK} фото на задачу`;
          return;
        }
        statusSpan.textContent = 'Сжимаем и загружаем...';
        try {
          const webpBlob = await compressImageToWebP(file);
          const fd = new FormData();
          fd.append('taskIndex', String(taskIdx));
          fd.append('photo', webpBlob, 'solution.webp');
          const res = await fetch(`/api/student/homeworks/${homeworkId}/upload-photo`, {
            method: 'POST',
            credentials: 'same-origin',
            body: fd
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !data.success) {
            statusSpan.textContent = data.error || 'Не удалось загрузить';
          } else {
            submissionId = data.submissionId || submissionId;
            attachmentsMap = data.attachments || attachmentsMap;
            renderThumbs(thumbs, taskIdx);
            statusSpan.textContent = `Загружено (${(webpBlob.size / 1024).toFixed(0)} КБ)`;
          }
        } catch (err) {
          statusSpan.textContent = err.message || 'Ошибка загрузки';
        }
      });

      controls.appendChild(uploadLabel);
      controls.appendChild(statusSpan);
    }

    if (isTeacherMode) {
      const gradeWrap = document.createElement('div');
      gradeWrap.style.cssText = 'display:inline-flex;gap:4px;align-items:center;margin-left:auto;font-size:12px;';
      gradeWrap.innerHTML = '<span style="color:#64748b;margin-right:2px;">Балл:</span>';
      [0, 1, 2].forEach(pts => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = String(pts);
        b.dataset.pts = String(pts);
        b.style.cssText = 'min-width:28px;height:28px;border-radius:6px;border:1px solid #cbd5e1;background:#f8fafc;color:#1e293b;font-weight:700;cursor:pointer;';
        b.addEventListener('click', () => {
          manualScoresMap[String(taskIdx)] = pts;
          window.__hwManualScores = manualScoresMap;
          gradeWrap.querySelectorAll('button').forEach(x => {
            const active = x === b;
            x.style.background = active ? '#263f61' : '#f8fafc';
            x.style.color = active ? '#ffffff' : '#1e293b';
            x.style.borderColor = active ? '#263f61' : '#cbd5e1';
          });
          const scoreInput = document.getElementById('grade-score-input');
          if (scoreInput) {
            const sum = Object.values(manualScoresMap).reduce((a, v) => a + Number(v || 0), 0);
            scoreInput.value = String(sum);
          }
        });
        gradeWrap.appendChild(b);
      });
      controls.appendChild(gradeWrap);
    }

    bar.appendChild(controls);
    bar.appendChild(thumbs);
    bar.appendChild(scratchpad);
    card.appendChild(bar);

    if (submissionId) renderThumbs(thumbs, taskIdx);
  }

  async function loadInitialAttachments() {
    if (!homeworkId) return;
    try {
      const qs = isTeacherMode && studentIdParam ? `?student_id=${studentIdParam}` : '';
      const res = await fetch(`/api/student/homeworks/${homeworkId}/attachments${qs}`, { credentials: 'same-origin' });
      if (!res.ok) return;
      const data = await res.json().catch(() => ({}));
      if (data && data.success) {
        submissionId = data.submissionId || 0;
        attachmentsMap = data.attachments || {};
        manualScoresMap = data.manualScores || {};
        window.__hwManualScores = manualScoresMap;
        isReadOnlyStudent = data.status === 'checked';
        document.querySelectorAll('.hw-thumbs-row').forEach(el => {
          if (submissionId) renderThumbs(el, el.dataset.taskIdx);
        });
      }
    } catch (e) {}
  }

  function scanCards() {
    const cards = document.querySelectorAll('#hw-tasks-container .task-card, #tasks-list .task-card, .hw-task-card');
    cards.forEach((card, idx) => {
      const tIdx = card.dataset.taskIndex !== undefined ? card.dataset.taskIndex : idx;
      enhanceCard(card, tIdx);
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    loadInitialAttachments();
    scanCards();
    if (typeof MutationObserver === 'function') {
      const obs = new MutationObserver(() => scanCards());
      obs.observe(document.body, { childList: true, subtree: true });
    }
  });
})();
