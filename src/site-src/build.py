import sys, pathlib, re
root = pathlib.Path(__file__).resolve().parent.parent
owner = sys.argv[1] if len(sys.argv) > 1 else "__OWNER__"
src = (root / "study-tracker.html").read_text(encoding="utf-8")
store = (root / "site-src" / "github-store.js").read_text(encoding="utf-8").replace("__OWNER__", owner)

def rep(old, new, s):
    assert old in s, old[:60]
    return s.replace(old, new, 1)

src = rep('<meta name="claude:viewport-fit-sides" content="cover">\n', '', src)
src = rep('<div class="today" id="today"></div>',
          '<div class="hdr-right"><div class="today" id="today"></div>'
          '<div class="syncrow"><span id="sync" class="mono muted"></span>'
          '<button class="btn ghost small" id="open-settings" type="button">Ключ доступа</button></div></div>', src)
src = rep('<div class="toast" id="toast" hidden></div>', '''<dialog id="sdlg">
  <form id="s-form">
    <h2>Ключ доступа GitHub</h2>
    <p class="muted" style="margin:0;font-size:.88rem">Данные трекера лежат в твоём приватном репозитории. Ключ хранится только в этом браузере и отправляется только на GitHub.</p>
    <div class="two">
      <label>Владелец<input id="s-owner" type="text" autocomplete="off" autocapitalize="off"></label>
      <label>Репозиторий с данными<input id="s-repo" type="text" autocomplete="off" autocapitalize="off"></label>
    </div>
    <label>Ключ (fine-grained token)<input id="s-token" type="password" autocomplete="off" placeholder="github_pat_…"></label>
    <div class="actions">
      <button type="button" class="btn ghost small" id="s-forget">Забыть ключ на этом устройстве</button>
      <span class="spacer"></span>
      <button type="button" class="btn ghost" id="s-cancel">Отмена</button>
      <button type="submit" class="btn">Подключить</button>
    </div>
  </form>
</dialog>
<div class="toast" id="toast" hidden></div>''', src)
src = rep('.toast{', '.hdr-right{display:flex;flex-direction:column;align-items:flex-end;gap:6px}\n.syncrow{display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:flex-end}\n.toast{', src)
src = rep('Сохранение недоступно в этом окне', 'Сначала подключи ключ доступа', src)
sections = (root / "site-src" / "sections.js").read_text(encoding="utf-8")
i = src.index('(async function connect(){')
j = src.index('</script>', i)
src = src[:i] + src[j:]
k0 = src.index('/* ---------- init ---------- */')
src = src[:k0] + sections + "\n" + store + "\n" + src[k0:]
head = ('<!doctype html><html lang="ru"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
        '<meta name="apple-mobile-web-app-capable" content="yes">'
        '<meta name="apple-mobile-web-app-title" content="Учёба">'
        '<meta name="robots" content="noindex">'
        '<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0}[hidden]{display:none!important}</style>')
k = src.index('<div class="wrap">')
page = head + src[:k] + '</head><body>' + src[k:] + '</body></html>'
out = root / "site" / "index.html"
out.parent.mkdir(exist_ok=True)
out.write_text(page, encoding="utf-8")
print("built", out, len(page))
