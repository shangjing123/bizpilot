'use strict'
const $=s=>document.querySelector(s), root=$('#root'), dlg=$('#detail')
const fmt=(n,dec=0)=>Number(n).toLocaleString('zh-CN',{minimumFractionDigits:dec,maximumFractionDigits:2})
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const ic=(n,s=17)=>icon(I[n],s)
const btn=(a,child,cls='bare',label='')=>`<button type="button" class="${cls}" data-go="${esc(a)}" ${label?'title="'+esc(label)+'" aria-label="'+esc(label)+'"':''}>${child}</button>`
const box=(child,cls='')=>`<section class="pane ${cls}">${child}</section>`
const hint=t=>`<div class="meta">${esc(t)}</div>`
const tag=t=>`<span class="tag">${esc(t)}</span>`
const modes=[
 ['card','进店攻防卡','拜访前','查资质、算价盘，准备三句开场白'],
 ['visit','拜访跟进','拜访后','整理多店进展，制定跟进清单'],
 ['audit','准入与陪练','上架前','预审团购内容，和老板练对话'],
 ['radar','KPI 雷达','月度复盘','算目标缺口，找到优先跟进的门店']]
let D,S,M,ideas,idx=0,session=[],turns=[],category,tk
const byId=id=>M.find(m=>m.id===id)
const latest=m=>m.weeks.find(w=>w.week===S.week)
const current=m=>latest(m)?`下单 ${latest(m).paid}　核销 ${latest(m).used}`:'本周暂无明细'
const match=(str,m)=>str.toLowerCase().includes(m.id.toLowerCase())||str.includes(m.name)||str.includes(m.name.slice(0,3))
const opt=(arr,sel)=>arr.map(([v,t])=>`<option value="${esc(v)}" ${v===sel?'selected':''}>${esc(t)}</option>`).join('')
const shopOptions=mid=>opt(M.map(m=>[m.id,m.id+'　'+m.name]),mid)
const catOptions=cat=>opt(Object.keys(D.scenes).map(c=>[c,c]),cat)
const showNotice=t=>{const toast=$('#toast');(dlg.open?dlg:document.body).append(toast);toast.textContent=t;clearTimeout(tk);tk=setTimeout(()=>toast.textContent='',2600)}
const metrics=(name,val,amount,goal,color)=>`<span class="metric"><span class="between">${name}<b>${+(amount*100/goal).toFixed(1)}%</b></span><strong>${val}</strong><span class="meter"><i style="width:${Math.min(100,amount*100/goal)}%;background:${color}"></i></span></span>`
async function boot(){
 if(typeof dispatch!=='function'||typeof launch!=='function'||typeof glyph!=='function'){
   $('#note').textContent='部分工具未能加载。'
   const again=document.createElement('button')
   again.className='mainbtn';again.textContent='重新打开';again.onclick=()=>location.reload()
   $('#note').after(again);return
 }
 // The published data set contains only the reviewed simulation.
 try{
   const load=async path=>{
     const res=await fetch(path,{credentials:'omit'})
     if(!res.ok)throw Error('Unavailable resource')
     return res
   }
   const sources=async(dir,names)=>Object.fromEntries(await Promise.all(
     names.map(async name=>[name,await (await load(dir+'/'+name)).text()])))
   D=await (await load('./overview.json')).json()
   S=D.summary;M=D.stores
   const [files,rulesSource,db]=await Promise.all([
     sources('./merchant_data',D.files),sources('./knowledge_base',D.rulesSource),
     load('./knowledge_base/merchant_pipeline.db').then(res=>res.arrayBuffer())
   ])
   Object.assign(D,{files,rulesSource,db})
 }catch{
   $('#note').textContent='仿真数据未能载入。请使用网站链接或在项目目录运行 python3 bizpilot.py serve。'
   return
 }
 ideas=[['明天应该重点跟进哪几家店，怎么跟老板聊？','plan'],['看看'+M[3].name+'的进店攻防卡。','card:'+M[3].id],['本期还差多少核销金额才能达标？','radar'],['和餐饮店老板做四轮对话练习。','play'],['查一下哪些门店有低核销风险。','risk']]
 home();launch();customerAPI.init()
 Access.watch(()=>signed,fresh=>{
   if(fresh.role!==signed.role||!!fresh.state?.person!==!!signed.state?.person)return location.reload()
   signed=fresh
   paintTasks()
   showNotice('团队任务已更新')
 },showNotice)
 const action=new URLSearchParams(location.search).get('view')
 const id=new URLSearchParams(location.search).get('id')
 if(action==='card'&&byId(id))card(id)
 else if(['connection','plan','play','audit','radar','visit','stores','card'].includes(action))go(action)
 if(action==='lookup'){
   const field=$('#ask')
   field.value='请做销售分析，对比 M014 两周的下单和核销。'
   field.oninput();field.focus()
 }
}
let desk,signed
function paintTasks(){
 const el=$('#team-link')
 if(!el)return
 const {tasks,person}=signed.state
 const count=tasks.filter(t=>t.who===person.id&&t.status!=='已完成').length
 el.textContent=(signed.role==='lead'?'本组任务':'我的任务')+' · '+(count?count+' 项待办':'查看进度')+'  ›'
}
function joinTeam(){
 modal('加入团队','<label>团队邀请码<input id="team-invite" autocomplete="off" maxlength="64" placeholder="粘贴经理发来的邀请码"></label>'+
  hint('绑定后，本账号可在不同设备查看和反馈这个席位的任务。请先向经理确认席位。')+
  '<p id="join-error" role="alert"></p>'+btn('accept','确认加入','mainbtn'),-1,'云端协作')
}
async function acceptInvite(){
 const invite=$('#team-invite').value.trim(), button=$('[data-go="accept"]')
 if(button.disabled)return
 button.disabled=true
 try{
  await Access.api('join',{invite})
  location.replace('../manager/?work=mine')
 }catch(err){
  if($('#join-error'))$('#join-error').textContent=err.message
  button.disabled=false
 }
}
function home(){
 const row=(a,i,title,tag='')=>btn(a,ic(i,18)+title+(tag?'<span class="di-count">'+esc(tag)+'</span>':''),'di-row')
 const style=document.createElement('style');style.textContent=District.style;document.head.append(style)
 root.innerHTML=`<main class="district-page">
 <div class="district-edge" aria-hidden="true"></div>
 <nav id="desk" class="district-drawer" aria-label="工作台导航">
   ${btn('home','<img src="logo.svg?v=8" alt="">商拓副驾'+District.toggleIcon,'di-brand','收起工作台')}
   <div class="di-group"><span class="di-title">${signed.role==='lead'?'小组组长':'一线销售'} · ${signed.demo?'体验账号':esc(signed.name)}</span>
   ${signed.state?.person?' <a class="di-row" href="../manager/?work=mine">'+ic('people',18)+(signed.role==='lead'?'本组任务':'我的任务')+'</a>':signed.cloud?row('join','people','加入团队','邀请码'):''}
   <a href="../" class="di-row">${ic('home',18)}产品介绍</a>${row('new','plus','新对话')}${row('history','history','最近任务')}${row('logout','ext','退出登录')}</div>
   <div class="di-group"><span class="di-title">商拓助手</span>
     ${modes.map(([a,t,phase],i)=>row(a,['storefront','notes','secure','radar'][i],t,phase)).join('')}
     ${row('play','chat','老板陪练')}${row('plan','spark','明日联合方案')}
   </div>
   <div class="di-group">${row('stores','bag','商家数据',M.length+' 家')}${row('rules','book','资料库')}</div>
   <section id="api-panel" aria-label="个人 API 设置" aria-live="polite"></section>
   <div class="di-group"><span class="di-title">商拓概览</span>
     ${btn('radar',`<span class="between"><b>月度目标</b>${tag('剩 '+S.days_left+' 天')}</span>`+metrics('核销 GMV','¥'+fmt(S.gmv)+' / '+fmt(S.target_monthly_gmv),S.gmv,S.target_monthly_gmv,'#648974')+metrics('动销门店',S.active+' / '+S.target_active_merchants+' 家',S.active,S.target_active_merchants,'#75736e')+`<small>${S.month} · 双周演算</small>`,'di-stats')}
     <span class="di-title">优先跟进</span>${S.candidates.map(({merchant_id})=>{const m=byId(merchant_id);return btn('card:'+m.id,`<b>${esc(m.name)}</b><small>${m.id} · ${esc(m.district)}</small><small>${current(m)} · ${!latest(m)?'补充周表':latest(m).paid?'检查预约':'复核价盘'}</small>`,'di-shop')}).join('')||hint('本周暂无合格门店')}
   </div>
   <div class="di-group"><div class="between"><span class="di-title">试试这样问</span>${btn('shuffle',ic('refresh',15)+'换一换')}</div><div id="idea"></div></div>
   <div class="di-group">${row('share','ext','复制链接')}${row('about','doc','数据说明','只读体验')}
     <button class="bare" data-go="runtime" id="runtime" aria-live="polite">正在加载…</button>
     <small>仿真数据 · ${esc(D.asof)}</small>
   </div>
 </nav>
 <div class="district-stage">
  <section class="sales-brief" aria-label="销售简报"></section>
  ${signed.state?.person?'<a class="team-link" id="team-link" href="../manager/?work=mine" aria-live="polite"></a>':''}
  <div class="district-box">
   <textarea id="ask" rows="2" maxlength="1500" aria-label="输入商拓任务" placeholder="输入店名或编号，查经营数据、准备话术，或记录拜访进展"></textarea>
   <p id="feedback" role="status"></p>
   <div class="between">
    <div class="di-controls">
     <button type="button" id="drawer-toggle" aria-label="打开工作台" aria-controls="desk" aria-expanded="false" title="打开工作台 · ⌘ / Ctrl + B">${District.toggleIcon}</button>
     <i></i>${btn('choices',ic('grid',16)+'<span>本地工具</span>'+ic('more',14),'di-mode','选择对话方式')}
     <i></i>${btn('connection','API Key','di-mode api-entry','设置 API Key')}
     <div class="di-menu" hidden>${row('local','home','本地工具','免费')}${row('coach','spark','AI 销售分析','个人 API')}</div>
    </div>
    <div class="ask-actions"><span id="api-actions"></span>${btn('send','<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 5v8a2 2 0 0 1-2 2H5m5-5-5 5 5 5"/></svg>','di-send','本地发送')}</div>
   </div>
  </div>
 </div></main>`
 desk=District.mount($('#desk'),$('.district-edge'),$('#drawer-toggle'),$('.sales-brief'),
   (path,id)=>{
    if(path!=='insert')return go(id?path+':'+id:path)
    const field=$('#ask')
    if(field.value.toUpperCase().includes(id)){field.focus();return}
    if(field.value.trim())return '已有草稿，请先处理当前内容。'
    field.value=id+' ';field.oninput();field.focus()
   })
 desk.update(S);paintTasks()
 const field=$('#ask'), choices=$('.di-menu'), opener=$('.di-mode')
 function options(visible){choices.hidden=!visible;opener.setAttribute('aria-expanded',String(visible))}
 opener.onclick=()=>options(choices.hidden)
 opener.setAttribute('aria-expanded','false')
 opener.parentElement.addEventListener('focusout',e=>{if(e.relatedTarget&&!opener.parentElement.contains(e.relatedTarget))options(false)})
 document.addEventListener('pointerdown',e=>{if(!opener.contains(e.target)&&!choices.contains(e.target))options(false)})
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!choices.hidden){options(false);opener.focus()}})
 field.oninput=()=>{field.style.height='auto';field.style.height=Math.min(field.scrollHeight,innerHeight*.27)+'px';$('#feedback').textContent='';$('.di-send').disabled=!field.value.trim()}
 field.oninput()
 idea()
}

