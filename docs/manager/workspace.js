'use strict'
const C=City, $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s))
const dlg=$('#detail'),root=$('#root'),localHost=Access.local
const storageName='bizpilot:chengdu:v2'
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const ic=(n,s=17)=>icon(I[n]||I.notes,s)
const btn=(a,html,cls='bare',aria='')=>`<button type="button" class="${cls}" data-go="${esc(a)}" ${aria?'aria-label="'+esc(aria)+'" title="'+esc(aria)+'"':''}>${html}</button>`
const main=(a,t)=>btn(a,t,'mainbtn'), soft=(a,t)=>btn(a,t,'soft')
const opt=(pairs,sel)=>pairs.map(([v,t])=>`<option value="${esc(v)}" ${String(v)===String(sel)?'selected':''}>${esc(t)}</option>`).join('')
const box=(html,cls='')=>`<section class="pane ${cls}">${html}</section>`
const hint=t=>`<p class="meta">${esc(t)}</p>`
const note=t=>`<div class="notice">${esc(t)}</div>`
const flex=(...nodes)=>'<div class="flex">'+nodes.join('')+'</div>'
const titleRow=(t,actions='')=>`<div class="between line-head"><h3>${esc(t)}</h3>${actions}</div>`
const field=(label,html)=>`<label>${esc(label)}${html}</label>`
const input=(name,v='',type='text',props='')=>`<input type="${type}" id="${name}" value="${esc(v)}" ${props}>`
const num=(name,v,label)=>input(name,v,'number',`min="0" max="9999999999" step="1" required aria-label="${esc(label)}"`)
const select=(name,opts,v)=>`<select id="${name}">${opt(opts,v)}</select>`
const textArea=(name,v='',size=400)=>`<textarea id="${name}" maxlength="${size}">${esc(v)}</textarea>`
const table=(head,body)=>`<div class="table-wrap"><table><thead><tr>${head.map(h=>'<th>'+esc(h)+'</th>').join('')}</tr></thead><tbody>${body}</tbody></table></div>`
const tr=cells=>'<tr>'+cells.map(c=>'<td>'+c+'</td>').join('')+'</tr>'
const progressBar=(n,d)=>`<span class="track"><i style="width:${Math.min(100,d?n/d*100:0)}%"></i></span>`
const chip=(t,warn=false)=>`<span class="badge ${warn?'warn':''}">${esc(t)}</span>`
const empty=t=>`<p class="empty">${esc(t)}</p>`
const line=(route,head,desc,side='')=>btn(route,`<span><b>${esc(head)}</b><small>${esc(desc)}</small></span>${side}${ic('right',15)}`,'item')
const list=items=>`<div class="list">${items.join('')}</div>`
const sendArrow='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M19 5v8a2 2 0 0 1-2 2H5m5-5-5 5 5 5"/></svg>'
const closeIcon='<svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6"><path d="M6 6l12 12M6 18L18 6"/></svg>'
const formatReport=v=>'<p class="plain">'+esc(v)+'</p>'
const fmt=C.amount
const person=id=>state.people.find(p=>p.id===id)
const membersList=()=>state.people.map(m=>[m.id,state.teams[m.g].name+' · '+m.name+' · '+m.role+(account.cloud?(account.bindings[m.id]?' · 已加入':' · 未绑定'):'')])
const shop=id=>stores.find(s=>s.id===id)
const shopsList=()=>[['','不关联单店'],...stores.map(m=>[m.id,m.id+' '+m.name])]
const project=()=>state.projects.find(p=>p.id===state.active)
const act=(g)=>C.actual(state,project(),g)
const activeTasks=()=>state.tasks.filter(t=>t.project===state.active)
const teamTabs=(g,route)=>flex(...state.teams.map((t,i)=>btn(route+i,esc(t.name),'tab'+(i===g?' on':''))))
const tabs=(items,id)=>flex(...items.map(([v,t])=>btn(v,esc(t),'tab'+(id===v?' on':''))))
const val=id=>$('#'+id).value.trim()
const number=id=>{
 const el=$('#'+id)
 if(!el.value||!el.checkValidity()||!Number.isSafeInteger(+el.value)||+el.value<0)throw Error('请输入有效的非负整数。')
 return +el.value
}
const tagLine=(a,i,t,desc='')=>btn(a,ic(i,18)+esc(t)+(desc?'<span class="di-count">'+esc(desc)+'</span>':''),'di-row')
const dayLabel=d=>{const n=C.gap(d,C.today());return n===0?'今天':n===1?'明天':n<0?'逾期 '+-n+' 天':d.slice(5).replace('-',' / ')}
const localAdvice='数据来自成都仿真项目，可在项目中心切换。'
let state,account,stores=[],desk,toastTimer,trail=[],routeNow='',lastText='',busy=false,historyItems=[],draftText='',demo=false
const screens={},actions={}
const api=(action,data={})=>Access.api(action,{...data,actor:account?.name})
function showNotice(msg){
 const t=$('#toast')
 ;(dlg.open?dlg:document.body).append(t)
 t.textContent=msg;clearTimeout(toastTimer)
 toastTimer=setTimeout(()=>t.textContent='',3200)
}
function warn(msg){
 const target=dlg.open?$('#warning'):$('#feedback')
 if(target){target.textContent=msg;target.scrollIntoView({block:'nearest'})}
 else showNotice(msg)
}
function modal(title,html,mode=-1,sub='成都 · 城市经理人'){
 dirty=false
 if(dlg.contains($('#toast')))document.body.append($('#toast'))
 const back=trail.length?btn('back','返回','mini'):''
 dlg.innerHTML=`<div class="between heading"><div class="row"><img src="../app/logo.svg" width="34" height="34" alt=""><div><h2 id="ttl">${esc(title)}</h2><small>${esc(sub)}</small></div></div><div class="row">${back}${btn('close',closeIcon,'circle','关闭')}</div></div>
   <div class="content">${html}<p id="warning" role="alert"></p></div>`
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0
}
async function save(label,change,next){
 const copy=structuredClone(state)
 change(copy,copy.projects.find(p=>p.id===copy.active))
 copy.log.unshift({text:label,day:C.today(),at:new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})})
 copy.log=copy.log.slice(0,65)
 C.validate(copy)
 if(demo){
   if(JSON.parse(localStorage.getItem(storageName)||'{}').rev!==(state.rev||undefined))throw Error('体验数据已更新，请刷新页面。')
   copy.rev=(state.rev||0)+1
   localStorage.setItem(storageName,JSON.stringify(copy))
 }else{
   const res=await api('save',{state:copy,rev:account.rev})
   account=res
 }
 state=copy;refresh()
 if(next==='close')dlg.close()
 else if(next){trail=[];view(next)}
 showNotice(label)
}
function view(route){
 const [name,...args]=route.split(':')
 routeNow=route
 if(screens[name])return screens[name](...args)
 if(['connection','replace','cloud','disconnect','continue-api','forget-last'].includes(name))return customerAPI.action(name)
 throw Error('找不到工具，请重新打开工作台。')
}
async function go(route){
 if(busy)return
 desk?.hide()
 if($('.di-menu')){$('.di-menu').hidden=true;$('#choices').setAttribute('aria-expanded','false')}
 try{
  busy=true
  if(route==='close')return dlg.close()
  if(route==='back')return view(trail.pop()||'tools')
  const [name,...args]=route.split(':')
  if(actions[name])return await actions[name](...args)
  if(!dlg.open)trail=[]
  else if(routeNow&&routeNow!==route&&routeNow.split(':')[0]!==name)trail.push(routeNow)
  await view(route)
 }catch(err){warn(err.message||'操作未完成。')}finally{busy=false}
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-go]')
 if(el){e.preventDefault();go(el.dataset.go)}
 if(e.target===dlg){const r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close()}
})
dlg.addEventListener('close',()=>{trail=[];routeNow='';if(dlg.contains($('#toast')))document.body.append($('#toast'))})
document.head.insertAdjacentHTML('beforeend','<style>'+District.style+'</style>')
const groups=[
 ['区域经营',[['projects','folder','项目中心'],['map','radar','商圈地图'],['calendar','cal','经营日历'],['board','graph','经营大盘']]],
 ['团队管理',[['team','people','团队分工'],['planFor:city','meeting','小组经营计划'],['tasks','notes','工作进度'],['coach','meeting','带教与陪访']]],
 ['决策支持',[['alerts','bell','风险预警'],['forecast','pie','经营模拟'],['report:晨会','doc','晨会与复盘'],['funnel','storefront','商家档案']]]
]
function refresh(){
 const p=project(),r=C.progress(state,p),j=r.index
 const reminders=C.calendar(state).filter(e=>e.due)
 const open=state.tasks.filter(t=>t.status!=='已完成'&&(t.day<=C.today()||t.status==='待协调'))
 const waiting=p.confirmed.filter(a=>!a).length
 const caption=demo?'成都 · 仿真':'成都'
 desk.update({period:caption+' · 城市经理人',slides:[
  {key:'main',title:'区域'+C.metrics[j]+'已完成 '+C.pct(r.current[j],p.goals[j]),label:'项目进度',
   note:p.name+'，'+(p.closed?'已结项':r.left?'剩余 '+r.left+' 天':'已到截止日'),action:'查看经营大盘',path:'board',
   target:12,active:Math.min(12,Math.round(12*r.current[j]/p.goals[j])),meterLabel:C.pct(r.current[j],p.goals[j])},
  {key:'todo',title:open.length?'有 '+open.length+' 项工作需要跟进':'今天的紧急事项已处理',label:'经理待办',
   note:waiting&&!p.closed?waiting+' 个小组待认领目标':'各组任务与待协调事项',action:'打开今日安排',path:'today'},
  {key:'calendar',title:reminders.length?'有 '+reminders.length+' 个经营节点进入准备期':'经营节点均已处理',label:'节点提醒',
   note:reminders.length?eventLabel(reminders[0])+' · '+dayLabel(reminders[0].day):'查看年度经营安排',action:'查看经营日历',path:'calendar'}
 ]})
 $('#summary').innerHTML=tagLine('today','bell','今日安排',open.length+' 项')+tagLine('split','grid','小组认领',p.closed?'已结项':waiting?waiting+' 组待确认':'已确认')+tagLine('history','history','最近任务')
 $('#identity').textContent=(demo?'体验账号':account.name)+' · '+(account.cloud?'云端团队 · '+Object.keys(account.bindings).length+' 人已加入':state.people.length+' 人')
}
function home(){
 const sections=groups.map(([t,rows])=>`<div class="di-group"><span class="di-title">${t}</span>${rows.map(args=>tagLine(...args)).join('')}</div>`).join('')
 root.innerHTML=`<main class="district-page">
  <div class="district-edge" aria-hidden="true"></div>
  <nav id="desk" class="district-drawer" aria-label="城市工作台导航">
   ${btn('home','<img src="../app/logo.svg" alt="">城市经理人'+District.toggleIcon,'di-brand','收起工作台')}
   <div class="di-group" id="summary"></div>${account.cloud?'<div class="di-group">'+tagLine('team','people','邀请成员',Object.keys(account.bindings).length+' 人已加入')+tagLine('task:new','plus','分配任务')+'</div>':''}${sections}
   <section id="api-panel" aria-label="个人 API 设置"></section>
   <div class="di-group">${tagLine('about','book','数据与账号')}<a class="di-row" href="../">${ic('ext')}产品介绍</a>
   ${tagLine('logout','home','退出登录')}<small id="identity"></small></div>
  </nav>
  <div class="district-stage">
   <section class="sales-brief" aria-label="城市简报"></section>
   ${account.cloud?'<div class="team-strip">'+btn('team','邀请成员','team-link')+btn('task:new','分配任务','team-link')+btn('tasks','工作进度','team-link')+'</div>':''}
   <div class="district-box">
    <textarea id="ask" maxlength="1500" rows="2" aria-label="输入经营问题" placeholder="输入经营问题，或把上级的项目通知拖到这里…"></textarea>
    <p id="feedback" role="status"></p>
    <div class="between"><div class="di-controls">
     <button type="button" id="drawer-toggle" aria-controls="desk" title="打开工作台 · ⌘ / Ctrl + B" aria-label="打开工作台">${District.toggleIcon}</button>
     <i></i>${btn('upload',ic('plus',18),'di-mode upload','导入项目通知')}
     <button type="button" id="choices" class="di-mode" aria-expanded="false">${ic('grid',16)}<span>经营工具</span>${ic('more',14)}</button>
     <i></i>${btn('connection','API Key','di-mode api-entry','设置 API Key')}
     <div class="di-menu" hidden>${tagLine('today','bell','今日安排')}${tagLine('projects','folder','项目中心')}${tagLine('map','radar','商圈地图')}${tagLine('calendar','cal','经营日历')}${tagLine('team','people','团队分工')}${tagLine('tools','grid','全部工具')}</div>
    </div>
    <div class="ask-actions"><span id="api-actions"></span>${btn('ask',sendArrow,'di-send','本地发送')}</div></div>
   </div>
  </div>
  <input type="file" id="import" hidden accept=".txt,.md,.docx,.xlsx,.csv,.pdf">
 </main>`
 desk=District.mount($('#desk'),$('.district-edge'),$('#drawer-toggle'),$('.sales-brief'),go)
 refresh()
 const field=$('#ask'),box=$('.district-box'),choices=$('.di-menu'),opener=$('#choices')
 const options=visible=>{choices.hidden=!visible;opener.setAttribute('aria-expanded',String(visible))}
 opener.onclick=()=>options(choices.hidden)
 document.addEventListener('pointerdown',e=>{if(!opener.contains(e.target)&&!choices.contains(e.target))options(false)})
 document.addEventListener('keydown',e=>{if(e.key==='Escape')options(false)})
 field.oninput=()=>{field.style.height='auto';field.style.height=Math.min(field.scrollHeight,innerHeight*.27)+'px';$('#feedback').textContent='';$('.di-send').disabled=!field.value.trim()}
 field.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&!e.shiftKey){e.preventDefault();go('ask')}}
 field.oninput()
 $('#import').onchange=e=>{const file=e.target.files[0];e.target.value='';if(file)fileInput(file)}
 const area=$('.district-page')
 area.ondragover=e=>{e.preventDefault();box.classList.add('over')}
 area.ondragleave=e=>{if(!area.contains(e.relatedTarget))box.classList.remove('over')}
 area.ondrop=e=>{e.preventDefault();box.classList.remove('over');if(e.dataTransfer.files.length)fileInput(e.dataTransfer.files[0])}
 customerAPI.init()
}
actions.home=()=>$('#ask').focus()
actions.ask=()=>{
 const q=val('ask')
 if(!q)return
 if(/sk-[\w-]{8,}|bearer\s+\S+|(?:密钥|api.?key)\s*[:=：]/i.test(q))throw Error('请在专用设置内填写密钥。')
 lastText=q
 const route=localRoute(q)
 if(route==='intake')draftText=q
 historyItems.unshift({route,text:q})
 historyItems=historyItems.slice(0,10)
 trail=[]
 view(route)
}
actions.upload=()=>$('#import').click()
async function fileInput(file){
 try{
  if(file.size>5000000)throw Error('文件应小于 5 MB。')
  const ext=file.name.split('.').pop().toLowerCase()
  if(['txt','md','csv'].includes(ext))draftText=(await file.text()).slice(0,30000)
  else{
   if(!localHost)throw Error('浏览器体验版请用 TXT、CSV 或 Markdown，其他文件请在本机版打开。')
   showNotice('正在本机提取文字…')
   const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file)})
   draftText=(await api('extract',{file:data.split(',')[1],ext})).text
  }
  if(!draftText.trim())throw Error('没有读到文字，请复制通知内容。')
  if(/sk-[\w-]{8,}/i.test(draftText))throw Error('文件可能含密钥，请移除后重试。')
  trail=[];view('intake')
 }catch(e){warn(e.message)}
}
screens.tools=()=>modal('经营工具',note('试着输入「本周优先开发哪个商圈」「帮我拆分本组目标」或「准备一次晨会」。涉及调整的建议都需要你确认。')+
 groups.map(([title,rows])=>titleRow(title)+flex(...rows.map(([a,i,t])=>soft(a,ic(i)+' '+t)))).join('')+flex(main('newProject','新建项目'),soft('connection','使用个人 API')))
