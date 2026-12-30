const base='https://tmdiqqvxfqntyvkgmsyr.supabase.co',pub='sb_publishable_qvB6FeRnOUjRzh9BLTtlHg_a1GAFZhD';
const $=s=>document.querySelector(s),frame=$('iframe'),secret='leo.pages.session.v1'
let session,role,refreshing,cache={},pending=0
const signout=()=>{sessionStorage.removeItem(secret);sessionStorage.removeItem('leo_academy_state_v1');sessionStorage.removeItem('leo.development.v1');sessionStorage.removeItem('leo.marketing.v1');location.reload()}
async function req(path,method='GET',data,priv=true,more={}){
 if(priv&&session.expires_at<Date.now()/1000+60){
 refreshing??=req('/auth/v1/token?grant_type=refresh_token','POST',{refresh_token:session.refresh_token},false).then(save).finally(()=>refreshing=null)
 await refreshing
 }
 const r=await fetch(base+path,{method,cache:'no-store',headers:{apikey:pub,'Content-Type':'application/json',...(priv?{Authorization:'Bearer '+session.access_token}:{}),...more},body:data?JSON.stringify(data):undefined})
 if(!r.ok){
  const error=Error(String(r.status))
  if(path==='/auth/v1/user')error.code=(await r.json().catch(()=>null))?.code
  throw error
 }
 return r.text().then(x=>x?JSON.parse(x):null)
}
function save(x){session=x;sessionStorage.setItem(secret,JSON.stringify(x))}
function feedback(t){$('#notice').textContent=t}
async function start(x){
 save(x)
 role=await req('/rest/v1/rpc/leo_role','POST',{})
 if(!['owner','student'].includes(role))throw Error('denied')
 $('main').hidden=true;$('nav').hidden=false;$('#members').hidden=$('#book').hidden=role!=='owner'
 await go(role==='owner'?'/book':'/course')
}
async function login(magic){
 if(!$('#email').reportValidity())return
 const email=$('#email').value.trim().toLowerCase()
 $('#error').textContent='확인 중…'
 try{
 if(magic){await req('/auth/v1/otp','POST',{email,create_user:true},false);$('#error').textContent='이메일의 로그인 링크를 열어 주세요.'}
 else await start(await req('/auth/v1/token?grant_type=password','POST',{email,password:$('#password').value},false))
 }catch{$('#error').textContent=magic?'발송 실패. 승인 여부와 발송 제한을 확인하거나 관리자에게 초대 링크를 요청해 주세요.':'로그인 실패. 승인된 계정과 비밀번호를 확인해 주세요.'}
}
$('#login').onsubmit=e=>{e.preventDefault();login(false)}
$('#magic').onclick=()=>login(true)
$('#exit').onclick=async()=>{if(pending)return alert('저장이 끝나면 다시 시도해 주세요.');try{await req('/auth/v1/logout?scope=local','POST')}finally{signout()}}
window.records=async(url,opt={})=>{
 const scope=new URL(url,location.href).searchParams.get('key')
 if(!['academy','leo.development.v1','leo.marketing.v1'].includes(scope)||role!=='owner'&&scope!=='academy')throw Error()
 const path='/rest/v1/'+(role==='owner'?'academy_records':'leo_student_records')
 if(opt.method!=='PUT'){
 const [row]=await req(path+'?select=payload,rev&scope=eq.'+scope)
 return Response.json({rev:row?.rev??0,value:row?.payload??null})
 }
 const {rev,value}=JSON.parse(opt.body);pending++
 try{
 const data={payload:value,rev:rev+1,modified:new Date().toISOString()}
 const rows=await req(path+(rev?'?scope=eq.'+scope+'&rev=eq.'+rev:''),rev?'PATCH':'POST',rev?data:{...data,scope},true,{Prefer:'return=representation'})
 return rows.length?Response.json({rev:rev+1}):new Response(null,{status:409})
 }finally{pending--}
}
const settings=$('#prefs')
document.addEventListener('click',e=>{if(!settings.contains(e.target)||e.target.closest('#menu button'))settings.open=false})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&settings.open){settings.open=false;settings.querySelector('summary').focus()}})
$('#home').onclick=()=>go('/course')
$('#theme').onchange=e=>{
 const select=frame.contentDocument.querySelector('header select')
 if(!select)return
 select.value=e.target.value
 select.dispatchEvent(new Event('change',{bubbles:true}))
 document.body.classList.toggle('green',select.value==='book')
 settings.open=false
}
let watch,navId=0
function attachHeader(k){
 const doc=frame.contentDocument,book=k==='book'
 watch?.disconnect()
 doc.addEventListener('pointerdown',()=>settings.open=false)
 let status=doc.querySelector(book?'#db':'#root>[role=status]')
 const select=book&&doc.querySelector('header select')
 function update(){
  if(!status&&!book)status=doc.querySelector('#root>[role=status]')
  const raw=status?.firstChild?.textContent||''
  const failed=/실패|중단|오류/.test(raw)
  const ready=/연결됨|저장됨/.test(raw)
  const sync=$('#sync')
  sync.textContent=failed?'저장 확인 필요':pending?'저장 중':ready?(raw.includes('저장됨')?'저장됨':'연결됨'):'연결 중'
  sync.dataset.state=failed?'error':ready&&!pending?'ok':'busy'
  sync.title=raw
  if(failed)$('#msg').textContent=raw
  if(select){$('#theme').value=select.value;document.body.classList.toggle('green',select.value==='book')}
 }
 watch=new MutationObserver(update)
 if(status||!book)watch.observe(status||doc.body,{childList:true,characterData:true,subtree:true})
 if(select)watch.observe(doc.body,{attributes:true,attributeFilter:['class']})
 update()
}
function display(k,html,init){
 const book=k==='book'
 for(const id of ['book','course']){
  const tab=$('#'+id)
  if(k===id)tab.setAttribute('aria-current','page')
  else tab.removeAttribute('aria-current')
 }
 $('#themes').hidden=!book
 document.body.classList.remove('green')
 const css=book?
 'body>header .logo,body>header select,body>div:has(>#db){display:none!important}body>header{justify-content:center;padding:6px 0;border-bottom:1px solid;gap:0}body>header nav{gap:clamp(18px,4vw,48px);width:auto}body>header nav button{padding:9px 3px;border-bottom:3px solid transparent}body>header nav .on{border-color:var(--a)}aside{top:84px}@media(max-width:700px){body>header nav{width:100%;gap:0;justify-content:space-between}body>header nav button{font-size:14px;padding:5px 0}}':
 '#root>[role=status],aside[aria-label="주요 탐색"]>div:first-child,aside[aria-label="주요 탐색"]>div:last-child,header.sticky:has(a[href="/course"]){display:none}'
 frame.onload=()=>attachHeader(k)
 frame.srcdoc=html.replace('<script>',()=>'<style>'+css+'</style>'+init+'<script>')
 frame.hidden=false
}

