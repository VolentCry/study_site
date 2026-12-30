#!/usr/bin/env python3
"""
НЕШкола — Telegram-бот воронки (без внешних зависимостей, только stdlib Python 3).
Работает легко на Android/Termux рядом с любыми другими ботами.

Функции:
- /start [source] — приветствие, учёт источника перехода (диагностика / тренажёр)
- Проверка подписки на канал (если задан CHANNEL_ID) → выдача чек-листа и шпаргалки ОГЭ
- Цепочка прогрева из 4 сообщений (сохраняется в SQLite, переживает перезапуски)
- Запись на бесплатный вводный урок прямо в боте с уведомлением администратору
- /stats — статистика для ADMIN_ID
- /stop — отписка от напоминаний
"""

from __future__ import annotations

import html
import json
import logging
import mimetypes
import os
import random
import sqlite3
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parent
ENV_PATH = BASE_DIR / ".env"
DB_PATH = BASE_DIR / "neshkola_bot.db"
CARDS_DIR = BASE_DIR / "cards"
LAST_CARD_BY_USER: dict[int, Path] = {}

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
)
log = logging.getLogger("neshkola_bot")


def load_env(path: Path) -> None:
    if not path.exists():
        return
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = val


load_env(ENV_PATH)

BOT_TOKEN = os.environ.get("BOT_TOKEN", "").strip()
CHANNEL_ID = os.environ.get("CHANNEL_ID", "").strip()
CHANNEL_URL = os.environ.get("CHANNEL_URL", "").strip()
TUTOR_USERNAME = os.environ.get("TUTOR_USERNAME", "teaking66").strip().lstrip("@")
ADMIN_ID_RAW = os.environ.get("ADMIN_ID", "").strip()
ADMIN_ID = int(ADMIN_ID_RAW) if ADMIN_ID_RAW.isdigit() else None
SITE_URL = os.environ.get("SITE_URL", "https://my-neshkola.ru").rstrip("/")
SITE_API_URL = os.environ.get("SITE_API_URL", SITE_URL).rstrip("/")
BOT_API_SECRET = os.environ.get("BOT_API_SECRET", "").strip()
PROXY_URL = os.environ.get("PROXY_URL", "").strip()
WARMUP_HOURS = [
    float(x.strip())
    for x in os.environ.get("WARMUP_HOURS", "2,24,48,72").split(",")
    if x.strip()
]
while len(WARMUP_HOURS) < 4:
    WARMUP_HOURS.append(WARMUP_HOURS[-1] + 24 if WARMUP_HOURS else 24)

API_BASE = f"https://api.telegram.org/bot{BOT_TOKEN}"
DB_LOCK = threading.Lock()
_OPENER = (
    urllib.request.build_opener(urllib.request.ProxyHandler({"http": PROXY_URL, "https": PROXY_URL}))
    if PROXY_URL
    else urllib.request.build_opener()
)


def tg_call(method: str, payload: dict[str, Any] | None = None, timeout: int = 35) -> dict[str, Any]:
    url = f"{API_BASE}/{method}"
    raw_bytes = json.dumps(payload, ensure_ascii=False).encode("utf-8") if payload is not None else None
    if PROXY_URL.lower().startswith("socks"):
        try:
            proc = subprocess.run(
                [
                    "curl", "-sS",
                    "--max-time", str(timeout),
                    "--proxy", PROXY_URL,
                    "-X", "POST",
                    "-H", "Content-Type: application/json",
                    *(["--data-binary", "@-"] if raw_bytes is not None else []),
                    url,
                ],
                input=raw_bytes,
                capture_output=True,
                timeout=timeout + 5,
            )
            if proc.returncode != 0:
                err_txt = proc.stderr.decode("utf-8", errors="replace").strip()
                log.warning("Telegram curl error on %s: %s", method, err_txt[:300])
                return {"ok": False, "description": err_txt}
            body = proc.stdout.decode("utf-8", errors="replace")
            return json.loads(body)
        except Exception as e:
            log.warning("Telegram API error on %s: %s", method, e)
            return {"ok": False, "description": str(e)}

    headers = {}
    if raw_bytes is not None:
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=raw_bytes, headers=headers, method="POST")
    try:
        with _OPENER.open(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="replace")
        log.warning("Telegram API HTTP %s on %s: %s", e.code, method, body[:300])
        try:
            return json.loads(body)
        except json.JSONDecodeError:
            return {"ok": False, "description": body}
    except Exception as e:
        log.warning("Telegram API error on %s: %s", method, e)
        return {"ok": False, "description": str(e)}


def init_db() -> None:
    with DB_LOCK, sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                user_id INTEGER PRIMARY KEY,
                username TEXT,
                first_name TEXT,
                source TEXT,
                subscribed INTEGER DEFAULT 0,
                checklist_sent INTEGER DEFAULT 0,
                warmup_step INTEGER DEFAULT 0,
                next_warmup_at INTEGER,
                unsubscribed INTEGER DEFAULT 0,
                state TEXT,
                draft_grade TEXT,
                draft_subject TEXT,
                created_at INTEGER,
                updated_at INTEGER
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS leads (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                username TEXT,
                first_name TEXT,
                source TEXT,
                grade TEXT,
                subject TEXT,
                preferred_time TEXT,
                created_at INTEGER
            )
            """
        )
        conn.commit()


def upsert_user(user_id: int, username: str, first_name: str, source: str | None = None) -> None:
    now = int(time.time())
    with DB_LOCK, sqlite3.connect(DB_PATH) as conn:
        row = conn.execute("SELECT user_id, source FROM users WHERE user_id = ?", (user_id,)).fetchone()
        if row is None:
            conn.execute(
                """
                INSERT INTO users (user_id, username, first_name, source, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (user_id, username, first_name, source or "direct", now, now),
            )
        else:
            new_source = row[1] if (row[1] and row[1] != "direct") else (source or row[1] or "direct")
            conn.execute(
                "UPDATE users SET username = ?, first_name = ?, source = ?, updated_at = ? WHERE user_id = ?",
                (username, first_name, new_source, now, user_id),
            )
        conn.commit()


