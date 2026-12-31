"""
Образовательная платформа «Знания»
Сервер приложения на Flask для локальной разработки и запуска проекта (включая хостинг PythonAnywhere).

Использование:
    python main.py
    python main.py --port 8080
    python main.py --host 0.0.0.0 --port 5000 --debug
"""

import os
import sys
import secrets
import argparse
import mimetypes
from datetime import datetime, timedelta
from pathlib import Path
from flask import Flask, send_from_directory, abort, render_template_string, request, jsonify, session, redirect

import db

# Гарантируем корректные MIME-типы для Windows
mimetypes.add_type('text/javascript', '.js')
mimetypes.add_type('text/css', '.css')
mimetypes.add_type('image/svg+xml', '.svg')
mimetypes.add_type('image/webp', '.webp')
mimetypes.add_type('application/json', '.json')
mimetypes.add_type('font/woff2', '.woff2')
mimetypes.add_type('font/woff', '.woff')
mimetypes.add_type('font/ttf', '.ttf')

BASE_DIR = Path(__file__).resolve().parent

app = Flask(
    __name__,
    static_folder=None  # Отключаем дефолтный /static, чтобы раздавать файлы из корня проекта
)

def _load_or_create_secret_key() -> str:
    """Возвращает SECRET_KEY из окружения или читает/создаёт локальный скрытый файл ключа."""
    env_key = os.environ.get('SECRET_KEY', '').strip()
    if env_key:
        return env_key
    key_file = BASE_DIR / '.flask_secret_key'
    try:
        if key_file.is_file():
            stored = key_file.read_text(encoding='utf-8').strip()
            if stored:
                return stored
        new_key = secrets.token_hex(32)
        key_file.write_text(new_key, encoding='utf-8')
        return new_key
    except OSError:
        return secrets.token_hex(32)


# Секретный ключ для подписанных cookies сессии (минимальное использование RAM/диска)
app.secret_key = _load_or_create_secret_key()
app.config['SESSION_COOKIE_HTTPONLY'] = True
app.config['SESSION_COOKIE_SAMESITE'] = 'Lax'
app.config['SESSION_COOKIE_SECURE'] = os.environ.get('SESSION_COOKIE_SECURE', '').strip().lower() in ('1', 'true', 'yes')
app.config['PERMANENT_SESSION_LIFETIME'] = timedelta(days=30)

# Универсальный in-memory ограничитель частоты запросов (защита от перебора и спама)
_RATE_LIMIT_BUCKETS = {}


def _get_client_ip() -> str:
    return (request.headers.get('X-Forwarded-For') or request.remote_addr or '').split(',')[0].strip() or 'unknown'


def _is_rate_limited(bucket_name: str, key: str, limit: int, window_sec: int) -> bool:
    """Ограничивает частоту запросов в скользящем окне по (bucket_name, key)."""
    now_ts = datetime.utcnow().timestamp()
    bucket = _RATE_LIMIT_BUCKETS.setdefault(bucket_name, {})
    recent = [ts for ts in bucket.get(key, []) if now_ts - ts < window_sec]
    if len(recent) >= limit:
        bucket[key] = recent
        return True
    recent.append(now_ts)
    bucket[key] = recent
    if len(bucket) > 1000:
        stale = [k for k, stamps in bucket.items() if not stamps or (now_ts - stamps[-1]) >= window_sec]
        for k in stale:
            bucket.pop(k, None)
    return False

# Инициализируем SQLite таблицы при старте и архивируем старые Д/З (> 30 дней)
db.init_db()
try:
    db.archive_old_homeworks(days=30)
except Exception:
    pass

PUBLIC_STATIC_DIRS = {'assets', 'css', 'js', 'pages', 'tasks', 'inf_moduls', 'math_moduls'}
PUBLIC_ROOT_FILES = {'robots.txt', 'sitemap.xml', 'llms.txt'}
PUBLIC_ROOT_EXTENSIONS = {'.html', '.htm', '.css', '.ico', '.svg', '.png', '.jpg', '.jpeg', '.webp', '.webmanifest'}
PUBLIC_ASSET_EXTENSIONS = {
    '.html', '.htm', '.css', '.js', '.mjs', '.json',
    '.svg', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico',
    '.woff', '.woff2', '.ttf', '.eot',
    '.mp4', '.webm', '.mp3', '.wav'
}


def is_safe_path(target_path: Path) -> bool:
    """Проверяет, что путь находится внутри BASE_DIR и не обращается к скрытым файлам."""
    try:
        resolved = target_path.resolve()
        # Проверка выхода за пределы рабочей директории
        rel = resolved.relative_to(BASE_DIR)
        # Блокировка доступа к скрытым файлам и системным папкам (.git, .vscode, .env и т.д.)
        for part in rel.parts:
            if part.startswith('.') and part not in ('.', '..'):
                return False
        return True
    except (ValueError, RuntimeError):
        return False


def is_public_file(target_path: Path) -> bool:
    """Разрешает раздачу только публичных веб-страниц и статических ассетов."""
    if not is_safe_path(target_path):
        return False
    try:
        rel = target_path.resolve().relative_to(BASE_DIR)
    except (ValueError, RuntimeError):
        return False

    parts = rel.parts
    if not parts:
        return False

    if len(parts) == 1:
        name_lower = parts[0].lower()
        if name_lower in PUBLIC_ROOT_FILES:
            return True
        return target_path.suffix.lower() in PUBLIC_ROOT_EXTENSIONS

    if parts[0].lower() not in PUBLIC_STATIC_DIRS:
        return False
    return target_path.suffix.lower() in PUBLIC_ASSET_EXTENSIONS


def parse_tz_offset():
    """Читает смещение часового пояса клиента в минутах (JS Date.getTimezoneOffset) из query или заголовка."""
    raw = request.args.get('tzOffset') or request.headers.get('X-TZ-Offset')
    if raw is None or str(raw).strip() == '':
        return None
    try:
        val = int(str(raw).strip())
        if -720 <= val <= 840:
            return val
    except (ValueError, TypeError):
        pass
    return None


def check_teacher_auth():
    """Проверяет авторизацию учителя. Возвращает (teacher_user, None) или (None, (json_response, status_code))."""
    user_id = session.get('user_id')
    if not user_id:
        return None, (jsonify({'success': False, 'error': 'Требуется авторизация.'}), 401)
    user = db.get_user_by_id(user_id)
    if not user or user.get('role') not in ('teacher', 'admin'):
        return None, (jsonify({'success': False, 'error': 'Доступ разрешён только учителям.'}), 403)
    return user, None


def check_admin_auth():
    """Проверяет авторизацию администратора. Возвращает (admin_user, None) или (None, (json_response, status_code))."""
    user_id = session.get('user_id')
    if not user_id:
        return None, (jsonify({'success': False, 'error': 'Требуется авторизация.'}), 401)
    user = db.get_user_by_id(user_id)
    if not user or user.get('role') != 'admin':
        return None, (jsonify({'success': False, 'error': 'Доступ разрешён только администратору.'}), 403)
    return user, None


def check_parent_auth():
    """Проверяет авторизацию родителя. Возвращает (parent_user, None) или (None, (json_response, status_code))."""
    user_id = session.get('user_id')
    if not user_id:
        return None, (jsonify({'success': False, 'error': 'Требуется авторизация.'}), 401)
    user = db.get_user_by_id(user_id)
    if not user or user.get('role') != 'parent':
        return None, (jsonify({'success': False, 'error': 'Доступ разрешён только родителям.'}), 403)
    return user, None


def get_authenticated_teacher():
    """Возвращает данные учителя, если текущая сессия авторизована и имеет роль учителя или администратора."""
    user_id = session.get('user_id')
    if not user_id:
        return None
    user = db.get_user_by_id(user_id)
    if not user or user.get('role') not in ('teacher', 'admin'):
        return None
    return user


# ============================================================================
# API МАРШРУТЫ: АУТЕНТИФИКАЦИЯ И СИНХРОНИЗАЦИЯ С БД
# ============================================================================

@app.route('/api/auth/me', methods=['GET'])
def api_auth_me():
    """Проверка текущего статуса авторизации."""
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({'loggedIn': False})

    user = db.get_user_by_id(user_id)
    if not user:
        session.clear()
        return jsonify({'loggedIn': False})

    role = user.get('role', 'student')
    tariff = db.get_teacher_tariff(user) if role in ('teacher', 'admin') else None
    user_resp = {
        'id': user['id'],
        'username': user['username'],
        'displayName': user['display_name'],
        'role': role,
        'teacherTier': user.get('teacher_tier') or user.get('teacherTier') or 'basic',
        'createdAt': user['created_at'],
        'lastLogin': user['last_login'],
        'parentCode': user.get('parent_code') or user.get('parentCode'),
        'schoolGrade': user.get('school_grade') or user.get('schoolGrade') or '',
        'tzOffsetMin': user.get('tz_offset_min') if user.get('tz_offset_min') is not None else None
    }
    if tariff is not None:
        user_resp['tariff'] = tariff
    if role == 'parent':
        user_resp['linkedStudents'] = db.get_linked_students_for_parent(user['id'])

    return jsonify({
        'loggedIn': True,
        'user': user_resp
    })


@app.route('/api/auth/register', methods=['POST'])
def api_auth_register():
    """Регистрация нового пользователя (Ученик или Родитель)."""
    payload = request.get_json(silent=True) or {}
    username = str(payload.get('username', '')).strip()
    password = str(payload.get('password', ''))
    display_name = str(payload.get('displayName', '')).strip() or None
    requested_role = str(payload.get('role', 'student')).strip().lower()
    parent_code = str(payload.get('parentCode', '')).strip().upper() if payload.get('parentCode') else None

    if not username or not password:
        return jsonify({'success': False, 'error': 'Заполните логин и пароль.'}), 400

    if _is_rate_limited('auth_register', _get_client_ip(), limit=8, window_sec=600):
        return jsonify({'success': False, 'error': 'Слишком много попыток регистрации. Подождите несколько минут.'}), 429

    role = 'parent' if requested_role == 'parent' else 'student'

    # Если родитель указал код ребёнка, проверяем существование ученика перед регистрацией
    student_to_link = None
    if role == 'parent' and parent_code:
        student_to_link = db.get_student_by_parent_code(parent_code)
        if not student_to_link:
            return jsonify({'success': False, 'error': f'Ученик с кодом {parent_code} не найден. Проверьте правильность кода ребёнка.'}), 400

    try:
        user = db.create_user(
            username=username,
            password=password,
            display_name=display_name,
            initial_data=None,
            role=role
        )
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400
    except Exception as e:
        return jsonify({'success': False, 'error': 'Внутренняя ошибка сервера при регистрации.'}), 500

    # Если регистрировался родитель с кодом ребёнка — привязываем
    if role == 'parent' and student_to_link:
        db.link_parent_to_student(user['id'], student_to_link['id'])

    # Авторизуем пользователя в сессии
    session.permanent = True
    session['user_id'] = user['id']
    session['role'] = user.get('role', 'student')

    user_resp = {
        'id': user['id'],
        'username': user['username'],
        'displayName': user['display_name'],
        'role': user.get('role', 'student'),
        'parentCode': user.get('parent_code') or user.get('parentCode'),
        'schoolGrade': user.get('school_grade') or user.get('schoolGrade') or '',
        'createdAt': user['created_at']
    }
    if role == 'parent':
        user_resp['linkedStudents'] = db.get_linked_students_for_parent(user['id'])

    return jsonify({
        'success': True,
        'user': user_resp
    })


@app.route('/api/auth/login', methods=['POST'])
def api_auth_login():
    """Вход пользователя в систему."""
    payload = request.get_json(silent=True) or {}
    username = str(payload.get('username', '')).strip()
    password = str(payload.get('password', ''))

    if not username or not password:
        return jsonify({'success': False, 'error': 'Введите имя пользователя и пароль.'}), 400

    login_key = f"{_get_client_ip()}|{username.lower()}"
    if _is_rate_limited('auth_login', login_key, limit=10, window_sec=300):
        return jsonify({'success': False, 'error': 'Слишком много попыток входа. Подождите 5 минут.'}), 429

    user = db.authenticate_user(username, password)
    if not user:
        return jsonify({'success': False, 'error': 'Неверный логин или пароль.'}), 401

    session.permanent = True
    session['user_id'] = user['id']
    session['role'] = user.get('role', 'student')

    user_data = db.get_user_data(user['id'])
    role = user.get('role', 'student')

    user_resp = {
        'id': user['id'],
        'username': user['username'],
        'displayName': user['display_name'],
        'role': role,
        'teacherTier': user.get('teacher_tier') or user.get('teacherTier') or 'basic',
        'parentCode': user.get('parent_code') or user.get('parentCode'),
        'schoolGrade': user.get('school_grade') or user.get('schoolGrade') or '',
        'tzOffsetMin': user.get('tz_offset_min') if user.get('tz_offset_min') is not None else None
    }
    if role in ('teacher', 'admin'):
        user_resp['tariff'] = db.get_teacher_tariff(user)
    if role == 'parent':
        user_resp['linkedStudents'] = db.get_linked_students_for_parent(user['id'])

    return jsonify({
        'success': True,
        'user': user_resp,
        'data': user_data
    })


