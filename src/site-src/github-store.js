/* ---------- хранение в приватном репозитории GitHub ---------- */
const GH_DEFAULT={owner:"__OWNER__",repo:"tracker-data",path:"data.json"};
const GH={...GH_DEFAULT,token:"",sha:null,data:null,saving:false,dirty:false};
function lsGet(k){try{return localStorage.getItem(k)||""}catch{return""}}
function lsSet(k,v){try{v?localStorage.setItem(k,v):localStorage.removeItem(k)}catch{}}
GH.owner=lsGet("gh_owner")||GH.owner; GH.repo=lsGet("gh_repo")||GH.repo; GH.token=lsGet("gh_token");

function setSync(msg,bad){const s=document.getElementById("sync");s.textContent=msg||"";s.style.color=bad?"var(--bad)":""}
function b64enc(str){const bytes=new TextEncoder().encode(str);let bin="";for(let i=0;i<bytes.length;i+=0x8000)bin+=String.fromCharCode.apply(null,bytes.subarray(i,i+0x8000));return btoa(bin)}
function b64dec(b){const bin=atob(b.replace(/\s/g,""));return new TextDecoder().decode(Uint8Array.from(bin,c=>c.charCodeAt(0)))}
function api(method,body){
  return fetch(`https://api.github.com/repos/${encodeURIComponent(GH.owner)}/${encodeURIComponent(GH.repo)}/contents/${GH.path}`+(method==="GET"?`?t=${Date.now()}`:""),{
    method,cache:"no-store",
    headers:{Authorization:"Bearer "+GH.token,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"},
    body:body?JSON.stringify(body):undefined});
}
async function fetchRemote(){
  const r=await api("GET");
  if(r.status===401||r.status===403)throw{code:"auth"};
  if(r.status===404)throw{code:"notfound"};
  if(!r.ok)throw{code:"net"};
  const j=await r.json();
  return{sha:j.sha,data:JSON.parse(b64dec(j.content))};
}
function derive(){
  const D=GH.data;
  const arr=c=>Object.entries(D[c]||{}).map(([id,v])=>({id,...v}));
  S.tasks=arr("tasks"); S.books=arr("books");
  S.log=arr("log").sort((a,b)=>(b.ts||0)-(a.ts||0));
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
      async delete(){delete col(c)[id];changed()}}},
    collection(c){return{async add(v){const id=Date.now().toString(36)+Math.random().toString(36).slice(2,6);col(c)[id]=clone(v);changed();return{id}}}}
  };
}
let saveTimer=null;
function scheduleSave(){GH.dirty=true;setSync("Сохраняю…");clearTimeout(saveTimer);saveTimer=setTimeout(save,1200)}
async function save(){
  if(GH.saving){scheduleSave();return}
  GH.saving=true;GH.dirty=false;
  try{
    const body={message:"Трекер: обновление "+new Date().toLocaleString("ru-RU"),content:b64enc(JSON.stringify(GH.data,null,1)),sha:GH.sha};
    let r=await api("PUT",body);
    if(r.status===409||r.status===422){const cur=await fetchRemote();body.sha=cur.sha;r=await api("PUT",body)}
    if(r.status===401||r.status===403)throw{code:"auth"};
    if(!r.ok)throw{code:"net"};
    GH.sha=(await r.json()).content.sha;
    if(!GH.dirty)setSync("Сохранено ✓");
  }catch(e){
    GH.dirty=true;
    if(e&&e.code==="auth"){setSync("Ключ не подходит — открой «Ключ доступа»",true)}
    else{setSync("Нет связи — сохраню позже",true);clearTimeout(saveTimer);saveTimer=setTimeout(save,8000)}
  }finally{GH.saving=false}
}
async function loadFromGitHub(){
  if(!GH.token){status("Чтобы увидеть и сохранять свои данные, нажми «Ключ доступа» справа вверху и вставь ключ GitHub. На каждом устройстве это нужно сделать один раз.");setSync("");return}
  setSync("Загружаю…");
  try{
    const{sha,data}=await fetchRemote();
    GH.sha=sha;GH.data=data;S.db=makeDb();derive();renderAll();status("");setSync("Сохранено ✓");
  }catch(e){
    const m={auth:"GitHub не принял ключ. Проверь, что он скопирован целиком и даёт доступ к репозиторию «"+GH.repo+"».",
      notfound:"Не нашёлся файл с данными в репозитории «"+GH.owner+"/"+GH.repo+"». Проверь имя в «Ключ доступа».",
      net:"Не получилось связаться с GitHub. Проверь интернет и обнови страницу."};
    status(m[e&&e.code]||m.net);setSync("");
  }
}
async function refreshIfIdle(){
  if(!GH.token||!GH.data||GH.dirty||GH.saving||document.hidden)return;
  try{const{sha,data}=await fetchRemote();if(sha!==GH.sha&&!GH.dirty&&!GH.saving){GH.sha=sha;GH.data=data;derive();renderAll()}}catch{}
}
document.addEventListener("visibilitychange",refreshIfIdle);
window.addEventListener("focus",refreshIfIdle);
window.addEventListener("beforeunload",e=>{if(GH.dirty||GH.saving){e.preventDefault();e.returnValue=""}});

