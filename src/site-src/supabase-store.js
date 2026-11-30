/* ---------- хранение в Supabase (вход по email) ---------- */
const SB_URL="https://qzcrulxljphsfapdxilt.supabase.co";
const SB_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InF6Y3J1bHhsanBoc2ZhcGR4aWx0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwNjM1MzgsImV4cCI6MjExMTYzOTUzOH0.l1iLHmiAqJ9K5n_-ZKGdnkYgOopYiKIBILp3YCPlxRs";
const SB=window.supabase.createClient(SB_URL,SB_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const GH={data:null,version:0,uid:null,email:"",saving:false,dirty:false,channel:null,deleted:new Set()};
const SKELETON={tasks:{},books:{},entries:{},questions:{},materials:{},ideas:{},portfolio:{},linkedin_days:{},linkedin_posts:{},meta:{}};

function setSync(msg,bad){const s=document.getElementById("sync");s.textContent=msg||"";s.style.color=bad?"var(--bad)":""}
function derive(){
  const D=GH.data;
  const arr=c=>Object.entries(D[c]||{}).map(([id,v])=>({id,...v}));
  S.tasks=arr("tasks"); S.books=arr("books");
  S.log=[];
  S.liDays=Object.fromEntries(Object.entries(D.linkedin_days||{}).map(([k,v])=>[k,v.days||{}]));
  S.liPosts=D.linkedin_posts||{};
  S.loaded={tasks:true,books:true,log:true};
}
function changed(){derive();renderAll();scheduleSave()}
const clone=v=>JSON.parse(JSON.stringify(v));
function makeDb(){
  const col=c=>(GH.data[c]=GH.data[c]||{});
  return{
    doc(p){const[c,id]=p.split("/");return{
      async set(v){col(c)[id]=clone(v);changed()},
      async update(v){if(!col(c)[id])throw{code:"invalid_argument"};Object.assign(col(c)[id],clone(v));changed()},
      async delete(){delete col(c)[id];GH.deleted.add(c+"/"+id);changed()}}},
    collection(c){return{async add(v){const id=Date.now().toString(36)+Math.random().toString(36).slice(2,6);col(c)[id]=clone(v);changed();return{id}}}}
  };
}
let saveTimer=null;
function scheduleSave(){GH.dirty=true;setSync("Сохраняю…");clearTimeout(saveTimer);saveTimer=setTimeout(save,900)}
async function save(){
  if(GH.saving){scheduleSave();return}
  GH.saving=true;GH.dirty=false;
  try{
    const payload=clone(GH.data);
    let{data,error}=await SB.from("user_data").update({data:payload,version:GH.version+1,updated_at:new Date().toISOString()}).eq("user_id",GH.uid).eq("version",GH.version).select("version");
    if(error)throw error;
    if(!data||!data.length){ // кто-то (другое устройство или Claude) успел сохранить — объединяем, ничего не теряя
      const cur=await SB.from("user_data").select("data,version").eq("user_id",GH.uid).single();
      if(cur.error)throw cur.error;
      const merged=mergeData(cur.data.data||{},payload);
      ({data,error}=await SB.from("user_data").update({data:merged,version:cur.data.version+1,updated_at:new Date().toISOString()}).eq("user_id",GH.uid).eq("version",cur.data.version).select("version"));
      if(error||!data||!data.length)throw error||{message:"conflict"};
      GH.data={...clone(SKELETON),...merged};derive();renderAll();
    }
    GH.version=data[0].version;
    if(!GH.dirty)setSync("Сохранено ✓");
  }catch(e){
    console.error(e);GH.dirty=true;
    setSync("Нет связи — сохраню позже",true);clearTimeout(saveTimer);saveTimer=setTimeout(save,6000);
  }finally{GH.saving=false}
}
function mergeData(remote,local){
  const out=clone(local);
  for(const[k,v]of Object.entries(remote)){
    if(!(k in out)){out[k]=clone(v);continue}
    if(v&&typeof v==="object"&&!Array.isArray(v)&&out[k]&&typeof out[k]==="object"){
      for(const[id,item]of Object.entries(v)){if(!(id in out[k])&&!GH.deleted.has(k+"/"+id))out[k][id]=clone(item)}
    }
  }
  return out;
}
async function loadData(){
  setSync("Загружаю…");
  let{data,error}=await SB.from("user_data").select("data,version").eq("user_id",GH.uid).maybeSingle();
  if(error){status("Не получилось загрузить данные. Проверь интернет и обнови страницу.");setSync("");return}
  if(!data){
    const ins=await SB.from("user_data").insert({user_id:GH.uid,data:SKELETON,version:1}).select("data,version").single();
    if(ins.error){status("Не получилось создать хранилище данных. Обнови страницу.");setSync("");return}
    data=ins.data;
  }
  GH.data={...clone(SKELETON),...data.data};GH.version=data.version;
  S.db=makeDb();derive();renderAll();status("");setSync("Сохранено ✓");
  subscribeLive();
}
function subscribeLive(){
  if(GH.channel)SB.removeChannel(GH.channel);
  GH.channel=SB.channel("user_data_"+GH.uid)
    .on("postgres_changes",{event:"UPDATE",schema:"public",table:"user_data",filter:"user_id=eq."+GH.uid},p=>{
      const n=p.new;if(!n||n.version<=GH.version||GH.dirty||GH.saving)return;
      GH.data={...clone(SKELETON),...n.data};GH.version=n.version;derive();renderAll();setSync("Обновлено с другого устройства");
    }).subscribe();
}
async function refreshIfIdle(){
  if(!GH.uid||!GH.data||GH.dirty||GH.saving||document.hidden)return;
  const{data}=await SB.from("user_data").select("data,version").eq("user_id",GH.uid).maybeSingle();
  if(data&&data.version>GH.version&&!GH.dirty&&!GH.saving){GH.data={...clone(SKELETON),...data.data};GH.version=data.version;derive();renderAll()}
}
document.addEventListener("visibilitychange",refreshIfIdle);
window.addEventListener("focus",refreshIfIdle);
window.addEventListener("beforeunload",e=>{if(GH.dirty||GH.saving){e.preventDefault();e.returnValue=""}});

/* файлы-материалы в Supabase Storage */
async function uploadMaterial(file,type,note){
  const safe=file.name.normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^A-Za-z0-9._-]+/g,"_").slice(-80)||"file";
  const path=`${GH.uid}/${TODAY}-${Date.now().toString(36)}-${safe}`;
  const{error}=await SB.storage.from("materials").upload(path,file,{contentType:file.type||"application/octet-stream",upsert:false});
  if(error)throw error;
  await S.db.collection("materials").add({name:file.name,path,store:"supabase",size:file.size,mime:file.type||"",type,note,date:TODAY,ts:Date.now()});
}
async function openMaterial(m){
  if(m.store!=="supabase"){toast("Этот файл хранится в старом месте — загрузи его заново");return}
  const w=window.open("","_blank");
  const{data,error}=await SB.storage.from("materials").createSignedUrl(m.path,300);
  if(error||!data){if(w)w.close();toast("Не получилось открыть файл");return}
  if(w&&!w.closed)w.location.href=data.signedUrl;else location.href=data.signedUrl;
}
async function deleteMaterial(m){
  if(m.store==="supabase"){const{error}=await SB.storage.from("materials").remove([m.path]);if(error){toast("Не получилось удалить файл");return}}
  await write(db=>db.doc("materials/"+m.id).delete(),"Файл удалён");
}

