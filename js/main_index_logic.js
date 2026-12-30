(function() {
// --- 0. THEME TOGGLE & SYNC ---
const themeBtn = document.getElementById('theme-toggle-btn');
function getCurrentTheme() {
    if (window.StudyTheme && typeof window.StudyTheme.get === 'function') {
    return window.StudyTheme.get();
    }
    try {
    return document.documentElement.dataset.theme || localStorage.getItem('profileTheme') || localStorage.getItem('site_theme') || 'light';
    } catch (e) {
    return 'light';
    }
}
function syncThemeButtonUI(theme) {
    const th = theme === 'light' ? 'light' : 'dark';
    if (themeBtn) {
    themeBtn.textContent = th === 'light' ? '🌙' : '☀️';
    const label = th === 'light' ? 'Включить тёмную тему' : 'Включить светлую тему';
    themeBtn.setAttribute('title', label);
    themeBtn.setAttribute('aria-label', label);
    }
    const dropdownThemeSpan = document.querySelector('.auth-dropdown-theme-btn span');
    if (dropdownThemeSpan) {
    dropdownThemeSpan.textContent = th === 'dark' ? '☀️ Светлая тема' : '🌙 Тёмная тема';
    }
}
function applyThemeFallback(th) {
    const theme = th === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.dataset.theme = theme;
    try {
    localStorage.setItem('profileTheme', theme);
    localStorage.setItem('site_theme', theme);
    } catch (e) {}
    syncThemeButtonUI(theme);
    window.dispatchEvent(new CustomEvent('study-theme-changed', { detail: theme }));
}
syncThemeButtonUI(getCurrentTheme());
if (themeBtn) {
    themeBtn.addEventListener('click', () => {
    if (window.StudyTheme && typeof window.StudyTheme.toggle === 'function') {
        const next = window.StudyTheme.toggle(true);
        syncThemeButtonUI(next);
    } else {
        const next = getCurrentTheme() === 'dark' ? 'light' : 'dark';
        applyThemeFallback(next);
    }
    });
}
window.addEventListener('study-theme-changed', (e) => {
    syncThemeButtonUI(e.detail || getCurrentTheme());
});
window.addEventListener('storage', (e) => {
    if (e.key === 'profileTheme' || e.key === 'site_theme') {
    const th = getCurrentTheme();
    document.documentElement.setAttribute('data-theme', th);
    document.documentElement.dataset.theme = th;
    syncThemeButtonUI(th);
    }
});

// --- 1. USER XP SYNCHRONIZATION ---
function updateHeaderXP() {
    try {
    const storedXP = localStorage.getItem('user_xp') || '0';
    const headerBadge = document.getElementById('header-xp-badge');
    if (headerBadge) {
        headerBadge.textContent = 'XP +' + storedXP;
    }
    } catch (e) {
    console.warn('Storage access:', e);
    }
}
updateHeaderXP();
window.addEventListener('study-cloud-synced', updateHeaderXP);
window.addEventListener('storage', updateHeaderXP);

// --- 2. BACK TO TOP SMOOTH ACTION ---
const bttBtn = document.getElementById('btn-back-to-top');
if (bttBtn) {
    bttBtn.addEventListener('click', function() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    });
}

// --- 3. MOUSE SPOTLIGHT ON CARDS ---
const cards = document.querySelectorAll('.subject-card');
cards.forEach(card => {
    card.addEventListener('pointermove', function(e) {
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    card.style.setProperty('--mouse-x', x + 'px');
    card.style.setProperty('--mouse-y', y + 'px');
    });
});

// --- 4. HIGH-PERFORMANCE 3D DEPTH ORBITAL CANVAS STAGE ---
const canvas = document.getElementById('cosmic-stage');
if (!canvas) return;
const ctx = canvas.getContext('2d');
if (!ctx) return;

let width = 0;
let height = 0;
let canvasRect = { left: 0, top: 0 };
let animationId = null;
let isVisible = true;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const stagePalette = canvas.dataset.palette || 'default';
const ORBIT_PALETTES_MAP = {
    informatics: {
        light: [
            { r: 120, color: 'rgba(30, 67, 58, 0.16)', node: '#1e433a', speed: 0.8 },
            { r: 230, color: 'rgba(43, 98, 84, 0.22)', node: '#2b6254', speed: 0.5 },
            { r: 360, color: 'rgba(30, 67, 58, 0.14)', node: '#3d8a76', speed: 0.35 },
            { r: 500, color: 'rgba(30, 67, 58, 0.08)', node: '#1e433a', speed: 0.2 }
        ],
        dark: [
            { r: 120, color: 'rgba(142, 232, 197, 0.16)', node: '#8ee8c5', speed: 0.8 },
            { r: 230, color: 'rgba(30, 67, 58, 0.45)', node: '#4da68f', speed: 0.5 },
            { r: 360, color: 'rgba(142, 232, 197, 0.12)', node: '#8ee8c5', speed: 0.35 },
            { r: 500, color: 'rgba(30, 67, 58, 0.28)', node: '#1e433a', speed: 0.2 }
        ]
    },
    physics: {
        light: [
            { r: 120, color: 'rgba(2, 132, 199, 0.16)', node: '#0284c7', speed: 0.8 },
            { r: 230, color: 'rgba(79, 70, 229, 0.22)', node: '#4f46e5', speed: 0.5 },
            { r: 360, color: 'rgba(2, 132, 199, 0.14)', node: '#0ea5e9', speed: 0.35 },
            { r: 500, color: 'rgba(79, 70, 229, 0.09)', node: '#4f46e5', speed: 0.2 }
        ],
        dark: [
            { r: 120, color: 'rgba(56, 189, 248, 0.16)', node: '#38bdf8', speed: 0.8 },
            { r: 230, color: 'rgba(129, 140, 248, 0.28)', node: '#818cf8', speed: 0.5 },
            { r: 360, color: 'rgba(56, 189, 248, 0.12)', node: '#38bdf8', speed: 0.35 },
            { r: 500, color: 'rgba(129, 140, 248, 0.10)', node: '#a5b4fc', speed: 0.2 }
        ]
    },
    default: {
        light: [
            { r: 120, color: 'rgba(15, 23, 42, 0.08)', node: '#4a6fb8', speed: 0.8 },
            { r: 230, color: 'rgba(115, 83, 186, 0.24)', node: '#7353BA', speed: 0.5 },
            { r: 360, color: 'rgba(140, 166, 219, 0.22)', node: '#8CA6DB', speed: 0.35 },
            { r: 500, color: 'rgba(15, 23, 42, 0.06)', node: '#B993D6', speed: 0.2 }
        ],
        dark: [
            { r: 120, color: 'rgba(255, 255, 255, 0.04)', node: '#8CA6DB', speed: 0.8 },
            { r: 230, color: 'rgba(185, 147, 214, 0.22)', node: '#B993D6', speed: 0.5 },
            { r: 360, color: 'rgba(140, 166, 219, 0.12)', node: '#8CA6DB', speed: 0.35 },
            { r: 500, color: 'rgba(255, 255, 255, 0.03)', node: '#d6bcf0', speed: 0.2 }
        ]
    }
};
const STAGE_COLORS_MAP = {
    informatics: {
        particleLight: ['#1e433a', '#2b6254'],
        particleDark: ['#8ee8c5', '#3d8a76'],
        lineLight: 'rgba(30, 67, 58, 0.16)',
        lineDark: 'rgba(142, 232, 197, 0.16)',
        nearLight: 'rgba(30, 67, 58, 0.24)',
        nearDark: 'rgba(142, 232, 197, 0.24)',
        core: ['rgba(31, 64, 55, 0.30)', 'rgba(73, 50, 64, 0.22)']
    },
    physics: {
        particleLight: ['#0284c7', '#4f46e5'],
        particleDark: ['#38bdf8', '#818cf8'],
        lineLight: 'rgba(2, 132, 199, 0.15)',
        lineDark: 'rgba(56, 189, 248, 0.15)',
        nearLight: 'rgba(79, 70, 229, 0.22)',
        nearDark: 'rgba(129, 140, 248, 0.22)',
        core: ['rgba(56, 189, 248, 0.26)', 'rgba(129, 140, 248, 0.14)']
    },
    default: {
        particleLight: ['#7353BA', '#4a6fb8'],
        particleDark: ['#B993D6', '#8CA6DB'],
        lineLight: 'rgba(115, 83, 186, 0.14)',
        lineDark: 'rgba(185, 147, 214, 0.11)',
        nearLight: 'rgba(115, 83, 186, 0.22)',
        nearDark: 'rgba(185, 147, 214, 0.18)',
        core: ['rgba(185, 147, 214, 0.22)', 'rgba(140, 166, 219, 0.11)']
    }
};
const ORBIT_PALETTES = ORBIT_PALETTES_MAP[stagePalette] || ORBIT_PALETTES_MAP.default;
const STAGE_COLORS = STAGE_COLORS_MAP[stagePalette] || STAGE_COLORS_MAP.default;

// Reusable radial gradient centered at (0, 0)
const coreGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, 95);
coreGrad.addColorStop(0, STAGE_COLORS.core[0]);
coreGrad.addColorStop(0.55, STAGE_COLORS.core[1]);
coreGrad.addColorStop(1, 'transparent');