@app.route('/api/auth/logout', methods=['POST'])
def api_auth_logout():
    """Выход из аккаунта (очистка сессионной куки)."""
    session.clear()
    return jsonify({'success': True})


@app.route('/api/auth/change-password', methods=['POST'])
def api_auth_change_password():
    """Смена пароля текущим авторизованным пользователем."""
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({'success': False, 'error': 'Требуется авторизация.'}), 401
    if _is_rate_limited('change_password', f"{_get_client_ip()}|{user_id}", limit=8, window_sec=600):
        return jsonify({'success': False, 'error': 'Слишком много попыток. Подождите несколько минут.'}), 429

    payload = request.get_json(silent=True) or {}
    current_password = str(payload.get('currentPassword', ''))
    new_password = str(payload.get('newPassword', ''))
    if not current_password or not new_password:
        return jsonify({'success': False, 'error': 'Заполните текущий и новый пароль.'}), 400

    user = db.get_user_by_id(user_id)
    if not user or not db.authenticate_user(user['username'], current_password):
        return jsonify({'success': False, 'error': 'Текущий пароль указан неверно.'}), 400

    try:
        ok = db.reset_user_password_by_id(user_id, new_password)
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400

    if not ok:
        return jsonify({'success': False, 'error': 'Не удалось обновить пароль.'}), 500
    return jsonify({'success': True, 'message': 'Пароль успешно обновлён.'})


@app.route('/api/user/data', methods=['GET'])
def api_get_user_data():
    """Получение прогресса авторизованного пользователя из БД."""
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({'success': False, 'error': 'Требуется авторизация.'}), 401

    data = db.get_user_data(user_id)
    if not data:
        return jsonify({'success': False, 'error': 'Данные пользователя не найдены.'}), 404

    return jsonify({'success': True, 'data': data})


@app.route('/api/user/sync', methods=['POST'])
def api_sync_user_data():
    """Сохранение/синхронизация прогресса пользователя в SQLite."""
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({'success': False, 'error': 'Требуется авторизация.'}), 401

    payload = request.get_json(silent=True) or {}
    try:
        updated_at = db.save_user_data(user_id, payload)
        return jsonify({'success': True, 'updatedAt': updated_at})
    except Exception as e:
        return jsonify({'success': False, 'error': 'Ошибка сохранения данных в БД.'}), 500


@app.route('/api/user/profile', methods=['POST', 'PUT'])
def api_update_user_profile():
    """Обновление настроек профиля (отображаемое имя)."""
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({'success': False, 'error': 'Требуется авторизация.'}), 401

    payload = request.get_json(silent=True) or {}
    display_name = payload.get('displayName') or payload.get('userName')
    if not display_name or not isinstance(display_name, str) or not display_name.strip():
        return jsonify({'success': False, 'error': 'Не указано имя.'}), 400

    try:
        db.update_user_display_name(user_id, display_name)
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400

    user = db.get_user_by_id(user_id)
    return jsonify({'success': True, 'displayName': user['display_name']})


# ============================================================================
# API МАРШРУТЫ: АДМИН-ПАНЕЛЬ УЧИТЕЛЯ (КЛАССЫ, ДОСЬЕ, ЛЕНТА ЗАДАНИЙ)
# ============================================================================

@app.route('/api/site-settings', methods=['GET'])
def api_get_site_settings():
    """Публичные настройки оформления сайта (включён ли новогодний декор)."""
    settings = db.get_site_settings()
    resp = jsonify({
        'success': True,
        'settings': {
            'newYearDecor': bool(settings.get('newYearDecor', True))
        }
    })
    resp.headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
    return resp


@app.route('/api/admin/site-settings', methods=['POST', 'PUT'])
def api_update_site_settings():
    """Обновление глобальных настроек оформления сайта (только для администратора)."""
    admin, err = check_admin_auth()
    if err:
        return err

    payload = request.get_json(silent=True) or {}
    if 'newYearDecor' not in payload or not isinstance(payload.get('newYearDecor'), bool):
        return jsonify({'success': False, 'error': 'Поле newYearDecor должно быть логическим значением.'}), 400

    settings = db.set_new_year_decor_enabled(payload['newYearDecor'], updated_by=admin['id'])
    return jsonify({
        'success': True,
        'settings': settings
    })


@app.route('/api/teacher/dashboard', methods=['GET'])
def api_teacher_dashboard():
    """Сводные показатели аналитики для кабинета учителя."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    stats = db.get_teacher_dashboard_stats(teacher['id'])
    tariff = db.get_teacher_tariff(teacher)
    resp_data = {
        'success': True,
        'stats': stats,
        'teacher': {
            'id': teacher['id'],
            'username': teacher['username'],
            'displayName': teacher['display_name'],
            'role': teacher.get('role', 'teacher'),
            'teacherTier': tariff['tier'],
            'tariff': tariff
        }
    }
    if teacher.get('role') == 'admin':
        resp_data['siteSettings'] = db.get_site_settings()
    return jsonify(resp_data)


@app.route('/api/teacher/classes', methods=['GET'])
def api_teacher_classes():
    """Список классов учителя."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    classes = db.get_teacher_classes(teacher['id'])
    return jsonify({'success': True, 'classes': classes})


@app.route('/api/teacher/classes', methods=['POST'])
def api_teacher_create_class():
    """Создание нового класса."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    payload = request.get_json(silent=True) or {}
    name = str(payload.get('name', '')).strip()
    description = str(payload.get('description', '')).strip()

    try:
        new_class = db.create_class(
            teacher['id'],
            name,
            description,
            enforce_limits=(teacher.get('role') != 'admin')
        )
        return jsonify({'success': True, 'class': new_class})
    except db.TariffLimitError as e:
        return jsonify({'success': False, 'error': str(e), 'code': e.code}), 403
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400


@app.route('/api/teacher/classes/<int:class_id>', methods=['GET'])
def api_teacher_get_class(class_id: int):
    """Детальная информация о классе и список его учеников."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    tid = None if teacher.get('role') == 'admin' else teacher['id']
    data = db.get_class_details(class_id, tid, viewer_teacher_id=teacher['id'], tz_offset_minutes=parse_tz_offset())
    if not data:
        return jsonify({'success': False, 'error': 'Класс не найден.'}), 404
    return jsonify({'success': True, 'class': data})


@app.route('/api/teacher/classes/<int:class_id>', methods=['DELETE'])
def api_teacher_delete_class(class_id: int):
    """Удаление класса учителя."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    tid = None if teacher.get('role') == 'admin' else teacher['id']
    ok = db.delete_class(class_id, tid)
    if not ok:
        return jsonify({'success': False, 'error': 'Класс не найден или нет прав.'}), 404
    return jsonify({'success': True})


@app.route('/api/teacher/classes/<int:class_id>/students', methods=['POST'])
def api_teacher_add_student(class_id: int):
    """Добавление ученика в класс по ID или логину."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    tid = None if teacher.get('role') == 'admin' else teacher['id']
    class_info = db.get_class_details(class_id, tid)
    if not class_info:
        return jsonify({'success': False, 'error': 'Класс не найден.'}), 404

    payload = request.get_json(silent=True) or {}
    student_id = payload.get('studentId')
    username = payload.get('username')

    if student_id is None and username:
        conn = db.get_db_connection()
        try:
            cur = conn.cursor()
            cur.execute('SELECT id FROM users WHERE username = ? COLLATE NOCASE', (str(username).strip(),))
            row = cur.fetchone()
            if row:
                student_id = row['id']
        finally:
            conn.close()

    if not student_id:
        return jsonify({'success': False, 'error': 'Укажите корректный ID или логин ученика.'}), 400

    student = db.get_user_by_id(int(student_id))
    if not student:
        return jsonify({'success': False, 'error': 'Ученик не найден в базе данных.'}), 404

    if (student.get('role') or 'student') != 'student':
        return jsonify({'success': False, 'error': 'В класс можно добавлять только пользователей со статусом «Ученик».'}), 400

    try:
        ok = db.add_student_to_class(
            class_id,
            int(student_id),
            enforce_limits=(teacher.get('role') != 'admin')
        )
    except db.TariffLimitError as e:
        return jsonify({'success': False, 'error': str(e), 'code': e.code}), 403
    return jsonify({'success': True, 'added': ok, 'student': student})


@app.route('/api/teacher/classes/<int:class_id>/students/<int:student_id>', methods=['DELETE'])
def api_teacher_remove_student(class_id: int, student_id: int):
    """Исключение ученика из класса."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    tid = None if teacher.get('role') == 'admin' else teacher['id']
    class_info = db.get_class_details(class_id, tid)
    if not class_info:
        return jsonify({'success': False, 'error': 'Класс не найден.'}), 404

    ok = db.remove_student_from_class(class_id, student_id)
    return jsonify({'success': True, 'removed': ok})


@app.route('/api/teacher/users', methods=['GET'])
def api_teacher_get_users():
    """Каталог пользователей: полный список доступен только администратору, учителям — только ученики."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    search = request.args.get('q', '').strip()
    if teacher.get('role') != 'admin':
        role_filter = 'student'
    else:
        role_filter = request.args.get('role', '').strip()
    users = db.get_all_users_for_teacher(teacher['id'], search=search, role_filter=role_filter)
    return jsonify({'success': True, 'users': users})


@app.route('/api/teacher/users/<int:user_id>/role', methods=['POST'])
def api_teacher_set_user_role(user_id: int):
    """Смена роли пользователя. Доступно только администратору."""
    admin, err = check_admin_auth()
    if err:
        return err

    target_user = db.get_user_by_id(user_id)
    if not target_user:
        return jsonify({'success': False, 'error': 'Пользователь не найден.'}), 404

    payload = request.get_json(silent=True) or {}
    new_role = str(payload.get('role') or '').strip().lower()

    try:
        ok = db.set_user_role(user_id, new_role)
        if not ok:
            return jsonify({'success': False, 'error': 'Пользователь не найден.'}), 404
        return jsonify({'success': True, 'userId': user_id, 'newRole': new_role})
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400


@app.route('/api/admin/users/<int:user_id>/tier', methods=['POST', 'PUT'])
def api_admin_set_user_tier(user_id: int):
    """Повышение или понижение тарифа учителя ('basic' / 'full'). Доступно только администратору."""
    admin, err = check_admin_auth()
    if err:
        return err

    target_user = db.get_user_by_id(user_id)
    if not target_user:
        return jsonify({'success': False, 'error': 'Пользователь не найден.'}), 404

    if target_user.get('role') != 'teacher':
        return jsonify({'success': False, 'error': 'Изменить тариф можно только пользователю с ролью учителя.'}), 400

    payload = request.get_json(silent=True) or {}
    new_tier = str(payload.get('tier') or '').strip().lower()
    if new_tier not in db.TEACHER_TIERS:
        return jsonify({'success': False, 'error': 'Укажите корректный тариф: basic или full.'}), 400

    try:
        ok = db.set_user_teacher_tier(user_id, new_tier)
        if not ok:
            return jsonify({'success': False, 'error': 'Пользователь не найден.'}), 404
        updated = db.get_user_by_id(user_id)
        tariff = db.get_teacher_tariff(updated)
        return jsonify({
            'success': True,
            'userId': user_id,
            'teacherTier': tariff['tier'],
            'tariff': tariff
        })
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400


@app.route('/api/admin/teacher-invites', methods=['GET'])
def api_admin_list_teacher_invites():
    """Список всех одноразовых инвайт-ссылок для учителей (только администратор)."""
    _, err = check_admin_auth()
    if err:
        return err

    base_url = request.host_url.rstrip('/')
    invites = db.list_teacher_invites()
    for inv in invites:
        inv['inviteUrl'] = f"{base_url}/teacher.html?invite={inv['token']}"
    return jsonify({'success': True, 'invites': invites})