/* вход и выход */
const sdlg=document.getElementById("sdlg");
function renderAuth(){
  const btn=document.getElementById("open-settings");
  btn.textContent=GH.uid?"Аккаунт":"Войти";
  document.getElementById("s-in").hidden=!!GH.uid;
  document.getElementById("s-out").hidden=!GH.uid;
  document.getElementById("s-who").textContent=GH.email||"";
}
document.getElementById("open-settings").onclick=()=>{renderAuth();document.getElementById("s-msg").textContent="";sdlg.showModal()};
document.getElementById("s-cancel").onclick=()=>sdlg.close();
document.getElementById("s-cancel2").onclick=()=>sdlg.close();
const redirectURL=()=>location.origin+location.pathname;
document.getElementById("s-form").addEventListener("submit",async e=>{
  e.preventDefault();if(GH.uid)return;
  const email=document.getElementById("s-email").value.trim(),pass=document.getElementById("s-pass").value;
  const msg=document.getElementById("s-msg");
  if(!email){msg.textContent="Впиши email.";return}
  if(!pass){msg.textContent="Впиши пароль. Если его ещё нет — нажми «Прислать ссылку на почту», войди по ней и задай пароль в «Аккаунте».";return}
  msg.textContent="Вхожу…";
  const{error}=await SB.auth.signInWithPassword({email,password:pass});
  if(error){msg.textContent=/invalid/i.test(error.message||"")?"Email или пароль не подходят. Если пароль ещё не задан — войди по ссылке на почту и задай его в «Аккаунте».":"Не получилось: "+error.message;return}
  msg.textContent="";sdlg.close();
});
document.getElementById("s-magic").onclick=async()=>{
  const email=document.getElementById("s-email").value.trim(),msg=document.getElementById("s-msg");
  if(!email){msg.textContent="Сначала впиши email.";return}
  msg.textContent="Отправляю письмо…";
  const{error}=await SB.auth.signInWithOtp({email,options:{emailRedirectTo:redirectURL(),shouldCreateUser:false}});
  msg.textContent=error?("Не получилось: "+(error.message||"попробуй позже")):"Письмо отправлено. Открой ссылку в этом же браузере, потом в «Аккаунте» задай пароль — и письма больше не понадобятся.";
};
document.getElementById("s-setpass").onclick=async()=>{
  const v=document.getElementById("s-newpass").value,msg=document.getElementById("s-msg2");
  if(v.length<8){msg.textContent="Пароль слишком короткий — нужно минимум 8 символов.";return}
  msg.textContent="Сохраняю…";
  const{error}=await SB.auth.updateUser({password:v});
  msg.textContent=error?("Не получилось: "+error.message):"Пароль сохранён ✓ Теперь на других устройствах входи с email и паролем.";
  if(!error)document.getElementById("s-newpass").value="";
};
document.getElementById("s-logout").onclick=async()=>{await SB.auth.signOut();sdlg.close();location.reload()};

async function onSession(session){
  if(session&&session.user){
    const first=GH.uid!==session.user.id;
    GH.uid=session.user.id;GH.email=session.user.email||"";S.needLogin=false;renderAuth();
    if(first)await loadData();
  }else{
    GH.uid=null;GH.data=null;S.db=null;S.needLogin=true;renderAuth();renderAll();
    const h=new URLSearchParams(location.hash.slice(1));
    if(h.get("error_code")||h.get("error")){
      status("Ссылка для входа уже использована или устарела. Нажми «Войти» и запроси новую. Открой письмо и ссылку в этом же браузере.");
      history.replaceState(null,"",location.pathname);
    }else status("Чтобы увидеть свои данные, нажми «Войти» справа вверху: email и пароль. На каждом устройстве это нужно сделать один раз.");
    setSync("");
  }
}
SB.auth.onAuthStateChange((_ev,session)=>{setTimeout(()=>onSession(session),0)});
SB.auth.getSession().then(({data})=>onSession(data.session));