function idea(){$('#idea').innerHTML=btn(ideas[idx][1],ic('spark',16)+esc(ideas[idx][0]))}
function modal(title,html,mode=-1,sub='只读体验',back=''){
 if($('#toast')?.parentElement===dlg)document.body.append($('#toast'))
 dlg.innerHTML=`<div class="between heading"><div class="row">${mode>=0?ic(['storefront','notes','secure','radar'][mode],24):'<img src="logo.svg?v=8" width="35" height="35" alt="">'}<div><h2 id="ttl">${esc(title)}</h2><small>${esc(sub)}</small></div></div><div class="row">${back?btn(back,'返回','mini'):''}${btn('close','<svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path d="M6 6l12 12M6 18L18 6"/></svg>','circle','关闭')}</div></div><div class="content">${html}</div>`
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0
}
function record(a,t){session=[{a,t},...session.filter(x=>x.a!==a)].slice(0,10)}
function stores(filter=''){
 modal('商家数据',`<div class="cols"><input type="search" id="search" value="${esc(filter)}" placeholder="搜索商家编号、名称或商圈" aria-label="搜索商家"><select id="stage" aria-label="选择阶段">${opt([['','全部阶段'],...[...new Set(M.map(m=>m.stage))].map(s=>[s,s])])}</select></div><div id="found" class="meta" role="status"></div><div class="cols" id="shops"></div>`,-1,'商家档案 · '+M.length+' 家')
 function search(){
  const q=$('#search').value.trim().toLowerCase(),stage=$('#stage').value
  const rows=M.filter(m=>(!stage||stage===m.stage)&&([m.id,m.name,m.category,m.sub_category,m.district].join(' ').toLowerCase().includes(q)||match(q,m)))
  $('#found').textContent=rows.length?'共 '+rows.length+' 家 · 选择门店查看档案':'没有找到匹配的门店，试试其他名称或编号。'
  $('#shops').innerHTML=rows.map(m=>btn('shop:'+m.id,`<span class="between"><small>${m.id} · ${esc(m.district)}</small>${tag(m.stage)}</span><b>${esc(m.name)}</b><span class="meta">${current(m)} · ${m.logs.length} 条跟进</span>`,'pane shop')).join('')
 }
 $('#search').oninput=$('#stage').onchange=search;search()
}
function shop(m){
 record('shop:'+m.id,m.name+' · 门店档案')
 modal(m.name,box(`<div class="flex">${tag(m.stage)}${tag(m.audit_status)}${tag('套餐 '+m.sku_count+' 款')}</div><p>${esc(m.main_price_band||'暂无价格资料')}</p>`)+
 '<h3>经营周报</h3>'+ (m.weeks.map(w=>box(`<div class="between"><b>${w.week}</b><b>¥${fmt(w.gmv,2)}</b></div><p>下单 ${w.paid} 单　核销 ${w.used} 单　核销率 ${w.paid?(100*w.used/w.paid).toFixed(1)+'%':'暂无下单'}</p>`)).join('')||hint('门店还没有周数据。'))+
 '<h3>跟进记录</h3>'+ (m.logs.length?box(m.logs.map(l=>`<p>${esc(l.date)}　${esc(l.stage)}</p>`).join('')):hint('尚无跟进记录。'))+
 `<div class="flex">${btn('card:'+m.id,'生成进店攻防卡','mainbtn')}${btn('visit:'+m.id,'整理拜访','mini')}${btn('audit:'+m.id,'准入预审','mini')}</div>`,-1,m.id+' · '+m.district+' · '+m.sub_category,'stores')
}
function clean(s){return esc(s).replace(/\*\*(.*?)\*\*/g,'<b>$1</b>')}
function card(mid){
 const m=byId(mid)||M[3]
 record('card:'+m.id,m.name+' · 进店攻防卡')
 const parts=m.card.split(/^### /m)
 const section=i=>{const [t,...ls]=parts[i].trim().split('\n');return box('<h3>'+esc(t.slice(3))+'</h3>'+ls.filter(l=>l&&!l.startsWith('>')).map(l=>'<p>'+clean(l)+'</p>').join(''),i===3?'teal':'')}
 modal('进店攻防卡',`<select aria-label="选择商家" id="sel">${shopOptions(m.id)}</select>
 <div class="between">${btn('shop:'+m.id,esc(m.district+' · '+m.sub_category+' · '+m.stage))}${btn('copy:'+m.id,ic('doc',15)+'复制话术','mini')}</div>`+
 parts[0].trim().split('\n').slice(2).map(l=>hint(l)).join('')+section(3)+section(1)+section(2)+section(4)+
 `<div class="flex">${btn('visit:'+m.id,'整理拜访跟进','mainbtn')}${btn('coach:'+m.id,'AI 销售分析','mini')}${btn('play:'+m.id,'练习对话','mini')}${btn('shop:'+m.id,'门店档案','mini')}</div>`,0,'按库内门店档案与原有类目规则生成')
 $('#sel').onchange=e=>card(e.target.value)
}
function visit(mid,raw='',autoRun=false){
 const selected=byId(mid)||M.find(m=>m.logs.length)
 const logs=M.flatMap(m=>m.logs.map(l=>({...l,m}))).sort((a,b)=>b.date.localeCompare(a.date))
 modal('拜访跟进',`<form class="stack" id="visitForm">
 <label>跟进门店<select id="sel">${shopOptions(selected.id)}</select></label>
 <label>本次进展<textarea rows="3" id="memo" required maxlength="1800" placeholder="输入拜访进展。多家店请每行写门店编号和进展。">${esc(raw)}</textarea></label>
 <div class="between">${hint('仅在当前页面整理，关闭后丢弃。')}<button class="mainbtn">生成拜访纪要</button></div></form>
 <div id="draft" class="stack" aria-live="polite"></div><h3>库内跟进记录 · ${logs.length} 条</h3>
 <div class="cols">${logs.map(l=>btn('shop:'+l.m.id,`<small>${esc(l.date)}　${esc(l.stage)}</small><b>${esc(l.m.name)}</b>`,'pane shop')).join('')}</div>`,1,'只读体验 · 保留跟进日期和阶段')
 record('visit','拜访跟进')
 const submit=()=>{
  const text=$('#memo').value.trim()
  if(!text)return
  const specified=/M\d{3,}/i.test(text)||M.some(m=>match(text,m))
  if(!specified&&/[；;\n]/.test(text)){
    $('#draft').textContent='多家门店请逐条写明编号。';return
  }
  renderInto($('#draft'),{op:'visit',text:specified?text:$('#sel').value+' '+text})
 }
 $('#visitForm').onsubmit=e=>{e.preventDefault();submit()}
 if(autoRun)submit()
}
function radar(riskOnly=false){
 const k=S
 record('radar','KPI 雷达 · 目标测算')
 modal('KPI 雷达',`<form class="stack" id="targets"><div class="fieldrow">
 <label>剩余天数<input id="days" type="number" min="0" max="${k.total_days}" value="${k.days_left}" required></label>
 <label>动销目标（家）<input id="active" type="number" min="1" max="100000" value="${k.target_active_merchants}" required></label>
 <label>核销目标（元）<input id="goal" type="number" min=".01" step=".01" max="1000000000000" value="${k.target_monthly_gmv}" required></label></div>
 <div class="flex"><button class="mainbtn">测算目标缺口</button>${btn('radar','恢复库内目标','mini')}${btn('scenario','生成联合方案','mini')}</div></form>
 <div id="calc" class="stack" aria-live="polite"></div>${hint(k.note)}
 <h3 id="risks">核销风险</h3>${k.risk.map(r=>box(esc(r),'yell')).join('')||hint('当前周暂无匹配项。')}
 <h3>扩品候选</h3>${k.expansion.map(r=>box(esc(r))).join('')||hint('暂无候选。')}`,3,k.month+' · 按库内考核天数和周表演算')
 const targets=()=>({target_monthly_gmv:+$('#goal').value,target_active_merchants:+$('#active').value,days_left:+$('#days').value})
 $('#targets').onsubmit=e=>{
   e.preventDefault();renderInto($('#calc'),{op:'radar',...targets()})
 }
 $('#targets [data-go="scenario"]').onclick=()=>{if($('#targets').reportValidity())plan(targets())}
 if(riskOnly)$('#risks').scrollIntoView({block:'center'})
 else $('#calc').innerHTML=box(`<h3>还差 ¥${fmt(k.target_monthly_gmv-k.gmv>0?k.target_monthly_gmv-k.gmv:0,2)} · ${Math.max(0,k.target_active_merchants-k.active)} 家动销</h3><p>${esc(k.plan)}</p>`,'teal')
}
function audit(mid,raw=''){
 const m=byId(mid)
 record('audit','准入预审')
 modal('准入与陪练',`<div class="flex"><span class="tab on">准入预审</span>${btn('play:'+(mid||''),'老板陪练','tab')}</div>
 <form id="audit" class="stack"><label>商家类目<select id="category">${catOptions(m?.category)}</select></label>
 <label>资质材料<input id="docs" maxlength="400" placeholder="填写已经具备的证照名称，无需上传原件"></label>
 <label>套餐标题和详情<textarea id="words" maxlength="2000" required placeholder="输入套餐文案，核对资质及广告用语">${esc(raw)}</textarea></label>
 <div class="flex"><button class="mainbtn">开始预审</button>${btn('rules','查阅规则','mini')}</div></form><div id="verdict" class="stack" aria-live="polite"></div>`,2,'依据库内演练规则初筛 · 不会提报')
 $('#audit').onsubmit=e=>{
  e.preventDefault()
  renderInto($('#verdict'),{op:'compliance',mode:'audit',category:$('#category').value,details:$('#words').value,documents:$('#docs').value})
 }
}
function rules(){
 modal('资料库',`<input type="search" aria-label="检索规则" id="find" placeholder="查找行业、证照、费率或广告用词"><div id="list" class="stack"></div>`,-1,'本地生活商家库 · 类目规则与广告用词')
 const find=()=>{const q=$('#find').value.trim().toLowerCase()
 $('#list').innerHTML=D.rules.filter(r=>(r.title+r.text).toLowerCase().includes(q)).map(r=>`<details class="pane" ${q?'open':''}><summary>${esc(r.title)}</summary><p>${esc(r.text)}</p></details>`).join('')||hint('未检索到包含该词的规则。')}
 $('#find').oninput=find;find()
}
function about(){
 modal('数据说明',box(`<h3>商拓副驾 V3 · 仿真只读</h3><p>资料基准日为 ${esc(D.reference)}，含 ${D.counts.rules} 条类目与禁用词规则、${D.counts.kpi_targets} 套 KPI 目标。快照生成于北京时间 ${esc(D.asof)}，后续本机变更不会自动同步。</p>`,'teal')+
 box(`<div class="fieldrow statsrow"><div>门店档案<b>${M.length} 家</b></div><div>周经营指标<b>${M.reduce((s,m)=>s+m.weeks.length,0)} 条</b></div><div>跟进记录<b>${M.reduce((s,m)=>s+m.logs.length,0)} 条</b></div></div><p>${esc(S.note)}</p>`)+
 box(`<h3>分享范围</h3><p>公开演示使用脱敏仿真数据。联系人、私密纪要和办公系统均未接入预览。</p><p>预览在浏览器中运行工作台的商拓业务程序，检索使用关键词。默认仅使用本地工具，不写库。可自带 API Key，与选定服务商直接对话。只有点击「用我的 API 提问」才会发送问题、上一轮简短对话和选定的仿真资料。请使用虚构信息测试。</p><p>程序版本 ${esc(D.revision)} · 数据版本 ${esc(D.dataVersion)}<br>资料索引 ${D.counts.kb_chunks} 条 · <a href="py/NOTICE.txt" target="_blank" rel="noopener">开源组件</a></p>`)+btn('share','复制完整链接','mainbtn'),-1,'商拓副驾 · BizPilot AI')
}
async function copy(t){
 try{await navigator.clipboard.writeText(t);showNotice('已复制到剪贴板')}
 catch{modal('复制内容','<textarea id="copyField" readonly rows="4" aria-label="复制内容">'+esc(t)+'</textarea>'+hint('请长按或使用系统复制快捷键。'));$('#copyField').select()}
}
function go(route){
 if(!['shuffle','choices'].includes(route))desk?.hide()
 if(route!=='choices'&&$('.di-menu')){$('.di-menu').hidden=true;$('.di-mode').setAttribute('aria-expanded','false')}
 const [a,id]=route.split(':')
 switch(a){
 case 'join':return joinTeam()
 case 'accept':return acceptInvite()
 case 'logout':return Access.logout().catch(e=>showNotice(e.message))
 case 'new':desk.reset();customerAPI.action('forget-last');$('#ask').value='';$('#ask').oninput();$('#ask').focus();return
 case 'home':case 'local':dlg.close();$('#ask').focus();return
 case 'close':dlg.close();break
 case 'share':return copy(location.origin+location.pathname)
 case 'history':return modal('最近任务',session.length?session.map(t=>btn(t.a,esc(t.t),'pane shop')).join(''):hint('完成任务后，这里会显示本次浏览的记录。'),-1,'仅在本次浏览中保留')
 case 'shuffle':idx=(idx+1)%ideas.length;return idea()
 case 'about':return about()
 case 'rules':return rules()
 case 'connection':case 'cloud':case 'disconnect':case 'replace':case 'continue-api':case 'forget-last':return customerAPI.action(a)
 case 'coach':return customerAPI.draft(id?'请做销售分析，结合 '+id+' 的经营数据，找出最值得核实的问题。如果老板担心扣点，给我一句当面回应和下次跟进动作。':'')
 case 'review':return customerAPI.draft('请复盘这次'+category+'陪练，从我的回答中找一个亮点和一个具体改法。\n'+turns.map((a,i)=>'第'+(i+1)+'轮　'+a.slice(0,290)).join('\n'))
 case 'send':return send()
 case 'plan':return plan()
 case 'play':return play(id)
 case 'audit':return audit(id)
 case 'visit':return visit(id)
 case 'card':return card(id)
 case 'radar':return radar()
 case 'risk':return radar(true)
 case 'stores':return stores()
 case 'shop':return shop(byId(id))
 case 'copy':return copy(byId(id).scripts.join('\n'))
 case 'finish':return practice(true)
 case 'runtime':if(!runner)return launch();return about()
 }
}
document.addEventListener('click',e=>{const button=e.target.closest('[data-go]');if(button)go(button.dataset.go)})
document.addEventListener('keydown',e=>{if(e.target.id==='ask'&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&!e.repeat){e.preventDefault();send()}})
dlg.addEventListener('click',e=>{if(e.target===dlg){const r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close()}})
dlg.addEventListener('close',()=>{if($('#toast')?.parentElement===dlg)document.body.append($('#toast'));dlg.replaceChildren();turns=[]})
window.addEventListener('hashchange',()=>location.reload())
document.addEventListener('visibilitychange',async()=>{
 if(document.hidden||!signed||signed.demo||!Access.local)return
 try{
  const fresh=await Access.api('session')
  if(fresh.name!==signed.name||fresh.role!==signed.role)location.reload()
 }catch(e){showNotice(e.message)}
})
Access.enter('app').then(person=>{
 if(person){signed=person;return boot()}
}).catch(Access.failure)