@app.route('/api/admin/teacher-invites', methods=['POST'])
def api_admin_create_teacher_invite():
    """Создаёт одноразовую инвайт-ссылку для приглашения учителя (только администратор)."""
    admin, err = check_admin_auth()
    if err:
        return err

    payload = request.get_json(silent=True) or {}
    tier = str(payload.get('tier') or 'basic').strip().lower()
    note = str(payload.get('note') or '').strip()
    expires_days_raw = payload.get('expiresDays', 7)
    expires_days = None
    if expires_days_raw not in (None, '', 0, '0', 'never'):
        try:
            expires_days = int(expires_days_raw)
        except (ValueError, TypeError):
            return jsonify({'success': False, 'error': 'Некорректный срок действия ссылки.'}), 400

    try:
        invite = db.create_teacher_invite(
            created_by=admin['id'],
            tier=tier,
            note=note,
            expires_days=expires_days
        )
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400

    base_url = request.host_url.rstrip('/')
    invite['inviteUrl'] = f"{base_url}/teacher.html?invite={invite['token']}"
    return jsonify({'success': True, 'invite': invite})


@app.route('/api/admin/teacher-invites/<int:invite_id>', methods=['DELETE'])
def api_admin_revoke_teacher_invite(invite_id: int):
    """Отзывает неиспользованную инвайт-ссылку (только администратор)."""
    _, err = check_admin_auth()
    if err:
        return err

    ok = db.revoke_teacher_invite(invite_id)
    if not ok:
        return jsonify({'success': False, 'error': 'Ссылка не найдена или уже использована.'}), 404
    return jsonify({'success': True, 'revokedId': invite_id})


@app.route('/api/teacher-invites/preview', methods=['GET'])
def api_teacher_invite_preview():
    """Публичная проверка одноразовой инвайт-ссылки для страницы приглашения."""
    if _is_rate_limited('teacher_invite_preview', _get_client_ip(), limit=30, window_sec=300):
        return jsonify({'success': False, 'valid': False, 'error': 'Слишком много запросов. Попробуйте позже.'}), 429

    token = (request.args.get('token') or '').strip()
    preview = db.get_teacher_invite_preview(token)
    return jsonify({'success': True, **preview})


@app.route('/api/teacher-invites/accept', methods=['POST'])
def api_teacher_invite_accept():
    """Активация одноразовой инвайт-ссылки авторизованным пользователем."""
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({'success': False, 'error': 'Сначала войдите в аккаунт или зарегистрируйтесь.'}), 401

    if _is_rate_limited('teacher_invite_accept', f"{_get_client_ip()}|{user_id}", limit=10, window_sec=600):
        return jsonify({'success': False, 'error': 'Слишком много попыток активации. Подождите 10 минут.'}), 429

    payload = request.get_json(silent=True) or {}
    token = str(payload.get('token') or '').strip()
    try:
        updated_user = db.accept_teacher_invite(token, int(user_id))
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400

    session['role'] = 'teacher'
    return jsonify({'success': True, 'user': updated_user})


@app.route('/api/teacher/users/<int:user_id>', methods=['DELETE'])
def api_teacher_delete_user(user_id: int):
    """Удаление пользователя (доступно только администратору)."""
    admin, err = check_admin_auth()
    if err:
        return err

    # Защита от удаления своего собственного аккаунта
    if admin['id'] == user_id:
        return jsonify({'success': False, 'error': 'Вы не можете удалить свой собственный аккаунт.'}), 400

    target_user = db.get_user_by_id(user_id)
    if not target_user:
        return jsonify({'success': False, 'error': 'Пользователь не найден.'}), 404

    ok = db.delete_user(user_id)
    if not ok:
        return jsonify({'success': False, 'error': 'Ошибка при удалении пользователя.'}), 500

    return jsonify({'success': True, 'deletedUserId': user_id})


@app.route('/api/teacher/students-summary', methods=['GET'])
def api_teacher_students_summary():
    """Сводка по ученикам учителя: уроки (проведено/оплачено/не оплачено) и % правильности ДЗ."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    tid = None if teacher.get('role') == 'admin' else teacher['id']
    students = db.get_teacher_students_summary(
        teacher_id=tid,
        viewer_teacher_id=teacher['id'],
        tz_offset_minutes=parse_tz_offset()
    )
    return jsonify({'success': True, 'students': students})


@app.route('/api/teacher/students/<int:student_id>/dossier', methods=['GET'])
def api_teacher_student_dossier(student_id: int):
    """Подробнейшее досье ученика с историей выполненных заданий и званиями."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    dossier = db.get_student_dossier(student_id, teacher_id=teacher['id'], tz_offset_minutes=parse_tz_offset())
    if not dossier:
        return jsonify({'success': False, 'error': 'Ученик не найден.'}), 404
    return jsonify({'success': True, 'dossier': dossier})


@app.route('/api/teacher/students/<int:student_id>/monthly-report', methods=['GET'])
def api_teacher_student_monthly_report(student_id: int):
    """Формирует ежемесячный отчёт по ученику для родителя (доступен при >= 4 занятиях в месяце)."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    month_str = (request.args.get('month') or '').strip() or None
    teacher_comment = (request.args.get('comment') or '').strip() or None
    report = db.build_student_monthly_parent_report(
        student_id=student_id,
        month_str=month_str,
        teacher_id=teacher['id'],
        tz_offset_minutes=parse_tz_offset(),
        min_lessons=4,
        teacher_comment=teacher_comment
    )
    if not report:
        return jsonify({'success': False, 'error': 'Ученик не найден.'}), 404
    return jsonify({'success': True, 'report': report})


@app.route('/api/teacher/students/<int:student_id>/bank-history', methods=['GET'])
def api_teacher_student_bank_history(student_id: int):
    """История задач из Банка задач по всем Д/З ученика (включая удалённые) и самостоятельным решениям."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    data = db.get_student_bank_task_history(student_id, teacher_id=teacher['id'])
    if not data:
        return jsonify({'success': False, 'error': 'Ученик не найден.'}), 404
    return jsonify({'success': True, **data})


@app.route('/api/teacher/students/<int:student_id>/reset-password', methods=['POST'])
def api_teacher_reset_student_password(student_id: int):
    """Сброс пароля ученика учителем (только для учеников из своих классов, либо админом)."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    if teacher.get('role') != 'admin' and not db.teacher_owns_student(teacher['id'], student_id):
        return jsonify({'success': False, 'error': 'Нет доступа к этому ученику.'}), 403

    student = db.get_user_by_id(student_id)
    if not student:
        return jsonify({'success': False, 'error': 'Ученик не найден.'}), 404
    if student.get('role') in ('teacher', 'admin') and teacher.get('role') != 'admin':
        return jsonify({'success': False, 'error': 'Нельзя сбрасывать пароль преподавателя или администратора.'}), 403

    payload = request.get_json(silent=True) or {}
    raw_password = str(payload.get('newPassword', '')).strip()
    if raw_password:
        new_password = raw_password
    else:
        # Генерируем простой читаемый временный пароль (без похожих символов)
        alphabet = 'abcdefghjkmnpqrstuvwxyz23456789'
        new_password = 'ns-' + ''.join(secrets.choice(alphabet) for _ in range(6))

    try:
        ok = db.reset_user_password_by_id(student_id, new_password)
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400

    if not ok:
        return jsonify({'success': False, 'error': 'Не удалось сбросить пароль.'}), 500

    return jsonify({
        'success': True,
        'studentId': student_id,
        'username': student['username'],
        'temporaryPassword': new_password
    })


@app.route('/api/teacher/students/<int:student_id>/display-name', methods=['POST', 'PUT'])
def api_teacher_update_student_display_name(student_id: int):
    """Сохраняет или сбрасывает отображаемое имя ученика локально для текущего учителя."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    data = request.get_json(silent=True) or {}
    raw_name = data.get('displayName')
    if raw_name is None:
        raw_name = data.get('customName')

    if raw_name is not None and not isinstance(raw_name, str):
        return jsonify({'success': False, 'error': 'Некорректное имя.'}), 400

    try:
        custom_name = db.set_teacher_student_alias(teacher['id'], student_id, raw_name or '')
    except ValueError as e:
        status_code = 404 if 'не найден' in str(e).lower() else 400
        return jsonify({'success': False, 'error': str(e)}), status_code

    student = db.get_user_by_id(student_id)
    original_name = (student['display_name'] if student else '') or ''
    effective_name = custom_name or original_name or (student['username'] if student else '')

    return jsonify({
        'success': True,
        'studentId': student_id,
        'displayName': effective_name,
        'originalDisplayName': original_name,
        'teacherCustomName': custom_name or ''
    })


@app.route('/api/teacher/students/<int:student_id>/recurring-schedule', methods=['GET'])
def api_teacher_get_student_recurring_schedule(student_id: int):
    """Возвращает сохранённый шаблон постоянного расписания ученика."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    schedule = db.get_student_recurring_schedule(teacher['id'], student_id)
    return jsonify({'success': True, 'schedule': schedule})


@app.route('/api/teacher/students/<int:student_id>/recurring-schedule', methods=['POST', 'PUT'])
def api_teacher_save_student_recurring_schedule(student_id: int):
    """Сохраняет или очищает постоянное расписание ученика для текущего учителя."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    data = request.get_json(silent=True) or {}
    slots = data.get('slots', [])
    class_id = data.get('classId') or data.get('class_id')
    duration_min = data.get('durationMin', data.get('duration_min', 60))

    try:
        schedule = db.save_student_recurring_schedule(
            teacher_id=teacher['id'],
            student_id=student_id,
            slots_raw=slots,
            class_id=class_id,
            duration_min=duration_min
        )
        return jsonify({'success': True, 'schedule': schedule})
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 404


@app.route('/api/teacher/recurring-schedules', methods=['GET'])
def api_teacher_list_recurring_schedules():
    """Список всех учеников, для которых у учителя задано постоянное расписание."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    schedules = db.get_teacher_recurring_schedules(teacher['id'])
    return jsonify({'success': True, 'schedules': schedules})


def require_full_teacher_tier(user, feature_label: str):
    """Возвращает HTTP 403, если пользователь — учитель на базовом тарифе."""
    if user.get('role') == 'admin':
        return None
    tariff = db.get_teacher_tariff(user)
    if tariff.get('isUnlimited'):
        return None
    return jsonify({
        'success': False,
        'code': 'FULL_TARIFF_REQUIRED',
        'error': f'Функция «{feature_label}» доступна только на полном тарифе. Для перехода обратитесь к администратору.'
    }), 403


@app.route('/api/teacher/recurring-schedules/apply', methods=['POST'])
def api_teacher_apply_recurring_schedule():
    """Вставляет занятия по постоянному шаблону ученика на неделю или на месяц."""
    teacher, err = check_teacher_auth()
    if err:
        return err
    tier_err = require_full_teacher_tier(teacher, 'Автозаполнение расписания')
    if tier_err:
        return tier_err

    data = request.get_json(silent=True) or {}
    student_id_raw = data.get('studentId') or data.get('student_id')
    period = data.get('period')
    start_date = data.get('startDate') or data.get('start_date')
    class_id = data.get('classId') or data.get('class_id')

    try:
        student_id = int(student_id_raw)
    except (ValueError, TypeError):
        return jsonify({'success': False, 'error': 'Выберите ученика.'}), 400

    try:
        result = db.apply_student_recurring_schedule(
            teacher_id=teacher['id'],
            student_id=student_id,
            period=str(period or ''),
            start_date_str=str(start_date or ''),
            class_id=int(class_id) if (class_id and str(class_id).isdigit()) else None
        )
        return jsonify({'success': True, **result})
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400
    except Exception:
        return jsonify({'success': False, 'error': 'Ошибка сервера при вставке шаблона.'}), 500


@app.route('/api/teacher/schedule/shift', methods=['POST'])
def api_teacher_shift_schedule():
    """Сдвигает расписание ученика вперёд начиная с выбранного урока."""
    teacher, err = check_teacher_auth()
    if err:
        return err
    tier_err = require_full_teacher_tier(teacher, 'Сдвиг расписания')
    if tier_err:
        return tier_err

    data = request.get_json(silent=True) or {}
    student_id_raw = data.get('studentId') or data.get('student_id')
    start_lesson_id_raw = data.get('startLessonId') or data.get('start_lesson_id')

    try:
        student_id = int(student_id_raw)
        start_lesson_id = int(start_lesson_id_raw)
    except (ValueError, TypeError):
        return jsonify({'success': False, 'error': 'Выберите ученика и урок для сдвига.'}), 400

    try:
        result = db.shift_student_lessons(
            teacher_id=teacher['id'],
            student_id=student_id,
            start_lesson_id=start_lesson_id,
        )
        return jsonify({'success': True, **result})
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400
    except Exception:
        return jsonify({'success': False, 'error': 'Ошибка сервера при сдвиге расписания.'}), 500


@app.route('/api/teacher/students/<int:student_id>/billing', methods=['POST', 'PUT'])
def api_teacher_update_student_billing(student_id: int):
    """Обновление стоимости урока и количества оплаченных/проведённых занятий."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    data = request.get_json(silent=True) or {}
    price_raw = data.get('lessonPrice')
    paid_raw = data.get('paidLessons')
    passed_raw = data.get('passedLessons')

    try:
        price = int(price_raw) if price_raw is not None else 700
        if price < 0:
            price = 0
    except (ValueError, TypeError):
        price = 700

    try:
        paid = int(paid_raw) if paid_raw is not None else 0
        if paid < 0:
            paid = 0
    except (ValueError, TypeError):
        paid = 0

    passed = None
    if passed_raw is not None:
        try:
            passed = int(passed_raw)
            if passed < 0:
                passed = 0
        except (ValueError, TypeError):
            passed = None

    payer_raw = data.get('payer', 'student')
    payer = 'parent' if str(payer_raw).strip().lower() == 'parent' else 'student'

    tz_offset = data.get('tzOffset')
    try:
        tz_offset = int(tz_offset) if tz_offset is not None else parse_tz_offset()
    except (ValueError, TypeError):
        tz_offset = parse_tz_offset()

    billing = db.update_student_billing(
        student_id=student_id,
        lesson_price=price,
        paid_lessons=paid,
        manual_passed_lessons=passed,
        teacher_id=teacher['id'],
        payer=payer,
        tz_offset_minutes=tz_offset
    )
    return jsonify({'success': True, 'billing': billing})