def get_user(user_id: int) -> sqlite3.Row | None:
    with DB_LOCK, sqlite3.connect(DB_PATH) as conn:
        conn.row_factory = sqlite3.Row
        return conn.execute("SELECT * FROM users WHERE user_id = ?", (user_id,)).fetchone()


def update_user(user_id: int, **fields: Any) -> None:
    if not fields:
        return
    fields["updated_at"] = int(time.time())
    cols = ", ".join(f"{k} = ?" for k in fields)
    vals = list(fields.values()) + [user_id]
    with DB_LOCK, sqlite3.connect(DB_PATH) as conn:
        conn.execute(f"UPDATE users SET {cols} WHERE user_id = ?", vals)
        conn.commit()


def check_channel_subscription(user_id: int) -> bool:
    if not CHANNEL_ID:
        return True
    res = tg_call("getChatMember", {"chat_id": CHANNEL_ID, "user_id": user_id})
    if not res.get("ok"):
        log.warning("getChatMember failed (is bot admin of %s?): %s", CHANNEL_ID, res.get("description"))
        # Не блокируем ученика, если бот ещё не назначен админом канала
        return False
    status = res.get("result", {}).get("status", "")
    return status in {"creator", "administrator", "member", "restricted"}


def send_message(
    chat_id: int,
    text: str,
    reply_markup: dict[str, Any] | None = None,
    disable_preview: bool = True,
) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "chat_id": chat_id,
        "text": text,
        "parse_mode": "HTML",
        "disable_web_page_preview": disable_preview,
    }
    if reply_markup:
        payload["reply_markup"] = reply_markup
    return tg_call("sendMessage", payload)


def list_card_files() -> list[Path]:
    if not CARDS_DIR.exists():
        return []
    return sorted(
        p for p in CARDS_DIR.iterdir()
        if p.is_file() and p.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp"}
    )


def pick_random_card(user_id: int) -> Path | None:
    cards = list_card_files()
    if not cards:
        return None
    if len(cards) == 1:
        return cards[0]
    last = LAST_CARD_BY_USER.get(user_id)
    pool = [c for c in cards if c != last] or cards
    chosen = random.choice(pool)
    LAST_CARD_BY_USER[user_id] = chosen
    return chosen


def send_photo(
    chat_id: int,
    photo_path: Path,
    caption: str,
    reply_markup: dict[str, Any] | None = None,
    timeout: int = 60,
) -> dict[str, Any]:
    url = f"{API_BASE}/sendPhoto"
    markup_json = json.dumps(reply_markup, ensure_ascii=False) if reply_markup else None

    if PROXY_URL.lower().startswith("socks"):
        cmd = [
            "curl", "-sS",
            "--max-time", str(timeout),
            "--proxy", PROXY_URL,
            "-X", "POST",
            "--form-string", f"chat_id={chat_id}",
            "--form-string", "parse_mode=HTML",
            "--form-string", f"caption={caption}",
        ]
        if markup_json:
            cmd.extend(["--form-string", f"reply_markup={markup_json}"])
        cmd.extend(["-F", f"photo=@{photo_path}", url])
        try:
            proc = subprocess.run(cmd, capture_output=True, timeout=timeout + 10)
            if proc.returncode != 0:
                err_txt = proc.stderr.decode("utf-8", errors="replace").strip()
                log.warning("Telegram curl sendPhoto error: %s", err_txt[:300])
                return {"ok": False, "description": err_txt}
            return json.loads(proc.stdout.decode("utf-8", errors="replace"))
        except Exception as e:
            log.warning("Telegram sendPhoto error: %s", e)
            return {"ok": False, "description": str(e)}

    boundary = f"----NeshkolaBoundary{uuid.uuid4().hex}"
    parts: list[bytes] = []

    def add_field(name: str, value: str) -> None:
        parts.append(f"--{boundary}\r\n".encode("utf-8"))
        parts.append(f'Content-Disposition: form-data; name="{name}"\r\n\r\n'.encode("utf-8"))
        parts.append(value.encode("utf-8"))
        parts.append(b"\r\n")

    add_field("chat_id", str(chat_id))
    add_field("parse_mode", "HTML")
    add_field("caption", caption)
    if markup_json:
        add_field("reply_markup", markup_json)

    ctype = mimetypes.guess_type(photo_path.name)[0] or "application/octet-stream"
    parts.append(f"--{boundary}\r\n".encode("utf-8"))
    parts.append(
        f'Content-Disposition: form-data; name="photo"; filename="{photo_path.name}"\r\n'
        f"Content-Type: {ctype}\r\n\r\n".encode("utf-8")
    )
    parts.append(photo_path.read_bytes())
    parts.append(f"\r\n--{boundary}--\r\n".encode("utf-8"))
    body = b"".join(parts)

    req = urllib.request.Request(
        url,
        data=body,
        headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
        method="POST",
    )
    try:
        with _OPENER.open(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except Exception as e:
        log.warning("Telegram sendPhoto error: %s", e)
        return {"ok": False, "description": str(e)}


def answer_callback(callback_id: str, text: str = "", show_alert: bool = False) -> None:
    tg_call(
        "answerCallbackQuery",
        {"callback_query_id": callback_id, "text": text, "show_alert": show_alert},
    )


def main_menu_keyboard() -> dict[str, Any]:
    return {
        "inline_keyboard": [
            [{"text": "🧭 Пройти диагностику (5 мин)", "url": f"{SITE_URL}/diagnostic.html"}],
            [{"text": "🎲 Карточка-шпаргалка ОГЭ", "callback_data": "get_checklist"}],
            [{"text": "🔔 Напоминания об уроках и ДЗ", "callback_data": "reminders_menu"}],
            [{"text": "🚀 Записаться на бесплатный урок", "callback_data": "book_lesson"}],
            [{"text": f"💬 Написать напрямую (@{TUTOR_USERNAME})", "url": f"https://t.me/{TUTOR_USERNAME}"}],
        ]
    }


def site_api_call(
    method: str,
    endpoint: str,
    payload: dict[str, Any] | None = None,
    params: dict[str, Any] | None = None,
    timeout: int = 15,
) -> dict[str, Any]:
    if not BOT_API_SECRET:
        return {"success": False, "error": "Напоминания пока не подключены к сайту (не задан BOT_API_SECRET)."}
    url = f"{SITE_API_URL}{endpoint}"
    if params:
        url = f"{url}?{urllib.parse.urlencode(params)}"
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8") if payload is not None else None
    headers = {"X-Bot-Secret": BOT_API_SECRET}
    if data is not None:
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, headers=headers, method=method.upper())
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8", errors="replace")
        try:
            return json.loads(raw)
        except json.JSONDecodeError:
            return {"success": False, "error": f"HTTP {e.code}"}
    except Exception as e:
        log.warning("Site API error on %s %s: %s", method, endpoint, e)
        return {"success": False, "error": str(e)}


