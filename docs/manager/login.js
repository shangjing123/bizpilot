'use strict'
const loginMark=`<div class="wordmark"><img src="../app/logo.svg" alt="" width="36" height="36">商拓副驾<span>团队任务</span></div>`
actions.logout=Access.logout
screens.about=()=>modal('数据与账号',box(`<h3>${demo?'体验账号':esc(account.name)} · 城市经理人</h3><p>${demo?'变更只保存在这个浏览器的体验区。退出不清空演示记录。':localHost?'独立本机工作区。组长、销售可使用你签发的单次邀请码加入。':account.cloud?'云端工作区。每 25 秒检查团队进度，切回页面也会同步。点击「团队分工」中的姓名邀请成员。':'旧版浏览器工作区。进度只保存在当前设备。'}</p>`)+
 note('成都的 24 家仿真门店中，11 家有周报，9 家连续两周有记录。商圈示意位置、待开发线索、团队、项目实绩与年历为独立模拟数据，不能作为真实考核依据。')+
 hint('日期按北京时间计算。日历在打开工作台或切回页面时更新。导入的文件在本机读取。选用大模型时仅发送问题、上轮简短对话和你选中的汇总。')+
 (Access.cloud&&!account.cloud&&!demo?box('<h3>迁移旧项目</h3>'+hint('用新账号复制当前工作区，原件仍保留在此浏览器。')+soft('migrate','复制到云端')):'')+
 flex(main('logout','退出登录'),soft('connection','个人 API'),demo?soft('resetPrompt','重置仿真数据'):soft('team',localHost?'分配团队账号':'团队分工')))
screens.migrate=()=>modal('复制到云端',
 note('创建独立的云端经理账号，并上传当前项目、团队、商圈、日历和任务。请确认资料适合上传。旧密码、聊天和 API Key 不会复制。')+
 field('新云端账号',input('newName',account.name,'text','autocomplete="username" maxlength="32"'))+
 field('设置新密码',input('newPwd','','password','autocomplete="new-password" placeholder="请使用独立的测试密码，至少 8 位"'))+
 flex(main('copyWorkspace','创建账号并上传工作区'),soft('close','取消')))
