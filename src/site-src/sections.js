/* ---------- дневник, вопросы, материалы, идеи, портфолио ---------- */
const ETYPES=[["work","Работа / практика"],["workshop","Воркшоп / курс"],["study","Учёба"],["event","Мероприятие"],["other","Другое"]];
const ETYPE=Object.fromEntries(ETYPES);
const ASPECTS={practice:["Практика","var(--p-practice)"],thesis:["Masterarbeit","var(--p-thesis)"],linkedin:["LinkedIn","var(--p-linkedin)"],portfolio:["Портфолио","var(--p-books)"],work:["Работа","var(--p-work)"],reports:["Отчёты STEP-NET","var(--p-reports)"],general:["О тебе","var(--p-other)"]};
const MTYPES=[["report","Отчёт"],["practice","Практика"],["thesis","Masterarbeit"],["workshop","Воркшоп / курс"],["linkedin","LinkedIn"],["other","Другое"]];
const MTYPE=Object.fromEntries(MTYPES);
const POST_ST=[["idea","Идея"],["draft","Черновик"],["ready","Готов"],["published","Опубликован"]];
const THESIS_ST=[["idea","Думаю"],["like","Нравится"],["chosen","Выбрала"],["no","Отказалась"]];
let diaryFilter="all";
const DFILTERS=[["all","Все"],["t_practice","Для практики"],["thesis","Masterarbeit"],["t_linkedin","LinkedIn"],["t_portfolio","Портфолио"]];
const arr=c=>Object.entries((GH.data&&GH.data[c])||{}).map(([id,v])=>({id,...v}));
const safeUrl=u=>typeof u==="string"&&/^https:\/\//.test(u)?u:null;

/* общий диалог-форма */
const gdlg=document.getElementById("gdlg");let gState=null;
function openForm(title,fields,values,onSave,onDelete){
  gState={fields,onSave,onDelete};values=values||{};
  document.getElementById("g-title").textContent=title;
  const box=document.getElementById("g-fields");box.replaceChildren();
  for(const f of fields){
    const id="g-"+f.key;let input;
    if(f.type==="check"){input=el("input",{type:"checkbox",id,class:"chk"});input.checked=!!values[f.key];box.append(el("label",{class:"checkline"},input,f.label));continue}
    if(f.type==="textarea")input=el("textarea",{id,placeholder:f.ph||""});
    else if(f.type==="select"){input=el("select",{id});for(const[v,l]of f.options)input.append(el("option",{value:v},l))}
    else input=el("input",{id,type:f.type||"text",placeholder:f.ph||""});
    input.value=values[f.key]??(f.def??"");
    if(f.type==="select"&&!input.value)input.value=f.options[0][0];
    box.append(el("label",{},el("span",{},f.label,f.hint?el("span",{class:"hint"}," — "+f.hint):null),input));
  }
  const del=document.getElementById("g-del");del.hidden=!onDelete;del.textContent="Удалить";del.className="btn ghost small";del.dataset.armed="";
  gdlg.showModal();
}
document.getElementById("g-cancel").onclick=()=>gdlg.close();
document.getElementById("g-del").onclick=e=>{
  const b=e.currentTarget;
  if(!b.dataset.armed){b.dataset.armed="1";b.textContent="Точно удалить?";b.className="btn danger small";return}
  gdlg.close();gState.onDelete();
};
document.getElementById("g-form").addEventListener("submit",e=>{
  e.preventDefault();const v={};
  for(const f of gState.fields){const i=document.getElementById("g-"+f.key);v[f.key]=f.type==="check"?i.checked:i.value.trim()}
  const first=gState.fields.find(f=>f.required);if(first&&!v[first.key]){document.getElementById("g-"+first.key).focus();return}
  gdlg.close();gState.onSave(v);
});
function fld(label,text){return text?el("div",{class:"fld"},el("b",{},label),text):null}
function apill(key){const a=ASPECTS[key]||ASPECTS.general;return el("span",{class:"pill proj",style:"--c:"+a[1]},a[0])}