def _lead_label(minutes: int) -> str:
    if minutes == 30:
        return "30 мин"
    if minutes == 60:
        return "1 час"
    if minutes == 120:
        return "2 часа"
    if minutes == 1440:
        return "24 часа"
    return f"{minutes} мин"


def _render_reminders_menu(link: dict[str, Any]) -> tuple[str, dict[str, Any]]:
    name = html.escape(link.get("displayName") or link.get("username") or "ученик")
    l_on = bool(link.get("remindLessons"))
    h_on = bool(link.get("remindHw"))
    lead = int(link.get("lessonLeadMin") or 60)
    hw_hour = int(link.get("hwRemindHour") if link.get("hwRemindHour") is not None else 18)

    text = (
        f"<b>🔔 Напоминания для {name}</b>\n\n"
        f"• Будущие уроки: <b>{'ВКЛ ✅' if l_on else 'ВЫКЛ ⛔'}</b> (за <b>{_lead_label(lead)}</b> до начала)\n"
        f"• Несделанные ДЗ: <b>{'ВКЛ ✅' if h_on else 'ВЫКЛ ⛔'}</b> (раз в день около {hw_hour}:00)\n\n"
        "Управлять настройками можно кнопками ниже:"
    )
    kb = {
        "inline_keyboard": [
            [{"text": f"📚 Уроки: {'ВКЛ' if l_on else 'ВЫКЛ'} (нажмите, чтобы сменить)", "callback_data": f"rem_toggle_l:{0 if l_on else 1}"}],
            [{"text": f"📝 Несделанные ДЗ: {'ВКЛ' if h_on else 'ВЫКЛ'} (нажмите, чтобы сменить)", "callback_data": f"rem_toggle_h:{0 if h_on else 1}"}],
            [
                {"text": ("• 30 мин" if lead == 30 else "30 мин"), "callback_data": "rem_lead:30"},
                {"text": ("• 1 час" if lead == 60 else "1 час"), "callback_data": "rem_lead:60"},
                {"text": ("• 2 часа" if lead == 120 else "2 часа"), "callback_data": "rem_lead:120"},
                {"text": ("• 24 ч" if lead == 1440 else "24 ч"), "callback_data": "rem_lead:1440"},
            ],
            [{"text": "📋 Мои ближайшие уроки и ДЗ", "callback_data": "rem_summary"}],
            [{"text": "🔌 Отвязать аккаунт", "callback_data": "rem_unlink"}],
            [{"text": "← Главное меню", "callback_data": "main_menu"}],
        ]
    }
    return text, kb


def open_reminders_menu(chat_id: int, user_id: int) -> None:
    if not BOT_API_SECRET:
        send_message(
            chat_id,
            "<b>🔔 Напоминания об уроках и ДЗ</b>\n\n"
            "Функция пока ожидает настройки связи с сайтом (`BOT_API_SECRET`). Обратитесь к преподавателю @" + TUTOR_USERNAME + ".",
            reply_markup=main_menu_keyboard(),
        )
        return

    res = site_api_call("GET", "/api/bot/status", params={"telegramId": user_id})
    if not res.get("success"):
        send_message(
            chat_id,
            "Не удалось связаться с сайтом для проверки привязки. Попробуйте чуть позже.",
            reply_markup=main_menu_keyboard(),
        )
        return

    if not res.get("linked"):
        update_user(user_id, state="ask_student_code")
        send_message(
            chat_id,
            "<b>🔔 Подключение напоминаний об уроках и ДЗ</b>\n\n"
            "Чтобы получать уведомления о будущих уроках и несделанных домашних заданиях, отправьте одним сообщением ваш <b>код ученика</b> с сайта.\n\n"
            "Где найти код: откройте <a href=\"" + SITE_URL + "/profile.html\">Профиль на НЕШколе</a> — код вида <code>STU-XXXXX</code> (или спросите у преподавателя).\n\n"
            "<i>Для отмены отправьте /cancel.</i>",
        )
        return

    update_user(user_id, state=None)
    text, kb = _render_reminders_menu(res["link"])
    send_message(chat_id, text, reply_markup=kb)