@app.route('/api/user/timezone', methods=['GET', 'POST', 'PUT'])
def api_user_timezone():
    """Чтение/сохранение часового пояса текущего пользователя (минуты к UTC, напр. 180 = МСК, 300 = МСК+2)."""
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({'success': False, 'error': 'Требуется авторизация.'}), 401
    if request.method == 'GET':
        return jsonify({'success': True, 'tzOffsetMin': db.get_user_tz_offset(user_id)})
    data = request.get_json(silent=True) or {}
    raw = data.get('tzOffsetMin') if 'tzOffsetMin' in data else data.get('tz_offset_min')
    try:
        saved = db.set_user_tz_offset(user_id, raw)
        return jsonify({'success': True, 'tzOffsetMin': saved})
    except (ValueError, TypeError) as e:
        return jsonify({'success': False, 'error': str(e) or 'Некорректный часовой пояс.'}), 400


@app.route('/api/teacher/students/<int:student_id>/timezone', methods=['GET', 'POST', 'PUT'])
def api_teacher_student_timezone(student_id: int):
    """Учитель задаёт/читает часовой пояс ученика."""
    teacher, err = check_teacher_auth()
    if err:
        return err
    if teacher.get('role') != 'admin' and not db.teacher_owns_student(teacher['id'], student_id):
        return jsonify({'success': False, 'error': 'Нет доступа к этому ученику.'}), 403
    if request.method == 'GET':
        return jsonify({'success': True, 'studentId': student_id, 'tzOffsetMin': db.get_user_tz_offset(student_id)})
    data = request.get_json(silent=True) or {}
    raw = data.get('tzOffsetMin') if 'tzOffsetMin' in data else data.get('tz_offset_min')
    try:
        saved = db.set_user_tz_offset(student_id, raw)
        return jsonify({'success': True, 'studentId': student_id, 'tzOffsetMin': saved})
    except (ValueError, TypeError) as e:
        return jsonify({'success': False, 'error': str(e) or 'Некорректный часовой пояс.'}), 400


@app.route('/api/teacher/students/<int:student_id>/school-grade', methods=['PUT', 'POST'])
def api_teacher_set_student_school_grade(student_id: int):
    """Указывает, в каком классе в школе учится ученик."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    data = request.get_json(silent=True) or {}
    grade_raw = data.get('schoolGrade') if 'schoolGrade' in data else data.get('school_grade', '')
    try:
        saved = db.set_student_school_grade(student_id, grade_raw)
        return jsonify({'success': True, 'schoolGrade': saved})
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 404
    except Exception:
        return jsonify({'success': False, 'error': 'Ошибка сохранения класса обучения.'}), 500


@app.route('/api/student/billing', methods=['GET'])
def api_student_billing():
    """Получение финансового баланса и параметров оплаты для авторизованного ученика."""
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({'success': False, 'error': 'Требуется авторизация.'}), 401

    user = db.get_user_by_id(user_id)
    if not user:
        return jsonify({'success': False, 'error': 'Пользователь не найден.'}), 404

    billing = db.get_student_billing(user_id, tz_offset_minutes=parse_tz_offset())
    return jsonify({'success': True, 'billing': billing})


@app.route('/api/teacher/feed', methods=['GET'])
def api_teacher_activity_feed():
    """Хронологическая лента выполненных заданий учеников."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    class_id_str = request.args.get('classId')
    class_id = int(class_id_str) if class_id_str and class_id_str.isdigit() else None
    limit = min(int(request.args.get('limit', 50)), 100)
    scope = request.args.get('scope', 'all')

    tid = teacher['id'] if (scope == 'my' and class_id is None) else None
    feed = db.get_recent_activity_feed(
        teacher_id=tid,
        class_id=class_id,
        limit=limit,
        viewer_teacher_id=teacher['id']
    )
    return jsonify({'success': True, 'feed': feed})


# ============================================================================
# API МАРШРУТЫ: РАСПИСАНИЕ И КАЛЕНДАРЬ ЗАНЯТИЙ
# ============================================================================

@app.route('/api/schedule/month', methods=['GET'])
def api_get_month_schedule():
    """Получение расписания уроков и дедлайнов Д/З за выбранный месяц."""
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({'success': False, 'error': 'Требуется авторизация.'}), 401

    user = db.get_user_by_id(user_id)
    if not user:
        return jsonify({'success': False, 'error': 'Пользователь не найден.'}), 404

    tz_offset = parse_tz_offset()
    now = db.now_app_local(tz_offset)
    try:
        year = int(request.args.get('year', now.year))
        month = int(request.args.get('month', now.month))
        if month < 1 or month > 12:
            raise ValueError()
    except (ValueError, TypeError):
        year = now.year
        month = now.month

    schedule_data = db.get_month_schedule(user['id'], user['role'], year, month, tz_offset_minutes=tz_offset)
    return jsonify({'success': True, 'schedule': schedule_data})


@app.route('/api/teacher/lessons', methods=['GET'])
def api_teacher_lessons():
    """Получение всех уроков преподавателя со сведениями о классах и заданиях."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    lessons = db.get_teacher_lessons(teacher['id'])
    return jsonify({'success': True, 'lessons': lessons})


@app.route('/api/teacher/lessons', methods=['POST'])
def api_teacher_create_lesson():
    """Создание занятия в расписании учителем."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    payload = request.get_json(silent=True) or {}
    class_id = payload.get('classId') or payload.get('class_id')
    title = payload.get('title')
    scheduled_at = payload.get('scheduledAt') or payload.get('starts_at') or payload.get('scheduled_at')
    duration_min = payload.get('durationMin', payload.get('duration_min', 60))
    description = payload.get('description') or payload.get('notes') or ''
    homework_id = payload.get('homeworkId') or payload.get('homework_id')
    homework_ids = payload.get('homeworkIds') if 'homeworkIds' in payload else payload.get('homework_ids')
    if homework_ids is not None and not isinstance(homework_ids, list):
        homework_ids = [homework_ids]
    student_id = payload.get('studentId') or payload.get('student_id')
    student_id = int(student_id) if (student_id and str(student_id).isdigit()) else None
    is_trial = bool(payload.get('isTrial') if 'isTrial' in payload else payload.get('is_trial', False))

    if not class_id or not title or not scheduled_at:
        return jsonify({'success': False, 'error': 'Заполните класс, тему и время занятия.'}), 400

    tid = None if teacher.get('role') == 'admin' else teacher['id']
    if not db.get_class_details(int(class_id), tid):
        return jsonify({'success': False, 'error': 'Класс не найден.'}), 404

    try:
        lesson = db.create_lesson(
            teacher_id=teacher['id'],
            class_id=int(class_id),
            title=str(title),
            scheduled_at=str(scheduled_at),
            duration_min=int(duration_min or 60),
            description=str(description or ''),
            homework_id=int(homework_id) if (homework_id and str(homework_id).isdigit()) else None,
            student_id=student_id,
            homework_ids=homework_ids,
            is_trial=is_trial
        )
        return jsonify({'success': True, 'lesson': lesson})
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400
    except Exception as e:
        return jsonify({'success': False, 'error': 'Ошибка сервера при создании урока.'}), 500


@app.route('/api/teacher/lessons/<int:lesson_id>', methods=['PUT', 'POST', 'PATCH'])
def api_teacher_update_lesson(lesson_id: int):
    """Редактирование занятия в расписании учителем."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    tid = None if teacher.get('role') == 'admin' else teacher['id']
    payload = request.get_json(silent=True) or {}

    class_id = payload.get('classId') or payload.get('class_id')
    title = payload.get('title')
    scheduled_at = payload.get('scheduledAt') or payload.get('starts_at') or payload.get('scheduled_at')
    duration_min = payload.get('durationMin', payload.get('duration_min'))
    description = payload.get('description', payload.get('notes'))

    homework_id = 'UNCHANGED'
    if 'homeworkId' in payload or 'homework_id' in payload:
        raw_hw = payload.get('homeworkId') if 'homeworkId' in payload else payload.get('homework_id')
        homework_id = int(raw_hw) if (raw_hw and str(raw_hw).isdigit()) else None

    homework_ids = 'UNCHANGED'
    if 'homeworkIds' in payload or 'homework_ids' in payload:
        raw_hws = payload.get('homeworkIds') if 'homeworkIds' in payload else payload.get('homework_ids')
        if isinstance(raw_hws, list):
            homework_ids = [int(x) for x in raw_hws if x is not None and str(x).isdigit()]
        elif raw_hws is None:
            homework_ids = []

    student_id = 'UNCHANGED'
    if 'studentId' in payload or 'student_id' in payload:
        raw_st = payload.get('studentId') if 'studentId' in payload else payload.get('student_id')
        student_id = int(raw_st) if (raw_st and str(raw_st).isdigit()) else None

    is_trial = 'UNCHANGED'
    if 'isTrial' in payload or 'is_trial' in payload:
        raw_tr = payload.get('isTrial') if 'isTrial' in payload else payload.get('is_trial')
        is_trial = bool(raw_tr)

    try:
        updated = db.update_lesson(
            lesson_id=lesson_id,
            teacher_id=tid,
            class_id=int(class_id) if class_id else None,
            title=str(title).strip() if title else None,
            scheduled_at=str(scheduled_at).strip() if scheduled_at else None,
            duration_min=int(duration_min) if duration_min else None,
            description=str(description) if description is not None else None,
            homework_id=homework_id,
            student_id=student_id,
            homework_ids=homework_ids,
            is_trial=is_trial
        )
        if not updated:
            return jsonify({'success': False, 'error': 'Занятие не найдено или нет прав на изменение.'}), 404
        return jsonify({'success': True, 'lesson': updated})
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400
    except Exception as e:
        return jsonify({'success': False, 'error': 'Ошибка сервера при обновлении занятия.'}), 500


@app.route('/api/teacher/lessons/<int:lesson_id>', methods=['DELETE'])
def api_teacher_delete_lesson(lesson_id: int):
    """Удаление занятия из расписания."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    tid = None if teacher.get('role') == 'admin' else teacher['id']
    ok = db.delete_lesson(lesson_id, tid)
    return jsonify({'success': ok})