/* дневник */
const ENTRY_FIELDS=[
  {key:"date",label:"Дата",type:"date",def:TODAY},
  {key:"type",label:"Что это было",type:"select",options:ETYPES},
  {key:"title",label:"Коротко, одной строкой",ph:"Например: анализ опроса грузинских студентов",required:true},
  {key:"what",label:"Что делала?",type:"textarea",ph:"Задачи, шаги, с кем работала, какие инструменты"},
  {key:"result",label:"Что получилось?",type:"textarea",ph:"Результат, цифры, что сдала или запустила"},
  {key:"learned",label:"Чему научилась?",hint:"навыки, знания",type:"textarea"},
  {key:"hard",label:"Что было сложным или удивило?",type:"textarea"},
  {key:"thesis",label:"Связь с Masterarbeit",hint:"если есть",type:"textarea",ph:"Вопрос или наблюдение, которое можно исследовать"},
  {key:"t_practice",label:"Пойдёт в отчёт по практике",type:"check"},
  {key:"t_linkedin",label:"Можно рассказать в LinkedIn",type:"check"},
  {key:"t_portfolio",label:"Добавить в портфолио",type:"check"},
];
function openEntry(e){
  openForm(e?"Запись в дневнике":"Новая запись",ENTRY_FIELDS,e||{t_practice:true},
    v=>write(db=>e?db.doc("entries/"+e.id).update(v):db.collection("entries").add({...v,ts:Date.now()}),e?"Сохранено":"Запись добавлена"),
    e?()=>write(db=>db.doc("entries/"+e.id).delete(),"Запись удалена"):null);
}
document.getElementById("add-entry").onclick=()=>openEntry(null);
function renderDiary(){
  const fb=document.getElementById("diary-filter");fb.replaceChildren();
  for(const[k,l]of DFILTERS)fb.append(el("button",{type:"button","aria-pressed":String(diaryFilter===k),onclick:()=>{diaryFilter=k;renderDiary()}},l));
  const box=document.getElementById("diary");box.replaceChildren();
  if(!GH.data){box.append(el("div",{class:"empty"},"Данные появятся после входа."));return}
  let es=arr("entries").sort((a,b)=>(b.date||"").localeCompare(a.date||"")||(b.ts||0)-(a.ts||0));
  if(diaryFilter!=="all")es=es.filter(e=>diaryFilter==="thesis"?!!e.thesis:!!e[diaryFilter]);
  if(!es.length){box.append(el("div",{class:"empty"},diaryFilter==="all"?"Записей пока нет. Нажми «+ Новая запись» после рабочего дня, воркшопа или встречи — 3–5 минут хватит.":"Нет записей с этой отметкой."));return}
  let wk=null;
  for(const e of es){
    const w=mondayOf(e.date||TODAY);
    if(w!==wk){wk=w;box.append(el("div",{class:"week-h"},"Неделя "+fmt(w)+" – "+fmt(addDays(w,6))))}
    box.append(el("div",{class:"card clickable",tabindex:"0",role:"button",onclick:()=>openEntry(e),onkeydown:ev=>{if(ev.key==="Enter")openEntry(e)}},
      el("div",{class:"head"},el("span",{class:"mono"},fmt(e.date)),el("span",{class:"pill"},ETYPE[e.type]||"Другое"),
        e.t_practice?apill("practice"):null,e.thesis?apill("thesis"):null,e.t_linkedin?apill("linkedin"):null,e.t_portfolio?apill("portfolio"):null),
      el("div",{class:"ttl"},e.title||"Без названия"),
      fld("Что делала",e.what),fld("Результат",e.result),fld("Чему научилась",e.learned),fld("Сложное",e.hard),fld("Для Masterarbeit",e.thesis)));
  }
}