def send_student_summary(chat_id: int, user_id: int) -> None:
    res = site_api_call("GET", "/api/bot/summary", params={"telegramId": user_id})
    if not res.get("success"):
        send_message(chat_id, "Сначала привяжите аккаунт ученика — команда /reminders.")
        return

    lessons = res.get("lessons") or []
    homeworks = res.get("homeworks") or []
    total_hw = int(res.get("totalUnfinishedHw") or len(homeworks))

    lines = ["<b>📋 Ваши ближайшие уроки и ДЗ</b>\n"]
    lines.append("<b>Уроки (ближайшие 7 дней):</b>")
    if lessons:
        for l in lessons:
            title = html.escape(l.get("title") or "Урок")
            when = html.escape(l.get("scheduledAt") or "")
            lines.append(f"• <b>{when}</b> — {title} ({l.get('durationMin', 60)} мин)")
    else:
        lines.append("• В ближайшие 7 дней уроков не запланировано.")

    lines.append("\n<b>Несделанные ДЗ:</b>")
    if homeworks:
        for hw in homeworks:
            title = html.escape(hw.get("title") or "ДЗ")
            subj = html.escape(hw.get("subject") or "")
            dl = f" · до {html.escape(hw['deadline'])}" if hw.get("deadline") else ""
            mark = "⚠️ просрочено" if hw.get("overdue") else ""
            lines.append(f"• {title} ({subj}){dl} {mark}".rstrip())
        if total_hw > len(homeworks):
            lines.append(f"… и ещё {total_hw - len(homeworks)} задан.")
    else:
        lines.append("• Все домашние задания сданы! Отличная работа 🎉")

    kb = {
        "inline_keyboard": [
            [{"text": "📝 Открыть ДЗ на сайте", "url": f"{SITE_URL}/homework.html"}],
            [{"text": "🔔 Настройки напоминаний", "callback_data": "reminders_menu"}],
        ]
    }
    send_message(chat_id, "\n".join(lines), reply_markup=kb)


def subscribe_keyboard() -> dict[str, Any]:
    rows: list[list[dict[str, str]]] = []
    if CHANNEL_URL:
        rows.append([{"text": "📢 Подписаться на канал НЕШколы", "url": CHANNEL_URL}])
    elif CHANNEL_ID.startswith("@"):
        rows.append([{"text": "📢 Подписаться на канал НЕШколы", "url": f"https://t.me/{CHANNEL_ID[1:]}"}])
    rows.append([{"text": "✅ Я подписался — забрать шпаргалку", "callback_data": "check_sub"}])
    return {"inline_keyboard": rows}


CHECKLIST_CAPTION = (
    "<b>🎲 Твоя карточка-шпаргалка ОГЭ — НЕШкола</b>\n\n"
    "<b>Полезные ссылки:</b>\n"
    "• <a href=\"{site}/pages/maths/oge_roadmap.html\">Роадмап ОГЭ по математике →</a>\n"
    "• <a href=\"{site}/math_moduls/oge_full_exam.html\">Полный пробник ОГЭ с проверкой →</a>\n"
    "• <a href=\"{site}/pages/informatics.html\">Тренажёры информатики ОГЭ №1–16 →</a>\n"
    "• <a href=\"{site}/pages/physics/oge.html\">Все линии ОГЭ по физике →</a>\n\n"
    "<i>Сохрани карточку в «Избранное»! Нажми кнопку ниже, чтобы вытянуть ещё одну.</i>"
)

CHECKLIST_TEXT = (
    "<b>✅ Чек-лист и главные формулы ОГЭ — НЕШкола</b>\n\n"
    "<b>Математика (ОГЭ):</b>\n"
    "• <code>(a ± b)² = a² ± 2ab + b²</code>, <code>a² − b² = (a − b)(a + b)</code>\n"
    "• <code>D = b² − 4ac</code>, <code>x₁,₂ = (−b ± √D) / 2a</code>\n"
    "• <code>S△ = ½·a·h</code>, <code>Sтрап = ½·(a + b)·h</code>\n"
    "• Теорема Пифагора: <code>c² = a² + b²</code> (тройки: 3-4-5, 5-12-13, 8-15-17)\n"
    "• <a href=\"{site}/pages/maths/oge_roadmap.html\">Роадмап ОГЭ по математике →</a>\n"
    "• <a href=\"{site}/math_moduls/oge_full_exam.html\">Полный пробник ОГЭ с проверкой →</a>\n\n"
    "<b>Информатика (ОГЭ):</b>\n"
    "• 1 байт = 8 бит, 1 Кбайт = 1024 байт\n"
    "• <code>I = K · i</code>, <code>N = 2^i</code>\n"
    "• Логика: НЕ (инверсия) → И (умножение) → ИЛИ (сложение)\n"
    "• <a href=\"{site}/pages/informatics.html\">Тренажёры ОГЭ №1–16 →</a>\n\n"
    "<b>Физика (ОГЭ):</b>\n"
    "• <code>s = v·t</code>, <code>ρ = m/V</code>, <code>p = F/S</code>, <code>Fарх = ρж·g·Vт</code>\n"
    "• <code>Q = c·m·Δt</code>, <code>I = U/R</code>, <code>P = U·I</code>\n"
    "• <a href=\"{site}/pages/physics/oge.html\">Все линии ОГЭ по физике →</a>\n\n"
    "<i>Сохрани это сообщение в «Избранное», чтобы было под рукой перед контрольной и экзаменом!</i>"
)

