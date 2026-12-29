#!/data/data/com.termux/files/usr/bin/bash
set -e

DIR="$(cd "$(dirname "$0")" && pwd)"
PID_FILE="$DIR/bot.pid"
LOG_FILE="$DIR/bot.log"

is_running() {
  [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null
}

case "${1:-status}" in
  start)
    if is_running; then
      echo "Бот уже запущен (PID $(cat "$PID_FILE"))."
      exit 0
    fi
    cd "$DIR"
    nohup python3 -u "$DIR/bot.py" >> "$LOG_FILE" 2>&1 &
    echo $! > "$PID_FILE"
    sleep 1
    if is_running; then
      echo "Бот запущен (PID $(cat "$PID_FILE")). Логи: $LOG_FILE"
    else
      echo "Не удалось запустить. Последние строки лога:"
      tail -n 20 "$LOG_FILE" || true
      exit 1
    fi
    ;;
  stop)
    if is_running; then
      kill "$(cat "$PID_FILE")" && rm -f "$PID_FILE"
      echo "Бот остановлен."
    else
      rm -f "$PID_FILE"
      echo "Бот не запущен."
    fi
    ;;
  restart)
    "$0" stop
    sleep 1
    "$0" start
    ;;
  status)
    if is_running; then
      echo "Бот работает (PID $(cat "$PID_FILE"))."
    else
      echo "Бот остановлен."
    fi
    ;;
  logs)
    tail -n 40 -f "$LOG_FILE"
    ;;
  *)
    echo "Использование: $0 {start|stop|restart|status|logs}"
    exit 1
    ;;
esac
