/**
 * ============================================================================
 * МЕТОДИЧЕСКИЙ ПЛАН И УЧЁТ ПРОВЕДЁННЫХ ЗАНЯТИЙ
 * ============================================================================
 * Полнофункциональный конструктор и журнал методического плана:
 * - Список тем с разбивкой по часам и подсветкой 2-й части
 * - Примерное количество занятий за год с автоматическим подсчётом итога
 * - Расписание по месяцам с темами уроков, отметками повторения и таблицей учёта проведения [x]
 * - Печать и экспорт в PDF в точности по стандарту методического плана
 * - Поддержка режимов учителя (редактирование, отметка проведения) и ученика (просмотр прогресса)
 */

(function () {
    'use strict';

    // Состояние текущего модуля
    let currentPlan = null;
    let availablePlans = [];
    let isTeacherUser = false;
    let currentUser = null;
    let isEditing = false;
    let currentActiveStudentId = null;
    let currentActiveStudentName = null;
    let currentActiveStudentGrade = null;

    function shouldShowExamParts(plan) {
        const rawGrade = (plan && plan.studentSchoolGrade != null && String(plan.studentSchoolGrade).trim() !== '')
            ? String(plan.studentSchoolGrade).trim()
            : (currentActiveStudentGrade || '');
        if (!rawGrade) return false;
        const num = parseInt(rawGrade, 10);
        if (isNaN(num)) return false;
        return num >= 9;
    }

    // Месяцы учебного года по умолчанию
    const ACADEMIC_MONTHS = [
        'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
        'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь'
    ];

    // Шаблон по умолчанию (ОГЭ Математика)
    let defaultTemplateCache = null;

    // Внедрение стилей
    function injectStyles() {
        if (document.getElementById('methodical-plan-styles')) return;

        const style = document.createElement('style');
        style.id = 'methodical-plan-styles';
        style.textContent = `
            /* --- METHODICAL PLAN STYLES --- */
            .plan-dialog {
                margin: auto !important;
                position: fixed !important;
                inset: 0 !important;
                width: 96vw;
                max-width: 1440px;
                max-height: 92vh;
                background: var(--surface-card, var(--bg-card, #161a23));
                color: var(--ink, #f1f5f9);
                border: 1px solid var(--line, rgba(255,255,255,0.12));
                border-radius: 16px;
                padding: 0;
                box-shadow: 0 25px 60px rgba(0,0,0,0.6);
                overflow: hidden;
                z-index: 1000;
            }
            .plan-dialog::backdrop {
                background: rgba(0, 0, 0, 0.78);
                backdrop-filter: blur(8px);
            }
            .plan-modal-wrap {
                display: flex;
                flex-direction: column;
                max-height: 92vh;
            }
            .plan-modal-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 16px 24px;
                background: rgba(255,255,255,0.02);
                border-bottom: 1px solid var(--line, rgba(255,255,255,0.08));
                position: sticky;
                top: 0;
                z-index: 10;
            }
            .plan-modal-body {
                padding: 24px;
                overflow-y: auto;
                flex: 1;
            }
            .plan-modal-footer {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 14px 24px;
                background: rgba(255,255,255,0.02);
                border-top: 1px solid var(--line, rgba(255,255,255,0.08));
            }
            .plan-hero-card {
                background: rgba(255,255,255,0.03);
                border: 1px solid var(--line, rgba(255,255,255,0.08));
                border-radius: 12px;
                padding: 18px 20px;
                margin-bottom: 20px;
            }
            .plan-title-input {
                font-family: var(--f-display, inherit);
                font-size: 1.4rem;
                font-weight: 800;
                width: 100%;
                background: transparent;
                border: 1px dashed transparent;
                border-radius: 6px;
                color: var(--ink, inherit);
                padding: 4px 8px;
                margin-bottom: 6px;
                transition: border-color 0.2s, background 0.2s;
            }
            .plan-title-input:hover, .plan-title-input:focus {
                border-color: var(--accent, #6366f1);
                background: rgba(255,255,255,0.04);
                outline: none;
            }
            .plan-tags-row {
                display: flex;
                gap: 8px;
                margin-bottom: 12px;
                flex-wrap: wrap;
            }
            .plan-tag-badge {
                font-size: 0.78rem;
                font-weight: 600;
                color: var(--accent, #818cf8);
                background: rgba(99, 102, 241, 0.12);
                padding: 3px 10px;
                border-radius: 9999px;
            }
            .plan-meta-grid {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
                gap: 12px;
                margin-top: 12px;
            }
            .plan-kpi-banner {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
                gap: 12px;
                margin-bottom: 24px;
            }
            .plan-kpi-card {
                background: rgba(255,255,255,0.03);
                border: 1px solid var(--line, rgba(255,255,255,0.08));
                border-radius: 10px;
                padding: 12px 16px;
                text-align: center;
            }
            .plan-kpi-val {
                font-family: var(--f-display, inherit);
                font-size: 1.5rem;
                font-weight: 800;
            }
            .plan-kpi-lbl {
                font-size: 0.78rem;
                color: var(--muted, #94a3b8);
                text-transform: uppercase;
                letter-spacing: 0.05em;
                margin-top: 2px;
            }
            /* Section Boxes */
            .plan-section {
                background: rgba(255,255,255,0.02);
                border: 1px solid var(--line, rgba(255,255,255,0.08));
                border-radius: 12px;
                padding: 18px 20px;
                margin-bottom: 24px;
            }
            .plan-section-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                margin-bottom: 14px;
                flex-wrap: wrap;
                gap: 8px;
            }
            .plan-section-title {
                font-family: var(--f-display, inherit);
                font-size: 1.1rem;
                font-weight: 700;
            }
            /* Topics List */
            .topic-item-row {
                display: flex;
                align-items: center;
                flex-wrap: wrap;
                gap: 8px 10px;
                padding: 8px 10px;
                border-radius: 8px;
                margin-bottom: 6px;
                background: rgba(255,255,255,0.02);
                border: 1px solid rgba(255,255,255,0.04);
                transition: background 0.15s;
            }
            .topic-item-row.part2-highlight {
                background: rgba(168, 85, 247, 0.15) !important;
                border-color: rgba(168, 85, 247, 0.35) !important;
            }
            .topic-item-row.topic-done {
                border-color: rgba(16, 185, 129, 0.35);
                background: rgba(16, 185, 129, 0.04);
            }
            .topic-item-row.topic-done .topic-title-input,
            .topic-item-row.topic-done .topic-title-text {
                text-decoration: line-through;
                color: var(--muted, #94a3b8);
            }
            .topic-done-checkbox {
                width: 17px;
                height: 17px;
                flex-shrink: 0;
                cursor: pointer;
                accent-color: #10b981;
                margin: 0;
            }
            .topic-review-controls {
                display: none;
                align-items: center;
                flex-wrap: wrap;
                gap: 6px;
                width: 100%;
                padding-left: 52px;
                margin-top: 2px;
            }
            .topic-item-row.topic-done .topic-review-controls {
                display: flex;
            }
            .topic-date-label {
                font-size: 0.75rem;
                color: var(--muted, #94a3b8);
                display: inline-flex;
                align-items: center;
                gap: 5px;
            }
            .topic-date-input {
                background: rgba(255,255,255,0.05);
                border: 1px solid var(--line, rgba(255,255,255,0.16));
                border-radius: 6px;
                color: var(--ink, #f1f5f9);
                font-size: 0.76rem;
                padding: 2px 6px;
                font-family: inherit;
            }
            .topic-date-input:focus {
                outline: none;
                border-color: #10b981;
            }
            .topic-review-pill {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                font-size: 0.74rem;
                font-weight: 600;
                padding: 3px 9px;
                border-radius: 9999px;
                border: 1px solid var(--line, rgba(255,255,255,0.16));
                background: rgba(255,255,255,0.04);
                color: var(--muted, #94a3b8);
                cursor: pointer;
                user-select: none;
                transition: all 0.15s ease;
            }
            .topic-review-pill:hover:not(:disabled) {
                border-color: rgba(16, 185, 129, 0.55);
                color: var(--ink, #fff);
            }
            .topic-review-pill:disabled {
                cursor: default;
                opacity: 0.9;
            }
            .topic-review-pill.is-due {
                background: rgba(245, 158, 11, 0.16);
                border-color: rgba(245, 158, 11, 0.55);
                color: #fbbf24;
            }
            .topic-review-pill.is-soon {
                background: rgba(59, 130, 246, 0.14);
                border-color: rgba(59, 130, 246, 0.42);
                color: #60a5fa;
            }
            .topic-review-pill.is-done {
                background: rgba(16, 185, 129, 0.18);
                border-color: rgba(16, 185, 129, 0.5);
                color: #34d399;
            }
            .plan-reviews-banner {
                background: linear-gradient(135deg, rgba(245, 158, 11, 0.08), rgba(16, 185, 129, 0.06));
                border: 1px solid rgba(245, 158, 11, 0.32);
                border-radius: 12px;
                padding: 14px 16px;
                margin-bottom: 18px;
            }
            .plan-reviews-banner.all-clear {
                background: rgba(16, 185, 129, 0.06);
                border-color: rgba(16, 185, 129, 0.28);
            }
            .plan-reviews-item {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                flex-wrap: wrap;
                padding: 8px 10px;
                border-radius: 8px;
                background: rgba(0, 0, 0, 0.18);
                border: 1px solid var(--line, rgba(255,255,255,0.08));
                margin-top: 6px;
            }
            .topic-idx {
                font-weight: 700;
                font-size: 0.85rem;
                color: var(--muted, #94a3b8);
                width: 24px;
                flex-shrink: 0;
            }
            .topic-title-input {
                flex: 1;
                background: transparent;
                border: 1px solid transparent;
                color: var(--ink, inherit);
                padding: 4px 6px;
                border-radius: 4px;
                font-size: 0.9rem;
            }
            .topic-title-input:hover, .topic-title-input:focus {
                background: rgba(255,255,255,0.05);
                border-color: var(--line, rgba(255,255,255,0.15));
                outline: none;
            }
            .topic-hours-input {
                width: 110px;
                background: transparent;
                border: 1px solid transparent;
                color: var(--muted, #94a3b8);
                font-size: 0.82rem;
                text-align: right;
                padding: 4px 6px;
                border-radius: 4px;
            }
            .topic-hours-input:hover, .topic-hours-input:focus {
                background: rgba(255,255,255,0.05);
                border-color: var(--line, rgba(255,255,255,0.15));
                outline: none;
            }
            .topic-part-toggle {
                font-size: 0.75rem;
                padding: 3px 8px;
                border-radius: 4px;
                cursor: pointer;
                user-select: none;
                border: 1px solid rgba(255,255,255,0.15);
                background: transparent;
                color: var(--muted, #94a3b8);
            }
            .topic-part-toggle.active {
                background: #8b5cf6;
                color: #ffffff;
                border-color: #8b5cf6;
                font-weight: 700;
            }
            /* Monthly Grid */
            .month-counts-grid {
                display: grid;
                grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
                gap: 10px;
                margin-bottom: 14px;
            }
            .month-count-box {
                background: rgba(255,255,255,0.02);
                border: 1px solid var(--line, rgba(255,255,255,0.08));
                border-radius: 8px;
                padding: 10px;
                text-align: center;
            }
            .month-count-name {
                font-size: 0.8rem;
                font-weight: 600;
                color: var(--muted, #94a3b8);
                margin-bottom: 4px;
            }
            .month-count-input {
                width: 60px;
                text-align: center;
                font-family: var(--f-display, inherit);
                font-size: 1.15rem;
                font-weight: 700;
                background: rgba(255,255,255,0.04);
                border: 1px solid var(--line, rgba(255,255,255,0.15));
                border-radius: 6px;
                color: var(--ink, inherit);
                padding: 3px 0;
            }
            .month-total-banner {
                background: linear-gradient(90deg, rgba(16, 185, 129, 0.12), rgba(99, 102, 241, 0.12));
                border: 1px solid rgba(16, 185, 129, 0.3);
                border-radius: 8px;
                padding: 12px 18px;
                display: flex;
                align-items: center;
                justify-content: space-between;
                font-size: 1rem;
            }
            /* Monthly Lessons Timeline & Tracking Table */
            .month-block {
                background: rgba(255,255,255,0.015);
                border: 1px solid var(--line, rgba(255,255,255,0.06));
                border-radius: 10px;
                padding: 16px;
                margin-bottom: 16px;
            }
            .month-block-title {
                font-size: 1.05rem;
                font-weight: 700;
                margin-bottom: 12px;
                display: flex;
                align-items: center;
                justify-content: space-between;
            }
            .lesson-input-row {
                display: flex;
                align-items: center;
                gap: 8px;
                margin-bottom: 8px;
            }
            .lesson-idx-badge {
                font-family: var(--f-mono, monospace);
                font-size: 0.78rem;
                font-weight: 700;
                color: var(--muted, #94a3b8);
                width: 24px;
                text-align: right;
                flex-shrink: 0;
            }
            .lesson-title-input {
                flex: 1;
                background: rgba(255,255,255,0.03);
                border: 1px solid var(--line, rgba(255,255,255,0.08));
                border-radius: 6px;
                color: var(--ink, inherit);
                padding: 6px 10px;
                font-size: 0.88rem;
            }
            .lesson-title-input:focus {
                border-color: var(--accent, #6366f1);
                outline: none;
            }
            .lesson-review-tag {
                background: rgba(59, 130, 246, 0.18);
                color: #60a5fa;
                border: 1px solid rgba(59, 130, 246, 0.35);
                font-size: 0.75rem;
                font-weight: 600;
                padding: 2px 8px;
                border-radius: 4px;
            }
            .lesson-missed-tag {
                background: rgba(239, 68, 68, 0.18);
                color: #f87171;
                border: 1px solid rgba(239, 68, 68, 0.38);
                font-size: 0.75rem;
                font-weight: 600;
                padding: 2px 8px;
                border-radius: 4px;
                flex-shrink: 0;
            }
            .plan-drag-handle {
                cursor: grab;
                color: var(--muted, #94a3b8);
                font-size: 0.95rem;
                line-height: 1;
                padding: 4px 5px;
                border-radius: 5px;
                user-select: none;
                flex-shrink: 0;
                opacity: 0.55;
                transition: opacity 0.15s, background 0.15s, color 0.15s;
            }
            .plan-drag-handle:hover {
                opacity: 1;
                background: rgba(255,255,255,0.08);
                color: var(--ink, inherit);
            }
            .plan-drag-handle:active {
                cursor: grabbing;
            }
            [data-theme="light"] .plan-drag-handle:hover {
                background: rgba(15,23,42,0.08);
            }
            .topic-item-row.is-dragging,
            .lesson-input-row.is-dragging {
                opacity: 0.45;
            }
            .topic-item-row.drag-over-top,
            .lesson-input-row.drag-over-top {
                box-shadow: inset 0 2px 0 0 var(--accent, #6366f1);
            }
            .topic-item-row.drag-over-bottom,
            .lesson-input-row.drag-over-bottom {
                box-shadow: inset 0 -2px 0 0 var(--accent, #6366f1);
            }
            [data-theme="light"] .lesson-missed-tag {
                background: rgba(220, 38, 38, 0.12);
                color: #dc2626;
                border-color: rgba(220, 38, 38, 0.32);
            }
            /* Table of Conducted Lessons [x] */
            .conducted-tracking-table {
                width: 100%;
                border-collapse: collapse;
                margin-top: 10px;
                background: rgba(255,255,255,0.02);
                border: 1px solid var(--line, rgba(255,255,255,0.12));
                border-radius: 6px;
                overflow: hidden;
            }
            .conducted-tracking-table th,
            .conducted-tracking-table td {
                border: 1px solid var(--line, rgba(255,255,255,0.08));
                text-align: center;
                padding: 8px 4px;
                font-size: 0.82rem;
            }
            .conducted-tracking-table th {
                background: rgba(255,255,255,0.04);
                font-weight: 700;
                color: var(--muted, #94a3b8);
            }
            .lesson-checkbox-btn {
                width: 28px;
                height: 28px;
                border-radius: 6px;
                border: 1.5px solid var(--line, rgba(255,255,255,0.2));
                background: rgba(255,255,255,0.04);
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                font-size: 0.95rem;
                font-weight: 800;
                transition: all 0.15s;
                user-select: none;
            }
            .lesson-checkbox-btn:hover {
                border-color: #10b981;
                transform: scale(1.05);
            }
            .lesson-checkbox-btn.checked {
                background: #10b981;
                border-color: #10b981;
                color: #ffffff;
            }
            .lesson-checkbox-btn.missed {
                background: rgba(239, 68, 68, 0.14);
                border-color: #ef4444;
                color: #ef4444;
            }
            .lesson-checkbox-btn.missed:hover {
                border-color: #dc2626;
            }
            .lesson-checkbox-btn.missed.checked {
                background: #ef4444;
                border-color: #ef4444;
                color: #ffffff;
            }
            /* Mobile Responsive Styles */
            @media (max-width: 768px) {
                .plan-dialog {
                    width: 96vw !important;
                    max-width: 96vw !important;
                    max-height: 94vh !important;
                }
                .plan-modal-header {
                    flex-direction: column !important;
                    align-items: stretch !important;
                    gap: 12px !important;
                    padding: 12px 14px !important;
                }
                .plan-modal-header > div:first-child {
                    justify-content: space-between !important;
                }
                .plan-modal-header .no-print {
                    display: flex !important;
                    flex-wrap: wrap !important;
                    align-items: center !important;
                    gap: 6px !important;
                }
                .plan-modal-header .no-print select {
                    flex: 1 1 100% !important;
                    max-width: 100% !important;
                }
                .plan-modal-body {
                    padding: 14px 10px !important;
                }
                .topic-item-row {
                    flex-wrap: wrap !important;
                    gap: 6px 8px !important;
                    padding: 8px 10px !important;
                }
                .topic-title-input {
                    flex: 1 1 calc(100% - 34px) !important;
                    min-width: 0 !important;
                }
                .topic-hours-input {
                    width: 85px !important;
                    text-align: left !important;
                    font-size: 0.8rem !important;
                }
                .topic-part-toggle {
                    font-size: 0.72rem !important;
                    padding: 3px 6px !important;
                    white-space: nowrap !important;
                }
                .btn-delete-topic {
                    margin-left: auto !important;
                }
                .conducted-tracking-table {
                    min-width: 480px !important;
                }
                .month-block-title {
                    flex-direction: column !important;
                    align-items: flex-start !important;
                    gap: 4px !important;
                }
                .month-total-banner {
                    flex-direction: column !important;
                    align-items: flex-start !important;
                    gap: 8px !important;
                }
                .month-counts-grid {
                    grid-template-columns: repeat(3, 1fr) !important;
                    gap: 6px !important;
                }
                .plan-kpi-banner {
                    grid-template-columns: 1fr 1fr !important;
                    gap: 8px !important;
                }
                .plan-meta-grid {
                    grid-template-columns: 1fr !important;
                }
            }

            /* Print View Styles */
            @media print {
                body.printing-methodical-plan,
                html:has(body.printing-methodical-plan) {
                    height: auto !important;
                    min-height: 0 !important;
                    overflow: visible !important;
                    margin: 0 !important;
                    padding: 0 !important;
                    background: #ffffff !important;
                }
                body.printing-methodical-plan > *:not(#modal-methodical-plan) {
                    display: none !important;
                }
                #modal-methodical-plan,
                #modal-methodical-plan * {
                    visibility: visible !important;
                }
                body.printing-methodical-plan #modal-methodical-plan,
                #modal-methodical-plan[open] {
                    display: block !important;
                    position: static !important;
                    inset: auto !important;
                    left: auto !important;
                    top: auto !important;
                    width: 100% !important;
                    max-width: 100% !important;
                    height: auto !important;
                    max-height: none !important;
                    margin: 0 !important;
                    padding: 0 !important;
                    overflow: visible !important;
                    box-shadow: none !important;
                    border: none !important;
                    background: #ffffff !important;
                    color: #000000 !important;
                }
                #modal-methodical-plan::backdrop {
                    display: none !important;
                }
                #modal-methodical-plan .plan-modal-wrap {
                    display: block !important;
                    height: auto !important;
                    max-height: none !important;
                    overflow: visible !important;
                }
                #modal-methodical-plan .plan-modal-header,
                #modal-methodical-plan .plan-modal-footer,
                #modal-methodical-plan .plan-draft-banner,
                #modal-methodical-plan .no-print {
                    display: none !important;
                }
                #modal-methodical-plan .plan-modal-body {
                    display: block !important;
                    flex: none !important;
                    height: auto !important;
                    max-height: none !important;
                    overflow: visible !important;
                    padding: 0 !important;
                }
                #modal-methodical-plan .plan-hero-card,
                #modal-methodical-plan .plan-kpi-banner,
                #modal-methodical-plan .topic-item-row,
                #modal-methodical-plan .month-block {
                    break-inside: avoid;
                    page-break-inside: avoid;
                }
                #modal-methodical-plan .topic-item-row.part2-highlight {
                    background-color: #e9d5ff !important;
                    -webkit-print-color-adjust: exact;
                    print-color-adjust: exact;
                }
                #modal-methodical-plan .conducted-tracking-table,
                #modal-methodical-plan .conducted-tracking-table th,
                #modal-methodical-plan .conducted-tracking-table td {
                    border: 1px solid #000000 !important;
                    color: #000000 !important;
                }
            }

            /* --- LIGHT THEME STYLES --- */
            [data-theme="light"] .plan-dialog,
            html[data-theme="light"] .plan-dialog,
            [data-theme="light"] #modal-methodical-plan {
                background: #ffffff !important;
                color: #0f172a !important;
                border: 1px solid rgba(15, 23, 42, 0.14) !important;
                box-shadow: 0 25px 60px rgba(15, 23, 42, 0.18) !important;
            }
            [data-theme="light"] .plan-dialog::backdrop,
            [data-theme="light"] #modal-methodical-plan::backdrop {
                background: rgba(15, 23, 42, 0.55) !important;
            }
            [data-theme="light"] .plan-modal-header {
                background: #f8fafc !important;
                border-bottom: 1px solid rgba(15, 23, 42, 0.1) !important;
            }
            [data-theme="light"] .plan-modal-header h3 {
                color: #0f172a !important;
            }
            [data-theme="light"] #plan-modal-sub {
                color: #64748b !important;
            }
            [data-theme="light"] .plan-modal-footer {
                background: #f8fafc !important;
                border-top: 1px solid rgba(15, 23, 42, 0.1) !important;
            }
            [data-theme="light"] .plan-hero-card {
                background: #f8fafc !important;
                border: 1px solid rgba(15, 23, 42, 0.12) !important;
            }
            [data-theme="light"] .plan-title-input {
                color: #0f172a !important;
            }
            [data-theme="light"] .plan-title-input:hover,
            [data-theme="light"] .plan-title-input:focus {
                background: #ffffff !important;
                border-color: #10b981 !important;
            }
            [data-theme="light"] .plan-kpi-card {
                background: #f8fafc !important;
                border: 1px solid rgba(15, 23, 42, 0.1) !important;
            }
            [data-theme="light"] .plan-kpi-lbl {
                color: #64748b !important;
            }
            [data-theme="light"] .plan-section {
                background: #ffffff !important;
                border: 1px solid rgba(15, 23, 42, 0.12) !important;
            }
            [data-theme="light"] .plan-section-title {
                color: #0f172a !important;
            }
            [data-theme="light"] .topic-item-row {
                background: #f8fafc !important;
                border: 1px solid rgba(15, 23, 42, 0.08) !important;
            }
            [data-theme="light"] .topic-item-row:hover {
                background: #f1f5f9 !important;
            }
            [data-theme="light"] .topic-item-row.part2-highlight {
                background: #faf5ff !important;
                border-color: #d8b4fe !important;
            }
            [data-theme="light"] .topic-item-row.topic-done {
                background: #f0fdf4 !important;
                border-color: #86efac !important;
            }
            [data-theme="light"] .topic-date-input {
                background: #ffffff !important;
                border-color: rgba(15, 23, 42, 0.18) !important;
                color: #0f172a !important;
            }
            [data-theme="light"] .topic-review-pill {
                background: #ffffff !important;
                border-color: rgba(15, 23, 42, 0.16) !important;
                color: #475569 !important;
            }
            [data-theme="light"] .topic-review-pill.is-due {
                background: #fef3c7 !important;
                border-color: #f59e0b !important;
                color: #b45309 !important;
            }
            [data-theme="light"] .topic-review-pill.is-soon {
                background: #eff6ff !important;
                border-color: #60a5fa !important;
                color: #1d4ed8 !important;
            }
            [data-theme="light"] .topic-review-pill.is-done {
                background: #dcfce7 !important;
                border-color: #10b981 !important;
                color: #047857 !important;
            }
            [data-theme="light"] .plan-reviews-banner {
                background: linear-gradient(135deg, #fffbeb, #f0fdf4) !important;
                border-color: #fbbf24 !important;
            }
            [data-theme="light"] .plan-reviews-banner.all-clear {
                background: #f0fdf4 !important;
                border-color: #86efac !important;
            }
            [data-theme="light"] .plan-reviews-item {
                background: #ffffff !important;
                border-color: rgba(15, 23, 42, 0.1) !important;
            }
            [data-theme="light"] .topic-title-input {
                color: #0f172a !important;
            }
            [data-theme="light"] .topic-title-input:hover,
            [data-theme="light"] .topic-title-input:focus {
                background: #ffffff !important;
                border-color: rgba(15, 23, 42, 0.25) !important;
            }
            [data-theme="light"] .topic-hours-input {
                color: #64748b !important;
            }
            [data-theme="light"] .topic-hours-input:hover,
            [data-theme="light"] .topic-hours-input:focus {
                background: #ffffff !important;
                border-color: rgba(15, 23, 42, 0.25) !important;
            }
            [data-theme="light"] .topic-part-toggle {
                border-color: rgba(15, 23, 42, 0.2) !important;
                color: #64748b !important;
            }
            [data-theme="light"] .topic-part-toggle.active {
                background: #8b5cf6 !important;
                color: #ffffff !important;
                border-color: #8b5cf6 !important;
            }
            [data-theme="light"] .month-counts-grid .month-count-box {
                background: #f8fafc !important;
                border: 1px solid rgba(15, 23, 42, 0.1) !important;
            }
            [data-theme="light"] .month-count-name {
                color: #64748b !important;
            }
            [data-theme="light"] .month-count-input {
                background: #ffffff !important;
                border: 1px solid rgba(15, 23, 42, 0.18) !important;
                color: #0f172a !important;
            }
            [data-theme="light"] .month-total-banner {
                background: linear-gradient(90deg, rgba(16, 185, 129, 0.1), rgba(99, 102, 241, 0.08)) !important;
                border-color: rgba(16, 185, 129, 0.3) !important;
                color: #0f172a !important;
            }
            [data-theme="light"] .month-block {
                background: #f8fafc !important;
                border: 1px solid rgba(15, 23, 42, 0.1) !important;
            }
            [data-theme="light"] .month-block-title {
                color: #0f172a !important;
            }
            [data-theme="light"] .lesson-title-input {
                background: #ffffff !important;
                border: 1px solid rgba(15, 23, 42, 0.14) !important;
                color: #0f172a !important;
            }
            [data-theme="light"] .lesson-title-input:focus {
                border-color: #10b981 !important;
            }
            [data-theme="light"] .conducted-tracking-table {
                background: #ffffff !important;
                border: 1px solid rgba(15, 23, 42, 0.12) !important;
            }
            [data-theme="light"] .conducted-tracking-table th {
                background: #f1f5f9 !important;
                color: #475569 !important;
                border: 1px solid rgba(15, 23, 42, 0.1) !important;
            }
            [data-theme="light"] .conducted-tracking-table td {
                background: #ffffff !important;
                border: 1px solid rgba(15, 23, 42, 0.08) !important;
                color: #0f172a !important;
            }
            [data-theme="light"] .lesson-checkbox-btn {
                background: #f1f5f9 !important;
                border-color: rgba(15, 23, 42, 0.2) !important;
                color: #64748b !important;
            }
            [data-theme="light"] .lesson-checkbox-btn:hover {
                border-color: #10b981 !important;
                background: #e2e8f0 !important;
            }
            [data-theme="light"] .lesson-checkbox-btn.checked {
                background: #10b981 !important;
                border-color: #10b981 !important;
                color: #ffffff !important;
            }
            [data-theme="light"] .lesson-checkbox-btn.missed {
                background: rgba(239, 68, 68, 0.12) !important;
                border-color: #ef4444 !important;
                color: #dc2626 !important;
            }
            [data-theme="light"] .lesson-checkbox-btn.missed.checked {
                background: #ef4444 !important;
                border-color: #ef4444 !important;
                color: #ffffff !important;
            }
            [data-theme="light"] .lesson-idx-badge {
                color: #64748b !important;
            }
            [data-theme="light"] .plan-dialog .form-input,
            [data-theme="light"] .plan-dialog .form-textarea,
            [data-theme="light"] .plan-dialog .form-select {
                background: #ffffff !important;
                color: #0f172a !important;
                border: 1px solid rgba(15, 23, 42, 0.16) !important;
            }
            [data-theme="light"] .plan-dialog .btn-secondary {
                background: #f1f5f9 !important;
                color: #0f172a !important;
                border: 1px solid rgba(15, 23, 42, 0.15) !important;
            }
            [data-theme="light"] .plan-dialog .btn-secondary:hover {
                background: #e2e8f0 !important;
            }
            [data-theme="light"] .plan-dialog .modal-close {
                background: #f1f5f9 !important;
                color: #0f172a !important;
                border: 1px solid rgba(15, 23, 42, 0.14) !important;
            }

            /* ATTACH METHODICAL PLAN MODAL */
            .attach-plan-dialog {
                max-width: 680px !important;
                width: 94vw !important;
            }
            .attach-plan-card {
                transition: all 0.16s ease;
            }
            .attach-plan-card:hover {
                border-color: var(--accent, #ea580c) !important;
                transform: translateY(-1px);
            }
            .attach-plan-card.selected {
                border-color: var(--accent, #ea580c) !important;
                box-shadow: 0 0 0 1px var(--accent, #ea580c);
            }
            [data-theme="light"] .attach-plan-dialog {
                background: #ffffff !important;
                border-color: rgba(15, 23, 42, 0.12) !important;
                color: #0f172a !important;
                box-shadow: 0 25px 60px rgba(15, 23, 42, 0.18) !important;
            }
            [data-theme="light"] .attach-plan-card {
                background: #f8fafc !important;
                border-color: rgba(15, 23, 42, 0.1) !important;
            }
            [data-theme="light"] .attach-plan-card:hover {
                background: #f1f5f9 !important;
                border-color: #ea580c !important;
            }
            [data-theme="light"] .attach-plan-card.selected {
                background: rgba(234, 88, 12, 0.08) !important;
                border-color: #ea580c !important;
            }
        `;
        document.head.appendChild(style);
    }

    // Получение текущего пользователя и роли
    async function fetchUserRole() {
        currentUser = null;
        isTeacherUser = window.location.pathname.includes('teacher') || !!document.querySelector('.teacher-dashboard');
        try {
            const res = await fetch('/api/auth/me', { cache: 'no-store' });
            if (res.ok) {
                const data = await res.json();
                if (data.loggedIn && data.user) {
                    currentUser = data.user;
                    if (data.user.role === 'teacher' || data.user.role === 'admin') {
                        isTeacherUser = true;
                    }
                }
            }
        } catch (e) {
            console.warn('[MethodicalPlan] Ошибка проверки роли:', e);
        }
    }

    // Получение шаблона
    async function getOgeMathTemplate() {
        if (defaultTemplateCache) return JSON.parse(JSON.stringify(defaultTemplateCache));
        try {
            const res = await fetch('/api/methodical-plans/template/oge-math');
            const data = await res.json();
            if (data.success && data.template) {
                defaultTemplateCache = data.template;
                return JSON.parse(JSON.stringify(data.template));
            }
        } catch (e) {
            console.error('[MethodicalPlan] Ошибка загрузки шаблона:', e);
        }
        return null;
    }

    // Создание модального окна в DOM
    function ensureModalExists() {
        if (document.getElementById('modal-methodical-plan')) return;

        const dialog = document.createElement('dialog');
        dialog.id = 'modal-methodical-plan';
        dialog.className = 'plan-dialog';
        dialog.innerHTML = `
            <div class="plan-modal-wrap">
                <!-- Header -->
                <div class="plan-modal-header">
                    <div style="display:flex; align-items:center; gap:10px;">
                        <span style="font-size:1.3rem;">📋</span>
                        <div>
                            <h3 style="font-size:1.15rem; font-weight:800; margin:0;" id="plan-modal-heading">Методический план занятий</h3>
                            <div style="font-size:0.8rem; color:var(--muted);" id="plan-modal-sub">Планирование учебных тем и контроль проведения уроков</div>
                        </div>
                    </div>
                    <div style="display:flex; align-items:center; gap:8px;" class="no-print">
                        <select id="plan-select-dropdown" class="form-select form-select-sm" style="max-width:300px; min-width:180px; font-size:0.85rem; display:none;">
                            <option value="">Выберите план...</option>
                        </select>
                        <button type="button" class="btn btn-secondary btn-sm" id="btn-plan-attach-existing" style="display:none;" title="Привязать созданный ранее план к этому ученику">
                            🔗 Привязать план
                        </button>
                        <button type="button" class="btn btn-secondary btn-sm" id="btn-plan-new" style="display:none;" title="Создать новый методический план">
                            ➕ Новый
                        </button>
                        <button type="button" class="btn btn-secondary btn-sm" id="btn-plan-load-template" style="display:none;" title="Заполнить по образцу ОГЭ Математика">
                            ⚡ Шаблон ОГЭ
                        </button>
                        <button type="button" class="btn btn-secondary btn-sm" id="btn-plan-print" title="Печать или экспорт в PDF">
                            🖨️ Печать
                        </button>
                        <button type="button" class="modal-close" id="btn-plan-close" style="font-size:1.1rem; padding:4px 8px; border:none; background:transparent; color:var(--muted); cursor:pointer;">✕</button>
                    </div>
                </div>

                <!-- Body -->
                <div class="plan-modal-body" id="plan-modal-body">
                    <!-- Загрузка содержимого -->
                    <div style="text-align:center; padding:3rem; color:var(--muted);">
                        Загрузка методического плана...
                    </div>
                </div>

                <!-- Footer -->
                <div class="plan-modal-footer no-print">
                    <div id="plan-status-indicator" style="font-size:0.85rem; color:var(--muted);">
                        <!-- Статус сохранения -->
                    </div>
                    <div style="display:flex; gap:10px;">
                        <button type="button" class="btn btn-secondary" id="btn-plan-close-footer">Закрыть</button>
                        <button type="button" class="btn btn-emerald" id="btn-plan-save" style="display:none;">
                            💾 Сохранить план
                        </button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(dialog);

        // Слушатели закрытия
        document.getElementById('btn-plan-close')?.addEventListener('click', () => dialog.close());
        document.getElementById('btn-plan-close-footer')?.addEventListener('click', () => dialog.close());
        dialog.addEventListener('click', (e) => {
            if (e.target === dialog) dialog.close();
        });

        // Слушатель печати (выводим <dialog> из top-layer на время печати, чтобы браузер разбивал на все страницы)
        let wasModalBeforePrint = false;
        const preparePlanForPrint = () => {
            if (!dialog.open) return;
            document.body.classList.add('printing-methodical-plan');
            if (dialog.matches(':modal')) {
                wasModalBeforePrint = true;
                dialog.close();
                dialog.setAttribute('open', '');
            }
        };
        const restorePlanAfterPrint = () => {
            document.body.classList.remove('printing-methodical-plan');
            if (wasModalBeforePrint) {
                wasModalBeforePrint = false;
                dialog.removeAttribute('open');
                if (!dialog.open) {
                    dialog.showModal();
                }
            }
        };
        window.addEventListener('beforeprint', preparePlanForPrint);
        window.addEventListener('afterprint', restorePlanAfterPrint);

        document.getElementById('btn-plan-print')?.addEventListener('click', () => {
            preparePlanForPrint();
            window.print();
        });

        // Слушатель кнопки "Шаблон ОГЭ"
        document.getElementById('btn-plan-load-template')?.addEventListener('click', async () => {
            if (confirm('Заполнить поля методического плана эталонным образцом ОГЭ по математике (Роман Аспидов, 59 занятий)?')) {
                const tmpl = await getOgeMathTemplate();
                if (tmpl) {
                    currentPlan = { ...tmpl, id: currentPlan?.id || null };
                    renderPlanView(true);
                    showToast('Образец ОГЭ успешно загружен!');
                }
            }
        });

        // Слушатель кнопки "Новый план"
        document.getElementById('btn-plan-new')?.addEventListener('click', () => {
            currentPlan = {
                id: null,
                title: 'Методический план по математике. 2026-2027 учебный год',
                studentName: 'Новый ученик',
                academicYear: '2026-2027',
                subject: 'Математика',
                tags: ['#Репетиторство', '#Обучение'],
                goals: 'Подготовка к экзамену',
                legend: '(Цветом выделены задания 2-ой части)',
                topics: [],
                monthlyCounts: {
                    'Сентябрь': 0, 'Октябрь': 8, 'Ноябрь': 8, 'Декабрь': 8,
                    'Январь': 8, 'Февраль': 8, 'Март': 8, 'Апрель': 8, 'Май': 8
                },
                monthlyLessons: {}
            };
            renderPlanView(true);
        });

        // Слушатель кнопки "Сохранить план"
        document.getElementById('btn-plan-save')?.addEventListener('click', () => {
            saveCurrentPlan();
        });

        // Слушатель смены плана в выпадающем списке
        document.getElementById('plan-select-dropdown')?.addEventListener('change', (e) => {
            const val = e.target.value;
            if (val === 'draft') {
                if (currentPlan) renderPlanView(true);
                return;
            }
            const planId = parseInt(val, 10);
            if (planId) {
                loadPlanById(planId);
            }
        });
    }

    // Уведомление Toast
    function showToast(msg) {
        if (typeof window.showToast === 'function') {
            window.showToast(msg);
            return;
        }
        const ind = document.getElementById('plan-status-indicator');
        if (ind) {
            ind.textContent = msg;
            ind.style.color = 'var(--accent-emerald, #10b981)';
            setTimeout(() => {
                if (ind) ind.textContent = '';
            }, 3000);
        }
    }

    function withTzOffset(url) {
        const sep = url.includes('?') ? '&' : '?';
        return `${url}${sep}tzOffset=${encodeURIComponent(new Date().getTimezoneOffset())}`;
    }

    function applyScheduleSyncToPlan(plan) {
        if (!plan || !plan.scheduleSynced || !plan.schedulePassedByMonth) return;
        if (!plan.monthlyLessons) plan.monthlyLessons = {};
        const mCounts = plan.monthlyCounts || {};
        const passedMap = plan.schedulePassedByMonth || {};

        ACADEMIC_MONTHS.forEach(month => {
            const planned = Math.max(0, parseInt(mCounts[month], 10) || 0);
            const passed = Math.max(0, parseInt(passedMap[month], 10) || 0);
            const checkedCount = Math.min(planned, passed);

            if (!Array.isArray(plan.monthlyLessons[month])) {
                plan.monthlyLessons[month] = [];
            }
            const mList = plan.monthlyLessons[month];
            while (mList.length < checkedCount) {
                mList.push({ num: mList.length + 1, title: '', isConducted: false });
            }
            for (let i = 0; i < mList.length; i++) {
                if (mList[i] && typeof mList[i] === 'object') {
                    mList[i].isConducted = i < checkedCount;
                }
            }
        });
    }

    function countConductedLessons(plan) {
        if (!plan) return 0;
        applyScheduleSyncToPlan(plan);
        const mCounts = plan.monthlyCounts || {};
        const mLessons = plan.monthlyLessons || {};
        let totalConducted = 0;
        Object.entries(mLessons).forEach(([month, list]) => {
            if (!Array.isArray(list)) return;
            const hasLimit = Object.prototype.hasOwnProperty.call(mCounts, month);
            const limit = hasLimit ? Math.max(0, parseInt(mCounts[month], 10) || 0) : list.length;
            for (let i = 0; i < list.length && i < limit; i++) {
                if (list[i] && list[i].isConducted) totalConducted += 1;
            }
        });
        return totalConducted;
    }

    // Загрузка доступных планов
    async function loadPlansList(preselectStudentId = null, preselectStudentName = null) {
        currentActiveStudentId = preselectStudentId ? parseInt(preselectStudentId, 10) : null;
        currentActiveStudentName = preselectStudentName || null;
        try {
            // Для учителя всегда загружаем полный список планов, чтобы в выпадающем списке можно было переключаться между всеми учениками
            let url = '/api/methodical-plans';
            if (!isTeacherUser && preselectStudentId) {
                url += `?studentId=${preselectStudentId}`;
            }
            const res = await fetch(withTzOffset(url), { cache: 'no-store' });
            if (!res.ok) throw new Error('Ошибка загрузки планов');
            const data = await res.json();
            availablePlans = data.plans || [];

            const dropdown = document.getElementById('plan-select-dropdown');
            let matchingPlan = null;

            if (isTeacherUser) {
                // Ищем план конкретного ученика, если передан ID или имя
                if (preselectStudentId) {
                    const sid = parseInt(preselectStudentId, 10);
                    matchingPlan = availablePlans.find(p => p.studentId === sid || (p.student_id && parseInt(p.student_id, 10) === sid));
                }
                if (!matchingPlan && preselectStudentName) {
                    const normName = preselectStudentName.trim().toLowerCase();
                    matchingPlan = availablePlans.find(p => (p.studentName || '').trim().toLowerCase() === normName);
                }

                if (dropdown) {
                    dropdown.style.display = 'inline-block';
                    let optionsHtml = '';
                    if (matchingPlan) {
                        optionsHtml += '<option value="">-- Выбрать план --</option>';
                    } else if (preselectStudentId) {
                        const sLabel = preselectStudentName || 'Ученик';
                        optionsHtml += `<option value="draft" selected>➕ Новый план · ${escapeHtml(sLabel)} (черновик)</option>`;
                    } else if (availablePlans.length > 0) {
                        optionsHtml += '<option value="">-- Выбрать план --</option>';
                    }

                    optionsHtml += availablePlans.map(p => `
                        <option value="${p.id}">${escapeHtml(p.studentName || p.title)} (${p.academicYear || '2026-2027'})</option>
                    `).join('');

                    dropdown.innerHTML = optionsHtml;
                }

                if (matchingPlan) {
                    currentPlan = matchingPlan;
                    if (dropdown) dropdown.value = currentPlan.id;
                    renderPlanView(true);
                } else if (preselectStudentId) {
                    // Ученик выбран, но плана ещё нет — создаём черновик плана именно для него
                    const tmpl = await getOgeMathTemplate();
                    const sLabel = (preselectStudentName || 'Ученик').trim();
                    currentPlan = tmpl ? {
                        ...JSON.parse(JSON.stringify(tmpl)),
                        id: null,
                        studentId: parseInt(preselectStudentId, 10) || null,
                        studentName: sLabel,
                        studentSchoolGrade: currentActiveStudentGrade || '',
                        title: `Методический план · ${sLabel}`
                    } : {
                        id: null,
                        studentId: parseInt(preselectStudentId, 10) || null,
                        studentName: sLabel,
                        studentSchoolGrade: currentActiveStudentGrade || '',
                        title: `Методический план · ${sLabel}`,
                        academicYear: '2026-2027',
                        subject: 'Математика',
                        tags: ['#Репетиторство', '#Обучение'],
                        goals: 'Подготовка к экзамену',
                        legend: '(Цветом выделены задания 2-ой части)',
                        topics: [],
                        monthlyCounts: {
                            'Сентябрь': 0, 'Октябрь': 8, 'Ноябрь': 8, 'Декабрь': 8,
                            'Январь': 8, 'Февраль': 8, 'Март': 8, 'Апрель': 8, 'Май': 8
                        },
                        monthlyLessons: {}
                    };
                    if (dropdown) dropdown.value = 'draft';
                    renderPlanView(true);
                } else if (availablePlans.length > 0) {
                    currentPlan = availablePlans[0];
                    if (dropdown) dropdown.value = currentPlan.id;
                    renderPlanView(true);
                } else {
                    // Планов ещё нет вовсе — открываем эталон ОГЭ
                    const tmpl = await getOgeMathTemplate();
                    currentPlan = tmpl || {
                        id: null,
                        title: 'Методический план по математике. 2026-2027 учебный год',
                        studentName: 'Аспидов Роман',
                        academicYear: '2026-2027',
                        subject: 'Математика',
                        tags: ['#Репетиторство', '#Обучение'],
                        goals: 'Подготовка ОГЭ по Математике на оценку "Отлично" (22+ баллов)',
                        legend: '(Цветом выделены задания 2-ой части)',
                        topics: [],
                        monthlyCounts: {},
                        monthlyLessons: {}
                    };
                    renderPlanView(true);
                }
            } else {
                // Ученик
                if (dropdown) dropdown.style.display = 'none';
                if (availablePlans.length > 0) {
                    currentPlan = availablePlans[0];
                    renderPlanView(false);
                } else {
                    const body = document.getElementById('plan-modal-body');
                    if (body) {
                        body.innerHTML = `
                            <div style="text-align:center; padding:3rem 1.5rem; color:var(--muted);">
                                <div style="font-size:3rem; margin-bottom:12px;">📋</div>
                                <h3 style="font-size:1.2rem; font-weight:700; margin-bottom:8px; color:var(--ink);">Методический план пока не составлен</h3>
                                <p style="max-width:450px; margin:0 auto; font-size:0.9rem;">Ваш преподаватель ещё не прикрепил индивидуальный методический план занятий. Как только план будет готов, он появится в этом разделе.</p>
                            </div>
                        `;
                    }
                }
            }
        } catch (e) {
            console.error('[MethodicalPlan] Ошибка загрузки списка планов:', e);
            const body = document.getElementById('plan-modal-body');
            if (body) body.innerHTML = `<div style="text-align:center; padding:2rem; color:var(--danger, #ef4444);">Ошибка загрузки планов: ${escapeHtml(e.message)}</div>`;
        }
    }

    // Загрузка плана по ID
    async function loadPlanById(planId) {
        try {
            const body = document.getElementById('plan-modal-body');
            if (body) body.innerHTML = '<div style="text-align:center; padding:3rem; color:var(--muted);">Загрузка плана...</div>';

            const res = await fetch(withTzOffset(`/api/methodical-plans/${planId}`), { cache: 'no-store' });
            if (!res.ok) throw new Error('Не удалось открыть план');
            const data = await res.json();
            if (data.success && data.plan) {
                currentPlan = data.plan;
                renderPlanView(isTeacherUser);
            }
        } catch (e) {
            alert('Ошибка открытия плана: ' + e.message);
        }
    }

    // Сохранение плана на сервер
    async function saveCurrentPlan() {
        if (!currentPlan) return;
        collectFormData();

        const btnSave = document.getElementById('btn-plan-save');
        if (btnSave) {
            btnSave.disabled = true;
            btnSave.textContent = 'Сохранение...';
        }

        try {
            let res;
            if (currentPlan.id) {
                res = await fetch(withTzOffset(`/api/methodical-plans/${currentPlan.id}`), {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(currentPlan)
                });
            } else {
                res = await fetch(withTzOffset('/api/methodical-plans'), {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(currentPlan)
                });
            }

            const data = await res.json();
            if (!res.ok || !data.success) throw new Error(data.error || 'Ошибка при сохранении');

            if (data.id) currentPlan.id = data.id;
            if (data.plan) currentPlan = data.plan;

            showToast('План успешно сохранён!');
            loadPlansList();
        } catch (e) {
            alert('Не удалось сохранить план: ' + e.message);
        } finally {
            if (btnSave) {
                btnSave.disabled = false;
                btnSave.textContent = '💾 Сохранить план';
            }
        }
    }

    // Быстрое переключение статуса урока [x]
    async function toggleLessonConducted(month, lessonIndex, newStatus) {
        if (!currentPlan) return;

        // Обновляем локально
        if (!currentPlan.monthlyLessons) currentPlan.monthlyLessons = {};
        if (!Array.isArray(currentPlan.monthlyLessons[month])) currentPlan.monthlyLessons[month] = [];
        const mList = currentPlan.monthlyLessons[month];

        while (mList.length <= lessonIndex) {
            mList.push({ num: mList.length + 1, title: '', isConducted: false });
        }
        mList[lessonIndex].isConducted = newStatus;

        // Пересчитываем KPI плашки
        updateKpiDisplay();

        // Если план сохранён в БД, отправляем точечный PATCH запрос
        if (currentPlan.id) {
            try {
                await fetch(`/api/methodical-plans/${currentPlan.id}/toggle-lesson`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        month: month,
                        lessonIndex: lessonIndex,
                        isConducted: newStatus
                    })
                });
            } catch (e) {
                console.warn('[MethodicalPlan] Ошибка отправки статуса урока:', e);
            }
        }
    }

    // --- ИНТЕРВАЛЬНОЕ ПОВТОРЕНИЕ ТЕМ (+7 ДНЕЙ И +30 ДНЕЙ В ДЗ) ---
    function getTodayIsoDate() {
        const d = new Date();
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    }

    function parseIsoLocalDate(isoStr) {
        if (!isoStr || typeof isoStr !== 'string') return null;
        const m = isoStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (!m) return null;
        const d = new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
        return Number.isNaN(d.getTime()) ? null : d;
    }

    function addDaysToIso(isoStr, days) {
        const d = parseIsoLocalDate(isoStr);
        if (!d) return '';
        d.setDate(d.getDate() + days);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    }

    function diffIsoDays(targetIso, baseIso) {
        const a = parseIsoLocalDate(targetIso);
        const b = parseIsoLocalDate(baseIso || getTodayIsoDate());
        if (!a || !b) return null;
        return Math.round((a.getTime() - b.getTime()) / 86400000);
    }

    function formatShortRuDate(isoStr) {
        const m = String(isoStr || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (!m) return '';
        return `${m[3]}.${m[2]}`;
    }

    function formatFullRuDate(isoStr) {
        const m = String(isoStr || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (!m) return '';
        return `${m[3]}.${m[2]}.${m[1]}`;
    }

    function getTopicReviewMeta(completedAt, days, isDoneFlag) {
        const dueIso = addDaysToIso(completedAt, days);
        if (!dueIso) {
            return { state: isDoneFlag ? 'done' : 'none', dueIso: '', shortDate: '', diffDays: null };
        }
        const diffDays = diffIsoDays(dueIso, getTodayIsoDate());
        let state = 'upcoming';
        if (isDoneFlag) state = 'done';
        else if (diffDays !== null && diffDays <= 0) state = 'due';
        else if (diffDays !== null && diffDays <= 7) state = 'soon';
        return {
            state,
            dueIso,
            shortDate: formatShortRuDate(dueIso),
            fullDate: formatFullRuDate(dueIso),
            diffDays
        };
    }

    function buildReviewPillHtml(intervalDays, completedAt, isDoneFlag, canEdit) {
        const meta = getTopicReviewMeta(completedAt, intervalDays, isDoneFlag);
        const label = intervalDays === 7 ? '+7 дн' : '+30 дн';
        const periodWord = intervalDays === 7 ? 'через неделю' : 'через месяц';
        let cls = 'topic-review-pill';
        let text = `${label}${meta.shortDate ? ' · ' + meta.shortDate : ''}`;
        let title = `Повторение в ДЗ ${periodWord}`;

        if (meta.state === 'done') {
            cls += ' is-done';
            text = `✓ ${label}${meta.shortDate ? ' · ' + meta.shortDate : ''}`;
            title = `Повторение в ДЗ ${periodWord} выполнено${canEdit ? ' (нажмите для отмены)' : ''}`;
        } else if (meta.state === 'due') {
            cls += ' is-due';
            text = `🔔 ${label} · ${meta.shortDate}`;
            const overdue = meta.diffDays < 0 ? ` (просрочено на ${Math.abs(meta.diffDays)} дн.)` : ' (пора сегодня!)';
            title = `Пора дать повторение в ДЗ ${periodWord}${overdue}${canEdit ? '. Нажмите, когда включите в ДЗ' : ''}`;
        } else if (meta.state === 'soon') {
            cls += ' is-soon';
            text = `⏳ ${label} · ${meta.shortDate}`;
            title = `Повторение в ДЗ ${periodWord} через ${meta.diffDays} дн.`;
        } else if (meta.shortDate) {
            title = `Повторение в ДЗ ${periodWord} запланировано на ${meta.fullDate}`;
        }

        return `<button type="button" class="${cls}" data-review-interval="${intervalDays}" data-review-done="${isDoneFlag ? '1' : '0'}" ${canEdit ? '' : 'disabled'} title="${escapeHtml(title)}">${text}</button>`;
    }

    function buildTopicReviewControlsHtml(t, canEdit) {
        const completedAt = t.completedAt || '';
        const r7 = Boolean(t.review7Done);
        const r30 = Boolean(t.review30Done);
        return `
            <div class="topic-review-controls">
                <label class="topic-date-label">
                    <span>Пройдено:</span>
                    ${canEdit
                        ? `<input type="date" class="topic-date-input" value="${escapeHtml(completedAt)}" title="Дата прохождения темы">`
                        : `<strong>${completedAt ? formatFullRuDate(completedAt) : 'дата не указана'}</strong>`
                    }
                </label>
                ${buildReviewPillHtml(7, completedAt, r7, canEdit)}
                ${buildReviewPillHtml(30, completedAt, r30, canEdit)}
            </div>
        `;
    }

    function getPlanReviewSummary(plan) {
        const dueNow = [];
        const upcomingSoon = [];
        const topics = (plan && Array.isArray(plan.topics)) ? plan.topics : [];
        topics.forEach((t, idx) => {
            if (!t || !t.isDone || !t.completedAt) return;
            [
                { days: 7, key: 'review7Done', label: 'Через неделю (+7 дн.)' },
                { days: 30, key: 'review30Done', label: 'Через месяц (+30 дн.)' }
            ].forEach(cfg => {
                if (t[cfg.key]) return;
                const meta = getTopicReviewMeta(t.completedAt, cfg.days, false);
                if (meta.state === 'due') {
                    dueNow.push({
                        topicIdx: idx,
                        title: t.title || `Тема ${idx + 1}`,
                        completedAt: t.completedAt,
                        intervalDays: cfg.days,
                        label: cfg.label,
                        dueIso: meta.dueIso,
                        shortDate: meta.shortDate,
                        diffDays: meta.diffDays
                    });
                } else if (meta.state === 'soon') {
                    upcomingSoon.push({
                        topicIdx: idx,
                        title: t.title || `Тема ${idx + 1}`,
                        completedAt: t.completedAt,
                        intervalDays: cfg.days,
                        label: cfg.label,
                        dueIso: meta.dueIso,
                        shortDate: meta.shortDate,
                        diffDays: meta.diffDays
                    });
                }
            });
        });
        dueNow.sort((a, b) => (a.diffDays ?? 0) - (b.diffDays ?? 0));
        upcomingSoon.sort((a, b) => (a.diffDays ?? 0) - (b.diffDays ?? 0));
        return { dueNow, upcomingSoon };
    }

    function readTopicsFromDom() {
        const list = [];
        document.querySelectorAll('#topics-list-container .topic-item-row').forEach((row, idx) => {
            const titleInput = row.querySelector('.topic-title-input');
            const titleText = row.querySelector('.topic-title-text');
            const doneCheckbox = row.querySelector('.topic-done-checkbox');
            const dateInput = row.querySelector('.topic-date-input');
            const pill7 = row.querySelector('.topic-review-pill[data-review-interval="7"]');
            const pill30 = row.querySelector('.topic-review-pill[data-review-interval="30"]');
            list.push({
                id: idx + 1,
                num: idx + 1,
                title: titleInput ? titleInput.value.trim() : (titleText ? titleText.textContent.trim() : ''),
                isDone: doneCheckbox ? doneCheckbox.checked : row.classList.contains('topic-done'),
                completedAt: dateInput ? dateInput.value.trim() : (currentPlan?.topics?.[idx]?.completedAt || ''),
                review7Done: pill7 ? pill7.getAttribute('data-review-done') === '1' : Boolean(currentPlan?.topics?.[idx]?.review7Done),
                review30Done: pill30 ? pill30.getAttribute('data-review-done') === '1' : Boolean(currentPlan?.topics?.[idx]?.review30Done)
            });
        });
        return list;
    }

    function renderSpacedReviewBanner(canEdit) {
        const wrap = document.getElementById('plan-spaced-reviews-wrap');
        if (!wrap || !currentPlan) return;
        const domTopics = document.querySelectorAll('#topics-list-container .topic-item-row').length > 0
            ? readTopicsFromDom()
            : (currentPlan.topics || []);
        const summary = getPlanReviewSummary({ topics: domTopics });

        if (summary.dueNow.length === 0 && summary.upcomingSoon.length === 0) {
            wrap.innerHTML = '';
            return;
        }

        const isAllClear = summary.dueNow.length === 0;
        wrap.innerHTML = `
            <div class="plan-reviews-banner ${isAllClear ? 'all-clear' : ''}">
                <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-bottom:${summary.dueNow.length ? '8px' : '4px'};">
                    <div style="font-weight:800; font-size:0.95rem;">
                        ${isAllClear ? '✅ Повторение в ДЗ под контролем' : `🔁 Пора повторить в ДЗ: ${summary.dueNow.length}`}
                    </div>
                    <div style="font-size:0.78rem; color:var(--muted);">Интервалы: через 7 дней и через 30 дней после прохождения</div>
                </div>
                ${summary.dueNow.length ? `
                    <div>
                        ${summary.dueNow.map(item => `
                            <div class="plan-reviews-item">
                                <div style="flex:1; min-width:200px;">
                                    <div style="font-size:0.88rem; font-weight:700;">${escapeHtml(item.title)}</div>
                                    <div style="font-size:0.76rem; color:var(--muted); margin-top:2px;">
                                        Пройдено ${formatFullRuDate(item.completedAt)} ·
                                        <span style="color:#f59e0b; font-weight:700;">${item.label}</span>
                                        ${item.diffDays < 0 ? ` (просрочено на ${Math.abs(item.diffDays)} дн.)` : ' (сегодня)'}
                                    </div>
                                </div>
                                ${canEdit ? `
                                    <button type="button" class="btn btn-secondary btn-sm no-print btn-mark-review-banner"
                                        data-topic-idx="${item.topicIdx}" data-interval="${item.intervalDays}"
                                        style="white-space:nowrap; font-size:0.78rem; padding:5px 10px;">
                                        ✓ Включено в ДЗ
                                    </button>
                                ` : ''}
                            </div>
                        `).join('')}
                    </div>
                ` : ''}
                ${summary.upcomingSoon.length ? `
                    <div style="margin-top:${summary.dueNow.length ? '10px' : '4px'}; font-size:0.8rem; color:var(--muted);">
                        <div style="font-weight:700; margin-bottom:4px;">⏳ Ближайшие повторения (в течение 7 дней):</div>
                        <div style="display:flex; flex-wrap:wrap; gap:6px;">
                            ${summary.upcomingSoon.map(item => `
                                <span style="padding:3px 9px; border-radius:9999px; background:rgba(59,130,246,0.12); border:1px solid rgba(59,130,246,0.3); font-size:0.76rem;">
                                    ${escapeHtml(item.title)} · <strong>${item.intervalDays === 7 ? '+7д' : '+30д'} (${item.shortDate})</strong>
                                </span>
                            `).join('')}
                        </div>
                    </div>
                ` : ''}
            </div>
        `;

        if (canEdit) {
            wrap.querySelectorAll('.btn-mark-review-banner').forEach(btn => {
                btn.addEventListener('click', () => {
                    const tIdx = parseInt(btn.getAttribute('data-topic-idx'), 10);
                    const interval = btn.getAttribute('data-interval');
                    const rows = document.querySelectorAll('#topics-list-container .topic-item-row');
                    const targetRow = rows[tIdx];
                    if (targetRow) {
                        const pill = targetRow.querySelector(`.topic-review-pill[data-review-interval="${interval}"]`);
                        if (pill) pill.click();
                    }
                });
            });
        }
    }

    // Сбор данных из формы перед сохранением
    function collectFormData() {
        if (!currentPlan) return;

        const titleEl = document.getElementById('plan-input-title');
        if (titleEl) currentPlan.title = titleEl.value.trim();

        const snameEl = document.getElementById('plan-input-student');
        if (snameEl) currentPlan.studentName = snameEl.value.trim();

        const yearEl = document.getElementById('plan-input-year');
        if (yearEl) currentPlan.academicYear = yearEl.value.trim();

        const goalsEl = document.getElementById('plan-input-goals');
        if (goalsEl) currentPlan.goals = goalsEl.value.trim();

        // Сбор тем
        const topics = [];
        document.querySelectorAll('.topic-item-row').forEach((row, idx) => {
            const titleInput = row.querySelector('.topic-title-input');
            const hoursInput = row.querySelector('.topic-hours-input');
            const doneCheckbox = row.querySelector('.topic-done-checkbox');
            const dateInput = row.querySelector('.topic-date-input');
            const pill7 = row.querySelector('.topic-review-pill[data-review-interval="7"]');
            const pill30 = row.querySelector('.topic-review-pill[data-review-interval="30"]');
            const isPart2 = row.classList.contains('part2-highlight');
            const isDone = doneCheckbox ? doneCheckbox.checked : row.classList.contains('topic-done');
            const completedAt = isDone && dateInput ? dateInput.value.trim() : '';
            const review7Done = isDone && pill7 ? pill7.getAttribute('data-review-done') === '1' : false;
            const review30Done = isDone && pill30 ? pill30.getAttribute('data-review-done') === '1' : false;
            if (titleInput) {
                topics.push({
                    id: idx + 1,
                    num: idx + 1,
                    title: titleInput.value.trim(),
                    hours: hoursInput ? hoursInput.value.trim() : '1 занятие',
                    isPart2: isPart2,
                    isDone: isDone,
                    completedAt: completedAt,
                    review7Done: review7Done,
                    review30Done: review30Done
                });
            }
        });
        currentPlan.topics = topics;

        // Сбор месячных квот
        const monthlyCounts = {};
        document.querySelectorAll('.month-count-input').forEach(inp => {
            const m = inp.getAttribute('data-month');
            const val = parseInt(inp.value, 10);
            if (m) monthlyCounts[m] = isNaN(val) ? 0 : val;
        });
        currentPlan.monthlyCounts = monthlyCounts;

        // Сбор тем уроков по месяцам
        if (!currentPlan.monthlyLessons) currentPlan.monthlyLessons = {};
        document.querySelectorAll('.month-block').forEach(mBlock => {
            const month = mBlock.getAttribute('data-month');
            if (!month) return;
            const lessonsList = currentPlan.monthlyLessons[month] || [];
            mBlock.querySelectorAll('.lesson-input-row').forEach((lRow, idx) => {
                const inp = lRow.querySelector('.lesson-title-input');
                if (inp) {
                    while (lessonsList.length <= idx) {
                        lessonsList.push({ num: idx + 1, title: '', isConducted: false });
                    }
                    lessonsList[idx].title = inp.value.trim();
                }
            });
            currentPlan.monthlyLessons[month] = lessonsList;
        });
    }

    // Пересчёт KPI плашек
    function updateKpiDisplay() {
        if (!currentPlan) return;
        let totalPlanned = 0;
        const mCounts = currentPlan.monthlyCounts || {};
        Object.values(mCounts).forEach(v => {
            totalPlanned += parseInt(v, 10) || 0;
        });

        let totalConducted = countConductedLessons(currentPlan);

        const pct = totalPlanned > 0 ? Math.round((totalConducted / totalPlanned) * 1000) / 10 : 0;

        const valYear = document.getElementById('kpi-val-year-total');
        if (valYear) valYear.textContent = totalPlanned;

        const valCond = document.getElementById('kpi-val-conducted');
        if (valCond) valCond.textContent = `${totalConducted} / ${totalPlanned}`;

        const valPct = document.getElementById('kpi-val-pct');
        if (valPct) valPct.textContent = `${pct}%`;

        const bannerTotal = document.getElementById('month-banner-total-count');
        if (bannerTotal) bannerTotal.textContent = totalPlanned;

        const bannerConducted = document.getElementById('month-banner-conducted-count');
        if (bannerConducted) bannerConducted.textContent = totalConducted;
    }

    // Отрисовка всего представления плана
    function renderPlanView(canEdit) {
        isEditing = canEdit;
        const body = document.getElementById('plan-modal-body');
        if (!body || !currentPlan) return;

        // Управление видимостью кнопок управления
        const btnSave = document.getElementById('btn-plan-save');
        if (btnSave) btnSave.style.display = canEdit ? 'inline-block' : 'none';

        const btnNew = document.getElementById('btn-plan-new');
        if (btnNew) btnNew.style.display = canEdit ? 'inline-block' : 'none';

        const btnTmpl = document.getElementById('btn-plan-load-template');
        if (btnTmpl) btnTmpl.style.display = canEdit ? 'inline-block' : 'none';

        const p = currentPlan;
        applyScheduleSyncToPlan(p);
        const showExamParts = shouldShowExamParts(p);
        const targetStudentId = p.studentId || currentActiveStudentId;
        const targetStudentName = p.studentName || currentActiveStudentName || 'Ученик';

        const btnAttach = document.getElementById('btn-plan-attach-existing');
        if (btnAttach) {
            btnAttach.style.display = (canEdit && targetStudentId) ? 'inline-block' : 'none';
            btnAttach.onclick = () => {
                openAttachModal(targetStudentId, targetStudentName);
            };
        }

        const tags = Array.isArray(p.tags) ? p.tags : ['#Репетиторство', '#Обучение'];

        // Вычисляем общие часы
        let totalPlanned = 0;
        Object.values(p.monthlyCounts || {}).forEach(v => totalPlanned += (parseInt(v, 10) || 0));

        let totalConducted = countConductedLessons(p);
        const pct = totalPlanned > 0 ? Math.round((totalConducted / totalPlanned) * 1000) / 10 : 0;

        body.innerHTML = `
            ${(p.id === null && targetStudentId) ? `
                <div class="plan-draft-banner" style="background:rgba(2, 132, 199, 0.08); border:1px solid rgba(2, 132, 199, 0.28); border-radius:12px; padding:12px 16px; margin-bottom:16px; display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap;">
                    <div style="font-size:0.88rem; color:var(--ink);">
                        💡 Для ученика <strong>${escapeHtml(targetStudentName)}</strong> создаётся новый план. Вы можете заполнить его или привязать уже созданный ранее план.
                    </div>
                    <button type="button" class="btn btn-secondary btn-sm" id="btn-banner-attach-plan" style="white-space:nowrap;">
                        🔗 Привязать уже созданный план
                    </button>
                </div>
            ` : ''}

            <!-- 1. HERO IDENTITY -->
            <div class="plan-hero-card">
                <div class="plan-tags-row">
                    <span class="plan-tag-badge" style="background:rgba(16, 185, 129, 0.12); color:#10b981;">Предмет: ${escapeHtml(p.subject || 'Математика')}</span>
                </div>

                ${canEdit ? `
                    <input type="text" id="plan-input-title" class="plan-title-input" value="${escapeHtml(p.title || '')}" placeholder="Название методического плана...">
                ` : `
                    <h2 style="font-family:var(--f-display); font-size:1.35rem; font-weight:800; margin-bottom:8px;">${escapeHtml(p.title || '')}</h2>
                `}

                <div class="plan-meta-grid">
                    <div>
                        <div style="font-size:0.75rem; color:var(--muted); text-transform:uppercase;">Ученик</div>
                        ${canEdit ? `
                            <input type="text" id="plan-input-student" class="form-input" style="padding:4px 8px; font-size:0.9rem;" value="${escapeHtml(p.studentName || '')}" placeholder="Имя ученика">
                        ` : `
                            <strong style="font-size:0.95rem;">${escapeHtml(p.studentName || '—')}</strong>
                        `}
                    </div>
                    <div>
                        <div style="font-size:0.75rem; color:var(--muted); text-transform:uppercase;">Учебный год</div>
                        ${canEdit ? `
                            <input type="text" id="plan-input-year" class="form-input" style="padding:4px 8px; font-size:0.9rem;" value="${escapeHtml(p.academicYear || '2026-2027')}" placeholder="2026-2027">
                        ` : `
                            <strong style="font-size:0.95rem;">${escapeHtml(p.academicYear || '2026-2027')}</strong>
                        `}
                    </div>
                </div>

                <div style="margin-top:14px;">
                    <div style="font-size:0.85rem; font-weight:700; margin-bottom:4px; text-transform:uppercase; color:var(--muted);">Цели:</div>
                    ${canEdit ? `
                        <textarea id="plan-input-goals" class="form-textarea" rows="6" style="font-size:0.9rem; padding:10px 12px; min-height:130px; line-height:1.5; resize:vertical;" placeholder="Цели подготовки...">${escapeHtml(p.goals || '')}</textarea>
                    ` : `
                        <p style="font-size:0.92rem; margin:0; line-height:1.5;">${escapeHtml(p.goals || 'Цели не указаны')}</p>
                    `}
                </div>
            </div>

            <!-- 2. KPI СВОДКА -->
            <div class="plan-kpi-banner">
                <div class="plan-kpi-card">
                    <div class="plan-kpi-val" id="kpi-val-year-total" style="color:var(--accent-gold);">${totalPlanned}</div>
                    <div class="plan-kpi-lbl">Занятий за год</div>
                </div>
                <div class="plan-kpi-card">
                    <div class="plan-kpi-val" id="kpi-val-conducted" style="color:var(--accent-emerald);">${totalConducted} / ${totalPlanned}</div>
                    <div class="plan-kpi-lbl">Проведено занятий</div>
                </div>
                <div class="plan-kpi-card">
                    <div class="plan-kpi-val" id="kpi-val-pct" style="color:var(--accent-cyan);">${pct}%</div>
                    <div class="plan-kpi-lbl">Прогресс плана</div>
                </div>
                <div class="plan-kpi-card">
                    <div class="plan-kpi-val" style="color:#a855f7;">${(p.topics || []).length}</div>
                    <div class="plan-kpi-lbl">Тем в программе</div>
                </div>
            </div>

            <!-- 2.5. СВОДКА ИНТЕРВАЛЬНОГО ПОВТОРЕНИЯ В ДЗ -->
            <div id="plan-spaced-reviews-wrap"></div>

            <!-- 3. СПИСОК ТЕМ -->
            <div class="plan-section">
                <div class="plan-section-header">
                    <div>
                        <h3 class="plan-section-title">Список тем</h3>
                        <div style="font-size:0.78rem; color:var(--muted); margin-top:2px;">Отметьте тему галочкой — проставится дата прохождения и даты повторения в ДЗ (+7 и +30 дней)</div>
                        ${showExamParts ? '<div style="font-size:0.8rem; color:#c084fc; font-weight:600; margin-top:2px;">(Цветом выделены задания 2-ой части)</div>' : ''}
                    </div>
                    ${canEdit ? `
                        <button type="button" class="btn btn-secondary btn-sm no-print" id="btn-add-topic">
                            ➕ Добавить тему
                        </button>
                    ` : ''}
                </div>

                <div id="topics-list-container">
                    ${(p.topics && p.topics.length) ? p.topics.map((t, idx) => `
                        <div class="topic-item-row ${showExamParts && t.isPart2 ? 'part2-highlight' : ''} ${t.isDone ? 'topic-done' : ''}" data-idx="${idx}">
                            ${canEdit ? '<span class="plan-drag-handle no-print" title="Перетащите для изменения порядка">⋮⋮</span>' : ''}
                            <input type="checkbox" class="topic-done-checkbox" ${t.isDone ? 'checked' : ''} ${canEdit ? '' : 'disabled'} title="Отметить тему как пройденную">
                            <span class="topic-idx">${idx + 1}.</span>
                            ${canEdit ? `
                                <input type="text" class="topic-title-input" value="${escapeHtml(t.title || '')}" placeholder="Название темы...">
                                <input type="text" class="topic-hours-input" value="${escapeHtml(t.hours || '1 занятие')}" placeholder="Часы">
                                ${showExamParts ? `
                                    <button type="button" class="topic-part-toggle ${t.isPart2 ? 'active' : ''} no-print" title="Переключить: Задание 2-й части">
                                        ${t.isPart2 ? '🟣 Часть 2' : '⚪ Часть 1'}
                                    </button>
                                ` : ''}
                                <button type="button" class="btn-delete-topic no-print" style="background:transparent; border:none; color:var(--muted); cursor:pointer; padding:4px;" title="Удалить тему">🗑️</button>
                            ` : `
                                <span class="topic-title-text" style="flex:1; font-size:0.9rem;">${escapeHtml(t.title || '')}</span>
                                <span style="font-size:0.82rem; color:var(--muted); font-weight:600;">— ${escapeHtml(t.hours || '1 занятие')}</span>
                                ${showExamParts && t.isPart2 ? '<span style="font-size:0.75rem; background:#8b5cf6; color:#fff; padding:2px 8px; border-radius:4px; font-weight:700;">2-я часть</span>' : ''}
                            `}
                            ${buildTopicReviewControlsHtml(t, canEdit)}
                        </div>
                    `).join('') : `
                        <div style="text-align:center; padding:1.5rem; color:var(--muted); font-size:0.88rem;">Темы ещё не добавлены. Нажмите «⚡ Шаблон ОГЭ» или «➕ Добавить тему».</div>
                    `}
                </div>
            </div>

            <!-- 4. ПРИМЕРНОЕ КОЛИЧЕСТВО ЗАНЯТИЙ ЗА ГОД -->
            <div class="plan-section">
                <div class="plan-section-header">
                    <div>
                        <h3 class="plan-section-title">Примерное количество занятий за год</h3>
                        <div style="font-size:0.8rem; color:var(--muted);">Укажите плановое число уроков для каждого месяца</div>
                    </div>
                </div>

                <div class="month-counts-grid" id="month-counts-grid">
                    ${ACADEMIC_MONTHS.map(m => {
                        const count = (p.monthlyCounts && p.monthlyCounts[m] !== undefined) ? p.monthlyCounts[m] : (m === 'Сентябрь' || m === 'Июнь' ? 0 : 8);
                        return `
                            <div class="month-count-box">
                                <div class="month-count-name">${m}</div>
                                ${canEdit ? `
                                    <input type="number" min="0" max="40" class="month-count-input" data-month="${m}" value="${count}">
                                ` : `
                                    <strong style="font-size:1.15rem; font-family:var(--f-display);">${count}</strong>
                                `}
                                <div style="font-size:0.7rem; color:var(--muted); margin-top:2px;">занятий</div>
                            </div>
                        `;
                    }).join('')}
                </div>

                <div class="month-total-banner">
                    <div>
                        <strong>Итого за учебный год: </strong>
                        <span id="month-banner-total-count" style="font-size:1.3rem; font-weight:800; color:var(--accent-gold); margin-left:6px;">${totalPlanned}</span> занятий
                    </div>
                    <div style="font-size:0.88rem; color:var(--muted);">
                        Проведено: <strong id="month-banner-conducted-count" style="color:var(--accent-emerald);">${totalConducted}</strong> из ${totalPlanned}
                    </div>
                </div>
            </div>

            <!-- 5. РАСПИСАНИЕ ПО МЕСЯЦАМ И УЧЁТ ПРОВЕДЁННЫХ ЗАНЯТИЙ -->
            <div class="plan-section">
                <div class="plan-section-header">
                    <div>
                        <h3 class="plan-section-title">Расписание по месяцам</h3>
                        ${p.scheduleSynced ? '<div style="font-size:0.8rem; color:var(--muted); margin-top:4px;"><span class="plan-tag-badge" style="background:rgba(16, 185, 129, 0.14); color:#10b981;">🔄 Синхронизировано с расписанием</span></div>' : ''}
                    </div>
                </div>

                <div id="monthly-schedule-container">
                    <!-- Заполняется по месяцам -->
                </div>
            </div>
        `;

        renderSpacedReviewBanner(canEdit);
        renderMonthlyScheduleBlocks(canEdit);
        attachPlanEventListeners(canEdit);

        const btnBannerAttach = document.getElementById('btn-banner-attach-plan');
        if (btnBannerAttach) {
            btnBannerAttach.onclick = () => {
                openAttachModal(targetStudentId, targetStudentName);
            };
        }
    }

    // Отрисовка блоков расписания по месяцам с таблицами [x]
    function renderMonthlyScheduleBlocks(canEdit) {
        const cont = document.getElementById('monthly-schedule-container');
        if (!cont || !currentPlan) return;

        const p = currentPlan;
        const mCounts = p.monthlyCounts || {};
        const mLessons = p.monthlyLessons || {};

        // Фильтруем месяцы, в которых запланировано > 0 занятий
        const activeMonths = ACADEMIC_MONTHS.filter(m => (mCounts[m] && parseInt(mCounts[m], 10) > 0));

        if (activeMonths.length === 0) {
            cont.innerHTML = `
                <div style="text-align:center; padding:1.5rem; color:var(--muted); font-size:0.88rem;">
                    Укажите количество занятий в блоке «Примерное количество занятий за год» выше, чтобы составить поурочное расписание.
                </div>
            `;
            return;
        }

        cont.innerHTML = activeMonths.map(month => {
            const count = parseInt(mCounts[month], 10) || 0;
            const lessonList = mLessons[month] || [];

            // Подсчёт проведённых в этом месяце
            let conductedInMonth = 0;
            for (let i = 0; i < count; i++) {
                if (lessonList[i] && lessonList[i].isConducted) conductedInMonth += 1;
            }

            // Рендер поурочного списка
            let rowsHtml = '';
            for (let i = 0; i < count; i++) {
                const item = lessonList[i] || { num: i + 1, title: '', isConducted: false };
                const titleLower = (item.title || '').toLowerCase();
                const isReview = !!(titleLower.includes('повторение') || item.review);
                const isMissed = !!(titleLower.includes('пропущен') || titleLower.includes('пропуск'));

                rowsHtml += `
                    <div class="lesson-input-row" data-month="${month}" data-idx="${i}">
                        ${canEdit ? '<span class="plan-drag-handle no-print" title="Перетащите урок для изменения порядка">⋮⋮</span>' : ''}
                        <span class="lesson-idx-badge">${i + 1}.</span>
                        ${canEdit ? `
                            <input type="text" class="lesson-title-input" value="${escapeHtml(item.title || '')}" placeholder="Тема урока ${i + 1}...">
                        ` : `
                            <span style="font-size:0.9rem; flex:1;">${escapeHtml(item.title || `Урок ${i + 1} (тема не заполнена)`)}</span>
                        `}
                        ${isReview ? `<span class="lesson-review-tag">повторение</span>` : ''}
                        ${isMissed ? `<span class="lesson-missed-tag">пропуск</span>` : ''}
                    </div>
                `;
            }

            // Таблица учёта проведённых занятий (в точности как в образце PDF!)
            let tableHeaderCols = '';
            let tableCheckCols = '';
            for (let i = 0; i < count; i++) {
                const item = lessonList[i] || { num: i + 1, title: '', isConducted: false };
                const isChecked = !!item.isConducted;
                const titleLower = (item.title || '').toLowerCase();
                const isMissed = !!(titleLower.includes('пропущен') || titleLower.includes('пропуск'));
                const btnTitle = isMissed
                    ? 'Урок пропущен'
                    : (currentPlan.scheduleSynced
                        ? (isChecked ? 'Проведено по расписанию (синхронизируется автоматически)' : 'Не проведено по расписанию (синхронизируется автоматически)')
                        : (isChecked ? 'Проведено! Нажмите для отмены' : 'Отметить как проведённое'));
                const btnSymbol = isMissed ? '✕' : (isChecked ? '✓' : '');
                tableHeaderCols += `<th>Урок ${i + 1}</th>`;
                tableCheckCols += `
                    <td>
                        <button type="button" class="lesson-checkbox-btn ${isChecked ? 'checked' : ''} ${isMissed ? 'missed' : ''}" data-month="${month}" data-idx="${i}" title="${btnTitle}">
                            ${btnSymbol}
                        </button>
                    </td>
                `;
            }

            return `
                <div class="month-block" data-month="${month}">
                    <div class="month-block-title">
                        <span>${month} <span style="font-size:0.8rem; color:var(--muted); font-weight:normal;">(${count} занятий)</span></span>
                        <span style="font-size:0.82rem; font-weight:600; color:${conductedInMonth === count ? 'var(--accent-emerald)' : 'var(--muted)'};">
                            Проведено: <strong>${conductedInMonth}</strong> из ${count}
                        </span>
                    </div>

                    <!-- Темы уроков -->
                    <div style="margin-bottom:12px;">
                        ${rowsHtml}
                    </div>

                    <!-- Таблица учёта проведения [x] -->
                    <div style="overflow-x:auto;">
                        <table class="conducted-tracking-table">
                            <thead>
                                <tr>${tableHeaderCols}</tr>
                            </thead>
                            <tbody>
                                <tr>${tableCheckCols}</tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            `;
        }).join('');

        // Навешиваем слушатели на чекбоксы
        cont.querySelectorAll('.lesson-checkbox-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                if (!isTeacherUser) {
                    alert('Отмечать проведённые уроки может только преподаватель.');
                    return;
                }
                if (currentPlan && currentPlan.scheduleSynced) {
                    showToast('Отметки проведения синхронизируются автоматически с расписанием занятий ученика');
                    return;
                }
                const month = btn.getAttribute('data-month');
                const idx = parseInt(btn.getAttribute('data-idx'), 10);
                const isChecked = btn.classList.contains('checked');
                const newStatus = !isChecked;

                btn.classList.toggle('checked', newStatus);
                btn.textContent = btn.classList.contains('missed') ? '✕' : (newStatus ? '✓' : '');

                toggleLessonConducted(month, idx, newStatus);
            });
        });

        // Мгновенное обновление тегов «повторение» и «пропуск» при вводе темы урока
        if (canEdit) {
            cont.querySelectorAll('.lesson-title-input').forEach(inp => {
                inp.addEventListener('input', () => {
                    const row = inp.closest('.lesson-input-row');
                    if (!row) return;
                    const val = inp.value.toLowerCase();
                    const hasReview = val.includes('повторение');
                    const hasMissed = val.includes('пропущен') || val.includes('пропуск');

                    let revTag = row.querySelector('.lesson-review-tag');
                    if (hasReview && !revTag) {
                        revTag = document.createElement('span');
                        revTag.className = 'lesson-review-tag';
                        revTag.textContent = 'повторение';
                        row.appendChild(revTag);
                    } else if (!hasReview && revTag) {
                        revTag.remove();
                    }

                    let missTag = row.querySelector('.lesson-missed-tag');
                    if (hasMissed && !missTag) {
                        missTag = document.createElement('span');
                        missTag.className = 'lesson-missed-tag';
                        missTag.textContent = 'пропуск';
                        row.appendChild(missTag);
                    } else if (!hasMissed && missTag) {
                        missTag.remove();
                    }

                    const monthKey = row.getAttribute('data-month');
                    const rowIdx = row.getAttribute('data-idx');
                    const chkBtn = cont.querySelector(`.lesson-checkbox-btn[data-month="${monthKey}"][data-idx="${rowIdx}"]`);
                    if (chkBtn) {
                        chkBtn.classList.toggle('missed', hasMissed);
                        chkBtn.textContent = hasMissed ? '✕' : (chkBtn.classList.contains('checked') ? '✓' : '');
                        chkBtn.title = hasMissed
                            ? 'Урок пропущен'
                            : (chkBtn.classList.contains('checked') ? 'Проведено! Нажмите для отмены' : 'Отметить как проведённое');
                    }
                });
            });

            // Перетаскивание строчек уроков между собой (внутри месяца и между месяцами)
            attachLessonDragHandlers(cont);
        }
    }

    // Навешивание интерактивных слушателей
    function attachPlanEventListeners(canEdit) {
        if (!canEdit) return;

        // Добавление новой темы
        document.getElementById('btn-add-topic')?.addEventListener('click', () => {
            const cont = document.getElementById('topics-list-container');
            if (!cont) return;
            const newIdx = cont.querySelectorAll('.topic-item-row').length;
            const row = document.createElement('div');
            row.className = 'topic-item-row';
            row.setAttribute('data-idx', newIdx);
            const showExamParts = shouldShowExamParts(currentPlan);
            row.innerHTML = `
                <span class="plan-drag-handle no-print" title="Перетащите для изменения порядка">⋮⋮</span>
                <input type="checkbox" class="topic-done-checkbox" title="Отметить тему как пройденную">
                <span class="topic-idx">${newIdx + 1}.</span>
                <input type="text" class="topic-title-input" placeholder="Название новой темы...">
                <input type="text" class="topic-hours-input" value="1 занятие" placeholder="Часы">
                ${showExamParts ? `
                    <button type="button" class="topic-part-toggle no-print" title="Переключить: Задание 2-й части">
                        ⚪ Часть 1
                    </button>
                ` : ''}
                <button type="button" class="btn-delete-topic no-print" style="background:transparent; border:none; color:var(--muted); cursor:pointer; padding:4px;" title="Удалить тему">🗑️</button>
                ${buildTopicReviewControlsHtml({ completedAt: '', review7Done: false, review30Done: false }, true)}
            `;
            cont.appendChild(row);
            attachTopicRowListeners(row);
        });

        // Слушатели тем
        document.querySelectorAll('.topic-item-row').forEach(row => attachTopicRowListeners(row));

        // Слушатели изменений в количестве уроков по месяцам
        document.querySelectorAll('.month-count-input').forEach(inp => {
            inp.addEventListener('input', () => {
                const m = inp.getAttribute('data-month');
                const val = parseInt(inp.value, 10) || 0;
                if (!currentPlan.monthlyCounts) currentPlan.monthlyCounts = {};
                currentPlan.monthlyCounts[m] = val;
                applyScheduleSyncToPlan(currentPlan);
                updateKpiDisplay();
                renderMonthlyScheduleBlocks(true);
            });
        });
    }

    let draggedTopicRow = null;
    let draggedLessonInfo = null;

    function syncLessonTitlesFromDom() {
        if (!currentPlan) return;
        if (!currentPlan.monthlyLessons) currentPlan.monthlyLessons = {};
        document.querySelectorAll('.month-block').forEach(mBlock => {
            const month = mBlock.getAttribute('data-month');
            if (!month) return;
            if (!Array.isArray(currentPlan.monthlyLessons[month])) {
                currentPlan.monthlyLessons[month] = [];
            }
            const lessonsList = currentPlan.monthlyLessons[month];
            mBlock.querySelectorAll('.lesson-input-row').forEach((lRow, idx) => {
                const inp = lRow.querySelector('.lesson-title-input');
                if (inp) {
                    while (lessonsList.length <= idx) {
                        lessonsList.push({ num: lessonsList.length + 1, title: '', isConducted: false });
                    }
                    lessonsList[idx].title = inp.value.trim();
                }
            });
        });
    }

    function moveLessonRow(fromMonth, fromIdx, toMonth, toIdx, insertAfter) {
        if (!currentPlan) return;
        syncLessonTitlesFromDom();
        if (!currentPlan.monthlyCounts) currentPlan.monthlyCounts = {};
        if (!currentPlan.monthlyLessons) currentPlan.monthlyLessons = {};

        const fromCount = Math.max(0, parseInt(currentPlan.monthlyCounts[fromMonth], 10) || 0);
        const toCount = Math.max(0, parseInt(currentPlan.monthlyCounts[toMonth], 10) || 0);

        if (!Array.isArray(currentPlan.monthlyLessons[fromMonth])) currentPlan.monthlyLessons[fromMonth] = [];
        if (!Array.isArray(currentPlan.monthlyLessons[toMonth])) currentPlan.monthlyLessons[toMonth] = [];

        const fromList = currentPlan.monthlyLessons[fromMonth];
        const toList = currentPlan.monthlyLessons[toMonth];

        while (fromList.length < fromCount) {
            fromList.push({ num: fromList.length + 1, title: '', isConducted: false });
        }
        while (toList.length < toCount) {
            toList.push({ num: toList.length + 1, title: '', isConducted: false });
        }

        if (fromIdx < 0 || fromIdx >= fromList.length) return;

        let targetIdx = insertAfter ? toIdx + 1 : toIdx;
        if (fromMonth === toMonth) {
            if (fromIdx < targetIdx) targetIdx -= 1;
            if (fromIdx === targetIdx) return;
            const [moved] = fromList.splice(fromIdx, 1);
            fromList.splice(targetIdx, 0, moved);
        } else {
            const [moved] = fromList.splice(fromIdx, 1);
            while (fromList.length < fromCount) {
                fromList.push({ num: fromList.length + 1, title: '', isConducted: false });
            }
            toList.splice(targetIdx, 0, moved);
            if (toList.length > toCount) {
                const lastItem = toList[toList.length - 1];
                if (!lastItem || !(lastItem.title || '').trim()) {
                    toList.pop();
                } else {
                    currentPlan.monthlyCounts[toMonth] = toList.length;
                    const countInp = document.querySelector(`.month-count-input[data-month="${toMonth}"]`);
                    if (countInp) countInp.value = toList.length;
                }
            }
        }

        [fromList, toList].forEach(list => {
            list.forEach((item, i) => {
                if (item && typeof item === 'object') item.num = i + 1;
            });
        });

        applyScheduleSyncToPlan(currentPlan);
        updateKpiDisplay();
        renderMonthlyScheduleBlocks(true);
    }

    function attachLessonDragHandlers(cont) {
        const rows = cont.querySelectorAll('.lesson-input-row');
        const clearDropIndicators = () => {
            rows.forEach(r => r.classList.remove('drag-over-top', 'drag-over-bottom'));
        };

        rows.forEach(row => {
            const handle = row.querySelector('.plan-drag-handle');
            if (handle) {
                handle.addEventListener('mousedown', () => { row.draggable = true; });
                handle.addEventListener('mouseup', () => { row.draggable = false; });
            }

            row.addEventListener('dragstart', (e) => {
                draggedLessonInfo = {
                    month: row.getAttribute('data-month'),
                    idx: parseInt(row.getAttribute('data-idx'), 10)
                };
                row.classList.add('is-dragging');
                if (e.dataTransfer) {
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', 'lesson');
                }
            });

            row.addEventListener('dragend', () => {
                row.draggable = false;
                row.classList.remove('is-dragging');
                clearDropIndicators();
                draggedLessonInfo = null;
            });

            row.addEventListener('dragover', (e) => {
                if (!draggedLessonInfo) return;
                const targetMonth = row.getAttribute('data-month');
                const targetIdx = parseInt(row.getAttribute('data-idx'), 10);
                if (draggedLessonInfo.month === targetMonth && draggedLessonInfo.idx === targetIdx) return;

                e.preventDefault();
                clearDropIndicators();
                const rect = row.getBoundingClientRect();
                const insertAfter = e.clientY >= rect.top + rect.height / 2;
                row.classList.add(insertAfter ? 'drag-over-bottom' : 'drag-over-top');
            });

            row.addEventListener('dragleave', () => {
                row.classList.remove('drag-over-top', 'drag-over-bottom');
            });

            row.addEventListener('drop', (e) => {
                if (!draggedLessonInfo) return;
                e.preventDefault();
                const targetMonth = row.getAttribute('data-month');
                const targetIdx = parseInt(row.getAttribute('data-idx'), 10);
                const rect = row.getBoundingClientRect();
                const insertAfter = e.clientY >= rect.top + rect.height / 2;
                const info = draggedLessonInfo;
                draggedLessonInfo = null;
                clearDropIndicators();
                moveLessonRow(info.month, info.idx, targetMonth, targetIdx, insertAfter);
            });
        });
    }

    // Слушатели строки темы
    function attachTopicRowListeners(row) {
        const handle = row.querySelector('.plan-drag-handle');
        if (handle) {
            handle.addEventListener('mousedown', () => { row.draggable = true; });
            handle.addEventListener('mouseup', () => { row.draggable = false; });
        }

        row.addEventListener('dragstart', (e) => {
            draggedTopicRow = row;
            row.classList.add('is-dragging');
            if (e.dataTransfer) {
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', 'topic');
            }
        });

        row.addEventListener('dragend', () => {
            row.draggable = false;
            row.classList.remove('is-dragging');
            document.querySelectorAll('#topics-list-container .topic-item-row').forEach(r => {
                r.classList.remove('drag-over-top', 'drag-over-bottom');
            });
            draggedTopicRow = null;
        });

        row.addEventListener('dragover', (e) => {
            if (!draggedTopicRow || draggedTopicRow === row) return;
            e.preventDefault();
            document.querySelectorAll('#topics-list-container .topic-item-row').forEach(r => {
                r.classList.remove('drag-over-top', 'drag-over-bottom');
            });
            const rect = row.getBoundingClientRect();
            const insertAfter = e.clientY >= rect.top + rect.height / 2;
            row.classList.add(insertAfter ? 'drag-over-bottom' : 'drag-over-top');
        });

        row.addEventListener('dragleave', () => {
            row.classList.remove('drag-over-top', 'drag-over-bottom');
        });

        row.addEventListener('drop', (e) => {
            if (!draggedTopicRow || draggedTopicRow === row) return;
            e.preventDefault();
            const cont = document.getElementById('topics-list-container');
            if (!cont) return;
            const rect = row.getBoundingClientRect();
            const insertAfter = e.clientY >= rect.top + rect.height / 2;
            cont.insertBefore(draggedTopicRow, insertAfter ? row.nextSibling : row);
            cont.querySelectorAll('.topic-item-row').forEach((r, idx) => {
                r.setAttribute('data-idx', idx);
                const idxSpan = r.querySelector('.topic-idx');
                if (idxSpan) idxSpan.textContent = `${idx + 1}.`;
            });
        });

        function refreshRowReviewPills() {
            const dateInput = row.querySelector('.topic-date-input');
            const completedAt = dateInput ? dateInput.value.trim() : '';
            row.querySelectorAll('.topic-review-pill').forEach(pill => {
                const interval = parseInt(pill.getAttribute('data-review-interval'), 10);
                const isDoneFlag = pill.getAttribute('data-review-done') === '1';
                const tmp = document.createElement('div');
                tmp.innerHTML = buildReviewPillHtml(interval, completedAt, isDoneFlag, true);
                const freshPill = tmp.firstElementChild;
                if (freshPill) {
                    pill.className = freshPill.className;
                    pill.textContent = freshPill.textContent;
                    pill.title = freshPill.title;
                }
            });
            renderSpacedReviewBanner(true);
        }

        const doneCheckbox = row.querySelector('.topic-done-checkbox');
        if (doneCheckbox) {
            doneCheckbox.addEventListener('change', () => {
                const checked = doneCheckbox.checked;
                row.classList.toggle('topic-done', checked);
                const dateInput = row.querySelector('.topic-date-input');
                if (checked) {
                    if (dateInput && !dateInput.value) {
                        dateInput.value = getTodayIsoDate();
                    }
                } else {
                    if (dateInput) dateInput.value = '';
                    row.querySelectorAll('.topic-review-pill').forEach(p => p.setAttribute('data-review-done', '0'));
                }
                refreshRowReviewPills();
            });
        }
        const dateInput = row.querySelector('.topic-date-input');
        if (dateInput) {
            dateInput.addEventListener('change', () => {
                refreshRowReviewPills();
            });
        }
        row.querySelectorAll('.topic-review-pill').forEach(pill => {
            pill.addEventListener('click', () => {
                const next = pill.getAttribute('data-review-done') === '1' ? '0' : '1';
                pill.setAttribute('data-review-done', next);
                refreshRowReviewPills();
            });
        });
        const titleInputEl = row.querySelector('.topic-title-input');
        if (titleInputEl) {
            titleInputEl.addEventListener('change', () => {
                if (row.classList.contains('topic-done')) renderSpacedReviewBanner(true);
            });
        }
        const toggleBtn = row.querySelector('.topic-part-toggle');
        if (toggleBtn) {
            toggleBtn.addEventListener('click', () => {
                const isPart2 = row.classList.toggle('part2-highlight');
                toggleBtn.classList.toggle('active', isPart2);
                toggleBtn.textContent = isPart2 ? '🟣 Часть 2' : '⚪ Часть 1';
            });
        }
        const delBtn = row.querySelector('.btn-delete-topic');
        if (delBtn) {
            delBtn.addEventListener('click', () => {
                row.remove();
                // Перенумеровываем
                document.querySelectorAll('.topic-item-row').forEach((r, idx) => {
                    const idxSpan = r.querySelector('.topic-idx');
                    if (idxSpan) idxSpan.textContent = `${idx + 1}.`;
                });
            });
        }
    }

    // Экранирование HTML
    function escapeHtml(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    // Создание модального окна привязки плана
    function ensureAttachModalExists() {
        if (document.getElementById('modal-attach-plan')) return;

        const dialog = document.createElement('dialog');
        dialog.id = 'modal-attach-plan';
        dialog.className = 'plan-dialog attach-plan-dialog';
        dialog.style.maxWidth = '680px';
        dialog.style.width = '94vw';
        dialog.innerHTML = `
            <div class="plan-modal-wrap" style="max-height:88vh;">
                <div class="plan-modal-header">
                    <div style="display:flex; align-items:center; gap:10px;">
                        <span style="font-size:1.3rem;">🔗</span>
                        <div>
                            <h3 style="font-size:1.15rem; font-weight:800; margin:0;">Привязать методический план</h3>
                            <div style="font-size:0.8rem; color:var(--muted);" id="attach-modal-student-sub">Выбор методического плана для ученика</div>
                        </div>
                    </div>
                    <button type="button" class="modal-close" id="btn-attach-plan-close" style="font-size:1.1rem; padding:4px 8px; border:none; background:transparent; color:var(--muted); cursor:pointer;">✕</button>
                </div>

                <div class="plan-modal-body" id="attach-modal-body" style="padding:20px; overflow-y:auto; max-height:60vh;">
                    <div style="text-align:center; padding:2rem; color:var(--muted);">Загрузка доступных планов...</div>
                </div>

                <div class="plan-modal-footer" style="display:flex; justify-content:space-between; align-items:center; padding:16px 20px; border-top:1px solid var(--line, rgba(255,255,255,0.08));">
                    <button type="button" class="btn btn-secondary" id="btn-attach-plan-cancel">Отмена</button>
                    <button type="button" class="btn btn-emerald" id="btn-attach-plan-submit" disabled>
                        🔗 Привязать выбранный план
                    </button>
                </div>
            </div>
        `;
        document.body.appendChild(dialog);

        document.getElementById('btn-attach-plan-close')?.addEventListener('click', () => dialog.close());
        document.getElementById('btn-attach-plan-cancel')?.addEventListener('click', () => dialog.close());
        dialog.addEventListener('click', (e) => {
            if (e.target === dialog) dialog.close();
        });
    }

    // Открытие окна привязки плана к ученику
    async function openAttachModal(studentId, studentName) {
        injectStyles();
        ensureAttachModalExists();
        await fetchUserRole();

        const dialog = document.getElementById('modal-attach-plan');
        if (!dialog) return;

        const cleanStudentId = studentId ? parseInt(studentId, 10) : null;
        const cleanStudentName = (studentName || 'Ученик').trim();

        const subEl = document.getElementById('attach-modal-student-sub');
        if (subEl) {
            subEl.textContent = `Ученик: ${cleanStudentName} (ID: #${cleanStudentId || '—'})`;
        }

        const bodyEl = document.getElementById('attach-modal-body');
        const submitBtn = document.getElementById('btn-attach-plan-submit');
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = '🔗 Привязать выбранный план';
        }

        if (typeof dialog.showModal === 'function') {
            if (!dialog.open) dialog.showModal();
        } else {
            dialog.setAttribute('open', 'true');
        }

        bodyEl.innerHTML = '<div style="text-align:center; padding:2.5rem; color:var(--muted);">Загрузка методических планов...</div>';

        try {
            const res = await fetch('/api/methodical-plans', { cache: 'no-store' });
            if (!res.ok) throw new Error('Не удалось получить список планов');
            const data = await res.json();
            const plans = data.plans || [];

            if (!plans.length) {
                bodyEl.innerHTML = `
                    <div style="text-align:center; padding:2.5rem 1rem; color:var(--muted);">
                        <div style="font-size:2.5rem; margin-bottom:10px;">📋</div>
                        <h4 style="font-size:1.05rem; font-weight:700; color:var(--ink); margin-bottom:6px;">Нет созданных методических планов</h4>
                        <p style="font-size:0.88rem; max-width:420px; margin:0 auto 16px;">
                            У вас ещё нет ни одного методического плана. Вы можете открыть методический план ученика и заполнить его по шаблону ОГЭ.
                        </p>
                        <button type="button" class="btn btn-secondary btn-sm" id="btn-attach-create-fresh">
                            ➕ Создать новый план для этого ученика
                        </button>
                    </div>
                `;
                document.getElementById('btn-attach-create-fresh')?.addEventListener('click', () => {
                    dialog.close();
                    openMethodicalPlanModal(cleanStudentId, cleanStudentName);
                });
                return;
            }

            let selectedPlanId = null;

            function renderCards() {
                bodyEl.innerHTML = `
                    <p style="font-size:0.86rem; color:var(--muted); margin-bottom:14px;">
                        Выберите методический план, который хотите закрепить за учеником <strong>${escapeHtml(cleanStudentName)}</strong>:
                    </p>
                    <div class="attach-plans-list" style="display:flex; flex-direction:column; gap:8px;">
                        ${plans.map(p => {
                            const isCurrentStudent = (cleanStudentId && (p.studentId === cleanStudentId || (p.student_id && p.student_id === cleanStudentId)));
                            const isOtherStudent = p.studentId && !isCurrentStudent;
                            const isSelected = selectedPlanId === p.id;
                            const topicCount = Array.isArray(p.topics) ? p.topics.length : 0;
                            const plannedCount = p.totalPlanned || 0;

                            let statusBadge = '';
                            if (isCurrentStudent) {
                                statusBadge = '<span class="badge badge-success" style="font-size:0.75rem;">✅ Уже закреплён за этим учеником</span>';
                            } else if (isOtherStudent) {
                                statusBadge = `<span class="badge badge-warning" style="font-size:0.75rem; background:rgba(234, 88, 12, 0.14); color:#ea580c; border:1px solid rgba(234, 88, 12, 0.28);">👤 Закреплён: ${escapeHtml(p.studentName || 'Другой ученик')}</span>`;
                            } else {
                                statusBadge = '<span class="badge badge-secondary" style="font-size:0.75rem;">🌐 Общий / без ученика</span>';
                            }

                            return `
                                <div class="attach-plan-card ${isSelected ? 'selected' : ''}" data-plan-id="${p.id}" style="padding:12px 14px; border-radius:10px; border:1px solid ${isSelected ? 'var(--accent, #ea580c)' : 'var(--line, rgba(255,255,255,0.1))'}; background:${isSelected ? 'rgba(234, 88, 12, 0.08)' : 'rgba(255,255,255,0.03)'}; cursor:pointer; display:flex; align-items:flex-start; gap:12px; transition:all 0.15s ease;">
                                    <input type="radio" name="attachPlanRadio" value="${p.id}" ${isSelected ? 'checked' : ''} style="margin-top:4px; accent-color:var(--accent, #ea580c); cursor:pointer;">
                                    <div style="flex:1; min-width:0;">
                                        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:4px; flex-wrap:wrap;">
                                            <div style="font-weight:700; font-size:0.95rem; color:var(--ink);">${escapeHtml(p.title || 'Методический план')}</div>
                                            <div>${statusBadge}</div>
                                        </div>
                                        <div style="font-size:0.8rem; color:var(--muted); display:flex; gap:12px; flex-wrap:wrap;">
                                            <span>📚 Предмет: <strong>${escapeHtml(p.subject || 'Математика')}</strong></span>
                                            <span>🗓️ Год: <strong>${escapeHtml(p.academicYear || '2026-2027')}</strong></span>
                                            <span>📑 Тем: <strong>${topicCount}</strong></span>
                                            <span>⏱️ Занятий: <strong>${plannedCount}</strong></span>
                                        </div>
                                    </div>
                                </div>
                            `;
                        }).join('')}
                    </div>
                    <div id="attach-conflict-box" style="margin-top:14px;"></div>
                `;

                // Add click listeners to cards
                bodyEl.querySelectorAll('.attach-plan-card').forEach(card => {
                    card.addEventListener('click', () => {
                        const pid = parseInt(card.getAttribute('data-plan-id'), 10);
                        if (pid) {
                            selectedPlanId = pid;
                            onPlanSelected(pid);
                        }
                    });
                });
            }

            function onPlanSelected(pid) {
                renderCards();
                const selPlan = plans.find(p => p.id === pid);
                const conflictBox = document.getElementById('attach-conflict-box');
                const isOtherStudent = selPlan && selPlan.studentId && selPlan.studentId !== cleanStudentId;

                if (conflictBox) {
                    if (isOtherStudent) {
                        conflictBox.innerHTML = `
                            <div style="padding:12px 14px; border-radius:10px; background:rgba(234, 88, 12, 0.08); border:1px solid rgba(234, 88, 12, 0.3);">
                                <div style="font-size:0.85rem; font-weight:700; color:var(--ink); margin-bottom:6px;">
                                    ⚠️ Этот план сейчас закреплён за: <u>${escapeHtml(selPlan.studentName || 'Другой ученик')}</u>
                                </div>
                                <div style="font-size:0.83rem; color:var(--muted); margin-bottom:8px;">
                                    Выберите способ привязки:
                                </div>
                                <label style="display:flex; align-items:center; gap:8px; font-size:0.84rem; color:var(--ink); margin-bottom:6px; cursor:pointer;">
                                    <input type="radio" name="attachModeChoice" value="copy" checked style="accent-color:var(--accent, #ea580c);">
                                    <span><strong>Создать персональную копию</strong> для ${escapeHtml(cleanStudentName)} (сохранит текущий план ${escapeHtml(selPlan.studentName)})</span>
                                </label>
                                <label style="display:flex; align-items:center; gap:8px; font-size:0.84rem; color:var(--ink); cursor:pointer;">
                                    <input type="radio" name="attachModeChoice" value="move" style="accent-color:var(--accent, #ea580c);">
                                    <span><strong>Перепривязать этот план напрямую</strong> (план перейдёт к ${escapeHtml(cleanStudentName)})</span>
                                </label>
                            </div>
                        `;
                    } else {
                        conflictBox.innerHTML = `
                            <div style="padding:10px 14px; border-radius:10px; background:rgba(16, 185, 129, 0.08); border:1px solid rgba(16, 185, 129, 0.25); font-size:0.84rem; color:var(--ink);">
                                ✅ Этот план будет закреплён за учеником <strong>${escapeHtml(cleanStudentName)}</strong>.
                            </div>
                        `;
                    }
                }

                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = isOtherStudent ? '🔗 Привязать план' : '🔗 Закрепить план';
                }
            }

            renderCards();

            // Submit handler
            if (submitBtn) {
                submitBtn.onclick = async () => {
                    if (!selectedPlanId) return;
                    const modeEl = document.querySelector('input[name="attachModeChoice"]:checked');
                    const copyAsNew = modeEl ? (modeEl.value === 'copy') : false;

                    submitBtn.disabled = true;
                    submitBtn.textContent = 'Привязка...';

                    try {
                        // 1. Загружаем полные данные выбранного плана
                        const detailRes = await fetch(`/api/methodical-plans/${selectedPlanId}`, { cache: 'no-store' });
                        if (!detailRes.ok) throw new Error('Не удалось загрузить данные плана');
                        const detailData = await detailRes.json();
                        const basePlan = detailData.plan;
                        if (!basePlan) throw new Error('План не найден');

                        const newTitle = `Методический план · ${cleanStudentName}`;

                        if (copyAsNew) {
                            // Создаем персональную копию для ученика
                            const copyPayload = {
                                studentId: cleanStudentId,
                                studentName: cleanStudentName,
                                title: newTitle,
                                academicYear: basePlan.academicYear || '2026-2027',
                                subject: basePlan.subject || 'Математика',
                                tags: basePlan.tags || ['#Репетиторство', '#Обучение'],
                                goals: basePlan.goals || '',
                                legend: basePlan.legend || '',
                                topics: basePlan.topics || [],
                                monthlyCounts: basePlan.monthlyCounts || {},
                                monthlyLessons: {}
                            };
                            const postRes = await fetch('/api/methodical-plans', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify(copyPayload)
                            });
                            const postData = await postRes.json();
                            if (!postRes.ok || !postData.success) {
                                throw new Error(postData.error || 'Не удалось создать копию плана');
                            }
                        } else {
                            // Перепривязываем существующий план напрямую
                            const updatePayload = {
                                ...basePlan,
                                studentId: cleanStudentId,
                                studentName: cleanStudentName,
                                title: newTitle
                            };
                            const putRes = await fetch(`/api/methodical-plans/${selectedPlanId}`, {
                                method: 'PUT',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify(updatePayload)
                            });
                            const putData = await putRes.json();
                            if (!putRes.ok || !putData.success) {
                                throw new Error(putData.error || 'Не удалось привязать план');
                            }
                        }

                        dialog.close();
                        showToast(`План успешно ${copyAsNew ? 'скопирован и привязан' : 'привязан'} к ученику ${cleanStudentName}!`);

                        // Открываем привязанный план для ученика
                        await openMethodicalPlanModal(cleanStudentId, cleanStudentName);
                    } catch (err) {
                        alert('Ошибка привязки: ' + err.message);
                        submitBtn.disabled = false;
                        submitBtn.textContent = '🔗 Привязать выбранный план';
                    }
                };
            }

        } catch (e) {
            bodyEl.innerHTML = `<div style="text-align:center; padding:2rem; color:var(--danger, #ef4444);">Ошибка загрузки: ${escapeHtml(e.message)}</div>`;
        }
    }

    // Открытие модального окна методического плана
    async function openMethodicalPlanModal(studentId = null, studentName = null, studentSchoolGrade = null) {
        currentActiveStudentGrade = studentSchoolGrade != null ? String(studentSchoolGrade).trim() : null;
        injectStyles();
        ensureModalExists();
        await fetchUserRole();

        const dialog = document.getElementById('modal-methodical-plan');
        if (!dialog) return;

        if (typeof dialog.showModal === 'function') {
            if (!dialog.open) {
                dialog.showModal();
            }
        } else {
            dialog.setAttribute('open', 'true');
        }

        if (!currentUser && !isTeacherUser) {
            const body = document.getElementById('plan-modal-body');
            const statusInd = document.getElementById('plan-status-indicator');
            if (statusInd) statusInd.textContent = 'Гостевой режим';
            if (body) {
                body.innerHTML = `
                    <div style="text-align:center; padding:3rem 1.5rem; display:flex; flex-direction:column; align-items:center; gap:14px;">
                        <div style="font-size:2.2rem;">🔐</div>
                        <div style="font-size:1.05rem; font-weight:700; color:var(--ink);">Методический план доступен после входа</div>
                        <div style="font-size:0.9rem; color:var(--muted); max-width:420px;">
                            Войдите в свой аккаунт ученика или родителя, чтобы увидеть персональный план занятий и пройденные темы.
                        </div>
                        <button type="button" class="btn btn-emerald" id="mp-guest-login-btn" style="margin-top:4px;">
                            Войти в аккаунт
                        </button>
                    </div>
                `;
                document.getElementById('mp-guest-login-btn')?.addEventListener('click', () => {
                    if (typeof dialog.close === 'function' && dialog.open) dialog.close();
                    if (window.AuthSync && typeof window.AuthSync.openModal === 'function') {
                        window.AuthSync.openModal('login');
                    }
                });
            }
            return;
        }

        await loadPlansList(studentId, studentName);
    }

    // Экспорт в глобальное пространство
    const methodicalPlanApi = {
        open: (studentId = null, studentName = null, studentSchoolGrade = null) => openMethodicalPlanModal(studentId, studentName, studentSchoolGrade),
        openModal: (studentId = null, studentName = null, studentSchoolGrade = null) => openMethodicalPlanModal(studentId, studentName, studentSchoolGrade),
        openForStudent: (studentId, studentName, studentSchoolGrade = null) => openMethodicalPlanModal(studentId, studentName, studentSchoolGrade),
        openAttachModal: (studentId, studentName) => openAttachModal(studentId, studentName),
        openLinkModal: (studentId, studentName) => openAttachModal(studentId, studentName),
        attach: (studentId, studentName) => openAttachModal(studentId, studentName),
        loadTemplate: getOgeMathTemplate,
        getReviewSummary: getPlanReviewSummary
    };

    window.MethodicalPlan = methodicalPlanApi;
    window.MethodicalPlanManager = methodicalPlanApi;

    // Автоинициализация кнопок на страницах
    document.addEventListener('DOMContentLoaded', () => {
        injectStyles();

        // Кнопка в шапке / календаре
        document.querySelectorAll('#btn-open-methodical-plan, #btn-open-teacher-methodical-plan, #btn-open-methodical-plan-hero').forEach(btn => {
            btn.addEventListener('click', () => openMethodicalPlanModal());
        });
    });

})();