WARMUP_MESSAGES = [
    (
        "<b>Физика без зубрёжки — потрогай формулы руками 🧪</b>\n\n"
        "Самый быстрый способ перестать путать законы — один раз увидеть, как они работают:\n"
        f"• <a href=\"{SITE_URL}/pages/physics/all_simulations.html\">Все симуляции 7–11 классов (Ом, Архимед, Ньютон, линзы) →</a>\n"
        f"• <a href=\"{SITE_URL}/pages/quantum_physics.html\">Интерактивный курс квантовой физики →</a>\n\n"
        "Если какая-то тема никак не укладывается — нажми кнопку ниже, разберём её просто и на примерах.",
        {
            "inline_keyboard": [
                [{"text": "🔬 Открыть симуляции", "url": f"{SITE_URL}/pages/physics/all_simulations.html"}],
                [{"text": "🚀 Записаться на бесплатный урок", "callback_data": "book_lesson"}],
            ]
        },
    ),
    (
        "<b>Где чаще всего теряются баллы на ОГЭ? 🎯</b>\n\n"
        "Обычно это не «сложная вторая часть», а мелкие ловушки в №6–15:\n"
        "• знаки при раскрытии скобок и делении дробей;\n"
        "• проценты «от нового» вместо «от старого»;\n"
        "• перевод единиц в СИ в физике (см² → м², кДж → Дж).\n\n"
        f"Пройди <a href=\"{SITE_URL}/diagnostic.html\">бесплатную диагностику за 5 минут</a> — сразу увидишь свои сильные темы и 2–3 пробела.",
        {
            "inline_keyboard": [
                [{"text": "🧭 Пройти диагностику (5 мин)", "url": f"{SITE_URL}/diagnostic.html"}],
                [{"text": "📚 Все тренажёры ОГЭ", "url": f"{SITE_URL}/pages/maths/math_9.html"}],
            ]
        },
    ),
    (
        "<b>Почему у учеников НЕШколы быстрее растёт балл? 📈</b>\n\n"
        "Мы не читаем лекции по учебнику 60 минут:\n"
        "1. Сначала выявляем конкретные пробелы.\n"
        "2. На уроке разбираем логику на наглядных симуляциях и чертежах.\n"
        "3. Между уроками — короткие интерактивные тренажёры и понятное ДЗ (родитель видит реальный прогресс).\n\n"
        f"<a href=\"{SITE_URL}/about.html\">Подробнее о подходе НЕШколы →</a>",
        {
            "inline_keyboard": [
                [{"text": "🎯 Разобрать мои ошибки бесплатно", "callback_data": "book_lesson"}],
            ]
        },
    ),
    (
        "<b>Приглашение на бесплатное вводное занятие 👋</b>\n\n"
        "Если готовишься к ОГЭ или нужно подтянуть математику / информатику / физику — приходи на бесплатный вводный урок:\n"
        "• разберём 2–3 твои самые неприятные темы;\n"
        "• составим спокойный план подготовки без перегруза;\n"
        "• поймёшь, подходит ли формат.\n\n"
        f"Можно оставить заявку прямо кнопкой ниже или написать напрямую @{TUTOR_USERNAME}.\n"
        "<i>(Если сообщения больше не актуальны — отправь /stop.)</i>",
        {
            "inline_keyboard": [
                [{"text": "🚀 Записаться на бесплатный урок", "callback_data": "book_lesson"}],
                [{"text": f"💬 Написать @{TUTOR_USERNAME}", "url": f"https://t.me/{TUTOR_USERNAME}"}],
            ]
        },
    ),
]


def deliver_checklist(chat_id: int, user_id: int) -> None:
    user = get_user(user_id)
    card_path = pick_random_card(user_id)
    sent_ok = False
    if card_path is not None:
        caption = CHECKLIST_CAPTION.format(site=SITE_URL)
        kb = {
            "inline_keyboard": [
                [{"text": "🎲 Ещё карточку-шпаргалку", "callback_data": "get_checklist"}],
                [{"text": "🧭 Пройти диагностику (5 мин)", "url": f"{SITE_URL}/diagnostic.html"}],
                [{"text": "🚀 Записаться на бесплатный урок", "callback_data": "book_lesson"}],
                [{"text": f"💬 Написать напрямую (@{TUTOR_USERNAME})", "url": f"https://t.me/{TUTOR_USERNAME}"}],
            ]
        }
        res = send_photo(chat_id, card_path, caption, reply_markup=kb)
        sent_ok = bool(res.get("ok"))
        if sent_ok:
            log.info("Sent card %s to user %s", card_path.name, user_id)

    if not sent_ok:
        text = CHECKLIST_TEXT.format(site=SITE_URL)
        send_message(chat_id, text, reply_markup=main_menu_keyboard())

    if user and not user["checklist_sent"]:
        first_delay = int(WARMUP_HOURS[0] * 3600)
        update_user(
            user_id,
            subscribed=1,
            checklist_sent=1,
            warmup_step=0,
            next_warmup_at=int(time.time()) + first_delay,
        )


def start_booking(chat_id: int, user_id: int) -> None:
    update_user(user_id, state="ask_grade", draft_grade=None, draft_subject=None)
    kb = {
        "inline_keyboard": [
            [
                {"text": "1–4 класс", "callback_data": "grade:1-4 класс"},
                {"text": "5–6 класс", "callback_data": "grade:5-6 класс"},
            ],
            [
                {"text": "7–8 класс", "callback_data": "grade:7-8 класс"},
                {"text": "9 класс (ОГЭ)", "callback_data": "grade:9 класс (ОГЭ)"},
            ],
            [{"text": "10–11 класс", "callback_data": "grade:10-11 класс"}],
        ]
    }
    send_message(chat_id, "<b>Запись на бесплатный вводный урок</b>\n\nШаг 1 из 3: в каком классе учится ученик?", reply_markup=kb)