function updateCanvasRect() {
    canvasRect = canvas.getBoundingClientRect();
}

function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    width = canvas.parentElement.offsetWidth || window.innerWidth;
    height = canvas.parentElement.offsetHeight || window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    updateCanvasRect();
}
window.addEventListener('resize', resize, { passive: true });
window.addEventListener('scroll', updateCanvasRect, { passive: true });
resize();

// 3D Particles & Orbital Resonance Field
const fov = 420;
const particles = [];
const particleCount = Math.min(Math.floor((width * height) / 16000), 65);

class CelestialBody {
    constructor() {
        this.orbitRadius = Math.random() * (width * 0.38) + 70;
        this.angle = Math.random() * Math.PI * 2;
        this.speed = (Math.random() * 0.0008 + 0.0004) * (Math.random() > 0.5 ? 1 : -1);
        this.yOffset = (Math.random() - 0.5) * 120;
        this.baseSize = Math.random() * 1.8 + 0.8;
        this.isPrimary = Math.random() > 0.65;
        this.alpha = Math.random() * 0.6 + 0.25;
        this.x = 0;
        this.y = 0;
        this.scale = 1;
    }
    update(tiltX, tiltY, pointerX, pointerY, pointerActive) {
        if (reducedMotion) return;
        this.angle += this.speed;

        const rawX = Math.cos(this.angle) * this.orbitRadius;
        const rawZ = Math.sin(this.angle) * this.orbitRadius;
        const rawY = this.yOffset + Math.sin(this.angle * 2) * 25;

        const cosT = Math.cos(tiltX);
        const sinT = Math.sin(tiltX);
        const projZ = rawZ * cosT - rawY * sinT + 400;
        const projY = rawZ * sinT + rawY * cosT;

        this.scale = Math.max(0.2, fov / (fov + projZ * 0.6));

        const centerX = width * 0.62 + tiltY * 40;
        const centerY = height * 0.46;

        let targetX = centerX + rawX * this.scale;
        let targetY = centerY + projY * this.scale;

        if (pointerActive) {
            const dx = pointerX - targetX;
            const dy = pointerY - targetY;
            const distSq = dx * dx + dy * dy;
            if (distSq < 40000 && distSq > 1) {
                const dist = Math.sqrt(distSq);
                const pull = (200 - dist) / 200 * 2.2;
                targetX += (dx / dist) * pull;
                targetY += (dy / dist) * pull;
            }
        }

        this.x += (targetX - this.x) * 0.08;
        this.y += (targetY - this.y) * 0.08;
    }
    draw(isLight) {
        ctx.globalAlpha = isLight
            ? Math.min(0.85, this.alpha * this.scale * 1.15)
            : this.alpha * this.scale;
        const pColors = isLight ? STAGE_COLORS.particleLight : STAGE_COLORS.particleDark;
        ctx.fillStyle = this.isPrimary ? pColors[0] : pColors[1];
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.baseSize * this.scale, 0, Math.PI * 2);
        ctx.fill();
    }
}

