'use strict'
let mapMode='growth',zoneGroup='all',chosen=new Set(),mapEdit=false
const layers=[['growth','新增潜力'],['sales','核销规模'],['risk','待推进'],['team','责任组']]
const colors=['#365e50','#78563b','#4c637e','#756077']
const explain={
 growth:'综合分按待开发线索 65%、门店覆盖 35% 计算，两项都按全城最高值归一。线索为仿真值。',
 sales:'综合分按本周核销金额 80%、门店覆盖 20% 计算。缺周报的商圈不参与排名。',
 risk:'统计待入驻审核、已上架待动销或下架的门店。每家店仅计一次。',
 team:'按主责小组区分颜色。选择「划分责任区」后，可以跨片区选择多个商圈。'
}
function streetMap(rows,selected){
 // Hand-drawn, schematic street network. No map service or location permission.
 const dots=rows.map(z=>{
  const c=mapMode==='team'?colors[z.g]:mapMode==='risk'?'#926447':'#365e50'
  const active=mapEdit?chosen.has(z.id):selected===z.id
  return `<button class="pin ${active?'selected':''} ${z.score===null?'unknown':''}" style="--c:${c};left:${z.x}%;top:${z.y}%" data-go="pin:${z.id}" aria-pressed="${active}" title="${esc(state.teams[z.g].name)} · ${z.shops.length} 家"><i></i><span>${z.name}</span></button>`
 }).join('')
 return `<div class="street" role="group" aria-label="成都商圈分布示意图">
 <svg viewBox="0 0 600 420" preserveAspectRatio="none" aria-hidden="true">
 <defs><pattern id="blocks" width="76" height="49" patternUnits="userSpaceOnUse" patternTransform="rotate(-23)"><rect width="76" height="49" fill="#e9ebe4"/><path d="M0 1h76M2 0v49M3 29h73M40 1v29m17 0v19" stroke="#f8f8f4" fill="none" stroke-width="3"/><rect x="6" y="6" width="30" height="18" rx="3" fill="#e2e5dc"/></pattern></defs>
 <rect width="600" height="420" fill="url(#blocks)"/>
 <path d="M0 163Q78 146 122 98L145 113L115 144 139 170 0 223ZM399 0L395 41 542 11 576 0ZM449 420L530 320 600 294V420Z" fill="#d4e1ce"/>
 <path d="M-10 55C126 20 106 180 176 197S251 250 322 223S384 194 424 228S448 331 509 330 565 352 578 436M390 211Q465 155 610 142" stroke="#c3dadd" fill="none" stroke-width="10"/>
 <g fill="none" stroke="#fffef9" stroke-width="6"><ellipse cx="310" cy="190" rx="185" ry="131" transform="rotate(-17 310 190)"/><ellipse cx="310" cy="190" rx="98" ry="76" transform="rotate(-13 310 190)"/>
 <path d="M-5 274 198 217 310 190 542 105 610 55M189 0 269 109 310 190 369 334 404 427M9 45 164 109 310 190 487 287 602 321M122 423 244 285 310 190 479 -6M304 195 275 421"/></g>
 <circle cx="310" cy="190" r="7" fill="#d6dbcf" stroke="white" stroke-width="3"/>
 </svg>${dots}<small>成都 · 片区示意，非实测坐标</small></div>`
}
function mapped(){
 return C.zones(state,stores,mapMode).filter(z=>zoneGroup==='all'||z.g===+zoneGroup)
}
screens.map=id=>{
 let rows=mapped()
 if(!rows.length||id&&!rows.some(z=>z.id===id)){zoneGroup='all';rows=mapped()}
 const z=rows.find(z=>z.id===id)||rows[0]
 const rank=rows.find(x=>x.score!=null)
 const modes=tabs(layers.map(([key,label])=>['layer:'+key,label]),'layer:'+mapMode)
 const summary=mapMode==='team'?flex(...state.teams.map((t,i)=>`<small><i class="groupdot" style="background:${colors[i]}"></i>${esc(t.name)}</small>`)):
   rank?note((mapMode==='risk'?'优先排查':'优先关注')+' · '+rank.name+'　'+(mapMode==='growth'?rank.leads+' 条线索':mapMode==='sales'?'周核销 ¥'+fmt(rank.gmv):rank.stuck+' 家待推进')):hint('本片区没有可比较的周数据。')
 const summaryDetail=mapEdit?
   box(titleRow('划分责任区',chip('已选 '+chosen.size+' 个'))+hint('点选图中的商圈，再指定唯一主责组。现有任务的负责人保持不变。')+
     '<p>'+esc([...chosen].map(k=>state.zones.find(z=>z.id===k).name).join('、'))+'</p>'+
     field('交给小组',select('regionOwner',state.teams.map((t,i)=>[i,t.name]),0))+flex(main('moveZones','确认划分'),soft('editZones','取消'))):
   `<div class="zone-info">${titleRow(z.name+'商圈',chip(state.teams[z.g].name))}
    ${hint(z.landmark+' · '+state.teams[z.g].area)}
    <div class="zone-stats"><span>潜在线索<strong>${z.leads} 条</strong></span><span>周核销金额<strong>${z.gmv==null?'未知':'¥'+fmt(z.gmv)}</strong></span></div>
    ${hint('周报覆盖 '+z.known+' / '+z.shops.length+' 家 · 2026-W50')}
    ${list(z.shops.map(m=>line('shop:'+m.id,m.name,m.id+' · '+m.stage)))}
    ${soft('zoneDetails:'+z.id,'查看商圈依据')}</div>`
 modal('商圈地图',`<div class="between mapbar">${modes}${soft('editZones',mapEdit?'退出划分':'划分责任区')}</div>`+
  '<div class="map-layout"><div class="map-col">'+streetMap(rows,z.id)+summary+'</div>'+summaryDetail+'</div>'+
  flex(select('scope',[['all','全城商圈'],...state.teams.map((t,i)=>[i,t.name])],zoneGroup),soft('ranking','查看排序'))+
  hint(explain[mapMode]),-1,'成都 · '+rows.length+' 个商圈 · '+stores.length+' 家仿真门店')
 $('#scope').setAttribute('aria-label','按小组筛选')
 $('#scope').onchange=()=>{zoneGroup=val('scope');screens.map()}
}
actions.pin=id=>{
 if(mapEdit){if(chosen.has(id))chosen.delete(id);else chosen.add(id)}
 const scroll=dlg.scrollTop
 routeNow='map:'+id;screens.map(id);dlg.scrollTop=scroll
}
actions.layer=mode=>{mapMode=mode;screens.map()}
actions.editZones=()=>{mapEdit=!mapEdit;chosen.clear();mapMode='team';zoneGroup='all';screens.map()}
actions.moveZones=async()=>{
 if(!chosen.size)throw Error('请先在地图上选择商圈。')
 const g=+val('regionOwner')
 await save('已划分 '+chosen.size+' 个商圈',s=>{
  s.zones.forEach(z=>{if(chosen.has(z.id))z.g=g})
 },'close')
 mapEdit=false;chosen.clear();trail=[];view('map')
}
screens.ranking=()=>modal('商圈对比',hint(explain[mapMode])+table(['商圈','负责组','线索','周报覆盖','周核销','指标'],mapped().map(z=>tr([
 btn('map:'+z.id,z.name,'text-btn'),state.teams[z.g].name,z.leads,z.known+' / '+z.shops.length,z.gmv==null?'未知':'¥'+fmt(z.gmv),mapMode==='team'?'—':z.score??'未知'])).join('')))
