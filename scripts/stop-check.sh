#!/bin/sh
# Запускается, когда Claude заканчивает ответ (хук Stop). Если остались изменения,
# не отправленные в GitHub, просит Claude сделать commit и push, чтобы другие компьютеры их получили.
input=$(cat)
echo "$input" | grep -Eq '"stop_hook_active" *: *true' && exit 0
D="${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/.." && pwd)}"
cd "$D" || exit 0
dirty=$(git status --porcelain 2>/dev/null | head -3)
ahead=$(git rev-list --count @{u}..HEAD 2>/dev/null || echo 0)
ddirty=""; dahead=0
if [ -d tracker-data/.git ]; then
  ddirty=$(git -C tracker-data status --porcelain 2>/dev/null | head -3)
  dahead=$(git -C tracker-data rev-list --count @{u}..HEAD 2>/dev/null || echo 0)
fi
if [ -n "$dirty$ddirty" ] || [ "$ahead" != "0" ] || [ "$dahead" != "0" ]; then
  printf '%s\n' '{"decision":"block","reason":"В папке проекта есть изменения, не отправленные в GitHub. По правилам CLAUDE.md: если менялись исходники — пересобери index.html, затем git commit и git push (и в tracker, и в tracker-data), чтобы другие компьютеры и сессии их получили. Если изменения сохранять не нужно — скажи об этом пользователю и не отправляй."}'
fi
exit 0