/* вопросы */
function renderQuestions(){
  const box=document.getElementById("questions");box.replaceChildren();
  const qs=arr("questions").sort((a,b)=>(a.ts||0)-(b.ts||0));
  const open=qs.filter(q=>q.status!=="answered"),done=qs.filter(q=>q.status==="answered").reverse();
  if(!GH.data){box.append(el("div",{class:"empty"},"Вопросы появятся после входа."));return}
  if(!qs.length){box.append(el("div",{class:"empty"},"Вопросов пока нет. Напиши мне «сделай разбор», и я задам новые."));return}
  if(!open.length)box.append(el("div",{class:"empty"},"На все вопросы есть ответы. Новые появятся после следующего разбора."));
  const card=(q,answered)=>{
    const ta=el("textarea",{id:"qa-"+q.id,placeholder:"Твой ответ"});ta.value=q.answer||"";
    const btn=el("button",{class:"btn small",type:"button"},answered?"Сохранить ответ":"Ответить");
    btn.onclick=()=>{const v=ta.value.trim();if(!v){ta.focus();return}write(db=>db.doc("questions/"+q.id).update({answer:v,status:"answered",answeredAt:TODAY}),"Ответ сохранён")};
    const skip=answered?null:el("button",{class:"linkbtn",type:"button",style:"color:var(--muted)"},"пропустить");
    if(skip)skip.onclick=()=>write(db=>db.doc("questions/"+q.id).update({answer:"(пропущено)",status:"answered",answeredAt:TODAY}));
    return el("div",{class:"card"+(answered?" answered":"")},el("div",{class:"head"},apill(q.aspect),q.ts?el("span",{class:"mono"},fmt(iso(new Date(q.ts)))):null),
      el("div",{class:"ttl"},q.q),q.why?el("div",{class:"fld muted"},q.why):null,ta,el("div",{class:"acts"},btn,skip));
  };
  for(const q of open)box.append(card(q,false));
  if(done.length){box.append(el("div",{class:"week-h"},"С ответом · "+done.length));for(const q of done)box.append(card(q,true))}
}

/* материалы */
function renderMaterials(){
  const box=document.getElementById("materials");box.replaceChildren();
  if(!GH.data){box.append(el("div",{class:"empty"},"Материалы появятся после входа."));return}
  const ms=arr("materials").sort((a,b)=>(b.ts||0)-(a.ts||0));
  if(!ms.length){box.append(el("div",{class:"empty"},"Пока ничего не загружено. Начни с документов по практике и PDF профиля LinkedIn."));return}
  for(const m of ms){
    const openB=el("button",{class:"btn small ghost",type:"button"},"Открыть");openB.onclick=()=>openMaterial(m);
    let armed=false;const delB=el("button",{class:"linkbtn",type:"button",style:"color:var(--muted)"},"удалить");
    delB.onclick=()=>{if(!armed){armed=true;delB.textContent="точно удалить файл?";delB.style.color="var(--bad)";setTimeout(()=>{armed=false;delB.textContent="удалить";delB.style.color="var(--muted)"},3500);return}deleteMaterial(m)};
    const kb=m.size>1048576?(m.size/1048576).toFixed(1)+" МБ":Math.max(1,Math.round((m.size||0)/1024))+" КБ";
    box.append(el("div",{class:"card"},el("div",{class:"head"},el("span",{class:"mono"},fmt(m.date)),el("span",{class:"pill"},MTYPE[m.type]||"Другое"),el("span",{class:"mono"},kb),m.reviewed?el("span",{class:"pill now"},"Claude посмотрел"):null),
      el("div",{class:"ttl"},m.name),m.note?el("div",{class:"fld"},m.note):null,el("div",{class:"acts"},openB,delB)));
  }
}
async function uploadFiles(files){
  if(!S.db){toast("Сначала войди");return}
  const list=[...files];if(!list.length){toast("Сначала выбери файл");return}
  const btn=document.getElementById("m-submit");btn.disabled=true;
  const type=document.getElementById("m-type").value,note=document.getElementById("m-note").value.trim();
  let ok=0;
  for(const f of list){
    if(f.size>20*1048576){toast("«"+f.name+"» больше 20 МБ — пропускаю");continue}
    btn.textContent="Загружаю "+(ok+1)+" из "+list.length+"…";
    try{await uploadMaterial(f,type,note);ok++}catch(err){toast("«"+f.name+"» не загрузился: "+((err&&err.message)||"ошибка"));console.error(err)}
  }
  document.getElementById("m-file").value="";document.getElementById("m-note").value="";
  btn.disabled=false;btn.textContent="Загрузить";
  if(ok)toast(ok===1?"Файл загружен":"Загружено файлов: "+ok);
}
document.getElementById("mat-form").addEventListener("submit",e=>{e.preventDefault();uploadFiles(document.getElementById("m-file").files)});
(()=>{const f=document.getElementById("mat-form");
  ["dragenter","dragover"].forEach(ev=>f.addEventListener(ev,e=>{e.preventDefault();f.classList.add("drag")}));
  ["dragleave","drop"].forEach(ev=>f.addEventListener(ev,e=>{e.preventDefault();f.classList.remove("drag")}));
  f.addEventListener("drop",e=>{if(e.dataTransfer&&e.dataTransfer.files.length)uploadFiles(e.dataTransfer.files)});
})();

