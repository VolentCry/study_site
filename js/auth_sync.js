/**
 * Educational Platform «Знания» - Auth & Cloud Synchronization Module
 * Handles user authentication (login/register/logout), signed session cookies,
 * and robust progress synchronization with the SQLite backend.
 * Compatible with PythonAnywhere free tier constraints (512MB quota).
 */

(function () {
    'use strict';

    // Guard against multiple inclusions
    if (window.AuthSync) return;

    const API_BASE = '/api';
    const SYNC_DEBOUNCE_MS = 2500;
    const ACTIVE_USER_STORAGE_KEY = 'study_active_user_id';
    const USER_PROGRESS_STORAGE_KEYS = [
        'loggedInUser',
        'studyUserName',
        'user_xp',
        'studyBonusXp',
        'study_peak_xp',
        'totalSolvedTasks',
        'studyMetrics',
        'studyTrainerRecords',
        'study_trainer_trackers',
        'studyClaimedTrainerGifts',
        'study_boosts_inventory',
        'study_buff_double_xp_until',
        'study_hw_pass_usage_history',
        'study_last_free_spin_ts',
        'study_tower_state',
        'profileAvatarFrame',
        'study_unlocked_frame_cosmic',
        'study_unlocked_frame_emerald',
        'study_unlocked_frame_gargantua',
        'study_unlocked_frame_neon',
        'study_unlocked_frame_solar',
        'oge13_trainer_stats',
        'physics_test_results',
        'bank_solved_tasks',
        'study_oge_roadmap_studied',
        'teacher_hw_draft_tasks',
        'genshin_guaranteed_won',
        'genshin_pity_count',
        'genshin_primogems'
    ];
    let syncTimer = null;
    let currentUser = null;

    function clearUserLocalStorage() {
        try {
            USER_PROGRESS_STORAGE_KEYS.forEach(k => localStorage.removeItem(k));
            localStorage.removeItem(ACTIVE_USER_STORAGE_KEY);
        } catch (e) {}
    }

    function ensureLocalStorageOwner(userId) {
        if (!userId) return;
        try {
            const prevId = localStorage.getItem(ACTIVE_USER_STORAGE_KEY);
            if (prevId && String(prevId) !== String(userId)) {
                clearUserLocalStorage();
            }
            localStorage.setItem(ACTIVE_USER_STORAGE_KEY, String(userId));
        } catch (e) {}
    }

    function resetAuthUiAfterLogout(reloadProtected = true) {
        if (typeof window.refreshProfileExperience === 'function') {
            window.refreshProfileExperience();
        }
        if (typeof window.applyStoredFrame === 'function') {
            window.applyStoredFrame();
        }
        if (typeof window.updateProfileIdentity === 'function') {
            window.updateProfileIdentity('Ученик');
        }
        if (typeof window.initProfileCharts === 'function') {
            window.initProfileCharts();
        }
        updateUIForAuthState();
        window.dispatchEvent(new CustomEvent('study-auth-changed', { detail: null }));
        if (reloadProtected && (window.location.pathname.endsWith('profile.html') || window.location.pathname.endsWith('teacher.html'))) {
            window.location.reload();
        }
    }

    // --- Unified Global Theme Controller ---
    const StudyTheme = {
        get() {
            try {
                return localStorage.getItem('profileTheme') || localStorage.getItem('site_theme') || 'light';
            } catch (e) {
                return 'light';
            }
        },
        set(th, sync = true) {
            const theme = th === 'light' ? 'light' : 'dark';
            try {
                localStorage.setItem('profileTheme', theme);
                localStorage.setItem('site_theme', theme);
            } catch (e) {}
            document.documentElement.setAttribute('data-theme', theme);
            document.documentElement.dataset.theme = theme;
            window.dispatchEvent(new CustomEvent('study-theme-changed', { detail: theme }));
            if (sync && currentUser) {
                scheduleSync(80);
            }
            return theme;
        },
        toggle(sync = true) {
            const next = this.get() === 'dark' ? 'light' : 'dark';
            return this.set(next, sync);
        }
    };
    window.StudyTheme = StudyTheme;

    // Immediately apply theme on script load
    try {
        const curThemeOnLoad = StudyTheme.get();
        document.documentElement.setAttribute('data-theme', curThemeOnLoad);
        document.documentElement.dataset.theme = curThemeOnLoad;
    } catch(e) {}

    let isInitialized = false;

    // --- 1. CSS STYLES FOR AUTH MODAL & HEADER BADGE ---
    const AUTH_STYLES = `
        /* Cloud Auth Dialog */
        .auth-dialog .hidden,
        .auth-dialog [hidden],
        .auth-field.hidden,
        .auth-error-box.hidden {
            display: none !important;
        }
        .auth-dialog {
            border: 1px solid var(--line, rgba(255, 255, 255, 0.15));
            border-radius: var(--r-lg, 24px);
            background: var(--surface-card, var(--surface, #151b2b));
            color: var(--ink, #f8fafc);
            padding: 0;
            max-width: 440px;
            width: calc(100% - 32px);
            box-shadow: 0 25px 60px -15px rgba(0, 0, 0, 0.7), 0 0 0 1px rgba(255, 255, 255, 0.05);
            margin: auto;
            overflow: hidden;
            font-family: var(--f-body, system-ui, sans-serif);
        }
        .auth-dialog::backdrop {
            background: rgba(5, 8, 15, 0.78);
            backdrop-filter: blur(8px);
            -webkit-backdrop-filter: blur(8px);
        }
        .auth-card {
            padding: 28px 24px 24px 24px;
            display: flex;
            flex-direction: column;
            gap: 18px;
        }
        .auth-header {
            display: flex;
            align-items: flex-start;
            justify-content: space-between;
            position: relative;
        }
        .auth-title-group h2 {
            font-family: var(--f-display, system-ui, sans-serif);
            font-size: 1.35rem;
            font-weight: 800;
            color: var(--ink, #fff);
            margin: 0 0 4px 0;
            letter-spacing: -0.02em;
        }
        .auth-title-group p {
            font-size: 0.85rem;
            color: var(--muted, #94a3b8);
            margin: 0;
            line-height: 1.4;
        }
        .auth-close-btn {
            background: rgba(255, 255, 255, 0.06);
            border: 1px solid var(--line, rgba(255, 255, 255, 0.12));
            color: var(--muted, #94a3b8);
            width: 32px;
            height: 32px;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            font-size: 1rem;
            transition: all 0.2s ease;
        }
        .auth-close-btn:hover {
            background: rgba(255, 255, 255, 0.12);
            color: var(--ink, #fff);
            transform: scale(1.05);
        }
        /* Mode Switch Tabs */
        .auth-tabs {
            display: flex;
            background: rgba(0, 0, 0, 0.25);
            border: 1px solid var(--line, rgba(255, 255, 255, 0.08));
            border-radius: var(--r-pill, 9999px);
            padding: 4px;
            gap: 4px;
        }
        .auth-tab-btn {
            flex: 1;
            padding: 8px 14px;
            font-size: 0.85rem;
            font-weight: 700;
            border: none;
            border-radius: var(--r-pill, 9999px);
            background: transparent;
            color: var(--muted, #94a3b8);
            cursor: pointer;
            transition: all 0.2s ease;
            text-align: center;
        }
        .auth-tab-btn.active {
            background: var(--accent, #ff7728);
            color: #ffffff;
            box-shadow: 0 2px 10px var(--accent-glow, rgba(255, 119, 40, 0.3));
        }
        /* Form fields */
        .auth-form {
            display: flex;
            flex-direction: column;
            gap: 14px;
        }
        .auth-field {
            display: flex;
            flex-direction: column;
            gap: 6px;
        }
        .auth-label {
            font-size: 0.8rem;
            font-weight: 700;
            color: var(--ink, #fff);
            text-transform: uppercase;
            letter-spacing: 0.05em;
        }
        .auth-input-wrap {
            position: relative;
            display: flex;
            align-items: center;
        }
        .auth-input {
            width: 100%;
            padding: 10px 14px;
            padding-right: 42px;
            background: rgba(0, 0, 0, 0.2);
            border: 1px solid var(--line, rgba(255, 255, 255, 0.15));
            border-radius: var(--r-sm, 8px);
            color: var(--ink, #fff);
            font-family: inherit;
            font-size: 0.95rem;
            outline: none;
            transition: border-color 0.2s ease, box-shadow 0.2s ease;
        }
        .auth-input:focus {
            border-color: var(--accent, #ff7728);
            box-shadow: 0 0 0 3px var(--accent-glow, rgba(255, 119, 40, 0.2));
        }
        .auth-pwd-toggle {
            position: absolute;
            right: 8px;
            background: transparent;
            border: none;
            color: var(--muted, #94a3b8);
            padding: 6px;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 0.9rem;
            border-radius: 4px;
            transition: color 0.15s;
        }
        .auth-pwd-toggle:hover {
            color: var(--ink, #fff);
        }
        /* Role Segmented Picker */
        .auth-role-picker {
            display: flex;
            gap: 8px;
            background: rgba(255, 255, 255, 0.05);
            border: 1px solid var(--line, rgba(255, 255, 255, 0.12));
            padding: 4px;
            border-radius: 12px;
        }
        .auth-role-btn {
            flex: 1;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 6px;
            padding: 9px 12px;
            font-size: 0.88rem;
            font-weight: 700;
            border-radius: 8px;
            border: 1px solid transparent;
            background: transparent;
            color: var(--muted, #94a3b8);
            cursor: pointer;
            transition: all 0.2s ease;
        }
        .auth-role-btn:hover {
            color: var(--ink, #fff);
            background: rgba(255, 255, 255, 0.06);
        }
        .auth-role-btn.active {
            background: var(--surface-hover, rgba(255, 255, 255, 0.14));
            color: var(--ink, #fff);
            border-color: rgba(255, 255, 255, 0.2);
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.25);
        }
        .auth-error-box {
            padding: 10px 12px;
            background: rgba(239, 68, 68, 0.12);
            border: 1px solid rgba(239, 68, 68, 0.3);
            border-radius: var(--r-sm, 8px);
            font-size: 0.82rem;
            color: #f87171;
            line-height: 1.4;
        }
        .auth-submit-btn {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
            width: 100%;
            padding: 12px 18px;
            background: var(--accent, #ff7728);
            color: #ffffff;
            border: none;
            border-radius: var(--r-pill, 9999px);
            font-size: 0.95rem;
            font-weight: 700;
            font-family: inherit;
            cursor: pointer;
            box-shadow: 0 4px 16px var(--accent-glow, rgba(255, 119, 40, 0.35));
            transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
            margin-top: 6px;
        }
        .auth-submit-btn:hover:not(:disabled) {
            transform: translateY(-1px);
            filter: brightness(1.08);
            box-shadow: 0 6px 22px var(--accent-glow, rgba(255, 119, 40, 0.45));
        }
        .auth-submit-btn:disabled {
            opacity: 0.6;
            cursor: not-allowed;
            transform: none;
        }
        /* Header Auth Trigger Badge */
        .auth-header-btn {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            height: 40px;
            box-sizing: border-box;
            padding: 0 14px;
            font-size: 0.85rem;
            line-height: 1;
            font-weight: 700;
            font-family: var(--f-body, system-ui, sans-serif);
            border-radius: var(--r-pill, 9999px);
            border: 1px solid var(--line, rgba(255, 255, 255, 0.15));
            background: rgba(255, 255, 255, 0.05);
            color: var(--ink, #f8fafc);
            cursor: pointer;
            text-decoration: none;
            transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
            white-space: nowrap;
        }
        .auth-header-btn:hover {
            background: rgba(255, 255, 255, 0.1);
            border-color: var(--accent, #ff7728);
            transform: translateY(-1px);
        }
        .auth-header-btn.is-logged-in {
            border-color: rgba(16, 185, 129, 0.35);
            background: rgba(16, 185, 129, 0.08);
        }
        .auth-header-btn.is-logged-in:hover {
            border-color: rgba(16, 185, 129, 0.6);
            background: rgba(16, 185, 129, 0.15);
        }
        .auth-status-dot {
            width: 7px;
            height: 7px;
            flex-shrink: 0;
            border-radius: 50%;
            background: #94a3b8;
            transition: background 0.2s;
        }
        .unified-auth-btn.is-logged-in .auth-status-dot,
        .auth-header-btn.is-logged-in .auth-status-dot {
            background: #10b981;
            box-shadow: 0 0 8px #10b981;
        }
        /* Unified Profile & Auth Dropdown & Styles */
        .unified-auth-wrap {
            position: relative;
            display: inline-flex;
            align-items: center;
        }
        .unified-auth-btn {
            display: inline-flex !important;
            align-items: center !important;
            gap: 7px !important;
            text-decoration: none !important;
            white-space: nowrap !important;
            cursor: pointer !important;
            transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1) !important;
        }
        .profile-cta.is-logged-in,
        .profile-link.is-logged-in,
        .nav-profile-link.is-logged-in,
        .nav-profile-btn.is-logged-in,
        .menu-profile-btn.is-logged-in,
        .nav-btn-secondary.is-logged-in,
        .auth-header-btn.is-logged-in {
            border: 1px solid rgba(16, 185, 129, 0.45) !important;
            background: rgba(16, 185, 129, 0.08) !important;
            color: var(--ink, var(--text, #f8fafc)) !important;
        }
        .profile-cta.is-logged-in:hover,
        .profile-link.is-logged-in:hover,
        .nav-profile-link.is-logged-in:hover,
        .nav-profile-btn.is-logged-in:hover,
        .menu-profile-btn.is-logged-in:hover,
        .nav-btn-secondary.is-logged-in:hover,
        .auth-header-btn.is-logged-in:hover {
            border-color: rgba(16, 185, 129, 0.75) !important;
            background: rgba(16, 185, 129, 0.16) !important;
            box-shadow: 0 4px 18px rgba(16, 185, 129, 0.25) !important;
        }
                .auth-dropdown-caret {
            width: 12px;
            height: 12px;
            stroke: currentColor;
            opacity: 0.75;
            transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.2s;
            flex-shrink: 0;
            display: inline-block;
            vertical-align: middle;
            margin-left: 3px;
        }
        .unified-auth-wrap:hover .auth-dropdown-caret,
        .unified-auth-wrap.is-open .auth-dropdown-caret {
            transform: rotate(180deg);
            opacity: 1;
        }
        .auth-dropdown-menu {
            display: block;
            opacity: 0;
            visibility: hidden;
            pointer-events: none;
            position: absolute;
            top: calc(100% + 8px);
            right: 0;
            min-width: 220px;
            background: var(--surface-card, var(--surface, #151b2b));
            border: 1px solid var(--line, rgba(255, 255, 255, 0.15));
            border-radius: var(--r, 14px);
            box-shadow: 0 16px 40px rgba(0, 0, 0, 0.55);
            padding: 8px;
            z-index: 10000;
            backdrop-filter: blur(20px);
            -webkit-backdrop-filter: blur(20px);
            transform: translateY(-4px);
            transition: opacity 0.18s cubic-bezier(0.16, 1, 0.3, 1),
                        transform 0.18s cubic-bezier(0.16, 1, 0.3, 1),
                        visibility 0.18s cubic-bezier(0.16, 1, 0.3, 1);
            transition-delay: 0.2s;
        }
        /* Invisible hover bridge to eliminate dead zone between button and dropdown */
        .auth-dropdown-menu::before {
            content: '';
            position: absolute;
            top: -18px;
            left: -20px;
            right: -20px;
            height: 20px;
            background: transparent;
            pointer-events: auto;
        }
        .unified-auth-wrap:hover .auth-dropdown-menu,
        .unified-auth-wrap:focus-within .auth-dropdown-menu,
        .unified-auth-wrap.is-open .auth-dropdown-menu {
            opacity: 1;
            visibility: visible;
            pointer-events: auto;
            transform: translateY(0);
            transition-delay: 0s;
        }
        @media (max-width: 768px) {
            .auth-dropdown-menu {
                display: none !important;
            }
        }
        .auth-dropdown-header {
            padding: 8px 10px 10px;
            border-bottom: 1px solid var(--line, rgba(255, 255, 255, 0.1));
            margin-bottom: 6px;
        }
        .auth-dropdown-user {
            font-weight: 700;
            font-size: 0.95rem;
            color: var(--ink, #ffffff);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        .auth-dropdown-role {
            font-size: 0.78rem;
            color: var(--muted, #94a3b8);
        }
        .auth-dropdown-item {
            display: flex;
            align-items: center;
            gap: 8px;
            width: 100%;
            padding: 8px 10px;
            border-radius: 8px;
            font-size: 0.88rem;
            font-weight: 600;
            color: var(--ink, #f8fafc);
            text-decoration: none;
            background: none;
            border: none;
            cursor: pointer;
            text-align: left;
            transition: background 0.15s, color 0.15s;
            font-family: inherit;
            box-sizing: border-box;
        }
        .auth-dropdown-item:hover {
            background: rgba(255, 255, 255, 0.08);
            color: var(--accent, #ff7728);
        }
        .auth-dropdown-logout-btn {
            color: var(--danger, #ff4757) !important;
            border-top: 1px solid var(--line, rgba(255, 255, 255, 0.08)) !important;
            margin-top: 4px;
            padding-top: 10px;
        }
        .auth-dropdown-logout-btn:hover {
            background: rgba(255, 71, 87, 0.12) !important;
            color: #ff6b81 !important;
        }
        .auth-guest-link-row {
            text-align: center;
            margin-top: 14px;
            padding-top: 12px;
            border-top: 1px solid var(--line, rgba(255, 255, 255, 0.1));
        }
        .auth-guest-link {
            color: var(--muted, #94a3b8);
            font-size: 0.85rem;
            text-decoration: underline;
            text-underline-offset: 3px;
            transition: color 0.2s;
        }
        .auth-guest-link:hover {
            color: var(--ink, #ffffff);
        }
        /* Sync Toast Notification */
        .auth-sync-toast {
            position: fixed;
            bottom: 24px;
            right: 24px;
            z-index: 9999;
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 12px 18px;
            border-radius: var(--r, 16px);
            background: var(--surface-card, var(--surface, #151b2b));
            border: 1px solid var(--line, rgba(255, 255, 255, 0.15));
            color: var(--ink, #fff);
            box-shadow: 0 12px 30px rgba(0, 0, 0, 0.4);
            font-size: 0.85rem;
            font-weight: 600;
            font-family: var(--f-body, system-ui, sans-serif);
            opacity: 0;
            transform: translateY(15px);
            pointer-events: none;
            transition: opacity 0.25s ease, transform 0.25s ease;
        }
        .auth-sync-toast.show {
            opacity: 1;
            transform: translateY(0);
            pointer-events: auto;
        }
        .auth-sync-toast.success {
            border-color: rgba(16, 185, 129, 0.4);
        }
        .auth-sync-toast.error {
            border-color: rgba(239, 68, 68, 0.4);
        }

        /* Standalone button styles for modals across all pages */
        .settings-btn {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
            padding: 10px 16px;
            border-radius: var(--r-sm, 8px);
            font-size: 0.88rem;
            font-weight: 700;
            font-family: inherit;
            cursor: pointer;
            border: none;
            text-decoration: none;
            transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
            box-sizing: border-box;
        }
        .settings-btn:hover {
            transform: translateY(-1px);
        }
        .settings-btn-primary {
            background: var(--accent, #ff7728);
            color: #ffffff !important;
            box-shadow: 0 4px 14px var(--accent-glow, rgba(255, 119, 40, 0.3));
        }
        .settings-btn-primary:hover {
            filter: brightness(1.1);
        }
        .settings-btn-accent {
            background: var(--accent-cyan, #2ce6d6);
            color: #090c13 !important;
        }
        .settings-btn-accent:hover {
            filter: brightness(1.1);
        }
        .settings-btn-secondary {
            background: rgba(255, 255, 255, 0.08);
            color: var(--ink, #f8fafc) !important;
            border: 1px solid var(--line, rgba(255, 255, 255, 0.15));
        }
        .settings-btn-secondary:hover {
            background: rgba(255, 255, 255, 0.14);
        }
        .settings-btn-danger {
            background: rgba(239, 68, 68, 0.15);
            color: #f87171 !important;
            border: 1px solid rgba(239, 68, 68, 0.3);
        }
        .settings-btn-danger:hover {
            background: #ef4444;
            color: #ffffff !important;
        }

        /* Light Mode Specific Overrides */
        [data-theme="light"] .auth-dialog {
            background: #ffffff;
            color: #0f172a;
            border-color: rgba(15, 23, 42, 0.12);
            box-shadow: 0 20px 50px rgba(0, 0, 0, 0.15), 0 0 0 1px rgba(0, 0, 0, 0.08);
        }
        [data-theme="light"] .auth-dropdown-menu {
            background: #ffffff;
            border-color: rgba(15, 23, 42, 0.14);
            box-shadow: 0 16px 40px rgba(15, 23, 42, 0.14);
        }
        [data-theme="light"] .auth-dropdown-header {
            border-bottom-color: rgba(15, 23, 42, 0.1);
        }
        [data-theme="light"] .auth-dropdown-user {
            color: #0f172a;
        }
        [data-theme="light"] .auth-dropdown-role {
            color: #475569;
        }
        [data-theme="light"] .auth-dropdown-item {
            color: #0f172a;
        }
        [data-theme="light"] .auth-dropdown-item:hover {
            background: rgba(15, 23, 42, 0.06);
            color: var(--accent, #ea580c);
        }
        [data-theme="light"] .auth-dropdown-logout-btn {
            color: #dc2626 !important;
            border-top-color: rgba(15, 23, 42, 0.1) !important;
        }
        [data-theme="light"] .auth-dropdown-logout-btn:hover {
            background: rgba(220, 38, 38, 0.08) !important;
            color: #b91c1c !important;
        }
        [data-theme="light"] .auth-sync-toast {
            background: #ffffff;
            color: #0f172a;
            border-color: rgba(15, 23, 42, 0.14);
            box-shadow: 0 12px 30px rgba(15, 23, 42, 0.14);
        }
        [data-theme="light"] .auth-dialog::backdrop {
            background: rgba(15, 23, 42, 0.5);
        }
        [data-theme="light"] .auth-tabs {
            background: #f1f5f9;
            border-color: rgba(15, 23, 42, 0.12);
        }
        [data-theme="light"] .auth-role-picker {
            background: #f1f5f9;
            border-color: #cbd5e1;
        }
        [data-theme="light"] .auth-role-btn {
            color: #475569;
        }
        [data-theme="light"] .auth-role-btn.active {
            background: #ffffff;
            color: #0f172a;
            border-color: #94a3b8;
            box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08);
        }
        [data-theme="light"] .auth-close-btn {
            background: rgba(15, 23, 42, 0.05);
            border-color: rgba(15, 23, 42, 0.1);
            color: #475569;
        }
        [data-theme="light"] .auth-close-btn:hover {
            background: rgba(15, 23, 42, 0.1);
            color: #0f172a;
        }
        [data-theme="light"] .auth-input {
            background: #f8fafc;
            border-color: rgba(15, 23, 42, 0.18);
            color: #0f172a;
        }
        [data-theme="light"] .auth-header-btn {
            background: rgba(15, 23, 42, 0.05);
            border-color: rgba(15, 23, 42, 0.15);
            color: #0f172a;
        }
        [data-theme="light"] .auth-header-btn:hover {
            background: rgba(15, 23, 42, 0.1);
        }
        [data-theme="light"] .profile-cta.is-logged-in,
        [data-theme="light"] .profile-link.is-logged-in,
        [data-theme="light"] .nav-profile-link.is-logged-in,
        [data-theme="light"] .nav-profile-btn.is-logged-in,
        [data-theme="light"] .menu-profile-btn.is-logged-in,
        [data-theme="light"] .nav-btn-secondary.is-logged-in,
        [data-theme="light"] .auth-header-btn.is-logged-in,
        [data-theme="light"] .unified-auth-btn.is-logged-in {
            background: rgba(5, 150, 105, 0.1) !important;
            border-color: rgba(5, 150, 105, 0.35) !important;
            color: #065f46 !important;
        }
        [data-theme="light"] .settings-btn-secondary {
            background: #e2e8f0;
            color: #0f172a;
            border: 1px solid rgba(15, 23, 42, 0.15);
        }
        [data-theme="light"] .settings-btn-secondary:hover {
            background: #cbd5e1;
        }
    `;

    // --- 2. LOCAL STORAGE HARVESTING & APPLICATION ---
    function collectLocalState() {
        let metrics = [];
        try {
            const raw = localStorage.getItem('studyMetrics');
            metrics = raw ? JSON.parse(raw) : [];
            if (!Array.isArray(metrics)) metrics = [];
        } catch (e) {
            metrics = [];
        }

        let trainerRecords = {};
        try {
            if (window.TrainerTracker && typeof window.TrainerTracker.getTrainerRecords === 'function') {
                trainerRecords = window.TrainerTracker.getTrainerRecords();
            } else {
                const raw = localStorage.getItem('studyTrainerRecords');
                trainerRecords = raw ? JSON.parse(raw) : {};
            }
        } catch (e) {
            trainerRecords = {};
        }

        let claimedGifts = {};
        try {
            const raw = localStorage.getItem('studyClaimedTrainerGifts');
            claimedGifts = raw ? JSON.parse(raw) : {};
        } catch (e) {
            claimedGifts = {};
        }

        const bonusXp = parseInt(localStorage.getItem('studyBonusXp') || '0', 10) || 0;

        // Dynamic XP & Solved count calculation from metrics
        let calculatedXp = 0;
        let calculatedSolved = 0;
        try {
            const xpByTask = new Map();
            const solvedSet = new Set();
            metrics.forEach(m => {
                if (!m) return;
                const key = `${m.subject || ''}:${m.taskId || m.taskName || ''}`;
                const pts = m.correct ? 10 : 2;
                xpByTask.set(key, Math.max(xpByTask.get(key) || 0, pts));
                if (m.correct) solvedSet.add(key);
            });
            calculatedXp = [...xpByTask.values()].reduce((sum, pts) => sum + pts, 0) + bonusXp;
            calculatedSolved = solvedSet.size;
        } catch (e) {}

        const userXP = Math.max(
            parseInt(localStorage.getItem('user_xp') || '0', 10) || 0,
            calculatedXp
        );
        const totalSolvedTasks = Math.max(
            parseInt(localStorage.getItem('totalSolvedTasks') || '0', 10) || 0,
            calculatedSolved
        );
        const peakXp = Math.max(
            parseInt(localStorage.getItem('study_peak_xp') || '0', 10) || 0,
            userXP
        );

        let boostsInventory = {};
        try {
            const raw = localStorage.getItem('study_boosts_inventory');
            boostsInventory = raw ? JSON.parse(raw) : {};
        } catch (e) {}

        let towerStats = {};
        try {
            const raw = localStorage.getItem('study_tower_state');
            towerStats = raw ? JSON.parse(raw) : {};
        } catch (e) {}

        try {
            localStorage.setItem('user_xp', String(userXP));
            localStorage.setItem('study_peak_xp', String(peakXp));
            localStorage.setItem('totalSolvedTasks', String(totalSolvedTasks));
        } catch (e) {}
        const avatarFrame = localStorage.getItem('profileAvatarFrame') || 'orbit';
        const theme = localStorage.getItem('profileTheme') || 'light';
        let userName = localStorage.getItem('studyUserName') || localStorage.getItem('loggedInUser');
        if ((!userName || userName === 'Ученик') && currentUser) {
            userName = currentUser.displayName || currentUser.username;
            try {
                localStorage.setItem('studyUserName', userName);
                localStorage.setItem('loggedInUser', userName);
            } catch(e) {}
        }
        if (!userName) userName = 'Ученик';

        return {
            userName,
            avatarFrame,
            userXP,
            peakXp,
            bonusXp,
            totalSolvedTasks,
            theme,
            metrics,
            trainerRecords,
            claimedGifts,
            boostsInventory,
            towerStats
        };
    }

    function applyServerState(data) {
        if (!data || typeof data !== 'object') return;

        // Display name
        if (data.userName) {
            localStorage.setItem('studyUserName', String(data.userName).trim());
            localStorage.setItem('loggedInUser', String(data.userName).trim());
        }

        // Metrics (attempts array) - keep union / non-destructive
        if (Array.isArray(data.metrics) && data.metrics.length > 0) {
            try {
                const localRaw = localStorage.getItem('studyMetrics');
                const localMetrics = localRaw ? JSON.parse(localRaw) : [];
                if (data.metrics.length >= localMetrics.length) {
                    localStorage.setItem('studyMetrics', JSON.stringify(data.metrics));
                }
            } catch (e) {
                localStorage.setItem('studyMetrics', JSON.stringify(data.metrics));
            }
        }

        // XP, solved tasks & bonus XP synchronization
        if (typeof data.userXP === 'number') {
            const curXp = parseInt(localStorage.getItem('user_xp') || '0', 10) || 0;
            const finalXp = Math.max(curXp, data.userXP);
            localStorage.setItem('user_xp', String(finalXp));
        }
        if (typeof data.totalSolvedTasks === 'number') {
            const curSolved = parseInt(localStorage.getItem('totalSolvedTasks') || '0', 10) || 0;
            const finalSolved = Math.max(curSolved, data.totalSolvedTasks);
            localStorage.setItem('totalSolvedTasks', String(finalSolved));
        }
        if (typeof data.bonusXp === 'number') {
            const curBonus = parseInt(localStorage.getItem('studyBonusXp') || '0', 10) || 0;
            localStorage.setItem('studyBonusXp', String(Math.max(curBonus, data.bonusXp)));
        }

        // Trainer records (max streak, level etc.)
        if (data.trainerRecords && typeof data.trainerRecords === 'object') {
            try {
                const localRaw = localStorage.getItem('studyTrainerRecords');
                const localRecords = localRaw ? JSON.parse(localRaw) : {};
                const merged = Object.assign({}, localRecords, data.trainerRecords);
                localStorage.setItem('studyTrainerRecords', JSON.stringify(merged));
            } catch (e) {
                localStorage.setItem('studyTrainerRecords', JSON.stringify(data.trainerRecords));
            }
        }

        // Claimed gifts
        if (data.claimedGifts && typeof data.claimedGifts === 'object') {
            try {
                const localRaw = localStorage.getItem('studyClaimedTrainerGifts');
                const localGifts = localRaw ? JSON.parse(localRaw) : {};
                const merged = Object.assign({}, localGifts, data.claimedGifts);
                localStorage.setItem('studyClaimedTrainerGifts', JSON.stringify(merged));
            } catch (e) {
                localStorage.setItem('studyClaimedTrainerGifts', JSON.stringify(data.claimedGifts));
            }
        }

        // Total solved tasks: take higher value
        const localSolved = parseInt(localStorage.getItem('totalSolvedTasks') || '0', 10) || 0;
        const serverSolved = parseInt(data.totalSolvedTasks || 0, 10);
        localStorage.setItem('totalSolvedTasks', String(Math.max(localSolved, serverSolved)));

        // User XP: take higher value
        const localXp = parseInt(localStorage.getItem('user_xp') || '0', 10) || 0;
        const serverXp = parseInt(data.userXP || 0, 10);
        localStorage.setItem('user_xp', String(Math.max(localXp, serverXp)));

        // Bonus XP: take higher value
        const localBonus = parseInt(localStorage.getItem('studyBonusXp') || '0', 10) || 0;
        const serverBonus = parseInt(data.bonusXp || 0, 10);
        localStorage.setItem('studyBonusXp', String(Math.max(localBonus, serverBonus)));

        // Peak XP & level preservation
        if (typeof data.peakXp === 'number' || typeof data.peak_xp === 'number') {
            const serverPeak = typeof data.peakXp === 'number' ? data.peakXp : data.peak_xp;
            const curPeak = parseInt(localStorage.getItem('study_peak_xp') || '0', 10) || 0;
            const finalPeak = Math.max(curPeak, serverPeak);
            localStorage.setItem('study_peak_xp', String(finalPeak));
        }

        // Boosts inventory & Tower state
        if (data.boostsInventory && typeof data.boostsInventory === 'object') {
            try {
                const localRaw = localStorage.getItem('study_boosts_inventory');
                const localBoosts = localRaw ? JSON.parse(localRaw) : {};
                const merged = Object.assign({}, localBoosts, data.boostsInventory);
                localStorage.setItem('study_boosts_inventory', JSON.stringify(merged));
            } catch (e) {
                localStorage.setItem('study_boosts_inventory', JSON.stringify(data.boostsInventory));
            }
        }
        if (data.towerStats && typeof data.towerStats === 'object') {
            try {
                const localRaw = localStorage.getItem('study_tower_state');
                const localTower = localRaw ? JSON.parse(localRaw) : {};
                const merged = Object.assign({}, localTower, data.towerStats);
                localStorage.setItem('study_tower_state', JSON.stringify(merged));
            } catch (e) {
                localStorage.setItem('study_tower_state', JSON.stringify(data.towerStats));
            }
        }

        // Avatar frame
        if (data.avatarFrame && typeof data.avatarFrame === 'string') {
            localStorage.setItem('profileAvatarFrame', data.avatarFrame);
        }

        // Theme
        if (data.theme && typeof data.theme === 'string') {
            const serverTh = data.theme === 'light' ? 'light' : 'dark';
            localStorage.setItem('profileTheme', serverTh);
            localStorage.setItem('site_theme', serverTh);
            document.documentElement.setAttribute('data-theme', serverTh);
            document.documentElement.dataset.theme = serverTh;
            window.dispatchEvent(new CustomEvent('study-theme-changed', { detail: serverTh }));
        }

        // Refresh UI components if functions exist
        if (typeof window.refreshProfileExperience === 'function') {
            window.refreshProfileExperience();
        }
        if (typeof window.applyStoredFrame === 'function') {
            window.applyStoredFrame();
        }
        if (typeof window.updateProfileIdentity === 'function') {
            window.updateProfileIdentity(data.userName);
        }
        if (typeof window.initProfileCharts === 'function') {
            window.initProfileCharts();
        }

        // Fire custom sync event
        window.dispatchEvent(new CustomEvent('study-cloud-synced', { detail: data }));
    }

    // --- 3. TOAST NOTIFICATIONS ---
    function showToast(message, type = 'success', duration = 3000) {
        let toast = document.getElementById('auth-sync-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'auth-sync-toast';
            toast.className = 'auth-sync-toast';
            document.body.appendChild(toast);
        }

        const icon = type === 'success' ? '☁️' : '⚠️';
        toast.className = `auth-sync-toast ${type} show`;
        toast.innerHTML = '';
        const iconSpan = document.createElement('span');
        iconSpan.textContent = icon;
        const msgSpan = document.createElement('span');
        msgSpan.textContent = message == null ? '' : String(message);
        toast.append(iconSpan, ' ', msgSpan);

        clearTimeout(toast.__timer);
        toast.__timer = setTimeout(() => {
            toast.classList.remove('show');
        }, duration);
    }

    // --- 4. API CLIENT CALLS ---
    async function safeParseJson(res, defaultErrMsg) {
        let text = '';
        try {
            text = await res.text();
        } catch (e) {
            text = '';
        }

        let data = null;
        if (text) {
            try {
                data = JSON.parse(text);
            } catch (e) {
                // Сервер вернул не JSON (например, HTML 502/504 или пустой ответ)
            }
        }

        if (!res.ok) {
            if (data && data.error) {
                throw new Error(data.error);
            }
            if (res.status === 404) {
                throw new Error('Маршрут API не найден (404). Проверьте запуск сервера Flask.');
            }
            if (res.status === 405) {
                throw new Error('Метод не разрешён (405). Возможно, сайт открыт через статический веб-сервер вместо Flask.');
            }
            if (res.status === 502 || res.status === 503 || res.status === 504) {
                throw new Error(`Сервер недоступен (${res.status}). Перезагрузите веб-приложение (Reload) на вкладке Web хостинга.`);
            }
            if (res.status >= 500) {
                throw new Error(`Внутренняя ошибка сервера (${res.status}). Проверьте error.log в панели хостинга.`);
            }
            throw new Error(defaultErrMsg || `Ошибка запроса (HTTP ${res.status})`);
        }

        if (!data) {
            throw new Error(defaultErrMsg || 'Сервер вернул пустой ответ.');
        }

        return data;
    }

    async function apiCheckMe() {
        try {
            const res = await fetch(`${API_BASE}/auth/me`, { cache: 'no-store' });
            if (!res.ok) return { loggedIn: false };
            return await safeParseJson(res, 'Ошибка проверки авторизации');
        } catch (e) {
            return { loggedIn: false, error: e.message };
        }
    }

    async function apiRegister(username, password, displayName, localData, role = 'student', parentCode = null) {
        const payload = { username, password, displayName, localData, role };
        if (parentCode) payload.parentCode = parentCode;
        const res = await fetch(`${API_BASE}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        return await safeParseJson(res, 'Ошибка при регистрации');
    }

    async function apiLinkStudent(parentCode) {
        const res = await fetch(`${API_BASE}/parent/link-student`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ parentCode })
        });
        return await safeParseJson(res, 'Не удалось привязать ученика');
    }

    async function apiUnlinkStudent(studentId) {
        const res = await fetch(`${API_BASE}/parent/unlink-student`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ studentId })
        });
        return await safeParseJson(res, 'Не удалось отвязать ученика');
    }

    async function apiGetParentDashboard(studentId = null) {
        const url = studentId ? `${API_BASE}/parent/dashboard?studentId=${studentId}` : `${API_BASE}/parent/dashboard`;
        const res = await fetch(url, { cache: 'no-store' });
        return await safeParseJson(res, 'Не удалось загрузить данные кабинета');
    }

    async function apiLogin(username, password) {
        const res = await fetch(`${API_BASE}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        return await safeParseJson(res, 'Неверный логин или пароль');
    }

    async function apiLogout() {
        const res = await fetch(`${API_BASE}/auth/logout`, { method: 'POST' });
        return await safeParseJson(res, 'Ошибка при выходе из аккаунта');
    }

    async function apiGetUserData() {
        const res = await fetch(`${API_BASE}/user/data`, { cache: 'no-store' });
        const data = await safeParseJson(res, 'Не удалось загрузить данные');
        return data.data;
    }

    async function apiSaveUserData(payload) {
        const res = await fetch(`${API_BASE}/user/sync`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        return await safeParseJson(res, 'Ошибка синхронизации');
    }

    // Helper: Determine root relative URL for links
    function getSiteRootUrl(subpath) {
        if (window.location.protocol.startsWith('http')) {
            return '/' + subpath.replace(/^\//, '');
        }
        const pathParts = window.location.pathname.replace(/\\/g, '/').split('/').filter(Boolean);
        const studySiteIdx = pathParts.findIndex(p => p.toLowerCase() === 'study_site');
        if (studySiteIdx !== -1) {
            const depth = pathParts.length - 1 - studySiteIdx;
            const prefix = depth > 0 ? '../'.repeat(depth) : './';
            return prefix + subpath.replace(/^\//, '');
        }
        const depth = Math.max(0, pathParts.length - 1);
        return (depth > 0 ? '../'.repeat(depth) : './') + subpath.replace(/^\//, '');
    }

    // --- 5. DOM MODAL INJECTION & LOGIC ---
    function ensureModalInDOM() {
        if (document.getElementById('auth-modal')) return;

        // Inject Styles
        if (!document.getElementById('auth-sync-styles')) {
            const styleEl = document.createElement('style');
            styleEl.id = 'auth-sync-styles';
            styleEl.textContent = AUTH_STYLES;
            document.head.appendChild(styleEl);
        }

        const dialog = document.createElement('dialog');
        dialog.id = 'auth-modal';
        dialog.className = 'auth-dialog';
        dialog.setAttribute('aria-labelledby', 'auth-modal-title');

        dialog.innerHTML = `
            <div class="auth-card">
                <div class="auth-header">
                    <div class="auth-title-group">
                        <h2 id="auth-modal-title">Вход в аккаунт</h2>
                        <p id="auth-modal-subtitle">Синхронизация прогресса и званий с базой данных</p>
                    </div>
                    <button type="button" class="auth-close-btn" id="auth-modal-close" aria-label="Закрыть">✕</button>
                </div>

                <div class="auth-tabs" role="tablist">
                    <button type="button" class="auth-tab-btn active" id="auth-tab-login" role="tab" aria-selected="true">Вход</button>
                    <button type="button" class="auth-tab-btn" id="auth-tab-register" role="tab" aria-selected="false">Регистрация</button>
                </div>

                <form class="auth-form" id="auth-form">
                    <div class="auth-field hidden" id="auth-field-role" style="display: none;">
                        <label class="auth-label">Выберите роль:</label>
                        <div class="auth-role-picker" role="radiogroup" aria-label="Роль пользователя">
                            <button type="button" class="auth-role-btn active" id="auth-role-student" data-role="student" role="radio" aria-checked="true">
                                🎓 Ученик
                            </button>
                            <button type="button" class="auth-role-btn" id="auth-role-parent" data-role="parent" role="radio" aria-checked="false">
                                👨‍👩‍👧 Родитель
                            </button>
                        </div>
                    </div>

                    <div class="auth-field">
                        <label class="auth-label" for="auth-input-username">Имя пользователя (Логин)</label>
                        <div class="auth-input-wrap">
                            <input class="auth-input" type="text" id="auth-input-username" name="username" required autocomplete="username" placeholder="Буквы, цифры (от 3 симв.)">
                        </div>
                    </div>

                    <div class="auth-field hidden" id="auth-field-display-name" style="display: none;">
                        <label class="auth-label" for="auth-input-display-name">Отображаемое имя (необязательно)</label>
                        <div class="auth-input-wrap">
                            <input class="auth-input" type="text" id="auth-input-display-name" name="displayName" placeholder="Например: Алексей">
                        </div>
                    </div>

                    <div class="auth-field">
                        <label class="auth-label" for="auth-input-password">Пароль</label>
                        <div class="auth-input-wrap">
                            <input class="auth-input" type="password" id="auth-input-password" name="password" required autocomplete="current-password" placeholder="Минимум 6 символов">
                            <button type="button" class="auth-pwd-toggle" id="auth-pwd-toggle" title="Показать/скрыть пароль" aria-label="Показать пароль">👁️</button>
                        </div>
                    </div>

                    <div class="auth-field hidden" id="auth-field-parent-code" style="display: none;">
                        <label class="auth-label" for="auth-input-parent-code">Код ребёнка (необязательно)</label>
                        <div class="auth-input-wrap">
                            <input class="auth-input" type="text" id="auth-input-parent-code" name="parentCode" placeholder="STU-XXXXX" maxlength="15" autocomplete="off" style="text-transform: uppercase; font-family: monospace; font-weight: 700; letter-spacing: 0.05em;">
                        </div>
                        <div style="font-size: 0.78rem; color: var(--muted, #94a3b8); margin-top: 4px; line-height: 1.35;">
                            Индивидуальный код из профиля ученика (раздел «Настройки»). Вы также сможете ввести его позже в профиле.
                        </div>
                    </div>

                    <div class="auth-error-box hidden" id="auth-error-box" role="alert"></div>

                    <button type="submit" class="auth-submit-btn" id="auth-submit-btn">
                        <span id="auth-submit-text">Войти</span>
                    </button>
                    <div class="auth-guest-link-row">
                        <a href="${getSiteRootUrl('profile.html')}" class="auth-guest-link" id="auth-guest-profile-link">Или перейти в гостевой профиль без входа →</a>
                    </div>
                </form>
            </div>
        `;

        document.body.appendChild(dialog);

        // Bind Modal Events
        const closeBtn = dialog.querySelector('#auth-modal-close');
        closeBtn.addEventListener('click', () => dialog.close());

        dialog.addEventListener('click', (e) => {
            if (e.target === dialog) dialog.close();
        });

        // Tab Switching
        const tabLogin = dialog.querySelector('#auth-tab-login');
        const tabRegister = dialog.querySelector('#auth-tab-register');
        const fieldRole = dialog.querySelector('#auth-field-role');
        const fieldParentCode = dialog.querySelector('#auth-field-parent-code');
        const roleBtnStudent = dialog.querySelector('#auth-role-student');
        const roleBtnParent = dialog.querySelector('#auth-role-parent');
        const fieldDisplayName = dialog.querySelector('#auth-field-display-name');
        const titleEl = dialog.querySelector('#auth-modal-title');
        const submitText = dialog.querySelector('#auth-submit-text');
        const errorBox = dialog.querySelector('#auth-error-box');

        function setRegisterRole(role) {
            if (role === 'parent') {
                if (roleBtnParent) {
                    roleBtnParent.classList.add('active');
                    roleBtnParent.setAttribute('aria-checked', 'true');
                }
                if (roleBtnStudent) {
                    roleBtnStudent.classList.remove('active');
                    roleBtnStudent.setAttribute('aria-checked', 'false');
                }
                if (fieldParentCode) {
                    fieldParentCode.classList.remove('hidden');
                    fieldParentCode.style.display = 'flex';
                }
            } else {
                if (roleBtnStudent) {
                    roleBtnStudent.classList.add('active');
                    roleBtnStudent.setAttribute('aria-checked', 'true');
                }
                if (roleBtnParent) {
                    roleBtnParent.classList.remove('active');
                    roleBtnParent.setAttribute('aria-checked', 'false');
                }
                if (fieldParentCode) {
                    fieldParentCode.classList.add('hidden');
                    fieldParentCode.style.display = 'none';
                }
            }
        }

        if (roleBtnStudent) {
            roleBtnStudent.addEventListener('click', () => setRegisterRole('student'));
        }
        if (roleBtnParent) {
            roleBtnParent.addEventListener('click', () => setRegisterRole('parent'));
        }

        function switchMode(mode) {
            errorBox.classList.add('hidden');
            errorBox.textContent = '';
            if (mode === 'register') {
                tabLogin.classList.remove('active');
                tabLogin.setAttribute('aria-selected', 'false');
                tabRegister.classList.add('active');
                tabRegister.setAttribute('aria-selected', 'true');
                if (fieldRole) {
                    fieldRole.classList.remove('hidden');
                    fieldRole.style.display = 'flex';
                }
                fieldDisplayName.classList.remove('hidden');
                fieldDisplayName.style.display = 'flex';
                titleEl.textContent = 'Создание аккаунта';
                submitText.textContent = 'Зарегистрироваться';
                // По умолчанию роль Ученик
                setRegisterRole('student');
            } else {
                tabRegister.classList.remove('active');
                tabRegister.setAttribute('aria-selected', 'false');
                tabLogin.classList.add('active');
                tabLogin.setAttribute('aria-selected', 'true');
                if (fieldRole) {
                    fieldRole.classList.add('hidden');
                    fieldRole.style.display = 'none';
                }
                if (fieldParentCode) {
                    fieldParentCode.classList.add('hidden');
                    fieldParentCode.style.display = 'none';
                }
                fieldDisplayName.classList.add('hidden');
                fieldDisplayName.style.display = 'none';
                titleEl.textContent = 'Вход в аккаунт';
                submitText.textContent = 'Войти';
            }
        }
        dialog.switchMode = switchMode;

        tabLogin.addEventListener('click', () => switchMode('login'));
        tabRegister.addEventListener('click', () => switchMode('register'));

        // Password visibility toggle
        const pwdInput = dialog.querySelector('#auth-input-password');
        const pwdToggle = dialog.querySelector('#auth-pwd-toggle');
        pwdToggle.addEventListener('click', () => {
            const isText = pwdInput.type === 'text';
            pwdInput.type = isText ? 'password' : 'text';
            pwdToggle.textContent = isText ? '👁️' : '🔒';
        });

        // Form Submit Handler
        const form = dialog.querySelector('#auth-form');
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const isReg = tabRegister.classList.contains('active');
            const username = dialog.querySelector('#auth-input-username').value.trim();
            const password = pwdInput.value;
            const displayName = isReg ? dialog.querySelector('#auth-input-display-name').value.trim() : '';

            errorBox.classList.add('hidden');
            errorBox.textContent = '';
            const submitBtn = dialog.querySelector('#auth-submit-btn');
            submitBtn.disabled = true;
            submitText.textContent = isReg ? 'Регистрация...' : 'Вход...';

            try {
                if (isReg) {
                    const activeRoleBtn = dialog.querySelector('.auth-role-btn.active');
                    const role = (activeRoleBtn && activeRoleBtn.dataset.role === 'parent') ? 'parent' : 'student';
                    let parentCode = null;
                    if (role === 'parent') {
                        const pCodeInput = dialog.querySelector('#auth-input-parent-code');
                        parentCode = pCodeInput ? pCodeInput.value.trim().toUpperCase() : null;
                    }
                    // Гостевой прогресс не переносится в новый аккаунт — создаём чистый профиль
                    const res = await apiRegister(username, password, displayName, null, role, parentCode);
                    currentUser = res.user;
                    clearUserLocalStorage();
                    ensureLocalStorageOwner(currentUser.id);
                    const authDisplayName = res.user.displayName || res.user.username;
                    localStorage.setItem('studyUserName', authDisplayName);
                    localStorage.setItem('loggedInUser', authDisplayName);
                    if (role === 'parent') {
                        showToast(`Добро пожаловать в кабинет родителя, ${authDisplayName}!`, 'success');
                    } else {
                        showToast(`Добро пожаловать, ${authDisplayName}!`, 'success');
                    }
                    dialog.close();
                    form.reset();
                    updateUIForAuthState();
                    if (role === 'parent') {
                        // Перезагрузка или переход в профиль для отрисовки родительского кабинета
                        if (window.location.pathname.endsWith('profile.html')) {
                            window.location.reload();
                        } else {
                            window.location.href = getSiteRootUrl('profile.html');
                        }
                        return;
                    }
                } else {
                    const res = await apiLogin(username, password);
                    currentUser = res.user;
                    ensureLocalStorageOwner(currentUser.id);
                    const authDisplayName = res.user.displayName || res.user.username;
                    localStorage.setItem('studyUserName', authDisplayName);
                    localStorage.setItem('loggedInUser', authDisplayName);
                    if (res.data) {
                        applyServerState(res.data);
                    }
                    localStorage.setItem('studyUserName', authDisplayName);
                    localStorage.setItem('loggedInUser', authDisplayName);
                    showToast(`Вы вошли как ${authDisplayName}`, 'success');
                    dialog.close();
                    form.reset();
                    updateUIForAuthState();
                    if (currentUser && currentUser.role === 'parent' && window.location.pathname.endsWith('profile.html')) {
                        window.location.reload();
                        return;
                    }
                }
            } catch (err) {
                errorBox.textContent = err.message || 'Произошла непредвиденная ошибка';
                errorBox.classList.remove('hidden');
            } finally {
                submitBtn.disabled = false;
                submitText.textContent = isReg ? 'Зарегистрироваться' : 'Войти';
            }
        });
    }

    // --- 6. HEADER & SETTINGS UI INTEGRATION ---
    function escapeHtml(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function setupHeaderAuthProfileButton() {
        const isProfilePage = window.location.pathname.endsWith('profile.html') || window.location.pathname.endsWith('/profile');

        const isCandidateHeaderLink = (link) => {
            if (link.closest('footer, .footer, .page-footer, .site-footer')) return false;
            if (link.closest('.mobile-dock, .mobile-nav-dock')) return false;
            if (link.closest('dialog, .auth-dialog, #auth-modal')) return false;
            if (link.classList.contains('brand') || link.closest('.brand, .nav-brand')) return false;
            const txt = (link.textContent || '').trim();
            if (txt.includes('←') || txt.includes('Вернуться') || txt.includes('Назад')) return false;
            if (link.classList.contains('back-link') || link.classList.contains('nav-back')) return false;
            if (link.closest('#hero, .hero, .hero-content, .hero-actions, .promo-banner')) return false;
            return true;
        };

        const allCandidateSelectors = '#header-profile-link, .profile-cta, .nav-profile-link, .profile-link, .nav-profile-btn, .menu-profile-btn, .nav-btn[href*="profile.html"], .nav-btn-secondary[href*="profile.html"], a[href*="profile.html"]';
        const candidateLinks = Array.from(document.querySelectorAll(allCandidateSelectors)).filter(isCandidateHeaderLink);

        if (candidateLinks.length > 0) {
            candidateLinks.forEach(link => {
                if (link.dataset.unifiedAuthBound) return;
                link.dataset.unifiedAuthBound = 'true';
                link.classList.add('unified-auth-btn');

                // If link doesn't already have a button style class, add auth-header-btn
                if (!link.classList.contains('profile-cta') &&
                    !link.classList.contains('nav-profile-btn') &&
                    !link.classList.contains('nav-profile-link') &&
                    !link.classList.contains('profile-link') &&
                    !link.classList.contains('menu-profile-btn') &&
                    !link.classList.contains('nav-btn') &&
                    !link.classList.contains('nav-btn-secondary')) {
                    link.classList.add('auth-header-btn');
                }

                link.href = getSiteRootUrl('profile.html');

                // Wrap in .unified-auth-wrap if not already wrapped
                if (!link.parentElement.classList.contains('unified-auth-wrap')) {
                    const wrap = document.createElement('div');
                    wrap.className = 'unified-auth-wrap';
                    link.parentNode.insertBefore(wrap, link);
                    wrap.appendChild(link);
                }

                link.addEventListener('click', (e) => {
                    if (!currentUser) {
                        e.preventDefault();
                        openModal('login');
                    }
                });
            });
            return;
        }

        if (isProfilePage) {
            return;
        }

        // On other pages with an action container, inject single unified button
        const containers = document.querySelectorAll('.header-actions, .nav-actions');
        containers.forEach(container => {
            if (container.querySelector('.unified-auth-btn, .auth-header-btn')) return;

            const wrap = document.createElement('div');
            wrap.className = 'unified-auth-wrap';

            const link = document.createElement('a');
            link.href = getSiteRootUrl('profile.html');
            link.className = 'auth-header-btn unified-auth-btn';
            link.dataset.unifiedAuthBound = 'true';
            link.innerHTML = `
                <svg class="profile-cta-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                <span class="auth-btn-text">Войти</span>
            `;

            link.addEventListener('click', (e) => {
                if (!currentUser) {
                    e.preventDefault();
                    openModal('login');
                }
            });

            wrap.appendChild(link);
            container.appendChild(wrap);
        });
    }

    function updateUIForAuthState() {
        const isTeacherPage = window.location.pathname.endsWith('teacher.html') || window.location.pathname.endsWith('/teacher');
        const isTeacher = (currentUser && (currentUser.role === 'teacher' || currentUser.role === 'admin')) || isTeacherPage;
        document.querySelectorAll('.teacher-only-link').forEach(el => {
            el.classList.toggle('hidden', !isTeacher);
        });

        const localXP = parseInt(localStorage.getItem('user_xp') || '0', 10);
        const xpText = `XP +${localXP}`;

        const unifiedButtons = document.querySelectorAll(
            '.unified-auth-btn, #header-profile-link, .profile-cta, .nav-profile-link, .profile-link, .nav-profile-btn, .menu-profile-btn, .nav-btn-secondary, .auth-header-btn'
        );

        unifiedButtons.forEach(btn => {
            const wrap = btn.closest('.unified-auth-wrap') || btn.parentElement;
            let dropdown = wrap ? wrap.querySelector('.auth-dropdown-menu') : null;

            if (currentUser) {
                btn.classList.add('is-logged-in');
                const displayName = currentUser.displayName || currentUser.username;
                const isParent = currentUser.role === 'parent';
                const hideXp = isTeacher || isParent;
                const roleLabel = isTeacher ? 'Учитель' : (isParent ? 'Родитель' : 'Ученик');
                const roleBadge = isTeacher ? '🎓 ' : (isParent ? '👨‍👩‍👧 ' : '');
                btn.title = `Личный кабинет: ${displayName} (${roleLabel}). Нажмите для перехода`;

                const inner = btn.querySelector('.profile-cta-inner');
                const xpEl = btn.querySelector('.xp-badge, #header-xp-badge, .xp-counter, #nav-xp-badge');

                const caretSvg = `<svg class="auth-dropdown-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;

                if (inner) {
                    inner.innerHTML = `
                        <span class="auth-status-dot"></span>
                        <span class="profile-cta-text">${roleBadge}${escapeHtml(displayName)}</span>
                        ${caretSvg}
                    `;
                } else {
                    btn.innerHTML = `
                        <span class="auth-status-dot"></span>
                        <span class="auth-btn-text">${roleBadge}${escapeHtml(displayName)}</span>
                        ${caretSvg}
                        ${(!hideXp && xpEl) ? xpEl.outerHTML : (!hideXp ? `<span class="xp-badge">${xpText}</span>` : '')}
                    `;
                }

                if (xpEl) {
                    if (hideXp) {
                        xpEl.style.display = 'none';
                    } else {
                        xpEl.style.display = '';
                        xpEl.textContent = xpText;
                    }
                }

                // Attach dropdown menu inside wrap
                if (wrap && !dropdown) {
                    dropdown = document.createElement('div');
                    dropdown.className = 'auth-dropdown-menu';
                    wrap.appendChild(dropdown);
                }

                if (dropdown) {
                    dropdown.innerHTML = `
                        <div class="auth-dropdown-header">
                            <div class="auth-dropdown-user">${escapeHtml(displayName)}</div>
                            <div class="auth-dropdown-role">@${escapeHtml(currentUser.username)} · ${roleLabel}</div>
                        </div>
                        <a href="${getSiteRootUrl('profile.html')}" class="auth-dropdown-item">
                            <span>👤 Личный кабинет</span>
                        </a>
                        ${isTeacher ? `
                        <a href="${getSiteRootUrl('teacher.html')}" class="auth-dropdown-item">
                            <span>🎓 Панель учителя</span>
                        </a>
                        ` : ''}
                        <button type="button" class="auth-dropdown-item auth-dropdown-theme-btn">
                            <span>${StudyTheme.get() === 'dark' ? '☀️ Светлая тема' : '🌙 Тёмная тема'}</span>
                        </button>
                        <button type="button" class="auth-dropdown-item auth-dropdown-logout-btn">
                            <span>🚪 Выйти из аккаунта</span>
                        </button>
                    `;

                    const themeSwitchBtn = dropdown.querySelector('.auth-dropdown-theme-btn');
                    if (themeSwitchBtn) {
                        themeSwitchBtn.addEventListener('click', (e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            const nextTh = StudyTheme.toggle(true);
                            const span = themeSwitchBtn.querySelector('span');
                            if (span) span.textContent = nextTh === 'dark' ? '☀️ Светлая тема' : '🌙 Тёмная тема';
                        });
                    }

                    const logoutBtn = dropdown.querySelector('.auth-dropdown-logout-btn');
                    if (logoutBtn) {
                        logoutBtn.addEventListener('click', async (e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (confirm('Вы уверены, что хотите выйти из аккаунта?')) {
                                await logout(true);
                                showToast('Вы вышли из аккаунта', 'success');
                            }
                        });
                    }

                    dropdown.querySelectorAll('.auth-dropdown-item').forEach(item => {
                        item.addEventListener('click', () => {
                            if (wrap) wrap.classList.remove('is-open');
                        });
                    });
                }

                // Bind hover intent & outside click listeners to wrap
                if (wrap && !wrap.dataset.dropdownEventsBound) {
                    wrap.dataset.dropdownEventsBound = 'true';
                    let closeTimer = null;

                    const openDropdown = () => {
                        if (closeTimer) {
                            clearTimeout(closeTimer);
                            closeTimer = null;
                        }
                        if (currentUser) {
                            wrap.classList.add('is-open');
                        }
                    };

                    const closeDropdown = (delay = 240) => {
                        if (closeTimer) clearTimeout(closeTimer);
                        closeTimer = setTimeout(() => {
                            wrap.classList.remove('is-open');
                        }, delay);
                    };

                    wrap.addEventListener('mouseenter', openDropdown);
                    wrap.addEventListener('mouseleave', () => closeDropdown(240));

                    btn.addEventListener('click', (e) => {
                        if (!currentUser) return;
                        if (window.innerWidth > 768) {
                            if (e.target.closest('.auth-dropdown-caret')) {
                                e.preventDefault();
                                e.stopPropagation();
                                wrap.classList.toggle('is-open');
                            }
                        }
                    });

                    document.addEventListener('click', (e) => {
                        if (!wrap.contains(e.target)) {
                            wrap.classList.remove('is-open');
                        }
                    });

                    document.addEventListener('keydown', (e) => {
                        if (e.key === 'Escape') {
                            wrap.classList.remove('is-open');
                        }
                    });
                }
            } else {
                btn.classList.remove('is-logged-in');
                btn.title = 'Войти в профиль';

                const inner = btn.querySelector('.profile-cta-inner');
                const xpEl = btn.querySelector('.xp-badge, #header-xp-badge, .xp-counter, #nav-xp-badge');

                const userSvg = `<svg class="profile-cta-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`;

                if (inner) {
                    inner.innerHTML = `
                        ${userSvg}
                        <span class="profile-cta-text">Войти</span>
                    `;
                } else {
                    btn.innerHTML = `
                        ${userSvg}
                        <span class="auth-btn-text">Войти</span>
                    `;
                }

                if (xpEl) {
                    xpEl.style.display = 'none';
                }

                if (dropdown) {
                    dropdown.remove();
                }
            }
        });

        // Update standalone XP badges (hidden for guests and teachers, shown only for logged in students)
        document.querySelectorAll('#header-xp-badge, #nav-xp-badge').forEach(el => {
            if (!currentUser || isTeacher) {
                el.style.display = 'none';
            } else {
                el.style.display = '';
                el.textContent = xpText;
            }
        });

                // Update Cloud Settings Pane if present in profile.html
        updateCloudSettingsCard();

        window.dispatchEvent(new CustomEvent('study-auth-changed', { detail: currentUser }));
    }

    function updateCloudSettingsCard() {
        const card = document.getElementById('cloud-account-card');
        if (!card) return;

        const badge = document.getElementById('account-status-badge');

        if (currentUser) {
            if (badge) badge.textContent = 'В сети';
            const roleLabels = {
                student: 'Ученик',
                parent: 'Родитель',
                teacher: 'Преподаватель',
                admin: 'Администратор'
            };
            const roleName = roleLabels[currentUser.role] || 'Ученик';
            const parentCodeHtml = (currentUser.parentCode && currentUser.role === 'student') ? `
                <div class="cloud-parent-code-block" style="margin-top:12px; margin-bottom:14px; padding:12px; background:rgba(255,255,255,0.04); border:1px solid var(--line, rgba(255,255,255,0.12)); border-radius:12px;">
                    <div style="font-size:0.75rem; color:var(--muted); font-weight:700; text-transform:uppercase; letter-spacing:0.04em; margin-bottom:4px;">Индивидуальный код для родителей:</div>
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:10px;">
                        <span id="cloud-student-parent-code" style="font-family:monospace; font-size:1.15rem; font-weight:800; color:var(--accent, #6366f1); letter-spacing:0.06em;">${escapeHtml(currentUser.parentCode)}</span>
                        <button type="button" id="cloud-copy-code-btn" class="settings-btn settings-btn-secondary" style="padding:4px 10px; font-size:0.8rem; min-height:32px;">
                            Скопировать
                        </button>
                    </div>
                    <div style="font-size:0.75rem; color:var(--muted); margin-top:4px;">Передайте этот код родителям, чтобы они могли видеть ваше расписание и домашки.</div>
                </div>
            ` : '';

            card.innerHTML = `
                <div style="margin-bottom:14px;">
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
                        <div style="font-weight:800; font-size:1.05rem; color:var(--ink);">${escapeHtml(currentUser.displayName || currentUser.username)}</div>
                        <span style="font-size:0.75rem; font-weight:700; padding:2px 8px; border-radius:6px; background:rgba(99,102,241,0.15); color:var(--accent, #6366f1);">${roleName}</span>
                    </div>
                    <div style="font-size:0.82rem; color:var(--muted); margin-top:2px;">Логин: @${escapeHtml(currentUser.username)} · ID: #${currentUser.id}</div>
                </div>
                ${parentCodeHtml}
                <div>
                    <button type="button" id="cloud-logout-btn" class="settings-btn settings-btn-secondary" style="width:100%; justify-content:center; color:var(--danger, #ff4757); border-color:rgba(255, 71, 87, 0.35); min-height:44px;">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px; margin-right:6px;"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
                        Выйти из аккаунта
                    </button>
                </div>
            `;

            const copyBtn = card.querySelector('#cloud-copy-code-btn');
            if (copyBtn && currentUser.parentCode) {
                copyBtn.addEventListener('click', async () => {
                    try {
                        await navigator.clipboard.writeText(currentUser.parentCode);
                        copyBtn.textContent = 'Скопировано! ✓';
                        copyBtn.style.color = 'var(--emerald, #10b981)';
                        setTimeout(() => {
                            copyBtn.textContent = 'Скопировать';
                            copyBtn.style.color = '';
                        }, 2000);
                        showToast('Код для родителей скопирован в буфер', 'success');
                    } catch (e) {
                        prompt('Скопируйте код для родителей:', currentUser.parentCode);
                    }
                });
            }

            const logoutBtn = card.querySelector('#cloud-logout-btn');
            if (logoutBtn) {
                logoutBtn.addEventListener('click', async () => {
                    if (confirm('Вы уверены, что хотите выйти из аккаунта?')) {
                        await logout(true);
                        showToast('Вы вышли из аккаунта', 'success');
                    }
                });
            }
        } else {
            if (badge) badge.textContent = 'Гость';
            card.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
                    <div>
                        <div style="font-weight:800; font-size:1.02rem; color:var(--ink); margin-bottom:2px;">Гостевой режим</div>
                        <div style="font-size:0.82rem; color:var(--muted);">Вы не авторизованы. Войдите в свой аккаунт.</div>
                    </div>
                    <button type="button" id="cloud-open-auth-btn" class="settings-btn settings-btn-accent" style="padding:8px 16px;">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px; margin-right:4px;"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                        Войти
                    </button>
                </div>
            `;
            const openBtn = card.querySelector('#cloud-open-auth-btn');
            if (openBtn) {
                openBtn.addEventListener('click', () => openModal('login'));
            }
        }
    }

    function injectHeaderTrigger() {
        setupHeaderAuthProfileButton();
    }

    // --- 7. PUBLIC API & AUTO-SYNC ---
    async function syncToCloud() {
        if (!currentUser) return null;
        const payload = collectLocalState();
        return await apiSaveUserData(payload);
    }

    function scheduleSync(delay = SYNC_DEBOUNCE_MS) {
        if (!currentUser) return;
        clearTimeout(syncTimer);
        syncTimer = setTimeout(async () => {
            try {
                await syncToCloud();
            } catch (e) {
                console.warn('[AuthSync] Auto-sync skipped or failed:', e);
            }
        }, delay);
    }

    function openAccountModal() {
        let dialog = document.getElementById('account-quick-dialog');
        if (!dialog) {
            dialog = document.createElement('dialog');
            dialog.id = 'account-quick-dialog';
            dialog.className = 'auth-dialog';
            document.body.appendChild(dialog);
            dialog.addEventListener('click', (e) => {
                if (e.target === dialog) dialog.close();
            });
        }

        const xp = localStorage.getItem('user_xp') || '0';
        const solved = localStorage.getItem('totalSolvedTasks') || '0';
        const name = currentUser ? (currentUser.displayName || currentUser.username) : 'Пользователь';
        const uname = currentUser ? currentUser.username : '';

        dialog.innerHTML = `
            <div class="auth-card">
                <div class="auth-header">
                    <div class="auth-title-group">
                        <h2>Облачный профиль</h2>
                        <p>Синхронизировано с базой данных SQLite</p>
                    </div>
                    <button type="button" class="auth-close-btn" id="account-quick-close" aria-label="Закрыть">✕</button>
                </div>
                <div style="background:rgba(255,255,255,0.04); border:1px solid var(--line); border-radius:var(--r, 16px); padding:16px;">
                    <div style="font-weight:800; font-size:1.15rem; color:var(--ink);">${escapeHtml(name)}</div>
                    <div style="font-size:0.8rem; color:var(--muted); margin-bottom:12px;">@${escapeHtml(uname)}</div>
                    <div style="display:flex; gap:16px; font-size:0.85rem; color:var(--muted);">
                        <div>Опыт: <strong style="color:var(--accent-gold); font-size:0.95rem;">${escapeHtml(xp)} XP</strong></div>
                        <div>Решено: <strong style="color:var(--accent-cyan); font-size:0.95rem;">${escapeHtml(solved)}</strong></div>
                    </div>
                </div>
                <div style="display:flex; flex-direction:column; gap:10px;">
                    <a href="/profile.html" class="settings-btn settings-btn-primary" style="text-decoration:none; text-align:center;">
                        Открыть личный кабинет
                    </a>
                    ${(currentUser && (currentUser.role === 'teacher' || currentUser.role === 'admin')) ? `
                    <a href="/teacher.html" class="settings-btn" style="text-decoration:none; text-align:center; background:linear-gradient(135deg, #10b981 0%, #059669 100%); color:#ffffff !important; box-shadow:0 4px 14px rgba(16,185,129,0.35);">
                        🎓 Панель учителя (Классы)
                    </a>
                    ` : `
                    <button type="button" id="quick-become-teacher-btn" class="settings-btn" style="background:rgba(255,255,255,0.06); color:var(--muted); font-size:0.82rem; border:1px dashed var(--line);">
                        🎓 Войти как учитель
                    </button>
                    `}
                    <button type="button" id="quick-sync-btn" class="settings-btn settings-btn-accent">
                        Синхронизировать сейчас
                    </button>
                    <button type="button" id="quick-logout-btn" class="settings-btn settings-btn-secondary">
                        Выйти из аккаунта
                    </button>
                </div>
            </div>
        `;

        dialog.querySelector('#account-quick-close').addEventListener('click', () => dialog.close());
        dialog.querySelector('#quick-sync-btn').addEventListener('click', async () => {
            const btn = dialog.querySelector('#quick-sync-btn');
            btn.disabled = true;
            btn.textContent = 'Синхронизация...';
            try {
                await syncToCloud();
                showToast('Данные успешно сохранены в базе данных!', 'success');
            } catch (e) {
                showToast('Ошибка сохранения: ' + e.message, 'error');
            } finally {
                btn.disabled = false;
                btn.textContent = 'Синхронизировать сейчас';
            }
        });
        const becomeTeacherBtn = dialog.querySelector('#quick-become-teacher-btn');
        if (becomeTeacherBtn) {
            becomeTeacherBtn.addEventListener('click', async () => {
                const code = prompt('Введите секретный код доступа преподавателя:');
                if (!code) return;
                try {
                    const res = await fetch('/api/teacher/become', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ teacherCode: code })
                    });
                    const d = await res.json();
                    if (!res.ok) throw new Error(d.error || 'Ошибка активации');
                    if (currentUser) currentUser.role = 'teacher';
                    updateUIForAuthState();
                    dialog.close();
                    showToast('Статус учителя успешно активирован!', 'success');
                    window.location.href = '/teacher.html';
                } catch(e) {
                    alert(e.message);
                }
            });
        }

        dialog.querySelector('#quick-logout-btn').addEventListener('click', async () => {
            if (confirm('Вы уверены, что хотите выйти из аккаунта?')) {
                dialog.close();
                await logout(true);
                showToast('Вы вышли из аккаунта', 'success');
            }
        });

        dialog.showModal();
    }

    function openModal(mode = 'login') {
        ensureModalInDOM();
        const dialog = document.getElementById('auth-modal');
        if (!dialog) return;

        if (typeof dialog.switchMode === 'function') {
            dialog.switchMode(mode);
        } else {
            const tabBtn = mode === 'register'
                ? dialog.querySelector('#auth-tab-register')
                : dialog.querySelector('#auth-tab-login');
            if (tabBtn) tabBtn.click();
        }

        dialog.showModal();
    }

    function closeModal() {
        const dialog = document.getElementById('auth-modal');
        if (dialog && dialog.open) dialog.close();
    }

    // --- 8. INITIALIZATION ---
    async function init() {
        if (isInitialized) return;
        isInitialized = true;

        ensureModalInDOM();
        injectHeaderTrigger();

        try {
            const me = await apiCheckMe();
            if (me.loggedIn && me.user) {
                currentUser = me.user;
                ensureLocalStorageOwner(currentUser.id);
                // Fetch latest cloud data and merge
                try {
                    const serverData = await apiGetUserData();
                    if (serverData) {
                        applyServerState(serverData);
                    }
                } catch (e) {
                    console.warn('[AuthSync] Could not pull server data:', e);
                }
            }
        } catch (e) {
            console.warn('[AuthSync] Session check error:', e);
        }

        updateUIForAuthState();

        // Listen for storage events or task completions
        window.addEventListener('storage', () => {
            if (currentUser) scheduleSync(4000);
        });
        window.addEventListener('study-task-solved', () => {
            if (currentUser) scheduleSync(1500);
        });
    }

    async function login(username, password) {
        const res = await apiLogin(username, password);
        currentUser = res.user;
        ensureLocalStorageOwner(currentUser.id);
        if (res.data) applyServerState(res.data);
        updateUIForAuthState();
        return res;
    }

    async function register(username, password, displayName) {
        const res = await apiRegister(username, password, displayName, null);
        currentUser = res.user;
        clearUserLocalStorage();
        ensureLocalStorageOwner(currentUser.id);
        updateUIForAuthState();
        return res;
    }

    async function logout(reloadProtected = true) {
        if (syncTimer) {
            clearTimeout(syncTimer);
            syncTimer = null;
        }
        const res = await apiLogout();
        currentUser = null;
        clearUserLocalStorage();
        resetAuthUiAfterLogout(reloadProtected);
        return res;
    }

    // Export module
    async function setDisplayName(name) {
        const clean = (name || '').trim();
        if (!clean) return;
        localStorage.setItem('studyUserName', clean);
        localStorage.setItem('loggedInUser', clean);
        if (currentUser) {
            currentUser.displayName = clean;
            try {
                await fetch('/api/user/profile', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ displayName: clean })
                });
            } catch (e) {
                console.warn('[AuthSync] Profile name save error:', e);
            }
            scheduleSync(100);
        }
        updateUIForAuthState();
        window.dispatchEvent(new CustomEvent('study-auth-changed', { detail: currentUser }));
    }

    window.AuthSync = {
        init,
        setDisplayName,
        openModal,
        closeModal,
        openAccountModal,
        syncToCloud,
        scheduleSync,
        getUser: () => currentUser,
        isAuthorized: () => !!currentUser,
        updateCloudSettingsCard,
        linkStudent: apiLinkStudent,
        unlinkStudent: apiUnlinkStudent,
        getParentDashboard: apiGetParentDashboard,
        logout,
        theme: StudyTheme,
        login,
        register,
        collectLocalState,
        applyServerState
    };

    // Universal Observatory page transitions
    function initPageTransitions() {
        try {
            if (!document.getElementById('neshkola-vt-style')) {
                const st = document.createElement('style');
                st.id = 'neshkola-vt-style';
                st.textContent = '@view-transition{navigation:auto;}@keyframes neshkola-vt-out{from{opacity:1;transform:translateY(0) scale(1);filter:blur(0);}to{opacity:0;transform:translateY(-10px) scale(0.985);filter:blur(4px);}}@keyframes neshkola-vt-in{from{opacity:0;transform:translateY(14px) scale(1.01);filter:blur(4px);}to{opacity:1;transform:translateY(0) scale(1);filter:blur(0);}}::view-transition-old(root){animation:neshkola-vt-out 0.26s cubic-bezier(0.22,1,0.36,1) both;}::view-transition-new(root){animation:neshkola-vt-in 0.36s cubic-bezier(0.22,1,0.36,1) both;}@media (prefers-reduced-motion:reduce){::view-transition-group(*),::view-transition-old(*),::view-transition-new(*){animation:none!important;}}';
                (document.head || document.documentElement).appendChild(st);
            }
            const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            if (reduced || 'onpagereveal' in window) return;

            document.addEventListener('click', (e) => {
                if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                const link = e.target && e.target.closest ? e.target.closest('a[href]') : null;
                if (!link || link.target === '_blank' || link.hasAttribute('download')) return;
                const href = link.getAttribute('href');
                if (!href || href.startsWith('#') || href.startsWith('javascript:') || href.startsWith('mailto:') || href.startsWith('tel:')) return;
                let dest;
                try { dest = new URL(link.href, location.href); } catch { return; }
                if (dest.origin !== location.origin || (dest.pathname === location.pathname && dest.search === location.search)) return;
                e.preventDefault();
                document.body.style.transition = 'opacity 0.18s ease, transform 0.18s ease';
                document.body.style.opacity = '0';
                document.body.style.transform = 'translateY(-6px)';
                setTimeout(() => { location.href = dest.href; }, 160);
            });
        } catch (err) {}
    }

    // Auto-init on DOMContentLoaded or immediately if ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => { init(); initPageTransitions(); });
    } else {
        init();
        initPageTransitions();
    }
})();
