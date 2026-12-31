"""
Модуль работы с базой данных SQLite для образовательной платформы «Знания».
Оптимизирован для бесплатного хостинга PythonAnywhere (лимит диска 512 МБ, минимальное потребление RAM и CPU).
Поддерживает систему аутентификации, прогресса и админ-панель учителя («Классы», «Досье учеников», «Лента активности»).
"""

import os
import re
import json
import calendar
import sqlite3
import random
import secrets
import string
from collections import Counter
from datetime import datetime, timezone, date, timedelta
from fractions import Fraction
from pathlib import Path
from typing import Optional, Dict, Any, Tuple, List, Set
try:
    from zoneinfo import ZoneInfo
except ImportError:
    ZoneInfo = None
from werkzeug.security import generate_password_hash, check_password_hash

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / 'study_site.db'

# Символы для генерации индивидуального кода ученика для родителей (без легко путаемых O/0, I/1/L)
PARENT_CODE_CHARS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'

# Тарификация учителей по умолчанию (кроме администраторов и учителей на полном тарифе)
TEACHER_TIERS = ('basic', 'full')
TEACHER_BASIC_MAX_CLASSES = 2
TEACHER_BASIC_MAX_STUDENTS_PER_CLASS = 5
TEACHER_BASIC_MAX_ACTIVE_HOMEWORKS = 30
TEACHER_BASIC_MAX_TASKS_PER_HW = 50


class TariffLimitError(ValueError):
    """Исключение при превышении лимита базового тарифа учителя."""

    def __init__(self, message: str, code: str = 'TARIFF_LIMIT_REACHED'):
        super().__init__(message)
        self.code = code


