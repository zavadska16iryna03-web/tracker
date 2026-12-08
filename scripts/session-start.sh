#!/bin/sh
# Запускается автоматически в начале каждой сессии Claude в этой папке (хук SessionStart).
# Подтягивает свежий код и данные-инструкции из GitHub, чтобы все компьютеры работали с одной версией.
D="${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/.." && pwd)}"
cd "$D" || exit 0
out=$(git pull --rebase --autostash 2>&1) || echo "Не удалось обновить tracker из GitHub: $out"
if [ -d tracker-data/.git ]; then
  out=$(git -C tracker-data pull --rebase --autostash 2>&1) || echo "Не удалось обновить tracker-data: $out"
else
  git clone --quiet https://github.com/zavadska16iryna03-web/tracker-data.git tracker-data 2>/dev/null \
    || echo "tracker-data не скачан: нужен вход в GitHub (gh auth login, затем gh auth setup-git)."
fi
echo "Проект Becoming обновлён из GitHub. Последний коммит: $(git log -1 --format='%h %ad %s' --date=short)"
st=$(git status --porcelain | head -5)
[ -n "$st" ] && { echo "Внимание: в папке есть неотправленные изменения:"; echo "$st"; }
exit 0