/* идеи */
function ideaFields(kind){return kind==="post"?[
  {key:"title",label:"Тема поста",required:true},
  {key:"status",label:"Статус",type:"select",options:POST_ST},
  {key:"week",label:"Неделя публикации",type:"date"},
  {key:"note",label:"Главная мысль",type:"textarea",ph:"Что читатель должен вынести из поста"},
  {key:"draft",label:"Черновик",type:"textarea"},
  {key:"source",label:"Откуда идея",ph:"Запись в дневнике, воркшоп, отчёт…"},
]:[
  {key:"title",label:"Тема или вопрос исследования",required:true},
  {key:"status",label:"Статус",type:"select",options:THESIS_ST},
  {key:"note",label:"Почему интересно, какие данные и метод",type:"textarea"},
  {key:"source",label:"Откуда идея",ph:"Отчёт, практика, курс…"},
]}
function openIdea(i,kind){
  kind=i?i.kind:kind;
  openForm(i?(kind==="post"?"Идея поста":"Тема Masterarbeit"):(kind==="post"?"Новая идея поста":"Новая тема"),ideaFields(kind),i||{status:"idea"},
    v=>write(db=>i?db.doc("ideas/"+i.id).update(v):db.collection("ideas").add({...v,kind,by:"me",ts:Date.now()}),"Сохранено"),
    i?()=>write(db=>db.doc("ideas/"+i.id).delete(),"Удалено"):null);
}
document.getElementById("add-post").onclick=()=>openIdea(null,"post");
document.getElementById("add-thesis").onclick=()=>openIdea(null,"thesis");
function renderIdeas(){
  for(const kind of["post","thesis"]){
    const box=document.getElementById("ideas-"+kind);box.replaceChildren();
    if(!GH.data){box.append(el("div",{class:"empty"},"Появятся после входа."));continue}
    const ST=Object.fromEntries(kind==="post"?POST_ST:THESIS_ST);
    const order=(kind==="post"?POST_ST:THESIS_ST).map(x=>x[0]);
    const is=arr("ideas").filter(x=>x.kind===kind).sort((a,b)=>order.indexOf(a.status)-order.indexOf(b.status)||(a.week||"9").localeCompare(b.week||"9")||(b.ts||0)-(a.ts||0));
    if(!is.length){box.append(el("div",{class:"empty"},kind==="post"?"Идей пока нет. Отмечай в дневнике «Можно рассказать в LinkedIn», и я предложу темы.":"Идей пока нет. Заполняй в дневнике поле «Связь с Masterarbeit», и я соберу варианты тем."));continue}
    for(const x of is){
      const stCls={published:"now",ready:"soon",chosen:"now",like:"soon",no:"late"}[x.status]||"";
      box.append(el("div",{class:"card clickable",tabindex:"0",role:"button",onclick:()=>openIdea(x),onkeydown:ev=>{if(ev.key==="Enter")openIdea(x)}},
        el("div",{class:"head"},el("span",{class:"pill "+stCls},ST[x.status]||ST.idea),x.week?el("span",{class:"mono"},"неделя "+fmt(mondayOf(x.week))):null,x.by==="claude"?el("span",{class:"pill"},"от Claude"):null),
        el("div",{class:"ttl"},x.title),fld("Главная мысль",x.note),x.draft?fld("Черновик",x.draft.length>280?x.draft.slice(0,280)+"…":x.draft):null,fld("Откуда",x.source)));
    }
  }
}

