#!/data/data/com.termux/files/usr/bin/bash
set -e

SRC="/sdcard/Download/neshkola_bot"
DST="$HOME/neshkola_bot"

if [ ! -d "$SRC" ]; then
  echo "Папка $SRC не найдена. Проверьте, что adb push выполнен и у Termux есть доступ к памяти (termux-setup-storage)."
  exit 1
fi

mkdir -p "$DST"
cp -f "$SRC/bot.py" "$SRC/run.sh" "$SRC/.env.example" "$SRC/README.md" "$DST/"
chmod +x "$DST/run.sh" "$DST/bot.py"

if [ ! -f "$DST/.env" ]; then
  cp "$DST/.env.example" "$DST/.env"
  echo "Создан файл $DST/.env — заполните в нём BOT_TOKEN, CHANNEL_ID и ADMIN_ID."
else
  echo "Файл $DST/.env уже существует — не перезаписываю."
fi

if ! command -v python3 >/dev/null 2>&1; then
  echo "Python 3 не найден, устанавливаю..."
  pkg install -y python
fi

echo ""
echo "Готово! Файлы бота установлены в $DST (другой ваш бот не затронут)."
echo "Дальше:"
echo "  1) nano $DST/.env"
echo "  2) $DST/run.sh start"
echo "  3) $DST/run.sh status"