/* файлы-материалы */
function ghFile(method,path,body,raw){
  return fetch(`https://api.github.com/repos/${encodeURIComponent(GH.owner)}/${encodeURIComponent(GH.repo)}/contents/${path.split("/").map(encodeURIComponent).join("/")}`+(method==="GET"?`?t=${Date.now()}`:""),{
    method,cache:"no-store",
    headers:{Authorization:"Bearer "+GH.token,Accept:raw?"application/vnd.github.raw+json":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"},
    body:body?JSON.stringify(body):undefined});
}
function bytesToB64(bytes){let bin="";for(let i=0;i<bytes.length;i+=0x8000)bin+=String.fromCharCode.apply(null,bytes.subarray(i,i+0x8000));return btoa(bin)}
async function uploadMaterial(file,type,note){
  const bytes=new Uint8Array(await file.arrayBuffer());
  const safe=file.name.normalize("NFC").replace(/[^\p{L}\p{N}._-]+/gu,"_").slice(-80)||"file";
  const path=`materials/${TODAY}-${Date.now().toString(36)}-${safe}`;
  const r=await ghFile("PUT",path,{message:"Материал: "+file.name,content:bytesToB64(bytes)});
  if(r.status===401||r.status===403)throw{code:"auth"};
  if(!r.ok)throw{code:"net",status:r.status};
  const j=await r.json();
  await S.db.collection("materials").add({name:file.name,path,sha:j.content.sha,size:file.size,mime:file.type||"",type,note,date:TODAY,ts:Date.now()});
}
async function openMaterial(m){
  const w=window.open("","_blank");
  try{
    const r=await ghFile("GET",m.path,null,true);
    if(!r.ok)throw new Error(r.status);
    const blob=new Blob([await r.arrayBuffer()],{type:m.mime||"application/octet-stream"});
    const url=URL.createObjectURL(blob);
    if(w&&!w.closed){w.location.href=url}
    else{const a=el("a",{href:url,download:m.name});document.body.append(a);a.click();a.remove()}
    setTimeout(()=>URL.revokeObjectURL(url),120000);
  }catch(e){if(w)w.close();toast("Не получилось открыть файл");console.error(e)}
}
async function deleteMaterial(m){
  try{
    let sha=m.sha;
    const meta=await ghFile("GET",m.path);if(meta.ok)sha=(await meta.json()).sha;
    if(meta.ok){const r=await ghFile("DELETE",m.path,{message:"Удалён материал: "+m.name,sha});if(!r.ok)throw new Error(r.status)}
    await write(db=>db.doc("materials/"+m.id).delete(),"Файл удалён");
  }catch(e){toast("Не получилось удалить файл");console.error(e)}
}

/* настройки ключа */
const sdlg=document.getElementById("sdlg");
document.getElementById("open-settings").onclick=()=>{
  document.getElementById("s-owner").value=GH.owner;document.getElementById("s-repo").value=GH.repo;
  document.getElementById("s-token").value=GH.token;sdlg.showModal();
};
document.getElementById("s-cancel").onclick=()=>sdlg.close();
document.getElementById("s-forget").onclick=()=>{lsSet("gh_token","");GH.token="";GH.data=null;S.db=null;
  S.tasks=[];S.books=[];S.log=[];S.liDays={};S.liPosts={};sdlg.close();renderAll();loadFromGitHub()};
document.getElementById("s-form").addEventListener("submit",e=>{
  e.preventDefault();
  GH.owner=document.getElementById("s-owner").value.trim()||GH_DEFAULT.owner;
  GH.repo=document.getElementById("s-repo").value.trim()||GH_DEFAULT.repo;
  GH.token=document.getElementById("s-token").value.trim();
  lsSet("gh_owner",GH.owner===GH_DEFAULT.owner?"":GH.owner);lsSet("gh_repo",GH.repo===GH_DEFAULT.repo?"":GH.repo);lsSet("gh_token",GH.token);
  sdlg.close();loadFromGitHub();
});
loadFromGitHub();