screens.history=()=>modal('最近任务',titleRow('本次提问')+(historyItems.length?list(historyItems.map((h,i)=>line('replay:'+i,h.text.slice(0,65),'重新查看'))):empty('本次还没有提问'))+titleRow('工作记录')+(state.log.length?list(state.log.slice(0,20).map(h=>line('projects',h.text,h.day+' · '+h.at))):hint('认领、修改与任务反馈会在这里留痕。')))
actions.replay=i=>{const h=historyItems[i];lastText=h.text;if(h.route==='intake')draftText=h.text;view(h.route)}
screens.missing=()=>modal('没有匹配的门店',note('请核对店号。演示库只含 M001 至 M024，缺少记录时不会替换成别的门店。')+flex(main('funnel','查询档案')))
function cityContext(){
 const p=project()
 return '当前项目的汇总数据，仅供演练。目标 '+C.vector(p.goals)+'。目前 '+C.vector(act())+'。剩余 '+C.progress(state,p).left+' 天。各组目标和进度 '+state.teams.map((_,i)=>'第'+(i+1)+'组 '+C.vector(p.splits[i])+'，已完成 '+C.vector(act(i))).join('；')+'。仿真商圈的新增线索数 '+state.zones.map(z=>z.name+' '+z.leads).join('、')
}
