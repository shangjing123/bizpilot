'use strict'
function download(filename,content,type='text/plain;charset=utf-8'){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([content],{type}));a.download=filename;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),20000)
}
function priorities(){
 const now=C.today(),p=project(),r=C.progress(state,p)
 const open=state.tasks.filter(t=>t.status!=='已完成')
 const blocked=open.filter(t=>t.status==='待协调')
 const late=open.filter(t=>t.day<now&&t.status!=='待协调')
 const due=open.filter(t=>t.day===now&&t.status!=='待协调')
 const missing=p.closed?[]:state.teams.filter((_,g)=>!p.confirmed[g])
 const events=C.calendar(state).filter(e=>e.due)
 const decisions=[]
 if(blocked.length)decisions.push({name:'先协调'+person(blocked[0].who).name+'的任务',desc:blocked[0].feedback||blocked[0].title,path:'task:'+blocked[0].id})
 if(missing.length)decisions.push({name:'确认剩余认领',desc:missing.map(t=>t.name).join('、')+' 尚未确认分配目标。',path:'split'})
 if(r.behind.length&&!p.closed)decisions.push({name:'核对进度落后原因',desc:r.behind.map(g=>state.teams[g].name).join('、')+' 的'+C.metrics[r.index]+'进度低于时间进度。',path:'board'})
 if(late.length)decisions.push({name:'跟进 '+late.length+' 项逾期工作',desc:late[0].title,path:'task:'+late[0].id})
 if(events.length)decisions.push({name:'确认 '+events.length+' 个经营节点',desc:eventLabel(events[0])+'，'+dayLabel(events[0].day),path:'calendar'})
 return {open,late,blocked,due,missing,events,decisions}
}
screens.today=()=>{
 const a=priorities()
 modal('今日安排',titleRow('需要你决策',main('report:晨会','生成晨会提纲'))+
 (a.decisions.length?list(a.decisions.map(d=>line(d.path,d.name,d.desc))):note('今天没有紧急协调事项。'))+
 titleRow('到期与待协调',soft('task:new','安排任务'))+taskList([...a.blocked,...a.late,...a.due])+
 titleRow('经营提醒')+eventList(a.events)+flex(soft('alerts','全部预警'),soft('sync','同步成员反馈')),-1,C.today()+' · 成都各组')
}
screens.alerts=()=>{
 const a=priorities()
 const people=state.people.filter(m=>!C.capacity(state,m))
 const conflict=a.open.filter(t=>C.conflicts(state,t).length)
 modal('风险预警',hint('项目进度按已过自然日占比比较。任务与负荷跨项目检查。')+
 (a.decisions.length?list(a.decisions.map(d=>line(d.path,d.name,d.desc))):note('当前没有需要优先协调的事项。'))+
 titleRow('任务冲突与超载')+(people.length?list(people.map(m=>line('memberTasks:'+m.id,m.name,'在办 '+C.pending(state,m.id).length+' 项，容量 '+m.cap+' 项'))):'')+
 (conflict.length?list(conflict.map(t=>line('task:'+t.id,t.title,C.conflicts(state,t).join(' ')))):hint('没有发现重复跟进或当日排期冲突。'))+
 titleRow('商家风险')+list(stores.filter(m=>/驳回|下架/.test(m.audit_status)||m.weeks.some(w=>w.week==='2026-W50'&&w.paid>=10&&w.used/w.paid<.4))
 .map(m=>line('shop:'+m.id,m.name,/驳回|下架/.test(m.audit_status)?m.audit_status:'周下单不少于 10 单，核销与下单的比值低于 40%。请先核对履约情况。')))+hint('门店依据来自仿真周表 2026-W50 与审核状态，不代表实时告警。'))
}
screens.board=()=>{
 const p=project(),r=C.progress(state,p),values=r.current,behind=r.behind
 const groups=state.teams.map((t,g)=>{
  const actual=act(g)
  return tr([btn('team:'+g,esc(t.name),'text-btn')+'<small>'+(p.confirmed[g]?'已认领':'待认领')+'</small>',...actual.map((v,j)=>fmt(v)+'<small>目标 '+fmt(p.splits[g][j])+'</small>'),chip(C.pct(actual[r.index],p.splits[g][r.index]),behind.includes(g))])
 })
 const proposal=behind.length?behind.map(g=>state.teams[g].name).join('、')+' 未跟上时间进度。建议先确认卡在签约、上架还是首次核销，再调配人手。':'各组主指标均跟上时间进度。可以查看在办任务，提前排查履约风险。'
 scoped('经营大盘',titleRow(p.name,soft('projects','切换项目'))+
  hint(p.start+' 至 '+p.end+'　·　已过 '+r.used+' / '+r.days+' 天　·　时间进度 '+C.pct(r.used,r.days))+
  '<div class="statrow">'+values.map((n,i)=>`<div><span>${C.metrics[i]} · ${C.pct(n,p.goals[i])}</span><strong>${fmt(n)}<small> ${C.units[i]}</small></strong>${progressBar(n,p.goals[i])}<small>目标 ${fmt(p.goals[i])}　${p.goals[i]?'还差 '+fmt(Math.max(0,p.goals[i]-n)):''}</small></div>`).join('')+'</div>'+
  note(p.closed?'项目已结项，目标和实绩已冻结。':proposal)+titleRow('各组贡献',soft('split','小组认领'))+
  table(['负责组',...labels,C.metrics[r.index]+'进度'],groups.join(''))+
  hint('点击小组更新成员的累计实绩。模拟项目的业绩独立记账，不从 24 家门店周报外推。')+
  flex(main('forecast','测算月底进度'),soft('team:0:actual','录入实绩'),soft('report:经营复盘','复盘报告'),soft('funnel','商家分布')))
}
screens.forecast=()=>{
 const p=project(),r=C.progress(state,p)
 if(!r.used||p.closed||!r.left)return scoped('经营模拟',note(!r.used?'项目还未开始，暂无可用的日均实绩。':'当前项目已到期或已结项，直接查看实际完成情况。')+soft('board','经营大盘'))
 scoped('经营模拟',titleRow('剩余 '+r.left+' 天，调整执行节奏')+
  `<label class="speed">未来日均相对当前日均 <output id="rate">100%</output>
  <input type="range" min="50" max="180" value="100" step="5" id="pace"></label>
  <div id="cases"></div>`+
  hint('以当前已报累计量除以已过自然日，外推至项目截止日。保守和积极情景分别按调节后速度的 80% 和 120% 计算。仅供试算，不是完成概率。')+flex(main('team','查看人员负荷'),soft('board','回到大盘')))
 const calc=()=>{
  const adjust=+val('pace'),rows=C.forecast(r.current,r.used,r.left,adjust)
  $('#rate').textContent=adjust+'%'
  const daily=p.goals.map((v,i)=>Math.ceil(Math.max(0,v-r.current[i])/r.left))
  $('#cases').innerHTML=table(['情景',...labels],rows.map((row,k)=>tr([['保守','基准','积极'][k],...row.map((n,i)=>fmt(n)+'<small>'+C.pct(n,p.goals[i])+'</small>')])).join(''))+
   '<br>'+note('要达到项目目标，每天至少还需完成　'+C.vector(daily))+
   hint('当前日均为零的指标需要单独补充增长计划。')
 }
 $('#pace').oninput=calc;calc()
}
function reportText(type){
 const a=priorities(),p=project(),r=C.progress(state,p)
 const lines=[p.name+' · '+type,C.today()+'　成都区域　工作台记录','',
 '一、目标进度','项目周期 '+p.start+' 至 '+p.end+'，剩余 '+r.left+' 天。','目标　'+C.vector(p.goals),'实绩　'+C.vector(r.current),'差额　'+C.vector(p.goals.map((v,i)=>Math.max(0,v-r.current[i]))),'',
 '二、小组安排',...state.teams.map((t,g)=>t.name+'（'+(p.confirmed[g]?'已认领':'待确认')+'）　'+C.vector(act(g))+'。'+C.metrics[r.index]+'进度 '+C.pct(act(g)[r.index],p.splits[g][r.index])+'。'),'',
 '三、城市待协调事项',...(a.decisions.length?a.decisions.map(d=>d.name+'。'+d.desc):['没有紧急事项。']),'',
 '四、'+(type==='晨会'?'今日行动':'项目执行记录')]
 const rows=type==='晨会'?[...a.blocked,...a.late,...a.due]:activeTasks()
 lines.push(...(rows.length?rows.map(t=>t.day+'　'+person(t.who).name+'　'+t.title+'（'+t.status+'）'+(t.feedback?'　'+t.feedback:'')):['暂未安排。']))
 lines.push('','五、下个经营节点',...a.events.slice(0,5).map(e=>e.day+'　'+eventLabel(e)+'　负责人 '+person(e.who).name))
 if(!a.events.length)lines.push('目前没有待确认的节点。')
 if(type==='经营复盘'){
   lines.push('','六、复盘追问','哪些小组的签约与动销进度不同步？需要补哪一环的证据？','哪些任务已完成但还没有反映在实际核销中？','下一周期优先调整哪个商圈的资源？依据是什么？')
 }
 lines.push('','数据说明　项目实绩来自工作区个人累计记录。协调事项覆盖全城。请先核实经营事实，再用于汇报。')
 return lines.join('\n')
}
screens.report=(type='晨会')=>{
 const text=reportText(type)
 scoped('晨会与复盘',tabs([['report:晨会','晨会提纲'],['report:经营复盘','经营复盘']],'report:'+type)+
  '<textarea id="report" class="report" aria-label="可编辑报告">'+esc(text)+'</textarea>'+
  flex(main('copyReport','复制全文'),soft('exportReport','导出文稿'),soft('today','查看行动'))+hint('可以先修改文稿再复制或导出，关闭窗口将丢弃本次编辑。'))
}
actions.copyReport=async()=>{
 try{await navigator.clipboard.writeText(val('report'));showNotice('已复制全文')}
 catch{$('#report').select();showNotice('请按 ⌘ / Ctrl + C 复制')}
}
actions.exportReport=()=>download('成都经营简报-'+C.today()+'.txt',val('report'))
screens.coach=(id='u01')=>{
 const m=person(id),pending=C.pending(state,m.id),support=pending.find(t=>t.status==='待协调')||pending[0]
 const advice=support?'先核实「'+support.title+'」的具体障碍。'+(support.feedback?'现有反馈为「'+support.feedback+'」。':'请先补一条商家反馈。'):'没有尚未结束的任务，可选择一条已完成记录复核做法。'
 scoped('带教与陪访',field('选择组员',select('pupil',membersList(),id))+note(advice)+
 box('<h3>本次沟通提纲</h3><p>请'+esc(m.name)+'先说说商家最在意的条件，哪些已经核实，哪些还需要当面询问。</p><p>主管可以提供哪些支持？本次需要一同拜访，还是只需要确认规则或价格？</p><p>约定下一次回访日期、负责人和可检查的结果。</p>')+
 taskList(pending)+flex(main('task:new:'+id+':'+(support?.shop||''),'安排陪访'),soft('memberTasks:'+id,'全部任务'))+hint('建议依据当前任务与反馈生成。未对个人表现打分。'))
 $('#pupil').onchange=()=>screens.coach(val('pupil'))
}


