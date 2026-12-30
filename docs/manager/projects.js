'use strict'
const labels=['新签 / 家','动销 / 家','核销 / 元']
const fieldsFor=(prefix,values,name)=>values.map((n,i)=>num(prefix+i,n,name+C.metrics[i]))
const readRow=prefix=>C.metrics.map((_,i)=>number(prefix+i))
const scoped=(t,html)=>modal(t,html,-1,project().name+' · '+(project().closed?'已结项':'成都区域'))
const statusSelect=v=>select('status',['待处理','跟进中','待协调','已完成'].map(x=>[x,x]),v)
const roles=['组长','品牌谈判','增量开拓','存量激活','商品协调','商圈走访']
const rowName=v=>'<b>'+esc(v)+'</b>'
const triple=(base,values)=>'<div class="three">'+fieldsFor(base,values,'城市').map((v,i)=>field(labels[i],v)).join('')+'</div>'
function formProject(data){
 return field('项目名称',input('project-name',data.name,'text','maxlength="48" required'))+
  field('专项行业',select('category',C.categories.map(v=>[v,v]),C.categoryOf(draftText)))+
  '<div class="cols">'+field('开始日期',input('start',data.start,'date','required'))+field('截止日期',input('end',data.end,'date','required'))+'</div>'+triple('goal',data.goals)
}
screens.projects=()=>modal('项目中心',titleRow('区域专项',flex(soft('upload','导入通知'),main('newProject','新建项目')))+
 list(state.projects.map(p=>{
  const r=C.progress(state,p),i=r.index
  return line('selectProject:'+p.id,p.name,p.start+' 至 '+p.end+' · '+C.metrics[i]+' '+C.pct(r.current[i],p.goals[i]),chip(p.closed?'已结项':p.id===state.active?'当前项目':'进行中'))
 }))+titleRow(project().name)+note(C.vector(project().goals))+
 flex(main('board','经营大盘'),soft('split','小组认领'),soft('team','人员分工'),soft('tasks','任务进度'),soft('closeProject',project().closed?'重新开启':'项目结项'))+
 hint('所有组、成员与工作进度跟随当前项目切换。商圈、年历和风险提醒覆盖整个城市。'))