for (let i = 0; i < particleCount; i++) {
    particles.push(new CelestialBody());
}

let pointer = { x: -1000, y: -1000, active: false };
let tilt = { x: 0.35, y: 0 };
let targetTilt = { x: 0.35, y: 0 };

window.addEventListener('pointermove', function(e) {
    pointer.x = e.clientX - canvasRect.left;
    pointer.y = e.clientY - canvasRect.top;
    pointer.active = true;

    const normX = (pointer.x / width) - 0.5;
    const normY = (pointer.y / height) - 0.5;
    targetTilt.x = 0.35 + normY * 0.2;
    targetTilt.y = normX * 0.3;
}, { passive: true });

window.addEventListener('pointerleave', function() {
    pointer.active = false;
    targetTilt.x = 0.35;
    targetTilt.y = 0;
});

let ringRotation = 0;
function renderScene() {
    ctx.clearRect(0, 0, width, height);
    const isLight = getCurrentTheme() === 'light';

    tilt.x += (targetTilt.x - tilt.x) * 0.04;
    tilt.y += (targetTilt.y - tilt.y) * 0.04;

    const centerX = width * 0.62 + tilt.y * 40;
    const centerY = height * 0.46;
    const sinTiltX = Math.sin(tilt.x);

    // Central Radiant Core + 3D-angled orbital paths
    ctx.save();
    ctx.translate(centerX, centerY);

    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 90, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(tilt.y * 0.4);
    const orbits = isLight ? ORBIT_PALETTES.light : ORBIT_PALETTES.dark;
    ctx.lineWidth = 1;

    for (let i = 0; i < orbits.length; i++) {
        const orb = orbits[i];
        const ry = orb.r * sinTiltX;
        ctx.beginPath();
        ctx.ellipse(0, 0, orb.r, ry, 0, 0, Math.PI * 2);
        ctx.strokeStyle = orb.color;
        ctx.stroke();

        if (!reducedMotion) {
            const nodeAngle = ringRotation * orb.speed + i * 1.5;
            const nx = Math.cos(nodeAngle) * orb.r;
            const ny = Math.sin(nodeAngle) * ry;
            const nodeR = i === 1 ? 5 : 3;

            // Soft halo instead of expensive shadowBlur
            ctx.globalAlpha = isLight ? 0.22 : 0.28;
            ctx.fillStyle = orb.node;
            ctx.beginPath();
            ctx.arc(nx, ny, nodeR + 4, 0, Math.PI * 2);
            ctx.fill();

            ctx.globalAlpha = 1;
            ctx.beginPath();
            ctx.arc(nx, ny, nodeR, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    ctx.restore();

    // Batch neighbouring particle energy vectors into 2 draw calls (no Math.sqrt)
    ctx.lineWidth = 0.5;
    ctx.strokeStyle = isLight ? STAGE_COLORS.lineLight : STAGE_COLORS.lineDark;
    ctx.beginPath();
    const nearPath = [];
    for (let i = 0; i < particles.length; i++) {
        const pi = particles[i];
        for (let j = i + 1; j < particles.length; j++) {
            const pj = particles[j];
            const dx = pi.x - pj.x;
            const dy = pi.y - pj.y;
            const distSq = dx * dx + dy * dy;
            if (distSq < 2500) {
                nearPath.push(pi.x, pi.y, pj.x, pj.y);
            } else if (distSq < 5625) {
                ctx.moveTo(pi.x, pi.y);
                ctx.lineTo(pj.x, pj.y);
            }
        }
    }
    ctx.stroke();

    if (nearPath.length) {
        ctx.strokeStyle = isLight ? STAGE_COLORS.nearLight : STAGE_COLORS.nearDark;
        ctx.beginPath();
        for (let k = 0; k < nearPath.length; k += 4) {
            ctx.moveTo(nearPath[k], nearPath[k + 1]);
            ctx.lineTo(nearPath[k + 2], nearPath[k + 3]);
        }
        ctx.stroke();
    }

    // Update & Draw Particles
    for (let i = 0; i < particles.length; i++) {
        particles[i].update(tilt.x, tilt.y, pointer.x, pointer.y, pointer.active);
        particles[i].draw(isLight);
    }
    ctx.globalAlpha = 1;

    ringRotation += 0.007;

    if (isVisible && !reducedMotion && !document.hidden) {
        animationId = requestAnimationFrame(renderScene);
    } else {
        animationId = null;
    }
}

window.addEventListener('study-theme-changed', () => {
    if (reducedMotion && isVisible) {
        renderScene();
    }
});

document.addEventListener('visibilitychange', () => {
    if (!document.hidden && isVisible && !reducedMotion && !animationId) {
        animationId = requestAnimationFrame(renderScene);
    } else if (document.hidden && animationId) {
        cancelAnimationFrame(animationId);
        animationId = null;
    }
});

const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        isVisible = entry.isIntersecting;
        if (isVisible && !reducedMotion && !document.hidden && !animationId) {
            animationId = requestAnimationFrame(renderScene);
        } else if (!isVisible && animationId) {
            cancelAnimationFrame(animationId);
            animationId = null;
        }
    });
}, { threshold: 0.05 });