@app.route('/api/teacher/lessons/<int:lesson_id>/toggle-conducted', methods=['POST'])
def api_teacher_toggle_lesson_conducted(lesson_id: int):
    """Отметка занятия как проведённого / непроведённого."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    tid = None if teacher.get('role') == 'admin' else teacher['id']
    payload = request.get_json(silent=True) or {}
    is_completed = payload.get('isCompleted')
    if is_completed is not None:
        is_completed = bool(is_completed)

    ok = db.toggle_lesson_completed(lesson_id, tid, is_completed)
    return jsonify({'success': ok})


@app.route('/api/teacher/lessons/<int:lesson_id>/toggle-payment', methods=['POST'])
def api_teacher_toggle_lesson_payment(lesson_id: int):
    """Отметка занятия как оплаченного / неоплаченного учителем."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    tid = None if teacher.get('role') == 'admin' else teacher['id']
    payload = request.get_json(silent=True) or {}
    is_paid = payload.get('isPaid')
    if is_paid is not None:
        is_paid = bool(is_paid)

    try:
        ok = db.toggle_lesson_paid(lesson_id, tid, is_paid)
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400
    if not ok:
        return jsonify({'success': False, 'error': 'Занятие не найдено или нет прав на изменение.'}), 404

    # Получаем актуальный статус оплаты
    conn = db.get_db_connection()
    current_status = False
    try:
        cur = conn.cursor()
        cur.execute("SELECT is_paid FROM lessons WHERE id = ?", (lesson_id,))
        r = cur.fetchone()
        if r:
            current_status = bool(r['is_paid'])
    finally:
        conn.close()

    return jsonify({'success': True, 'lessonId': lesson_id, 'isPaid': current_status})


# ============================================================================
# API МАРШРУТЫ: КАБИНЕТ РОДИТЕЛЯ
# ============================================================================

@app.route('/api/parent/link-student', methods=['POST'])
def api_parent_link_student():
    """Привязка ребёнка родителем по индивидуальному коду (STU-XXXXX)."""
    parent, err = check_parent_auth()
    if err:
        return err

    payload = request.get_json(silent=True) or {}
    code = str(payload.get('parentCode', '')).strip().upper()
    if _is_rate_limited('parent_link', f"{_get_client_ip()}|{parent['id']}", limit=10, window_sec=600):
        return jsonify({'success': False, 'error': 'Слишком много попыток привязки. Подождите 10 минут.'}), 429
    if not code:
        return jsonify({'success': False, 'error': 'Введите индивидуальный код ребёнка.'}), 400

    student = db.get_student_by_parent_code(code)
    if not student:
        return jsonify({'success': False, 'error': f'Ученик с кодом {code} не найден. Проверьте правильность кода.'}), 404

    db.link_parent_to_student(parent['id'], student['id'])
    return jsonify({
        'success': True,
        'student': {
            'id': student['id'],
            'username': student['username'],
            'displayName': student['display_name'],
            'parentCode': student.get('parent_code')
        }
    })


@app.route('/api/parent/unlink-student', methods=['POST'])
def api_parent_unlink_student():
    """Отвязка ребёнка из кабинета родителя."""
    parent, err = check_parent_auth()
    if err:
        return err

    payload = request.get_json(silent=True) or {}
    student_id = payload.get('studentId')
    if not student_id:
        return jsonify({'success': False, 'error': 'Не указан ID ученика.'}), 400

    db.unlink_parent_student(parent['id'], int(student_id))
    return jsonify({'success': True})


@app.route('/api/parent/dashboard', methods=['GET'])
def api_parent_dashboard():
    """Сводные данные для кабинета родителя: расписание, домашки, методический план, KPI и ежемесячный отчёт."""
    parent, err = check_parent_auth()
    if err:
        return err

    sid_arg = request.args.get('studentId') or request.args.get('student_id')
    student_id = int(sid_arg) if sid_arg and str(sid_arg).isdigit() else None
    report_month = (request.args.get('reportMonth') or request.args.get('month') or '').strip() or None

    dashboard = db.get_parent_dashboard_data(
        parent['id'],
        student_id=student_id,
        tz_offset_minutes=parse_tz_offset(),
        report_month=report_month
    )
    return jsonify({'success': True, 'dashboard': dashboard})


@app.route('/api/parent/monthly-report', methods=['GET'])
def api_parent_monthly_report():
    """Возвращает ежемесячный отчёт по привязанному ребёнку (если прошло >= 4 занятий в месяце)."""
    parent, err = check_parent_auth()
    if err:
        return err

    sid_arg = request.args.get('studentId') or request.args.get('student_id')
    student_id = int(sid_arg) if sid_arg and str(sid_arg).isdigit() else None
    month_str = (request.args.get('month') or '').strip() or None

    linked_students = db.get_linked_students_for_parent(parent['id'])
    if not linked_students:
        return jsonify({'success': False, 'error': 'К кабинету не привязан ни один ребёнок.'}), 404

    active_student = next((s for s in linked_students if s['id'] == student_id), None) if student_id else linked_students[0]
    if not active_student:
        return jsonify({'success': False, 'error': 'Доступ к данному ученику запрещён.'}), 403

    report = db.build_student_monthly_parent_report(
        student_id=active_student['id'],
        month_str=month_str,
        tz_offset_minutes=parse_tz_offset(),
        min_lessons=4
    )
    return jsonify({'success': True, 'report': report})


# ============================================================================
# API МАРШРУТЫ: МЕТОДИЧЕСКИЕ ПЛАНЫ
# ============================================================================

@app.route('/api/methodical-plans/template/oge-math', methods=['GET'])
def api_methodical_plan_template():
    """Получение эталонного шаблона методического плана ОГЭ Математика."""
    return jsonify({'success': True, 'template': db.get_oge_math_template()})


@app.route('/api/methodical-plans', methods=['GET'])
def api_get_methodical_plans():
    """Получение списка методических планов."""
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({'success': False, 'error': 'Требуется авторизация.'}), 401

    user = db.get_user_by_id(user_id)
    if not user:
        return jsonify({'success': False, 'error': 'Пользователь не найден.'}), 404

    tz_offset = parse_tz_offset()
    if user.get('role') in ('teacher', 'admin'):
        student_id = request.args.get('studentId') or request.args.get('student_id')
        sid = int(student_id) if student_id and str(student_id).isdigit() else None
        plans = db.get_methodical_plans(teacher_id=user['id'], student_id=sid, tz_offset_minutes=tz_offset)
    elif user.get('role') == 'parent':
        student_id = request.args.get('studentId') or request.args.get('student_id')
        sid = int(student_id) if student_id and str(student_id).isdigit() else None
        linked = db.get_linked_students_for_parent(user['id'])
        if sid and any(s['id'] == sid for s in linked):
            plans = db.get_methodical_plans(student_id=sid, tz_offset_minutes=tz_offset)
        elif linked:
            plans = db.get_methodical_plans(student_id=linked[0]['id'], tz_offset_minutes=tz_offset)
        else:
            plans = []
    else:
        plans = db.get_methodical_plans(student_id=user['id'], tz_offset_minutes=tz_offset)

    return jsonify({'success': True, 'plans': plans})


@app.route('/api/methodical-plans/<int:plan_id>', methods=['GET'])
def api_get_methodical_plan(plan_id: int):
    """Получение детального плана по ID."""
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({'success': False, 'error': 'Требуется авторизация.'}), 401

    user = db.get_user_by_id(user_id)
    if not user:
        return jsonify({'success': False, 'error': 'Пользователь не найден.'}), 404

    plan = db.get_methodical_plan_by_id(plan_id, tz_offset_minutes=parse_tz_offset())
    if not plan:
        return jsonify({'success': False, 'error': 'Методический план не найден.'}), 404

    role = user.get('role', 'student')
    if role == 'admin':
        pass
    elif role == 'teacher':
        if plan.get('teacherId') != user['id']:
            return jsonify({'success': False, 'error': 'Нет доступа к этому плану.'}), 403
    elif role == 'parent':
        linked_ids = {s['id'] for s in db.get_linked_students_for_parent(user['id'])}
        if plan.get('studentId') not in linked_ids:
            return jsonify({'success': False, 'error': 'Нет доступа к этому плану.'}), 403
    else:
        if plan.get('studentId') != user['id']:
            return jsonify({'success': False, 'error': 'Нет доступа к этому плану.'}), 403

    return jsonify({'success': True, 'plan': plan})


@app.route('/api/methodical-plans', methods=['POST'])
def api_create_methodical_plan():
    """Создание методического плана учителем."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    payload = request.get_json(silent=True) or {}
    student_name = payload.get('studentName') or payload.get('student_name')
    if not student_name or not str(student_name).strip():
        return jsonify({'success': False, 'error': 'Укажите имя ученика для плана.'}), 400

    plan_id = db.create_methodical_plan(teacher['id'], payload)
    plan = db.get_methodical_plan_by_id(plan_id, tz_offset_minutes=parse_tz_offset())
    return jsonify({'success': True, 'id': plan_id, 'plan': plan})


@app.route('/api/methodical-plans/<int:plan_id>', methods=['PUT'])
def api_update_methodical_plan(plan_id: int):
    """Обновление методического плана учителем."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    payload = request.get_json(silent=True) or {}
    is_admin = teacher.get('role') == 'admin'
    ok = db.update_methodical_plan(plan_id, teacher['id'], payload, is_admin=is_admin)
    if not ok:
        return jsonify({'success': False, 'error': 'План не найден или нет прав на изменение.'}), 404

    plan = db.get_methodical_plan_by_id(plan_id, tz_offset_minutes=parse_tz_offset())
    return jsonify({'success': True, 'plan': plan})


@app.route('/api/methodical-plans/<int:plan_id>/attach-student', methods=['POST'])
def api_attach_student_to_plan(plan_id: int):
    """Привязка ученика к методическому плану."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    payload = request.get_json(silent=True) or {}
    student_id = payload.get('studentId') or payload.get('student_id')
    if not student_id or not str(student_id).isdigit():
        return jsonify({'success': False, 'error': 'Не указан ID ученика.'}), 400

    student_id = int(student_id)
    student = db.get_user_by_id(student_id)
    if not student:
        return jsonify({'success': False, 'error': 'Ученик не найден.'}), 404

    student_name = payload.get('studentName') or student.get('display_name') or student.get('username') or 'Ученик'
    copy_as_new = bool(payload.get('copyAsNew', False))
    is_admin = teacher.get('role') == 'admin'

    target_plan_id = db.attach_student_to_methodical_plan(
        plan_id=plan_id,
        teacher_id=teacher['id'],
        student_id=student_id,
        student_name=student_name,
        copy_as_new=copy_as_new,
        is_admin=is_admin
    )

    if not target_plan_id:
        return jsonify({'success': False, 'error': 'План не найден или нет прав на изменение.'}), 404

    plan = db.get_methodical_plan_by_id(target_plan_id, tz_offset_minutes=parse_tz_offset())
    return jsonify({
        'success': True,
        'planId': target_plan_id,
        'plan': plan,
        'copied': copy_as_new,
        'message': f"План успешно {'скопирован и привязан' if copy_as_new else 'привязан'} к ученику {student_name}!"
    })


@app.route('/api/methodical-plans/<int:plan_id>/toggle-lesson', methods=['PATCH', 'POST'])
def api_toggle_methodical_lesson(plan_id: int):
    """Быстрая отметка урока в методическом плане как проведённого."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    payload = request.get_json(silent=True) or {}
    month = payload.get('month')
    lesson_index = payload.get('lessonIndex')
    if lesson_index is None:
        lesson_num = payload.get('lessonNum', 1)
        lesson_index = max(0, int(lesson_num) - 1)
    else:
        lesson_index = int(lesson_index)

    is_conducted = bool(payload.get('isConducted', True))
    if not month:
        return jsonify({'success': False, 'error': 'Не указан месяц.'}), 400

    ok = db.toggle_methodical_lesson(plan_id, str(month), lesson_index, is_conducted, teacher['id'], is_teacher=True)
    if not ok:
        return jsonify({'success': False, 'error': 'Не удалось обновить статус урока.'}), 400

    return jsonify({'success': True, 'isConducted': is_conducted})