screens.zoneDetails=id=>{
 const z=C.zones(state,stores,mapMode).find(z=>z.id===id)
 modal(z.name+'商圈',note(explain[mapMode])+hint('覆盖的门店和街区可在这里核对。只汇总有周报的记录，未记录的交易不会补零。')+
 list(z.shops.map(m=>line('shop:'+m.id,m.name,m.district+' · '+m.stage)))+
 field('待开发线索数',num('leads',z.leads,'待开发线索数'))+flex(main('setLeads:'+id,'更新线索数'),soft('map:'+id,'返回地图')))
}
actions.setLeads=id=>save('已按新线索量重排商圈',s=>s.zones.find(z=>z.id===id).leads=number('leads'),'map:'+id)
screens.funnel=()=>{
 const stages=['已陌拜','入驻审核','套餐上架','已动销']
 modal('商家档案',hint('当前阶段分布。这里统计每家门店此刻所处的位置，不用不同批次的商户计算转化率。')+
  '<div class="stages">'+stages.map(stage=>{
   const n=stores.filter(m=>m.stage===stage).length
   return btn('stage:'+stage,esc(stage)+'<strong>'+n+' 家</strong>'+progressBar(n,stores.length),'stage')
  }).join('')+'</div>'+input('lookup','','search','aria-label="查门店" placeholder="输入商圈、门店编号、阶段或品类"')+'<div id="matches"></div>',-1,'仿真资料 · 24 家门店 · 11 家有周报')
 const search=()=>{
  const q=val('lookup').toLowerCase()
  const matches=stores.filter(m=>[m.id,m.category,m.name,m.stage,m.district].join(' ').toLowerCase().includes(q))
  $('#matches').innerHTML=matches.length?list(matches.map(m=>line('shop:'+m.id,m.name,m.id+' · '+m.district,chip(m.stage)))):empty('没有匹配的商家')
 }
 $('#lookup').oninput=search;search()
}
actions.stage=name=>{$('#lookup').value=name;$('#lookup').oninput()}
screens.shop=id=>{
 const m=shop(id),z=state.zones.find(z=>z.ids.includes(m.id)),group=state.teams[z.g]
 modal(m.name,flex(chip(m.category),chip(m.stage),chip(m.audit_status))+note(m.main_price_band||'未收录价格资料')+
  (m.weeks.length?table(['周期','下单','核销','核销金额'],m.weeks.map(w=>tr([w.week,w.paid,w.used,'¥'+fmt(w.gmv)])).join('')):hint('缺少门店周报，暂不判断经营趋势。'))+
  titleRow('关联工作')+taskList(state.tasks.filter(t=>t.shop===id))+titleRow('经营节点')+eventList(C.calendar(state).filter(e=>e.shop===id))+
  flex(C.eligible(project(),m)&&!project().closed?main('task:new:'+C.peopleFor(state,z.g)[0].id+':'+id,'安排跟进'):soft('projects','切换专项后安排'),soft('event:new:'+id,'添加节点'),
  soft('storeCard:'+id,'销售进店卡')),-1,m.id+' · '+m.district+' · '+group.name)
}
screens.storeCard=id=>{
 const m=shop(id)
 modal(m.name+' · 进店卡',box(formatReport(m.card))+titleRow('拜访话术')+box(formatReport(m.scripts.join('\n'))))
}
const eventLabel=e=>(shop(e.shop)?.name.split('（')[0]||e.kind)+' · '+e.title
const eventList=events=>events.length?list(events.map(e=>line('event:'+e.id+':'+e.day,eventLabel(e),e.day+' · '+person(e.who).name+(e.annual?' · 每年':''),chip(e.ack?'已知悉':e.days<0?'已过期':e.due?'准备中':dayLabel(e.day),e.due)))):empty('这段时间没有经营节点。')
let calMonth='',calFilter='全部'
function allDates(){
 return C.calendar(state,C.today(),365).filter(e=>calFilter==='全部'||(calFilter==='提醒'?e.due:e.kind===calFilter))
}
screens.calendar=()=>{
 const dates=allDates(),current=C.today(),months=[]
 for(let i=0;i<13;i++){
  const m=new Date(current.slice(0,7)+'-01')
  m.setUTCMonth(m.getUTCMonth()+i)
  months.push(m.toISOString().slice(0,7))
 }
 const count=C.calendar(state).filter(e=>e.due).length
 const rows=dates.filter(e=>calMonth?e.day.startsWith(calMonth):e.days>=0)
 modal('经营日历',titleRow('未来一年',flex(soft('exportCalendar','导出日历'),main('event:new','添加节点')))+
  `<div class="months">${months.map(month=>{
   const n=dates.filter(e=>e.day.startsWith(month)).length
   return btn('month:'+month,'<span>'+month.slice(2,4)+' / '+month.slice(5)+'</span><strong>'+n+'</strong><i style="height:'+Math.min(34,n*8)+'px"></i>','month'+(calMonth===month?' selected':''),month+' · '+n+' 个节点')
  }).join('')}</div>`+
  flex(...['全部','提醒','城市','行业','商家','项目'].map(k=>btn('eventType:'+k,k==='提醒'?'待提醒 '+count:k,'tab'+(k===calFilter?' on':''))),calMonth?soft('month:','全年'):'')+
  eventList(rows)+hint('按北京时间提醒。点击节点查看倒排任务。导出 .ics 后可导入系统日历，按提前天数接收提醒。'),-1,'按月查看 · 点击月份再次取消筛选')
}
actions.eventType=t=>{calFilter=t;calMonth='';screens.calendar()}
actions.month=month=>{calMonth=month===calMonth?'':month;screens.calendar()}
screens.event=(id,date)=>{
 if(id==='new')return screens.editEvent('new',date)
 const e=C.calendar(state).find(e=>e.id===id&&e.day===date)
 if(!e)return screens.calendar()
 const steps=C.milestones(e.day,e.lead)
 const applicable=!project().closed&&(!e.shop||C.eligible(project(),shop(e.shop)))
 const rows=steps.map((step,i)=>{
  const exists=state.tasks.find(t=>t.source===e.key+'-'+i)
  return tr([step.day,esc(step.label),exists?btn('task:'+exists.id,esc(exists.status),'text-btn'):!applicable?'—':btn('schedule:'+id+':'+date+':'+i,'安排','text-btn')])
 }).join('')
 modal(eventLabel(e),note(e.notes||'暂无往年记录，可编辑节点补充。')+
  hint('负责人 '+person(e.who).name+' · '+e.remind+' 开始提醒'+(e.annual?' · 按年重复':''))+
  titleRow('节点倒排')+table(['日期','准备动作','工作安排'],rows)+
  flex(main('ack:'+id+':'+date,e.ack?'恢复提醒':'已知悉'),soft('editEvent:'+id,'编辑与复盘'),applicable?soft('allSteps:'+id+':'+date,'预览批量安排'):soft('projects','切换到可用专项')),-1,e.day+' · '+e.kind+'节点')
}
actions.ack=(id,date)=>save('提醒状态已更新',s=>{s.ack[id+'@'+date]=!s.ack[id+'@'+date]},'calendar')
screens.editEvent=(id,storeId)=>{
 const area=state.zones.find(z=>z.ids.includes(storeId))
 const e=state.events.find(x=>x.id===id)||{title:'',shop:storeId||'',day:C.plus(C.today(),30),lead:15,annual:true,who:C.peopleFor(state,area?.g??0)[0].id,kind:'商家',notes:''}
 modal(id==='new'?'添加经营节点':'编辑经营节点',field('名称',input('event-title',e.title,'text','maxlength="46"'))+
 '<div class="cols">'+field('节点类型',select('kind',['城市','行业','商家','项目'].map(k=>[k,k]),e.kind))+field('经营日期',input('eday',e.day,'date'))+
 field('提前提醒天数',input('lead',e.lead,'number','min="0" max="180"'))+field('负责人',select('ewho',membersList(),e.who))+'</div>'+
 field('关联门店',select('eshop',shopsList(),e.shop))+
 `<label class="check"><input id="annual" type="checkbox" ${e.annual?'checked':''}>每年同一天重复</label>`+
 field('历年经验与本次计划',textArea('notes',e.notes,1200))+
 hint('修改节点只影响后续提醒，已分配的任务保持原安排。')+flex(main('saveEvent:'+id,'保存节点'),id!=='new'?soft('retire:'+id,'停止后续提醒'):''))
}
actions.saveEvent=id=>save('已写入经营日历',s=>{
 const e={id:id==='new'?C.uid():id,title:val('event-title'),day:val('eday'),shop:val('eshop'),kind:val('kind'),who:val('ewho'),notes:val('notes'),annual:$('#annual').checked,lead:number('lead')}
 if(!e.title||!e.day||e.kind==='商家'&&!e.shop)throw Error('请填写名称、日期，商家类节点还需关联门店。')
 if(id==='new')s.events.push(e)
 else Object.assign(s.events.find(x=>x.id===id),e)
 calMonth='';calFilter='全部'
},'calendar')
screens.retire=id=>modal('停止提醒',hint('从经营日历移除此节点。已分配的任务不会删除。')+flex(main('removeEvent:'+id,'确认停止'),soft('back','取消')))
actions.removeEvent=id=>save('已停止该节点提醒',s=>s.events=s.events.filter(e=>e.id!==id),'calendar')
function planSteps(id,date){
 const e=C.calendar(state).find(e=>e.id===id&&e.day===date)
 if(project().closed||e.shop&&!C.eligible(project(),shop(e.shop)))throw Error('请选择进行中的适用行业项目。')
 return C.milestones(e.day,e.lead).map((m,i)=>({id:C.uid(),who:e.who,project:state.active,shop:e.shop,day:m.day,
  title:e.title+' · '+m.label,status:'待处理',feedback:'',source:e.key+'-'+i}))
}
screens.allSteps=(id,date,one)=>{
 const rows=planSteps(id,date).filter((t,i)=>(one===undefined||+one===i)&&!state.tasks.some(x=>x.source===t.source))
 modal('确认倒排任务',hint('分配到当前项目「'+project().name+'」。已安排的节点不会重复创建，过期或超出项目周期的步骤默认不勾选。')+
  rows.map(t=>`<label class="check planstep"><input type="checkbox" value="${esc(t.source)}" ${t.day>=C.today()&&t.day>=project().start&&t.day<=project().end?'checked':''}><span>${t.day} · ${esc(person(t.who).name)}<br>${esc(t.title)}<small>${esc(C.conflicts(state,t).join(' '))}</small></span></label>`).join('')+
  (rows.length?main('scheduleSave:'+id+':'+date,'确认分配'):empty('所有步骤已分配。')))
}
screens.schedule=screens.allSteps
actions.scheduleSave=(id,date)=>save('已分配节点任务',s=>{
 const keys=$$('.planstep input:checked').map(el=>el.value)
 if(!keys.length)throw Error('请选择要安排的步骤。')
 s.tasks.push(...planSteps(id,date).filter(t=>keys.includes(t.source)&&!s.tasks.some(x=>x.source===t.source)))
},'event:'+id+':'+date)
actions.exportCalendar=()=>{
 const escapeICS=t=>t.replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/[,;]/g,c=>'\\'+c)
 const list=allDates().filter(e=>!e.ack&&e.days>=0&&e.day.startsWith(calMonth))
 if(!list.length)throw Error('当前没有可导出的未处理节点。')
 const rows=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//BizPilot//Chengdu//ZH','CALSCALE:GREGORIAN']
 for(const e of list){
  const name=escapeICS(eventLabel(e))
  rows.push('BEGIN:VEVENT','UID:'+e.key+'@bizpilot.local','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z','SUMMARY:'+name,'DTSTART;VALUE=DATE:'+e.day.replaceAll('-',''),'DTEND;VALUE=DATE:'+C.plus(e.day,1).replaceAll('-',''),'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+name,'TRIGGER:-P'+e.lead+'D','END:VALARM','END:VEVENT')
 }
 rows.push('END:VCALENDAR','')
 download('成都经营日历.ics',rows.join('\r\n'),'text/calendar;charset=utf-8')
}