// Resolve compound manager requests before routing a single, narrow lookup.
function localRoute(text){
 const route=C.intent(text,state,stores)
 if(['intake','missing'].includes(route))return route
 const who=state.people.find(m=>text.includes(m.name))
 if(who)return (/培训|带教|陪访|沟通/.test(text)?'coach:':'memberTasks:')+who.id
 const group=state.teams.findIndex(t=>text.includes(t.name)||text.includes(t.area)||text.includes(t.name.slice(-2)))
 const z=state.zones.find(z=>text.includes(z.name)||z.landmark.split(' · ').some(x=>text.includes(x)))
 const combo=[/分配|认领|人手|组|分工|安排|项目/.test(text),/核心|地区|片区|商圈|地图/.test(text)||!!z,/活动|日历|节点|未来|回访/.test(text)].filter(Boolean).length
 if(/经营方案|作战计划|重点商圈|核心商圈|重点开发|怎么规划|如何规划|增长计划|区域规划|怎么拆|拆一下|规划大盘/.test(text)||combo>=2||group>=0&&/谁|为什么|什么|怎么办|情况|优先|缺口|策略|跟进|任务/.test(text)){
  return 'planFor:'+(group>=0?group:z?.g??'city')+':'+(z?.id||'')
 }
 if(group>=0&&['team','split','board','tasks','tools'].includes(route))return 'team:'+group
 if(/^map/.test(route)){mapEdit=false;chosen.clear();mapMode=/销售额|核销|GMV|贡献/i.test(text)?'sales':/风险|推进|瓶颈/.test(text)?'risk':'growth';zoneGroup='all'}
 if(route==='calendar'){calMonth='';calFilter=/提醒|到期/.test(text)?'提醒':'全部'}
 if(route==='tools'&&/建议|经营|项目|计划|分析|负责人|增长/.test(text))return 'planFor:city'
 return route
}
function groupPlan(g,zid){
 const p=project(),j=C.progress(state,p).index,goal=p.splits[g],now=act(g)
 const scopeStores=stores.filter(m=>C.eligible(p,m))
 const zones=C.zones(state,scopeStores,'growth').filter(z=>z.g===g&&z.shops.length)
 const focus=zones.find(z=>z.id===zid)||zones[0]
 const pending=state.tasks.filter(t=>person(t.who).g===g&&t.status!=='已完成')
 const people=C.peopleFor(state,g)
 const events=C.calendar(state,C.today(),60).filter(e=>e.days>=0&&(e.shop?zones.some(z=>z.shops.some(m=>m.id===e.shop)):person(e.who).g===g))
 const left=goal.map((n,i)=>Math.max(0,n-now[i]))
 const primary=focus
 const plan=[]
 if(primary){
   const available=people.map(m=>({m,slots:C.capacity(state,m)}))
   const dates=C.today()>p.start?C.today():p.start
   const activeShops=[primary,...zones.filter(z=>z!==primary&&!zid)].flatMap(z=>z.shops.slice().sort((a,b)=>['入驻审核','套餐上架','已动销','已陌拜'].indexOf(a.stage)-['入驻审核','套餐上架','已动销','已陌拜'].indexOf(b.stage)))
   for(const m of activeShops){
    if(!C.eligible(p,m)||plan.length>=3)continue
    if(state.tasks.some(t=>t.shop===m.id&&(t.status!=='已完成'||t.project===p.id)))continue
    const priority=/驳回|下架/.test(m.audit_status)?['商品协调','核实驳回原因，修订后复审']:
     {'已陌拜':['增量开拓','核实合作意向与决策时间'],'入驻审核':['商品协调','核实审核进度和上架资料'],'套餐上架':['存量激活','核实可约库存及首单卡点'],'已动销':['品牌谈判','复核老客复购和组合毛利']}[m.stage]
    const rank=x=>x.m.role===priority[0]?100:x.m.lead?0:x.slots
    const seat=available.filter(x=>x.slots>0).sort((a,b)=>rank(b)-rank(a))[0]
    if(!seat)break
    let day=dates
    while(day<=p.end&&[...pending,...plan].some(t=>t.day===day&&t.who===seat.m.id))day=C.plus(day,1)
    if(day>p.end)continue
    plan.push({day,title:priority[1],shop:m.id,who:seat.m.id,status:'待处理',feedback:'',project:p.id})
    seat.slots--
   }
 }
 return {goal,now,focus,j,left,zones,pending,events,plan}
}
screens.planFor=(group='city',zid='')=>{
 const p=project(),r=C.progress(state,p)
 const g=group==='city'?(r.behind[0]??0):+group
 const {goal,now,focus,j,left,zones,pending,events,plan}=groupPlan(g,zid)
 const team=state.teams[g]
 const rows=zones.map((z,i)=>tr([btn('planFor:'+g+':'+z.id,z.name,'text-btn'),z.leads,z.shops.length,z.stuck,z.gmv==null?'未知':fmt(z.gmv)]))
 const summary=focus?'建议先看'+focus.name+'。该商圈有 '+focus.leads+' 条全行业模拟线索、'+focus.shops.length+' 家项目范围内的门店，'+focus.stuck+' 家处于审核或上架待推进阶段。':'本组暂无符合项目行业的商圈，请核对门店与责任区。'
 const subtitle=team.name+' · '+C.metrics[j]+'已完成 '+C.pct(now[j],goal[j])
 scoped('小组经营计划',teamTabs(g,'planFor:')+
   titleRow(subtitle,soft('team:'+g,'人员与目标'))+
   hint('剩余缺口　'+C.vector(left))+note(summary)+
   (rows.length?table(['商圈','待开发','在册','待推进','周核销 / 元'],rows.join('')):'')+
   hint('项目范围为'+(p.category||'全行业')+'，线索为商圈全量估计。表内在册和核销仅统计适用门店。点击商圈可指定跟进范围。')+
   titleRow('未来 60 天的节点',soft('calendar','全年日历'))+eventList(events)+
   titleRow('已有工作')+taskList(pending)+
   titleRow('可补充的商家跟进',focus?soft('map:'+focus.id,'商圈地图'):'')+
   (p.closed||!plan.length?hint('当前没有可自动补充分配的门店。已有跟进的门店会跳过，成员无空档时不追加。'):
    plan.map(t=>`<label class="check planstep"><input type="checkbox" value="${t.shop}" checked><span>${esc(shop(t.shop).name)} · ${esc(person(t.who).name)} · ${t.day}<br>${esc(t.title)}</span></label>`).join('')+
    hint('优先匹配岗位和空档，跳过已有任务的门店。只向工作区成员分配，不联系商家。')+
    flex(main('acceptPlan:'+g+':'+focus.id,'确认分配所选任务'),soft('task:new:'+C.peopleFor(state,g)[0].id,'手动安排'))))
}
actions.acceptPlan=(g,zid)=>save('小组跟进计划已分配',s=>{
 const shops=$$('.planstep input:checked').map(el=>el.value)
 const tasks=groupPlan(+g,zid).plan.filter(t=>shops.includes(t.shop))
 if(!tasks.length)throw Error('请先选择一条待分配的工作。')
 s.tasks.push(...tasks.map(t=>({...t,id:C.uid()})))
},'tasks')