@app.route('/api/methodical-plans/<int:plan_id>', methods=['DELETE'])
def api_delete_methodical_plan(plan_id: int):
    """Удаление методического плана учителем."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    is_admin = teacher.get('role') == 'admin'
    ok = db.delete_methodical_plan(plan_id, teacher['id'], is_admin=is_admin)
    return jsonify({'success': ok})


# ============================================================================
# API МАРШРУТЫ: КОНСТРУКТОР И ДОМАШНИЕ ЗАДАНИЯ
# ============================================================================

@app.route('/api/teacher/homeworks', methods=['GET', 'POST'])
def api_teacher_homeworks():
    """Список всех Д/З учителя или создание нового Д/З через конструктор."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    if request.method == 'GET':
        only_archived = request.args.get('archived') in ('1', 'true', 'yes')
        include_archived = request.args.get('include_archived') in ('1', 'true', 'yes')
        hw_list = db.get_teacher_homeworks(
            teacher['id'],
            include_archived=include_archived,
            only_archived=only_archived
        )
        archived_count = db.get_teacher_archived_homeworks_count(teacher['id'])
        return jsonify({'success': True, 'homeworks': hw_list, 'archivedCount': archived_count})

    payload = request.get_json(silent=True) or {}
    class_id = payload.get('classId') or payload.get('class_id')
    student_id = payload.get('studentId') or payload.get('student_id')
    if student_id:
        try:
            student_id = int(student_id)
        except (ValueError, TypeError):
            student_id = None
    else:
        student_id = None
    title = payload.get('title')
    subject = payload.get('subject', 'math')
    tasks = payload.get('tasks', [])
    description = payload.get('description', '')
    deadline_at = payload.get('deadlineAt') or payload.get('deadline') or payload.get('deadline_at')
    hw_type = payload.get('hwType') or payload.get('hw_type') or 'homework'
    pass_threshold = payload.get('passThreshold') if 'passThreshold' in payload else payload.get('pass_threshold')
    conspect_url = payload.get('conspectUrl') if 'conspectUrl' in payload else payload.get('conspect_url', '')
    cheatsheets = (
        payload.get('cheatsheets')
        if 'cheatsheets' in payload
        else payload.get('cheatsheetsJson')
        if 'cheatsheetsJson' in payload
        else payload.get('cheatsheets_json')
    )

    if not class_id or not title:
        return jsonify({'success': False, 'error': 'Укажите класс и название домашней работы.'}), 400
    if not isinstance(tasks, list) or len(tasks) == 0:
        return jsonify({'success': False, 'error': 'Добавьте хотя бы одно задание в домашнюю работу.'}), 400

    tid = None if teacher.get('role') == 'admin' else teacher['id']
    if not db.get_class_details(int(class_id), tid):
        return jsonify({'success': False, 'error': 'Класс не найден.'}), 404

    try:
        hw = db.create_homework(
            teacher_id=teacher['id'],
            class_id=int(class_id),
            title=str(title),
            subject=str(subject),
            tasks=tasks,
            description=str(description or ''),
            deadline_at=str(deadline_at) if deadline_at else None,
            student_id=student_id,
            hw_type=str(hw_type),
            pass_threshold=pass_threshold,
            conspect_url=str(conspect_url or ''),
            cheatsheets=cheatsheets,
            enforce_limits=(teacher.get('role') != 'admin')
        )
        return jsonify({'success': True, 'homework': hw})
    except db.TariffLimitError as e:
        return jsonify({'success': False, 'error': str(e), 'code': e.code}), 403
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400
    except Exception as e:
        return jsonify({'success': False, 'error': 'Ошибка при создании домашнего задания.'}), 500


@app.route('/api/teacher/homeworks/<int:homework_id>', methods=['GET', 'PUT', 'DELETE'])
def api_teacher_homework_detail(homework_id: int):
    """Получение подробностей, обновление или удаление домашнего задания."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    if request.method == 'DELETE':
        tid = None if teacher.get('role') == 'admin' else teacher['id']
        ok = db.delete_homework(homework_id, tid)
        return jsonify({'success': ok})

    if request.method == 'PUT':
        tid = None if teacher.get('role') == 'admin' else teacher['id']
        payload = request.get_json(silent=True) or {}
        title = payload.get('title')
        subject = payload.get('subject', 'math')
        tasks = payload.get('tasks', [])
        description = payload.get('description', '')
        deadline_at = payload.get('deadlineAt') or payload.get('deadline') or payload.get('deadline_at')
        hw_type = payload.get('hwType') if 'hwType' in payload else payload.get('hw_type')
        pass_threshold = payload.get('passThreshold') if 'passThreshold' in payload else payload.get('pass_threshold')
        conspect_url = payload.get('conspectUrl') if 'conspectUrl' in payload else payload.get('conspect_url')
        cheatsheets = (
            payload.get('cheatsheets')
            if 'cheatsheets' in payload
            else payload.get('cheatsheetsJson')
            if 'cheatsheetsJson' in payload
            else payload.get('cheatsheets_json')
        )
        student_id = payload.get('studentId') or payload.get('student_id')
        if student_id:
            try:
                student_id = int(student_id)
            except (ValueError, TypeError):
                student_id = None
        else:
            student_id = None

        class_id = payload.get('classId') or payload.get('class_id')
        if class_id:
            try:
                class_id = int(class_id)
            except (ValueError, TypeError):
                class_id = None
        else:
            class_id = None

        if not title:
            return jsonify({'success': False, 'error': 'Название домашней работы не может быть пустым.'}), 400
        if not isinstance(tasks, list) or len(tasks) == 0:
            return jsonify({'success': False, 'error': 'Добавьте хотя бы одно задание в домашнюю работу.'}), 400

        try:
            hw = db.update_homework(
                homework_id=homework_id,
                teacher_id=tid,
                title=str(title),
                subject=str(subject),
                tasks=tasks,
                description=str(description or ''),
                deadline_at=str(deadline_at) if deadline_at else None,
                student_id=student_id,
                class_id=class_id,
                hw_type=str(hw_type) if hw_type is not None else None,
                pass_threshold=pass_threshold,
                conspect_url=str(conspect_url) if conspect_url is not None else None,
                cheatsheets=cheatsheets,
                enforce_limits=(teacher.get('role') != 'admin')
            )
            return jsonify({'success': True, 'homework': hw})
        except db.TariffLimitError as e:
            return jsonify({'success': False, 'error': str(e), 'code': e.code}), 403
        except ValueError as e:
            return jsonify({'success': False, 'error': str(e)}), 400
        except Exception as e:
            return jsonify({'success': False, 'error': 'Ошибка при обновлении домашнего задания: ' + str(e)}), 500

    hw = db.get_homework_by_id(homework_id, role=teacher.get('role', 'teacher'))
    if not hw or (teacher.get('role') != 'admin' and hw.get('teacherId') != teacher['id']):
        return jsonify({'success': False, 'error': 'Домашнее задание не найдено.'}), 404
    return jsonify({'success': True, 'homework': hw})


@app.route('/api/teacher/homeworks/archive-old', methods=['POST'])
def api_teacher_archive_old_homeworks():
    """Архивирует Д/З старше N дней (по умолчанию 30), сохраняя оценки и сдачи."""
    teacher, err = check_teacher_auth()
    if err:
        return err
    payload = request.get_json(silent=True) or {}
    try:
        days = int(payload.get('days', 30))
    except (ValueError, TypeError):
        days = 30
    days = max(1, min(days, 3650))
    tid = None if teacher.get('role') == 'admin' else teacher['id']
    archived_now = db.archive_old_homeworks(days=days, teacher_id=tid)
    archived_count = db.get_teacher_archived_homeworks_count(teacher['id'])
    return jsonify({'success': True, 'archived': archived_now, 'archivedCount': archived_count})


@app.route('/api/teacher/homeworks/<int:homework_id>/archive', methods=['POST'])
def api_teacher_toggle_homework_archive(homework_id: int):
    """Переносит конкретное Д/З в архив или восстанавливает его обратно."""
    teacher, err = check_teacher_auth()
    if err:
        return err
    payload = request.get_json(silent=True) or {}
    archived = bool(payload.get('archived', True))
    tid = None if teacher.get('role') == 'admin' else teacher['id']
    ok = db.set_homework_archived(homework_id, archived=archived, teacher_id=tid)
    archived_count = db.get_teacher_archived_homeworks_count(teacher['id'])
    return jsonify({'success': ok, 'archived': archived, 'archivedCount': archived_count})


@app.route('/api/teacher/homeworks/<int:homework_id>/submissions', methods=['GET'])
def api_teacher_homework_submissions(homework_id: int):
    """Список сданных работ учеников по конкретной домашке для проверки."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    owner_tid = None if teacher.get('role') == 'admin' else teacher['id']
    data = db.get_homework_submissions_for_teacher(homework_id, teacher['id'], owner_teacher_id=owner_tid)
    if not data:
        return jsonify({'success': False, 'error': 'Домашнее задание не найдено.'}), 404
    return jsonify({'success': True, **data})


@app.route('/api/teacher/submissions/<int:submission_id>/grade', methods=['POST'])
def api_teacher_grade_submission(submission_id: int):
    """Учитель выставляет итоговый балл и комментарий к сданной работе ученика."""
    teacher, err = check_teacher_auth()
    if err:
        return err

    payload = request.get_json(silent=True) or {}
    score = payload.get('score')
    teacher_feedback = payload.get('teacherFeedback') or payload.get('teacher_feedback') or ''
    student_id = payload.get('student_id') or payload.get('studentId')
    homework_id = payload.get('homework_id') or payload.get('homeworkId')
    manual_scores = payload.get('manualScores') if isinstance(payload.get('manualScores'), dict) else None

    if score is None:
        return jsonify({'success': False, 'error': 'Укажите итоговый балл.'}), 400

    owner_tid = None if teacher.get('role') == 'admin' else teacher['id']
    try:
        ok = db.grade_submission(
            submission_id=submission_id if submission_id > 0 else None,
            score=int(score),
            teacher_feedback=str(teacher_feedback or ''),
            homework_id=int(homework_id) if homework_id else None,
            student_id=int(student_id) if student_id else None,
            teacher_id=owner_tid,
            manual_scores=manual_scores
        )
        if not ok:
            return jsonify({'success': False, 'error': 'Работа не найдена или нет прав на проверку.'}), 404
        return jsonify({'success': ok})
    except Exception as e:
        return jsonify({'success': False, 'error': 'Ошибка сохранения оценки.'}), 500


# ============================================================================
# API МАРШРУТЫ: ФОТО РЕШЕНИЙ К ДОМАШНИМ ЗАДАНИЯМ (ЗАЩИЩЁННОЕ ХРАНИЛИЩЕ)
# ============================================================================

UPLOADS_ROOT = BASE_DIR / 'uploads' / 'submissions'
ALLOWED_IMAGE_EXT = {
    'image/webp': '.webp',
    'image/jpeg': '.jpg',
    'image/png': '.png'
}
MAX_UPLOAD_BYTES = 450 * 1024
MAX_PHOTOS_PER_TASK = 2


@app.route('/api/student/homeworks/<int:homework_id>/attachments', methods=['GET'])
def api_get_homework_attachments(homework_id: int):
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({'success': False, 'error': 'Требуется авторизация.'}), 401
    user = db.get_user_by_id(user_id)
    if not user:
        return jsonify({'success': False, 'error': 'Пользователь не найден.'}), 401

    role = user.get('role', 'student')
    target_student_id = user_id
    req_sid = request.args.get('student_id') or request.args.get('studentId')
    if req_sid and role in ('teacher', 'admin'):
        target_student_id = int(req_sid)
        if role != 'admin' and not db.teacher_owns_student(user_id, target_student_id):
            return jsonify({'success': False, 'error': 'Нет доступа к работе ученика.'}), 403

    sub = db.get_or_create_submission_for_attachment(homework_id, target_student_id)
    return jsonify({
        'success': True,
        'submissionId': sub['id'],
        'status': sub['status'],
        'attachments': sub['attachments'],
        'manualScores': sub['manual_scores']
    })


@app.route('/api/student/homeworks/<int:homework_id>/upload-photo', methods=['POST'])
def api_upload_homework_photo(homework_id: int):
    import uuid
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({'success': False, 'error': 'Требуется авторизация.'}), 401
    if _is_rate_limited('hw_upload', f"{_get_client_ip()}|{user_id}", limit=25, window_sec=300):
        return jsonify({'success': False, 'error': 'Слишком частая загрузка файлов.'}), 429

    task_idx = str(request.form.get('taskIndex', '0')).strip()
    if not task_idx.isdigit():
        return jsonify({'success': False, 'error': 'Некорректный номер задачи.'}), 400

    file = request.files.get('photo')
    if not file:
        return jsonify({'success': False, 'error': 'Файл не передан.'}), 400
    ext = ALLOWED_IMAGE_EXT.get((file.mimetype or '').lower())
    if not ext:
        return jsonify({'success': False, 'error': 'Разрешены только изображения WebP, JPEG или PNG.'}), 400

    raw_bytes = file.read(MAX_UPLOAD_BYTES + 1)
    if not raw_bytes:
        return jsonify({'success': False, 'error': 'Пустой файл.'}), 400
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        return jsonify({'success': False, 'error': 'Файл превышает 450 КБ после сжатия.'}), 400

    sub = db.get_or_create_submission_for_attachment(homework_id, user_id)
    if sub['status'] == 'checked':
        return jsonify({'success': False, 'error': 'Работа уже проверена, менять фото нельзя.'}), 400

    attachments = sub['attachments']
    task_list = list(attachments.get(task_idx, []))
    if len(task_list) >= MAX_PHOTOS_PER_TASK:
        return jsonify({'success': False, 'error': f'Максимум {MAX_PHOTOS_PER_TASK} фото на одну задачу.'}), 400

    sub_dir = UPLOADS_ROOT / str(sub['id'])
    sub_dir.mkdir(parents=True, exist_ok=True)
    safe_name = f"{uuid.uuid4().hex}{ext}"
    (sub_dir / safe_name).write_bytes(raw_bytes)

    task_list.append({
        'filename': safe_name,
        'uploadedAt': datetime.utcnow().isoformat()
    })
    attachments[task_idx] = task_list
    db.update_submission_attachments(sub['id'], attachments)

    return jsonify({
        'success': True,
        'submissionId': sub['id'],
        'attachments': attachments
    })