def finalize_lead(chat_id: int, user_id: int, preferred_time: str) -> None:
    user = get_user(user_id)
    if not user:
        return
    grade = user["draft_grade"] or "не указан"
    subject = user["draft_subject"] or "не указан"
    username = user["username"] or ""
    first_name = user["first_name"] or "без имени"
    source = user["source"] or "direct"
    now = int(time.time())

    with DB_LOCK, sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            """
            INSERT INTO leads (user_id, username, first_name, source, grade, subject, preferred_time, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (user_id, username, first_name, source, grade, subject, preferred_time, now),
        )
        conn.commit()

    # Останавливаем прогрев после заявки
    update_user(user_id, state=None, draft_grade=None, draft_subject=None, next_warmup_at=None)

    safe_grade = html.escape(grade)
    safe_subject = html.escape(subject)
    safe_time = html.escape(preferred_time)
    safe_name = html.escape(first_name)
    safe_source = html.escape(source)

    send_message(
        chat_id,
        "<b>Отлично, заявка принята! ✅</b>\n\n"
        f"• Класс: {safe_grade}\n"
        f"• Предмет: {safe_subject}\n"
        f"• Удобное время: {safe_time}\n\n"
        f"Скоро напишу и подтвердим время урока. Если срочно — можно сразу написать @{TUTOR_USERNAME}.",
        reply_markup=main_menu_keyboard(),
    )

    if ADMIN_ID:
        user_ref = f"@{html.escape(username)}" if username else f"<a href=\"tg://user?id={user_id}\">{safe_name}</a>"
        send_message(
            ADMIN_ID,
            "<b>🔥 Новая заявка из бота НЕШколы!</b>\n\n"
            f"• От: {user_ref} (id: <code>{user_id}</code>)\n"
            f"• Источник: <code>{safe_source}</code>\n"
            f"• Класс: {safe_grade}\n"
            f"• Предмет: {safe_subject}\n"
            f"• Удобное время: {safe_time}",
        )


def handle_message(msg: dict[str, Any]) -> None:
    chat = msg.get("chat", {})
    if chat.get("type") != "private":
        return
    chat_id = chat["id"]
    frm = msg.get("from", {})
    user_id = frm["id"]
    username = frm.get("username", "") or ""
    first_name = frm.get("first_name", "") or ""
    text = (msg.get("text") or "").strip()

    if text.startswith("/start"):
        parts = text.split(maxsplit=1)
        source = parts[1][:64] if len(parts) > 1 else "direct"
        upsert_user(user_id, username, first_name, source)
        update_user(user_id, unsubscribed=0, state=None)

        if source.lower() == "remind":
            open_reminders_menu(chat_id, user_id)
            return
        if source.lower().startswith("link_"):
            code = source[5:].strip()
            res = site_api_call(
                "POST",
                "/api/bot/link",
                payload={"telegramId": user_id, "telegramUsername": username, "parentCode": code},
            )
            if res.get("success") and res.get("link"):
                rtext, rkb = _render_reminders_menu(res["link"])
                send_message(chat_id, "✅ Аккаунт успешно привязан!\n\n" + rtext, reply_markup=rkb)
            else:
                send_message(chat_id, f"Не удалось привязать аккаунт: {html.escape(res.get('error', 'проверьте код'))}")
            return

        greeting = (
            f"Привет, {first_name or 'друг'}! 👋\n\n"
            "Это бот <b>НЕШколы</b> — интерактивной платформы по математике, информатике и физике.\n\n"
            "Забери бесплатную <b>шпаргалку и чек-лист ОГЭ</b> с ключевыми формулами, пройди диагностику за 5 минут или запишись на бесплатный вводный урок."
        )
        if CHANNEL_ID:
            if check_channel_subscription(user_id):
                send_message(chat_id, greeting)
                deliver_checklist(chat_id, user_id)
            else:
                send_message(
                    chat_id,
                    greeting + "\n\nЧтобы получить шпаргалку и чек-лист — подпишись на канал и нажми кнопку проверки:",
                    reply_markup=subscribe_keyboard(),
                )
        else:
            send_message(chat_id, greeting, reply_markup=main_menu_keyboard())
            deliver_checklist(chat_id, user_id)
        return

    upsert_user(user_id, username, first_name)

    if text == "/stop":
        update_user(user_id, unsubscribed=1, next_warmup_at=None, state=None)
        send_message(chat_id, "Готово, отключил напоминания. В любой момент можно вернуться командой /start.")
        return

    if text == "/stats" and ADMIN_ID and user_id == ADMIN_ID:
        with DB_LOCK, sqlite3.connect(DB_PATH) as conn:
            total = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
            subbed = conn.execute("SELECT COUNT(*) FROM users WHERE subscribed = 1").fetchone()[0]
            leads = conn.execute("SELECT COUNT(*) FROM leads").fetchone()[0]
            sources = conn.execute(
                "SELECT source, COUNT(*) FROM users GROUP BY source ORDER BY COUNT(*) DESC LIMIT 10"
            ).fetchall()
        src_lines = "\n".join(f"  • <code>{s}</code>: {c}" for s, c in sources) or "  пока нет"
        send_message(
            chat_id,
            f"<b>📊 Статистика бота НЕШколы</b>\n\n"
            f"• Всего пользователей: <b>{total}</b>\n"
            f"• Получили шпаргалку: <b>{subbed}</b>\n"
            f"• Заявок на урок: <b>{leads}</b>\n\n"
            f"<b>Источники:</b>\n{src_lines}",
        )
        return

    if text == "/lesson":
        start_booking(chat_id, user_id)
        return

    if text == "/reminders":
        open_reminders_menu(chat_id, user_id)
        return

    if text == "/cancel":
        update_user(user_id, state=None)
        send_message(chat_id, "Отменено.", reply_markup=main_menu_keyboard())
        return

    user = get_user(user_id)
    if user and user["state"] == "ask_student_code" and text:
        res = site_api_call(
            "POST",
            "/api/bot/link",
            payload={"telegramId": user_id, "telegramUsername": username, "parentCode": text.strip()},
        )
        if res.get("success") and res.get("link"):
            update_user(user_id, state=None)
            rtext, rkb = _render_reminders_menu(res["link"])
            send_message(chat_id, "✅ Аккаунт привязан! Напоминания включены:\n\n" + rtext, reply_markup=rkb)
        else:
            err = html.escape(res.get("error") or "Не удалось найти ученика с таким кодом.")
            send_message(chat_id, f"{err}\n\nПопробуйте ввести код ещё раз или отправьте /cancel.")
        return
    if user and user["state"] == "ask_time" and text:
        finalize_lead(chat_id, user_id, text[:200])
        return
    if user and user["state"] == "ask_grade" and text:
        update_user(user_id, draft_grade=text[:40], state="ask_subject")
        send_message(chat_id, "Шаг 2 из 3: какой предмет нужен (математика, информатика, физика)?")
        return
    if user and user["state"] == "ask_subject" and text:
        update_user(user_id, draft_subject=text[:80], state="ask_time")
        send_message(chat_id, "Шаг 3 из 3: в какие дни и время удобно провести бесплатный вводный урок?")
        return

    send_message(chat_id, "Выбери действие кнопками ниже:", reply_markup=main_menu_keyboard())


def handle_callback(cb: dict[str, Any]) -> None:
    cb_id = cb["id"]
    data = cb.get("data", "")
    msg = cb.get("message", {})
    chat_id = msg.get("chat", {}).get("id")
    frm = cb.get("from", {})
    user_id = frm["id"]
    username = frm.get("username", "") or ""
    first_name = frm.get("first_name", "") or ""
    if not chat_id:
        answer_callback(cb_id)
        return

    upsert_user(user_id, username, first_name)

    if data in ("check_sub", "get_checklist"):
        if CHANNEL_ID and not check_channel_subscription(user_id):
            answer_callback(cb_id, "Подписка пока не найдена. Подпишись на канал и попробуй снова!", show_alert=True)
            send_message(
                chat_id,
                "Чтобы забрать шпаргалку и чек-лист ОГЭ, подпишись на канал и нажми «Я подписался»:",
                reply_markup=subscribe_keyboard(),
            )
            return
        answer_callback(cb_id, "Готово! Отправляю шпаргалку 📚")
        deliver_checklist(chat_id, user_id)
        return

    if data == "main_menu":
        answer_callback(cb_id)
        update_user(user_id, state=None)
        send_message(chat_id, "Главное меню НЕШколы:", reply_markup=main_menu_keyboard())
        return

    if data == "reminders_menu":
        answer_callback(cb_id)
        open_reminders_menu(chat_id, user_id)
        return

    if data == "rem_summary":
        answer_callback(cb_id)
        send_student_summary(chat_id, user_id)
        return

    if data == "rem_unlink":
        res = site_api_call("POST", "/api/bot/prefs", payload={"telegramId": user_id, "action": "unlink"})
        if res.get("success"):
            answer_callback(cb_id, "Аккаунт отвязан")
            send_message(chat_id, "🔌 Напоминания отключены, аккаунт отвязан. Вернуть можно через /reminders.", reply_markup=main_menu_keyboard())
        else:
            answer_callback(cb_id, "Ошибка отвязки", show_alert=True)
        return

    if data.startswith("rem_toggle_l:"):
        val = data.split(":", 1)[1] == "1"
        res = site_api_call("POST", "/api/bot/prefs", payload={"telegramId": user_id, "remindLessons": val})
        if res.get("success") and res.get("link"):
            answer_callback(cb_id, "Уроки: ВКЛ" if val else "Уроки: ВЫКЛ")
            rtext, rkb = _render_reminders_menu(res["link"])
            send_message(chat_id, rtext, reply_markup=rkb)
        else:
            answer_callback(cb_id, "Не удалось обновить настройку", show_alert=True)
        return

    if data.startswith("rem_toggle_h:"):
        val = data.split(":", 1)[1] == "1"
        res = site_api_call("POST", "/api/bot/prefs", payload={"telegramId": user_id, "remindHw": val})
        if res.get("success") and res.get("link"):
            answer_callback(cb_id, "ДЗ: ВКЛ" if val else "ДЗ: ВЫКЛ")
            rtext, rkb = _render_reminders_menu(res["link"])
            send_message(chat_id, rtext, reply_markup=rkb)
        else:
            answer_callback(cb_id, "Не удалось обновить настройку", show_alert=True)
        return

    if data.startswith("rem_lead:"):
        try:
            lead_min = int(data.split(":", 1)[1])
        except ValueError:
            answer_callback(cb_id)
            return
        res = site_api_call("POST", "/api/bot/prefs", payload={"telegramId": user_id, "lessonLeadMin": lead_min})
        if res.get("success") and res.get("link"):
            answer_callback(cb_id, f"Напоминать за {_lead_label(lead_min)}")
            rtext, rkb = _render_reminders_menu(res["link"])
            send_message(chat_id, rtext, reply_markup=rkb)
        else:
            answer_callback(cb_id, "Не удалось обновить настройку", show_alert=True)
        return

    if data == "book_lesson":
        answer_callback(cb_id)
        start_booking(chat_id, user_id)
        return

    if data.startswith("grade:"):
        grade = data.split(":", 1)[1][:40]
        update_user(user_id, draft_grade=grade, state="ask_subject")
        answer_callback(cb_id)
        kb = {
            "inline_keyboard": [
                [{"text": "Математика", "callback_data": "subj:Математика"}],
                [{"text": "Информатика", "callback_data": "subj:Информатика"}],
                [{"text": "Физика", "callback_data": "subj:Физика"}],
                [{"text": "Несколько предметов", "callback_data": "subj:Несколько предметов"}],
            ]
        }
        send_message(chat_id, f"Класс: <b>{grade}</b>\n\nШаг 2 из 3: какой предмет интересует?", reply_markup=kb)
        return

    if data.startswith("subj:"):
        subj = data.split(":", 1)[1][:80]
        update_user(user_id, draft_subject=subj, state="ask_time")
        answer_callback(cb_id)
        send_message(
            chat_id,
            f"Предмет: <b>{subj}</b>\n\nШаг 3 из 3: напиши одним сообщением, когда удобно связаться или провести бесплатный вводный урок (например: «будни после 17:00»).",
        )
        return

    answer_callback(cb_id)


def reminders_worker() -> None:
    if not BOT_API_SECRET:
        return
    while True:
        try:
            res = site_api_call("GET", "/api/bot/reminders/due", timeout=20)
            if res.get("success"):
                acked: list[str] = []
                for item in res.get("reminders") or []:
                    tg_id = item.get("telegramId")
                    dkey = item.get("dedupeKey")
                    rtype = item.get("type")
                    if not tg_id or not dkey:
                        continue
                    if rtype == "lesson":
                        title = html.escape(item.get("title") or "Занятие")
                        when = html.escape(item.get("scheduledAt") or "")
                        mins_left = int(item.get("minutesLeft") or 0)
                        text = (
                            f"<b>⏰ Скоро урок!</b>\n\n"
                            f"• <b>{title}</b>\n"
                            f"• Время: <b>{when}</b> (примерно через {mins_left} мин)\n"
                            f"• Длительность: {item.get('durationMin', 60)} мин\n\n"
                            "Подготовь тетрадь и загляни в личный кабинет."
                        )
                        kb = {
                            "inline_keyboard": [
                                [{"text": "📅 Открыть профиль", "url": f"{SITE_URL}/profile.html"}],
                                [{"text": "🔔 Настройки напоминаний", "callback_data": "reminders_menu"}],
                            ]
                        }
                    elif rtype == "homework":
                        items = item.get("items") or []
                        total_cnt = int(item.get("totalCount") or len(items))
                        hw_lines = []
                        for hw in items:
                            htitle = html.escape(hw.get("title") or "ДЗ")
                            subj = html.escape(hw.get("subject") or "")
                            dl = f" · до {html.escape(hw['deadline'])}" if hw.get("deadline") else ""
                            mark = " ⚠️ просрочено" if hw.get("overdue") else ""
                            hw_lines.append(f"• {htitle} ({subj}){dl}{mark}")
                        if total_cnt > len(items):
                            hw_lines.append(f"… и ещё {total_cnt - len(items)} задан.")
                        text = (
                            f"<b>📝 Напоминание о несделанных ДЗ ({total_cnt})</b>\n\n"
                            + "\n".join(hw_lines)
                            + "\n\nЗакрой хотя бы одно задание сегодня — так гораздо проще держать темп!"
                        )
                        kb = {
                            "inline_keyboard": [
                                [{"text": "📝 Перейти к ДЗ", "url": f"{SITE_URL}/homework.html"}],
                                [{"text": "🔔 Настройки напоминаний", "callback_data": "reminders_menu"}],
                            ]
                        }
                    else:
                        continue

                    send_res = send_message(int(tg_id), text, reply_markup=kb)
                    if send_res.get("ok"):
                        acked.append(str(dkey))
                if acked:
                    site_api_call("POST", "/api/bot/reminders/ack", payload={"dedupeKeys": acked}, timeout=20)
        except Exception as e:
            log.exception("Reminders worker error: %s", e)
        time.sleep(60)


def warmup_worker() -> None:
    while True:
        try:
            now = int(time.time())
            with DB_LOCK, sqlite3.connect(DB_PATH) as conn:
                conn.row_factory = sqlite3.Row
                due = conn.execute(
                    """
                    SELECT user_id, warmup_step FROM users
                    WHERE unsubscribed = 0
                      AND next_warmup_at IS NOT NULL
                      AND next_warmup_at <= ?
                      AND warmup_step < ?
                    """,
                    (now, len(WARMUP_MESSAGES)),
                ).fetchall()

            for row in due:
                uid = row["user_id"]
                step = row["warmup_step"]
                text, kb = WARMUP_MESSAGES[step]
                res = send_message(uid, text, reply_markup=kb)
                if not res.get("ok"):
                    desc = str(res.get("description", "")).lower()
                    if "blocked" in desc or "deactivated" in desc or "chat not found" in desc:
                        update_user(uid, unsubscribed=1, next_warmup_at=None)
                        continue
                next_step = step + 1
                if next_step < len(WARMUP_MESSAGES):
                    next_at = now + int(WARMUP_HOURS[next_step] * 3600)
                    update_user(uid, warmup_step=next_step, next_warmup_at=next_at)
                else:
                    update_user(uid, warmup_step=next_step, next_warmup_at=None)
        except Exception as e:
            log.exception("Warmup worker error: %s", e)
        time.sleep(60)


def main() -> None:
    if not BOT_TOKEN:
        log.error("BOT_TOKEN не задан! Скопируйте .env.example в .env и заполните токен от @BotFather.")
        sys.exit(1)

    init_db()
    me = tg_call("getMe")
    if not me.get("ok"):
        log.error("Не удалось подключиться к Telegram API: %s", me.get("description"))
        sys.exit(1)
    bot_user = me["result"].get("username", "")
    log.info("Бот запущен: @%s | channel=%s | admin=%s", bot_user, CHANNEL_ID or "off", ADMIN_ID or "off")

    t = threading.Thread(target=warmup_worker, daemon=True)
    t.start()
    if BOT_API_SECRET:
        tr = threading.Thread(target=reminders_worker, daemon=True)
        tr.start()
        log.info("Фоновая проверка напоминаний об уроках и ДЗ включена (API: %s)", SITE_API_URL)
    else:
        log.info("BOT_API_SECRET не задан — напоминания об уроках/ДЗ отключены до настройки")

    offset = 0
    while True:
        try:
            res = tg_call("getUpdates", {"offset": offset, "timeout": 25, "allowed_updates": ["message", "callback_query"]}, timeout=35)
            if not res.get("ok"):
                time.sleep(5)
                continue
            for upd in res.get("result", []):
                offset = upd["update_id"] + 1
                if "message" in upd:
                    handle_message(upd["message"])
                elif "callback_query" in upd:
                    handle_callback(upd["callback_query"])
        except KeyboardInterrupt:
            log.info("Остановка по Ctrl+C")
            break
        except Exception as e:
            log.exception("Polling error: %s", e)
            time.sleep(5)


if __name__ == "__main__":
    main()
