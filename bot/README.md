# Telegram-бот НЕШколы (воронка)

Лёгкий бот на чистом Python 3 (без `pip install` и сторонних библиотек) — спокойно работает в Termux рядом с другими ботами.

## Что умеет
- `/start [источник]` — приветствие и учёт источника (`diag_math_oge`, `trainer_...`).
- Проверка подписки на канал (если заполнен `CHANNEL_ID`) → выдача шпаргалки и чек-листа ОГЭ.
- Автоматический прогрев из 4 сообщений (хранится в SQLite `neshkola_bot.db`, не теряется при перезапуске).
- Запись на бесплатный вводный урок (класс → предмет → удобное время) с мгновенным уведомлением на `ADMIN_ID`.
- `/stats` — статистика для администратора.
- `/stop` — отписка от напоминаний.

## Установка на Android (Termux)
Файлы уже можно положить в `/sdcard/Download/neshkola_bot` через `adb push`, затем в Termux выполнить:

```bash
termux-setup-storage   # один раз, если ещё не давали доступ
bash /sdcard/Download/neshkola_bot/setup_termux.sh
nano ~/neshkola_bot/.env
~/neshkola_bot/run.sh start
```

Полезные команды:
- `~/neshkola_bot/run.sh status`
- `~/neshkola_bot/run.sh logs`
- `~/neshkola_bot/run.sh restart`
- `~/neshkola_bot/run.sh stop`

> **Важно:** если указан `CHANNEL_ID`, добавьте бота в канал как администратора, иначе Telegram не позволит проверять подписку (`getChatMember`).