@app.route('/api/student/homeworks/<int:homework_id>/attachment', methods=['DELETE'])
def api_delete_homework_photo(homework_id: int):
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({'success': False, 'error': 'Требуется авторизация.'}), 401

    payload = request.get_json(silent=True) or {}
    task_idx = str(payload.get('taskIndex', '')).strip()
    filename = Path(str(payload.get('filename', ''))).name
    if not task_idx.isdigit() or not filename:
        return jsonify({'success': False, 'error': 'Некорректные параметры.'}), 400

    sub = db.get_or_create_submission_for_attachment(homework_id, user_id)
    if sub['status'] == 'checked':
        return jsonify({'success': False, 'error': 'Работа уже проверена.'}), 400

    attachments = sub['attachments']
    task_list = [it for it in attachments.get(task_idx, []) if it.get('filename') != filename]
    attachments[task_idx] = task_list
    db.update_submission_attachments(sub['id'], attachments)

    target = (UPLOADS_ROOT / str(sub['id']) / filename).resolve()
    try:
        target.relative_to(UPLOADS_ROOT.resolve())
        if target.is_file():
            target.unlink()
    except (ValueError, OSError):
        pass

    return jsonify({'success': True, 'attachments': attachments})


@app.route('/api/submissions/<int:submission_id>/attachment/<filename>', methods=['GET'])
def api_serve_submission_attachment(submission_id: int, filename: str):
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({'success': False, 'error': 'Требуется авторизация.'}), 401
    user = db.get_user_by_id(user_id)
    info = db.get_submission_access_info(submission_id)
    if not user or not info:
        abort(404)

    role = user.get('role', 'student')
    allowed = (
        role == 'admin'
        or user_id == info['student_id']
        or user_id == info['teacher_id']
        or (role == 'parent' and db.parent_owns_student(user_id, info['student_id']))
    )
    if not allowed:
        abort(403)

    safe_name = Path(filename).name
    file_path = (UPLOADS_ROOT / str(submission_id) / safe_name).resolve()
    try:
        file_path.relative_to(UPLOADS_ROOT.resolve())
    except ValueError:
        abort(404)
    if not file_path.is_file():
        abort(404)
    return send_from_directory(str(file_path.parent), safe_name)


# ============================================================================
# API МАРШРУТЫ: УЧЕНИК (РЕШЕНИЕ И СДАЧА ДОМАШКИ)
# ============================================================================

@app.route('/api/student/homeworks', methods=['GET'])
def api_student_homeworks():
    """Список всех домашних заданий для текущего ученика."""
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({'success': False, 'error': 'Требуется авторизация.'}), 401

    hw_list = db.get_student_homeworks(user_id)
    return jsonify({'success': True, 'homeworks': hw_list})


@app.route('/api/student/homeworks/<int:homework_id>', methods=['GET'])
def api_student_homework_detail(homework_id: int):
    """Получение задания домашки для прорешивания учеником или проверки учителем."""
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({'success': False, 'error': 'Требуется авторизация.'}), 401

    user = db.get_user_by_id(user_id)
    if not user:
        return jsonify({'success': False, 'error': 'Пользователь не найден.'}), 401

    role = user.get('role', 'student')
    student_id = request.args.get('student_id', type=int)
    target_user_id = student_id if (student_id and role in ('teacher', 'admin')) else user_id

    hw = db.get_homework_by_id(homework_id, user_id=target_user_id, role=role)
    if not hw or (role == 'teacher' and hw.get('teacherId') != user_id):
        return jsonify({'success': False, 'error': 'Домашнее задание не найдено или недоступно.'}), 404
    return jsonify({
        'success': True,
        'homework': hw,
        'userRole': role,
        'isTeacher': role in ('teacher', 'admin')
    })


@app.route('/api/student/homeworks/<int:homework_id>/draft', methods=['POST'])
def api_student_save_draft(homework_id: int):
    """Автосохранение черновика ответов ученика."""
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({'success': False, 'error': 'Требуется авторизация.'}), 401

    payload = request.get_json(silent=True) or {}
    answers = payload.get('answers', {})

    res = db.save_homework_draft(homework_id, user_id, answers)
    return jsonify(res)


@app.route('/api/student/homeworks/<int:homework_id>/submit', methods=['POST'])
def api_student_submit_homework(homework_id: int):
    """Финальная сдача работы учеником на проверку учителю."""
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({'success': False, 'error': 'Требуется авторизация.'}), 401

    payload = request.get_json(silent=True) or {}
    answers = payload.get('answers', {})

    try:
        res = db.submit_homework(homework_id, user_id, answers)
        return jsonify(res)
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400
    except Exception as e:
        return jsonify({'success': False, 'error': 'Ошибка сервера при отправке домашней работы.'}), 500


@app.route('/api/student/homeworks/<int:homework_id>/error-work', methods=['POST'])
def api_student_homework_error_work(homework_id: int):
    """Фиксация отработки ошибки учеником по конкретному номеру проверенного Д/З."""
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({'success': False, 'error': 'Требуется авторизация.'}), 401

    payload = request.get_json(silent=True) or {}
    raw_idx = payload.get('taskIndex', payload.get('task_index'))
    try:
        task_index = int(raw_idx)
    except (ValueError, TypeError):
        return jsonify({'success': False, 'error': 'Не указан номер задания.'}), 400

    try:
        res = db.save_homework_error_work(homework_id, user_id, task_index, payload)
        return jsonify(res)
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400
    except Exception:
        return jsonify({'success': False, 'error': 'Ошибка сервера при сохранении работы над ошибками.'}), 500


# Простой in-memory ограничитель частоты отправки публичных заявок (защита от спама)
_DIAG_LEAD_RATE_BUCKET = {}


def _is_diag_lead_rate_limited(client_ip: str, limit: int = 12, window_sec: int = 600) -> bool:
    """Ограничивает частоту создания заявок с одного IP в скользящем окне."""
    return _is_rate_limited('diag_lead', client_ip or 'unknown', limit=limit, window_sec=window_sec)


# ============================================================================
# API МАРШРУТЫ: ЭКСПРЕСС-ДИАГНОСТИКА И ЗАЯВКИ
# ============================================================================

@app.route('/api/diagnostic/leads', methods=['POST'])
def api_create_diagnostic_lead():
    """Сохраняет заявку и результаты экспресс-диагностики на сервер."""
    data = request.get_json(silent=True) or {}
    # Тихая защита от ботов через скрытое honeypot-поле
    if str(data.get('website') or '').strip():
        return jsonify({'success': True, 'leadId': 0})

    client_ip = (request.headers.get('X-Forwarded-For') or request.remote_addr or '').split(',')[0].strip()
    if _is_diag_lead_rate_limited(client_ip):
        return jsonify({
            'success': False,
            'error': 'Слишком много отправок подряд. Подождите пару минут или напишите в Telegram.'
        }), 429

    ok, err_msg, lead = db.create_diagnostic_lead(data)
    if not ok or not lead:
        return jsonify({'success': False, 'error': err_msg or 'Не удалось сохранить заявку.'}), 400

    return jsonify({'success': True, 'leadId': lead['id'], 'lead': lead}), 201


@app.route('/api/teacher/diagnostic-leads', methods=['GET'])
def api_teacher_list_diagnostic_leads():
    """Возвращает администратору все заявки с экспресс-диагностики."""
    _, err = check_admin_auth()
    if err:
        return err

    status_filter = (request.args.get('status') or '').strip().lower() or None
    result = db.list_diagnostic_leads(status_filter=status_filter)
    return jsonify({
        'success': True,
        'leads': result['leads'],
        'counts': result['counts'],
    })


@app.route('/api/teacher/diagnostic-leads/<int:lead_id>', methods=['PATCH', 'PUT', 'POST'])
def api_teacher_update_diagnostic_lead(lead_id: int):
    """Обновляет статус и заметку администратора по заявке."""
    admin, err = check_admin_auth()
    if err:
        return err

    data = request.get_json(silent=True) or {}
    status = data.get('status') if 'status' in data else None
    teacher_note = data.get('teacherNote') if 'teacherNote' in data else None

    ok, err_msg, lead = db.update_diagnostic_lead(
        lead_id=lead_id,
        status=status,
        teacher_note=teacher_note,
        handled_by=admin['id'],
    )
    if not ok:
        code = 404 if 'не найдена' in err_msg.lower() else 400
        return jsonify({'success': False, 'error': err_msg}), code

    return jsonify({'success': True, 'lead': lead})


@app.route('/api/teacher/diagnostic-leads/<int:lead_id>', methods=['DELETE'])
def api_teacher_delete_diagnostic_lead(lead_id: int):
    """Удаляет заявку с экспресс-диагностики (только администратор)."""
    _, err = check_admin_auth()
    if err:
        return err

    deleted = db.delete_diagnostic_lead(lead_id)
    if not deleted:
        return jsonify({'success': False, 'error': 'Заявка не найдена.'}), 404
    return jsonify({'success': True})


# ============================================================================
# API МАРШРУТЫ: TELEGRAM-БОТ (НАПОМИНАНИЯ ОБ УРОКАХ И НЕСДЕЛАННЫХ ДЗ)
# ============================================================================

def _check_bot_secret():
    expected = os.environ.get('BOT_API_SECRET', '').strip()
    if not expected:
        return jsonify({'success': False, 'error': 'BOT_API_SECRET не настроен на сервере.'}), 503
    provided = str(request.headers.get('X-Bot-Secret') or '').strip()
    if not provided or not secrets.compare_digest(provided, expected):
        return jsonify({'success': False, 'error': 'Неверный ключ бота.'}), 401
    return None


@app.route('/api/bot/link', methods=['POST'])
def api_bot_link_student():
    """Привязывает Telegram-аккаунт ученика по его коду parent_code (STU-XXXXX)."""
    err = _check_bot_secret()
    if err:
        return err
    payload = request.get_json(silent=True) or {}
    try:
        telegram_id = int(payload.get('telegramId'))
    except (TypeError, ValueError):
        return jsonify({'success': False, 'error': 'Некорректный telegramId.'}), 400
    telegram_username = str(payload.get('telegramUsername') or '').strip()
    parent_code = str(payload.get('parentCode') or '').strip()
    ok, msg, link = db.link_telegram_by_parent_code(telegram_id, telegram_username, parent_code)
    if not ok:
        return jsonify({'success': False, 'error': msg}), 404
    return jsonify({'success': True, 'message': msg, 'link': link})


@app.route('/api/bot/status', methods=['GET'])
def api_bot_student_status():
    """Возвращает статус привязки и настройки напоминаний для telegramId."""
    err = _check_bot_secret()
    if err:
        return err
    try:
        telegram_id = int(request.args.get('telegramId', ''))
    except (TypeError, ValueError):
        return jsonify({'success': False, 'error': 'Некорректный telegramId.'}), 400
    link = db.get_telegram_link_by_tg_id(telegram_id)
    return jsonify({'success': True, 'linked': bool(link), 'link': link})


@app.route('/api/bot/prefs', methods=['POST'])
def api_bot_update_prefs():
    """Обновляет настройки напоминаний или отвязывает аккаунт."""
    err = _check_bot_secret()
    if err:
        return err
    payload = request.get_json(silent=True) or {}
    try:
        telegram_id = int(payload.get('telegramId'))
    except (TypeError, ValueError):
        return jsonify({'success': False, 'error': 'Некорректный telegramId.'}), 400
    if payload.get('action') == 'unlink':
        removed = db.unlink_telegram_by_tg_id(telegram_id)
        return jsonify({'success': True, 'unlinked': removed})

    link = db.update_telegram_reminder_prefs(
        telegram_id=telegram_id,
        remind_lessons=payload.get('remindLessons') if 'remindLessons' in payload else None,
        remind_hw=payload.get('remindHw') if 'remindHw' in payload else None,
        lesson_lead_min=payload.get('lessonLeadMin') if 'lessonLeadMin' in payload else None,
    )
    if not link:
        return jsonify({'success': False, 'error': 'Аккаунт не привязан.'}), 404
    return jsonify({'success': True, 'link': link})