def get_teacher_tariff(user: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    """Возвращает нормализованную информацию о тарифе и лимитах учителя/админа."""
    role = (user or {}).get('role') or 'student'
    raw_tier = ((user or {}).get('teacher_tier') or (user or {}).get('teacherTier') or 'basic').strip().lower()
    if role == 'admin':
        return {
            'tier': 'full',
            'isUnlimited': True,
            'maxClasses': None,
            'maxStudentsPerClass': None,
            'maxActiveHomeworks': None,
            'maxTasksPerHomework': None,
            'label': 'Безлимит (Админ)'
        }
    if role == 'teacher' and raw_tier == 'full':
        return {
            'tier': 'full',
            'isUnlimited': True,
            'maxClasses': None,
            'maxStudentsPerClass': None,
            'maxActiveHomeworks': None,
            'maxTasksPerHomework': None,
            'label': 'Полный'
        }
    return {
        'tier': 'basic',
        'isUnlimited': False,
        'maxClasses': TEACHER_BASIC_MAX_CLASSES,
        'maxStudentsPerClass': TEACHER_BASIC_MAX_STUDENTS_PER_CLASS,
        'maxActiveHomeworks': TEACHER_BASIC_MAX_ACTIVE_HOMEWORKS,
        'maxTasksPerHomework': TEACHER_BASIC_MAX_TASKS_PER_HW,
        'label': 'Базовый'
    }

STUDENT_LESSONS_JOIN_WHERE = """
    LEFT JOIN class_members cm ON l.class_id = cm.class_id AND cm.student_id = ?
    WHERE (l.student_id = ? OR (l.student_id IS NULL AND cm.student_id IS NOT NULL))
"""


def get_app_timezone(tz_offset_minutes: Optional[int] = None):
    """
    Возвращает часовой пояс для расчётов локального расписания:
    1) явный tz_offset_minutes (как JS Date.getTimezoneOffset: минуты к UTC, например -300 для UTC+5);
    2) переменная окружения APP_TZ_OFFSET_MINUTES или APP_TIMEZONE;
    3) локальная таймзона хоста или UTC.
    """
    if tz_offset_minutes is not None:
        try:
            offset_min = int(tz_offset_minutes)
            if -720 <= offset_min <= 840:
                return timezone(timedelta(minutes=-offset_min))
        except (ValueError, TypeError):
            pass

    env_offset = os.environ.get('APP_TZ_OFFSET_MINUTES')
    if env_offset is not None and str(env_offset).strip() != '':
        try:
            offset_min = int(str(env_offset).strip())
            if -720 <= offset_min <= 840:
                return timezone(timedelta(minutes=-offset_min))
        except ValueError:
            pass

    env_tz = (os.environ.get('APP_TIMEZONE') or '').strip()
    if env_tz and ZoneInfo is not None:
        try:
            return ZoneInfo(env_tz)
        except Exception:
            pass

    local_tz = datetime.now().astimezone().tzinfo
    return local_tz or timezone.utc


def now_app_local(tz_offset_minutes: Optional[int] = None) -> datetime:
    """Текущее время в часовом поясе пользователя/платформы."""
    return datetime.now(get_app_timezone(tz_offset_minutes))


def now_utc_iso() -> str:
    """Единый ISO-формат времени в UTC для технических меток БД."""
    return datetime.now(timezone.utc).isoformat()


def generate_parent_code(length: int = 5) -> str:
    """Генерация индивидуального кода ученика для родителей вида STU-XXXXX."""
    chars = ''.join(random.choices(PARENT_CODE_CHARS, k=length))
    return f"STU-{chars}"


def generate_unique_parent_code(cursor: sqlite3.Cursor) -> str:
    """Генерация уникального индивидуального кода ученика, отсутствующего в БД."""
    for _ in range(100):
        code = generate_parent_code(5)
        cursor.execute("SELECT 1 FROM users WHERE parent_code = ?", (code,))
        if not cursor.fetchone():
            return code
    return generate_parent_code(8)


def load_env_file() -> None:
    """Загружает переменные из локального .env или config.env файла в os.environ (без сторонних библиотек)."""
    for fname in ('.env', 'config.env'):
        env_path = BASE_DIR / fname
        if not env_path.is_file():
            continue
        try:
            with open(env_path, 'r', encoding='utf-8') as f:
                for line in f:
                    line = line.strip()
                    if not line or line.startswith('#') or '=' not in line:
                        continue
                    key, val = line.split('=', 1)
                    key = key.strip()
                    val = val.strip().strip("'\"")
                    if key and key not in os.environ:
                        os.environ[key] = val
        except Exception:
            pass


# Загружаем переменные из .env / config.env (если файл существует)
load_env_file()

# Регулярное выражение для валидации логина (3-30 символов: буквы (рус/англ), цифры, дефис, подчёркивание)
USERNAME_REGEX = re.compile(r'^[a-zA-Zа-яА-ЯёЁ0-9_\-]{3,30}$')
# Запрещённые символы в отображаемом имени (HTML-теги и управляющие символы)
DISPLAY_NAME_FORBIDDEN_RE = re.compile(r'[<>\x00-\x1f\x7f]')


def get_db_connection() -> sqlite3.Connection:
    """Создаёт и конфигурирует подключение к SQLite."""
    conn = sqlite3.connect(str(DB_PATH), timeout=10.0)
    conn.row_factory = sqlite3.Row
    # Базовые прагмы для надёжности и компактности на NFS / PythonAnywhere
    conn.execute('PRAGMA foreign_keys = ON;')
    conn.execute('PRAGMA page_size = 4096;')
    conn.execute('PRAGMA cache_size = -2000;')  # ~2 МБ кэша
    return conn


def init_db() -> None:

    """Инициализация таблиц базы данных и миграции схемы."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        with conn:
            # 1. Таблица пользователей
            conn.execute('''
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    username TEXT UNIQUE NOT NULL COLLATE NOCASE,
                    display_name TEXT NOT NULL,
                    password_hash TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    last_login TEXT,
                    role TEXT DEFAULT 'student'
                );
            ''')
            conn.execute('''
                CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
            ''')

            # Миграция: если колонка role отсутствует в старой БД, добавляем её
            cursor = conn.cursor()
            cursor.execute('PRAGMA table_info(users);')
            cols = [row['name'] for row in cursor.fetchall()]
            if 'role' not in cols:
                conn.execute("ALTER TABLE users ADD COLUMN role TEXT DEFAULT 'student';")
                conn.execute("UPDATE users SET role = 'student' WHERE role IS NULL;")

            # Миграция: parent_code для индивидуального кода ученика
            if 'parent_code' not in cols:
                conn.execute("ALTER TABLE users ADD COLUMN parent_code TEXT;")
            conn.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_users_parent_code ON users(parent_code) WHERE parent_code IS NOT NULL;")

            # Миграция: school_grade (класс обучения в школе: 1..11)
            if 'school_grade' not in cols:
                conn.execute("ALTER TABLE users ADD COLUMN school_grade TEXT DEFAULT '';")

            # Миграция: tz_offset_min (часовой пояс пользователя в минутах к UTC: 180 = МСК, 300 = МСК+2)
            if 'tz_offset_min' not in cols:
                conn.execute("ALTER TABLE users ADD COLUMN tz_offset_min INTEGER DEFAULT NULL;")

            # Миграция: teacher_tier (тариф учителя: 'basic' по умолчанию, 'full' — полный)
            if 'teacher_tier' not in cols:
                conn.execute("ALTER TABLE users ADD COLUMN teacher_tier TEXT DEFAULT 'basic';")
            conn.execute(
                "UPDATE users SET teacher_tier = 'basic' WHERE teacher_tier IS NULL OR teacher_tier = '' OR teacher_tier NOT IN ('basic', 'full');"
            )

            # Заполняем parent_code для существующих учеников без кода
            cursor.execute("SELECT id FROM users WHERE (role = 'student' OR role IS NULL) AND (parent_code IS NULL OR parent_code = '');")
            for s_row in cursor.fetchall():
                pcode = generate_unique_parent_code(cursor)
                cursor.execute("UPDATE users SET parent_code = ? WHERE id = ?", (pcode, s_row['id']))

            # 2. Таблица игрового прогресса пользователя
            conn.execute('''
                CREATE TABLE IF NOT EXISTS user_data (
                    user_id INTEGER PRIMARY KEY,
                    avatar_frame TEXT DEFAULT 'orbit',
                    user_xp INTEGER DEFAULT 0,
                    bonus_xp INTEGER DEFAULT 0,
                    total_solved INTEGER DEFAULT 0,
                    theme TEXT DEFAULT 'dark',
                    metrics_json TEXT DEFAULT '[]',
                    trainer_records_json TEXT DEFAULT '{}',
                    claimed_gifts_json TEXT DEFAULT '{}',
                    updated_at TEXT NOT NULL,
                    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
                );
            ''')

            # 3. Таблица классов учителей
            conn.execute('''
                CREATE TABLE IF NOT EXISTS classes (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    teacher_id INTEGER NOT NULL,
                    name TEXT NOT NULL,
                    description TEXT DEFAULT '',
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE CASCADE
                );
            ''')
            conn.execute('''
                CREATE INDEX IF NOT EXISTS idx_classes_teacher ON classes(teacher_id);
            ''')

            # 4. Таблица состава классов (ученики в классах)
            conn.execute('''
                CREATE TABLE IF NOT EXISTS class_members (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    class_id INTEGER NOT NULL,
                    student_id INTEGER NOT NULL,
                    joined_at TEXT NOT NULL,
                    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
                    FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
                    UNIQUE(class_id, student_id)
                );
            ''')
            conn.execute('''
                CREATE INDEX IF NOT EXISTS idx_class_members_class ON class_members(class_id);
            ''')
            conn.execute('''
                CREATE INDEX IF NOT EXISTS idx_class_members_student ON class_members(student_id);
            ''')

            # 5. Таблица домашних заданий
            conn.execute('''
                CREATE TABLE IF NOT EXISTS homeworks (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    teacher_id INTEGER NOT NULL,
                    class_id INTEGER NOT NULL,
                    title TEXT NOT NULL,
                    description TEXT DEFAULT '',
                    subject TEXT NOT NULL,
                    tasks_json TEXT NOT NULL,
                    deadline_at TEXT,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE CASCADE,
                    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
                );
            ''')
            conn.execute('''
                CREATE INDEX IF NOT EXISTS idx_homeworks_class ON homeworks(class_id);
            ''')
            conn.execute('''
                CREATE INDEX IF NOT EXISTS idx_homeworks_teacher ON homeworks(teacher_id);
            ''')

            # 6. Таблица расписания занятий
            conn.execute('''
                CREATE TABLE IF NOT EXISTS lessons (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    teacher_id INTEGER NOT NULL,
                    class_id INTEGER NOT NULL,
                    title TEXT NOT NULL,
                    description TEXT DEFAULT '',
                    scheduled_at TEXT NOT NULL,
                    duration_min INTEGER DEFAULT 60,
                    homework_id INTEGER,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE CASCADE,
                    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
                    FOREIGN KEY (homework_id) REFERENCES homeworks(id) ON DELETE SET NULL
                );
            ''')
            conn.execute('''
                CREATE INDEX IF NOT EXISTS idx_lessons_class_date ON lessons(class_id, scheduled_at);
            ''')
            conn.execute('''
                CREATE INDEX IF NOT EXISTS idx_lessons_teacher_date ON lessons(teacher_id, scheduled_at);
            ''')

            # Миграция: student_id в lessons для назначения урока конкретному ученику
            cursor.execute('PRAGMA table_info(lessons);')
            lesson_cols = [row['name'] for row in cursor.fetchall()]
            if 'student_id' not in lesson_cols:
                conn.execute("ALTER TABLE lessons ADD COLUMN student_id INTEGER REFERENCES users(id) ON DELETE SET NULL;")
            conn.execute('''
                CREATE INDEX IF NOT EXISTS idx_lessons_student ON lessons(student_id);
            ''')

            # 6.1. Таблица связи уроков и прикреплённых домашних заданий (несколько Д/З на один урок)
            conn.execute('''
                CREATE TABLE IF NOT EXISTS lesson_homeworks (
                    lesson_id INTEGER NOT NULL,
                    homework_id INTEGER NOT NULL,
                    sort_order INTEGER DEFAULT 0,
                    created_at TEXT NOT NULL,
                    PRIMARY KEY (lesson_id, homework_id),
                    FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE,
                    FOREIGN KEY (homework_id) REFERENCES homeworks(id) ON DELETE CASCADE
                );
            ''')
            conn.execute('''
                CREATE INDEX IF NOT EXISTS idx_lesson_homeworks_lesson ON lesson_homeworks(lesson_id);
            ''')
            conn.execute('''
                CREATE INDEX IF NOT EXISTS idx_lesson_homeworks_hw ON lesson_homeworks(homework_id);
            ''')
            # Миграция существующих привязок lessons.homework_id в lesson_homeworks
            conn.execute('''
                INSERT OR IGNORE INTO lesson_homeworks (lesson_id, homework_id, sort_order, created_at)
                SELECT id, homework_id, 0, created_at
                FROM lessons
                WHERE homework_id IS NOT NULL;
            ''')

            # Миграция: student_id в homeworks для назначения Д/З конкретному ученику
            cursor.execute('PRAGMA table_info(homeworks);')
            hw_cols = [row['name'] for row in cursor.fetchall()]
            if 'student_id' not in hw_cols:
                conn.execute("ALTER TABLE homeworks ADD COLUMN student_id INTEGER REFERENCES users(id) ON DELETE SET NULL;")
            if 'is_deleted' not in hw_cols:
                conn.execute("ALTER TABLE homeworks ADD COLUMN is_deleted INTEGER DEFAULT 0;")
            if 'updated_at' not in hw_cols:
                conn.execute("ALTER TABLE homeworks ADD COLUMN updated_at TEXT;")
            if 'hw_type' not in hw_cols:
                conn.execute("ALTER TABLE homeworks ADD COLUMN hw_type TEXT DEFAULT 'homework';")
            if 'pass_threshold' not in hw_cols:
                conn.execute("ALTER TABLE homeworks ADD COLUMN pass_threshold INTEGER;")
            if 'conspect_url' not in hw_cols:
                conn.execute("ALTER TABLE homeworks ADD COLUMN conspect_url TEXT DEFAULT '';")
            if 'cheatsheets_json' not in hw_cols:
                conn.execute("ALTER TABLE homeworks ADD COLUMN cheatsheets_json TEXT DEFAULT '[]';")
            if 'is_archived' not in hw_cols:
                conn.execute("ALTER TABLE homeworks ADD COLUMN is_archived INTEGER DEFAULT 0;")
            if 'archived_at' not in hw_cols:
                conn.execute("ALTER TABLE homeworks ADD COLUMN archived_at TEXT;")
            conn.execute('''
                CREATE INDEX IF NOT EXISTS idx_homeworks_student ON homeworks(student_id);
            ''')
            conn.execute('''
                CREATE INDEX IF NOT EXISTS idx_homeworks_deleted ON homeworks(is_deleted);
            ''')
            conn.execute('''
                CREATE INDEX IF NOT EXISTS idx_homeworks_archived ON homeworks(is_archived);
            ''')
            conn.execute('''
                CREATE INDEX IF NOT EXISTS idx_homeworks_type ON homeworks(hw_type);
            ''')

            # Миграция: инвентарь бустов и данные игрового режима в user_data
            cursor.execute('PRAGMA table_info(user_data);')
            ud_cols = [row['name'] for row in cursor.fetchall()]
            if 'boosts_inventory_json' not in ud_cols:
                conn.execute("ALTER TABLE user_data ADD COLUMN boosts_inventory_json TEXT DEFAULT '{}';")
            if 'tower_stats_json' not in ud_cols:
                conn.execute("ALTER TABLE user_data ADD COLUMN tower_stats_json TEXT DEFAULT '{}';")
            if 'peak_xp' not in ud_cols:
                conn.execute("ALTER TABLE user_data ADD COLUMN peak_xp INTEGER DEFAULT 0;")

            # 7. Таблица сданных решений учеников
            conn.execute('''
                CREATE TABLE IF NOT EXISTS homework_submissions (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    homework_id INTEGER NOT NULL,
                    student_id INTEGER NOT NULL,
                    status TEXT DEFAULT 'draft',
                    answers_json TEXT DEFAULT '{}',
                    score INTEGER DEFAULT 0,
                    max_score INTEGER DEFAULT 0,
                    teacher_feedback TEXT DEFAULT '',
                    submitted_at TEXT,
                    checked_at TEXT,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (homework_id) REFERENCES homeworks(id) ON DELETE CASCADE,
                    FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
                    UNIQUE(homework_id, student_id)
                );
            ''')
            conn.execute('''
                CREATE INDEX IF NOT EXISTS idx_submissions_hw_student ON homework_submissions(homework_id, student_id);
            ''')
            conn.execute('''
                CREATE INDEX IF NOT EXISTS idx_submissions_student ON homework_submissions(student_id);
            ''')

            # Миграция: error_work_json в homework_submissions для учёта работы над ошибками
            cursor.execute('PRAGMA table_info(homework_submissions);')
            sub_cols = [row['name'] for row in cursor.fetchall()]
            if 'error_work_json' not in sub_cols:
                conn.execute("ALTER TABLE homework_submissions ADD COLUMN error_work_json TEXT DEFAULT '{}';")
            if 'attachments_json' not in sub_cols:
                conn.execute("ALTER TABLE homework_submissions ADD COLUMN attachments_json TEXT DEFAULT '{}';")
            if 'manual_scores_json' not in sub_cols:
                conn.execute("ALTER TABLE homework_submissions ADD COLUMN manual_scores_json TEXT DEFAULT '{}';")

            # Миграция: is_completed в lessons для учёта проведённых занятий
            cursor.execute('PRAGMA table_info(lessons);')
            lesson_cols = [row['name'] for row in cursor.fetchall()]
            if 'is_completed' not in lesson_cols:
                conn.execute("ALTER TABLE lessons ADD COLUMN is_completed INTEGER DEFAULT 0;")

            # Миграция: is_paid в lessons для учёта оплаты занятий
            if 'is_paid' not in lesson_cols:
                conn.execute("ALTER TABLE lessons ADD COLUMN is_paid INTEGER DEFAULT 0;")

            # Миграция: is_trial в lessons для пометки бесплатного пробного урока
            if 'is_trial' not in lesson_cols:
                conn.execute("ALTER TABLE lessons ADD COLUMN is_trial INTEGER DEFAULT 0;")

            # 8. Таблица методических планов занятий
            conn.execute('''
                CREATE TABLE IF NOT EXISTS methodical_plans (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    teacher_id INTEGER NOT NULL,
                    student_id INTEGER,
                    student_name TEXT NOT NULL,
                    title TEXT NOT NULL,
                    academic_year TEXT DEFAULT '2026-2027',
                    subject TEXT DEFAULT 'Математика',
                    tags_json TEXT DEFAULT '["#Репетиторство", "#Обучение"]',
                    goals TEXT DEFAULT '',
                    topics_json TEXT DEFAULT '[]',
                    monthly_counts_json TEXT DEFAULT '{}',
                    monthly_lessons_json TEXT DEFAULT '{}',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE CASCADE,
                    FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE SET NULL
                );
            ''')
            conn.execute('''
                CREATE INDEX IF NOT EXISTS idx_methodical_plans_teacher ON methodical_plans(teacher_id);
            ''')
            conn.execute('''
                CREATE INDEX IF NOT EXISTS idx_methodical_plans_student ON methodical_plans(student_id);
            ''')

            # 9. Таблица привязки родителей к ученикам
            conn.execute('''
                CREATE TABLE IF NOT EXISTS parent_student_links (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    parent_id INTEGER NOT NULL,
                    student_id INTEGER NOT NULL,
                    linked_at TEXT NOT NULL,
                    FOREIGN KEY (parent_id) REFERENCES users(id) ON DELETE CASCADE,
                    FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
                    UNIQUE(parent_id, student_id)
                );
            ''')
            conn.execute('''
                CREATE INDEX IF NOT EXISTS idx_parent_links_parent ON parent_student_links(parent_id);
            ''')
            conn.execute('''
                CREATE INDEX IF NOT EXISTS idx_parent_links_student ON parent_student_links(student_id);
            ''')

            # 10. Таблица учёта оплат и стоимости занятий учеников
            conn.execute('''
                CREATE TABLE IF NOT EXISTS student_billing (
                    student_id INTEGER PRIMARY KEY,
                    teacher_id INTEGER,
                    lesson_price INTEGER NOT NULL DEFAULT 700,
                    paid_lessons INTEGER NOT NULL DEFAULT 0,
                    manual_passed_lessons INTEGER DEFAULT NULL,
                    is_manual_paid INTEGER DEFAULT 0,
                    payer TEXT NOT NULL DEFAULT 'student',
                    updated_at TEXT NOT NULL,
                    FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
                    FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE SET NULL
                );
            ''')
            conn.execute('''
                CREATE INDEX IF NOT EXISTS idx_student_billing_teacher ON student_billing(teacher_id);
            ''')

            # Миграции для student_billing
            cursor.execute('PRAGMA table_info(student_billing);')
            sb_cols = [row['name'] for row in cursor.fetchall()]
            if sb_cols and 'is_manual_paid' not in sb_cols:
                conn.execute("ALTER TABLE student_billing ADD COLUMN is_manual_paid INTEGER DEFAULT 0;")
            if sb_cols and 'manual_passed_lessons' not in sb_cols:
                conn.execute("ALTER TABLE student_billing ADD COLUMN manual_passed_lessons INTEGER DEFAULT NULL;")
            if sb_cols and 'payer' not in sb_cols:
                conn.execute("ALTER TABLE student_billing ADD COLUMN payer TEXT DEFAULT 'student';")

            # 11. Таблица локальных отображаемых имён учеников для конкретного учителя
            conn.execute('''
                CREATE TABLE IF NOT EXISTS teacher_student_aliases (
                    teacher_id INTEGER NOT NULL,
                    student_id INTEGER NOT NULL,
                    custom_name TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    PRIMARY KEY (teacher_id, student_id),
                    FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE CASCADE,
                    FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
                );
            ''')
            conn.execute('''
                CREATE INDEX IF NOT EXISTS idx_teacher_student_aliases_teacher ON teacher_student_aliases(teacher_id);
            ''')

            # 12. Таблица постоянного (недельного) расписания учеников для учителя
            conn.execute('''
                CREATE TABLE IF NOT EXISTS student_recurring_schedules (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    teacher_id INTEGER NOT NULL,
                    student_id INTEGER NOT NULL,
                    class_id INTEGER,
                    slots_json TEXT NOT NULL DEFAULT '[]',
                    duration_min INTEGER NOT NULL DEFAULT 60,
                    updated_at TEXT NOT NULL,
                    FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE CASCADE,
                    FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
                    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE SET NULL,
                    UNIQUE(teacher_id, student_id)
                );
            ''')
            conn.execute('''
                CREATE INDEX IF NOT EXISTS idx_recurring_schedules_teacher ON student_recurring_schedules(teacher_id);
            ''')

            # 13. Таблица глобальных настроек сайта (доступно только администраторам на изменение)
            conn.execute('''
                CREATE TABLE IF NOT EXISTS site_settings (
                    key TEXT PRIMARY KEY,
                    value TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    updated_by INTEGER,
                    FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
                );
            ''')
            conn.execute('''
                INSERT OR IGNORE INTO site_settings (key, value, updated_at)
                VALUES ('new_year_decor', '1', ?);
            ''', (now_utc_iso(),))

            # 14. Заявки с экспресс-диагностики на бесплатный разбор / пробный урок
            conn.execute('''
                CREATE TABLE IF NOT EXISTS diagnostic_leads (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    track_id TEXT NOT NULL,
                    track_title TEXT NOT NULL,
                    correct_count INTEGER NOT NULL DEFAULT 0,
                    total_count INTEGER NOT NULL DEFAULT 0,
                    strengths_json TEXT NOT NULL DEFAULT '[]',
                    gaps_json TEXT NOT NULL DEFAULT '[]',
                    answers_json TEXT NOT NULL DEFAULT '[]',
                    student_name TEXT NOT NULL DEFAULT '',
                    contact TEXT NOT NULL,
                    student_grade TEXT NOT NULL DEFAULT '',
                    preferred_time TEXT NOT NULL DEFAULT '',
                    comment TEXT NOT NULL DEFAULT '',
                    status TEXT NOT NULL DEFAULT 'new',
                    teacher_note TEXT NOT NULL DEFAULT '',
                    handled_by INTEGER,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    FOREIGN KEY (handled_by) REFERENCES users(id) ON DELETE SET NULL
                );
            ''')
            conn.execute('''
                CREATE INDEX IF NOT EXISTS idx_diagnostic_leads_status_created
                ON diagnostic_leads(status, created_at DESC);
            ''')

            # 15. Одноразовые инвайт-ссылки для приглашения учителей (управляет только администратор)
            conn.execute('''
                CREATE TABLE IF NOT EXISTS teacher_invites (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    token TEXT UNIQUE NOT NULL,
                    tier TEXT NOT NULL DEFAULT 'basic',
                    note TEXT NOT NULL DEFAULT '',
                    created_by INTEGER,
                    created_at TEXT NOT NULL,
                    expires_at TEXT,
                    used_by INTEGER,
                    used_at TEXT,
                    is_revoked INTEGER NOT NULL DEFAULT 0,
                    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
                    FOREIGN KEY (used_by) REFERENCES users(id) ON DELETE SET NULL
                );
            ''')
            conn.execute('''
                CREATE INDEX IF NOT EXISTS idx_teacher_invites_token ON teacher_invites(token);
            ''')

            # 16. Привязка Telegram-аккаунтов учеников к напоминаниям об уроках и ДЗ
            conn.execute('''
                CREATE TABLE IF NOT EXISTS telegram_links (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER UNIQUE NOT NULL,
                    telegram_id INTEGER UNIQUE NOT NULL,
                    telegram_username TEXT DEFAULT '',
                    remind_lessons INTEGER NOT NULL DEFAULT 1,
                    remind_hw INTEGER NOT NULL DEFAULT 1,
                    lesson_lead_min INTEGER NOT NULL DEFAULT 60,
                    hw_remind_hour INTEGER NOT NULL DEFAULT 18,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
                );
            ''')
            conn.execute('''
                CREATE INDEX IF NOT EXISTS idx_telegram_links_tg ON telegram_links(telegram_id);
            ''')
            conn.execute('''
                CREATE TABLE IF NOT EXISTS telegram_reminder_logs (
                    dedupe_key TEXT PRIMARY KEY,
                    sent_at TEXT NOT NULL
                );
            ''')

            # Auto-heal: recalculate user_xp and total_solved for records with metrics
            try:
                cur_heal = conn.cursor()
                cur_heal.execute("SELECT user_id, user_xp, bonus_xp, total_solved, metrics_json FROM user_data WHERE length(metrics_json) > 2")
                for urow in cur_heal.fetchall():
                    calc_xp, calc_solved = compute_user_metrics_xp(urow[4], urow[2])
                    cur_xp = int(urow[1] or 0)
                    cur_solved = int(urow[3] or 0)
                    if calc_xp > cur_xp or calc_solved > cur_solved:
                        conn.execute("UPDATE user_data SET user_xp = ?, total_solved = ? WHERE user_id = ?", (max(cur_xp, calc_xp), max(cur_solved, calc_solved), urow[0]))
            except Exception:
                pass
    finally:
        conn.close()


def validate_username(username: str) -> Tuple[bool, str]:
    """Проверка корректности логина."""
    if not username:
        return False, "Имя пользователя не может быть пустым."
    username = username.strip()
    if len(username) < 3 or len(username) > 30:
        return False, "Длина логина должна быть от 3 до 30 символов."
    if not USERNAME_REGEX.match(username):
        return False, "Логин может содержать только буквы, цифры, дефис и знак подчёркивания."
    return True, ""


def validate_display_name(display_name: Optional[str], max_len: int = 30) -> Tuple[bool, str, str]:
    """Проверяет и нормализует отображаемое имя (без HTML-тегов и управляющих символов)."""
    if display_name is None:
        return False, "Имя не может быть пустым.", ""
    clean = str(display_name).strip()
    if not clean:
        return False, "Имя не может быть пустым.", ""
    if DISPLAY_NAME_FORBIDDEN_RE.search(clean):
        return False, "Имя не должно содержать символы < и > или управляющие символы.", ""
    return True, "", clean[:max_len]


def validate_password(password: str) -> Tuple[bool, str]:
    """Проверка корректности пароля."""
    if not password:
        return False, "Пароль не может быть пустым."
    if len(password) < 6:
        return False, "Пароль должен содержать не менее 6 символов."
    if len(password) > 128:
        return False, "Пароль слишком длинный (максимум 128 символов)."
    return True, ""


def create_user(
    username: str,
    password: str,
    display_name: Optional[str] = None,
    initial_data: Optional[Dict[str, Any]] = None,
    role: str = 'student'
) -> Dict[str, Any]:
    """
    Регистрация нового пользователя.
    Возвращает словарь с данными пользователя или вызывает ValueError при ошибке валидации.
    """
    valid_u, msg_u = validate_username(username)
    if not valid_u:
        raise ValueError(msg_u)

    valid_p, msg_p = validate_password(password)
    if not valid_p:
        raise ValueError(msg_p)

    username_clean = username.strip()
    if display_name is not None and str(display_name).strip():
        valid_dn, msg_dn, display_name_clean = validate_display_name(display_name, max_len=30)
        if not valid_dn:
            raise ValueError(msg_dn)
    else:
        display_name_clean = username_clean[:30]
    password_hash = generate_password_hash(password, method='pbkdf2:sha256')
    now_iso = datetime.now(timezone.utc).isoformat()
    clean_role = role if role in ('student', 'teacher', 'admin', 'parent') else 'student'

    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        with conn:
            cursor = conn.cursor()
            parent_code = None
            if clean_role == 'student':
                parent_code = generate_unique_parent_code(cursor)

            teacher_tier = 'full' if clean_role == 'admin' else 'basic'
            cursor.execute(
                '''
                INSERT INTO users (username, display_name, password_hash, created_at, last_login, role, parent_code, teacher_tier)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ''',
                (username_clean, display_name_clean, password_hash, now_iso, now_iso, clean_role, parent_code, teacher_tier)
            )
            user_id = cursor.lastrowid

            # Подготовка начальных данных пользователя (гостевой localStorage)
            init_data = initial_data or {}
            avatar_frame = str(init_data.get('avatarFrame', 'orbit'))[:32]
            user_xp = int(init_data.get('userXP', 0) or 0)
            bonus_xp = int(init_data.get('bonusXp', 0) or 0)
            total_solved = int(init_data.get('totalSolvedTasks', 0) or 0)
            theme = str(init_data.get('theme', 'dark'))[:16]

            metrics = init_data.get('metrics', [])
            metrics_json = json.dumps(metrics if isinstance(metrics, list) else [], ensure_ascii=False)

            trainer_records = init_data.get('trainerRecords', {})
            trainer_records_json = json.dumps(trainer_records if isinstance(trainer_records, dict) else {}, ensure_ascii=False)

            claimed_gifts = init_data.get('claimedGifts', {})
            claimed_gifts_json = json.dumps(claimed_gifts if isinstance(claimed_gifts, dict) else {}, ensure_ascii=False)

            cursor.execute(
                '''
                INSERT INTO user_data (
                    user_id, avatar_frame, user_xp, bonus_xp, total_solved,
                    theme, metrics_json, trainer_records_json, claimed_gifts_json, updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ''',
                (
                    user_id, avatar_frame, user_xp, bonus_xp, total_solved,
                    theme, metrics_json, trainer_records_json, claimed_gifts_json, now_iso
                )
            )

        return {
            'id': user_id,
            'username': username_clean,
            'display_name': display_name_clean,
            'role': clean_role,
            'teacher_tier': teacher_tier,
            'teacherTier': teacher_tier,
            'parent_code': parent_code,
            'parentCode': parent_code,
            'created_at': now_iso,
            'last_login': now_iso
        }
    except sqlite3.IntegrityError:
        raise ValueError("Пользователь с таким логином уже существует.")
    finally:
        conn.close()


def reset_user_password(username: str, new_password: str) -> bool:
    """Сброс пароля пользователя администратором или CLI-командой."""
    valid_p, msg_p = validate_password(new_password)
    if not valid_p:
        raise ValueError(msg_p)
    password_hash = generate_password_hash(new_password, method='pbkdf2:sha256')
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        with conn:
            cursor = conn.cursor()
            cursor.execute(
                "UPDATE users SET password_hash = ? WHERE username = ? COLLATE NOCASE",
                (password_hash, username.strip())
            )
            return cursor.rowcount > 0
    finally:
        conn.close()


def reset_user_password_by_id(user_id: int, new_password: str) -> bool:
    """Сброс/смена пароля пользователя по его ID."""
    valid_p, msg_p = validate_password(new_password)
    if not valid_p:
        raise ValueError(msg_p)
    password_hash = generate_password_hash(new_password, method='pbkdf2:sha256')
    conn = get_db_connection()
    try:
        with conn:
            cursor = conn.cursor()
            cursor.execute(
                "UPDATE users SET password_hash = ? WHERE id = ?",
                (password_hash, int(user_id))
            )
            return cursor.rowcount > 0
    finally:
        conn.close()


def teacher_owns_student(teacher_id: int, student_id: int) -> bool:
    """Проверяет, состоит ли ученик хотя бы в одном классе указанного учителя."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute('''
            SELECT 1
            FROM class_members cm
            JOIN classes c ON c.id = cm.class_id
            WHERE c.teacher_id = ? AND cm.student_id = ?
            LIMIT 1
        ''', (int(teacher_id), int(student_id)))
        return cursor.fetchone() is not None
    finally:
        conn.close()


def authenticate_user(username: str, password: str) -> Optional[Dict[str, Any]]:
    """Аутентификация пользователя по логину и паролю."""
    if not username or not password:
        return None

    username_clean = username.strip()
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            'SELECT id, username, display_name, password_hash, created_at, last_login, role, parent_code, school_grade, teacher_tier, tz_offset_min FROM users WHERE username = ? COLLATE NOCASE',
            (username_clean,)
        )
        row = cursor.fetchone()
        if not row:
            return None

        if not check_password_hash(row['password_hash'], password):
            return None

        now_iso = datetime.now(timezone.utc).isoformat()
        cursor = conn.cursor()
        with conn:
            conn.execute('UPDATE users SET last_login = ? WHERE id = ?', (now_iso, row['id']))

        role_val = row['role'] or 'student'
        tier_val = 'full' if role_val == 'admin' else (row['teacher_tier'] or 'basic')
        return {
            'id': row['id'],
            'username': row['username'],
            'display_name': row['display_name'],
            'role': role_val,
            'teacher_tier': tier_val,
            'teacherTier': tier_val,
            'parent_code': row['parent_code'],
            'school_grade': row['school_grade'] or '',
            'tz_offset_min': int(row['tz_offset_min']) if ('tz_offset_min' in row.keys() and row['tz_offset_min'] is not None) else None,
            'parentCode': row['parent_code'],
            'created_at': row['created_at'],
            'last_login': now_iso
        }
    finally:
        conn.close()


def get_user_by_id(user_id: int) -> Optional[Dict[str, Any]]:
    """Получение базовой информации о пользователе по ID."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            'SELECT id, username, display_name, created_at, last_login, role, parent_code, school_grade, teacher_tier, tz_offset_min FROM users WHERE id = ?',
            (user_id,)
        )
        row = cursor.fetchone()
        if not row:
            return None
        res = dict(row)
        if not res.get('role'):
            res['role'] = 'student'
        tier_val = 'full' if res['role'] == 'admin' else (res.get('teacher_tier') or 'basic')
        res['teacher_tier'] = tier_val
        res['teacherTier'] = tier_val
        res['parentCode'] = res.get('parent_code')
        res['schoolGrade'] = res.get('school_grade') or ''
        res['tzOffsetMin'] = int(res['tz_offset_min']) if res.get('tz_offset_min') is not None else None
        return res
    finally:
        conn.close()


def get_user_by_username(username: str) -> Optional[Dict[str, Any]]:
    """Получение базовой информации о пользователе по логину (регистронезависимо)."""
    if not username:
        return None
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            'SELECT id, username, display_name, created_at, last_login, role, parent_code, teacher_tier FROM users WHERE username = ? COLLATE NOCASE',
            (username.strip(),)
        )
        row = cursor.fetchone()
        if not row:
            return None
        res = dict(row)
        if not res.get('role'):
            res['role'] = 'student'
        tier_val = 'full' if res['role'] == 'admin' else (res.get('teacher_tier') or 'basic')
        res['teacher_tier'] = tier_val
        res['teacherTier'] = tier_val
        res['parentCode'] = res.get('parent_code')
        return res
    finally:
        conn.close()


def set_user_role(user_id: int, role: str) -> bool:
    """Устанавливает роль пользователя ('student', 'teacher', 'admin', 'parent')."""
    if role not in ('student', 'teacher', 'admin', 'parent'):
        raise ValueError("Некорректная роль пользователя.")
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        with conn:
            cursor = conn.cursor()
            if role == 'student':
                # Убеждаемся, что у ученика есть parent_code
                cursor.execute("SELECT parent_code FROM users WHERE id = ?", (user_id,))
                urow = cursor.fetchone()
                if not urow or not urow['parent_code']:
                    pcode = generate_unique_parent_code(cursor)
                    cursor.execute('UPDATE users SET role = ?, parent_code = ? WHERE id = ?', (role, pcode, user_id))
                    return cursor.rowcount > 0
            cursor.execute('UPDATE users SET role = ? WHERE id = ?', (role, user_id))
            return cursor.rowcount > 0
    finally:
        conn.close()


def set_user_role_by_username(username: str, role: str) -> bool:
    """Устанавливает роль пользователя по его логину."""
    user = get_user_by_username(username)
    if not user:
        return False
    return set_user_role(user['id'], role)


def set_user_teacher_tier(user_id: int, tier: str) -> bool:
    """Устанавливает тариф учителя ('basic' или 'full')."""
    clean_tier = (tier or '').strip().lower()
    if clean_tier not in TEACHER_TIERS:
        raise ValueError("Некорректный тариф учителя. Допустимые значения: basic, full.")
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        with conn:
            cursor.execute(
                'UPDATE users SET teacher_tier = ? WHERE id = ?',
                (clean_tier, user_id)
            )
            return cursor.rowcount > 0
    finally:
        conn.close()


def _compute_invite_status(row: Any, now_dt: Optional[datetime] = None) -> str:
    """Вычисляет статус одноразовой инвайт-ссылки."""
    if int(row['is_revoked'] or 0):
        return 'revoked'
    if row['used_by'] is not None or row['used_at']:
        return 'used'
    expires_at = row['expires_at']
    if expires_at:
        try:
            exp_dt = datetime.fromisoformat(str(expires_at).replace('Z', '+00:00'))
            if exp_dt.tzinfo is None:
                exp_dt = exp_dt.replace(tzinfo=timezone.utc)
            cur = now_dt or datetime.now(timezone.utc)
            if cur >= exp_dt:
                return 'expired'
        except Exception:
            pass
    return 'active'


def create_teacher_invite(
    created_by: Optional[int],
    tier: str = 'basic',
    note: str = '',
    expires_days: Optional[int] = 7
) -> Dict[str, Any]:
    """Создаёт одноразовую инвайт-ссылку для активации роли учителя."""
    clean_tier = (tier or 'basic').strip().lower()
    if clean_tier not in TEACHER_TIERS:
        raise ValueError("Некорректный тариф инвайта. Допустимые значения: basic, full.")
    clean_note = str(note or '').strip()[:120]
    now_dt = datetime.now(timezone.utc)
    now_iso = now_dt.isoformat()
    expires_at = None
    if expires_days is not None:
        try:
            days_int = int(expires_days)
            if days_int > 0:
                days_int = min(days_int, 365)
                expires_at = (now_dt + timedelta(days=days_int)).isoformat()
        except (ValueError, TypeError):
            expires_at = (now_dt + timedelta(days=7)).isoformat()

    token = secrets.token_urlsafe(18)
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        with conn:
            cursor.execute(
                '''
                INSERT INTO teacher_invites (token, tier, note, created_by, created_at, expires_at, is_revoked)
                VALUES (?, ?, ?, ?, ?, ?, 0)
                ''',
                (token, clean_tier, clean_note, created_by, now_iso, expires_at)
            )
            inv_id = cursor.lastrowid
        return {
            'id': inv_id,
            'token': token,
            'tier': clean_tier,
            'tierLabel': 'Полный' if clean_tier == 'full' else 'Базовый 2×5',
            'note': clean_note,
            'createdBy': created_by,
            'createdAt': now_iso,
            'expiresAt': expires_at,
            'usedBy': None,
            'usedByUsername': None,
            'usedByName': None,
            'usedAt': None,
            'isRevoked': False,
            'status': 'active'
        }
    finally:
        conn.close()


def list_teacher_invites() -> List[Dict[str, Any]]:
    """Возвращает список всех инвайт-ссылок для администратора."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            '''
            SELECT ti.*,
                   cu.username AS created_by_username,
                   uu.username AS used_by_username,
                   uu.display_name AS used_by_name
            FROM teacher_invites ti
            LEFT JOIN users cu ON cu.id = ti.created_by
            LEFT JOIN users uu ON uu.id = ti.used_by
            ORDER BY ti.id DESC
            '''
        )
        now_dt = datetime.now(timezone.utc)
        out: List[Dict[str, Any]] = []
        for row in cursor.fetchall():
            tier_val = row['tier'] if row['tier'] in TEACHER_TIERS else 'basic'
            out.append({
                'id': row['id'],
                'token': row['token'],
                'tier': tier_val,
                'tierLabel': 'Полный' if tier_val == 'full' else 'Базовый 2×5',
                'note': row['note'] or '',
                'createdBy': row['created_by'],
                'createdByUsername': row['created_by_username'] or '',
                'createdAt': row['created_at'],
                'expiresAt': row['expires_at'],
                'usedBy': row['used_by'],
                'usedByUsername': row['used_by_username'] or '',
                'usedByName': row['used_by_name'] or '',
                'usedAt': row['used_at'],
                'isRevoked': bool(row['is_revoked']),
                'status': _compute_invite_status(row, now_dt)
            })
        return out
    finally:
        conn.close()


def revoke_teacher_invite(invite_id: int) -> bool:
    """Отзывает неиспользованную инвайт-ссылку."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        with conn:
            cursor.execute(
                'UPDATE teacher_invites SET is_revoked = 1 WHERE id = ? AND used_by IS NULL',
                (invite_id,)
            )
            return cursor.rowcount > 0
    finally:
        conn.close()


def get_teacher_invite_preview(token: str) -> Dict[str, Any]:
    """Публичная безопасная проверка инвайт-ссылки (без раскрытия заметок и создателя)."""
    clean_token = str(token or '').strip()
    if not clean_token or len(clean_token) > 128:
        return {'valid': False, 'status': 'not_found', 'error': 'Ссылка-приглашение не найдена.'}
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            'SELECT token, tier, expires_at, used_by, used_at, is_revoked FROM teacher_invites WHERE token = ?',
            (clean_token,)
        )
        row = cursor.fetchone()
        if not row:
            return {'valid': False, 'status': 'not_found', 'error': 'Ссылка-приглашение не найдена или недействительна.'}
        status = _compute_invite_status(row)
        tier_val = row['tier'] if row['tier'] in TEACHER_TIERS else 'basic'
        tier_label = 'Полный тариф (без ограничений)' if tier_val == 'full' else f'Базовый тариф (до {TEACHER_BASIC_MAX_CLASSES} классов и до {TEACHER_BASIC_MAX_STUDENTS_PER_CLASS} учеников в классе)'
        if status == 'revoked':
            return {'valid': False, 'status': 'revoked', 'error': 'Эта ссылка-приглашение была отозвана администратором.'}
        if status == 'used':
            return {'valid': False, 'status': 'used', 'error': 'Эта ссылка-приглашение уже была использована.'}
        if status == 'expired':
            return {'valid': False, 'status': 'expired', 'error': 'Срок действия этой ссылки-приглашения истёк.'}
        return {
            'valid': True,
            'status': 'active',
            'tier': tier_val,
            'tierLabel': tier_label,
            'expiresAt': row['expires_at']
        }
    finally:
        conn.close()


def accept_teacher_invite(token: str, user_id: int) -> Dict[str, Any]:
    """Атомарно активирует одноразовую инвайт-ссылку и выдаёт пользователю роль учителя."""
    clean_token = str(token or '').strip()
    if not clean_token or len(clean_token) > 128:
        raise ValueError("Некорректная ссылка-приглашение.")

    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        with conn:
            cursor.execute('SELECT id, username, display_name, role, teacher_tier FROM users WHERE id = ?', (user_id,))
            user = cursor.fetchone()
            if not user:
                raise ValueError("Пользователь не найден.")
            if (user['role'] or 'student') in ('teacher', 'admin'):
                raise ValueError("У вашего аккаунта уже есть доступ преподавателя.")

            cursor.execute(
                'SELECT id, token, tier, expires_at, used_by, used_at, is_revoked FROM teacher_invites WHERE token = ?',
                (clean_token,)
            )
            inv = cursor.fetchone()
            if not inv:
                raise ValueError("Ссылка-приглашение не найдена или недействительна.")
            status = _compute_invite_status(inv)
            if status == 'revoked':
                raise ValueError("Эта ссылка-приглашение была отозвана администратором.")
            if status == 'used':
                raise ValueError("Эта ссылка-приглашение уже была использована.")
            if status == 'expired':
                raise ValueError("Срок действия этой ссылки-приглашения истёк.")

            tier_val = inv['tier'] if inv['tier'] in TEACHER_TIERS else 'basic'
            now_iso = datetime.now(timezone.utc).isoformat()

            cursor.execute(
                '''
                UPDATE teacher_invites
                SET used_by = ?, used_at = ?
                WHERE id = ? AND used_by IS NULL AND is_revoked = 0
                ''',
                (user_id, now_iso, inv['id'])
            )
            if cursor.rowcount == 0:
                raise ValueError("Эта ссылка-приглашение уже была использована.")

            cursor.execute(
                "UPDATE users SET role = 'teacher', teacher_tier = ? WHERE id = ?",
                (tier_val, user_id)
            )

        updated = {
            'id': user['id'],
            'username': user['username'],
            'displayName': user['display_name'],
            'role': 'teacher',
            'teacherTier': tier_val,
        }
        updated['tariff'] = get_teacher_tariff(updated)
        return updated
    finally:
        conn.close()


def delete_user(user_id: int) -> bool:
    """Удаляет пользователя и все связанные с ним данные из базы данных."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        with conn:
            cursor = conn.cursor()
            cursor.execute("PRAGMA foreign_keys = ON;")
            cursor.execute("DELETE FROM homework_submissions WHERE student_id = ?", (user_id,))
            cursor.execute("DELETE FROM class_members WHERE student_id = ?", (user_id,))
            cursor.execute("DELETE FROM user_data WHERE user_id = ?", (user_id,))
            cursor.execute("DELETE FROM lessons WHERE teacher_id = ? OR student_id = ?", (user_id, user_id))
            cursor.execute("DELETE FROM methodical_plans WHERE teacher_id = ? OR student_id = ?", (user_id, user_id))
            cursor.execute("DELETE FROM homeworks WHERE teacher_id = ?", (user_id,))
            cursor.execute("DELETE FROM classes WHERE teacher_id = ?", (user_id,))
            cursor.execute("DELETE FROM student_billing WHERE student_id = ? OR teacher_id = ?", (user_id, user_id))
            cursor.execute("DELETE FROM users WHERE id = ?", (user_id,))
            return cursor.rowcount > 0
    finally:
        conn.close()


def compute_user_metrics_xp(metrics_raw: Any, bonus_xp: int = 0) -> Tuple[int, int]:
    """
    Вычисляет реальный накопленный XP и количество уникальных верно решённых задач
    на основе журнала попыток (metrics_json):
      - 10 XP за каждую уникальную верно решённую задачу
      - 2 XP за попытку с ошибкой (если задача ещё не решена верно)
      - плюс bonus_xp (награды за серии и достижения)
      - total_solved: количество уникальных верно решённых задач
    """
    if isinstance(metrics_raw, str):
        try:
            metrics = json.loads(metrics_raw)
        except Exception:
            metrics = []
    elif isinstance(metrics_raw, list):
        metrics = metrics_raw
    else:
        metrics = []

    xp_by_task: Dict[str, int] = {}
    solved_set: Set[str] = set()

    for m in metrics:
        if not isinstance(m, dict):
            continue
        subj = str(m.get('subject') or '')
        task_id = str(m.get('taskId') or m.get('taskName') or '')
        task_key = f"{subj}:{task_id}" if task_id else str(m.get('skill') or id(m))
        is_correct = bool(m.get('correct'))

        pts = 10 if is_correct else 2
        xp_by_task[task_key] = max(xp_by_task.get(task_key, 0), pts)
        if is_correct:
            solved_set.add(task_key)

    total_xp = sum(xp_by_task.values()) + int(bonus_xp or 0)
    return total_xp, len(solved_set)


def get_user_data(user_id: int) -> Optional[Dict[str, Any]]:
    """Получение полного игрового прогресса пользователя по ID."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            '''
            SELECT u.id, u.username, u.display_name, u.role,
                   d.avatar_frame, d.user_xp, d.bonus_xp, d.total_solved,
                   d.theme, d.metrics_json, d.trainer_records_json, d.claimed_gifts_json,
                   d.boosts_inventory_json, d.tower_stats_json, d.peak_xp, d.updated_at
            FROM users u
            LEFT JOIN user_data d ON u.id = d.user_id
            WHERE u.id = ?
            ''',
            (user_id,)
        )
        row = cursor.fetchone()
        if not row:
            return None

        try:
            metrics = json.loads(row['metrics_json'] or '[]')
        except Exception:
            metrics = []

        try:
            trainer_records = json.loads(row['trainer_records_json'] or '{}')
        except Exception:
            trainer_records = {}

        try:
            claimed_gifts = json.loads(row['claimed_gifts_json'] or '{}')
        except Exception:
            claimed_gifts = {}

        try:
            boosts_inventory = json.loads(row['boosts_inventory_json'] or '{}')
        except Exception:
            boosts_inventory = {}

        try:
            tower_stats = json.loads(row['tower_stats_json'] or '{}')
        except Exception:
            tower_stats = {}

        calc_xp, calc_solved = compute_user_metrics_xp(metrics, row['bonus_xp'])
        final_xp = int(row['user_xp'] or 0) if row['user_xp'] is not None else calc_xp
        final_solved = max(int(row['total_solved'] or 0), calc_solved)
        raw_peak = int(row['peak_xp'] or 0) if 'peak_xp' in row.keys() and row['peak_xp'] is not None else 0
        final_peak = max(raw_peak, final_xp)

        return {
            'userId': row['id'],
            'username': row['username'],
            'userName': row['display_name'] or row['username'],
            'role': row['role'] or 'student',
            'avatarFrame': row['avatar_frame'] or 'orbit',
            'userXP': final_xp,
            'peakXp': final_peak,
            'bonusXp': row['bonus_xp'] or 0,
            'totalSolvedTasks': final_solved,
            'theme': row['theme'] or 'dark',
            'metrics': metrics,
            'trainerRecords': trainer_records,
            'claimedGifts': claimed_gifts,
            'boostsInventory': boosts_inventory,
            'towerStats': tower_stats,
            'updatedAt': row['updated_at']
        }
    finally:
        conn.close()


def save_user_data(user_id: int, payload: Dict[str, Any]) -> str:
    """
    Сохранение/синхронизация прогресса пользователя в БД.
    Возвращает ISO-таймштамп обновления.
    """
    now_iso = datetime.now(timezone.utc).isoformat()
    avatar_frame = str(payload.get('avatarFrame', 'orbit'))[:32]
    bonus_xp = int(payload.get('bonusXp', 0) or 0)
    theme = str(payload.get('theme', 'dark'))[:16]
    display_name = payload.get('userName')

    metrics = payload.get('metrics')
    if not isinstance(metrics, list) and isinstance(payload.get('studyMetrics'), list):
        metrics = payload.get('studyMetrics')
    if not isinstance(metrics, list):
        metrics = []
    metrics_json = json.dumps(metrics, ensure_ascii=False)

    calc_xp, calc_solved = compute_user_metrics_xp(metrics, bonus_xp)
    raw_user_xp = int(payload.get('userXP', 0) or 0)
    raw_total_solved = int(payload.get('totalSolvedTasks', 0) or 0)
    # Если передан явный userXP (например, после ставки в рулетке или покупки буста)
    if 'userXP' in payload or 'user_xp' in payload:
        user_xp = max(0, raw_user_xp)
    else:
        user_xp = max(raw_user_xp, calc_xp)
    total_solved = max(raw_total_solved, calc_solved)

    trainer_records = payload.get('trainerRecords', {})
    trainer_records_json = json.dumps(trainer_records if isinstance(trainer_records, dict) else {}, ensure_ascii=False)

    claimed_gifts = payload.get('claimedGifts', {})
    claimed_gifts_json = json.dumps(claimed_gifts if isinstance(claimed_gifts, dict) else {}, ensure_ascii=False)

    boosts_inventory = payload.get('boostsInventory') or payload.get('boosts_inventory') or {}
    boosts_inventory_json = json.dumps(boosts_inventory if isinstance(boosts_inventory, dict) else {}, ensure_ascii=False)

    tower_stats = payload.get('towerStats') or payload.get('tower_stats') or {}
    tower_stats_json = json.dumps(tower_stats if isinstance(tower_stats, dict) else {}, ensure_ascii=False)

    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        with conn:
            # Обновляем отображаемое имя, если передано, валидно и не является гостевым дефолтом
            if display_name and isinstance(display_name, str):
                valid_dn, _, clean_name = validate_display_name(display_name, max_len=30)
                if valid_dn and clean_name != 'Ученик':
                    conn.execute('UPDATE users SET display_name = ? WHERE id = ?', (clean_name, user_id))

            cursor.execute("SELECT peak_xp FROM user_data WHERE user_id = ?", (user_id,))
            cur_row = cursor.fetchone()
            prev_peak = int(cur_row['peak_xp'] or 0) if cur_row and cur_row['peak_xp'] is not None else 0
            incoming_peak = int(payload.get('peakXp') or payload.get('peak_xp') or 0)
            final_peak = max(prev_peak, incoming_peak, user_xp)

            conn.execute(
                '''
                INSERT INTO user_data (
                    user_id, avatar_frame, user_xp, bonus_xp, total_solved,
                    theme, metrics_json, trainer_records_json, claimed_gifts_json,
                    boosts_inventory_json, tower_stats_json, peak_xp, updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(user_id) DO UPDATE SET
                    avatar_frame = excluded.avatar_frame,
                    user_xp = excluded.user_xp,
                    bonus_xp = excluded.bonus_xp,
                    total_solved = excluded.total_solved,
                    theme = excluded.theme,
                    metrics_json = excluded.metrics_json,
                    trainer_records_json = excluded.trainer_records_json,
                    claimed_gifts_json = excluded.claimed_gifts_json,
                    boosts_inventory_json = excluded.boosts_inventory_json,
                    tower_stats_json = excluded.tower_stats_json,
                    peak_xp = MAX(COALESCE(user_data.peak_xp, 0), excluded.peak_xp),
                    updated_at = excluded.updated_at
                ''',
                (
                    user_id, avatar_frame, user_xp, bonus_xp, total_solved,
                    theme, metrics_json, trainer_records_json, claimed_gifts_json,
                    boosts_inventory_json, tower_stats_json, final_peak, now_iso
                )
            )
        return now_iso
    finally:
        conn.close()


# ============================================================================
# ФУНКЦИИ УПРАВЛЕНИЯ КЛАССАМИ И АДМИН-ПАНЕЛЬЮ УЧИТЕЛЯ
# ============================================================================

def create_class(teacher_id: int, name: str, description: str = '', enforce_limits: bool = True) -> Dict[str, Any]:
    """Создаёт новый класс учителя с проверкой лимита тарифа."""
    clean_name = (name or '').strip()
    if not clean_name:
        raise ValueError("Название класса не может быть пустым.")
    if len(clean_name) > 60:
        raise ValueError("Название класса слишком длинное (максимум 60 символов).")

    clean_desc = (description or '').strip()[:200]
    now_iso = datetime.now(timezone.utc).isoformat()

    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        with conn:
            cursor = conn.cursor()
            if enforce_limits:
                cursor.execute('SELECT role, teacher_tier FROM users WHERE id = ?', (teacher_id,))
                owner = cursor.fetchone()
                owner_role = (owner['role'] if owner else 'teacher') or 'teacher'
                owner_tier = (owner['teacher_tier'] if owner else 'basic') or 'basic'
                if owner_role != 'admin' and owner_tier != 'full':
                    cursor.execute('SELECT COUNT(*) AS cnt FROM classes WHERE teacher_id = ?', (teacher_id,))
                    current_count = int(cursor.fetchone()['cnt'] or 0)
                    if current_count >= TEACHER_BASIC_MAX_CLASSES:
                        raise TariffLimitError(
                            f"На базовом тарифе можно создать не более {TEACHER_BASIC_MAX_CLASSES} классов. "
                            f"Для перехода на полный тариф обратитесь к администратору.",
                            code='CLASS_LIMIT_REACHED'
                        )
            cursor.execute(
                '''
                INSERT INTO classes (teacher_id, name, description, created_at)
                VALUES (?, ?, ?, ?)
                ''',
                (teacher_id, clean_name, clean_desc, now_iso)
            )
            class_id = cursor.lastrowid
            return {
                'id': class_id,
                'teacherId': teacher_id,
                'name': clean_name,
                'description': clean_desc,
                'createdAt': now_iso,
                'studentCount': 0
            }
    finally:
        conn.close()


def get_teacher_classes(teacher_id: int) -> List[Dict[str, Any]]:
    """Получает все классы учителя с количеством учеников в каждом."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            '''
            SELECT c.id, c.teacher_id, c.name, c.description, c.created_at,
                   COUNT(cm.student_id) as student_count
            FROM classes c
            LEFT JOIN class_members cm ON c.id = cm.class_id
            WHERE c.teacher_id = ?
            GROUP BY c.id
            ORDER BY c.id DESC
            ''',
            (teacher_id,)
        )
        classes = []
        for row in cursor.fetchall():
            classes.append({
                'id': row['id'],
                'teacherId': row['teacher_id'],
                'name': row['name'],
                'description': row['description'] or '',
                'createdAt': row['created_at'],
                'studentCount': row['student_count']
            })
        return classes
    finally:
        conn.close()


def delete_class(class_id: int, teacher_id: Optional[int] = None) -> bool:
    """Удаляет класс учителя."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        with conn:
            cursor = conn.cursor()
            if teacher_id is not None:
                cursor.execute('DELETE FROM classes WHERE id = ? AND teacher_id = ?', (class_id, teacher_id))
            else:
                cursor.execute('DELETE FROM classes WHERE id = ?', (class_id,))
            return cursor.rowcount > 0
    finally:
        conn.close()


def get_class_details(
    class_id: int,
    teacher_id: Optional[int] = None,
    viewer_teacher_id: Optional[int] = None,
    tz_offset_minutes: Optional[int] = None
) -> Optional[Dict[str, Any]]:
    """Получает детальную информацию о классе и список его учеников."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        if teacher_id is not None:
            cursor.execute('SELECT * FROM classes WHERE id = ? AND teacher_id = ?', (class_id, teacher_id))
        else:
            cursor.execute('SELECT * FROM classes WHERE id = ?', (class_id,))

        class_row = cursor.fetchone()
        if not class_row:
            return None

        alias_tid = viewer_teacher_id if viewer_teacher_id is not None else teacher_id
        aliases = get_teacher_student_aliases(alias_tid, conn=conn) if alias_tid is not None else {}

        # Выбираем учеников класса
        cursor.execute(
            '''
            SELECT u.id, u.username, u.display_name, u.role, u.last_login, u.school_grade,
                   d.avatar_frame, d.user_xp, d.bonus_xp, d.total_solved, d.metrics_json, cm.joined_at
            FROM class_members cm
            JOIN users u ON cm.student_id = u.id
            LEFT JOIN user_data d ON u.id = d.user_id
            WHERE cm.class_id = ?
            ORDER BY cm.joined_at DESC
            ''',
            (class_id,)
        )
        students = []
        for s in cursor.fetchall():
            calc_xp, calc_solved = compute_user_metrics_xp(s['metrics_json'], s['bonus_xp'])
            final_xp = max(int(s['user_xp'] or 0), calc_xp)
            final_solved = max(int(s['total_solved'] or 0), calc_solved)
            custom_name = aliases.get(s['id'])
            billing = get_student_billing(s['id'], conn=conn, tz_offset_minutes=tz_offset_minutes)
            students.append({
                'id': s['id'],
                'username': s['username'],
                'displayName': custom_name or s['display_name'],
                'originalDisplayName': s['display_name'],
                'teacherCustomName': custom_name or '',
                'schoolGrade': s['school_grade'] or '',
                'role': s['role'] or 'student',
                'avatarFrame': s['avatar_frame'] or 'orbit',
                'userXP': final_xp,
                'totalSolved': final_solved,
                'lastLogin': s['last_login'],
                'joinedAt': s['joined_at'],
                'passedLessons': billing['passedLessons'],
                'paidLessons': billing['paidLessons'],
                'lessonPrice': billing['lessonPrice'],
                'debtAmount': billing['debtAmount'],
                'unpaidLessons': billing['unpaidLessons'],
                'prepaidAmount': billing['prepaidAmount'],
            })

        return {
            'id': class_row['id'],
            'teacherId': class_row['teacher_id'],
            'name': class_row['name'],
            'description': class_row['description'] or '',
            'createdAt': class_row['created_at'],
            'studentCount': len(students),
            'students': students
        }
    finally:
        conn.close()


def add_student_to_class(class_id: int, student_id: int, enforce_limits: bool = True) -> bool:
    """Добавляет ученика в класс с проверкой лимита тарифа."""
    now_iso = datetime.now(timezone.utc).isoformat()
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        with conn:
            cursor = conn.cursor()
            cursor.execute(
                'SELECT 1 FROM class_members WHERE class_id = ? AND student_id = ?',
                (class_id, student_id)
            )
            if cursor.fetchone():
                return False

            if enforce_limits:
                cursor.execute(
                    '''
                    SELECT u.role, u.teacher_tier
                    FROM classes c
                    JOIN users u ON c.teacher_id = u.id
                    WHERE c.id = ?
                    ''',
                    (class_id,)
                )
                owner = cursor.fetchone()
                owner_role = (owner['role'] if owner else 'teacher') or 'teacher'
                owner_tier = (owner['teacher_tier'] if owner else 'basic') or 'basic'
                if owner_role != 'admin' and owner_tier != 'full':
                    cursor.execute('SELECT COUNT(*) AS cnt FROM class_members WHERE class_id = ?', (class_id,))
                    current_count = int(cursor.fetchone()['cnt'] or 0)
                    if current_count >= TEACHER_BASIC_MAX_STUDENTS_PER_CLASS:
                        raise TariffLimitError(
                            f"На базовом тарифе в одном классе может быть не более {TEACHER_BASIC_MAX_STUDENTS_PER_CLASS} учеников. "
                            f"Для перехода на полный тариф обратитесь к администратору.",
                            code='STUDENT_LIMIT_REACHED'
                        )

            cursor.execute(
                '''
                INSERT OR IGNORE INTO class_members (class_id, student_id, joined_at)
                VALUES (?, ?, ?)
                ''',
                (class_id, student_id, now_iso)
            )
            return cursor.rowcount > 0
    finally:
        conn.close()


def remove_student_from_class(class_id: int, student_id: int) -> bool:
    """Исключает ученика из класса."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        with conn:
            cursor = conn.cursor()
            cursor.execute(
                'DELETE FROM class_members WHERE class_id = ? AND student_id = ?',
                (class_id, student_id)
            )
            return cursor.rowcount > 0
    finally:
        conn.close()


def get_all_users_for_teacher(
    teacher_id: Optional[int] = None,
    search: str = '',
    role_filter: str = ''
) -> List[Dict[str, Any]]:
    """
    Получает каталог всех пользователей сайта для учителя.
    Включает информацию о XP, решенных задачах и принадлежности к классам.
    """
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        aliases = get_teacher_student_aliases(teacher_id, conn=conn) if teacher_id is not None else {}
        query = '''
            SELECT u.id, u.username, u.display_name, u.role, u.teacher_tier, u.created_at, u.last_login,
                   d.avatar_frame, d.user_xp, d.bonus_xp, d.total_solved, d.metrics_json, d.updated_at
            FROM users u
            LEFT JOIN user_data d ON u.id = d.user_id
            LEFT JOIN teacher_student_aliases tsa ON tsa.student_id = u.id AND tsa.teacher_id = ?
            WHERE 1=1
        '''
        params: List[Any] = [teacher_id if teacher_id is not None else -1]

        if search:
            query += ' AND (u.username LIKE ? OR u.display_name LIKE ? OR tsa.custom_name LIKE ?)'
            term = f"%{search.strip()}%"
            params.extend([term, term, term])

        if role_filter:
            query += ' AND u.role = ?'
            params.append(role_filter)

        query += ' ORDER BY d.user_xp DESC, u.id DESC'
        cursor.execute(query, params)
        rows = cursor.fetchall()

        # Карта классов каждого пользователя
        cursor.execute(
            '''
            SELECT cm.student_id, c.id as class_id, c.name as class_name, c.teacher_id
            FROM class_members cm
            JOIN classes c ON cm.class_id = c.id
            '''
        )
        user_classes_map: Dict[int, List[Dict[str, Any]]] = {}
        for row in cursor.fetchall():
            uid = row['student_id']
            if uid not in user_classes_map:
                user_classes_map[uid] = []
            user_classes_map[uid].append({
                'classId': row['class_id'],
                'className': row['class_name'],
                'teacherId': row['teacher_id']
            })

        users = []
        for r in rows:
            uid = r['id']
            enrolled = user_classes_map.get(uid, [])
            in_teacher_class = False
            if teacher_id is not None:
                in_teacher_class = any(c['teacherId'] == teacher_id for c in enrolled)

            calc_xp, calc_solved = compute_user_metrics_xp(r['metrics_json'], r['bonus_xp'])
            final_xp = max(int(r['user_xp'] or 0), calc_xp)
            final_solved = max(int(r['total_solved'] or 0), calc_solved)

            custom_name = aliases.get(uid)
            role_val = r['role'] or 'student'
            tier_val = 'full' if role_val == 'admin' else (r['teacher_tier'] or 'basic')
            users.append({
                'id': uid,
                'username': r['username'],
                'displayName': custom_name or r['display_name'],
                'originalDisplayName': r['display_name'],
                'teacherCustomName': custom_name or '',
                'role': role_val,
                'teacherTier': tier_val,
                'createdAt': r['created_at'],
                'lastLogin': r['last_login'],
                'avatarFrame': r['avatar_frame'] or 'orbit',
                'userXP': final_xp,
                'totalSolved': final_solved,
                'updatedAt': r['updated_at'],
                'classes': enrolled,
                'isInMyClass': in_teacher_class
            })
        # Keep sorted by XP descending so teacher sees most active students first
        users.sort(key=lambda u: (u['userXP'], u['totalSolved'], u['id']), reverse=True)
        return users
    finally:
        conn.close()


def is_lesson_passed(scheduled_at: Any, is_completed: Any, tz_offset_minutes: Optional[int] = None) -> bool:
    """
    Урок считается прошедшим, если:
    1) он отмечен как проведённый (is_completed = 1), ЛИБО
    2) его запланированные дата и время уже наступили (с учётом часового пояса).
    Уроки в будущем ни при каких условиях не считаются прошедшими.
    """
    if bool(is_completed):
        return True
    if not scheduled_at:
        return False
    app_now = now_app_local(tz_offset_minutes)
    app_tz = app_now.tzinfo
    try:
        raw_str = str(scheduled_at).strip().replace(' ', 'T')
        if raw_str.endswith('Z'):
            dt = datetime.fromisoformat(raw_str[:-1]).replace(tzinfo=timezone.utc)
        else:
            dt = datetime.fromisoformat(raw_str)
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=app_tz)
        return dt.astimezone(timezone.utc) <= app_now.astimezone(timezone.utc)
    except Exception:
        now_str = app_now.strftime('%Y-%m-%dT%H:%M')
        return str(scheduled_at).strip().replace(' ', 'T') <= now_str


def get_student_billing(
    student_id: int,
    conn: Optional[sqlite3.Connection] = None,
    tz_offset_minutes: Optional[int] = None
) -> Dict[str, Any]:
    """
    Получает информацию об оплате и занятиях ученика:
    - количество прошедших занятий (по расписанию или вручную скорректированное)
    - количество оплаченных занятий (ручное значение или количество уроков со статусом is_paid)
    - количество неоплаченных занятий и сумма долга (или сумма переплаты / аванса)
    - цена за занятие (по умолчанию 700 руб.)
    """
    should_close = False
    if conn is None:
        conn = get_db_connection()
        should_close = True

    try:
        cursor = conn.cursor()

        # 1. Загружаем все занятия, назначенные лично ученику или его текущим классам (единое условие)
        cursor.execute(
            f"""
            SELECT l.id, l.scheduled_at, l.is_completed, l.is_paid, l.student_id,
                   COALESCE(l.is_trial, 0) AS is_trial
            FROM lessons l
            {STUDENT_LESSONS_JOIN_WHERE}
            ORDER BY l.scheduled_at ASC
            """,
            (student_id, student_id)
        )
        lesson_rows = cursor.fetchall()

        # Пробные уроки являются бесплатными — они не участвуют в расчёте оплат и задолженности.
        billable_rows = [r for r in lesson_rows if not bool(r['is_trial'])]
        trial_total_count = sum(1 for r in lesson_rows if bool(r['is_trial']))
        trial_passed_count = sum(
            1 for r in lesson_rows
            if bool(r['is_trial']) and is_lesson_passed(r['scheduled_at'], r['is_completed'], tz_offset_minutes=tz_offset_minutes)
        )

        # Прошедшими (к оплате) считаются только не-пробные уроки, которые уже состоялись или отмечены как проведённые.
        # Будущие (ещё не прошедшие) уроки сюда не попадают и не формируют долг.
        schedule_passed_count = sum(
            1 for r in billable_rows
            if is_lesson_passed(r['scheduled_at'], r['is_completed'], tz_offset_minutes=tz_offset_minutes)
        )
        schedule_paid_count = sum(
            1 for r in billable_rows
            if bool(r['is_paid'])
        )

        # 2. Читаем персональные настройки биллинга ученика
        cursor.execute(
            """
            SELECT lesson_price, paid_lessons, manual_passed_lessons, is_manual_paid, payer, updated_at
            FROM student_billing
            WHERE student_id = ?
            """,
            (student_id,)
        )
        b_row = cursor.fetchone()

        # 3. Проверяем, зарегистрирован ли родитель и привязан ли к данному ученику
        cursor.execute(
            """
            SELECT p.id, p.username, p.display_name
            FROM parent_student_links l
            JOIN users p ON l.parent_id = p.id
            WHERE l.student_id = ?
            ORDER BY l.id ASC
            """,
            (student_id,)
        )
        parent_rows = cursor.fetchall()
        linked_parents = [
            {'id': pr['id'], 'username': pr['username'], 'displayName': pr['display_name']}
            for pr in parent_rows
        ]
        has_parent = len(linked_parents) > 0

        if b_row:
            lesson_price = int(b_row['lesson_price']) if b_row['lesson_price'] is not None else 700
            is_manual_paid = bool(b_row['is_manual_paid'])
            if is_manual_paid:
                paid_lessons = int(b_row['paid_lessons'] or 0)
            else:
                paid_lessons = schedule_paid_count

            manual_passed = b_row['manual_passed_lessons']
            if manual_passed is not None:
                passed_lessons = int(manual_passed)
                is_manual_passed = True
            else:
                passed_lessons = schedule_passed_count
                is_manual_passed = False
            raw_payer = b_row['payer'] if ('payer' in b_row.keys() and b_row['payer']) else 'student'
            payer = raw_payer if (has_parent and raw_payer in ('student', 'parent')) else 'student'
            updated_at = b_row['updated_at']
        else:
            lesson_price = 700
            paid_lessons = schedule_paid_count
            passed_lessons = schedule_passed_count
            is_manual_paid = False
            is_manual_passed = False
            payer = 'student'
            updated_at = None

        unpaid_lessons = max(0, passed_lessons - paid_lessons)
        prepaid_lessons = max(0, paid_lessons - passed_lessons)
        debt_amount = unpaid_lessons * lesson_price
        prepaid_amount = prepaid_lessons * lesson_price

        return {
            'studentId': student_id,
            'lessonPrice': lesson_price,
            'paidLessons': paid_lessons,
            'passedLessons': passed_lessons,
            'unpaidLessons': unpaid_lessons,
            'debtAmount': debt_amount,
            'prepaidLessons': prepaid_lessons,
            'prepaidAmount': prepaid_amount,
            'schedulePassedCount': schedule_passed_count,
            'schedulePaidCount': schedule_paid_count,
            'trialLessons': trial_passed_count,
            'trialTotalLessons': trial_total_count,
            'isManualPaid': is_manual_paid,
            'isManualPassed': is_manual_passed,
            'payer': payer,
            'hasParent': has_parent,
            'parents': linked_parents,
            'updatedAt': updated_at
        }
    finally:
        if should_close:
            conn.close()


def update_student_billing(
    student_id: int,
    lesson_price: int = 700,
    paid_lessons: int = 0,
    manual_passed_lessons: Optional[int] = None,
    teacher_id: Optional[int] = None,
    payer: str = 'student',
    tz_offset_minutes: Optional[int] = None
) -> Dict[str, Any]:
    """
    Обновляет настройки биллинга ученика:
    - стоимость занятия (по умолчанию 700)
    - количество оплаченных уроков
    - при необходимости ручное количество проведённых уроков
    - кто производит оплату ('student' или 'parent')
    Синхронизирует флаг is_paid для индивидуальных уроков ученика в расписании
    и автоматически выходит из ручного режима, когда числа совпадают с расписанием.
    """
    price = max(0, int(lesson_price)) if lesson_price is not None else 700
    paid = max(0, int(paid_lessons)) if paid_lessons is not None else 0
    passed = max(0, int(manual_passed_lessons)) if manual_passed_lessons is not None else None
    now_ts = now_utc_iso()

    conn = get_db_connection()
    try:
        with conn:
            cursor = conn.cursor()

            # Проверяем, привязан ли родитель к ученику. Если родитель не зарегистрирован/не привязан,
            # переключение на родителя недопустимо — всегда ставим 'student'.
            cursor.execute("SELECT 1 FROM parent_student_links WHERE student_id = ? LIMIT 1", (student_id,))
            has_parent = bool(cursor.fetchone())
            final_payer = 'parent' if (has_parent and str(payer).lower() == 'parent') else 'student'

            # Читаем актуальную картину расписания ученика (единый SQL)
            cursor.execute(
                f"""
                SELECT l.id, l.scheduled_at, l.is_completed, l.is_paid, l.student_id,
                       COALESCE(l.is_trial, 0) AS is_trial
                FROM lessons l
                {STUDENT_LESSONS_JOIN_WHERE}
                ORDER BY l.scheduled_at ASC
                """,
                (student_id, student_id)
            )
            all_lessons = cursor.fetchall()
            # Пробные уроки бесплатные — исключаем их из расчёта и синхронизации флага оплаты
            billable_lessons = [r for r in all_lessons if not bool(r['is_trial'])]
            schedule_passed_count = sum(
                1 for r in billable_lessons
                if is_lesson_passed(r['scheduled_at'], r['is_completed'], tz_offset_minutes=tz_offset_minutes)
            )
            group_paid_count = sum(1 for r in billable_lessons if r['student_id'] is None and bool(r['is_paid']))
            ind_lessons = [r for r in billable_lessons if r['student_id'] == student_id]

            # Синхронизация флага is_paid для индивидуальных уроков ученика с учётом оплаченных групповых
            ind_paid_target = max(0, paid - group_paid_count)
            actual_ind_paid = 0
            for idx, r in enumerate(ind_lessons):
                should_be_paid = 1 if idx < ind_paid_target else 0
                if should_be_paid:
                    actual_ind_paid += 1
                if int(bool(r['is_paid'])) != should_be_paid:
                    cursor.execute(
                        "UPDATE lessons SET is_paid = ? WHERE id = ?",
                        (should_be_paid, r['id'])
                    )

            actual_schedule_paid = group_paid_count + actual_ind_paid
            is_manual_paid_flag = 0 if paid == actual_schedule_paid else 1
            final_manual_passed = None if (passed is None or passed == schedule_passed_count) else passed

            cursor.execute(
                """
                INSERT INTO student_billing (student_id, teacher_id, lesson_price, paid_lessons, manual_passed_lessons, is_manual_paid, payer, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(student_id) DO UPDATE SET
                    teacher_id = COALESCE(excluded.teacher_id, student_billing.teacher_id),
                    lesson_price = excluded.lesson_price,
                    paid_lessons = excluded.paid_lessons,
                    manual_passed_lessons = excluded.manual_passed_lessons,
                    is_manual_paid = excluded.is_manual_paid,
                    payer = excluded.payer,
                    updated_at = excluded.updated_at
                """,
                (student_id, teacher_id, price, paid, final_manual_passed, is_manual_paid_flag, final_payer, now_ts)
            )
        return get_student_billing(student_id, tz_offset_minutes=tz_offset_minutes)
    finally:
        conn.close()


def set_student_school_grade(student_id: int, school_grade: Any) -> str:
    """Устанавливает класс обучения ученика в школе (например, '5'..'11' или '' для сброса)."""
    raw = str(school_grade or '').strip()
    clean = re.sub(r'\s*класс.*$', '', raw, flags=re.IGNORECASE).strip()[:16]
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("SELECT id FROM users WHERE id = ?", (student_id,))
        if not cursor.fetchone():
            raise ValueError("Ученик не найден.")
        with conn:
            cursor.execute("UPDATE users SET school_grade = ? WHERE id = ?", (clean, student_id))
        return clean
    finally:
        conn.close()


def get_teacher_student_aliases(
    teacher_id: Optional[int],
    conn: Optional[sqlite3.Connection] = None
) -> Dict[int, str]:
    """Возвращает словарь {student_id: custom_name} для указанного учителя."""
    if teacher_id is None:
        return {}
    own_conn = conn is None
    if own_conn:
        conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            "SELECT student_id, custom_name FROM teacher_student_aliases WHERE teacher_id = ?",
            (teacher_id,)
        )
        return {
            row['student_id']: row['custom_name']
            for row in cursor.fetchall()
            if row['custom_name']
        }
    finally:
        if own_conn:
            conn.close()


def get_teacher_student_alias(
    teacher_id: Optional[int],
    student_id: int,
    conn: Optional[sqlite3.Connection] = None
) -> Optional[str]:
    """Возвращает локальное отображаемое имя ученика для указанного учителя или None."""
    if teacher_id is None:
        return None
    own_conn = conn is None
    if own_conn:
        conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            "SELECT custom_name FROM teacher_student_aliases WHERE teacher_id = ? AND student_id = ?",
            (teacher_id, student_id)
        )
        row = cursor.fetchone()
        return row['custom_name'] if (row and row['custom_name']) else None
    finally:
        if own_conn:
            conn.close()


def set_teacher_student_alias(
    teacher_id: int,
    student_id: int,
    custom_name: Optional[str]
) -> Optional[str]:
    """
    Сохраняет или удаляет локальное отображаемое имя ученика для конкретного учителя.
    Если custom_name пустое, запись удаляется (возвращается имя по умолчанию).
    """
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("SELECT id FROM users WHERE id = ?", (student_id,))
        if not cursor.fetchone():
            raise ValueError("Ученик не найден.")

        raw_clean = (custom_name or '').strip()
        if not raw_clean:
            cursor.execute(
                "DELETE FROM teacher_student_aliases WHERE teacher_id = ? AND student_id = ?",
                (teacher_id, student_id)
            )
            conn.commit()
            return None

        valid_dn, msg_dn, clean = validate_display_name(raw_clean, max_len=60)
        if not valid_dn:
            raise ValueError(msg_dn)

        now_iso = datetime.now(timezone.utc).isoformat()
        cursor.execute(
            """
            INSERT INTO teacher_student_aliases (teacher_id, student_id, custom_name, updated_at)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(teacher_id, student_id) DO UPDATE SET
                custom_name = excluded.custom_name,
                updated_at = excluded.updated_at
            """,
            (teacher_id, student_id, clean, now_iso)
        )
        conn.commit()
        return clean
    finally:
        conn.close()


def get_teacher_students_summary(
    teacher_id: Optional[int] = None,
    viewer_teacher_id: Optional[int] = None,
    tz_offset_minutes: Optional[int] = None
) -> List[Dict[str, Any]]:
    """Возвращает сводку по ученикам учителя: уроки (проведено/оплачено/не оплачено) и % правильности ДЗ."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        if teacher_id is not None:
            cursor.execute(
                '''
                SELECT DISTINCT u.id, u.username, u.display_name, u.school_grade
                FROM users u
                WHERE u.role = 'student'
                  AND (
                      u.id IN (
                          SELECT cm.student_id
                          FROM class_members cm
                          JOIN classes c ON cm.class_id = c.id
                          WHERE c.teacher_id = ?
                      )
                      OR u.id IN (
                          SELECT l.student_id
                          FROM lessons l
                          WHERE l.teacher_id = ? AND l.student_id IS NOT NULL
                      )
                  )
                ORDER BY COALESCE(NULLIF(u.display_name, ''), u.username) COLLATE NOCASE ASC
                ''',
                (teacher_id, teacher_id)
            )
        else:
            cursor.execute(
                '''
                SELECT DISTINCT u.id, u.username, u.display_name, u.school_grade
                FROM users u
                WHERE u.role = 'student'
                  AND (
                      u.id IN (SELECT student_id FROM class_members)
                      OR u.id IN (SELECT student_id FROM lessons WHERE student_id IS NOT NULL)
                  )
                ORDER BY COALESCE(NULLIF(u.display_name, ''), u.username) COLLATE NOCASE ASC
                '''
            )

        student_rows = cursor.fetchall()
        if not student_rows:
            return []

        alias_tid = viewer_teacher_id if viewer_teacher_id is not None else teacher_id
        aliases = get_teacher_student_aliases(alias_tid, conn=conn) if alias_tid is not None else {}

        # Классы учеников для контекста
        if teacher_id is not None:
            cursor.execute(
                '''
                SELECT cm.student_id, c.name
                FROM class_members cm
                JOIN classes c ON cm.class_id = c.id
                WHERE c.teacher_id = ?
                ''',
                (teacher_id,)
            )
        else:
            cursor.execute(
                '''
                SELECT cm.student_id, c.name
                FROM class_members cm
                JOIN classes c ON cm.class_id = c.id
                '''
            )
        classes_by_student: Dict[int, List[str]] = {}
        for cr in cursor.fetchall():
            classes_by_student.setdefault(cr['student_id'], []).append(cr['name'])

        # Сводка по домашним заданиям (submitted / checked)
        cursor.execute(
            '''
            SELECT hs.student_id,
                   COUNT(*) AS completed_count,
                   SUM(COALESCE(hs.score, 0)) AS total_score,
                   SUM(COALESCE(hs.max_score, 0)) AS total_max
            FROM homework_submissions hs
            WHERE hs.status IN ('submitted', 'checked') AND COALESCE(hs.max_score, 0) > 0
            GROUP BY hs.student_id
            '''
        )
        hw_by_student: Dict[int, Dict[str, Any]] = {}
        for hr in cursor.fetchall():
            tot_max = float(hr['total_max'] or 0)
            tot_score = float(hr['total_score'] or 0)
            pct = round((tot_score / tot_max) * 100) if tot_max > 0 else None
            hw_by_student[hr['student_id']] = {
                'completedCount': int(hr['completed_count'] or 0),
                'accuracyPercent': pct
            }

        result: List[Dict[str, Any]] = []
        for s in student_rows:
            sid = s['id']
            billing = get_student_billing(sid, conn=conn, tz_offset_minutes=tz_offset_minutes)
            hw_info = hw_by_student.get(sid)
            result.append({
                'id': sid,
                'username': s['username'],
                'displayName': aliases.get(sid) or s['display_name'] or s['username'],
                'schoolGrade': s['school_grade'] or '',
                'classes': classes_by_student.get(sid, []),
                'passedLessons': int(billing.get('passedLessons') or 0),
                'paidLessons': int(billing.get('paidLessons') or 0),
                'unpaidLessons': int(billing.get('unpaidLessons') or 0),
                'hwAccuracyPercent': hw_info['accuracyPercent'] if hw_info else None,
                'hwCompletedCount': hw_info['completedCount'] if hw_info else 0,
            })

        return result
    finally:
        conn.close()


def get_student_dossier(
    student_id: int,
    teacher_id: Optional[int] = None,
    tz_offset_minutes: Optional[int] = None
) -> Optional[Dict[str, Any]]:
    """
    Получает подробнейшее досье ученика:
    - Персональная информация и уровень
    - Статистика верных ответов и успеваемости (включая как внеурочные задания/тренажёры, так и домашние работы)
    - Список выполненных заданий из журнала попыток и домашних заданий
    - Рекорды и звания в тренажерах
    """
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            """
            SELECT u.id, u.username, u.display_name, u.role, u.parent_code, u.school_grade, u.created_at, u.last_login,
                   d.avatar_frame, d.user_xp, d.bonus_xp, d.total_solved,
                   d.metrics_json, d.trainer_records_json, d.updated_at
            FROM users u
            LEFT JOIN user_data d ON u.id = d.user_id
            WHERE u.id = ?
            """,
            (student_id,)
        )
        row = cursor.fetchone()
        if not row:
            return None

        # Убеждаемся, что у ученика есть parent_code (если отсутствует, генерируем)
        student_parent_code = row['parent_code']
        if (row['role'] == 'student' or not row['role']) and not student_parent_code:
            student_parent_code = generate_unique_parent_code(cursor)
            cursor.execute("UPDATE users SET parent_code = ? WHERE id = ?", (student_parent_code, student_id))
            conn.commit()

        # Разбор истории решений вне уроков (тренажёры, тесты)
        try:
            metrics = json.loads(row['metrics_json'] or '[]')
            if not isinstance(metrics, list):
                metrics = []
        except Exception:
            metrics = []

        try:
            trainer_records = json.loads(row['trainer_records_json'] or '{}')
            if not isinstance(trainer_records, dict):
                trainer_records = {}
        except Exception:
            trainer_records = {}

        # Извлечение выполненных заданий из сданных домашних работ
        cursor.execute(
            """
            SELECT hs.id, hs.homework_id, hs.status, hs.answers_json, hs.score, hs.max_score,
                   hs.submitted_at, hs.created_at,
                   h.title as hw_title, h.subject as hw_subject, h.tasks_json
            FROM homework_submissions hs
            JOIN homeworks h ON hs.homework_id = h.id
            WHERE hs.student_id = ? AND hs.status IN ('submitted', 'checked')
            ORDER BY COALESCE(hs.submitted_at, hs.created_at) DESC
            """,
            (student_id,)
        )
        hw_rows = cursor.fetchall()
        hw_task_items = []
        for hw_row in hw_rows:
            try:
                hw_tasks = json.loads(hw_row['tasks_json'] or '[]')
            except Exception:
                hw_tasks = []
            try:
                hw_answers = json.loads(hw_row['answers_json'] or '{}')
            except Exception:
                hw_answers = {}

            sub_time = hw_row['submitted_at'] or hw_row['created_at']
            hw_id = hw_row['homework_id']
            hw_title = hw_row['hw_title'] or 'Домашнее задание'
            hw_subj = hw_row['hw_subject'] or 'Математика'

            for idx, t in enumerate(hw_tasks):
                t_id = str(t.get('taskId') or t.get('id') or f'hw_{hw_id}_task_{idx + 1}')
                ans_rec = (
                    hw_answers.get(str(idx)) or
                    hw_answers.get(t_id) or
                    hw_answers.get(t.get('taskId')) or
                    hw_answers.get(t.get('id')) or
                    {}
                )
                is_correct = bool(ans_rec.get('isCorrect'))
                skill_name = (
                    t.get('catName') or
                    t.get('skill') or
                    t.get('category') or
                    t.get('title') or
                    (t.get('text')[:40] if t.get('text') else None) or
                    f'Д/З: {hw_title} (№{idx + 1})'
                )

                hw_task_items.append({
                    'timestamp': sub_time,
                    'subject': hw_subj,
                    'taskId': f'/homework.html?id={hw_id}',
                    'rawTaskId': t_id,
                    'skill': skill_name,
                    'correct': is_correct,
                    'source': 'homework',
                    'homeworkTitle': hw_title,
                    'homeworkId': hw_id
                })

        # Объединяем внеурочные задания (metrics) и задания из домашних работ
        all_attempts = []
        for m in metrics:
            m_copy = dict(m)
            m_copy['source'] = m_copy.get('source') or 'trainer'
            all_attempts.append(m_copy)
        all_attempts.extend(hw_task_items)

        # Сортируем объединённую историю заданий по убыванию времени
        def parse_ts(item):
            return item.get('timestamp') or ''

        sorted_tasks = sorted(all_attempts, key=parse_ts, reverse=True)

        # Вычисляем агрегированную статистику по всем выполненным заданиям
        total_attempts = len(all_attempts)
        correct_attempts = sum(1 for m in all_attempts if m.get('correct'))
        accuracy = round((correct_attempts / total_attempts * 100), 1) if total_attempts > 0 else 0.0

        # Статистика по предметам
        subject_stats: Dict[str, Dict[str, int]] = {}
        for m in all_attempts:
            subj = str(m.get('subject') or 'Общие задания')
            if subj not in subject_stats:
                subject_stats[subj] = {'total': 0, 'correct': 0}
            subject_stats[subj]['total'] += 1
            if m.get('correct'):
                subject_stats[subj]['correct'] += 1

        subject_breakdown = []
        for subj, st in subject_stats.items():
            pct = round(st['correct'] / st['total'] * 100, 1) if st['total'] > 0 else 0.0
            subject_breakdown.append({
                'subject': subj,
                'total': st['total'],
                'correct': st['correct'],
                'percent': pct
            })

        # Классы ученика
        cursor.execute(
            """
            SELECT c.id, c.name, c.teacher_id, u.display_name as teacher_name
            FROM class_members cm
            JOIN classes c ON cm.class_id = c.id
            JOIN users u ON c.teacher_id = u.id
            WHERE cm.student_id = ?
            """,
            (student_id,)
        )
        enrolled_classes = []
        for c_row in cursor.fetchall():
            enrolled_classes.append({
                'id': c_row['id'],
                'name': c_row['name'],
                'teacherId': c_row['teacher_id'],
                'teacherName': c_row['teacher_name']
            })

        calc_xp, calc_solved = compute_user_metrics_xp(metrics, row['bonus_xp'])
        # Учитываем решённые домашние задания в общем счётчике решённых задач
        hw_correct_count = sum(1 for hw_item in hw_task_items if hw_item.get('correct'))
        final_xp = max(int(row['user_xp'] or 0), calc_xp)
        final_solved = max(int(row['total_solved'] or 0), calc_solved + hw_correct_count, correct_attempts)

        teacher_custom_name = get_teacher_student_alias(teacher_id, student_id, conn=conn) if teacher_id is not None else None
        original_display_name = row['display_name']
        effective_display_name = teacher_custom_name or original_display_name

        # Контрольные точки ученика (индивидуальные и классные)
        cursor.execute(
            """
            SELECT DISTINCT h.id, h.title, h.subject, h.deadline_at, h.created_at,
                   h.pass_threshold, h.tasks_json,
                   c.name as class_name,
                   hs.status as sub_status, hs.score as sub_score, hs.max_score as sub_max_score,
                   hs.submitted_at, hs.checked_at
            FROM homeworks h
            JOIN classes c ON h.class_id = c.id
            LEFT JOIN class_members cm ON c.id = cm.class_id AND cm.student_id = ?
            LEFT JOIN homework_submissions hs ON hs.homework_id = h.id AND hs.student_id = ?
            WHERE COALESCE(h.is_deleted, 0) = 0
              AND COALESCE(h.hw_type, 'homework') = 'checkpoint'
              AND (h.student_id = ? OR (h.student_id IS NULL AND cm.student_id IS NOT NULL))
            ORDER BY h.created_at DESC
            """,
            (student_id, student_id, student_id)
        )
        cp_rows = cursor.fetchall()
        checkpoints = []
        cp_completed = 0
        cp_passed = 0
        cp_failed = 0
        cp_pending = 0
        cp_percent_sum = 0

        for cp in cp_rows:
            try:
                cp_tasks = json.loads(cp['tasks_json'] or '[]')
            except Exception:
                cp_tasks = []
            cp_mandatory, cp_bonus = _split_homework_tasks_counts(cp_tasks)
            max_sc = cp['sub_max_score'] if cp['sub_max_score'] else (cp_mandatory if cp_mandatory > 0 else len(cp_tasks))
            sc = cp['sub_score'] or 0
            sub_status = cp['sub_status'] or 'not_started'
            threshold = cp['pass_threshold'] if cp['pass_threshold'] is not None else DEFAULT_CHECKPOINT_PASS_THRESHOLD

            if sub_status in ('checked', 'submitted'):
                metrics_cp = compute_checkpoint_metrics(sc, max_sc, threshold)
                cp_completed += 1
                cp_percent_sum += metrics_cp['percent']
                if metrics_cp['passed']:
                    cp_passed += 1
                else:
                    cp_failed += 1
                checkpoints.append({
                    'id': cp['id'],
                    'title': cp['title'],
                    'subject': cp['subject'],
                    'className': cp['class_name'],
                    'deadlineAt': cp['deadline_at'],
                    'createdAt': cp['created_at'],
                    'submittedAt': cp['submitted_at'],
                    'checkedAt': cp['checked_at'],
                    'status': sub_status,
                    'score': sc,
                    'maxScore': max_sc,
                    'mandatoryCount': cp_mandatory,
                    'bonusCount': cp_bonus,
                    'percent': metrics_cp['percent'],
                    'grade': metrics_cp['grade'],
                    'passed': metrics_cp['passed'],
                    'passThreshold': metrics_cp['passThreshold'],
                })
            else:
                cp_pending += 1
                checkpoints.append({
                    'id': cp['id'],
                    'title': cp['title'],
                    'subject': cp['subject'],
                    'className': cp['class_name'],
                    'deadlineAt': cp['deadline_at'],
                    'createdAt': cp['created_at'],
                    'submittedAt': None,
                    'checkedAt': None,
                    'status': sub_status,
                    'score': 0,
                    'maxScore': max_sc,
                    'mandatoryCount': cp_mandatory,
                    'bonusCount': cp_bonus,
                    'percent': None,
                    'grade': None,
                    'passed': None,
                    'passThreshold': threshold,
                })

        checkpoint_summary = {
            'total': len(checkpoints),
            'completed': cp_completed,
            'passed': cp_passed,
            'failed': cp_failed,
            'pending': cp_pending,
            'avgPercent': round(cp_percent_sum / cp_completed) if cp_completed > 0 else 0,
        }

        return {
            'user': {
                'id': row['id'],
                'username': row['username'],
                'displayName': effective_display_name,
                'originalDisplayName': original_display_name,
                'teacherCustomName': teacher_custom_name or '',
                'role': row['role'] or 'student',
                'parentCode': student_parent_code,
                'parent_code': student_parent_code,
                'createdAt': row['created_at'],
                'lastLogin': row['last_login'],
                'schoolGrade': row['school_grade'] if 'school_grade' in row.keys() and row['school_grade'] else '',
                'avatarFrame': row['avatar_frame'] or 'orbit',
                'userXP': final_xp,
                'bonusXp': row['bonus_xp'] or 0,
                'totalSolved': final_solved,
                'updatedAt': row['updated_at']
            },
            'stats': {
                'totalAttempts': total_attempts,
                'correctAttempts': correct_attempts,
                'accuracyPercent': accuracy,
                'subjectBreakdown': subject_breakdown
            },
            'classes': enrolled_classes,
            'recentTasks': sorted_tasks[:60],  # последние 60 выполненных заданий (внеурочных и домашних)
            'trainerRecords': trainer_records,
            'checkpoints': checkpoints,
            'checkpointSummary': checkpoint_summary,
            'billing': get_student_billing(student_id, conn=conn, tz_offset_minutes=tz_offset_minutes),
            'recurringSchedule': get_student_recurring_schedule(teacher_id, student_id, conn=conn) if teacher_id is not None else None
        }
    finally:
        conn.close()


def get_student_bank_task_history(
    student_id: int,
    teacher_id: Optional[int] = None
) -> Optional[Dict[str, Any]]:
    """
    Возвращает компактную историю задач из Банка задач для ученика:
    - все задачи из назначенных Д/З ученика (включая мягко удалённые is_deleted = 1);
    - статус выполнения в Д/З (solvedInHw, attemptedInHw);
    - задачи из Банка, решённые учеником самостоятельно вне Д/З (user_data.metrics_json).
    Не требует создания новых таблиц или колонок в БД.
    """
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            "SELECT id, username, display_name FROM users WHERE id = ?",
            (student_id,)
        )
        student_row = cursor.fetchone()
        if not student_row:
            return None

        custom_name = get_teacher_student_alias(teacher_id, student_id, conn=conn) if teacher_id is not None else None
        display_name = custom_name or student_row['display_name'] or student_row['username']

        cursor.execute(
            """
            WITH relevant_hw AS (
                SELECT id FROM homeworks WHERE student_id = ?
                UNION
                SELECT homework_id AS id FROM homework_submissions WHERE student_id = ?
                UNION
                SELECT h.id
                FROM homeworks h
                JOIN class_members cm ON cm.class_id = h.class_id AND cm.student_id = ?
                WHERE h.student_id IS NULL
                  AND (h.is_deleted IS NULL OR h.is_deleted = 0 OR h.created_at >= cm.joined_at)
            )
            SELECT h.id, h.title, h.created_at, h.is_deleted, h.tasks_json,
                   hs.status AS sub_status, hs.answers_json
            FROM relevant_hw r
            JOIN homeworks h ON h.id = r.id
            LEFT JOIN homework_submissions hs ON hs.homework_id = h.id AND hs.student_id = ?
            WHERE h.tasks_json LIKE '%bank%'
            ORDER BY h.created_at DESC, h.id DESC
            """,
            (student_id, student_id, student_id, student_id)
        )

        history: Dict[str, Dict[str, Any]] = {}
        for row in cursor.fetchall():
            try:
                tasks = json.loads(row['tasks_json'] or '[]')
            except Exception:
                continue
            if not isinstance(tasks, list):
                continue

            sub_status = row['sub_status'] or 'not_started'
            hw_answers: Dict[str, Any] = {}
            if row['answers_json']:
                try:
                    parsed_ans = json.loads(row['answers_json'])
                    if isinstance(parsed_ans, dict):
                        hw_answers = parsed_ans
                except Exception:
                    hw_answers = {}

            for idx, t in enumerate(tasks):
                if not isinstance(t, dict):
                    continue
                bank_id = t.get('bankTaskId')
                if not bank_id:
                    cat = str(t.get('category') or '')
                    if t.get('source') == 'bank_tasks' or cat.startswith('bank_'):
                        bank_id = t.get('taskId') or t.get('id')
                if not bank_id:
                    continue
                bank_id_str = str(bank_id).strip()
                if not bank_id_str:
                    continue

                ans_rec = None
                if hw_answers:
                    for ck in (str(idx), f"task_{idx + 1}", bank_id_str, t.get('taskId'), t.get('id')):
                        if ck is not None and str(ck) in hw_answers:
                            ans_rec = hw_answers[str(ck)]
                            break

                if sub_status in ('submitted', 'checked'):
                    occ_attempted = True
                    occ_solved = bool(ans_rec.get('isCorrect')) if isinstance(ans_rec, dict) else False
                else:
                    occ_attempted = False
                    occ_solved = False

                entry = history.get(bank_id_str)
                if not entry:
                    history[bank_id_str] = {
                        'inHomework': True,
                        'solvedInHw': occ_solved,
                        'attemptedInHw': occ_attempted,
                        'solvedSelf': False,
                        'count': 1,
                        'lastHwId': row['id'],
                        'lastHwTitle': row['title'] or 'Домашнее задание',
                        'lastHwDate': row['created_at'],
                        'lastHwDeleted': bool(row['is_deleted']),
                        'lastSubStatus': sub_status
                    }
                else:
                    entry['count'] += 1
                    if occ_solved:
                        entry['solvedInHw'] = True
                    if occ_attempted:
                        entry['attemptedInHw'] = True

        # Также отмечаем задачи из Банка задач, решённые учеником самостоятельно на сайте
        self_solved_ids: Set[str] = set()
        cursor.execute("SELECT metrics_json FROM user_data WHERE user_id = ?", (student_id,))
        ud_row = cursor.fetchone()
        if ud_row and ud_row['metrics_json']:
            try:
                metrics = json.loads(ud_row['metrics_json'])
            except Exception:
                metrics = []
            if isinstance(metrics, list):
                for m in metrics:
                    if not isinstance(m, dict) or not m.get('correct'):
                        continue
                    tid = str(m.get('taskId') or '').strip()
                    if not tid or len(tid) > 64 or '/' in tid:
                        continue
                    self_solved_ids.add(tid)
                    if tid in history:
                        history[tid]['solvedSelf'] = True

        return {
            'student': {
                'id': student_row['id'],
                'username': student_row['username'],
                'displayName': display_name
            },
            'history': history,
            'selfSolvedIds': sorted(self_solved_ids)
        }
    finally:
        conn.close()

def get_recent_activity_feed(
    teacher_id: Optional[int] = None,
    class_id: Optional[int] = None,
    limit: int = 50,
    viewer_teacher_id: Optional[int] = None
) -> List[Dict[str, Any]]:
    """
    Получает общую хронологическую ленту активности (какие задания решают ученики).
    Позволяет фильтровать по классу или классам учителя.
    """
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        alias_tid = viewer_teacher_id if viewer_teacher_id is not None else teacher_id
        aliases = get_teacher_student_aliases(alias_tid, conn=conn) if alias_tid is not None else {}
        query = '''
            SELECT u.id, u.username, u.display_name, d.avatar_frame, d.metrics_json
            FROM users u
            JOIN user_data d ON u.id = d.user_id
            WHERE 1=1
        '''
        params: List[Any] = []

        if class_id is not None:
            query += ' AND u.id IN (SELECT student_id FROM class_members WHERE class_id = ?)'
            params.append(class_id)
        elif teacher_id is not None:
            # Все ученики во всех классах этого учителя
            query += '''
                AND u.id IN (
                    SELECT cm.student_id
                    FROM class_members cm
                    JOIN classes c ON cm.class_id = c.id
                    WHERE c.teacher_id = ?
                )
            '''
            params.append(teacher_id)

        cursor.execute(query, params)
        rows = cursor.fetchall()

        all_events = []
        for r in rows:
            try:
                metrics = json.loads(r['metrics_json'] or '[]')
                if not isinstance(metrics, list):
                    continue
            except Exception:
                continue

            for m in metrics:
                if not isinstance(m, dict):
                    continue
                all_events.append({
                    'studentId': r['id'],
                    'studentName': aliases.get(r['id']) or r['display_name'] or r['username'],
                    'username': r['username'],
                    'avatarFrame': r['avatar_frame'] or 'orbit',
                    'timestamp': m.get('timestamp') or '',
                    'subject': m.get('subject') or 'Математика',
                    'skill': m.get('skill') or '',
                    'taskId': m.get('taskId') or '',
                    'correct': bool(m.get('correct'))
                })

        # Сортируем по убыванию времени
        all_events.sort(key=lambda x: x['timestamp'], reverse=True)
        return all_events[:limit]
    finally:
        conn.close()


def get_teacher_dashboard_stats(teacher_id: int) -> Dict[str, Any]:
    """Получает агрегированные показатели для главного дашборда учителя."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()

        # 1. Всего пользователей
        cursor.execute('SELECT COUNT(*) FROM users')
        total_platform_users = cursor.fetchone()[0]

        # 2. Моих классов
        cursor.execute('SELECT COUNT(*) FROM classes WHERE teacher_id = ?', (teacher_id,))
        total_teacher_classes = cursor.fetchone()[0]

        # 3. Уникальных учеников в моих классах
        cursor.execute(
            '''
            SELECT COUNT(DISTINCT cm.student_id)
            FROM class_members cm
            JOIN classes c ON cm.class_id = c.id
            WHERE c.teacher_id = ?
            ''',
            (teacher_id,)
        )
        total_students_in_classes = cursor.fetchone()[0]

        # 4. Всего решено задач всеми пользователями
        cursor.execute('SELECT SUM(total_solved) FROM user_data')
        total_tasks_solved = cursor.fetchone()[0] or 0

        return {
            'totalPlatformUsers': total_platform_users,
            'totalTeacherClasses': total_teacher_classes,
            'totalStudentsInClasses': total_students_in_classes,
            'totalTasksSolved': total_tasks_solved
        }
    finally:
        conn.close()


# ============================================================================
# ДОМАШНИЕ ЗАДАНИЯ И РАСПИСАНИЕ УРОКОВ
# ============================================================================

DEFAULT_CHECKPOINT_PASS_THRESHOLD = 70


def _normalize_hw_type_and_threshold(
    hw_type: Optional[str] = 'homework',
    pass_threshold: Optional[Any] = None
) -> Tuple[str, Optional[int]]:
    """Нормализует тип домашнего задания ('homework' | 'checkpoint') и порог зачёта."""
    clean_type = str(hw_type or 'homework').strip().lower()
    if clean_type not in ('homework', 'checkpoint'):
        raise ValueError("Недопустимый тип домашнего задания.")
    if clean_type == 'checkpoint':
        if pass_threshold is None or str(pass_threshold).strip() == '':
            return clean_type, DEFAULT_CHECKPOINT_PASS_THRESHOLD
        try:
            val = int(pass_threshold)
        except (ValueError, TypeError):
            val = DEFAULT_CHECKPOINT_PASS_THRESHOLD
        return clean_type, max(0, min(100, val))
    return clean_type, None


def _is_bonus_task(task: Any) -> bool:
    """Возвращает True, если задача отмечена как дополнительная (на дополнительный балл)."""
    if not isinstance(task, dict):
        return False
    return bool(task.get('isBonus') or task.get('is_bonus'))


def _split_homework_tasks_counts(tasks: List[Dict[str, Any]]) -> Tuple[int, int]:
    """Возвращает (mandatory_count, bonus_count) для списка задач домашнего задания."""
    if not isinstance(tasks, list):
        return 0, 0
    valid = [t for t in tasks if isinstance(t, dict)]
    bonus_count = sum(1 for t in valid if _is_bonus_task(t))
    mandatory_count = len(valid) - bonus_count
    return mandatory_count, bonus_count


def compute_checkpoint_metrics(
    score: int,
    max_score: int,
    pass_threshold: Optional[int] = None
) -> Dict[str, Any]:
    """Вычисляет процент выполнения, школьную оценку (2, 3, 4, 5) и зачёт/незачёт для контрольной точки."""
    threshold = DEFAULT_CHECKPOINT_PASS_THRESHOLD if pass_threshold is None else max(0, min(100, int(pass_threshold)))
    if max_score and max_score > 0:
        percent = int(round((float(score) / float(max_score)) * 100))
    else:
        percent = 0
    percent = max(0, min(100, percent))
    if percent >= 85:
        grade = 5
    elif percent >= 70:
        grade = 4
    elif percent >= 60:
        grade = 3
    else:
        grade = 2
    return {
        'percent': percent,
        'grade': grade,
        'passed': percent >= threshold,
        'passThreshold': threshold,
    }


MAX_CHEATSHEETS_PER_HW = 8
MAX_CUSTOM_CHEATSHEET_TITLE = 80
MAX_CUSTOM_CHEATSHEET_CONTENT = 4000


def _normalize_cheatsheets(raw: Any) -> List[Any]:
    """Нормализует список прикреплённых к Д/З шпаргалок (встроенные ID или пользовательские заметки)."""
    items: Any = raw
    if isinstance(raw, str):
        s = raw.strip()
        if not s:
            return []
        try:
            items = json.loads(s)
        except Exception:
            # Обратная совместимость: одиночный строковый ID
            if re.match(r'^[a-z0-9_-]{1,64}$', s):
                return [s]
            return []
    if not isinstance(items, list):
        return []

    result: List[Any] = []
    seen_ids = set()
    for item in items:
        if len(result) >= MAX_CHEATSHEETS_PER_HW:
            break
        if isinstance(item, str):
            cid = item.strip()
            if cid and re.match(r'^[a-z0-9_-]{1,64}$', cid) and cid not in seen_ids:
                seen_ids.add(cid)
                result.append(cid)
        elif isinstance(item, dict):
            ctype = str(item.get('type') or '').strip().lower()
            cid = str(item.get('id') or '').strip()
            if ctype == 'custom' or ('content' in item and 'title' in item and ctype != 'builtin'):
                title = str(item.get('title') or '').strip()[:MAX_CUSTOM_CHEATSHEET_TITLE]
                content = str(item.get('content') or '').strip()[:MAX_CUSTOM_CHEATSHEET_CONTENT]
                if not title and not content:
                    continue
                if not title:
                    title = 'Шпаргалка от учителя'
                if not cid or not re.match(r'^[a-zA-Z0-9_-]{1,64}$', cid):
                    cid = f"custom_{len(result) + 1}_{abs(hash((title, content))) % 100000}"
                if cid in seen_ids:
                    continue
                seen_ids.add(cid)
                result.append({
                    'type': 'custom',
                    'id': cid,
                    'title': title,
                    'content': content,
                })
            elif cid and re.match(r'^[a-z0-9_-]{1,64}$', cid) and cid not in seen_ids:
                seen_ids.add(cid)
                result.append(cid)
    return result


def create_homework(
    teacher_id: int,
    class_id: int,
    title: str,
    subject: str,
    tasks: List[Dict[str, Any]],
    description: str = '',
    deadline_at: Optional[str] = None,
    student_id: Optional[int] = None,
    hw_type: str = 'homework',
    pass_threshold: Optional[int] = None,
    conspect_url: str = '',
    cheatsheets: Optional[Any] = None,
    enforce_limits: bool = True
) -> Dict[str, Any]:
    """Создаёт новое домашнее задание или контрольную точку для класса."""
    title_clean = str(title).strip()
    if not title_clean:
        raise ValueError("Название домашнего задания не может быть пустым.")
    if not tasks:
        raise ValueError("Домашнее задание должно содержать хотя бы одну задачу.")

    clean_hw_type, norm_threshold = _normalize_hw_type_and_threshold(hw_type, pass_threshold)

    # Deduplicate tasks defensively
    unique_tasks = []
    seen_fps = set()
    for t in tasks:
        if not isinstance(t, dict):
            continue
        raw_text = str(t.get('questionHtml') or t.get('text') or '')
        clean_text = re.sub(r'<[^>]*>', ' ', raw_text)
        clean_text = re.sub(r'\s+', ' ', clean_text).strip().lower()
        ans = str(t.get('answer') if t.get('answer') is not None else t.get('displayAnswer') or '').strip().lower()
        mult_match = re.search(r'(\d+)\s*[\u00d7*xX]\s*(\d+)', clean_text)
        if mult_match and 'multiplication' in str(t.get('category', '')).lower():
            n1, n2 = sorted([int(mult_match.group(1)), int(mult_match.group(2))])
            fp = f"mult:{n1}x{n2}"
        else:
            fp = f"{t.get('category', '')}:{clean_text}|ans:{ans}"
        if fp not in seen_fps:
            seen_fps.add(fp)
            t_norm = dict(t)
            t_norm['isBonus'] = _is_bonus_task(t_norm)
            t_norm.pop('is_bonus', None)
            unique_tasks.append(t_norm)
    tasks = unique_tasks or tasks
    mandatory_count, bonus_count = _split_homework_tasks_counts(tasks)
    if mandatory_count == 0:
        raise ValueError("Домашнее задание должно содержать хотя бы одну обязательную задачу.")

    now_iso = datetime.now(timezone.utc).isoformat()
    tasks_json = json.dumps(tasks, ensure_ascii=False)

    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        with conn:
            cursor = conn.cursor()
            if enforce_limits:
                cursor.execute('SELECT role, teacher_tier FROM users WHERE id = ?', (teacher_id,))
                owner = cursor.fetchone()
                owner_role = (owner['role'] if owner else 'teacher') or 'teacher'
                owner_tier = (owner['teacher_tier'] if owner else 'basic') or 'basic'
                if owner_role != 'admin' and owner_tier != 'full':
                    if len(tasks) > TEACHER_BASIC_MAX_TASKS_PER_HW:
                        raise TariffLimitError(
                            f"На базовом тарифе в одном Д/З может быть не более {TEACHER_BASIC_MAX_TASKS_PER_HW} заданий. "
                            f"Для перехода на полный тариф обратитесь к администратору.",
                            code='HW_TASKS_LIMIT_REACHED'
                        )
                    cursor.execute(
                        'SELECT COUNT(*) AS cnt FROM homeworks WHERE teacher_id = ? AND (is_deleted IS NULL OR is_deleted = 0)',
                        (teacher_id,)
                    )
                    active_hw_count = int(cursor.fetchone()['cnt'] or 0)
                    if active_hw_count >= TEACHER_BASIC_MAX_ACTIVE_HOMEWORKS:
                        raise TariffLimitError(
                            f"На базовом тарифе можно иметь не более {TEACHER_BASIC_MAX_ACTIVE_HOMEWORKS} активных Д/З. "
                            f"Удалите старые задания или обратитесь к администратору для перехода на полный тариф.",
                            code='HW_LIMIT_REACHED'
                        )
            conspect_clean = str(conspect_url or '').strip()
            cheatsheets_list = _normalize_cheatsheets(cheatsheets)
            cheatsheets_json = json.dumps(cheatsheets_list, ensure_ascii=False)
            cursor.execute(
                """
                INSERT INTO homeworks (teacher_id, class_id, student_id, title, description, subject, tasks_json, deadline_at, created_at, hw_type, pass_threshold, conspect_url, cheatsheets_json)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (teacher_id, class_id, student_id, title_clean, description.strip(), subject.strip(), tasks_json, deadline_at, now_iso, clean_hw_type, norm_threshold, conspect_clean, cheatsheets_json)
            )
            hw_id = cursor.lastrowid
            return {
                'id': hw_id,
                'teacherId': teacher_id,
                'classId': class_id,
                'studentId': student_id,
                'title': title_clean,
                'description': description.strip(),
                'subject': subject.strip(),
                'hwType': clean_hw_type,
                'hw_type': clean_hw_type,
                'passThreshold': norm_threshold,
                'pass_threshold': norm_threshold,
                'conspectUrl': conspect_clean,
                'conspect_url': conspect_clean,
                'cheatsheets': cheatsheets_list,
                'cheatsheets_json': cheatsheets_json,
                'tasksCount': len(tasks),
                'mandatoryCount': mandatory_count,
                'bonusCount': bonus_count,
                'deadlineAt': deadline_at,
                'createdAt': now_iso
            }
    finally:
        conn.close()


def update_homework(
    homework_id: int,
    teacher_id: Optional[int],
    title: str,
    subject: str,
    tasks: List[Dict[str, Any]],
    description: str = '',
    deadline_at: Optional[str] = None,
    student_id: Optional[int] = None,
    class_id: Optional[int] = None,
    hw_type: Optional[str] = None,
    pass_threshold: Optional[int] = None,
    conspect_url: Optional[str] = None,
    cheatsheets: Optional[Any] = None,
    enforce_limits: bool = True
) -> Dict[str, Any]:
    """Обновляет существующее домашнее задание или контрольную точку учителя."""
    title_clean = str(title).strip()
    if not title_clean:
        raise ValueError("Название домашнего задания не может быть пустым.")
    if not tasks:
        raise ValueError("Домашнее задание должно содержать хотя бы одну задачу.")

    clean_hw_type, norm_threshold = (
        _normalize_hw_type_and_threshold(hw_type, pass_threshold)
        if hw_type is not None
        else (None, None)
    )

    # Deduplicate tasks defensively
    unique_tasks = []
    seen_fps = set()
    for t in tasks:
        if not isinstance(t, dict):
            continue
        raw_text = str(t.get('questionHtml') or t.get('text') or '')
        clean_text = re.sub(r'<[^>]*>', ' ', raw_text)
        clean_text = re.sub(r'\s+', ' ', clean_text).strip().lower()
        ans = str(t.get('answer') if t.get('answer') is not None else t.get('displayAnswer') or '').strip().lower()
        mult_match = re.search(r'(\d+)\s*[\u00d7*xX]\s*(\d+)', clean_text)
        if mult_match and 'multiplication' in str(t.get('category', '')).lower():
            n1, n2 = sorted([int(mult_match.group(1)), int(mult_match.group(2))])
            fp = f"mult:{n1}x{n2}"
        else:
            fp = f"{t.get('category', '')}:{clean_text}|ans:{ans}"
        if fp not in seen_fps:
            seen_fps.add(fp)
            t_norm = dict(t)
            t_norm['isBonus'] = _is_bonus_task(t_norm)
            t_norm.pop('is_bonus', None)
            unique_tasks.append(t_norm)
    tasks = unique_tasks or tasks
    mandatory_count, bonus_count = _split_homework_tasks_counts(tasks)
    if mandatory_count == 0:
        raise ValueError("Домашнее задание должно содержать хотя бы одну обязательную задачу.")

    now_iso = datetime.now(timezone.utc).isoformat()
    tasks_json = json.dumps(tasks, ensure_ascii=False)

    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        with conn:
            if teacher_id is not None:
                cursor.execute(
                    "SELECT id, teacher_id, class_id, COALESCE(hw_type, 'homework') as hw_type, pass_threshold FROM homeworks WHERE id = ? AND teacher_id = ? AND (is_deleted IS NULL OR is_deleted = 0)",
                    (homework_id, teacher_id)
                )
            else:
                cursor.execute(
                    "SELECT id, teacher_id, class_id, COALESCE(hw_type, 'homework') as hw_type, pass_threshold FROM homeworks WHERE id = ? AND (is_deleted IS NULL OR is_deleted = 0)",
                    (homework_id,)
                )
            row = cursor.fetchone()
            if not row:
                raise ValueError("Домашнее задание не найдено или у вас нет прав на его редактирование.")

            if enforce_limits:
                cursor.execute('SELECT role, teacher_tier FROM users WHERE id = ?', (row['teacher_id'],))
                owner = cursor.fetchone()
                owner_role = (owner['role'] if owner else 'teacher') or 'teacher'
                owner_tier = (owner['teacher_tier'] if owner else 'basic') or 'basic'
                if owner_role != 'admin' and owner_tier != 'full' and len(tasks) > TEACHER_BASIC_MAX_TASKS_PER_HW:
                    raise TariffLimitError(
                        f"На базовом тарифе в одном Д/З может быть не более {TEACHER_BASIC_MAX_TASKS_PER_HW} заданий. "
                        f"Для перехода на полный тариф обратитесь к администратору.",
                        code='HW_TASKS_LIMIT_REACHED'
                    )

            final_hw_type = clean_hw_type if clean_hw_type is not None else row['hw_type']
            if final_hw_type == 'checkpoint':
                if clean_hw_type is not None:
                    final_threshold = norm_threshold
                elif pass_threshold is not None:
                    _, final_threshold = _normalize_hw_type_and_threshold('checkpoint', pass_threshold)
                else:
                    final_threshold = row['pass_threshold'] if row['pass_threshold'] is not None else DEFAULT_CHECKPOINT_PASS_THRESHOLD
            else:
                final_threshold = None

            conspect_clean = str(conspect_url).strip() if conspect_url is not None else None
            cheatsheets_list = _normalize_cheatsheets(cheatsheets) if cheatsheets is not None else None
            cheatsheets_json = json.dumps(cheatsheets_list, ensure_ascii=False) if cheatsheets_list is not None else None
            cursor.execute(
                """
                UPDATE homeworks
                SET class_id = COALESCE(?, class_id), title = ?, description = ?, subject = ?, tasks_json = ?, deadline_at = ?, student_id = ?, hw_type = ?, pass_threshold = ?, conspect_url = COALESCE(?, conspect_url), cheatsheets_json = COALESCE(?, cheatsheets_json), updated_at = ?
                WHERE id = ?
                """,
                (class_id, title_clean, description.strip(), subject.strip(), tasks_json, deadline_at, student_id, final_hw_type, final_threshold, conspect_clean, cheatsheets_json, now_iso, homework_id)
            )

            return {
                'id': homework_id,
                'title': title_clean,
                'description': description.strip(),
                'subject': subject.strip(),
                'hwType': final_hw_type,
                'hw_type': final_hw_type,
                'passThreshold': final_threshold,
                'pass_threshold': final_threshold,
                'conspectUrl': conspect_clean,
                'conspect_url': conspect_clean,
                'cheatsheets': cheatsheets_list,
                'cheatsheets_json': cheatsheets_json,
                'tasksCount': len(tasks),
                'mandatoryCount': mandatory_count,
                'bonusCount': bonus_count,
                'deadlineAt': deadline_at,
                'studentId': student_id,
                'updatedAt': now_iso
            }
    finally:
        conn.close()


def _student_has_homework_access(cursor: sqlite3.Cursor, hw_row: sqlite3.Row, student_id: int) -> bool:
    """Проверяет, назначено ли домашнее задание данному ученику (индивидуально или через его класс)."""
    hw_student_id = hw_row['student_id'] if 'student_id' in hw_row.keys() else None
    if hw_student_id is not None:
        return int(hw_student_id) == int(student_id)
    cursor.execute(
        "SELECT 1 FROM class_members WHERE class_id = ? AND student_id = ?",
        (hw_row['class_id'], student_id)
    )
    return cursor.fetchone() is not None


def get_homework_by_id(homework_id: int, user_id: Optional[int] = None, role: str = 'student') -> Optional[Dict[str, Any]]:
    """
    Получает информацию о домашнем задании.
    Если запрашивает ученик, и работа ещё не проверена, эталонные ответы скрываются из выдачи.
    """
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            """
            SELECT h.*, c.name as class_name, u.display_name as teacher_name,
                   su.display_name as student_name, su.username as student_username
            FROM homeworks h
            JOIN classes c ON h.class_id = c.id
            JOIN users u ON h.teacher_id = u.id
            LEFT JOIN users su ON h.student_id = su.id
            WHERE h.id = ?
            """,
            (homework_id,)
        )
        row = cursor.fetchone()
        if not row:
            return None

        # Если запрашивает не учитель/админ, проверяем, что Д/З не удалено и назначено этому ученику
        if role not in ('teacher', 'admin'):
            if not user_id:
                return None
            is_del = row['is_deleted'] if 'is_deleted' in row.keys() else 0
            if is_del:
                return None
            if not _student_has_homework_access(cursor, row, int(user_id)):
                return None

        tasks = json.loads(row['tasks_json']) if row['tasks_json'] else []
        submission = None

        actual_student_name = row['student_name']
        actual_student_username = row['student_username']
        if user_id and not actual_student_name:
            cursor.execute("SELECT display_name, username FROM users WHERE id = ?", (user_id,))
            u_row = cursor.fetchone()
            if u_row:
                actual_student_name = u_row['display_name'] or u_row['username']
                actual_student_username = u_row['username']

        if user_id:
            cursor.execute(
                "SELECT * FROM homework_submissions WHERE homework_id = ? AND student_id = ?",
                (homework_id, user_id)
            )
            sub_row = cursor.fetchone()
            if sub_row:
                raw_answers = json.loads(sub_row['answers_json']) if sub_row['answers_json'] else {}
                raw_error_work = {}
                if 'error_work_json' in sub_row.keys() and sub_row['error_work_json']:
                    try:
                        parsed_ew = json.loads(sub_row['error_work_json'])
                        if isinstance(parsed_ew, dict):
                            raw_error_work = parsed_ew
                    except Exception:
                        raw_error_work = {}
                submission = {
                    'id': sub_row['id'],
                    'status': sub_row['status'],
                    'answers': raw_answers,
                    'errorWork': raw_error_work,
                    'error_work': raw_error_work,
                    'score': sub_row['score'],
                    'maxScore': sub_row['max_score'],
                    'max_score': sub_row['max_score'],
                    'teacherFeedback': sub_row['teacher_feedback'],
                    'teacher_feedback': sub_row['teacher_feedback'],
                    'submittedAt': sub_row['submitted_at'],
                    'submitted_at': sub_row['submitted_at'],
                    'checkedAt': sub_row['checked_at'],
                    'checked_at': sub_row['checked_at']
                }

        # Если запрашивает ученик и работа ещё не проверена учителем - скрываем правильные ответы
        is_teacher_or_admin = role in ('teacher', 'admin')
        is_checked = submission and submission.get('status') == 'checked'

        if not is_teacher_or_admin and not is_checked and submission and submission.get('answers'):
            clean_answers = {}
            for k, v in submission['answers'].items():
                if isinstance(v, dict):
                    clean_answers[k] = {'answer': v.get('answer', '')}
                else:
                    clean_answers[k] = v
            submission['answers'] = clean_answers

        sanitized_tasks = []
        mandatory_count, bonus_count = _split_homework_tasks_counts(tasks)
        mandatory_correct = 0
        bonus_correct = 0
        for idx, t in enumerate(tasks):
            t_copy = dict(t)
            is_bonus = _is_bonus_task(t)
            t_copy['isBonus'] = is_bonus
            t_copy.pop('is_bonus', None)
            t_id = t.get('taskId') or t.get('id') or f"task_{idx + 1}"
            t_copy['taskId'] = t_id

            # Extract student answer & correctness if submission exists
            student_answer = ""
            is_correct = None
            if submission and submission.get('answers'):
                sub_ans = submission['answers']
                raw_item = None
                for k in (str(idx), idx, t_id, f"task_{idx + 1}", t.get('taskId'), t.get('id')):
                    if k is not None and k in sub_ans:
                        raw_item = sub_ans[k]
                        break
                if raw_item is not None:
                    if isinstance(raw_item, dict):
                        student_answer = str(raw_item.get('answer', '')).strip()
                        is_correct = raw_item.get('isCorrect')
                    else:
                        student_answer = str(raw_item).strip()

            t_copy['studentAnswer'] = student_answer

            if not is_teacher_or_admin and not is_checked:
                # Скрываем ответы, подсказки, диагностику ошибок и поштучную правильность до проверки учителем
                t_copy['is_correct'] = None
                t_copy['isCorrect'] = None
                for secret_key in (
                    'answer',
                    'displayAnswer',
                    'solutionSteps',
                    'acceptedAnswers',
                    'accepted_answers',
                    'expectedAnswer',
                    'canonicalAnswerStr',
                    'correctIndices',
                    'correctOption',
                    'correct_option',
                    'hint',
                    'hints',
                    'hintLadder',
                    'hint_ladder',
                    'commonErrors',
                    'common_errors',
                    'reflectionCheck',
                    'reflection_check',
                    'successStrategy',
                    'success_strategy',
                ):
                    t_copy.pop(secret_key, None)
            else:
                t_copy['is_correct'] = is_correct
                t_copy['isCorrect'] = is_correct
                if submission and isinstance(submission.get('errorWork'), dict):
                    ew_entry = submission['errorWork'].get(str(idx))
                    if ew_entry:
                        t_copy['errorWork'] = ew_entry
                if is_correct is True:
                    if is_bonus:
                        bonus_correct += 1
                    else:
                        mandatory_correct += 1

            sanitized_tasks.append(t_copy)

        hw_type = row['hw_type'] if 'hw_type' in row.keys() and row['hw_type'] else 'homework'
        pass_threshold = row['pass_threshold'] if 'pass_threshold' in row.keys() else None
        if hw_type == 'checkpoint' and pass_threshold is None:
            pass_threshold = DEFAULT_CHECKPOINT_PASS_THRESHOLD

        if submission and (is_teacher_or_admin or is_checked):
            submission['mandatoryScore'] = mandatory_correct
            submission['bonusScore'] = bonus_correct

        if submission and hw_type == 'checkpoint' and submission.get('status') in ('checked', 'submitted'):
            cp_max = submission.get('maxScore') or (mandatory_count if mandatory_count > 0 else len(tasks))
            cp_m = compute_checkpoint_metrics(submission.get('score') or 0, cp_max, pass_threshold)
            submission['percent'] = cp_m['percent']
            submission['grade'] = cp_m['grade']
            submission['passed'] = cp_m['passed']
            submission['passThreshold'] = cp_m['passThreshold']

        return {
            'id': row['id'],
            'teacherId': row['teacher_id'],
            'teacher_id': row['teacher_id'],
            'teacherName': row['teacher_name'],
            'teacher_name': row['teacher_name'],
            'classId': row['class_id'],
            'class_id': row['class_id'],
            'className': row['class_name'],
            'class_name': row['class_name'],
            'title': row['title'],
            'description': row['description'],
            'subject': row['subject'],
            'hwType': hw_type,
            'hw_type': hw_type,
            'passThreshold': pass_threshold,
            'pass_threshold': pass_threshold,
            'conspectUrl': (row['conspect_url'] if 'conspect_url' in row.keys() else '') or '',
            'conspect_url': (row['conspect_url'] if 'conspect_url' in row.keys() else '') or '',
            'cheatsheets': _normalize_cheatsheets(row['cheatsheets_json'] if 'cheatsheets_json' in row.keys() else '[]'),
            'cheatsheetsJson': (row['cheatsheets_json'] if 'cheatsheets_json' in row.keys() else '[]') or '[]',
            'deadline': row['deadline_at'],
            'deadlineAt': row['deadline_at'],
            'deadline_at': row['deadline_at'],
            'createdAt': row['created_at'],
            'created_at': row['created_at'],
            'tasks': sanitized_tasks,
            'tasksCount': len(sanitized_tasks),
            'mandatoryCount': mandatory_count,
            'bonusCount': bonus_count,
            'submission': submission,
            'studentName': actual_student_name,
            'student_name': actual_student_name,
            'studentUsername': actual_student_username,
            'student_username': actual_student_username,
            'studentId': row['student_id'],
            'student_id': row['student_id'],
            'isTeacherView': is_teacher_or_admin,
            'viewerRole': role
        }
    finally:
        conn.close()


def get_teacher_archived_homeworks_count(teacher_id: int) -> int:
    """Возвращает количество архивных Д/З учителя без загрузки их задач в память."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            """
            SELECT COUNT(*) AS cnt
            FROM homeworks
            WHERE teacher_id = ?
              AND (is_deleted IS NULL OR is_deleted = 0)
              AND COALESCE(is_archived, 0) = 1
            """,
            (teacher_id,)
        )
        row = cursor.fetchone()
        return int(row['cnt']) if row else 0
    finally:
        conn.close()


def archive_old_homeworks(days: int = 30, teacher_id: Optional[int] = None) -> int:
    """Переносит в архив Д/З старше `days` дней, сохраняя все сдачи и оценки для досье учеников."""
    days = max(1, int(days or 30))
    now_dt = datetime.now(timezone.utc)
    now_iso = now_dt.isoformat()
    cutoff_iso = (now_dt - timedelta(days=days)).isoformat()
    conn = get_db_connection()
    try:
        with conn:
            cursor = conn.cursor()
            if teacher_id:
                cursor.execute(
                    """
                    UPDATE homeworks
                    SET is_archived = 1, archived_at = ?
                    WHERE teacher_id = ?
                      AND (is_deleted IS NULL OR is_deleted = 0)
                      AND COALESCE(is_archived, 0) = 0
                      AND created_at IS NOT NULL
                      AND created_at < ?
                    """,
                    (now_iso, teacher_id, cutoff_iso)
                )
            else:
                cursor.execute(
                    """
                    UPDATE homeworks
                    SET is_archived = 1, archived_at = ?
                    WHERE (is_deleted IS NULL OR is_deleted = 0)
                      AND COALESCE(is_archived, 0) = 0
                      AND created_at IS NOT NULL
                      AND created_at < ?
                    """,
                    (now_iso, cutoff_iso)
                )
            return cursor.rowcount
    finally:
        conn.close()


def set_homework_archived(homework_id: int, archived: bool = True, teacher_id: Optional[int] = None) -> bool:
    """Вручную отправляет Д/З в архив или восстанавливает его обратно в активный список."""
    now_iso = now_utc_iso() if archived else None
    val = 1 if archived else 0
    conn = get_db_connection()
    try:
        with conn:
            cursor = conn.cursor()
            if teacher_id:
                cursor.execute(
                    """
                    UPDATE homeworks
                    SET is_archived = ?, archived_at = ?
                    WHERE id = ? AND teacher_id = ? AND (is_deleted IS NULL OR is_deleted = 0)
                    """,
                    (val, now_iso, homework_id, teacher_id)
                )
            else:
                cursor.execute(
                    """
                    UPDATE homeworks
                    SET is_archived = ?, archived_at = ?
                    WHERE id = ? AND (is_deleted IS NULL OR is_deleted = 0)
                    """,
                    (val, now_iso, homework_id)
                )
            return cursor.rowcount > 0
    finally:
        conn.close()


def get_teacher_homeworks(
    teacher_id: int,
    include_archived: bool = False,
    only_archived: bool = False,
    include_tasks: bool = False
) -> List[Dict[str, Any]]:
    """Список созданных учителем домашних заданий со статистикой сдачи (по умолчанию без архива и без тяжёлого массива tasks)."""
    conn = get_db_connection()
    try:
        archive_clause = ""
        if only_archived:
            archive_clause = " AND COALESCE(h.is_archived, 0) = 1"
        elif not include_archived:
            archive_clause = " AND COALESCE(h.is_archived, 0) = 0"
        cursor = conn.cursor()
        cursor.execute(
            f"""
            SELECT h.*, c.name as class_name,
                   su.display_name as student_name, su.username as student_username,
                   CASE WHEN h.student_id IS NOT NULL THEN 1 ELSE (SELECT COUNT(*) FROM class_members cm WHERE cm.class_id = h.class_id) END as total_students,
                   (SELECT COUNT(*) FROM homework_submissions hs WHERE hs.homework_id = h.id AND hs.status IN ('submitted', 'checked')) as submitted_count,
                   (SELECT COUNT(*) FROM homework_submissions hs WHERE hs.homework_id = h.id AND hs.status = 'checked') as checked_count
            FROM homeworks h
            JOIN classes c ON h.class_id = c.id
            LEFT JOIN users su ON h.student_id = su.id
            WHERE h.teacher_id = ? AND (h.is_deleted IS NULL OR h.is_deleted = 0){archive_clause}
            ORDER BY h.created_at DESC
            """,
            (teacher_id,)
        )
        res = []
        for r in cursor.fetchall():
            tasks = json.loads(r['tasks_json']) if r['tasks_json'] else []
            mandatory_count, bonus_count = _split_homework_tasks_counts(tasks)
            r_hw_type = r['hw_type'] if 'hw_type' in r.keys() and r['hw_type'] else 'homework'
            r_threshold = r['pass_threshold'] if 'pass_threshold' in r.keys() else None
            if r_hw_type == 'checkpoint' and r_threshold is None:
                r_threshold = DEFAULT_CHECKPOINT_PASS_THRESHOLD
            r_cheatsheets = _normalize_cheatsheets(r['cheatsheets_json'] if 'cheatsheets_json' in r.keys() else '[]')
            r_is_archived = bool(r['is_archived']) if 'is_archived' in r.keys() and r['is_archived'] else False
            r_archived_at = r['archived_at'] if 'archived_at' in r.keys() else None
            item = {
                'id': r['id'],
                'classId': r['class_id'],
                'className': r['class_name'],
                'studentId': r['student_id'],
                'studentName': r['student_name'] or '',
                'studentUsername': r['student_username'] or '',
                'title': r['title'],
                'description': r['description'],
                'subject': r['subject'],
                'hwType': r_hw_type,
                'hw_type': r_hw_type,
                'passThreshold': r_threshold,
                'pass_threshold': r_threshold,
                'cheatsheets': r_cheatsheets,
                'cheatsheetsCount': len(r_cheatsheets),
                'deadlineAt': r['deadline_at'],
                'deadline': r['deadline_at'],
                'deadline_at': r['deadline_at'],
                'createdAt': r['created_at'],
                'created_at': r['created_at'],
                'isArchived': r_is_archived,
                'is_archived': 1 if r_is_archived else 0,
                'archivedAt': r_archived_at,
                'archived_at': r_archived_at,
                'tasksCount': len(tasks),
                'mandatoryCount': mandatory_count,
                'bonusCount': bonus_count,
                'totalStudents': r['total_students'],
                'submittedCount': r['submitted_count'],
                'checkedCount': r['checked_count']
            }
            if include_tasks:
                item['tasks'] = tasks
            res.append(item)
        return res
    finally:
        conn.close()


def get_student_homeworks(student_id: int, include_archived: bool = False) -> List[Dict[str, Any]]:
    """Список домашних заданий для классов, в которых состоит ученик (по умолчанию без архива)."""
    conn = get_db_connection()
    try:
        archive_clause = "" if include_archived else " AND COALESCE(h.is_archived, 0) = 0"
        cursor = conn.cursor()
        cursor.execute(
            f"""
            SELECT h.id, h.title, h.description, h.subject, h.deadline_at, h.created_at,
                   COALESCE(h.hw_type, 'homework') as hw_type, h.pass_threshold, h.cheatsheets_json,
                   c.id as class_id, c.name as class_name, u.display_name as teacher_name,
                   hs.id as submission_id, hs.status as submission_status,
                   hs.score, hs.max_score, hs.teacher_feedback, hs.submitted_at, hs.checked_at,
                   h.tasks_json
            FROM homeworks h
            JOIN classes c ON h.class_id = c.id
            JOIN class_members cm ON c.id = cm.class_id
            JOIN users u ON h.teacher_id = u.id
            LEFT JOIN homework_submissions hs ON h.id = hs.homework_id AND hs.student_id = ?
            WHERE cm.student_id = ? AND (h.student_id IS NULL OR h.student_id = ?) AND (h.is_deleted IS NULL OR h.is_deleted = 0){archive_clause}
            ORDER BY (h.deadline_at IS NULL), h.deadline_at ASC, h.created_at DESC
            """,
            (student_id, student_id, student_id)
        )
        res = []
        for r in cursor.fetchall():
            status = r['submission_status'] or 'not_started'
            r_hw_type = r['hw_type'] or 'homework'
            r_threshold = r['pass_threshold']
            if r_hw_type == 'checkpoint' and r_threshold is None:
                r_threshold = DEFAULT_CHECKPOINT_PASS_THRESHOLD
            try:
                hw_tasks = json.loads(r['tasks_json'] or '[]')
            except Exception:
                hw_tasks = []
            tasks_cnt = len(hw_tasks)
            mandatory_cnt, bonus_cnt = _split_homework_tasks_counts(hw_tasks)
            base_max_cnt = mandatory_cnt if mandatory_cnt > 0 else tasks_cnt
            sub_dict = {
                'id': r['submission_id'],
                'status': status,
                'score': r['score'] or 0,
                'maxScore': r['max_score'] if r['max_score'] else base_max_cnt,
                'teacherFeedback': r['teacher_feedback'] or '',
                'submittedAt': r['submitted_at'],
                'checkedAt': r['checked_at']
            }
            if r_hw_type == 'checkpoint' and status in ('checked', 'submitted'):
                cp_m = compute_checkpoint_metrics(sub_dict['score'], sub_dict['maxScore'] or base_max_cnt, r_threshold)
                sub_dict.update(cp_m)
            r_cheatsheets = _normalize_cheatsheets(r['cheatsheets_json'] if 'cheatsheets_json' in r.keys() else '[]')
            res.append({
                'id': r['id'],
                'title': r['title'],
                'description': r['description'],
                'subject': r['subject'],
                'hwType': r_hw_type,
                'hw_type': r_hw_type,
                'passThreshold': r_threshold,
                'pass_threshold': r_threshold,
                'cheatsheetsCount': len(r_cheatsheets),
                'deadlineAt': r['deadline_at'],
                'deadline': r['deadline_at'],
                'deadline_at': r['deadline_at'],
                'createdAt': r['created_at'],
                'created_at': r['created_at'],
                'classId': r['class_id'],
                'className': r['class_name'],
                'teacherName': r['teacher_name'],
                'tasksCount': tasks_cnt,
                'mandatoryCount': mandatory_cnt,
                'bonusCount': bonus_cnt,
                'submission': sub_dict
            })
        return res
    finally:
        conn.close()


def delete_homework(homework_id: int, teacher_id: Optional[int] = None) -> bool:
    """Мягко удаляет домашнее задание (помечает is_deleted = 1), сохраняя сданные работы для досье учеников."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        with conn:
            cursor = conn.cursor()
            if teacher_id:
                cursor.execute("UPDATE homeworks SET is_deleted = 1 WHERE id = ? AND teacher_id = ?", (homework_id, teacher_id))
            else:
                cursor.execute("UPDATE homeworks SET is_deleted = 1 WHERE id = ?", (homework_id,))
            deleted = cursor.rowcount > 0

            # Также отвязываем удалённое Д/З от запланированных уроков в расписании
            cursor.execute("DELETE FROM lesson_homeworks WHERE homework_id = ?", (homework_id,))
            cursor.execute(
                """
                UPDATE lessons
                SET homework_id = (
                    SELECT lh.homework_id
                    FROM lesson_homeworks lh
                    WHERE lh.lesson_id = lessons.id
                    ORDER BY lh.sort_order ASC, lh.rowid ASC
                    LIMIT 1
                )
                WHERE homework_id = ?
                """,
                (homework_id,)
            )
            return deleted
    finally:
        conn.close()


def save_homework_draft(homework_id: int, student_id: int, answers: Dict[str, Any]) -> Dict[str, Any]:
    """Сохраняет черновик ответов ученика (только пока работа не сдана и не проверена)."""
    now_iso = now_utc_iso()
    answers_json = json.dumps(answers, ensure_ascii=False)

    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        with conn:
            cursor = conn.cursor()
            cursor.execute(
                "SELECT id, class_id, student_id FROM homeworks WHERE id = ? AND COALESCE(is_deleted, 0) = 0",
                (homework_id,)
            )
            hw_row = cursor.fetchone()
            if not hw_row or not _student_has_homework_access(cursor, hw_row, student_id):
                return {'success': False, 'error': 'Домашнее задание не найдено.'}

            cursor.execute(
                "SELECT status FROM homework_submissions WHERE homework_id = ? AND student_id = ?",
                (homework_id, student_id)
            )
            existing = cursor.fetchone()
            if existing and existing['status'] in ('submitted', 'checked'):
                return {'success': False, 'error': 'Работа уже сдана и заблокирована для редактирования.'}

            cursor.execute(
                """
                INSERT INTO homework_submissions (homework_id, student_id, status, answers_json, created_at)
                VALUES (?, ?, 'draft', ?, ?)
                ON CONFLICT(homework_id, student_id) DO UPDATE SET
                    answers_json = excluded.answers_json
                WHERE status = 'draft'
                """,
                (homework_id, student_id, answers_json, now_iso)
            )
            return {'success': True, 'savedAt': now_iso}
    finally:
        conn.close()


def submit_homework(homework_id: int, student_id: int, answers: Dict[str, Any]) -> Dict[str, Any]:
    """Сдача домашнего задания учеником (однократная сдача без перезаписи уже сданной работы)."""
    now_iso = now_utc_iso()

    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            "SELECT class_id, student_id, tasks_json, COALESCE(hw_type, 'homework') as hw_type, pass_threshold FROM homeworks WHERE id = ? AND COALESCE(is_deleted, 0) = 0",
            (homework_id,)
        )
        hw_row = cursor.fetchone()
        if not hw_row or not _student_has_homework_access(cursor, hw_row, student_id):
            raise ValueError("Домашнее задание не найдено.")

        hw_type = hw_row['hw_type'] or 'homework'
        pass_threshold = hw_row['pass_threshold']
        if hw_type == 'checkpoint' and pass_threshold is None:
            pass_threshold = DEFAULT_CHECKPOINT_PASS_THRESHOLD

        cursor.execute(
            "SELECT status FROM homework_submissions WHERE homework_id = ? AND student_id = ?",
            (homework_id, student_id)
        )
        existing_sub = cursor.fetchone()
        if existing_sub and existing_sub['status'] in ('submitted', 'checked'):
            raise ValueError("Домашнее задание уже сдано или проверено и не может быть отправлено повторно.")

        tasks = json.loads(hw_row['tasks_json']) if hw_row['tasks_json'] else []
        mandatory_count, bonus_count = _split_homework_tasks_counts(tasks)
        total_points = mandatory_count if mandatory_count > 0 else len(tasks)
        computed_score = 0
        mandatory_correct = 0
        bonus_correct = 0

        # Автоматическая проверка ответов
        graded_answers = {}
        for idx, t in enumerate(tasks):
            t_id = str(t.get('taskId') or t.get('id') or f"task_{idx + 1}")

            # Robust answer retrieval from client payload
            raw_val = None
            candidate_keys = [
                str(idx),
                idx,
                t_id,
                f"task_{idx + 1}",
                t.get('taskId'),
                t.get('id')
            ]
            for ck in candidate_keys:
                if ck is not None and ck in answers:
                    raw_val = answers[ck]
                    break

            if raw_val is not None:
                if isinstance(raw_val, dict):
                    user_ans = str(raw_val.get('answer', '')).strip()
                else:
                    user_ans = str(raw_val).strip()
            else:
                user_ans = ''

            # Correct answer from task: check primary answer first, displayAnswer second
            primary_ans = str(t.get('answer') if t.get('answer') is not None and str(t.get('answer')).strip() != '' else (t.get('displayAnswer') or '')).strip()
            display_ans = str(t.get('displayAnswer') or t.get('answer') or '').strip()

            cat_str = f"{t.get('catName') or ''} {t.get('category') or ''}".lower()
            is_extract_whole = ('выделение целой части' in cat_str) or ('extract_whole' in cat_str)

            def _parse_rational(val: str):
                """Parse integer, decimal, simple fraction, or mixed number into (Fraction, kind)."""
                if not val:
                    return None
                s = str(val).strip().replace('−', '-').replace('—', '-').replace(',', '.')
                if not s:
                    return None

                m_mixed = re.match(r'^\s*([+-]?\d+)\s+(?:\+\s*)?(\d+)\s*/\s*(\d+)\s*$', s)
                if not m_mixed:
                    m_mixed = re.match(r'^\s*([+-]?\d+)\s*\+\s*(\d+)\s*/\s*(\d+)\s*$', s)
                if m_mixed:
                    whole_str = m_mixed.group(1)
                    whole = int(whole_str)
                    num = int(m_mixed.group(2))
                    den = int(m_mixed.group(3))
                    if den == 0:
                        return None
                    frac = Fraction(abs(whole)) + Fraction(num, den)
                    if whole < 0 or whole_str.startswith('-'):
                        frac = -frac
                    return (frac, 'mixed')

                m_frac = re.match(r'^\s*([+-]?\d+)\s*/\s*(\d+)\s*$', s)
                if m_frac:
                    num = int(m_frac.group(1))
                    den = int(m_frac.group(2))
                    if den == 0:
                        return None
                    return (Fraction(num, den), 'fraction')

                m_dec = re.match(r'^\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*$', s)
                if m_dec:
                    try:
                        return (Fraction(m_dec.group(1)), 'decimal')
                    except ValueError:
                        return None

                return None

            def _answers_match(u_val: str, c_val: str) -> bool:
                if not u_val or not c_val:
                    return False
                u_str = str(u_val).strip()
                c_str = str(c_val).strip()
                if u_str.lower() == c_str.lower():
                    return True

                def normalize_str(s: str) -> str:
                    return s.replace('−', '-').replace('—', '-').replace('∪', 'U').replace(',', '.')

                nu = normalize_str(u_str)
                nc = normalize_str(c_str)

                # 1. Rational / mixed-number / fraction / decimal equivalence (e.g. "191 3/10" == "191 12/40")
                ru = _parse_rational(u_str)
                rc = _parse_rational(c_str)
                if ru is not None and rc is not None:
                    if is_extract_whole and rc[1] == 'mixed' and ru[1] == 'fraction' and abs(ru[0].numerator) >= ru[0].denominator:
                        return False
                    return ru[0] == rc[0]

                if nu.replace(' ', '').lower() == nc.replace(' ', '').lower():
                    return True

                # 1a. Algebraic expressions (monomials / polynomials with exponents & unicode superscripts)
                _sup_map = str.maketrans('⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻', '0123456789+-')
                _cyr_to_lat = str.maketrans({
                    'а': 'a', 'в': 'b', 'с': 'c', 'х': 'x', 'у': 'y',
                    'е': 'e', 'о': 'o', 'р': 'p', 'к': 'k', 'м': 'm'
                })

                def _norm_alg(val: str) -> str:
                    res = re.sub(r'<sup>(.*?)</sup>', r'^\1', str(val or ''), flags=re.IGNORECASE)
                    res = re.sub(r'<[^>]+>', '', res)
                    res = res.replace('−', '-').replace('—', '-').replace('–', '-')
                    res = res.replace(',', '.').replace('×', '').replace('·', '').replace('*', '')
                    res = re.sub(r'[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+', lambda m: '^' + m.group(0).translate(_sup_map), res)
                    res = re.sub(r'\s+', '', res).lower()
                    res = res.translate(_cyr_to_lat)
                    return res

                def _parse_poly(val: str):
                    s = _norm_alg(val)
                    if not s or any(ch in s for ch in '()[]{}√:=;∪<>'):
                        return None
                    raw_terms = re.findall(r'[+-]?(?:\^[+-]|[^+-])+', s)
                    if not raw_terms or ''.join(raw_terms) != s:
                        return None
                    terms = {}
                    for term in raw_terms:
                        if not term:
                            continue
                        cm = re.match(r'^([+-]?(?:\d+(?:\.\d+)?|\.\d+))', term)
                        if cm:
                            try:
                                coeff = Fraction(cm.group(1))
                            except (ValueError, ZeroDivisionError):
                                return None
                            rest = term[len(cm.group(1)):]
                        elif term.startswith('-'):
                            coeff = Fraction(-1)
                            rest = term[1:]
                        elif term.startswith('+'):
                            coeff = Fraction(1)
                            rest = term[1:]
                        else:
                            coeff = Fraction(1)
                            rest = term
                        if rest.startswith('^'):
                            return None
                        vdict = {}
                        pos = 0
                        for vm in re.finditer(r'([a-z])(?:\^([+-]?\d+)|(\d+))?', rest):
                            if vm.start() != pos:
                                return None
                            pos = vm.end()
                            vname = vm.group(1)
                            exp = int(vm.group(2)) if vm.group(2) is not None else (int(vm.group(3)) if vm.group(3) is not None else 1)
                            if exp != 0:
                                vdict[vname] = vdict.get(vname, 0) + exp
                        if pos != len(rest):
                            return None
                        vdict = {k: v for k, v in vdict.items() if v != 0}
                        key = tuple(sorted(vdict.items()))
                        terms[key] = terms.get(key, Fraction(0)) + coeff
                    return {k: v for k, v in terms.items() if v != 0}

                _alg_nu = _norm_alg(u_str)
                _alg_nc = _norm_alg(c_str)
                if _alg_nu and _alg_nc and _alg_nu == _alg_nc:
                    return True
                if re.search(r'[a-z^]', _alg_nc):
                    _poly_u = _parse_poly(u_str)
                    _poly_c = _parse_poly(c_str)
                    if _poly_u is not None and _poly_c is not None:
                        return _poly_u == _poly_c

                # 1b. Radical expressions (e.g. 16√2 == 16sqrt(2) == 16*√2)
                def _norm_rad(s: str) -> str:
                    res = s.replace(' ', '').replace('*', '').replace('°', '').lower()
                    res = re.sub(r'sqrt\(([^)]+)\)', r'√\1', res)
                    res = re.sub(r'√\(([^)]+)\)', r'√\1', res)
                    return res

                if '√' in nc or 'sqrt' in nc.lower():
                    if _norm_rad(nu) == _norm_rad(nc):
                        return True

                # 1c. Ratio expressions (e.g. "3:1" == "3 к 1" == "3/1")
                if ':' in nc:
                    def _norm_ratio(s: str) -> str:
                        return s.replace(' ', '').lower().replace('к', ':').replace('/', ':')
                    if _norm_ratio(nu) == _norm_ratio(nc):
                        return True

                # 1d. Trigonometric expressions (pi/пи -> π, ^2 -> ², a/а -> α, degree symbol)
                def _norm_trig(s: str) -> str:
                    res = s.replace(' ', '').replace('−', '-').replace('–', '-').replace(',', '.').replace('°', '').lower()
                    res = re.sub(r'pi|пи', 'π', res)
                    res = res.replace('^2', '²')
                    res = res.replace('a', 'α').replace('а', 'α')
                    return res

                if any(ch in nc for ch in ('π', 'α', '°')) or any(fn in nc.lower() for fn in ('sin', 'cos', 'tg', 'ctg', 'pi', 'пи')):
                    if _norm_trig(u_str) == _norm_trig(c_str):
                        return True

                # 2. System of equations (pairs of coordinates in parentheses)
                pair_regex = re.compile(r'\(\s*([-+]?\d+(?:\.\d+)?)\s*[;,]\s*([-+]?\d+(?:\.\d+)?)\s*\)')
                is_c_system = bool(pair_regex.search(nc))
                if is_c_system:
                    u_pairs = pair_regex.findall(nu)
                    c_pairs = pair_regex.findall(nc)
                    if u_pairs and c_pairs and len(u_pairs) == len(c_pairs):
                        try:
                            u_pts = [(float(x), float(y)) for x, y in u_pairs]
                            c_pts = [(float(x), float(y)) for x, y in c_pairs]
                            matched_pts = set()
                            for ux, uy in u_pts:
                                found = False
                                for idx, (cx, cy) in enumerate(c_pts):
                                    if idx not in matched_pts and abs(ux - cx) < 0.0001 and abs(uy - cy) < 0.0001:
                                        matched_pts.add(idx)
                                        found = True
                                        break
                                if not found:
                                    break
                            if len(matched_pts) == len(c_pts):
                                return True
                        except ValueError:
                            pass
                    return False

                # 3. Inequalities with intervals and isolated points
                int_regex = re.compile(r'([(\[])\s*([^;,]+)\s*[;,]\s*([^;,]+)\s*([)\]])')
                pt_regex = re.compile(r'\{\s*([-+]?\d+(?:\.\d+)?)\s*\}')
                is_c_ineq = bool(int_regex.search(nc) or pt_regex.search(nc) or 'u' in nc.lower() or '∪' in c_str)
                if is_c_ineq:
                    u_ints = int_regex.findall(nu)
                    c_ints = int_regex.findall(nc)
                    u_pts_ineq = pt_regex.findall(nu)
                    c_pts_ineq = pt_regex.findall(nc)

                    if (c_ints or c_pts_ineq) and (len(u_ints) + len(u_pts_ineq) == len(c_ints) + len(c_pts_ineq)):
                        def parse_bound(b_str: str) -> float:
                            b = b_str.strip().lower()
                            if 'inf' in b or 'беск' in b or '∞' in b:
                                return -float('inf') if '-' in b else float('inf')
                            return float(b)

                        try:
                            u_parts = [('int', l, parse_bound(lv), parse_bound(rv), r) for l, lv, rv, r in u_ints] + \
                                      [('pt', float(pv)) for pv in u_pts_ineq]
                            c_parts = [('int', l, parse_bound(lv), parse_bound(rv), r) for l, lv, rv, r in c_ints] + \
                                      [('pt', float(pv)) for pv in c_pts_ineq]

                            matched_parts = set()
                            for up in u_parts:
                                found = False
                                for idx, cp in enumerate(c_parts):
                                    if idx in matched_parts:
                                        continue
                                    if up[0] == cp[0]:
                                        if up[0] == 'pt':
                                            if abs(up[1] - cp[1]) < 0.0001:
                                                matched_parts.add(idx)
                                                found = True
                                                break
                                        else:
                                            if up[1] == cp[1] and up[4] == cp[4]:
                                                lok = (up[2] == -float('inf') and cp[2] == -float('inf')) or abs(up[2] - cp[2]) < 0.0001
                                                rok = (up[3] == float('inf') and cp[3] == float('inf')) or abs(up[3] - cp[3]) < 0.0001
                                                if lok and rok:
                                                    matched_parts.add(idx)
                                                    found = True
                                                    break
                                if not found:
                                    break
                            if len(matched_parts) == len(c_parts) and len(c_parts) > 0:
                                return True
                        except ValueError:
                            pass
                    return False

                # 4. Multi-root equations (set of numbers in any order)
                # Do not apply numeric-only fallback to algebraic/exponent expressions!
                if ru is not None or rc is not None:
                    return False
                if re.search(r'[a-zа-яё^⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]', _alg_nc, re.I) or re.search(r'[a-zа-яё^⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]', c_str, re.I):
                    return False

                def extract_nums(s: str):
                    s_clean = s.replace('−', '-').replace(';', ' ')
                    s_clean = re.sub(r'[,]+', ' ', s_clean)
                    return re.findall(r'[-+]?\d+(?:\.\d+)?', s_clean)

                m_u = extract_nums(nu)
                m_c = extract_nums(nc)
                if m_u and m_c and len(m_u) == len(m_c) and len(m_u) >= 2:
                    try:
                        u_sorted = sorted([float(x) for x in m_u])
                        c_sorted = sorted([float(x) for x in m_c])
                        if all(abs(a - b) < 0.0001 for a, b in zip(u_sorted, c_sorted)):
                            return True
                    except ValueError:
                        pass

                return False

            is_correct = False
            if user_ans and (primary_ans or display_ans):
                is_correct = _answers_match(user_ans, primary_ans)
                if not is_correct and display_ans and display_ans != primary_ans:
                    is_correct = _answers_match(user_ans, display_ans)
                    if not is_correct and '(' in display_ans and ')' in display_ans:
                        inner_opt = display_ans[display_ans.find('(') + 1 : display_ans.rfind(')')].strip()
                        is_correct = _answers_match(user_ans, inner_opt)
                if not is_correct:
                    acc_list = t.get('acceptedAnswers') or t.get('accepted_answers') or []
                    if isinstance(acc_list, list):
                        for acc in acc_list:
                            if acc and _answers_match(user_ans, str(acc)):
                                is_correct = True
                                break

            is_bonus = _is_bonus_task(t)
            if is_correct:
                computed_score += 1
                if is_bonus:
                    bonus_correct += 1
                else:
                    mandatory_correct += 1

            record = {
                'answer': user_ans,
                'isCorrect': is_correct,
                'isBonus': is_bonus
            }
            # Key by index (string) and by task ID so all lookups succeed
            graded_answers[str(idx)] = record
            graded_answers[t_id] = record
            if t.get('taskId'):
                graded_answers[str(t.get('taskId'))] = record

        answers_json = json.dumps(graded_answers, ensure_ascii=False)
        target_status = 'checked' if hw_type == 'checkpoint' else 'submitted'
        checked_at_val = now_iso if hw_type == 'checkpoint' else None

        cursor = conn.cursor()
        with conn:
            cur_tx = conn.cursor()
            cur_tx.execute(
                """
                INSERT INTO homework_submissions (
                    homework_id, student_id, status, answers_json, score, max_score, submitted_at, checked_at, created_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(homework_id, student_id) DO UPDATE SET
                    status = excluded.status,
                    answers_json = excluded.answers_json,
                    score = excluded.score,
                    max_score = excluded.max_score,
                    submitted_at = excluded.submitted_at,
                    checked_at = COALESCE(excluded.checked_at, homework_submissions.checked_at)
                WHERE status = 'draft'
                """,
                (homework_id, student_id, target_status, answers_json, computed_score, total_points, now_iso, checked_at_val, now_iso)
            )
            if cur_tx.rowcount == 0:
                raise ValueError("Домашнее задание уже сдано или проверено и не может быть отправлено повторно.")

        result_payload = {
            'success': True,
            'status': target_status,
            'hwType': hw_type,
            'submittedAt': now_iso,
            'score': computed_score,
            'maxScore': total_points,
            'mandatoryCount': mandatory_count,
            'bonusCount': bonus_count,
            'mandatoryScore': mandatory_correct,
            'bonusScore': bonus_correct
        }
        if hw_type == 'checkpoint':
            result_payload.update(compute_checkpoint_metrics(computed_score, total_points, pass_threshold))
        return result_payload
    finally:
        conn.close()


def get_homework_submissions_for_teacher(
    homework_id: int,
    teacher_id: Optional[int] = None,
    owner_teacher_id: Optional[int] = None
) -> Dict[str, Any]:
    """Возвращает список всех учеников класса и их решения по конкретной домашке."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        if owner_teacher_id is not None:
            cursor.execute(
                """
                SELECT h.*, c.name as class_name
                FROM homeworks h
                JOIN classes c ON h.class_id = c.id
                WHERE h.id = ? AND h.teacher_id = ?
                """,
                (homework_id, owner_teacher_id)
            )
        else:
            cursor.execute(
                """
                SELECT h.*, c.name as class_name
                FROM homeworks h
                JOIN classes c ON h.class_id = c.id
                WHERE h.id = ?
                """,
                (homework_id,)
            )
        hw = cursor.fetchone()
        if not hw:
            return {}

        tasks = json.loads(hw['tasks_json']) if hw['tasks_json'] else []
        mandatory_count, bonus_count = _split_homework_tasks_counts(tasks)
        base_max_score = mandatory_count if mandatory_count > 0 else len(tasks)

        if hw['student_id'] is not None:
            cursor.execute(
                """
                SELECT u.id as student_id, u.username, u.display_name,
                       hs.id as submission_id, hs.status, hs.answers_json, hs.score, hs.max_score,
                       hs.teacher_feedback, hs.submitted_at, hs.checked_at
                FROM users u
                LEFT JOIN homework_submissions hs ON hs.homework_id = ? AND hs.student_id = u.id
                WHERE u.id = ?
                """,
                (homework_id, hw['student_id'])
            )
        else:
            cursor.execute(
                """
                SELECT u.id as student_id, u.username, u.display_name,
                       hs.id as submission_id, hs.status, hs.answers_json, hs.score, hs.max_score,
                       hs.teacher_feedback, hs.submitted_at, hs.checked_at
                FROM class_members cm
                JOIN users u ON cm.student_id = u.id
                LEFT JOIN homework_submissions hs ON hs.homework_id = ? AND hs.student_id = u.id
                WHERE cm.class_id = ?
                ORDER BY u.display_name ASC
                """,
                (homework_id, hw['class_id'])
            )

        hw_type = hw['hw_type'] if 'hw_type' in hw.keys() and hw['hw_type'] else 'homework'
        pass_threshold = hw['pass_threshold'] if 'pass_threshold' in hw.keys() else None
        if hw_type == 'checkpoint' and pass_threshold is None:
            pass_threshold = DEFAULT_CHECKPOINT_PASS_THRESHOLD

        aliases = get_teacher_student_aliases(teacher_id, conn=conn) if teacher_id is not None else {}
        submissions = []
        for r in cursor.fetchall():
            status = r['status'] or 'not_started'
            raw_answers = json.loads(r['answers_json']) if r['answers_json'] else {}
            eff_name = aliases.get(r['student_id']) or r['display_name']
            max_sc = r['max_score'] if r['max_score'] else base_max_score
            sc = r['score'] or 0
            sub_item = {
                'studentId': r['student_id'],
                'student_id': r['student_id'],
                'username': r['username'],
                'student_username': r['username'],
                'displayName': eff_name,
                'student_display_name': eff_name,
                'submissionId': r['submission_id'],
                'submission_id': r['submission_id'],
                'status': status,
                'score': sc,
                'maxScore': max_sc,
                'max_score': max_sc,
                'teacherFeedback': r['teacher_feedback'] or '',
                'teacher_feedback': r['teacher_feedback'] or '',
                'submittedAt': r['submitted_at'],
                'submitted_at': r['submitted_at'],
                'checkedAt': r['checked_at'],
                'checked_at': r['checked_at'],
                'answers': raw_answers
            }
            if hw_type == 'checkpoint' and status in ('checked', 'submitted'):
                sub_item.update(compute_checkpoint_metrics(sc, max_sc, pass_threshold))
            submissions.append(sub_item)

        return {
            'homework': {
                'id': hw['id'],
                'title': hw['title'],
                'className': hw['class_name'],
                'class_name': hw['class_name'],
                'subject': hw['subject'],
                'hwType': hw_type,
                'hw_type': hw_type,
                'passThreshold': pass_threshold,
                'pass_threshold': pass_threshold,
                'deadline': hw['deadline_at'],
                'deadlineAt': hw['deadline_at'],
                'deadline_at': hw['deadline_at'],
                'tasks': tasks,
                'tasksCount': len(tasks),
                'mandatoryCount': mandatory_count,
                'bonusCount': bonus_count
            },
            'submissions': submissions
        }
    finally:
        conn.close()


def parent_owns_student(parent_id: int, student_id: int) -> bool:
    """Проверяет, привязан ли ученик к данному родителю."""
    conn = get_db_connection()
    try:
        cur = conn.cursor()
        cur.execute(
            "SELECT 1 FROM parent_student_links WHERE parent_id = ? AND student_id = ? LIMIT 1",
            (int(parent_id), int(student_id))
        )
        return cur.fetchone() is not None
    finally:
        conn.close()


def get_submission_access_info(submission_id: int) -> Optional[Dict[str, Any]]:
    """Возвращает владельцев сдачи ДЗ (student_id, teacher_id, homework_id, attachments, manual_scores, status)."""
    conn = get_db_connection()
    try:
        cur = conn.cursor()
        cur.execute('''
            SELECT hs.id, hs.homework_id, hs.student_id, hs.status, hs.attachments_json, hs.manual_scores_json, h.teacher_id
            FROM homework_submissions hs
            JOIN homeworks h ON h.id = hs.homework_id
            WHERE hs.id = ?
        ''', (int(submission_id),))
        row = cur.fetchone()
        if not row:
            return None
        try:
            att = json.loads(row['attachments_json'] or '{}')
        except Exception:
            att = {}
        try:
            ms = json.loads(row['manual_scores_json'] or '{}')
        except Exception:
            ms = {}
        return {
            'id': row['id'],
            'homework_id': row['homework_id'],
            'student_id': row['student_id'],
            'teacher_id': row['teacher_id'],
            'status': row['status'],
            'attachments': att if isinstance(att, dict) else {},
            'manual_scores': ms if isinstance(ms, dict) else {}
        }
    finally:
        conn.close()


def get_or_create_submission_for_attachment(homework_id: int, student_id: int) -> Dict[str, Any]:
    """Гарантирует наличие записи homework_submissions (черновик) для прикрепления фото."""
    now_iso = datetime.now(timezone.utc).isoformat()
    conn = get_db_connection()
    try:
        with conn:
            cur = conn.cursor()
            cur.execute(
                "SELECT id, status, attachments_json, manual_scores_json FROM homework_submissions WHERE homework_id = ? AND student_id = ?",
                (int(homework_id), int(student_id))
            )
            row = cur.fetchone()
            if not row:
                cur.execute(
                    "INSERT INTO homework_submissions (homework_id, student_id, status, answers_json, attachments_json, manual_scores_json, created_at) VALUES (?, ?, 'draft', '{}', '{}', '{}', ?)",
                    (int(homework_id), int(student_id), now_iso)
                )
                sub_id = cur.lastrowid
                return {'id': sub_id, 'status': 'draft', 'attachments': {}, 'manual_scores': {}}
            try:
                att = json.loads(row['attachments_json'] or '{}')
            except Exception:
                att = {}
            try:
                ms = json.loads(row['manual_scores_json'] or '{}')
            except Exception:
                ms = {}
            return {
                'id': row['id'],
                'status': row['status'],
                'attachments': att if isinstance(att, dict) else {},
                'manual_scores': ms if isinstance(ms, dict) else {}
            }
    finally:
        conn.close()


def update_submission_attachments(submission_id: int, attachments: Dict[str, Any]) -> bool:
    conn = get_db_connection()
    try:
        with conn:
            cur = conn.cursor()
            cur.execute(
                "UPDATE homework_submissions SET attachments_json = ? WHERE id = ?",
                (json.dumps(attachments, ensure_ascii=False), int(submission_id))
            )
            return cur.rowcount > 0
    finally:
        conn.close()


def grade_submission(
    submission_id: Optional[int] = None,
    score: int = 0,
    teacher_feedback: str = '',
    homework_id: Optional[int] = None,
    student_id: Optional[int] = None,
    teacher_id: Optional[int] = None,
    manual_scores: Optional[Dict[str, Any]] = None
) -> bool:
    """Учитель выставляет итоговый балл (и опционально ручные оценки 0/1/2 по номерам) и оставляет отзыв."""
    now_iso = datetime.now(timezone.utc).isoformat()
    manual_json = json.dumps(manual_scores, ensure_ascii=False) if isinstance(manual_scores, dict) else None
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        with conn:
            cursor = conn.cursor()
            if submission_id and submission_id > 0:
                if teacher_id is not None:
                    cursor.execute(
                        """
                        SELECT 1 FROM homework_submissions hs
                        JOIN homeworks h ON hs.homework_id = h.id
                        WHERE hs.id = ? AND h.teacher_id = ?
                        """,
                        (submission_id, teacher_id)
                    )
                    if not cursor.fetchone():
                        return False
                if manual_json is not None:
                    cursor.execute(
                        """
                        UPDATE homework_submissions
                        SET score = ?, teacher_feedback = ?, manual_scores_json = ?, status = 'checked', checked_at = ?
                        WHERE id = ?
                        """,
                        (score, teacher_feedback.strip(), manual_json, now_iso, submission_id)
                    )
                else:
                    cursor.execute(
                        """
                        UPDATE homework_submissions
                        SET score = ?, teacher_feedback = ?, status = 'checked', checked_at = ?
                        WHERE id = ?
                        """,
                        (score, teacher_feedback.strip(), now_iso, submission_id)
                    )
                return cursor.rowcount > 0
            elif homework_id and student_id:
                if teacher_id is not None:
                    cursor.execute(
                        "SELECT 1 FROM homeworks WHERE id = ? AND teacher_id = ?",
                        (homework_id, teacher_id)
                    )
                    if not cursor.fetchone():
                        return False
                cursor.execute(
                    """
                    INSERT INTO homework_submissions (
                        homework_id, student_id, status, score, teacher_feedback, checked_at, created_at
                    )
                    VALUES (?, ?, 'checked', ?, ?, ?, ?)
                    ON CONFLICT(homework_id, student_id) DO UPDATE SET
                        score = excluded.score,
                        teacher_feedback = excluded.teacher_feedback,
                        status = 'checked',
                        checked_at = excluded.checked_at
                    """,
                    (homework_id, student_id, score, teacher_feedback.strip(), now_iso, now_iso)
                )
                return True
            return False
    finally:
        conn.close()


def save_homework_error_work(
    homework_id: int,
    student_id: int,
    task_index: int,
    details: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]:
    """Сохраняет результат отработки ошибки по конкретному номеру проверенного Д/З (не изменяя исходную оценку)."""
    now_iso = now_utc_iso()
    details = details if isinstance(details, dict) else {}

    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            "SELECT class_id, student_id, tasks_json FROM homeworks WHERE id = ? AND COALESCE(is_deleted, 0) = 0",
            (homework_id,)
        )
        hw_row = cursor.fetchone()
        if not hw_row or not _student_has_homework_access(cursor, hw_row, student_id):
            raise ValueError("Домашнее задание не найдено.")

        tasks = json.loads(hw_row['tasks_json']) if hw_row['tasks_json'] else []
        if not isinstance(task_index, int) or task_index < 0 or task_index >= len(tasks):
            raise ValueError("Некорректный номер задания.")

        cursor.execute(
            "SELECT id, status, answers_json, error_work_json FROM homework_submissions WHERE homework_id = ? AND student_id = ?",
            (homework_id, student_id)
        )
        sub_row = cursor.fetchone()
        if not sub_row or sub_row['status'] != 'checked':
            raise ValueError("Работа над ошибками доступна только после проверки задания.")

        raw_answers = json.loads(sub_row['answers_json']) if sub_row['answers_json'] else {}
        existing_ew: Dict[str, Any] = {}
        if 'error_work_json' in sub_row.keys() and sub_row['error_work_json']:
            try:
                parsed = json.loads(sub_row['error_work_json'])
                if isinstance(parsed, dict):
                    existing_ew = parsed
            except Exception:
                existing_ew = {}

        # Вычисляем список ошибочных обязательных/решённых номеров
        wrong_indices = set()
        for idx, t in enumerate(tasks):
            t_id = t.get('taskId') or t.get('id') or f"task_{idx + 1}"
            is_bonus = _is_bonus_task(t)
            raw_item = None
            for k in (str(idx), idx, t_id, f"task_{idx + 1}", t.get('taskId'), t.get('id')):
                if k is not None and k in raw_answers:
                    raw_item = raw_answers[k]
                    break
            student_ans = ''
            is_correct = False
            if isinstance(raw_item, dict):
                student_ans = str(raw_item.get('answer', '')).strip()
                is_correct = bool(raw_item.get('isCorrect'))
            elif raw_item is not None:
                student_ans = str(raw_item).strip()
            is_skipped_bonus = is_bonus and not is_correct and not student_ans
            if not is_correct and not is_skipped_bonus:
                wrong_indices.add(idx)

        if task_index not in wrong_indices:
            raise ValueError("Это задание уже решено верно и не требует работы над ошибками.")

        mode_raw = str(details.get('mode') or 'parallel').strip()[:32]
        error_tag_raw = str(details.get('errorTag') or details.get('error_tag') or '').strip()[:64]
        try:
            attempts_val = max(1, min(99, int(details.get('attempts') or 1)))
        except (ValueError, TypeError):
            attempts_val = 1
        try:
            hints_val = max(0, min(20, int(details.get('hintsUsed') or details.get('hints_used') or 0)))
        except (ValueError, TypeError):
            hints_val = 0

        existing_ew[str(task_index)] = {
            'status': 'done',
            'mode': mode_raw,
            'attempts': attempts_val,
            'hintsUsed': hints_val,
            'errorTag': error_tag_raw,
            'completedAt': now_iso
        }

        with conn:
            conn.execute(
                "UPDATE homework_submissions SET error_work_json = ? WHERE id = ?",
                (json.dumps(existing_ew, ensure_ascii=False), sub_row['id'])
            )

        resolved_count = sum(
            1 for idx in wrong_indices
            if isinstance(existing_ew.get(str(idx)), dict) and existing_ew[str(idx)].get('status') == 'done'
        )
        return {
            'success': True,
            'errorWork': existing_ew,
            'resolvedCount': resolved_count,
            'totalWrongCount': len(wrong_indices)
        }
    finally:
        conn.close()


def _normalize_lesson_homework_ids(
    homework_id: Optional[int] = None,
    homework_ids: Optional[List[Any]] = None
) -> List[int]:
    """Нормализует список ID домашних заданий, прикреплённых к уроку (без дубликатов, с сохранением порядка)."""
    raw_list: List[Any] = []
    if homework_ids is not None:
        raw_list = list(homework_ids)
    elif homework_id is not None:
        raw_list = [homework_id]

    result: List[int] = []
    seen = set()
    for item in raw_list:
        if item is None or item == '':
            continue
        try:
            val = int(item)
        except (TypeError, ValueError):
            continue
        if val > 0 and val not in seen:
            seen.add(val)
            result.append(val)
    return result


def _sync_lesson_homeworks(
    cursor: sqlite3.Cursor,
    lesson_id: int,
    homework_ids: List[int],
    now_iso: Optional[str] = None
) -> None:
    """Перезаписывает привязанные к уроку домашние задания в lesson_homeworks и обновляет lessons.homework_id."""
    ts = now_iso or datetime.now(timezone.utc).isoformat()
    cursor.execute("DELETE FROM lesson_homeworks WHERE lesson_id = ?", (lesson_id,))
    for idx, hw_id in enumerate(homework_ids):
        cursor.execute(
            """
            INSERT OR IGNORE INTO lesson_homeworks (lesson_id, homework_id, sort_order, created_at)
            VALUES (?, ?, ?, ?)
            """,
            (lesson_id, hw_id, idx, ts)
        )
    first_hw_id = homework_ids[0] if homework_ids else None
    cursor.execute("UPDATE lessons SET homework_id = ? WHERE id = ?", (first_hw_id, lesson_id))


def _get_lessons_homeworks_map(
    cursor: sqlite3.Cursor,
    lesson_ids: List[int],
    student_id: Optional[int] = None
) -> Dict[int, List[Dict[str, Any]]]:
    """Загружает все прикреплённые к урокам домашние задания (упорядоченные по sort_order)."""
    if not lesson_ids:
        return {}
    placeholders = ','.join('?' for _ in lesson_ids)
    if student_id is not None:
        cursor.execute(
            f"""
            SELECT lh.lesson_id, h.id, h.title, h.deadline_at, COALESCE(h.hw_type, 'homework') as hw_type,
                   hs.status as submission_status, hs.score as submission_score, hs.max_score as submission_max_score
            FROM lesson_homeworks lh
            JOIN homeworks h ON lh.homework_id = h.id
            LEFT JOIN homework_submissions hs ON h.id = hs.homework_id AND hs.student_id = ?
            WHERE lh.lesson_id IN ({placeholders})
              AND (h.is_deleted IS NULL OR h.is_deleted = 0)
            ORDER BY lh.sort_order ASC, lh.rowid ASC
            """,
            [student_id] + list(lesson_ids)
        )
    else:
        cursor.execute(
            f"""
            SELECT lh.lesson_id, h.id, h.title, h.deadline_at, COALESCE(h.hw_type, 'homework') as hw_type
            FROM lesson_homeworks lh
            JOIN homeworks h ON lh.homework_id = h.id
            WHERE lh.lesson_id IN ({placeholders})
              AND (h.is_deleted IS NULL OR h.is_deleted = 0)
            ORDER BY lh.sort_order ASC, lh.rowid ASC
            """,
            list(lesson_ids)
        )

    hw_map: Dict[int, List[Dict[str, Any]]] = {}
    for row in cursor.fetchall():
        lid = row['lesson_id']
        hw_item: Dict[str, Any] = {
            'id': row['id'],
            'title': row['title'],
            'deadline': row['deadline_at'],
            'deadline_at': row['deadline_at'],
            'hwType': row['hw_type'] or 'homework',
            'hw_type': row['hw_type'] or 'homework'
        }
        if student_id is not None:
            hw_item['submissionStatus'] = row['submission_status'] or 'not_started'
            hw_item['submissionScore'] = row['submission_score']
            hw_item['submissionMaxScore'] = row['submission_max_score']
        hw_map.setdefault(lid, []).append(hw_item)
    return hw_map


def create_lesson(
    teacher_id: int,
    class_id: int,
    title: str,
    scheduled_at: str,
    duration_min: int = 60,
    description: str = '',
    homework_id: Optional[int] = None,
    student_id: Optional[int] = None,
    homework_ids: Optional[List[Any]] = None,
    is_trial: bool = False
) -> Dict[str, Any]:
    """Создаёт урок в расписании (для всего класса или персонально для одного ученика)."""
    now_iso = datetime.now(timezone.utc).isoformat()
    title_clean = str(title).strip()
    if not title_clean:
        raise ValueError("Тема занятия не может быть пустой.")

    norm_hw_ids = _normalize_lesson_homework_ids(homework_id=homework_id, homework_ids=homework_ids)
    first_hw_id = norm_hw_ids[0] if norm_hw_ids else None
    is_trial_int = 1 if bool(is_trial) else 0

    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        with conn:
            cursor = conn.cursor()
            cursor.execute(
                """
                INSERT INTO lessons (teacher_id, class_id, title, description, scheduled_at, duration_min, homework_id, student_id, is_trial, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (teacher_id, class_id, title_clean, description.strip(), scheduled_at.strip(), duration_min, first_hw_id, student_id, is_trial_int, now_iso)
            )
            lesson_id = cursor.lastrowid
            if norm_hw_ids:
                _sync_lesson_homeworks(cursor, lesson_id, norm_hw_ids, now_iso=now_iso)
            hw_map = _get_lessons_homeworks_map(cursor, [lesson_id])
            attached_hws = hw_map.get(lesson_id, [])
            attached_ids = [h['id'] for h in attached_hws]
            return {
                'id': lesson_id,
                'teacherId': teacher_id,
                'classId': class_id,
                'title': title_clean,
                'scheduledAt': scheduled_at.strip(),
                'durationMin': duration_min,
                'homeworkId': attached_ids[0] if attached_ids else None,
                'homework_id': attached_ids[0] if attached_ids else None,
                'homeworkIds': attached_ids,
                'homework_ids': attached_ids,
                'homeworks': attached_hws,
                'studentId': student_id,
                'isTrial': bool(is_trial_int),
                'is_trial': bool(is_trial_int),
                'isPaid': False,
                'is_paid': False,
                'createdAt': now_iso
            }
    finally:
        conn.close()


def update_lesson(
    lesson_id: int,
    teacher_id: Optional[int] = None,
    class_id: Optional[int] = None,
    title: Optional[str] = None,
    scheduled_at: Optional[str] = None,
    duration_min: Optional[int] = None,
    description: Optional[str] = None,
    homework_id: Any = 'UNCHANGED',
    student_id: Any = 'UNCHANGED',
    homework_ids: Any = 'UNCHANGED',
    is_trial: Any = 'UNCHANGED'
) -> Optional[Dict[str, Any]]:
    """Обновляет существующее занятие в расписании."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        if teacher_id is not None:
            cursor.execute("SELECT * FROM lessons WHERE id = ? AND teacher_id = ?", (lesson_id, teacher_id))
        else:
            cursor.execute("SELECT * FROM lessons WHERE id = ?", (lesson_id,))
        current = cursor.fetchone()
        if not current:
            return None

        final_class_id = class_id if class_id is not None else current['class_id']
        final_title = str(title).strip() if (title is not None and str(title).strip()) else current['title']
        final_scheduled_at = str(scheduled_at).strip() if (scheduled_at is not None and str(scheduled_at).strip()) else current['scheduled_at']
        final_duration = int(duration_min) if duration_min is not None else current['duration_min']
        final_description = str(description).strip() if description is not None else (current['description'] or '')

        norm_hw_ids: Optional[List[int]] = None
        if homework_ids != 'UNCHANGED':
            norm_hw_ids = _normalize_lesson_homework_ids(homework_ids=homework_ids)
            final_homework_id = norm_hw_ids[0] if norm_hw_ids else None
        elif homework_id != 'UNCHANGED':
            norm_hw_ids = _normalize_lesson_homework_ids(homework_id=homework_id)
            final_homework_id = norm_hw_ids[0] if norm_hw_ids else None
        else:
            final_homework_id = current['homework_id']

        final_student_id = current['student_id'] if student_id == 'UNCHANGED' else student_id
        current_is_trial = 1 if ('is_trial' in current.keys() and current['is_trial']) else 0
        final_is_trial = current_is_trial if is_trial == 'UNCHANGED' else (1 if bool(is_trial) else 0)
        current_is_paid = 1 if ('is_paid' in current.keys() and current['is_paid']) else 0
        # Пробный урок бесплатный — сбрасываем отметку об оплате при переводе в пробный
        final_is_paid = 0 if final_is_trial else current_is_paid

        with conn:
            cursor.execute(
                """
                UPDATE lessons
                SET class_id = ?, title = ?, scheduled_at = ?, duration_min = ?,
                    description = ?, homework_id = ?, student_id = ?, is_trial = ?, is_paid = ?
                WHERE id = ?
                """,
                (final_class_id, final_title, final_scheduled_at, final_duration,
                 final_description, final_homework_id, final_student_id, final_is_trial, final_is_paid, lesson_id)
            )
            if norm_hw_ids is not None:
                _sync_lesson_homeworks(cursor, lesson_id, norm_hw_ids)

        cursor.execute(
            """
            SELECT l.*, c.name as class_name, h.title as homework_title, h.deadline_at as homework_deadline,
                   su.display_name as student_name, su.username as student_username
            FROM lessons l
            JOIN classes c ON l.class_id = c.id
            LEFT JOIN users su ON l.student_id = su.id
            LEFT JOIN homeworks h ON l.homework_id = h.id
            WHERE l.id = ?
            """,
            (lesson_id,)
        )
        r = cursor.fetchone()
        if not r:
            return None

        hw_map = _get_lessons_homeworks_map(cursor, [lesson_id])
        attached_hws = hw_map.get(lesson_id, [])
        attached_ids = [h['id'] for h in attached_hws]
        first_hw = attached_hws[0] if attached_hws else None

        is_comp = bool(r['is_completed']) if ('is_completed' in r.keys() and r['is_completed']) else False
        is_pd = bool(r['is_paid']) if ('is_paid' in r.keys() and r['is_paid']) else False
        is_tr = bool(r['is_trial']) if ('is_trial' in r.keys() and r['is_trial']) else False
        return {
            'id': r['id'],
            'classId': r['class_id'],
            'class_id': r['class_id'],
            'className': r['class_name'],
            'class_name': r['class_name'],
            'title': r['title'],
            'description': r['description'],
            'notes': r['description'],
            'scheduledAt': r['scheduled_at'],
            'scheduled_at': r['scheduled_at'],
            'starts_at': r['scheduled_at'],
            'durationMin': r['duration_min'],
            'duration_min': r['duration_min'],
            'homeworkId': first_hw['id'] if first_hw else r['homework_id'],
            'homework_id': first_hw['id'] if first_hw else r['homework_id'],
            'homeworkTitle': first_hw['title'] if first_hw else r['homework_title'],
            'homework_title': first_hw['title'] if first_hw else r['homework_title'],
            'homeworkDeadline': first_hw['deadline'] if first_hw else r['homework_deadline'],
            'homework_deadline': first_hw['deadline'] if first_hw else r['homework_deadline'],
            'homeworkIds': attached_ids,
            'homework_ids': attached_ids,
            'homeworks': attached_hws,
            'studentId': r['student_id'],
            'student_id': r['student_id'],
            'studentName': r['student_name'] or '',
            'student_name': r['student_name'] or '',
            'studentUsername': r['student_username'] or '',
            'student_username': r['student_username'] or '',
            'isCompleted': is_comp,
            'is_completed': is_comp,
            'isPaid': is_pd,
            'is_paid': is_pd,
            'isTrial': is_tr,
            'is_trial': is_tr,
            'createdAt': r['created_at'],
            'created_at': r['created_at']
        }
    finally:
        conn.close()


def delete_lesson(lesson_id: int, teacher_id: Optional[int] = None) -> bool:
    """Удаляет урок из расписания."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        with conn:
            cursor = conn.cursor()
            if teacher_id:
                cursor.execute("DELETE FROM lessons WHERE id = ? AND teacher_id = ?", (lesson_id, teacher_id))
            else:
                cursor.execute("DELETE FROM lessons WHERE id = ?", (lesson_id,))
            return cursor.rowcount > 0
    finally:
        conn.close()


def set_user_tz_offset(user_id: int, tz_offset_min: Any) -> Optional[int]:
    """Сохраняет часовой пояс пользователя в минутах к UTC (-720..840) или сбрасывает в NULL."""
    val: Optional[int] = None
    if tz_offset_min is not None and str(tz_offset_min).strip() != '':
        parsed = int(str(tz_offset_min).strip())
        if parsed < -720 or parsed > 840:
            raise ValueError('Некорректное смещение часового пояса.')
        val = parsed
    conn = get_db_connection()
    try:
        with conn:
            cursor = conn.cursor()
            cursor.execute(
                "UPDATE users SET tz_offset_min = ? WHERE id = ?",
                (val, int(user_id))
            )
        return val
    finally:
        conn.close()


def get_user_tz_offset(user_id: int) -> Optional[int]:
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("SELECT tz_offset_min FROM users WHERE id = ?", (int(user_id),))
        row = cursor.fetchone()
        if not row or row['tz_offset_min'] is None:
            return None
        return int(row['tz_offset_min'])
    finally:
        conn.close()


def get_teacher_lessons(teacher_id: int) -> List[Dict[str, Any]]:
    """
    Возвращает список всех уроков преподавателя со сведениями о классах, учениках и домашних заданиях,
    отсортированный по дате проведения в хронологическом порядке.
    """
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        aliases = get_teacher_student_aliases(teacher_id, conn=conn)
        cursor.execute("SELECT tz_offset_min FROM users WHERE id = ?", (teacher_id,))
        t_row = cursor.fetchone()
        teacher_tz = int(t_row['tz_offset_min']) if (t_row and t_row['tz_offset_min'] is not None) else None
        cursor.execute(
            """
            SELECT l.*, c.name as class_name, h.title as homework_title, h.deadline_at as homework_deadline,
                   su.display_name as student_name, su.username as student_username, su.tz_offset_min as student_tz_offset_min
            FROM lessons l
            JOIN classes c ON l.class_id = c.id
            LEFT JOIN users su ON l.student_id = su.id
            LEFT JOIN homeworks h ON l.homework_id = h.id
            WHERE l.teacher_id = ?
            ORDER BY l.scheduled_at ASC
            """,
            (teacher_id,)
        )
        rows = cursor.fetchall()
        lesson_ids = [r['id'] for r in rows]
        hw_map = _get_lessons_homeworks_map(cursor, lesson_ids)
        lessons = []
        for r in rows:
            eff_student_name = (aliases.get(r['student_id']) if r['student_id'] else None) or r['student_name'] or ''
            attached_hws = hw_map.get(r['id'], [])
            attached_ids = [h['id'] for h in attached_hws]
            first_hw = attached_hws[0] if attached_hws else None
            lessons.append({
                'id': r['id'],
                'classId': r['class_id'],
                'class_id': r['class_id'],
                'className': r['class_name'],
                'class_name': r['class_name'],
                'title': r['title'],
                'description': r['description'],
                'notes': r['description'],
                'scheduledAt': r['scheduled_at'],
                'scheduled_at': r['scheduled_at'],
                'starts_at': r['scheduled_at'],
                'durationMin': r['duration_min'],
                'duration_min': r['duration_min'],
                'studentTzOffsetMin': int(r['student_tz_offset_min']) if ('student_tz_offset_min' in r.keys() and r['student_tz_offset_min'] is not None) else None,
                'teacherTzOffsetMin': int(r['teacher_tz_offset_min']) if ('teacher_tz_offset_min' in r.keys() and r['teacher_tz_offset_min'] is not None) else None,
                'homeworkId': first_hw['id'] if first_hw else None,
                'homework_id': first_hw['id'] if first_hw else None,
                'homeworkTitle': first_hw['title'] if first_hw else None,
                'homework_title': first_hw['title'] if first_hw else None,
                'homeworkDeadline': first_hw['deadline'] if first_hw else None,
                'homework_deadline': first_hw['deadline'] if first_hw else None,
                'homeworkIds': attached_ids,
                'homework_ids': attached_ids,
                'homeworks': attached_hws,
                'isCompleted': bool(r['is_completed']) if ('is_completed' in r.keys() and r['is_completed']) else False,
                'is_completed': bool(r['is_completed']) if ('is_completed' in r.keys() and r['is_completed']) else False,
                'isPaid': bool(r['is_paid']) if ('is_paid' in r.keys() and r['is_paid']) else False,
                'is_paid': bool(r['is_paid']) if ('is_paid' in r.keys() and r['is_paid']) else False,
                'isTrial': bool(r['is_trial']) if ('is_trial' in r.keys() and r['is_trial']) else False,
                'is_trial': bool(r['is_trial']) if ('is_trial' in r.keys() and r['is_trial']) else False,
                'studentId': r['student_id'],
                'student_id': r['student_id'],
                'studentName': eff_student_name,
                'student_name': eff_student_name,
                'studentUsername': r['student_username'] or '',
                'student_username': r['student_username'] or '',
                'studentTzOffsetMin': int(r['student_tz_offset_min']) if ('student_tz_offset_min' in r.keys() and r['student_tz_offset_min'] is not None) else None,
                'teacherTzOffsetMin': teacher_tz,
                'createdAt': r['created_at'],
                'created_at': r['created_at']
            })
        return lessons
    finally:
        conn.close()


def get_month_schedule(
    user_id: int,
    role: str,
    year: int,
    month: int,
    tz_offset_minutes: Optional[int] = None
) -> Dict[str, Any]:
    """
    Возвращает расписание занятий и домашних заданий за указанный месяц.
    Для ученика — по всем его классам и персональным занятиям.
    Для учителя — по всем группам, которые он ведёт.
    """
    month_prefix = f"{year:04d}-{month:02d}"
    now_local_prefix = now_app_local(tz_offset_minutes).strftime('%Y-%m-%dT%H:%M')

    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        if role in ('teacher', 'admin'):
            cursor.execute(
                """
                SELECT l.*, c.name as class_name, h.title as homework_title, h.deadline_at as homework_deadline,
                       su.display_name as student_name, su.username as student_username,
                       su.tz_offset_min as student_tz_offset_min, tu.tz_offset_min as teacher_tz_offset_min
                FROM lessons l
                JOIN classes c ON l.class_id = c.id
                JOIN users tu ON l.teacher_id = tu.id
                LEFT JOIN users su ON l.student_id = su.id
                LEFT JOIN homeworks h ON l.homework_id = h.id
                WHERE l.teacher_id = ? AND l.scheduled_at LIKE ?
                ORDER BY l.scheduled_at ASC
                """,
                (user_id, f"{month_prefix}%")
            )
        else:
            cursor.execute(
                f"""
                SELECT l.*, c.name as class_name, u.display_name as teacher_name,
                       u.tz_offset_min as teacher_tz_offset_min,
                       su.display_name as student_name, su.tz_offset_min as student_tz_offset_min,
                       h.title as homework_title, h.deadline_at as homework_deadline,
                       hs.status as submission_status, hs.score as submission_score, hs.max_score as submission_max_score
                FROM lessons l
                JOIN classes c ON l.class_id = c.id
                JOIN users u ON l.teacher_id = u.id
                LEFT JOIN users su ON l.student_id = su.id
                LEFT JOIN homeworks h ON l.homework_id = h.id
                LEFT JOIN homework_submissions hs ON h.id = hs.homework_id AND hs.student_id = ?
                {STUDENT_LESSONS_JOIN_WHERE}
                  AND l.scheduled_at LIKE ?
                ORDER BY l.scheduled_at ASC
                """,
                (user_id, user_id, user_id, f"{month_prefix}%")
            )

        month_rows = cursor.fetchall()
        month_lesson_ids = [r['id'] for r in month_rows]
        hw_student_id = None if role in ('teacher', 'admin') else user_id
        month_hw_map = _get_lessons_homeworks_map(cursor, month_lesson_ids, student_id=hw_student_id)

        lessons = []
        for r in month_rows:
            attached_hws = month_hw_map.get(r['id'], [])
            attached_ids = [h['id'] for h in attached_hws]
            first_hw = attached_hws[0] if attached_hws else None
            item = {
                'id': r['id'],
                'classId': r['class_id'],
                'class_id': r['class_id'],
                'className': r['class_name'],
                'class_name': r['class_name'],
                'title': r['title'],
                'description': r['description'],
                'notes': r['description'],
                'scheduledAt': r['scheduled_at'],
                'scheduled_at': r['scheduled_at'],
                'starts_at': r['scheduled_at'],
                'durationMin': r['duration_min'],
                'duration_min': r['duration_min'],
                'studentTzOffsetMin': int(r['student_tz_offset_min']) if ('student_tz_offset_min' in r.keys() and r['student_tz_offset_min'] is not None) else None,
                'teacherTzOffsetMin': int(r['teacher_tz_offset_min']) if ('teacher_tz_offset_min' in r.keys() and r['teacher_tz_offset_min'] is not None) else None,
                'homeworkId': first_hw['id'] if first_hw else None,
                'homework_id': first_hw['id'] if first_hw else None,
                'homeworkTitle': first_hw['title'] if first_hw else None,
                'homework_title': first_hw['title'] if first_hw else None,
                'homeworkDeadline': first_hw['deadline'] if first_hw else None,
                'homework_deadline': first_hw['deadline'] if first_hw else None,
                'homeworkIds': attached_ids,
                'homework_ids': attached_ids,
                'homeworks': attached_hws,
                'isCompleted': bool(r['is_completed']) if ('is_completed' in r.keys() and r['is_completed']) else False,
                'is_completed': bool(r['is_completed']) if ('is_completed' in r.keys() and r['is_completed']) else False,
                'isPaid': bool(r['is_paid']) if ('is_paid' in r.keys() and r['is_paid']) else False,
                'is_paid': bool(r['is_paid']) if ('is_paid' in r.keys() and r['is_paid']) else False,
                'isTrial': bool(r['is_trial']) if ('is_trial' in r.keys() and r['is_trial']) else False,
                'is_trial': bool(r['is_trial']) if ('is_trial' in r.keys() and r['is_trial']) else False
            }
            if 'teacher_name' in r.keys():
                item['teacherName'] = r['teacher_name']
                item['teacher_name'] = r['teacher_name']
            if 'student_id' in r.keys():
                item['studentId'] = r['student_id']
                item['student_id'] = r['student_id']
            if 'student_name' in r.keys():
                item['studentName'] = r['student_name'] or ''
                item['student_name'] = r['student_name'] or ''
            if role == 'student':
                item['submissionStatus'] = (first_hw.get('submissionStatus') if first_hw else None) or (r['submission_status'] or ('not_started' if first_hw else None))
                item['submissionScore'] = first_hw.get('submissionScore') if first_hw else r['submission_score']
                item['submissionMaxScore'] = first_hw.get('submissionMaxScore') if first_hw else r['submission_max_score']
            lessons.append(item)

        # Homeworks with deadlines in this month for calendar dots
        hw_list = []
        if role in ('teacher', 'admin'):
            cursor.execute(
                """
                SELECT h.*, c.name as class_name
                FROM homeworks h
                JOIN classes c ON h.class_id = c.id
                WHERE h.teacher_id = ? AND (h.is_deleted IS NULL OR h.is_deleted = 0) AND h.deadline_at LIKE ?
                ORDER BY h.deadline_at ASC
                """,
                (user_id, f"{month_prefix}%")
            )
        else:
            cursor.execute(
                """
                SELECT h.*, c.name as class_name, hs.status as submission_status
                FROM homeworks h
                JOIN classes c ON h.class_id = c.id
                JOIN class_members cm ON c.id = cm.class_id
                LEFT JOIN homework_submissions hs ON h.id = hs.homework_id AND hs.student_id = ?
                WHERE cm.student_id = ? AND (h.student_id IS NULL OR h.student_id = ?) AND (h.is_deleted IS NULL OR h.is_deleted = 0) AND h.deadline_at LIKE ?
                ORDER BY h.deadline_at ASC
                """,
                (user_id, user_id, user_id, f"{month_prefix}%")
            )
        for hr in cursor.fetchall():
            hw_list.append({
                'id': hr['id'],
                'title': hr['title'],
                'subject': hr['subject'],
                'deadline': hr['deadline_at'],
                'deadline_at': hr['deadline_at'],
                'className': hr['class_name'],
                'class_name': hr['class_name']
            })

        # Fetch closest upcoming lesson across any month from now onwards
        upcoming_lesson = None
        if role in ('teacher', 'admin'):
            cursor.execute(
                """
                SELECT l.*, c.name as class_name, h.title as homework_title, h.deadline_at as homework_deadline,
                       su.display_name as student_name
                FROM lessons l
                JOIN classes c ON l.class_id = c.id
                LEFT JOIN users su ON l.student_id = su.id
                LEFT JOIN homeworks h ON l.homework_id = h.id
                WHERE l.teacher_id = ? AND l.scheduled_at >= ?
                ORDER BY l.scheduled_at ASC
                LIMIT 1
                """,
                (user_id, now_local_prefix)
            )
        else:
            cursor.execute(
                f"""
                SELECT l.*, c.name as class_name, u.display_name as teacher_name,
                       su.display_name as student_name,
                       h.title as homework_title, h.deadline_at as homework_deadline
                FROM lessons l
                JOIN classes c ON l.class_id = c.id
                JOIN users u ON l.teacher_id = u.id
                LEFT JOIN users su ON l.student_id = su.id
                LEFT JOIN homeworks h ON l.homework_id = h.id
                {STUDENT_LESSONS_JOIN_WHERE}
                  AND l.scheduled_at >= ?
                ORDER BY l.scheduled_at ASC
                LIMIT 1
                """,
                (user_id, user_id, now_local_prefix)
            )
        row_up = cursor.fetchone()
        if row_up:
            up_hw_map = _get_lessons_homeworks_map(cursor, [row_up['id']], student_id=hw_student_id)
            up_hws = up_hw_map.get(row_up['id'], [])
            up_ids = [h['id'] for h in up_hws]
            up_first = up_hws[0] if up_hws else None
            upcoming_lesson = {
                'id': row_up['id'],
                'classId': row_up['class_id'],
                'class_id': row_up['class_id'],
                'className': row_up['class_name'],
                'class_name': row_up['class_name'],
                'title': row_up['title'],
                'description': row_up['description'],
                'notes': row_up['description'],
                'scheduledAt': row_up['scheduled_at'],
                'scheduled_at': row_up['scheduled_at'],
                'starts_at': row_up['scheduled_at'],
                'durationMin': row_up['duration_min'],
                'duration_min': row_up['duration_min'],
                'homeworkId': up_first['id'] if up_first else None,
                'homework_id': up_first['id'] if up_first else None,
                'homeworkTitle': up_first['title'] if up_first else None,
                'homework_title': up_first['title'] if up_first else None,
                'homeworkDeadline': up_first['deadline'] if up_first else None,
                'homework_deadline': up_first['deadline'] if up_first else None,
                'homeworkIds': up_ids,
                'homework_ids': up_ids,
                'homeworks': up_hws,
                'teacherName': row_up['teacher_name'] if 'teacher_name' in row_up.keys() else '',
                'teacher_name': row_up['teacher_name'] if 'teacher_name' in row_up.keys() else '',
                'studentId': row_up['student_id'] if 'student_id' in row_up.keys() else None,
                'student_id': row_up['student_id'] if 'student_id' in row_up.keys() else None,
                'studentName': row_up['student_name'] if ('student_name' in row_up.keys() and row_up['student_name']) else '',
                'student_name': row_up['student_name'] if ('student_name' in row_up.keys() and row_up['student_name']) else '',
                'isPaid': bool(row_up['is_paid']) if ('is_paid' in row_up.keys() and row_up['is_paid']) else False,
                'is_paid': bool(row_up['is_paid']) if ('is_paid' in row_up.keys() and row_up['is_paid']) else False,
                'isTrial': bool(row_up['is_trial']) if ('is_trial' in row_up.keys() and row_up['is_trial']) else False,
                'is_trial': bool(row_up['is_trial']) if ('is_trial' in row_up.keys() and row_up['is_trial']) else False
            }

        billing_data = None
        if role not in ('teacher', 'admin'):
            billing_data = get_student_billing(user_id, conn=conn, tz_offset_minutes=tz_offset_minutes)

        return {
            'year': year,
            'month': month,
            'lessons': lessons,
            'homeworks': hw_list,
            'upcomingLesson': upcoming_lesson,
            'role': role,
            'billing': billing_data
        }
    finally:
        conn.close()


# ============================================================================
# ФУНКЦИИ: МЕТОДИЧЕСКИЙ ПЛАН И УЧЁТ ПРОВЕДЁННЫХ ЗАНЯТИЙ
# ============================================================================

def toggle_lesson_completed(lesson_id: int, teacher_id: Optional[int] = None, is_completed: Optional[bool] = None) -> bool:
    """Переключение или установка статуса проведённого занятия в расписании."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        with conn:
            cursor = conn.cursor()
            if is_completed is None:
                if teacher_id:
                    cursor.execute("UPDATE lessons SET is_completed = CASE WHEN is_completed = 1 THEN 0 ELSE 1 END WHERE id = ? AND teacher_id = ?", (lesson_id, teacher_id))
                else:
                    cursor.execute("UPDATE lessons SET is_completed = CASE WHEN is_completed = 1 THEN 0 ELSE 1 END WHERE id = ?", (lesson_id,))
            else:
                val = 1 if is_completed else 0
                if teacher_id:
                    cursor.execute("UPDATE lessons SET is_completed = ? WHERE id = ? AND teacher_id = ?", (val, lesson_id, teacher_id))
                else:
                    cursor.execute("UPDATE lessons SET is_completed = ? WHERE id = ?", (val, lesson_id))
            return cursor.rowcount > 0
    finally:
        conn.close()


def toggle_lesson_paid(lesson_id: int, teacher_id: Optional[int] = None, is_paid: Optional[bool] = None) -> bool:
    """
    Переключение или установка статуса оплаты занятия в расписании.
    Синхронизирует ручной счётчик paid_lessons в student_billing для затронутых учеников.
    """
    conn = get_db_connection()
    now_ts = now_utc_iso()
    try:
        cursor = conn.cursor()
        with conn:
            cursor = conn.cursor()
            if teacher_id:
                cursor.execute(
                    "SELECT id, class_id, student_id, is_paid, COALESCE(is_trial, 0) AS is_trial FROM lessons WHERE id = ? AND teacher_id = ?",
                    (lesson_id, teacher_id)
                )
            else:
                cursor.execute(
                    "SELECT id, class_id, student_id, is_paid, COALESCE(is_trial, 0) AS is_trial FROM lessons WHERE id = ?",
                    (lesson_id,)
                )
            row = cursor.fetchone()
            if not row:
                return False

            if bool(row['is_trial']):
                raise ValueError('Пробный урок является бесплатным — отметка об оплате не требуется.')

            old_paid = 1 if row['is_paid'] else 0
            new_paid = (1 if is_paid else 0) if is_paid is not None else (0 if old_paid else 1)
            if new_paid != old_paid:
                cursor.execute("UPDATE lessons SET is_paid = ? WHERE id = ?", (new_paid, lesson_id))
                delta = 1 if new_paid == 1 else -1

                if row['student_id'] is not None:
                    affected_students = [row['student_id']]
                else:
                    cursor.execute("SELECT student_id FROM class_members WHERE class_id = ?", (row['class_id'],))
                    affected_students = [r['student_id'] for r in cursor.fetchall()]

                for sid in affected_students:
                    cursor.execute(
                        "SELECT paid_lessons, is_manual_paid FROM student_billing WHERE student_id = ?",
                        (sid,)
                    )
                    sb = cursor.fetchone()
                    if sb and sb['is_manual_paid']:
                        new_manual_paid = max(0, int(sb['paid_lessons'] or 0) + delta)
                        cursor.execute(
                            f"""
                            SELECT l.is_paid, COALESCE(l.is_trial, 0) AS is_trial
                            FROM lessons l
                            {STUDENT_LESSONS_JOIN_WHERE}
                            """,
                            (sid, sid)
                        )
                        sched_paid = sum(1 for lr in cursor.fetchall() if not bool(lr['is_trial']) and bool(lr['is_paid']))
                        new_is_manual = 0 if new_manual_paid == sched_paid else 1
                        cursor.execute(
                            """
                            UPDATE student_billing
                            SET paid_lessons = ?, is_manual_paid = ?, updated_at = ?
                            WHERE student_id = ?
                            """,
                            (new_manual_paid, new_is_manual, now_ts, sid)
                        )
            return True
    finally:
        conn.close()


# ============================================================================
# ФУНКЦИИ: ПОСТОЯННОЕ (ШАБЛОННОЕ) РАСПИСАНИЕ УЧЕНИКА И АВТОВСТАВКА
# ============================================================================

ACADEMIC_MONTHS_ORDER = [
    'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
    'Январь', 'Февраль', 'Март', 'Апрель', 'Май',
    'Июнь', 'Июль', 'Август'
]


def _normalize_recurring_slots(slots_raw: Any) -> List[Dict[str, Any]]:
    """Валидирует и сортирует слоты постоянного расписания [{'weekday': 0..6, 'time': 'HH:MM'}]."""
    if not isinstance(slots_raw, list):
        return []
    seen = set()
    normalized = []
    for item in slots_raw:
        if not isinstance(item, dict):
            continue
        try:
            wd = int(item.get('weekday'))
        except (ValueError, TypeError):
            continue
        if wd < 0 or wd > 6:
            continue
        t_str = str(item.get('time') or '').strip()
        m = re.match(r'^(\d{1,2}):(\d{2})$', t_str)
        if not m:
            continue
        hh, mm = int(m.group(1)), int(m.group(2))
        if hh < 0 or hh > 23 or mm < 0 or mm > 59:
            continue
        clean_time = f"{hh:02d}:{mm:02d}"
        key = (wd, clean_time)
        if key in seen:
            continue
        seen.add(key)
        normalized.append({'weekday': wd, 'time': clean_time})
    normalized.sort(key=lambda s: (s['weekday'], s['time']))
    return normalized


def get_student_recurring_schedule(
    teacher_id: Optional[int],
    student_id: int,
    conn: Optional[sqlite3.Connection] = None
) -> Optional[Dict[str, Any]]:
    """Возвращает сохранённое постоянное расписание ученика для указанного учителя."""
    if teacher_id is None:
        return None
    own_conn = conn is None
    if own_conn:
        conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            """
            SELECT teacher_id, student_id, class_id, slots_json, duration_min, updated_at
            FROM student_recurring_schedules
            WHERE teacher_id = ? AND student_id = ?
            """,
            (teacher_id, student_id)
        )
        row = cursor.fetchone()
        if not row:
            return None
        try:
            slots = _normalize_recurring_slots(json.loads(row['slots_json'] or '[]'))
        except Exception:
            slots = []
        return {
            'teacherId': row['teacher_id'],
            'studentId': row['student_id'],
            'classId': row['class_id'],
            'slots': slots,
            'durationMin': int(row['duration_min'] or 60),
            'updatedAt': row['updated_at']
        }
    finally:
        if own_conn:
            conn.close()


def save_student_recurring_schedule(
    teacher_id: int,
    student_id: int,
    slots_raw: Any,
    class_id: Optional[int] = None,
    duration_min: int = 60
) -> Dict[str, Any]:
    """Сохраняет или очищает постоянное расписание ученика для конкретного учителя."""
    slots = _normalize_recurring_slots(slots_raw)
    try:
        clean_duration = max(15, min(240, int(duration_min or 60)))
    except (ValueError, TypeError):
        clean_duration = 60

    clean_class_id: Optional[int] = None
    if class_id is not None and str(class_id).strip() != '':
        try:
            clean_class_id = int(class_id)
        except (ValueError, TypeError):
            clean_class_id = None

    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("SELECT id FROM users WHERE id = ?", (student_id,))
        if not cursor.fetchone():
            raise ValueError("Ученик не найден.")

        if clean_class_id is not None:
            cursor.execute("SELECT id FROM classes WHERE id = ? AND teacher_id = ?", (clean_class_id, teacher_id))
            if not cursor.fetchone():
                clean_class_id = None

        now_iso = datetime.now(timezone.utc).isoformat()
        with conn:
            if not slots:
                conn.execute(
                    "DELETE FROM student_recurring_schedules WHERE teacher_id = ? AND student_id = ?",
                    (teacher_id, student_id)
                )
            else:
                conn.execute(
                    """
                    INSERT INTO student_recurring_schedules (teacher_id, student_id, class_id, slots_json, duration_min, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?)
                    ON CONFLICT(teacher_id, student_id) DO UPDATE SET
                        class_id = excluded.class_id,
                        slots_json = excluded.slots_json,
                        duration_min = excluded.duration_min,
                        updated_at = excluded.updated_at
                    """,
                    (teacher_id, student_id, clean_class_id, json.dumps(slots, ensure_ascii=False), clean_duration, now_iso)
                )
        return {
            'teacherId': teacher_id,
            'studentId': student_id,
            'classId': clean_class_id,
            'slots': slots,
            'durationMin': clean_duration,
            'updatedAt': now_iso
        }
    finally:
        conn.close()


def get_teacher_recurring_schedules(teacher_id: int) -> List[Dict[str, Any]]:
    """Возвращает список всех учеников учителя, у которых задано постоянное расписание."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        aliases = get_teacher_student_aliases(teacher_id, conn=conn)
        cursor.execute(
            """
            SELECT srs.teacher_id, srs.student_id, srs.class_id, srs.slots_json, srs.duration_min, srs.updated_at,
                   u.username, u.display_name,
                   (
                       SELECT cm.class_id
                       FROM class_members cm
                       JOIN classes c ON cm.class_id = c.id
                       WHERE cm.student_id = srs.student_id AND c.teacher_id = srs.teacher_id
                       ORDER BY cm.joined_at ASC
                       LIMIT 1
                   ) AS enrolled_class_id
            FROM student_recurring_schedules srs
            JOIN users u ON srs.student_id = u.id
            WHERE srs.teacher_id = ?
            ORDER BY u.display_name ASC
            """,
            (teacher_id,)
        )
        result = []
        for row in cursor.fetchall():
            try:
                slots = _normalize_recurring_slots(json.loads(row['slots_json'] or '[]'))
            except Exception:
                slots = []
            if not slots:
                continue
            sid = row['student_id']
            eff_name = aliases.get(sid) or row['display_name'] or row['username']
            avail_topics = get_available_topics_from_methodical_plan(teacher_id, sid, conn=conn)
            result.append({
                'teacherId': row['teacher_id'],
                'studentId': sid,
                'studentName': eff_name,
                'username': row['username'],
                'classId': row['class_id'] or row['enrolled_class_id'],
                'slots': slots,
                'durationMin': int(row['duration_min'] or 60),
                'availableTopicsCount': len(avail_topics),
                'updatedAt': row['updated_at']
            })
        result.sort(key=lambda item: (item['studentName'] or '').lower())
        return result
    finally:
        conn.close()


def get_available_topics_from_methodical_plan(
    teacher_id: int,
    student_id: int,
    conn: Optional[sqlite3.Connection] = None,
    tz_offset_minutes: Optional[int] = None
) -> List[str]:
    """
    Собирает список неиспользованных тем уроков из методического плана ученика.
    В первую очередь берутся непроведённые уроки из поурочного плана по месяцам (monthlyLessons),
    если в плане нет ни одного заполненного урока по месяцам — используются темы разделов (topics).
    Учитываются уже запланированные в расписании уроки для этого ученика, чтобы темы не дублировались.
    """
    own_conn = conn is None
    if own_conn:
        conn = get_db_connection()
    try:
        cursor = conn.cursor()
        # Сначала ищем план с явной привязкой к student_id, затем по имени
        cursor.execute(
            """
            SELECT * FROM methodical_plans
            WHERE teacher_id = ? AND student_id = ?
            ORDER BY updated_at DESC, id DESC
            LIMIT 1
            """,
            (teacher_id, student_id)
        )
        plan_row = cursor.fetchone()
        if not plan_row:
            cur_user = cursor.execute("SELECT display_name, username FROM users WHERE id = ?", (student_id,)).fetchone()
            alias_name = get_teacher_student_alias(teacher_id, student_id, conn=conn)
            candidate_names = []
            for n in [alias_name, cur_user['display_name'] if cur_user else None, cur_user['username'] if cur_user else None]:
                if n and n.strip():
                    candidate_names.append(n.strip().lower())
            if candidate_names:
                cursor.execute(
                    """
                    SELECT * FROM methodical_plans
                    WHERE teacher_id = ? AND student_id IS NULL
                    ORDER BY updated_at DESC, id DESC
                    """,
                    (teacher_id,)
                )
                for r in cursor.fetchall():
                    pname = (r['student_name'] or '').strip().lower()
                    if pname and any(cn == pname or cn in pname or pname in cn for cn in candidate_names):
                        plan_row = r
                        break

        if not plan_row:
            return []

        plan = format_methodical_plan_row(plan_row)
        sync_methodical_plan_with_schedule(plan, cursor, tz_offset_minutes=tz_offset_minutes)
        monthly_lessons = plan.get('monthlyLessons') or {}
        monthly_counts = plan.get('monthlyCounts') or {}

        conducted_titles: List[str] = []
        unconducted_titles: List[str] = []

        # Проходим по месяцам учебного года в хронологическом порядке
        ordered_months = list(ACADEMIC_MONTHS_ORDER) + [m for m in monthly_lessons.keys() if m not in ACADEMIC_MONTHS_ORDER]
        for month in ordered_months:
            lessons_list = monthly_lessons.get(month)
            if not isinstance(lessons_list, list):
                continue
            month_limit = None
            if month in monthly_counts:
                try:
                    month_limit = int(monthly_counts[month] or 0)
                except (ValueError, TypeError):
                    month_limit = None
            for idx, item in enumerate(lessons_list):
                if month_limit is not None and idx >= month_limit:
                    break
                if not isinstance(item, dict):
                    continue
                title = str(item.get('title') or '').strip()
                if not title:
                    continue
                if item.get('isConducted'):
                    conducted_titles.append(title)
                else:
                    unconducted_titles.append(title)

        # Если поурочный список по месяцам совсем не заполнен (нет ни проведённых, ни непроведённых тем),
        # используем список тем/разделов курса
        if not conducted_titles and not unconducted_titles:
            for top in (plan.get('topics') or []):
                if isinstance(top, dict):
                    t_title = str(top.get('title') or '').strip()
                    if t_title:
                        unconducted_titles.append(t_title)

        if not unconducted_titles:
            return []

        # Вычитаем уже запланированные уроки (не учтённые как проведённые в метод. плане)
        cursor.execute(
            """
            SELECT title FROM lessons
            WHERE teacher_id = ? AND student_id = ?
            ORDER BY scheduled_at ASC, id ASC
            """,
            (teacher_id, student_id)
        )
        existing_titles = [str(r['title'] or '').strip() for r in cursor.fetchall() if str(r['title'] or '').strip()]
        unaccounted_existing = Counter(existing_titles) - Counter(conducted_titles)

        available: List[str] = []
        for title in unconducted_titles:
            if unaccounted_existing.get(title, 0) > 0:
                unaccounted_existing[title] -= 1
                continue
            available.append(title)
        return available
    finally:
        if own_conn:
            conn.close()


def _compute_template_dates(start_date: date, period: str) -> Tuple[date, date]:
    """Вычисляет диапазон дат [start_date, end_date] для периода 'week' или 'month'."""
    if period == 'week':
        return start_date, start_date + timedelta(days=6)
    if period == 'month':
        next_month = start_date.month + 1
        next_year = start_date.year
        if next_month > 12:
            next_month = 1
            next_year += 1
        max_day = calendar.monthrange(next_year, next_month)[1]
        next_month_date = date(next_year, next_month, min(start_date.day, max_day))
        return start_date, next_month_date - timedelta(days=1)
    raise ValueError("Укажите период: неделя или месяц.")


def apply_student_recurring_schedule(
    teacher_id: int,
    student_id: int,
    period: str,
    start_date_str: str,
    class_id: Optional[int] = None
) -> Dict[str, Any]:
    """
    Вставляет занятия по постоянному шаблону ученика на неделю или на месяц,
    подтягивая названия тем из методического плана ученика.
    """
    period_clean = (period or '').strip().lower()
    if period_clean not in ('week', 'month'):
        raise ValueError("Выберите период вставки: на неделю или на месяц.")

    try:
        start_d = datetime.strptime((start_date_str or '').strip()[:10], '%Y-%m-%d').date()
    except ValueError:
        raise ValueError("Некорректная дата начала периода.")

    start_d, end_d = _compute_template_dates(start_d, period_clean)

    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        schedule = get_student_recurring_schedule(teacher_id, student_id, conn=conn)
        if not schedule or not schedule.get('slots'):
            raise ValueError("Для этого ученика не задано постоянное расписание.")

        # Определяем класс для уроков
        resolved_class_id: Optional[int] = None
        for cand_cid in [class_id, schedule.get('classId')]:
            if cand_cid is not None:
                try:
                    cid_int = int(cand_cid)
                    cursor.execute("SELECT id FROM classes WHERE id = ? AND teacher_id = ?", (cid_int, teacher_id))
                    if cursor.fetchone():
                        resolved_class_id = cid_int
                        break
                except (ValueError, TypeError):
                    pass

        if resolved_class_id is None:
            cursor.execute(
                """
                SELECT cm.class_id
                FROM class_members cm
                JOIN classes c ON cm.class_id = c.id
                WHERE cm.student_id = ? AND c.teacher_id = ?
                ORDER BY cm.joined_at ASC
                LIMIT 1
                """,
                (student_id, teacher_id)
            )
            cm_row = cursor.fetchone()
            if cm_row:
                resolved_class_id = cm_row['class_id']

        if resolved_class_id is None:
            cursor.execute("SELECT id FROM classes WHERE teacher_id = ? ORDER BY id ASC LIMIT 1", (teacher_id,))
            any_cls = cursor.fetchone()
            if any_cls:
                resolved_class_id = any_cls['id']

        if resolved_class_id is None:
            raise ValueError("Сначала создайте учебный класс во вкладке «Мои классы».")

        # Собираем слоты по дням в выбранном диапазоне
        slots_by_weekday: Dict[int, List[str]] = {}
        for slot in schedule['slots']:
            slots_by_weekday.setdefault(slot['weekday'], []).append(slot['time'])

        candidate_datetimes: List[str] = []
        cur_d = start_d
        while cur_d <= end_d:
            times = slots_by_weekday.get(cur_d.weekday(), [])
            for t_str in sorted(times):
                candidate_datetimes.append(f"{cur_d.isoformat()}T{t_str}")
            cur_d += timedelta(days=1)

        if not candidate_datetimes:
            raise ValueError("В выбранном периоде нет дней по шаблону ученика.")

        # Исключаем уже существующие занятия в те же даты и время
        cursor.execute(
            "SELECT scheduled_at FROM lessons WHERE teacher_id = ? AND student_id = ?",
            (teacher_id, student_id)
        )
        existing_dt_prefixes = {str(r['scheduled_at'] or '').strip()[:16] for r in cursor.fetchall()}
        slots_to_create = [dt for dt in candidate_datetimes if dt[:16] not in existing_dt_prefixes]

        if not slots_to_create:
            raise ValueError("Все занятия на выбранный период уже есть в расписании.")

        available_topics = get_available_topics_from_methodical_plan(teacher_id, student_id, conn=conn)
        if len(available_topics) < len(slots_to_create):
            raise ValueError("Сначала заполните методический план!")

        now_iso = datetime.now(timezone.utc).isoformat()
        duration_min = int(schedule.get('durationMin') or 60)
        created_lessons = []
        with conn:
            for idx, dt_str in enumerate(slots_to_create):
                topic_title = available_topics[idx]
                cursor.execute(
                    """
                    INSERT INTO lessons (teacher_id, class_id, title, description, scheduled_at, duration_min, homework_id, student_id, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?)
                    """,
                    (teacher_id, resolved_class_id, topic_title, '', dt_str, duration_min, student_id, now_iso)
                )
                created_lessons.append({
                    'id': cursor.lastrowid,
                    'classId': resolved_class_id,
                    'studentId': student_id,
                    'title': topic_title,
                    'scheduledAt': dt_str,
                    'durationMin': duration_min
                })

        return {
            'createdCount': len(created_lessons),
            'lessons': created_lessons,
            'startDate': start_d.isoformat(),
            'endDate': end_d.isoformat(),
            'remainingTopics': len(available_topics) - len(created_lessons)
        }
    finally:
        conn.close()


def _parse_lesson_dt_parts(raw: Any) -> Tuple[datetime, str, str]:
    """Парсит строку scheduled_at ('YYYY-MM-DDTHH:MM...') в (datetime, 'YYYY-MM-DD', 'HH:MM')."""
    s = str(raw or '').strip()
    date_part = s[:10]
    time_part = '12:00'
    if 'T' in s and len(s) >= 16:
        time_part = s[11:16]
    elif ' ' in s and len(s) >= 16:
        time_part = s[11:16]
    try:
        dt = datetime.strptime(f"{date_part}T{time_part}", '%Y-%m-%dT%H:%M')
    except ValueError:
        try:
            dt = datetime.strptime(date_part, '%Y-%m-%d')
            time_part = '12:00'
        except ValueError:
            dt = datetime.min
    return dt, dt.date().isoformat(), time_part


def shift_student_lessons(
    teacher_id: int,
    student_id: int,
    start_lesson_id: int,
) -> Dict[str, Any]:
    """
    Сдвигает расписание ученика вперёд начиная с выбранного урока:
    урок i переносится на время урока i+1, а последний урок переносится
    либо на следующий подходящий день по постоянному расписанию ученика,
    либо (если постоянное расписание не задано) на следующий день.
    """
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            """
            SELECT id, title, scheduled_at
            FROM lessons
            WHERE teacher_id = ? AND student_id = ?
            """,
            (teacher_id, student_id),
        )
        rows = cursor.fetchall()
        if not rows:
            raise ValueError("У выбранного ученика нет индивидуальных уроков в расписании.")

        parsed = []
        for r in rows:
            dt, d_iso, t_hm = _parse_lesson_dt_parts(r['scheduled_at'])
            parsed.append({
                'id': r['id'],
                'title': r['title'],
                'scheduled_at': r['scheduled_at'],
                'dt': dt,
                'date_iso': d_iso,
                'time_hm': t_hm,
            })

        parsed.sort(key=lambda item: (item['dt'], item['id']))

        start_idx = next((i for i, item in enumerate(parsed) if item['id'] == start_lesson_id), None)
        if start_idx is None:
            raise ValueError("Выбранный урок не найден в расписании ученика.")

        chain = parsed[start_idx:]
        rec = get_student_recurring_schedule(teacher_id, student_id, conn=conn)
        has_recurring = bool(rec and rec.get('slots'))

        new_datetimes: List[str] = []
        for i in range(len(chain) - 1):
            new_datetimes.append(chain[i + 1]['scheduled_at'])

        last = chain[-1]
        last_date = last['dt'].date()
        last_time = last['time_hm']
        next_dt_str = f"{(last_date + timedelta(days=1)).isoformat()}T{last_time}"

        if has_recurring:
            slots_by_wd: Dict[int, List[str]] = {}
            for slot in rec['slots']:
                slots_by_wd.setdefault(int(slot['weekday']), []).append(str(slot['time']))
            for day_offset in range(1, 22):
                cand_d = last_date + timedelta(days=day_offset)
                times = sorted(slots_by_wd.get(cand_d.weekday(), []))
                if times:
                    next_dt_str = f"{cand_d.isoformat()}T{times[0]}"
                    break

        new_datetimes.append(next_dt_str)

        changes = []
        with conn:
            for item, new_dt in zip(chain, new_datetimes):
                cursor.execute(
                    "UPDATE lessons SET scheduled_at = ? WHERE id = ? AND teacher_id = ?",
                    (new_dt, item['id'], teacher_id),
                )
                changes.append({
                    'lessonId': item['id'],
                    'title': item['title'],
                    'from': item['scheduled_at'],
                    'to': new_dt,
                })

        return {
            'shiftedCount': len(changes),
            'hasRecurringSchedule': has_recurring,
            'changes': changes,
        }
    finally:
        conn.close()


def format_methodical_plan_row(r: Any) -> Dict[str, Any]:
    """Вспомогательная функция парсинга строки методического плана."""
    def parse_json(val, default):
        if not val:
            return default
        try:
            return json.loads(val)
        except Exception:
            return default

    tags = parse_json(r['tags_json'], ["#Репетиторство", "#Обучение"])
    topics = parse_json(r['topics_json'], [])
    monthly_counts = parse_json(r['monthly_counts_json'], {})
    monthly_lessons = parse_json(r['monthly_lessons_json'], {})

    ACADEMIC_MONTHS_ORDER = [
        'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
        'Январь', 'Февраль', 'Март', 'Апрель', 'Май',
        'Июнь', 'Июль', 'Август'
    ]

    def month_sort_key(m: str) -> int:
        try:
            return ACADEMIC_MONTHS_ORDER.index(m)
        except ValueError:
            return 999

    sorted_counts = {m: monthly_counts[m] for m in sorted(monthly_counts.keys(), key=month_sort_key)}
    sorted_lessons = {m: monthly_lessons[m] for m in sorted(monthly_lessons.keys(), key=month_sort_key)}

    total_conducted = 0
    total_planned = 0
    for month, count in sorted_counts.items():
        try:
            total_planned += int(count or 0)
        except (ValueError, TypeError):
            pass

    for month, lessons in sorted_lessons.items():
        if isinstance(lessons, list):
            month_limit = None
            if month in sorted_counts:
                try:
                    month_limit = int(sorted_counts[month] or 0)
                except (ValueError, TypeError):
                    month_limit = None
            for idx, l in enumerate(lessons):
                if month_limit is not None and idx >= month_limit:
                    break
                if isinstance(l, dict) and l.get('isConducted'):
                    total_conducted += 1

    return {
        'id': r['id'],
        'teacherId': r['teacher_id'],
        'teacherName': r['teacher_name'] if 'teacher_name' in r.keys() else '',
        'teacherUsername': r['teacher_username'] if 'teacher_username' in r.keys() else '',
        'studentId': r['student_id'],
        'studentName': r['student_name'] or (r['linked_student_name'] if ('linked_student_name' in r.keys() and r['linked_student_name']) else ''),
        'linkedStudentUsername': r['linked_student_username'] if 'linked_student_username' in r.keys() else '',
        'studentSchoolGrade': r['student_school_grade'] if ('student_school_grade' in r.keys() and r['student_school_grade']) else '',
        'title': r['title'],
        'academicYear': r['academic_year'] or '2026-2027',
        'subject': r['subject'] or 'Математика',
        'tags': tags,
        'goals': r['goals'] or '',
        'topics': topics,
        'monthlyCounts': sorted_counts,
        'monthlyLessons': sorted_lessons,
        'totalPlanned': total_planned,
        'totalConducted': total_conducted,
        'conductedPercent': round((total_conducted / total_planned * 100), 1) if total_planned > 0 else 0.0,
        'createdAt': r['created_at'],
        'updatedAt': r['updated_at']
    }


ACADEMIC_MONTH_TO_NUM = {
    'Сентябрь': 9,
    'Октябрь': 10,
    'Ноябрь': 11,
    'Декабрь': 12,
    'Январь': 1,
    'Февраль': 2,
    'Март': 3,
    'Апрель': 4,
    'Май': 5,
    'Июнь': 6,
    'Июль': 7,
    'Август': 8,
}


def _parse_academic_year_bounds(academic_year: Any, tz_offset_minutes: Optional[int] = None) -> Tuple[int, int]:
    """Извлекает (start_year, end_year) из строки учебного года (например '2026-2027')."""
    years = re.findall(r'\d{4}', str(academic_year or ''))
    if len(years) >= 2:
        return int(years[0]), int(years[1])
    if len(years) == 1:
        y = int(years[0])
        return y, y + 1
    now = now_app_local(tz_offset_minutes)
    return (now.year, now.year + 1) if now.month >= 9 else (now.year - 1, now.year)


def _get_student_passed_lessons_by_ym(
    cursor: sqlite3.Cursor,
    student_id: int,
    tz_offset_minutes: Optional[int] = None
) -> Dict[Tuple[int, int], int]:
    """Возвращает словарь {(year, month): count} прошедших по расписанию уроков ученика."""
    cursor.execute(
        f"""
        SELECT l.id, l.scheduled_at, l.is_completed
        FROM lessons l
        {STUDENT_LESSONS_JOIN_WHERE}
        ORDER BY l.scheduled_at ASC
        """,
        (student_id, student_id)
    )
    app_tz = get_app_timezone(tz_offset_minutes)
    counts_by_ym: Dict[Tuple[int, int], int] = {}
    for r in cursor.fetchall():
        if not is_lesson_passed(r['scheduled_at'], r['is_completed'], tz_offset_minutes=tz_offset_minutes):
            continue
        raw_str = str(r['scheduled_at'] or '').strip().replace(' ', 'T')
        ym: Optional[Tuple[int, int]] = None
        try:
            if raw_str.endswith('Z'):
                dt = datetime.fromisoformat(raw_str[:-1]).replace(tzinfo=timezone.utc).astimezone(app_tz)
            else:
                dt = datetime.fromisoformat(raw_str)
                if dt.tzinfo is not None:
                    dt = dt.astimezone(app_tz)
            ym = (dt.year, dt.month)
        except Exception:
            m = re.match(r'^(\d{4})-(\d{2})', raw_str)
            if m:
                ym = (int(m.group(1)), int(m.group(2)))
        if ym:
            counts_by_ym[ym] = counts_by_ym.get(ym, 0) + 1
    return counts_by_ym


def sync_methodical_plan_with_schedule(
    plan: Dict[str, Any],
    cursor: sqlite3.Cursor,
    tz_offset_minutes: Optional[int] = None,
    passed_by_ym_cache: Optional[Dict[int, Dict[Tuple[int, int], int]]] = None
) -> Dict[str, Any]:
    """
    Синхронизирует отметки проведения уроков (isConducted) в методическом плане ученика
    с количеством фактически прошедших уроков в расписании по каждому месяцу.
    """
    student_id = plan.get('studentId')
    if not student_id:
        plan['scheduleSynced'] = False
        plan['schedulePassedByMonth'] = {}
        return plan

    try:
        sid = int(student_id)
    except (ValueError, TypeError):
        plan['scheduleSynced'] = False
        plan['schedulePassedByMonth'] = {}
        return plan

    if passed_by_ym_cache is not None and sid in passed_by_ym_cache:
        passed_by_ym = passed_by_ym_cache[sid]
    else:
        passed_by_ym = _get_student_passed_lessons_by_ym(cursor, sid, tz_offset_minutes=tz_offset_minutes)
        if passed_by_ym_cache is not None:
            passed_by_ym_cache[sid] = passed_by_ym

    start_year, end_year = _parse_academic_year_bounds(plan.get('academicYear'), tz_offset_minutes=tz_offset_minutes)
    schedule_passed_by_month: Dict[str, int] = {}
    for m_name, m_num in ACADEMIC_MONTH_TO_NUM.items():
        m_year = start_year if m_num >= 9 else end_year
        schedule_passed_by_month[m_name] = passed_by_ym.get((m_year, m_num), 0)

    monthly_counts = plan.get('monthlyCounts') or {}
    monthly_lessons = plan.get('monthlyLessons') or {}

    for m_name in ACADEMIC_MONTH_TO_NUM:
        try:
            planned_count = max(0, int(monthly_counts.get(m_name) or 0))
        except (ValueError, TypeError):
            planned_count = 0
        passed_in_month = schedule_passed_by_month.get(m_name, 0)
        checked_count = min(planned_count, passed_in_month)

        m_list = monthly_lessons.get(m_name)
        if not isinstance(m_list, list):
            m_list = []

        while len(m_list) < checked_count:
            m_list.append({'num': len(m_list) + 1, 'title': '', 'isConducted': False})

        for idx, item in enumerate(m_list):
            if isinstance(item, dict):
                item['isConducted'] = (idx < checked_count)

        if m_list or planned_count > 0:
            monthly_lessons[m_name] = m_list

    total_planned = 0
    for cnt in monthly_counts.values():
        try:
            total_planned += max(0, int(cnt or 0))
        except (ValueError, TypeError):
            pass

    total_conducted = 0
    for m_name, lessons_list in monthly_lessons.items():
        if not isinstance(lessons_list, list):
            continue
        m_limit = None
        if m_name in monthly_counts:
            try:
                m_limit = max(0, int(monthly_counts[m_name] or 0))
            except (ValueError, TypeError):
                m_limit = None
        for idx, item in enumerate(lessons_list):
            if m_limit is not None and idx >= m_limit:
                break
            if isinstance(item, dict) and item.get('isConducted'):
                total_conducted += 1

    plan['monthlyLessons'] = monthly_lessons
    plan['totalPlanned'] = total_planned
    plan['totalConducted'] = total_conducted
    plan['conductedPercent'] = round((total_conducted / total_planned * 100), 1) if total_planned > 0 else 0.0
    plan['scheduleSynced'] = True
    plan['schedulePassedByMonth'] = schedule_passed_by_month
    return plan


def get_methodical_plans(
    teacher_id: Optional[int] = None,
    student_id: Optional[int] = None,
    tz_offset_minutes: Optional[int] = None
) -> List[Dict[str, Any]]:
    """Получение списка методических планов."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        query = """
            SELECT p.*,
                   t.display_name as teacher_name, t.username as teacher_username,
                   s.display_name as linked_student_name, s.username as linked_student_username,
                   s.school_grade as student_school_grade
            FROM methodical_plans p
            JOIN users t ON p.teacher_id = t.id
            LEFT JOIN users s ON p.student_id = s.id
        """
        params = []
        conds = []
        if teacher_id is not None:
            conds.append("p.teacher_id = ?")
            params.append(teacher_id)
        if student_id is not None:
            conds.append("p.student_id = ?")
            params.append(student_id)

        if conds:
            query += " WHERE " + " AND ".join(conds)
        query += " ORDER BY p.updated_at DESC, p.id DESC"

        cursor.execute(query, tuple(params))
        rows = cursor.fetchall()
        plans = []
        passed_cache: Dict[int, Dict[Tuple[int, int], int]] = {}
        for r in rows:
            plan = format_methodical_plan_row(r)
            sync_methodical_plan_with_schedule(
                plan, cursor, tz_offset_minutes=tz_offset_minutes, passed_by_ym_cache=passed_cache
            )
            plans.append(plan)
        return plans
    finally:
        conn.close()


def get_methodical_plan_by_id(plan_id: int, tz_offset_minutes: Optional[int] = None) -> Optional[Dict[str, Any]]:
    """Получение методического плана по ID."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            """
            SELECT p.*,
                   t.display_name as teacher_name, t.username as teacher_username,
                   s.display_name as linked_student_name, s.username as linked_student_username,
                   s.school_grade as student_school_grade
            FROM methodical_plans p
            JOIN users t ON p.teacher_id = t.id
            LEFT JOIN users s ON p.student_id = s.id
            WHERE p.id = ?
            """,
            (plan_id,)
        )
        row = cursor.fetchone()
        if not row:
            return None
        plan = format_methodical_plan_row(row)
        sync_methodical_plan_with_schedule(plan, cursor, tz_offset_minutes=tz_offset_minutes)
        return plan
    finally:
        conn.close()


def create_methodical_plan(teacher_id: int, data: Dict[str, Any]) -> int:
    """Создание нового методического плана."""
    conn = get_db_connection()
    now_iso = now_utc_iso()
    try:
        cursor = conn.cursor()
        with conn:
            cursor = conn.cursor()
            student_id = data.get('studentId') or data.get('student_id')
            if student_id:
                try:
                    student_id = int(student_id)
                except (ValueError, TypeError):
                    student_id = None
            student_name = (data.get('studentName') or data.get('student_name') or 'Ученик').strip()
            title = (data.get('title') or f"Методический план · {student_name}").strip()
            academic_year = data.get('academicYear') or data.get('academic_year') or '2026-2027'
            subject = data.get('subject') or 'Математика'
            tags = data.get('tags') or ["#Репетиторство", "#Обучение"]
            goals = data.get('goals') or ''
            topics = data.get('topics') or []
            monthly_counts = data.get('monthlyCounts') or {}
            monthly_lessons = data.get('monthlyLessons') or {}

            cursor.execute(
                """
                INSERT INTO methodical_plans (
                    teacher_id, student_id, student_name, title, academic_year, subject,
                    tags_json, goals, topics_json, monthly_counts_json, monthly_lessons_json,
                    created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    teacher_id,
                    student_id,
                    student_name,
                    title,
                    academic_year,
                    subject,
                    json.dumps(tags, ensure_ascii=False),
                    goals,
                    json.dumps(topics, ensure_ascii=False),
                    json.dumps(monthly_counts, ensure_ascii=False),
                    json.dumps(monthly_lessons, ensure_ascii=False),
                    now_iso,
                    now_iso
                )
            )
            return cursor.lastrowid
    finally:
        conn.close()


def update_methodical_plan(plan_id: int, teacher_id: int, data: Dict[str, Any], is_admin: bool = False) -> bool:
    """Обновление существующего методического плана."""
    conn = get_db_connection()
    now_iso = now_utc_iso()
    try:
        cursor = conn.cursor()
        with conn:
            cursor = conn.cursor()
            if is_admin:
                cursor.execute("SELECT id FROM methodical_plans WHERE id = ?", (plan_id,))
            else:
                cursor.execute("SELECT id FROM methodical_plans WHERE id = ? AND teacher_id = ?", (plan_id, teacher_id))
            if not cursor.fetchone():
                return False

            student_id = data.get('studentId') or data.get('student_id')
            if student_id:
                try:
                    student_id = int(student_id)
                except (ValueError, TypeError):
                    student_id = None
            student_name = (data.get('studentName') or data.get('student_name') or 'Ученик').strip()
            title = (data.get('title') or f"Методический план · {student_name}").strip()
            academic_year = data.get('academicYear') or data.get('academic_year') or '2026-2027'
            subject = data.get('subject') or 'Математика'
            tags = data.get('tags') or ["#Репетиторство", "#Обучение"]
            goals = data.get('goals') or ''
            topics = data.get('topics') or []
            monthly_counts = data.get('monthlyCounts') or {}
            monthly_lessons = data.get('monthlyLessons') or {}

            cursor.execute(
                """
                UPDATE methodical_plans SET
                    student_id = ?,
                    student_name = ?,
                    title = ?,
                    academic_year = ?,
                    subject = ?,
                    tags_json = ?,
                    goals = ?,
                    topics_json = ?,
                    monthly_counts_json = ?,
                    monthly_lessons_json = ?,
                    updated_at = ?
                WHERE id = ?
                """,
                (
                    student_id,
                    student_name,
                    title,
                    academic_year,
                    subject,
                    json.dumps(tags, ensure_ascii=False),
                    goals,
                    json.dumps(topics, ensure_ascii=False),
                    json.dumps(monthly_counts, ensure_ascii=False),
                    json.dumps(monthly_lessons, ensure_ascii=False),
                    now_iso,
                    plan_id
                )
            )
            return cursor.rowcount > 0
    finally:
        conn.close()


def attach_student_to_methodical_plan(plan_id: int, teacher_id: int, student_id: int, student_name: str, copy_as_new: bool = False, is_admin: bool = False) -> Optional[int]:
    """Привязка ученика к существующему плану или создание персональной копии."""
    conn = get_db_connection()
    now_iso = now_utc_iso()
    try:
        cursor = conn.cursor()
        with conn:
            cursor = conn.cursor()
            if is_admin:
                cursor.execute("SELECT * FROM methodical_plans WHERE id = ?", (plan_id,))
            else:
                cursor.execute("SELECT * FROM methodical_plans WHERE id = ? AND teacher_id = ?", (plan_id, teacher_id))
            row = cursor.fetchone()
            if not row:
                return None

            clean_name = (student_name or 'Ученик').strip()
            new_title = f"Методический план · {clean_name}"

            if copy_as_new:
                cursor.execute(
                    """
                    INSERT INTO methodical_plans (
                        teacher_id, student_id, student_name, title, academic_year, subject,
                        tags_json, goals, topics_json, monthly_counts_json, monthly_lessons_json,
                        created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        teacher_id,
                        student_id,
                        clean_name,
                        new_title,
                        row['academic_year'],
                        row['subject'],
                        row['tags_json'],
                        row['goals'],
                        row['topics_json'],
                        row['monthly_counts_json'],
                        '{}',
                        now_iso,
                        now_iso
                    )
                )
                return cursor.lastrowid
            else:
                cursor.execute(
                    """
                    UPDATE methodical_plans SET
                        student_id = ?,
                        student_name = ?,
                        title = ?,
                        updated_at = ?
                    WHERE id = ?
                    """,
                    (student_id, clean_name, new_title, now_iso, plan_id)
                )
                return plan_id
    finally:
        conn.close()


def toggle_methodical_lesson(plan_id: int, month: str, lesson_index: int, is_conducted: bool, user_id: int, is_teacher: bool) -> bool:
    """Быстрое переключение статуса проведения урока в методическом плане."""
    conn = get_db_connection()
    now_iso = now_utc_iso()
    try:
        cursor = conn.cursor()
        with conn:
            cursor = conn.cursor()
            cursor.execute("SELECT teacher_id, student_id, monthly_lessons_json FROM methodical_plans WHERE id = ?", (plan_id,))
            row = cursor.fetchone()
            if not row:
                return False
            if not is_teacher and row['teacher_id'] != user_id:
                return False

            try:
                monthly_lessons = json.loads(row['monthly_lessons_json'] or '{}')
            except Exception:
                monthly_lessons = {}

            month_list = monthly_lessons.get(month, [])
            if not isinstance(month_list, list):
                month_list = []

            while len(month_list) <= lesson_index:
                month_list.append({'num': len(month_list) + 1, 'title': '', 'isConducted': False})

            month_list[lesson_index]['isConducted'] = is_conducted
            month_list[lesson_index]['conductedAt'] = now_iso if is_conducted else None
            monthly_lessons[month] = month_list

            cursor.execute(
                "UPDATE methodical_plans SET monthly_lessons_json = ?, updated_at = ? WHERE id = ?",
                (json.dumps(monthly_lessons, ensure_ascii=False), now_iso, plan_id)
            )
            return cursor.rowcount > 0
    finally:
        conn.close()


def delete_methodical_plan(plan_id: int, teacher_id: int, is_admin: bool = False) -> bool:
    """Удаление методического плана."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        with conn:
            cursor = conn.cursor()
            if is_admin:
                cursor.execute("DELETE FROM methodical_plans WHERE id = ?", (plan_id,))
            else:
                cursor.execute("DELETE FROM methodical_plans WHERE id = ? AND teacher_id = ?", (plan_id, teacher_id))
            return cursor.rowcount > 0
    finally:
        conn.close()


def get_oge_math_template() -> Dict[str, Any]:
    """Шаблон методического плана подготовки к ОГЭ по математике на основе образца из PDF."""
    return {
        'title': 'Методический план по математике. Аспидов Роман. 2026-2027 учебный год',
        'studentName': 'Аспидов Роман',
        'academicYear': '2026-2027',
        'subject': 'Математика',
        'tags': ['#Репетиторство', '#Обучение'],
        'goals': 'Подготовка ОГЭ по Математике на оценку "Отлично" (22+ баллов)',
        'legend': '(Цветом выделены задания 2-ой части)',
        'topics': [
            {'num': 1, 'title': 'Решение прикладных задач (Задания 1-5 ОГЭ)', 'hours': '10 занятий', 'isPart2': False},
            {'num': 2, 'title': 'Числа, вычисления, алгебраические выражения (Задания 6, 8 ОГЭ)', 'hours': '1-2 занятия', 'isPart2': False},
            {'num': 3, 'title': 'Числовые неравенства и неравенства на координатной прямой (Задание 7 ОГЭ)', 'hours': '1 занятие', 'isPart2': False},
            {'num': 4, 'title': 'Расчёты по формулам (Задание 12 ОГЭ)', 'hours': '1 занятие', 'isPart2': False},
            {'num': 5, 'title': 'Статистика и вероятность (Задания 10 ОГЭ)', 'hours': '3 занятия', 'isPart2': False},
            {'num': 6, 'title': 'Графики функций (Задание 11 ОГЭ)', 'hours': '3 занятия', 'isPart2': False},
            {'num': 7, 'title': 'Уравнения (Задание 9 ОГЭ)', 'hours': '2-3 занятия', 'isPart2': False},
            {'num': 8, 'title': 'Уравнения и системы уравнений углублённо (Задание 20 ОГЭ)', 'hours': '3 занятия', 'isPart2': True},
            {'num': 9, 'title': 'Геометрическая и арифметическая прогрессия (Задания 14 ОГЭ)', 'hours': '1-2 занятия', 'isPart2': False},
            {'num': 10, 'title': 'Неравенства (Задания 13 ОГЭ)', 'hours': '2 занятия', 'isPart2': False},
            {'num': 11, 'title': 'Анализ геометрических высказываний (Задание 19 ОГЭ)', 'hours': '1 занятие', 'isPart2': False},
            {'num': 12, 'title': 'Фигуры на клеточках (Задание 18 ОГЭ)', 'hours': '1 занятие', 'isPart2': False},
            {'num': 13, 'title': 'Треугольники (Задание 15 ОГЭ)', 'hours': '2 занятия', 'isPart2': False},
            {'num': 14, 'title': 'Многоугольники (Задание 17 ОГЭ)', 'hours': '2 занятия', 'isPart2': False},
            {'num': 15, 'title': 'Окружности (Задание 16 ОГЭ)', 'hours': '3 занятия', 'isPart2': False},
            {'num': 16, 'title': 'Неравенства углублённо (Задание 20 ОГЭ)', 'hours': '2 занятия', 'isPart2': True},
            {'num': 17, 'title': 'Текстовые задачи (Задание 21 ОГЭ)', 'hours': '5 занятий', 'isPart2': True},
            {'num': 18, 'title': 'Построение графиков функций. Кусочно-заданные графики функций (Задание 22 ОГЭ)', 'hours': '3 занятия', 'isPart2': True},
            {'num': 19, 'title': 'Геометрические задачи повышенной сложности (Задания 23-25 ОГЭ)', 'hours': '6-8 занятий', 'isPart2': True}
        ],
        'topicsSummary': 'Итого занятий: 38 занятий 1 часть ОГЭ + 21 занятие 2 часть ОГЭ',
        'monthlyCounts': {
            'Сентябрь': 0,
            'Октябрь': 2,
            'Ноябрь': 8,
            'Декабрь': 8,
            'Январь': 7,
            'Февраль': 8,
            'Март': 9,
            'Апрель': 9,
            'Май': 8
        },
        'monthlyLessons': {
            'Сентябрь': [],
            'Октябрь': [
                {'num': 1, 'title': 'Вводный урок. Разбор алгебры 1 части. Числа, вычисления, алгебраические выражения (Задание 8 ОГЭ)', 'isConducted': True},
                {'num': 2, 'title': 'Числа, вычисления, алгебраические выражения (Задание 6 ОГЭ). Числовые неравенства и неравенства на координатной прямой (Задание 7 ОГЭ)', 'isConducted': True}
            ],
            'Ноябрь': [
                {'num': 1, 'title': 'Уравнения (Задание 9 ОГЭ) + 1-2 задания 8 ОГЭ (повторение)', 'isConducted': False, 'review': '1-2 задания 8 ОГЭ (повторение)'},
                {'num': 2, 'title': 'Уравнения (Задание 9 ОГЭ) + 2 неравенства на координатной прямой (повторение задания 7 ОГЭ)', 'isConducted': False, 'review': '2 неравенства на координатной прямой (повторение задания 7 ОГЭ)'},
                {'num': 3, 'title': 'Неравенства (Задания 13 ОГЭ) / Уравнения (Задание 9 ОГЭ) (по необходимости)', 'isConducted': False},
                {'num': 4, 'title': 'Расчёты по формулам (Задание 12 ОГЭ) + 2 задания 7 ОГЭ (повторение)', 'isConducted': False, 'review': '2 задания 7 ОГЭ (повторение)'},
                {'num': 5, 'title': 'Неравенства (Задания 13 ОГЭ), Фигуры на клеточках (Задание 18 ОГЭ)', 'isConducted': False},
                {'num': 6, 'title': '', 'isConducted': False},
                {'num': 7, 'title': '', 'isConducted': False},
                {'num': 8, 'title': '', 'isConducted': False}
            ],
            'Декабрь': [],
            'Январь': [],
            'Февраль': [],
            'Март': [],
            'Апрель': [],
            'Май': []
        }
    }


def update_user_display_name(user_id: int, display_name: str) -> bool:
    """Обновляет отображаемое имя пользователя."""
    valid_dn, msg_dn, clean = validate_display_name(display_name, max_len=30)
    if not valid_dn:
        raise ValueError(msg_dn)
    conn = get_db_connection()
    try:
        with conn:
            cursor = conn.cursor()
            cursor.execute('UPDATE users SET display_name = ? WHERE id = ?', (clean, user_id))
            return cursor.rowcount > 0
    finally:
        conn.close()


# ============================================================================
# ФУНКЦИИ: РОДИТЕЛИ И СВЯЗЬ С УЧЕНИКАМИ
# ============================================================================

def get_student_by_parent_code(code: str) -> Optional[Dict[str, Any]]:
    """Поиск ученика по индивидуальному коду для родителей (регистронезависимо)."""
    if not code:
        return None
    clean_code = str(code).strip().upper()
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            """
            SELECT id, username, display_name, role, parent_code, created_at
            FROM users
            WHERE UPPER(parent_code) = ? AND (role = 'student' OR role IS NULL)
            """,
            (clean_code,)
        )
        row = cursor.fetchone()
        if not row:
            return None
        res = dict(row)
        res['role'] = 'student'
        res['parentCode'] = res.get('parent_code')
        return res
    finally:
        conn.close()


def link_parent_to_student(parent_id: int, student_id: int) -> bool:
    """Привязывает родителя к ученику в таблице parent_student_links."""
    now_iso = datetime.now(timezone.utc).isoformat()
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        with conn:
            cursor = conn.cursor()
            cursor.execute(
                """
                INSERT OR IGNORE INTO parent_student_links (parent_id, student_id, linked_at)
                VALUES (?, ?, ?)
                """,
                (parent_id, student_id, now_iso)
            )
            return cursor.rowcount > 0
    finally:
        conn.close()


def unlink_parent_student(parent_id: int, student_id: int) -> bool:
    """Отвязывает родителя от ученика."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        with conn:
            cursor = conn.cursor()
            cursor.execute(
                "DELETE FROM parent_student_links WHERE parent_id = ? AND student_id = ?",
                (parent_id, student_id)
            )
            return cursor.rowcount > 0
    finally:
        conn.close()


def get_linked_students_for_parent(parent_id: int) -> List[Dict[str, Any]]:
    """Возвращает список всех учеников, привязанных к родителю."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            """
            SELECT s.id, s.username, s.display_name, s.parent_code, l.linked_at
            FROM parent_student_links l
            JOIN users s ON l.student_id = s.id
            WHERE l.parent_id = ?
            ORDER BY l.id ASC
            """,
            (parent_id,)
        )
        res = []
        for r in cursor.fetchall():
            res.append({
                'id': r['id'],
                'username': r['username'],
                'displayName': r['display_name'],
                'parentCode': r['parent_code'],
                'linkedAt': r['linked_at']
            })
        return res
    finally:
        conn.close()


def get_parent_dashboard_data(
    parent_id: int,
    student_id: Optional[int] = None,
    tz_offset_minutes: Optional[int] = None,
    report_month: Optional[str] = None
) -> Dict[str, Any]:
    """
    Формирует полный набор данных для кабинета родителя:
    - Привязанные ученики и текущий выбранный ребёнок
    - Сводная статистика (KPI): количество пройденных, оплаченных и неоплаченных занятий
    - Полное расписание ребёнка (все занятия)
    - Список домашних заданий ребёнка
    - Методические планы ребёнка (строго для чтения)
    """
    linked_students = get_linked_students_for_parent(parent_id)
    if not linked_students:
        return {
            'linked': False,
            'students': [],
            'student': None,
            'kpi': {
                'totalLessons': 0,
                'completedLessons': 0,
                'paidLessons': 0,
                'unpaidLessons': 0
            },
            'lessons': [],
            'homeworks': [],
            'methodicalPlans': []
        }

    # Выбираем указанного ученика или первого из списка
    active_student = None
    if student_id:
        active_student = next((s for s in linked_students if s['id'] == student_id), None)
    if not active_student:
        active_student = linked_students[0]

    sid = active_student['id']

    # 1. Расписание и статистика занятий
    conn = get_db_connection()
    lessons_list = []
    completed_count = 0
    paid_count = 0
    unpaid_count = 0

    try:
        cursor = conn.cursor()
        cursor.execute(
            f"""
            SELECT l.*, c.name as class_name, u.display_name as teacher_name,
                   h.title as homework_title, h.deadline_at as homework_deadline
            FROM lessons l
            JOIN classes c ON l.class_id = c.id
            JOIN users u ON l.teacher_id = u.id
            LEFT JOIN homeworks h ON l.homework_id = h.id
            {STUDENT_LESSONS_JOIN_WHERE}
            ORDER BY l.scheduled_at DESC
            """,
            (sid, sid)
        )
        parent_rows = cursor.fetchall()
        parent_lesson_ids = [r['id'] for r in parent_rows]
        parent_hw_map = _get_lessons_homeworks_map(cursor, parent_lesson_ids, student_id=sid)
        for r in parent_rows:
            is_comp = bool(r['is_completed']) if ('is_completed' in r.keys() and r['is_completed']) else False
            is_tr = bool(r['is_trial']) if ('is_trial' in r.keys() and r['is_trial']) else False
            is_pd = False if is_tr else (bool(r['is_paid']) if ('is_paid' in r.keys() and r['is_paid']) else False)

            if is_comp:
                completed_count += 1
            if is_pd:
                paid_count += 1
            if is_comp and not is_pd and not is_tr:
                unpaid_count += 1

            attached_hws = parent_hw_map.get(r['id'], [])
            first_hw = attached_hws[0] if attached_hws else None
            lessons_list.append({
                'id': r['id'],
                'classId': r['class_id'],
                'className': r['class_name'],
                'teacherName': r['teacher_name'],
                'title': r['title'],
                'description': r['description'] or '',
                'scheduledAt': r['scheduled_at'],
                'durationMin': r['duration_min'] or 60,
                'isCompleted': is_comp,
                'isPaid': is_pd,
                'isTrial': is_tr,
                'is_trial': is_tr,
                'homeworkTitle': first_hw['title'] if first_hw else (r['homework_title'] or ''),
                'homeworkDeadline': first_hw['deadline'] if first_hw else (r['homework_deadline'] or ''),
                'homeworkIds': [h['id'] for h in attached_hws],
                'homeworks': attached_hws
            })
    finally:
        conn.close()

    # 2. Домашние задания ученика
    homeworks_list = get_student_homeworks(sid)

    # 3. Методические планы ученика (без возможности редактирования)
    plans_list = get_methodical_plans(student_id=sid)

    # 4. Биллинг и финансовые расчёты
    billing_data = get_student_billing(sid, tz_offset_minutes=tz_offset_minutes)

    # 5. Ежемесячный отчёт для родителя (формируется только при >= 4 проведённых занятиях в месяце)
    monthly_report = build_student_monthly_parent_report(
        sid,
        month_str=report_month,
        tz_offset_minutes=tz_offset_minutes,
        min_lessons=4
    )

    return {
        'linked': True,
        'students': linked_students,
        'student': active_student,
        'kpi': {
            'totalLessons': len(lessons_list),
            'completedLessons': billing_data['passedLessons'],
            'paidLessons': billing_data['paidLessons'],
            'unpaidLessons': billing_data['unpaidLessons'],
            'lessonPrice': billing_data['lessonPrice'],
            'debtAmount': billing_data['debtAmount'],
            'prepaidLessons': billing_data['prepaidLessons']
        },
        'billing': billing_data,
        'lessons': lessons_list,
        'homeworks': homeworks_list,
        'methodicalPlans': plans_list,
        'monthlyReport': monthly_report
    }


def _parse_bool_setting(raw_val: Optional[str], default: bool = True) -> bool:
    """Преобразует строковое значение настройки в bool."""
    if raw_val is None:
        return default
    return str(raw_val).strip().lower() not in ('0', 'false', 'off', 'no', '')


def get_site_settings() -> Dict[str, Any]:
    """Возвращает глобальные настройки оформления сайта."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            "SELECT key, value, updated_at FROM site_settings WHERE key IN ('new_year_decor')"
        )
        rows = {row['key']: row for row in cursor.fetchall()}
        ny_row = rows.get('new_year_decor')
        return {
            'newYearDecor': _parse_bool_setting(ny_row['value'] if ny_row else '1', default=True),
            'updatedAt': ny_row['updated_at'] if ny_row else None
        }
    finally:
        conn.close()


def set_new_year_decor_enabled(enabled: bool, updated_by: Optional[int] = None) -> Dict[str, Any]:
    """Включает или отключает новогодний декор на главной странице."""
    now = now_utc_iso()
    val_str = '1' if enabled else '0'
    conn = get_db_connection()
    try:
        with conn:
            conn.execute('''
                INSERT INTO site_settings (key, value, updated_at, updated_by)
                VALUES ('new_year_decor', ?, ?, ?)
                ON CONFLICT(key) DO UPDATE SET
                    value = excluded.value,
                    updated_at = excluded.updated_at,
                    updated_by = excluded.updated_by
            ''', (val_str, now, updated_by))
    finally:
        conn.close()
    return get_site_settings()


# ============================================================================
# ЗАЯВКИ С ЭКСПРЕСС-ДИАГНОСТИКИ
# ============================================================================

DIAGNOSTIC_LEAD_STATUSES = ('new', 'contacted', 'scheduled', 'archived')


def _clean_lead_str(value: Any, max_len: int) -> str:
    """Нормализует текстовое поле заявки: убирает управляющие символы и ограничивает длину."""
    if value is None:
        return ''
    text = re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]', '', str(value)).strip()
    if len(text) > max_len:
        text = text[:max_len].rstrip()
    return text


def _serialize_diagnostic_lead(row: sqlite3.Row) -> Dict[str, Any]:
    """Преобразует строку таблицы diagnostic_leads в словарь для API."""
    def _safe_json_list(raw: Optional[str]) -> List[Any]:
        if not raw:
            return []
        try:
            parsed = json.loads(raw)
            return parsed if isinstance(parsed, list) else []
        except (TypeError, ValueError):
            return []

    return {
        'id': row['id'],
        'trackId': row['track_id'],
        'trackTitle': row['track_title'],
        'correctCount': int(row['correct_count'] or 0),
        'totalCount': int(row['total_count'] or 0),
        'strengths': _safe_json_list(row['strengths_json']),
        'gaps': _safe_json_list(row['gaps_json']),
        'answers': _safe_json_list(row['answers_json']),
        'studentName': row['student_name'] or '',
        'contact': row['contact'] or '',
        'studentGrade': row['student_grade'] or '',
        'preferredTime': row['preferred_time'] or '',
        'comment': row['comment'] or '',
        'status': row['status'] or 'new',
        'teacherNote': row['teacher_note'] or '',
        'handledBy': row['handled_by'],
        'createdAt': row['created_at'],
        'updatedAt': row['updated_at'],
    }


def create_diagnostic_lead(payload: Dict[str, Any]) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
    """Создаёт новую заявку с результатами экспресс-диагностики."""
    if not isinstance(payload, dict):
        return False, 'Некорректный формат данных.', None

    contact = _clean_lead_str(payload.get('contact'), 120)
    if len(contact) < 3:
        return False, 'Укажите контакт для связи (Telegram или телефон, минимум 3 символа).', None

    track_id = _clean_lead_str(payload.get('trackId'), 40) or 'math_oge'
    track_title = _clean_lead_str(payload.get('trackTitle'), 120) or track_id
    student_name = _clean_lead_str(payload.get('studentName'), 80)
    student_grade = _clean_lead_str(payload.get('studentGrade'), 40)
    preferred_time = _clean_lead_str(payload.get('preferredTime'), 120)
    comment = _clean_lead_str(payload.get('comment'), 500)

    try:
        total_count = max(0, min(50, int(payload.get('totalCount') or 0)))
    except (TypeError, ValueError):
        total_count = 0
    try:
        correct_count = max(0, min(total_count if total_count > 0 else 50, int(payload.get('correctCount') or 0)))
    except (TypeError, ValueError):
        correct_count = 0

    raw_strengths = payload.get('strengths') if isinstance(payload.get('strengths'), list) else []
    raw_gaps = payload.get('gaps') if isinstance(payload.get('gaps'), list) else []
    strengths = [_clean_lead_str(item, 120) for item in raw_strengths[:20] if _clean_lead_str(item, 120)]
    gaps = [_clean_lead_str(item, 120) for item in raw_gaps[:20] if _clean_lead_str(item, 120)]

    raw_answers = payload.get('answers') if isinstance(payload.get('answers'), list) else []
    clean_answers = []
    for item in raw_answers[:20]:
        if not isinstance(item, dict):
            continue
        clean_answers.append({
            'topic': _clean_lead_str(item.get('topic'), 120),
            'given': _clean_lead_str(item.get('given'), 80),
            'expected': _clean_lead_str(item.get('expected'), 80),
            'correct': bool(item.get('correct')),
        })

    now = now_utc_iso()
    conn = get_db_connection()
    try:
        with conn:
            cur = conn.execute(
                '''
                INSERT INTO diagnostic_leads (
                    track_id, track_title, correct_count, total_count,
                    strengths_json, gaps_json, answers_json,
                    student_name, contact, student_grade, preferred_time, comment,
                    status, teacher_note, created_at, updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', '', ?, ?)
                ''',
                (
                    track_id,
                    track_title,
                    correct_count,
                    total_count,
                    json.dumps(strengths, ensure_ascii=False),
                    json.dumps(gaps, ensure_ascii=False),
                    json.dumps(clean_answers, ensure_ascii=False),
                    student_name,
                    contact,
                    student_grade,
                    preferred_time,
                    comment,
                    now,
                    now,
                ),
            )
            lead_id = cur.lastrowid
            row = conn.execute('SELECT * FROM diagnostic_leads WHERE id = ?', (lead_id,)).fetchone()
            return True, '', _serialize_diagnostic_lead(row) if row else None
    finally:
        conn.close()


def list_diagnostic_leads(status_filter: Optional[str] = None, limit: int = 200) -> Dict[str, Any]:
    """Возвращает список заявок с диагностики и счётчики по статусам."""
    safe_limit = max(1, min(500, int(limit or 200)))
    conn = get_db_connection()
    try:
        counts = {'all': 0, 'new': 0, 'contacted': 0, 'scheduled': 0, 'archived': 0}
        for crow in conn.execute('SELECT status, COUNT(*) AS cnt FROM diagnostic_leads GROUP BY status').fetchall():
            st = crow['status'] or 'new'
            cnt = int(crow['cnt'] or 0)
            counts['all'] += cnt
            if st in counts:
                counts[st] = cnt

        if status_filter and status_filter in DIAGNOSTIC_LEAD_STATUSES:
            rows = conn.execute(
                '''
                SELECT * FROM diagnostic_leads
                WHERE status = ?
                ORDER BY created_at DESC, id DESC
                LIMIT ?
                ''',
                (status_filter, safe_limit),
            ).fetchall()
        else:
            rows = conn.execute(
                '''
                SELECT * FROM diagnostic_leads
                ORDER BY
                    CASE status
                        WHEN 'new' THEN 0
                        WHEN 'contacted' THEN 1
                        WHEN 'scheduled' THEN 2
                        ELSE 3
                    END,
                    created_at DESC,
                    id DESC
                LIMIT ?
                ''',
                (safe_limit,),
            ).fetchall()

        return {
            'leads': [_serialize_diagnostic_lead(r) for r in rows],
            'counts': counts,
        }
    finally:
        conn.close()


def update_diagnostic_lead(
    lead_id: int,
    status: Optional[str] = None,
    teacher_note: Optional[str] = None,
    handled_by: Optional[int] = None,
) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
    """Обновляет статус и заметку преподавателя по заявке с диагностики."""
    conn = get_db_connection()
    try:
        existing = conn.execute('SELECT * FROM diagnostic_leads WHERE id = ?', (lead_id,)).fetchone()
        if not existing:
            return False, 'Заявка не найдена.', None

        next_status = existing['status']
        if status is not None:
            clean_st = str(status).strip().lower()
            if clean_st not in DIAGNOSTIC_LEAD_STATUSES:
                return False, 'Недопустимый статус заявки.', None
            next_status = clean_st

        next_note = existing['teacher_note'] or ''
        if teacher_note is not None:
            next_note = _clean_lead_str(teacher_note, 600)

        next_handler = handled_by if handled_by is not None else existing['handled_by']
        now = now_utc_iso()
        with conn:
            conn.execute(
                '''
                UPDATE diagnostic_leads
                SET status = ?, teacher_note = ?, handled_by = ?, updated_at = ?
                WHERE id = ?
                ''',
                (next_status, next_note, next_handler, now, lead_id),
            )
        updated = conn.execute('SELECT * FROM diagnostic_leads WHERE id = ?', (lead_id,)).fetchone()
        return True, '', _serialize_diagnostic_lead(updated) if updated else None
    finally:
        conn.close()


def delete_diagnostic_lead(lead_id: int) -> bool:
    """Удаляет заявку с диагностики по ID."""
    conn = get_db_connection()
    try:
        with conn:
            cur = conn.execute('DELETE FROM diagnostic_leads WHERE id = ?', (lead_id,))
            return cur.rowcount > 0
    finally:
        conn.close()


# ============================================================================
# ЕЖЕМЕСЯЧНЫЙ ОТЧЁТ ПО РЕБЁНКУ ДЛЯ РОДИТЕЛЯ (УСЛОВИЕ: >= 4 ЗАНЯТИЙ)
# ============================================================================

_RU_MONTHS_NOM = {
    1: 'Январь', 2: 'Февраль', 3: 'Март', 4: 'Апрель',
    5: 'Май', 6: 'Июнь', 7: 'Июль', 8: 'Август',
    9: 'Сентябрь', 10: 'Октябрь', 11: 'Ноябрь', 12: 'Декабрь',
}

_RU_MONTHS_PREP = {
    1: 'январе', 2: 'феврале', 3: 'марте', 4: 'апреле',
    5: 'мае', 6: 'июне', 7: 'июле', 8: 'августе',
    9: 'сентябре', 10: 'октябре', 11: 'ноябре', 12: 'декабре',
}


def _extract_local_month_key(ts_str: Any, tz_offset_minutes: Optional[int] = None) -> Optional[str]:
    """Извлекает ключ месяца YYYY-MM из даты/времени в локальной таймзоне приложения."""
    if not ts_str:
        return None
    raw = str(ts_str).strip()
    if not raw:
        return None
    app_tz = get_app_timezone(tz_offset_minutes)
    try:
        iso = raw.replace(' ', 'T')
        if iso.endswith('Z'):
            dt = datetime.fromisoformat(iso[:-1]).replace(tzinfo=timezone.utc).astimezone(app_tz)
            return dt.strftime('%Y-%m')
        if '+' in iso[10:] or '-' in iso[10:]:
            dt = datetime.fromisoformat(iso).astimezone(app_tz)
            return dt.strftime('%Y-%m')
    except Exception:
        pass
    m = re.match(r'^(\d{4})-(\d{2})', raw)
    if m:
        yr, mo = int(m.group(1)), int(m.group(2))
        if 1 <= mo <= 12:
            return f'{yr:04d}-{mo:02d}'
    return None


def _format_month_label(month_key: str, prepositional: bool = False) -> str:
    """Форматирует YYYY-MM как 'Декабрь 2026' или 'декабре 2026'."""
    try:
        yr_s, mo_s = month_key.split('-')
        yr = int(yr_s)
        mo = int(mo_s)
        table = _RU_MONTHS_PREP if prepositional else _RU_MONTHS_NOM
        return f'{table.get(mo, month_key)} {yr}'
    except Exception:
        return month_key


def build_student_monthly_parent_report(
    student_id: int,
    month_str: Optional[str] = None,
    teacher_id: Optional[int] = None,
    tz_offset_minutes: Optional[int] = None,
    min_lessons: int = 4,
    teacher_comment: Optional[str] = None
) -> Optional[Dict[str, Any]]:
    """
    Формирует ежемесячный отчёт по ученику для родителя.
    Отчёт открывается/формируется только при условии, что в выбранном месяце
    прошло не меньше min_lessons (по умолчанию 4) занятий.
    """
    app_now = now_app_local(tz_offset_minutes)
    current_month = app_now.strftime('%Y-%m')
    target_month = current_month
    if month_str and re.match(r'^\d{4}-\d{2}$', str(month_str).strip()):
        try:
            mo_num = int(str(month_str).strip().split('-')[1])
            if 1 <= mo_num <= 12:
                target_month = str(month_str).strip()
        except Exception:
            pass

    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        u_row = cursor.execute(
            '''
            SELECT u.id, u.username, u.display_name, u.school_grade,
                   d.metrics_json, d.user_xp
            FROM users u
            LEFT JOIN user_data d ON d.user_id = u.id
            WHERE u.id = ?
            ''',
            (student_id,)
        ).fetchone()
        if not u_row:
            return None

        custom_name = get_teacher_student_alias(teacher_id, student_id, conn=conn) if teacher_id is not None else None
        student_name = custom_name or u_row['display_name'] or u_row['username']

        # 1. Занятия ученика (личные и групповые)
        lesson_rows = cursor.execute(
            f'''
            SELECT l.id, l.title, l.description, l.scheduled_at, l.duration_min,
                   l.is_completed, l.is_paid, COALESCE(l.is_trial, 0) AS is_trial, c.name AS class_name
            FROM lessons l
            JOIN classes c ON l.class_id = c.id
            {STUDENT_LESSONS_JOIN_WHERE}
            ORDER BY l.scheduled_at ASC
            ''',
            (student_id, student_id)
        ).fetchall()

        month_stats_map: Dict[str, Dict[str, int]] = {current_month: {'passed': 0, 'planned': 0}}
        target_passed_lessons: List[Dict[str, Any]] = []
        target_planned_count = 0

        for lr in lesson_rows:
            m_key = _extract_local_month_key(lr['scheduled_at'], tz_offset_minutes=tz_offset_minutes)
            if not m_key:
                continue
            if m_key not in month_stats_map:
                month_stats_map[m_key] = {'passed': 0, 'planned': 0}
            month_stats_map[m_key]['planned'] += 1
            passed = is_lesson_passed(lr['scheduled_at'], lr['is_completed'], tz_offset_minutes=tz_offset_minutes)
            if passed:
                month_stats_map[m_key]['passed'] += 1

            if m_key == target_month:
                target_planned_count += 1
                if passed:
                    target_passed_lessons.append({
                        'id': lr['id'],
                        'title': (lr['title'] or 'Занятие').strip(),
                        'scheduledAt': lr['scheduled_at'],
                        'durationMin': int(lr['duration_min'] or 60),
                        'className': lr['class_name'] or '',
                        'isPaid': bool(lr['is_paid']),
                        'isTrial': bool(lr['is_trial'])
                    })

        if target_month not in month_stats_map:
            month_stats_map[target_month] = {'passed': 0, 'planned': 0}

        available_months = [
            {
                'month': m_key,
                'label': _format_month_label(m_key, prepositional=False),
                'lessonsPassed': st['passed'],
                'lessonsPlanned': st['planned'],
                'eligible': st['passed'] >= min_lessons
            }
            for m_key, st in sorted(month_stats_map.items(), key=lambda item: item[0], reverse=True)
        ]

        lessons_passed = len(target_passed_lessons)
        eligible = lessons_passed >= min_lessons
        remaining_lessons = max(0, min_lessons - lessons_passed)
        month_label = _format_month_label(target_month, prepositional=False)
        month_prep_label = _format_month_label(target_month, prepositional=True)

        if not eligible:
            return {
                'eligible': False,
                'minLessonsRequired': min_lessons,
                'lessonsPassed': lessons_passed,
                'lessonsPlanned': target_planned_count,
                'remainingLessons': remaining_lessons,
                'month': target_month,
                'monthLabel': month_label,
                'studentId': student_id,
                'studentName': student_name,
                'availableMonths': available_months,
                'reason': f'Ежемесячный отчёт формируется при условии не менее {min_lessons} проведённых занятий в месяце (в {month_prep_label}: {lessons_passed} из {min_lessons}).',
                'summary': None,
                'formattedText': ''
            }

        # 2. Домашние задания и контрольные точки за выбранный месяц
        hw_rows = cursor.execute(
            '''
            SELECT DISTINCT h.id, h.title, h.subject, h.hw_type, h.pass_threshold,
                   h.tasks_json, h.deadline_at, h.created_at,
                   hs.status AS sub_status, hs.score AS sub_score, hs.max_score AS sub_max_score,
                   hs.submitted_at, hs.checked_at, hs.teacher_feedback
            FROM homeworks h
            JOIN classes c ON h.class_id = c.id
            LEFT JOIN class_members cm ON c.id = cm.class_id AND cm.student_id = ?
            LEFT JOIN homework_submissions hs ON hs.homework_id = h.id AND hs.student_id = ?
            WHERE COALESCE(h.is_deleted, 0) = 0
              AND (h.student_id = ? OR (h.student_id IS NULL AND cm.student_id IS NOT NULL))
            ORDER BY COALESCE(hs.submitted_at, h.deadline_at, h.created_at) DESC
            ''',
            (student_id, student_id, student_id)
        ).fetchall()

        hw_assigned = 0
        hw_completed = 0
        hw_checked = 0
        hw_percents: List[int] = []
        hw_items: List[Dict[str, Any]] = []
        checkpoints: List[Dict[str, Any]] = []

        for hr in hw_rows:
            ref_ts = hr['submitted_at'] or hr['checked_at'] or hr['deadline_at'] or hr['created_at']
            if _extract_local_month_key(ref_ts, tz_offset_minutes=tz_offset_minutes) != target_month:
                continue

            try:
                hw_tasks = json.loads(hr['tasks_json'] or '[]')
            except Exception:
                hw_tasks = []
            mandatory_cnt, _ = _split_homework_tasks_counts(hw_tasks)
            max_sc = int(hr['sub_max_score'] or 0) or (mandatory_cnt if mandatory_cnt > 0 else len(hw_tasks))
            sc = int(hr['sub_score'] or 0)
            st = hr['sub_status'] or 'not_started'
            hw_type = hr['hw_type'] or 'homework'

            if hw_type == 'checkpoint':
                if st in ('submitted', 'checked'):
                    thr = hr['pass_threshold'] if hr['pass_threshold'] is not None else DEFAULT_CHECKPOINT_PASS_THRESHOLD
                    cp_m = compute_checkpoint_metrics(sc, max_sc, thr)
                    checkpoints.append({
                        'title': hr['title'] or 'Контрольная точка',
                        'subject': hr['subject'] or 'Математика',
                        'score': sc,
                        'maxScore': max_sc,
                        'percent': cp_m['percent'],
                        'grade': cp_m['grade'],
                        'passed': cp_m['passed']
                    })
                continue

            hw_assigned += 1
            if st in ('submitted', 'checked'):
                hw_completed += 1
                if st == 'checked':
                    hw_checked += 1
                pct = round((sc / max_sc) * 100) if max_sc > 0 else 0
                hw_percents.append(pct)
            hw_items.append({
                'title': hr['title'] or 'Домашнее задание',
                'subject': hr['subject'] or 'Математика',
                'status': st,
                'score': sc,
                'maxScore': max_sc,
                'feedback': (hr['teacher_feedback'] or '').strip()
            })

        hw_avg_percent = round(sum(hw_percents) / len(hw_percents)) if hw_percents else None

        # 3. Самостоятельная практика в тренажёрах за выбранный месяц
        try:
            metrics = json.loads(u_row['metrics_json'] or '[]')
            if not isinstance(metrics, list):
                metrics = []
        except Exception:
            metrics = []

        trainer_attempts = 0
        trainer_correct = 0
        topic_stats: Dict[str, Dict[str, int]] = {}
        for m in metrics:
            if not isinstance(m, dict):
                continue
            if _extract_local_month_key(m.get('timestamp'), tz_offset_minutes=tz_offset_minutes) != target_month:
                continue
            trainer_attempts += 1
            is_ok = bool(m.get('correct'))
            if is_ok:
                trainer_correct += 1
            topic_name = _clean_lead_str(m.get('skill') or m.get('subject') or 'Практика', 80) or 'Практика'
            if topic_name not in topic_stats:
                topic_stats[topic_name] = {'total': 0, 'correct': 0}
            topic_stats[topic_name]['total'] += 1
            if is_ok:
                topic_stats[topic_name]['correct'] += 1

        trainer_accuracy = round((trainer_correct / trainer_attempts) * 100) if trainer_attempts > 0 else None

        ranked_topics = []
        for t_name, st_vals in topic_stats.items():
            tot = st_vals['total']
            cor = st_vals['correct']
            acc = round((cor / tot) * 100) if tot > 0 else 0
            ranked_topics.append({'topic': t_name, 'total': tot, 'correct': cor, 'accuracy': acc})

        strong_topics = [
            t for t in sorted(ranked_topics, key=lambda x: (-x['accuracy'], -x['total']))
            if t['total'] >= 2 and t['accuracy'] >= 75
        ][:3]
        growth_topics = [
            t for t in sorted(ranked_topics, key=lambda x: (x['accuracy'], -x['total']))
            if t['total'] >= 2 and t['accuracy'] < 70
        ][:3]

        # 4. Уникальные темы проведённых уроков месяца
        seen_topics = set()
        topics_covered = []
        for les in target_passed_lessons:
            title_clean = les['title']
            if title_clean and title_clean not in seen_topics:
                seen_topics.add(title_clean)
                topics_covered.append(title_clean)

        # 5. Биллинг ученика (передаём открытый conn)
        billing = get_student_billing(student_id, conn=conn, tz_offset_minutes=tz_offset_minutes)

        # 6. Готовый текст отчёта в 1 клик для мессенджера
        lines = [
            f'📊 Ежемесячный отчёт по обучению · {student_name}',
            f'Период: {month_label}',
            '',
            f'📅 Занятия: проведено {lessons_passed} (по плану в месяце: {target_planned_count})'
        ]
        if topics_covered:
            topics_preview = ', '.join(topics_covered[:6])
            if len(topics_covered) > 6:
                topics_preview += f' и ещё {len(topics_covered) - 6}'
            lines.append(f'📚 Ключевые темы уроков: {topics_preview}')

        if hw_assigned > 0:
            hw_line = f'📝 Домашние задания: выполнено {hw_completed} из {hw_assigned}'
            if hw_avg_percent is not None:
                hw_line += f' (средний результат: {hw_avg_percent}%)'
            lines.append(hw_line)
        else:
            lines.append('📝 Домашние задания: в этом месяце не назначались')

        if trainer_attempts > 0:
            lines.append(
                f'🎯 Самостоятельная практика на платформе: {trainer_attempts} задач, точность {trainer_accuracy}%'
            )

        if strong_topics:
            lines.append('✅ Получается уверенно: ' + ', '.join(f"{t['topic']} ({t['accuracy']}%)" for t in strong_topics))
        if growth_topics:
            lines.append('🔎 На что делаем упор дальше: ' + ', '.join(f"{t['topic']} ({t['accuracy']}%)" for t in growth_topics))

        if checkpoints:
            cp_passed_cnt = sum(1 for c in checkpoints if c['passed'])
            lines.append(f'🏁 Контрольные точки: сдано {cp_passed_cnt} из {len(checkpoints)}')

        unpaid_cnt = int(billing.get('unpaidLessons') or 0)
        debt_amt = int(billing.get('debtAmount') or 0)
        prepaid_cnt = int(billing.get('prepaidLessons') or 0)
        if unpaid_cnt > 0:
            lines.append(f'💳 По оплате: к оплате {unpaid_cnt} зан. ({debt_amt:,} ₽)'.replace(',', ' '))
        elif prepaid_cnt > 0:
            lines.append(f'💳 По оплате: всё оплачено, аванс +{prepaid_cnt} зан.')
        else:
            lines.append('💳 По оплате: задолженности нет')

        clean_comment = _clean_lead_str(teacher_comment, 500)
        if clean_comment:
            lines.append('')
            lines.append(f'💬 Комментарий преподавателя: {clean_comment}')

        summary = {
            'lessonsPassed': lessons_passed,
            'lessonsPlanned': target_planned_count,
            'topicsCovered': topics_covered,
            'hwAssigned': hw_assigned,
            'hwCompleted': hw_completed,
            'hwChecked': hw_checked,
            'hwAveragePercent': hw_avg_percent,
            'hwItems': hw_items[:8],
            'trainerAttempts': trainer_attempts,
            'trainerCorrect': trainer_correct,
            'trainerAccuracy': trainer_accuracy,
            'strongTopics': strong_topics,
            'growthTopics': growth_topics,
            'checkpointsCount': len(checkpoints),
            'checkpointsPassed': sum(1 for c in checkpoints if c['passed']),
            'checkpoints': checkpoints[:5],
            'billing': {
                'passedLessons': billing.get('passedLessons', 0),
                'paidLessons': billing.get('paidLessons', 0),
                'unpaidLessons': unpaid_cnt,
                'debtAmount': debt_amt,
                'prepaidLessons': prepaid_cnt,
                'lessonPrice': billing.get('lessonPrice', 700),
            }
        }

        return {
            'eligible': True,
            'minLessonsRequired': min_lessons,
            'lessonsPassed': lessons_passed,
            'lessonsPlanned': target_planned_count,
            'remainingLessons': 0,
            'month': target_month,
            'monthLabel': month_label,
            'studentId': student_id,
            'studentName': student_name,
            'availableMonths': available_months,
            'summary': summary,
            'formattedText': '\n'.join(lines)
        }
    finally:
        conn.close()


# ============================================================================
# TELEGRAM-НАПОМИНАНИЯ ДЛЯ ЗАРЕГИСТРИРОВАННЫХ УЧЕНИКОВ
# ============================================================================

ALLOWED_LESSON_LEAD_MINUTES = (30, 60, 120, 1440)


def _format_tg_link_row(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        'userId': row['user_id'],
        'telegramId': row['telegram_id'],
        'telegramUsername': row['telegram_username'] or '',
        'displayName': row['display_name'] if 'display_name' in row.keys() else '',
        'username': row['username'] if 'username' in row.keys() else '',
        'remindLessons': bool(row['remind_lessons']),
        'remindHw': bool(row['remind_hw']),
        'lessonLeadMin': int(row['lesson_lead_min'] or 60),
        'hwRemindHour': int(row['hw_remind_hour'] if row['hw_remind_hour'] is not None else 18),
    }


def _parse_naive_local_dt(raw: Any) -> Optional[datetime]:
    s = str(raw or '').strip()
    if not s:
        return None
    s = s.replace(' ', 'T')
    if s.endswith('Z'):
        s = s[:-1]
    for fmt in ('%Y-%m-%dT%H:%M:%S', '%Y-%m-%dT%H:%M', '%Y-%m-%d'):
        try:
            return datetime.strptime(s[:len(fmt) + 2].split('.')[0].split('+')[0], fmt)
        except Exception:
            continue
    return None


def link_telegram_by_parent_code(
    telegram_id: int,
    telegram_username: str,
    parent_code: str,
) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
    code = str(parent_code or '').strip().upper()
    if not code:
        return False, 'Введите код ученика вида STU-XXXXX.', None

    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            """
            SELECT id, username, display_name, role, parent_code
            FROM users
            WHERE UPPER(parent_code) = ? AND (role = 'student' OR role IS NULL)
            """,
            (code,),
        )
        student = cursor.fetchone()
        if not student:
            return False, 'Ученик с таким кодом не найден. Проверьте код в профиле на сайте (вида STU-XXXXX).', None

        now_iso = now_utc_iso()
        with conn:
            # Удаляем старые привязки этого telegram_id или этого student_id, чтобы не было конфликта UNIQUE
            conn.execute(
                'DELETE FROM telegram_links WHERE telegram_id = ? OR user_id = ?',
                (int(telegram_id), int(student['id'])),
            )
            conn.execute(
                """
                INSERT INTO telegram_links (
                    user_id, telegram_id, telegram_username,
                    remind_lessons, remind_hw, lesson_lead_min, hw_remind_hour,
                    created_at, updated_at
                ) VALUES (?, ?, ?, 1, 1, 60, 18, ?, ?)
                """,
                (int(student['id']), int(telegram_id), str(telegram_username or '').strip(), now_iso, now_iso),
            )

        cursor.execute(
            """
            SELECT tl.*, u.display_name, u.username
            FROM telegram_links tl
            JOIN users u ON u.id = tl.user_id
            WHERE tl.telegram_id = ?
            """,
            (int(telegram_id),),
        )
        row = cursor.fetchone()
        return True, 'Аккаунт успешно привязан.', _format_tg_link_row(row) if row else None
    finally:
        conn.close()


def get_telegram_link_by_tg_id(telegram_id: int) -> Optional[Dict[str, Any]]:
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            """
            SELECT tl.*, u.display_name, u.username
            FROM telegram_links tl
            JOIN users u ON u.id = tl.user_id
            WHERE tl.telegram_id = ?
            """,
            (int(telegram_id),),
        )
        row = cursor.fetchone()
        return _format_tg_link_row(row) if row else None
    finally:
        conn.close()


def unlink_telegram_by_tg_id(telegram_id: int) -> bool:
    conn = get_db_connection()
    try:
        with conn:
            cur = conn.execute('DELETE FROM telegram_links WHERE telegram_id = ?', (int(telegram_id),))
            return cur.rowcount > 0
    finally:
        conn.close()


def update_telegram_reminder_prefs(
    telegram_id: int,
    remind_lessons: Optional[bool] = None,
    remind_hw: Optional[bool] = None,
    lesson_lead_min: Optional[int] = None,
) -> Optional[Dict[str, Any]]:
    updates: List[str] = []
    params: List[Any] = []
    if remind_lessons is not None:
        updates.append('remind_lessons = ?')
        params.append(1 if remind_lessons else 0)
    if remind_hw is not None:
        updates.append('remind_hw = ?')
        params.append(1 if remind_hw else 0)
    if lesson_lead_min is not None and int(lesson_lead_min) in ALLOWED_LESSON_LEAD_MINUTES:
        updates.append('lesson_lead_min = ?')
        params.append(int(lesson_lead_min))

    if updates:
        updates.append('updated_at = ?')
        params.append(now_utc_iso())
        params.append(int(telegram_id))
        conn = get_db_connection()
        try:
            with conn:
                conn.execute(
                    f"UPDATE telegram_links SET {', '.join(updates)} WHERE telegram_id = ?",
                    params,
                )
        finally:
            conn.close()

    return get_telegram_link_by_tg_id(telegram_id)


def get_student_upcoming_summary_for_tg(telegram_id: int) -> Optional[Dict[str, Any]]:
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            """
            SELECT tl.*, u.display_name, u.username, u.tz_offset_min
            FROM telegram_links tl
            JOIN users u ON u.id = tl.user_id
            WHERE tl.telegram_id = ?
            """,
            (int(telegram_id),),
        )
        link = cursor.fetchone()
        if not link:
            return None

        student_id = int(link['user_id'])
        tz_off = link['tz_offset_min']
        now_local = now_app_local(tz_off).replace(tzinfo=None)
        horizon = now_local + timedelta(days=7)

        cursor.execute(
            f"""
            SELECT l.id, l.title, l.scheduled_at, l.duration_min, l.is_completed,
                   c.name as class_name
            FROM lessons l
            JOIN classes c ON l.class_id = c.id
            {STUDENT_LESSONS_JOIN_WHERE}
              AND COALESCE(l.is_completed, 0) = 0
            ORDER BY l.scheduled_at ASC
            """,
            (student_id, student_id),
        )
        upcoming_lessons: List[Dict[str, Any]] = []
        for lr in cursor.fetchall():
            dt = _parse_naive_local_dt(lr['scheduled_at'])
            if dt and now_local <= dt <= horizon:
                upcoming_lessons.append({
                    'id': lr['id'],
                    'title': lr['title'],
                    'className': lr['class_name'],
                    'scheduledAt': dt.strftime('%d.%m %H:%M'),
                    'durationMin': int(lr['duration_min'] or 60),
                })

        all_hw = get_student_homeworks(student_id)
        unfinished_hw: List[Dict[str, Any]] = []
        for hw in all_hw:
            st = (hw.get('submission') or {}).get('status') or 'not_started'
            if st in ('submitted', 'checked'):
                continue
            dl_dt = _parse_naive_local_dt(hw.get('deadlineAt'))
            unfinished_hw.append({
                'id': hw['id'],
                'title': hw['title'],
                'subject': hw['subject'],
                'deadline': dl_dt.strftime('%d.%m %H:%M') if dl_dt else '',
                'overdue': bool(dl_dt and dl_dt < now_local),
                'status': st,
            })

        return {
            'link': _format_tg_link_row(link),
            'lessons': upcoming_lessons[:6],
            'homeworks': unfinished_hw[:8],
            'totalUnfinishedHw': len(unfinished_hw),
        }
    finally:
        conn.close()


def get_due_telegram_reminders() -> List[Dict[str, Any]]:
    """Возвращает список ещё не отправленных напоминаний о ближайших уроках и несделанных ДЗ."""
    conn = get_db_connection()
    due: List[Dict[str, Any]] = []
    try:
        cursor = conn.cursor()
        cursor.execute(
            """
            SELECT tl.*, u.display_name, u.tz_offset_min
            FROM telegram_links tl
            JOIN users u ON u.id = tl.user_id
            WHERE tl.remind_lessons = 1 OR tl.remind_hw = 1
            """
        )
        links = cursor.fetchall()
        if not links:
            return []

        cursor.execute('SELECT dedupe_key FROM telegram_reminder_logs')
        sent_keys = {r['dedupe_key'] for r in cursor.fetchall()}

        for link in links:
            student_id = int(link['user_id'])
            tg_id = int(link['telegram_id'])
            tz_off = link['tz_offset_min']
            lead_min = int(link['lesson_lead_min'] or 60)
            hw_hour = int(link['hw_remind_hour'] if link['hw_remind_hour'] is not None else 18)
            now_local = now_app_local(tz_off).replace(tzinfo=None)

            if link['remind_lessons']:
                window_end = now_local + timedelta(minutes=lead_min)
                cursor.execute(
                    f"""
                    SELECT l.id, l.title, l.scheduled_at, l.duration_min, c.name as class_name
                    FROM lessons l
                    JOIN classes c ON l.class_id = c.id
                    {STUDENT_LESSONS_JOIN_WHERE}
                      AND COALESCE(l.is_completed, 0) = 0
                    ORDER BY l.scheduled_at ASC
                    """,
                    (student_id, student_id),
                )
                for lr in cursor.fetchall():
                    dt = _parse_naive_local_dt(lr['scheduled_at'])
                    if not dt or not (now_local < dt <= window_end):
                        continue
                    dkey = f"lesson:{lr['id']}:{tg_id}:{lead_min}:{lr['scheduled_at']}"
                    if dkey in sent_keys:
                        continue
                    mins_left = max(1, int((dt - now_local).total_seconds() // 60))
                    due.append({
                        'dedupeKey': dkey,
                        'telegramId': tg_id,
                        'type': 'lesson',
                        'displayName': link['display_name'],
                        'title': lr['title'],
                        'className': lr['class_name'],
                        'scheduledAt': dt.strftime('%d.%m в %H:%M'),
                        'durationMin': int(lr['duration_min'] or 60),
                        'minutesLeft': mins_left,
                    })

            if link['remind_hw'] and hw_hour <= now_local.hour <= 22:
                today_str = now_local.strftime('%Y-%m-%d')
                dkey = f"hw_daily:{student_id}:{today_str}"
                if dkey not in sent_keys:
                    all_hw = get_student_homeworks(student_id)
                    unfinished = []
                    for hw in all_hw:
                        st = (hw.get('submission') or {}).get('status') or 'not_started'
                        if st in ('submitted', 'checked'):
                            continue
                        dl_dt = _parse_naive_local_dt(hw.get('deadlineAt'))
                        unfinished.append({
                            'id': hw['id'],
                            'title': hw['title'],
                            'subject': hw['subject'],
                            'deadline': dl_dt.strftime('%d.%m %H:%M') if dl_dt else '',
                            'overdue': bool(dl_dt and dl_dt < now_local),
                        })
                    if unfinished:
                        due.append({
                            'dedupeKey': dkey,
                            'telegramId': tg_id,
                            'type': 'homework',
                            'displayName': link['display_name'],
                            'items': unfinished[:6],
                            'totalCount': len(unfinished),
                        })

        return due
    finally:
        conn.close()


def mark_telegram_reminders_sent(dedupe_keys: List[str]) -> int:
    clean = [str(k).strip() for k in (dedupe_keys or []) if str(k).strip()]
    if not clean:
        return 0
    now_iso = now_utc_iso()
    conn = get_db_connection()
    try:
        with conn:
            conn.executemany(
                'INSERT OR IGNORE INTO telegram_reminder_logs (dedupe_key, sent_at) VALUES (?, ?)',
                [(k, now_iso) for k in clean],
            )
            # Очищаем очень старые записи (> 60 дней), чтобы таблица не разрасталась
            cutoff = (datetime.now(timezone.utc) - timedelta(days=60)).isoformat()
            conn.execute('DELETE FROM telegram_reminder_logs WHERE sent_at < ?', (cutoff,))
        return len(clean)
    finally:
        conn.close()