/* портфолио */
const PF_FIELDS=[
  {key:"title",label:"Проект или достижение",required:true},
  {key:"period",label:"Когда",ph:"Например: осень 2026"},
  {key:"role",label:"Моя роль"},
  {key:"result",label:"Результат",type:"textarea",ph:"Что получилось, цифры, кому помогло"},
  {key:"skills",label:"Навыки",hint:"через запятую",ph:"анализ данных, отчётность, немецкий"},
  {key:"link",label:"Ссылка",hint:"если есть",type:"url",ph:"https://…"},
];
function openPf(p){
  openForm(p?"Пункт портфолио":"Новый пункт портфолио",PF_FIELDS,p||{},
    v=>write(db=>p?db.doc("portfolio/"+p.id).update(v):db.collection("portfolio").add({...v,by:"me",ts:Date.now()}),"Сохранено"),
    p?()=>write(db=>db.doc("portfolio/"+p.id).delete(),"Удалено"):null);
}
document.getElementById("add-portfolio").onclick=()=>openPf(null);
function renderPortfolio(){
  const box=document.getElementById("portfolio");box.replaceChildren();
  if(!GH.data){box.append(el("div",{class:"empty"},"Появится после входа."));return}
  const ps=arr("portfolio").sort((a,b)=>(b.ts||0)-(a.ts||0));
  if(!ps.length){box.append(el("div",{class:"empty"},"Пока пусто. Отмечай в дневнике «Добавить в портфолио», и я соберу пункты."));return}
  for(const p of ps){
    const url=safeUrl(p.link);
    box.append(el("div",{class:"card clickable",tabindex:"0",role:"button",onclick:ev=>{if(ev.target.closest("a"))return;openPf(p)},onkeydown:ev=>{if(ev.key==="Enter")openPf(p)}},
      el("div",{class:"head"},p.period?el("span",{class:"mono"},p.period):null,p.by==="claude"?el("span",{class:"pill"},"от Claude"):null),
      el("div",{class:"ttl"},p.title),fld("Роль",p.role),fld("Результат",p.result),
      p.skills?el("div",{class:"head"},...p.skills.split(",").map(s=>s.trim()).filter(Boolean).map(s=>el("span",{class:"pill proj",style:"--c:var(--accent)"},s))):null,
      url?el("a",{href:url,target:"_blank",rel:"noopener"},"Открыть ссылку"):null));
  }
}
/* отчёт по практике */
const REP_ST=[["empty","Пусто"],["material","Есть материал"],["draft","Есть в черновике"],["text","Текст от Claude"],["done","Готово"]];
const REP_STM=Object.fromEntries(REP_ST);
const REP_CLS={empty:"late",material:"soon",draft:"now",text:"now",done:"now"};
async function copyText(txt,btn){
  try{await navigator.clipboard.writeText(txt);btn.textContent="Скопировано ✓"}
  catch{const ta=el("textarea",{style:"position:fixed;left:-9999px"});ta.value=txt;document.body.append(ta);ta.select();try{document.execCommand("copy");btn.textContent="Скопировано ✓"}catch{btn.textContent="Выдели текст и скопируй"}ta.remove()}
  setTimeout(()=>btn.textContent="Скопировать текст",2500);
}
function openRep(r){
  openForm(r.title,[
    {key:"status",label:"Статус",type:"select",options:REP_ST},
    {key:"note",label:"Что нужно для раздела",type:"textarea"},
    {key:"text",label:"Текст раздела",hint:"можно править",type:"textarea"},
  ],r,v=>write(db=>db.doc("report/"+r.id).update({...v,updated:TODAY}),"Сохранено"),null);
}
function renderReport(){
  const box=document.getElementById("report");if(!box)return;box.replaceChildren();
  const sum=document.getElementById("rep-sum"),bar=document.getElementById("rep-bar"),dbox=document.getElementById("rep-diary");
  dbox.replaceChildren();
  if(!GH.data){box.append(el("div",{class:"empty"},"Появится после входа."));sum.textContent="";return}
  const rs=arr("report").sort((a,b)=>(a.order||0)-(b.order||0));
  if(!rs.length){box.append(el("div",{class:"empty"},"Разделов пока нет. Попроси Claude разметить отчёт."));return}
  const okN=rs.filter(r=>["draft","text","done"].includes(r.status)).length;
  sum.textContent=okN+" из "+rs.length+" разделов";bar.style.width=Math.round(okN/rs.length*100)+"%";
  const nDiary=arr("entries").filter(e=>e.t_practice).length;
  dbox.append(el("span",{class:"pill proj",style:"--c:var(--p-diary)"},"Записей в дневнике для практики: "+nDiary),
    el("button",{class:"linkbtn",type:"button",onclick:()=>{diaryFilter="t_practice";selectTab("diary");renderDiary()}},"Открыть их →"));
  const Q=(GH.data.questions)||{};
  for(const r of rs){
    const qs=(r.questions||[]).map(id=>({id,...(Q[id]||{})})).filter(q=>q.q);
    const qlist=qs.length?el("div",{class:"qlist"},el("b",{class:"label"},"Вопросы для этого раздела"),
      ...qs.map(q=>el("button",{type:"button",onclick:()=>selectTab("questions")},el("span",{},q.status==="answered"?"✓":"○"),el("span",{class:q.status==="answered"?"muted":""},q.q)))):null;
    let txt=null;
    if(r.text){
      const cb=el("button",{class:"btn small",type:"button"},"Скопировать текст");cb.onclick=()=>copyText(r.text,cb);
      txt=el("div",{style:"display:flex;flex-direction:column;gap:6px"},el("b",{class:"label"},"Текст раздела"+(r.textBy==="claude"?" · от Claude":"")),el("div",{class:"reptext"},r.text),el("div",{class:"acts"},cb));
    }
    const edit=el("button",{class:"linkbtn",type:"button",onclick:()=>openRep(r)},"Изменить");
    box.append(el("div",{class:"card rep-card"},
      el("div",{class:"head"},el("span",{class:"pill "+(REP_CLS[r.status]||"")},REP_STM[r.status]||"Пусто"),r.merkblatt?el("span",{class:"pill"},"Merkblatt "+r.merkblatt):null,r.pages?el("span",{class:"mono"},"~"+r.pages+" стр."):null,el("span",{style:"flex:1"}),edit),
      el("div",{class:"ttl"},r.title),r.note?el("div",{class:"fld"},r.note):null,qlist,txt));
  }
}
/* мой бренд */
const BRAND_FIELDS=[
  {key:"headline",label:"Заголовок для LinkedIn",hint:"одна строка"},
  {key:"about",label:"Обо мне",type:"textarea"},
  {key:"usp",label:"Моё УТП (USP)",type:"textarea"},
  {key:"positioning",label:"Варианты позиционирования",hint:"по строке на вариант",type:"textarea"},
  {key:"audience",label:"Для кого я",hint:"по строке",type:"textarea"},
  {key:"pillars",label:"Темы для LinkedIn",hint:"по строке на тему",type:"textarea"},
  {key:"status",label:"Статус",type:"select",options:[["draft","Черновик — уточняем"],["final","Утверждено"]]},
];
function brandData(){return(GH.data&&GH.data.brand&&GH.data.brand.main)||null}
document.getElementById("edit-brand").onclick=()=>{
  if(!GH.data){toast("Сначала войди");return}
  const b=brandData()||{status:"draft"};
  openForm("Мой бренд",BRAND_FIELDS,b,v=>write(db=>db.doc("brand/main").set({...b,...v,updated:TODAY}),"Сохранено"),null);
};
function lines(x){return(x||"").split("\n").map(s=>s.replace(/^[-•\s]+/,"").trim()).filter(Boolean)}
function renderBrand(){
  const box=document.getElementById("brand");if(!box)return;box.replaceChildren();
  if(!GH.data){box.append(el("div",{class:"empty"},"Появится после входа."));return}
  const b=brandData();
  if(!b){box.append(el("div",{class:"empty"},"Пока пусто. Попроси Claude набросать «Обо мне» и USP."));return}
  const list=(title,arr)=>arr.length?el("div",{},el("b",{class:"label"},title),el("ul",{},...arr.map(x=>el("li",{},x)))):null;
  box.append(el("div",{class:"brand"},
    el("div",{class:"head"},el("span",{class:"pill "+(b.status==="final"?"now":"soon")},b.status==="final"?"Утверждено":"Черновик — уточняем"),b.by==="claude"?el("span",{class:"pill"},"от Claude"):null),
    b.headline?el("div",{class:"headline"},b.headline):null,
    b.usp?el("div",{class:"usp"},el("b",{class:"label",style:"display:block"},"Моё УТП"),b.usp):null,
    b.about?fld("Обо мне",b.about):null,
    el("div",{class:"cols"},list("Варианты позиционирования",lines(b.positioning)),list("Для кого я",lines(b.audience)),list("Темы для LinkedIn",lines(b.pillars)))));
}
function renderExtra(){renderBrand();renderReport();renderDiary();renderQuestions();renderMaterials();renderIdeas();renderPortfolio()}