actions.copyWorkspace=async()=>{
 if(!Access.cloud||account.cloud||demo||localHost||account.role!=='manager')return
 await Access.api('register',{name:val('newName'),password:$('#newPwd').value,role:'manager',initial:state})
 location.reload()
}
screens.resetPrompt=()=>modal('重置体验区',hint('将清除本浏览器的演示改动，正式账号不受影响。')+flex(main('resetDemo','确认重置'),soft('back','保留数据')))
actions.resetDemo=()=>{if(demo){localStorage.removeItem(storageName);location.reload()}}
async function start(result){
 account=result
 demo=!!result.demo
 if(!stores.length)stores=(await (await fetch('../app/overview.json')).json()).stores
 if(['lead','sales'].includes(account.role)){
  document.title='团队任务 · 商拓副驾'
  return memberHome()
 }
 state=demo?JSON.parse(localStorage.getItem(storageName)||'null'):result.state
 if(!state){
  state=C.seed()
  if(account.cloud){
   state.tasks=[];state.log=[]
   for(const p of state.projects){
    p.confirmed.fill(false)
    for(const id of Object.keys(p.actual))p.actual[id]=[0,0,0]
   }
  }
  if(!demo)account=await api('save',{state,rev:result.rev})
 }
 home()
 if(new URLSearchParams(location.search).get('view')==='connection')go('connection')
}
function memberHome(){
 const data=account.state,m=data.person, lead=account.role==='lead'
 root.innerHTML=`<main class="district-page"><div class="member">
 ${loginMark}
 ${account.cloud?hint('云端团队 · 每 25 秒自动检查更新，点击任务填写进度和反馈。'):''}
 ${titleRow(m.name+' · '+m.role,soft('logout','退出登录'))}
 ${data.projects.map(p=>box(`<h3>${esc(p.name)}</h3><p>${lead?'本组':'我的'}目标　${C.vector(p.targets)}</p>${hint('截止 '+p.end)}${lead&&!p.confirmed&&!p.closed?main('claim:'+p.id,'确认认领本组目标'):''}`)).join('')}
 ${titleRow(lead?'组内进度':'我的任务',soft('sync','刷新'))}
 ${data.tasks.length?list(data.tasks.map(t=>line('memberTask:'+t.id,t.title,data.people[t.who]+' · '+t.day+' · '+(data.projects.find(p=>p.id===t.project)?.name||'')+(t.feedback?' · '+t.feedback.slice(0,60):''),chip(t.status)))):empty('还没有分配任务')}
 <a href="../app/" class="soft">进入销售工作台</a></div></main>`
}
screens.memberTask=id=>{
 const d=account.state,t=d.tasks.find(t=>t.id===id)
 modal(t.title,hint(t.day+' · '+(shop(t.shop)?.name||'组内事项'))+(t.who===d.person.id?
   field('状态',statusSelect(t.status))+field('进展与需要协助的事项',textArea('reply',t.feedback))+flex(main('respond:'+t.id,'提交反馈')):note(t.feedback||'等待负责人反馈。')),-1,d.people[t.who])
}
async function respond(type,id){
 account=await api(type,{rev:account.rev,id,...(type==='respond'?{feedback:val('reply'),status:val('status'),before:account.state.tasks.find(t=>t.id===id)}:{})})
 dlg.close();memberHome();showNotice(type==='claim'?'本组已认领':'反馈已提交')
}
actions.respond=id=>respond('respond',id)
actions.claim=id=>respond('claim',id)
let queuedUpdate=null
function applyUpdate(fresh){
 if(fresh.rev<=account.rev)return
 const viewing=dlg.open&&['tasks','today','board','memberTasks','person','team','task','memberTask'].includes(routeNow.split(':')[0])
 if(busy||(dlg.open&&(!viewing||dirty||$('#issued')?.dataset.code))){
  if(queuedUpdate?.rev!==fresh.rev)showNotice('团队有新进度，关闭当前窗口后同步。')
  queuedUpdate=fresh
  return
 }
 account=fresh;queuedUpdate=null
 if(account.role==='manager'){
  state=account.state
  refresh()
 }else memberHome()
 if(viewing){
  if(['task','memberTask'].includes(routeNow.split(':')[0])&&!account.state.tasks.some(t=>t.id===routeNow.split(':')[1]))dlg.close()
  else view(routeNow)
 }
 showNotice('团队进度已同步')
}
let dirty=false
dlg.addEventListener('input',()=>{dirty=true})
dlg.addEventListener('close',()=>{
 dirty=false
 if(queuedUpdate)setTimeout(()=>applyUpdate(queuedUpdate||account),0)
})
actions.sync=async()=>{
 if(!account.cloud)return location.reload()
 const fresh=await api('session')
 if(fresh.role==='guest')return location.reload()
 if(fresh.rev===account.rev)return showNotice('当前已是最新进度')
 setTimeout(()=>applyUpdate(fresh),0)
}
document.addEventListener('visibilitychange',async()=>{
 if(document.hidden||!account||account.cloud)return
 try{
  if(!demo){
   const fresh=await api('session')
   if(fresh.name!==account.name||fresh.role!==account.role)return location.reload()
   if(fresh.rev!==account.rev){
    if(dlg.open)return showNotice('有成员更新了数据，请刷新后再操作。')
    account=fresh
    if(fresh.role!=='manager')return memberHome()
    state=fresh.state
   }
  }
  if(desk)refresh()
 }catch(e){showNotice(e.message)}
})
Access.enter('manager').then(async person=>{
 if(!person)return
 await start(person)
 Access.watch(()=>account,applyUpdate,showNotice)
}).catch(Access.failure)