async function go(route){
 if(pending)return alert('저장이 끝나면 다시 시도해 주세요.')
 let u=new URL(route,location.href),k=u.pathname==='/book'?'book':'course'
 if(k==='book'&&role!=='owner')return
 const id=++navId
 $('#msg').textContent='교재를 불러오는 중…'
 try{
 if(!cache[k]){
 let [item]=await req('/rest/v1/leo_materials?select=content&name=eq.'+k)
 let html=item.content
 if(k==='book'){
 const rows=await req('/rest/v1/academy_lessons?select=collection,body&order=position.asc')
 if(rows.length<37)throw Error()
 html=html.replace(/@@(\w+)@@/g,(_,n)=>JSON.stringify(rows.filter(r=>r.collection===n).map(r=>r.body)).replaceAll('<','\\u003c'))
 }
 cache[k]=html
 }
 const init='<script>window.academyPath='+JSON.stringify(u.pathname)+';window.academySearch='+JSON.stringify(u.search)+';const nativeFetch=window.fetch;window.fetch=(u,o)=>String(u).startsWith("/api/records")?parent.records(u,o):nativeFetch(u,o);document.addEventListener("click",e=>{const a=e.target.closest("a");if(a?.getAttribute("href")?.startsWith("/")){e.preventDefault();parent.go(a.getAttribute("href"))}});<\/script>'
 if(id!==navId)return
 display(k,cache[k],init);$('#msg').textContent=''
 }catch{if(id!==navId)return;$('#msg').textContent='교재를 열 수 없어요. 권한과 연결을 확인하고 다시 로그인해 주세요.'}
}
$('#course').onclick=()=>go('/course');$('#book').onclick=()=>go('/book')
function panel(html){$('#body').innerHTML=html;feedback('');if(!$('#panel').open)$('#panel').showModal()}
$('#change').onclick=()=>{
 panel('<h2>비밀번호 설정</h2><form><label>새 비밀번호 · 10자 이상<input type=password minlength=10 required autocomplete=new-password></label><button class=primary>저장</button></form>')
 $('#body form').onsubmit=async e=>{
  e.preventDefault()
  const form=e.currentTarget,button=form.querySelector('button'),input=form.querySelector('input')
  if(button.disabled)return
  button.disabled=true
  feedback('저장 중…')
  try{
   await req('/auth/v1/user','PUT',{password:input.value})
   input.value=''
   if(form.isConnected)$('#panel').close()
   $('#msg').textContent='비밀번호를 저장했어요. 다음부터 이메일과 비밀번호로 로그인할 수 있어요.'
  }catch(err){
   if(!form.isConnected)return
   const reason={same_password:'이미 사용 중인 비밀번호예요. 그대로 사용하려면 닫기를 눌러 주세요.',weak_password:'더 긴 비밀번호로 바꿔 주세요.',reauthentication_needed:'최근 로그인 확인이 필요해요. 다시 로그인한 뒤 변경해 주세요.'}
   feedback(reason[err.code]||({'401':'로그인이 만료됐어요. 다시 로그인해 주세요.','429':'요청이 많아요. 잠시 후 다시 시도해 주세요.'})[err.message]||'저장 여부를 확인하지 못했어요. 연결을 확인해 주세요.')
  }finally{button.disabled=false}
 }
}
async function manage(){
 panel('<h2>수강 관리</h2><form><input aria-label="수강생 이메일" type=email placeholder="수강생 이메일" required><button class=primary>수강 승인</button></form><div id=list></div><div id=link></div>')
 $('#body form').onsubmit=async e=>{e.preventDefault();try{await req('/rest/v1/leo_members','POST',{email:$('#body input').value.trim().toLowerCase()});await manage()}catch{feedback('이미 등록됐거나 승인할 수 없는 주소야.')}}
 const rows=await req('/rest/v1/leo_members?role=eq.student&order=created_at.desc')
 for(const {email,active} of rows){
 const row=document.createElement('div');row.className='row';row.textContent=email
 function button(label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=async()=>{b.disabled=true;try{await fn()}catch{feedback('처리 실패. 연결과 권한을 확인해 줘.')}finally{b.disabled=false}};row.append(b)}
 if(active)button('초대 링크',async()=>{
 if(!confirm('이 링크로 해당 계정에 로그인할 수 있어. 본인에게만 전달해 줘. 발급할까?'))return
 const {token_hash}=await req('/functions/v1/academy-invite','POST',{email})
 const input=document.createElement('input');input.readOnly=true;input.value=location.origin+location.pathname+'#invite='+encodeURIComponent(token_hash);$('#link').replaceChildren(input);input.select();feedback(email+' 전용 일회용 링크야. 복사해서 본인에게만 전달해 줘.')
 })
 button(active?'차단':'승인',async()=>{await req('/rest/v1/leo_members?email=eq.'+encodeURIComponent(email),'PATCH',{active:!active});await manage()})
 $('#list').append(row)
 }
}
$('#members').onclick=()=>manage().catch(()=>feedback('목록을 읽을 수 없어.'))
async function boot(){
 const hash=new URLSearchParams(location.hash.slice(1));history.replaceState({},'',location.pathname)
 try{
 const invite=hash.get('invite')
 if(invite){await start(await req('/auth/v1/verify','POST',{type:'email',token_hash:invite},false));$('#change').click()}
 else if(hash.has('access_token')){await start({access_token:hash.get('access_token'),refresh_token:hash.get('refresh_token'),expires_at:Date.now()/1000+Number(hash.get('expires_in')||3600)});if(['signup','recovery','invite'].includes(hash.get('type')))$('#change').click();else $('#msg').textContent='로그인했어요. 처음이라면 상단의 비밀번호 설정을 눌러 주세요.'}
 else if(sessionStorage.getItem(secret))await start(JSON.parse(sessionStorage.getItem(secret)))
 else if(hash.has('error'))throw Error()
 }catch{sessionStorage.removeItem(secret);$('#error').textContent='링크가 만료됐거나 접근 권한이 없어. 다시 로그인해 줘.'}
}
boot()