actions.selectProject=id=>save('当前项目已切换',s=>{s.active=id},'board')
screens.closeProject=()=>{
 const left=activeTasks().filter(t=>t.status!=='已完成').length
 scoped(project().closed?'重新开启':'项目结项',note(project().closed?'开启后可继续更新目标和进度。':'当前还有 '+left+' 项工作未完成。结项后冻结目标和业绩，未结事项仍可跟进。')+flex(main('toggleProject',project().closed?'确认开启':'确认结项'),soft('report:经营复盘','查看复盘')))
}
actions.toggleProject=()=>save('项目状态已更新',(_,p)=>p.closed=!p.closed,'projects')
actions.newProject=()=>{draftText='';trail=['projects'];view('intake')}
screens.intake=()=>{
 const data=C.parse(draftText)
 modal('承接区域项目',field('上级通知',textArea('source',draftText,30000))+
 flex(soft('example','填入示例'),soft('upload','导入文件'),soft('parse','重新提取'))+
 hint('支持文字、Markdown 和 CSV。本机可读 Word、Excel 首表及 Mac 文字版 PDF。默认周期 30 天，未识别指标默认不设目标，请核对。')+
 formProject(data)+flex(main('plan','预览小组分配'),soft('close','取消')),-1,'本机提取 · 不上传原文')
 $('#source').addEventListener('change',()=>{
   if(val('source')===draftText)return
   draftText=val('source')
   const data=C.parse(draftText)
   const values={category:C.categoryOf(draftText),'project-name':data.name,start:data.start,end:data.end,goal0:data.goals[0],goal1:data.goals[1],goal2:data.goals[2]}
   for(const [id,v] of Object.entries(values))if(!$('#'+id).dataset.manual)$('#'+id).value=v
 })
 $$('.content input, .content select').forEach(el=>el.oninput=()=>el.dataset.manual='1')
 $('#source').placeholder='例如，成都餐饮专项，新签 120 家，新增动销 80 家，核销 GMV 300 万元，周期 30 天。'
}
actions.example=()=>{draftText='成都春季餐饮增长专项，周期 30 天，新增签约 120 家，动销 80 家，核销 GMV 300 万元。';screens.intake()}
actions.parse=()=>{draftText=val('source');screens.intake();showNotice('请核对起止日期和目标')}
let proposal=null
actions.plan=()=>{
 const name=val('project-name'),start=val('start'),end=val('end'),goals=readRow('goal')
 if(!name||!start||!end||end<start||C.gap(end,start)>730||!goals.some(n=>n>0))throw Error('请核对项目名、两年以内的起止日期和至少一项正数目标。')
 if(/sk-[\w-]{8,}/i.test(name))throw Error('请从名称中移除密钥。')
 draftText=val('source')
 proposal=C.project(state,name,start,end,goals)
 proposal.category=val('category')
 trail=['projects','intake']
 view('split:new')
}
function bindTotals(prefix,n,goals){
 function total(){
  const fields=Array.from({length:n},(_,i)=>C.metrics.map((_,j)=>+$('#'+prefix+i+'-'+j).value))
  const lack=goals.map((v,j)=>v-C.sum(fields)[j])
  const el=$('#remainder')
  el.classList.toggle('off',lack.some(Boolean))
  el.textContent=lack.some(Boolean)?lack.map((v,j)=>v?C.metrics[j]+(v>0?'缺 ':'超 ')+fmt(Math.abs(v))+C.units[j]:'').filter(Boolean).join('　'):'三个指标均已分配到位'
 }
 $$('.table-wrap input').forEach(el=>el.oninput=total)
 total()
}
screens.split=(what,auto)=>{
 const fresh=what==='new',p=fresh?proposal:project(), editable=!p.closed
 const values=auto?C.suggest(state,p.goals):p.splits
 const rows=state.teams.map((t,g)=>tr([
  rowName(t.name)+'<small>'+C.peopleFor(state,g).length+' 人 · 上期新签 '+t.history[0]+'</small>',
  ...(editable?fieldsFor('alloc'+g+'-',values[g],t.name):values[g].map(fmt)),
  editable?`<label class="check"><input id="taken${g}" type="checkbox" ${p.confirmed[g]&&!auto?'checked':''}>认领</label>`:chip('已结项')
 ])).join('')
 modal('小组认领',titleRow(p.name,editable?soft('split:'+(fresh?'new':'current')+':auto','重新建议'):'')+hint((p.category||'全行业')+' · '+p.start+' 至 '+p.end)+
  note(C.vector(p.goals))+table(['小组',...labels,'组长确认'],rows)+
  (editable?'<div id="remainder" role="status"></div>':'')+
  hint('建议参考历史表现 50%、当前可用任务容量 30%、商圈线索 20%。经理可以代组确认，也可以留给组长登录认领。改动小组目标后，会按当前角色与容量重算该组个人目标。')+
  (editable?flex(main('saveSplit:'+(fresh?'new':'current'),fresh?'确认发布项目':'保存认领与分配'),soft('close','取消')):soft('board','查看大盘')),-1,'可分别调整三项指标 · 金额单位为元')
 if(editable){
  bindTotals('alloc',state.teams.length,p.goals)
  $$('input[id^=alloc]').forEach(el=>el.addEventListener('input',()=>$('#taken'+el.id.split('-')[0].slice(5)).checked=false))
 }
}
actions.saveSplit=what=>save(what==='new'?'已发布，个人目标已分配':'已保存小组目标',(s,current)=>{
 let p=current
 if(what==='new'){
  p=structuredClone(proposal)
  s.active=p.id;s.projects.unshift(p)
 }
 if(p.closed)throw Error('已结项。')
 s.teams.forEach((_,g)=>{
  const values=readRow('alloc'+g+'-')
  const changed=p.splits[g].some((v,i)=>v!==values[i])
  p.splits[g]=values
  p.confirmed[g]=$('#taken'+g).checked
  if(changed)C.distribute(s,p,g)
 })
},'team')
screens.team=(group='0',mode='goals')=>{
 const g=+group,p=project(),team=state.teams[g],members=C.peopleFor(state,g)
 const editing=!p.closed,inputMode=mode==='actual'
 const cols=members.map((m,i)=>{
   const open=C.pending(state,m.id).length
   const data=(inputMode?p.actual:p.members)[m.id]
   return tr([btn('person:'+m.id,esc(m.name),'text-btn')+'<small>'+esc(m.role)+(account.cloud?(account.bindings[m.id]?' · 已加入':' · 待邀请'):'')+'</small>',
    chip(open+' / '+m.cap,open>=m.cap),...(editing?fieldsFor('quota'+i+'-',data,m.name):data.map(fmt)),btn('memberTasks:'+m.id,'查看','text-btn')])
 }).join('')
 scoped('团队分工',teamTabs(g,'team:')+
   (account.cloud?hint('点击成员姓名生成邀请码。销售在统一登录页选择「凭邀请码加入团队」，已有云端账号可在侧栏点「加入团队」。'):'')+
   titleRow(team.area,chip(p.confirmed[g]?'已认领':'待组长认领',!p.confirmed[g]))+
   note('本组目标　'+C.vector(p.splits[g]))+
   tabs([['team:'+g,'个人目标'],['team:'+g+':actual','实际完成']],'team:'+g+(inputMode?':actual':''))+
   table(['成员','在办 / 容量',...labels,'工作'],cols)+
   (editing&&!inputMode?'<div id="remainder" role="status"></div>':hint('按成员累计实绩汇总，单位为家和元。只录入主责成员的业绩。'))+
   hint('点击姓名调整分工、任务容量或签发邀请码。每个项目单独记账。')+
   flex(editing?main('saveTeam:'+g+':'+mode,inputMode?'保存实绩':'保存个人目标'):'',soft('planFor:'+g,'小组经营计划'),soft('split','小组认领'),soft('task:new:'+members[0].id,'安排任务'),soft('board','查看大盘')))
 if(editing&&!inputMode)bindTotals('quota',members.length,p.splits[g])
}
actions.saveTeam=(g,mode)=>save(mode==='actual'?'实绩已汇总到经营大盘':'个人目标已保存',(s,p)=>{
 if(p.closed)throw Error('已结项。')
 C.peopleFor(s,+g).forEach((m,i)=>{(mode==='actual'?p.actual:p.members)[m.id]=readRow('quota'+i+'-')})
},'team:'+g+':'+mode)
screens.person=id=>{
 const m=person(id)
 scoped('成员档案',field('显示姓名',input('member',m.name,'text','maxlength="20"'))+
  '<div class="cols">'+field('项目分工',m.lead?input('memberRole','组长','text','readonly'):select('memberRole',roles.slice(1).map(v=>[v,v]),m.role))+
  field('同时在办任务容量',input('capacity',m.cap,'number','min="1" max="50"'))+'</div>'+
  note('所在小组　'+state.teams[m.g].name+'。本项目目标　'+C.vector(project().members[id]))+
  hint('姓名与基础分工在本工作区共用。职责调整不会改写已经确认的目标。')+
  flex(main('savePerson:'+id,'保存成员'),soft('memberTasks:'+id,'查看任务'),soft('coach:'+id,'带教建议'))+
  (demo||(!localHost&&!account.cloud)?hint('注册云端经理账号后，可邀请成员跨设备协作。'):
    account.bindings?.[id]?note('已绑定云端账号　'+account.bindings[id]+'。分配给此席位的任务将同步给该账号。'):
    box('<h3>邀请'+(m.lead?'组长':'销售')+'加入团队</h3>'+hint((account.cloud?'可跨设备使用。':'仅本机使用。')+'单次有效，24 小时后过期。新码会替换上次未用的码。请只发给对应成员。')+soft('invite:'+id,'生成邀请码')+'<div id="issued" role="status"></div>')))
}
actions.invite=async id=>{
 const res=await api('invite',{member:id})
 const area=$('#issued')
 if(!area)return
 area.innerHTML='<p class="plain invite-code">'+esc(res.code)+'</p>'+flex(soft('copyCode','复制邀请码'),soft('copyLink','复制邀请说明'))+
  hint('成员加入后，这里会显示绑定的账号。')
 area.dataset.code=res.code
}
async function copyInvite(withSteps){
 const code=$('#issued').dataset.code
 const link=new URL('../login/',location.href).href
 const text=withSteps?'请打开 '+link+' 注册账号，工作角色选择「凭邀请码加入团队」。'+(account.cloud?'已有云端销售账号可在左侧点「加入团队」。':'')+'邀请码 '+code+' ，24 小时内仅可使用一次，请勿转发。':code
 try{await navigator.clipboard.writeText(text);showNotice('已复制')}catch{showNotice('请选中邀请码手动复制')}
}
actions.copyCode=()=>copyInvite(false)
actions.copyLink=()=>copyInvite(true)
actions.savePerson=id=>save('成员分工已更新',s=>{
 const m=s.people.find(x=>x.id===id)
 if(!val('member')||!number('capacity'))throw Error('请填写姓名与任务容量。')
 m.name=val('member');m.cap=number('capacity');m.role=val('memberRole')
 m.strength=[[1,1,1],[2,2,4],[4,2,1],[1,4,3],[1,3,2],[3,1,1]][roles.indexOf(m.role)]
},'team:'+person(id).g)
function taskList(tasks){
 return tasks.length?list([...tasks].sort((a,b)=>(a.status==='已完成')-(b.status==='已完成')||a.day.localeCompare(b.day))
   .map(t=>line('task:'+t.id,t.title,person(t.who).name+' · '+(t.status==='已完成'?t.day:dayLabel(t.day))+' · '+(shop(t.shop)?.name||'组内工作')+(t.feedback?' · '+t.feedback.slice(0,60):''),chip(t.status,t.status==='待协调'||(t.status!=='已完成'&&t.day<C.today()))))):empty('这个视图没有待处理的工作。')
}
screens.memberTasks=id=>modal(person(id).name+'的工作',taskList(state.tasks.filter(t=>t.who===id))+flex(main('task:new:'+id,'安排任务'),soft('coach:'+id,'陪访与带教')),-1,'跨项目 · '+person(id).role)
screens.tasks=(filter='all')=>{
 const rows=activeTasks()
 scoped('工作进度',titleRow(project().name,main('task:new','新建任务'))+
 tabs([['tasks:all','全部'],['tasks:pending','在办'],['tasks:late','待协调'],['tasks:done','已完成']],'tasks:'+filter)+
 taskList(rows.filter(t=>filter==='all'||(filter==='done'?t.status==='已完成':filter==='late'?t.status==='待协调':t.status!=='已完成')))+soft('sync','同步成员反馈'))
}
screens.task=(id,who,shopId)=>{
 if(id==='new'&&project().closed)throw Error('请切换到进行中的项目，或重新开启项目。')
 const t=id==='new'?{who:who||Object.keys(account.bindings||{})[0]||'u00',shop:shopId||'',day:C.today(),status:'待处理',title:'',feedback:'',project:state.active}:state.tasks.find(t=>t.id===id)
 const scope=state.projects.find(p=>p.id===t.project)
 const subset=shopsList().filter(([mid])=>!mid||C.eligible(scope,shop(mid)))
 if(t.shop&&!C.eligible(scope,shop(t.shop)))throw Error('门店不在本项目行业范围内，请先切换项目。')
 modal(id==='new'?'安排任务':'工作跟进',field('具体动作',input('task-title',t.title,'text','maxlength="90"'))+
  '<div class="cols">'+field('负责人',select('owner',membersList(),t.who))+field('截止日',input('due',t.day,'date'))+'</div>'+
  field('关联门店',select('merchant',subset,t.shop))+
  field('进度',statusSelect(t.status))+field('进展和需要协助的事项',textArea('result',t.feedback))+
  '<div id="conflicts" role="status"></div>'+flex(main('saveTask:'+id,'确认保存'),soft('close','取消')),-1,state.projects.find(p=>p.id===t.project)?.name)
 const update=()=>{
  const owner=val('owner'),notes=C.conflicts(state,{...t,who:owner,status:val('status'),shop:val('merchant'),day:val('due')})
  if(account.cloud)notes.unshift(account.bindings[owner]?'保存后同步给账号 '+account.bindings[owner]+'。':'该席位尚未绑定账号。请在「团队分工」邀请成员，加入后即可看到任务。')
  $('#conflicts').textContent=notes.join(' ')
 }
 $$('.content select,#due').forEach(el=>el.onchange=update);update()
}
actions.saveTask=id=>save('任务已保存到工作区',s=>{
 const data={title:val('task-title'),who:val('owner'),day:val('due'),shop:val('merchant'),status:val('status'),feedback:val('result')}
 const related=id==='new'?project():s.projects.find(p=>p.id===s.tasks.find(t=>t.id===id)?.project)
 if(data.shop&&!C.eligible(related,shop(data.shop)))throw Error('请选择本行业门店。')
 if(!data.title||!data.day)throw Error('请填写动作和日期。')
 if(s.tasks.some(t=>t.id!==id&&t.day===data.day&&t.title===data.title&&t.shop===data.shop&&t.status!=='已完成'))throw Error('当天已安排相同工作。')
 if(id==='new')s.tasks.unshift({...data,id:C.uid(),project:s.active})
 else Object.assign(s.tasks.find(t=>t.id===id),data)
},'tasks')