observer.observe(canvas);
renderScene();
})();

// --- 5. HOMEPAGE DIAGNOSTIC TRACK PILLS ---
(function() {
  const pillsWrap = document.getElementById('home-diag-pills');
  const startTestLink = document.getElementById('home-diag-test-link');
  const tgLink = document.getElementById('home-diag-tg-link');
  if (!pillsWrap || !startTestLink || !tgLink) return;

  const TRACK_LABELS = {
    math_oge: 'Математика ОГЭ (9 класс)',
    math_base: 'Математика (5–8 класс)',
    inf_oge: 'Информатика ОГЭ (9 класс)',
    phys_oge: 'Физика ОГЭ (9 класс)',
    physics: 'Физика (7–9 класс)'
  };

  function updateLinks(trackId) {
    const safeTrack = TRACK_LABELS[trackId] ? trackId : 'math_oge';
    const label = TRACK_LABELS[safeTrack];
    startTestLink.href = 'diagnostic.html?track=' + encodeURIComponent(safeTrack);
    const tgText =
      'Здравствуйте! Хочу записаться на бесплатную диагностику и пробный урок.\nНаправление: ' + label;
    tgLink.href = 'https://t.me/teaking66?text=' + encodeURIComponent(tgText);
  }

  pillsWrap.addEventListener('click', function(e) {
    const pill = e.target.closest('.track-pill');
    if (!pill) return;
    pillsWrap.querySelectorAll('.track-pill').forEach((btn) => {
      btn.classList.remove('is-active');
      btn.setAttribute('aria-pressed', 'false');
    });
    pill.classList.add('is-active');
    pill.setAttribute('aria-pressed', 'true');
    updateLinks(pill.dataset.track);
  });

  updateLinks('math_oge');
})();
