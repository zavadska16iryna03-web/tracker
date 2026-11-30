import sys, pathlib, re
root = pathlib.Path(__file__).resolve().parent.parent
owner = sys.argv[1] if len(sys.argv) > 1 else "__OWNER__"
src = (root / "study-tracker.html").read_text(encoding="utf-8")
store = (root / "site-src" / "supabase-store.js").read_text(encoding="utf-8")

def rep(old, new, s):
    assert old in s, old[:60]
    return s.replace(old, new, 1)

src = rep('<meta name="claude:viewport-fit-sides" content="cover">\n', '', src)
src = rep('<div class="today" id="today"></div>',
          '<div class="hdr-right"><div class="today" id="today"></div>'
          '<div class="syncrow"><span id="sync" class="mono muted"></span>'
          '<button class="btn ghost small" id="open-settings" type="button">Войти</button></div></div>', src)
src = rep('<div class="toast" id="toast" hidden></div>', '''<dialog id="sdlg">
  <form id="s-form">
    <h2>Вход</h2>
    <div id="s-in">
      <p class="muted" style="margin:0 0 10px;font-size:.88rem">Email и пароль. Войди один раз на каждом устройстве — дальше сайт тебя помнит.</p>
      <label>Email<input id="s-email" type="email" autocomplete="username" inputmode="email" placeholder="you@example.com"></label>
      <label style="margin-top:8px">Пароль<span class="passrow"><input id="s-pass" type="password" autocomplete="current-password" placeholder="Твой пароль"><button type="button" class="btn ghost small eye" data-for="s-pass">Показать</button></span></label>
      <p id="s-msg" class="muted" style="font-size:.88rem;margin:8px 0 0"></p>
      <div class="actions" style="margin-top:12px">
        <span class="spacer"></span>
        <button type="button" class="btn ghost" id="s-cancel">Отмена</button>
        <button type="submit" class="btn">Войти</button>
      </div>
    </div>
    <div id="s-out" hidden>
      <p style="margin:0">Ты вошла как <b id="s-who"></b>. Данные сохраняются в базе и видны на всех устройствах, где ты вошла.</p>
      <label style="margin-top:12px">Сменить пароль<span class="passrow"><input id="s-newpass" type="password" autocomplete="new-password" placeholder="Новый пароль, минимум 8 символов"><button type="button" class="btn ghost small eye" data-for="s-newpass">Показать</button></span></label>
      <p id="s-msg2" class="muted" style="font-size:.88rem;margin:6px 0 0"></p>
      <div class="actions" style="margin-top:12px">
        <button type="button" class="btn ghost small" id="s-logout">Выйти на этом устройстве</button>
        <span class="spacer"></span>
        <button type="button" class="btn ghost" id="s-setpass">Сохранить пароль</button>
        <button type="button" class="btn" id="s-cancel2">Готово</button>
      </div>
    </div>
  </form>
</dialog>
<div class="toast" id="toast" hidden></div>''', src)
src = rep('.toast{', '.hdr-right{display:flex;flex-direction:column;align-items:flex-end;gap:6px}\n.syncrow{display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:flex-end}\n.toast{', src)
src = rep('Сохранение недоступно в этом окне', 'Сначала войди (кнопка «Войти» справа вверху)', src)
sections = (root / "site-src" / "sections.js").read_text(encoding="utf-8")
i = src.index('(async function connect(){')
j = src.index('</script>', i)
src = src[:i] + src[j:]
k0 = src.index('/* ---------- init ---------- */')
src = src[:k0] + sections + "\n" + store + "\n" + src[k0:]
head = ('<!doctype html><html lang="ru"><head><meta charset="utf-8">'
        '<script>if(location.hostname.endsWith("github.io"))location.replace("https://tracker-theta-eosin.vercel.app/"+location.hash)</script>'
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
        '<meta name="apple-mobile-web-app-capable" content="yes">'
        '<meta name="apple-mobile-web-app-title" content="Учёба">'
        '<meta name="robots" content="noindex">'
        '<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.js"></script>'
        '<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0}[hidden]{display:none!important}</style>')
k = src.index('<div class="wrap">')
page = head + src[:k] + '</head><body>' + src[k:] + '</body></html>'
out = root / "site" / "index.html"
out.parent.mkdir(exist_ok=True)
out.write_text(page, encoding="utf-8")
print("built", out, len(page))