@app.route('/api/bot/summary', methods=['GET'])
def api_bot_student_summary():
    """Возвращает ближайшие уроки (7 дней) и несделанные ДЗ привязанного ученика."""
    err = _check_bot_secret()
    if err:
        return err
    try:
        telegram_id = int(request.args.get('telegramId', ''))
    except (TypeError, ValueError):
        return jsonify({'success': False, 'error': 'Некорректный telegramId.'}), 400
    summary = db.get_student_upcoming_summary_for_tg(telegram_id)
    if not summary:
        return jsonify({'success': False, 'error': 'Аккаунт не привязан.'}), 404
    return jsonify({'success': True, **summary})


@app.route('/api/bot/reminders/due', methods=['GET'])
def api_bot_reminders_due():
    """Возвращает список напоминаний, которые пора отправить прямо сейчас."""
    err = _check_bot_secret()
    if err:
        return err
    reminders = db.get_due_telegram_reminders()
    return jsonify({'success': True, 'reminders': reminders})


@app.route('/api/bot/reminders/ack', methods=['POST'])
def api_bot_reminders_ack():
    """Помечает отправленные напоминания, чтобы не слать их повторно."""
    err = _check_bot_secret()
    if err:
        return err
    payload = request.get_json(silent=True) or {}
    keys = payload.get('dedupeKeys') or []
    marked = db.mark_telegram_reminders_sent(keys if isinstance(keys, list) else [])
    return jsonify({'success': True, 'marked': marked})


# ============================================================================
# СТАТИЧЕСКИЕ МАРШРУТЫ И ЧПУ
# ============================================================================

@app.route('/')
def index():
    """Главная страница сайта."""
    index_file = BASE_DIR / 'index.html'
    if index_file.is_file():
        return send_from_directory(BASE_DIR, 'index.html')
    abort(404)


@app.route('/teacher/board')
def teacher_board_page():
    """Онлайн-версия интерактивной доски (только для учителей и администраторов)."""
    teacher = get_authenticated_teacher()
    if not teacher:
        return redirect('/teacher.html')
    board_dir = BASE_DIR / 'private'
    if not (board_dir / 'board.html').is_file():
        abort(404)
    resp = send_from_directory(board_dir, 'board.html')
    resp.headers['Cache-Control'] = 'no-store'
    return resp


@app.route('/teacher/board/download')
def teacher_board_download():
    """Прямое скачивание настольной версии интерактивной доски для Windows (только для учителей и админов)."""
    teacher = get_authenticated_teacher()
    if not teacher:
        return redirect('/teacher.html')
    board_dir = BASE_DIR / 'private'
    exe_file = board_dir / 'InteractiveDesk.exe'
    if not exe_file.is_file():
        abort(404)
    return send_from_directory(
        board_dir,
        'InteractiveDesk.exe',
        as_attachment=True,
        download_name='InteractiveDesk.exe'
    )


@app.route('/admin')
def admin_page():
    """Алиас для админ-панели учителя."""
    teacher_file = BASE_DIR / 'teacher.html'
    if teacher_file.is_file():
        return send_from_directory(BASE_DIR, 'teacher.html')
    abort(404)


@app.route('/tasks.html')
@app.route('/tasks')
@app.route('/tasks/')
def tasks_page():
    """Страница каталога задач Minecraft."""
    tasks_file = BASE_DIR / 'tasks' / 'tasks.html'
    if tasks_file.is_file():
        return send_from_directory(BASE_DIR / 'tasks', 'tasks.html')
    abort(404)


@app.route('/<path:subpath>')
def serve_file(subpath: str):
    """
    Универсальная раздача статических файлов и HTML-страниц:
    1. Точное совпадение файла (например, /profile.html, /teacher.html, /style.css, /assets/...)
    2. ЧПУ без расширения (например, /teacher -> /teacher.html, /profile -> /profile.html)
    3. Директории с index.html внутри
    """
    if subpath.startswith('api/'):
        abort(404)

    target = BASE_DIR / subpath

    if not is_safe_path(target):
        abort(404)

    # 1. Прямой файл (только публичные страницы и статические ассеты)
    if target.is_file():
        if not is_public_file(target):
            abort(404)
        return send_from_directory(BASE_DIR, subpath)

    # 1б. Прозрачный фоллбэк: если запрошен .png/.jpg, а на диске оптимизированная .webp версия
    if target.suffix.lower() in ('.png', '.jpg', '.jpeg'):
        webp_target = target.with_suffix('.webp')
        if is_public_file(webp_target) and webp_target.is_file():
            rel_webp = str(webp_target.relative_to(BASE_DIR)).replace('\\', '/')
            return send_from_directory(BASE_DIR, rel_webp)

    # 2. Поиск с добавлением .html (ЧПУ /clean-urls)
    html_target = target.with_suffix('.html')
    if is_public_file(html_target) and html_target.is_file():
        rel_path = str(html_target.relative_to(BASE_DIR)).replace('\\', '/')
        return send_from_directory(BASE_DIR, rel_path)

    # 3. Директория с index.html
    if target.is_dir():
        dir_index = target / 'index.html'
        if is_public_file(dir_index) and dir_index.is_file():
            rel_path = str(dir_index.relative_to(BASE_DIR)).replace('\\', '/')
            return send_from_directory(BASE_DIR, rel_path)

    abort(404)


YANDEX_METRIKA_COUNTER_ID = 115456479
YANDEX_METRIKA_SNIPPET = """
<!-- Yandex.Metrika counter -->
<script type="text/javascript">
    (function(m,e,t,r,i,k,a){
        m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};
        m[i].l=1*new Date();
        for (var j = 0; j < document.scripts.length; j++) {if (document.scripts[j].src === r) { return; }}
        k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)
    })(window, document,'script','https://mc.yandex.ru/metrika/tag.js?id=115456479', 'ym');

    ym(115456479, 'init', {ssr:true, webvisor:true, clickmap:true, ecommerce:"dataLayer", referrer: document.referrer, url: location.href, accurateTrackBounce:true, trackLinks:true});
</script>
<noscript><div><img src="https://mc.yandex.ru/watch/115456479" style="position:absolute; left:-9999px;" alt="" /></div></noscript>
<!-- /Yandex.Metrika counter -->
"""


@app.after_request
def inject_yandex_metrika(response):
    """Подключает счётчик Яндекс Метрики ко всем HTML-страницам в одном месте."""
    if request.method not in ('GET', 'HEAD') or request.path.startswith('/api/'):
        return response
    if response.status_code != 200 or not (response.content_type or '').startswith('text/html'):
        return response
    host = (request.host or '').split(':', 1)[0].lower()
    if host in ('localhost', '127.0.0.1'):
        return response

    response.direct_passthrough = False
    html = response.get_data(as_text=True)
    if 'mc.yandex.ru/metrika/tag.js' in html:
        return response

    if '</head>' in html:
        html = html.replace('</head>', f'{YANDEX_METRIKA_SNIPPET}</head>', 1)
    elif '</body>' in html:
        html = html.replace('</body>', f'{YANDEX_METRIKA_SNIPPET}</body>', 1)
    else:
        return response

    response.set_data(html)
    return response


@app.errorhandler(404)
def page_not_found(e):
    """Для API всегда возвращаем JSON, для страниц — 404.html."""
    if request.path.startswith('/api/'):
        return jsonify({'success': False, 'error': 'API-маршрут не найден. Перезагрузите сервер.'}), 404
    custom_404 = BASE_DIR / '404.html'
    if custom_404.is_file():
        return send_from_directory(BASE_DIR, '404.html'), 404
    return render_template_string(
        "<h1>404: Страница не найдена</h1><p><a href='/'>На главную</a></p>"
    ), 404


def parse_args():
    parser = argparse.ArgumentParser(description="Запуск платформы «Знания» на Flask и управление пользователями")
    parser.add_argument(
        '--host',
        default=os.environ.get('HOST', '127.0.0.1'),
        help="Хост для привязки сервера (по умолчанию: 127.0.0.1)"
    )
    parser.add_argument(
        '--port', '-p',
        type=int,
        default=int(os.environ.get('PORT', 5000)),
        help="Порт сервера (по умолчанию: 5000)"
    )
    parser.add_argument(
        '--debug',
        action='store_true',
        default=os.environ.get('FLASK_DEBUG', '').lower() in ('1', 'true', 'yes'),
        help="Включить режим отладки Flask"
    )
    parser.add_argument(
        '--set-role',
        nargs=2,
        metavar=('USERNAME', 'ROLE'),
        help="Назначить роль пользователю: python main.py --set-role USERNAME ROLE"
    )
    parser.add_argument(
        '--make-teacher',
        metavar='USERNAME',
        help="Быстро назначить пользователю роль учителя: python main.py --make-teacher USERNAME"
    )
    parser.add_argument(
        '--list-users',
        action='store_true',
        help="Показать список всех зарегистрированных пользователей и их роли"
    )
    parser.add_argument(
        '--reset-password',
        nargs=2,
        metavar=('USERNAME', 'NEW_PASSWORD'),
        help="Сбросить пароль пользователя: python main.py --reset-password USERNAME NEW_PASSWORD"
    )
    return parser.parse_args()


if __name__ == '__main__':
    args = parse_args()

    # CLI-команда: просмотр списка пользователей
    if args.list_users:
        users = db.get_all_users_for_teacher()
        print(f"\nВсего зарегистрированных пользователей: {len(users)}")
        if not users:
            print("База данных пользователей пуста.")
        else:
            print(f"{'ID':<6} {'Логин':<20} {'Имя':<22} {'Роль':<10} {'Последний вход'}")
            print("-" * 75)
            for u in users:
                last_login = u.get('lastLogin') or 'Никогда'
                if len(last_login) > 19:
                    last_login = last_login[:19].replace('T', ' ')
                print(f"{u['id']:<6} {u['username']:<20} {u['displayName']:<22} {u['role']:<10} {last_login}")
        sys.exit(0)

    # CLI-команда: сброс пароля пользователя
    if args.reset_password:
        username, new_pass = args.reset_password
        try:
            success = db.reset_user_password(username, new_pass)
            if success:
                print(f"[OK] Пароль пользователя '{username}' успешно обновлён!")
                sys.exit(0)
            else:
                print(f"[ОШИБКА] Пользователь с логином '{username}' не найден в базе данных.")
                sys.exit(1)
        except ValueError as e:
            print(f"[ОШИБКА] Недопустимый пароль: {e}")
            sys.exit(1)

    # CLI-команда: назначить учителем
    if args.make_teacher:
        success = db.set_user_role_by_username(args.make_teacher, 'teacher')
        if success:
            print(f"[OK] Пользователю '{args.make_teacher}' успешно присвоена роль 'teacher'!")
            sys.exit(0)
        else:
            print(f"[ОШИБКА] Пользователь с логином '{args.make_teacher}' не найден в базе данных.")
            sys.exit(1)

    # CLI-команда: назначить произвольную роль
    if args.set_role:
        username, role = args.set_role
        role = role.lower().strip()
        if role not in ('student', 'teacher', 'admin'):
            print(f"[ОШИБКА] Недопустимая роль '{role}'. Разрешённые роли: student, teacher, admin")
            sys.exit(1)
        success = db.set_user_role_by_username(username, role)
        if success:
            print(f"[OK] Пользователю '{username}' успешно присвоена роль '{role}'!")
            sys.exit(0)
        else:
            print(f"[ОШИБКА] Пользователь с логином '{username}' не найден в базе данных.")
            sys.exit(1)

    print("=" * 65)
    print("  [+] Образовательная платформа «Знания» запущена!")
    print(f"  --> Локальный адрес: http://{args.host}:{args.port}")
    print(f"  --> Корневой каталог: {BASE_DIR}")
    print(f"  --> Режим отладки: {'ВКЛЮЧЕН' if args.debug else 'ВЫКЛЮЧЕН'}")
    print("  Для остановки сервера нажмите Ctrl+C")
    print("=" * 65)

    app.run(
        host=args.host,
        port=args.port,
        debug=args.debug,
        threaded=True
    )
