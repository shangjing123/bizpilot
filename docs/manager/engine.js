'use strict'
// Pure planning functions. Money is in whole yuan and dates are business days in China.
const City = (() => {
 const today = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date())
 const plus = (d,n) => new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10)
 const gap = (a,b) => Math.round((Date.parse(a)-Date.parse(b))/86400000)
 const uid = () => crypto.randomUUID()
 const metrics = ['新签','动销','核销金额']
 const units = ['家','家','元']
 const total = values => values.reduce((sum,v)=>sum+v,0)
 const sum = rows => metrics.map((_,i)=>total(rows.map(r=>r[i])))
 const pct = (n,d) => d?Math.round(n/d*1000)/10+'%':'未设目标'
 const amount = n => n.toLocaleString('zh-CN',{maximumFractionDigits:2})
 const vector = row => row.map((n,i)=>metrics[i]+' '+amount(n)+units[i]).join('　')
 const blank = () => [0,0,0]
 // Largest remainder preserves each target exactly, even for a one-store goal.
 function split(n,weights) {
   if(!Number.isSafeInteger(n)||n<0||!weights.length||weights.some(x=>!Number.isFinite(x)||x<0))throw Error('请填写有效的分配数量。')
   const s=total(weights)
   if(!s&&n)throw Error('当前没有可用成员，请先检查容量。')
   const exact=weights.map(w=>s?n*w/s:0), out=exact.map(Math.floor)
   const order=out.map((_,i)=>i).sort((a,b)=>(exact[b]-out[b])-(exact[a]-out[a]))
   const spare=n-total(out)
   for(let i=0;i<spare;i++)out[order[i]]++
   return out
 }
 const rowsOf = (goals, weights) => {
   const values=goals.map((n,i)=>split(n,weights.map(a=>a[i])))
   return weights.map((_,i)=>values.map(v=>v[i]))
 }
 const peopleFor = (s,g) => s.people.filter(p=>p.g===g)
 const pending = (s,id) => s.tasks.filter(t=>t.who===id&&t.status!=='已完成')
 const capacity = (s,p) => Math.max(0,p.cap-pending(s,p.id).length)
 function suggest(s,goals){
   const ability=s.teams.map((t,g)=>[...t.history,total(peopleFor(s,g).map(p=>capacity(s,p))), total(s.zones.filter(z=>z.g===g).map(z=>z.leads))])
   const part=(v,i)=>v[i]/(total(ability.map(row=>row[i]))||1)
   return rowsOf(goals,ability.map(v=>metrics.map((_,j)=>v[3]?part(v,j)*.5+part(v,3)*.3+part(v,4)*.2:0)))
 }
 function distribute(s,project,g) {
   const people=peopleFor(s,g)
   const weights=people.map(p=>p.strength.map(x=>capacity(s,p)*x))
   const rows=rowsOf(project.splits[g],weights)
   people.forEach((p,i)=>{project.members[p.id]=rows[i]})
 }
 const categories=['全行业','餐饮','丽人','休闲娱乐']
 function categoryOf(text){
   const matches=[/餐饮|火锅|烘焙|小吃|自助餐/,/丽人|美甲|美发|美容/,/休闲娱乐|足浴|洗浴|棋牌|KTV|汤泉/i].map(r=>r.test(text))
   return matches.filter(Boolean).length===1?categories[matches.indexOf(true)+1]:'全行业'
 }
 const eligible=(p,m)=>!!m&&(!p.category||p.category==='全行业'||m.category===p.category)
 function project(s,name,start,end,goals,id=uid()){
   const p={id,name,start,end,goals,category:categoryOf(name),closed:false,confirmed:s.teams.map(()=>false),
     splits:suggest(s,goals),members:{},actual:Object.fromEntries(s.people.map(p=>[p.id,blank()]))}
   s.teams.forEach((_,g)=>distribute(s,p,g))
   return p
 }
 function validate(s){
   const match=(target,rows)=>target.every((v,i)=>Number.isSafeInteger(v)&&v>=0&&sum(rows)[i]===v&&rows.every(r=>Number.isSafeInteger(r[i])&&r[i]>=0))
   for(const p of s.projects){
     if(!p.name.trim()||!p.start||!p.end||p.start>p.end||!p.goals.some(n=>n>0))throw Error('请填写项目名称、有效日期和至少一个目标。')
     if(!match(p.goals,p.splits))throw Error('分组认领合计须和城市目标一致。')
     s.teams.forEach((t,g)=>{
       if(!match(p.splits[g],peopleFor(s,g).map(m=>p.members[m.id])))throw Error(t.name+'的个人目标之和必须等于本组认领量。')
     })
     if(s.people.some(m=>p.actual[m.id].some(n=>!Number.isSafeInteger(n)||n<0)))throw Error('实绩必须是非负整数。')
   }
   for(const task of s.tasks){
     if(!task.title.trim()||!task.day||!s.people.some(p=>p.id===task.who))throw Error('请填写有效任务、负责人和日期。')
   }
   return s
 }
 const actual=(s,p,g)=>sum(s.people.filter(m=>g==null||m.g===g).map(m=>p.actual[m.id]))
 function progress(s,p,date=today()){
   const days=gap(p.end,p.start)+1, used=Math.max(0,Math.min(days,gap(date,p.start)+1))
   const current=actual(s,p), left=days-used
   const index=p.goals[2]?2:p.goals.findIndex(n=>n>0)
   return {current,index,days,used,left,behind:s.teams.map((_,g)=>g).filter(g=>
    p.splits[g][index] && actual(s,p,g)[index]*days<p.splits[g][index]*used)}
 }
 function forecast(current,used,left,adjust=100){
   return [0.8,1,1.2].map(f=>current.map(n=>used?Math.round(n+n/used*left*f*adjust/100):null))
 }
 const sameStore=(a,b)=>a.shop&&a.shop===b.shop
 function conflicts(s,task){
   const open=s.tasks.filter(x=>x.id!==task.id&&x.status!=='已完成')
   const who=s.people.find(p=>p.id===task.who),alerts=[]
   if(task.status==='已完成')return []
   if(open.some(t=>sameStore(t,task)&&t.project===task.project&&t.who!==task.who))alerts.push('这家店已有其他负责人，请确认没有重复跟进。')
   if(open.some(t=>t.day===task.day&&t.who===task.who))alerts.push(who.name+' 当天已有其他安排。')
   if(open.filter(t=>t.who===task.who).length>=who.cap)alerts.push(who.name+' 的在办任务已满。')
   if(s.projects.some(p=>p.id===task.project&&(task.day<p.start||task.day>p.end)))alerts.push('任务日期超出项目周期。')
   return alerts
 }
 // Only managers confirm territory changes. Labels reflect business areas, not official boundaries.
 const zoneSeed = [
  ['春熙路',0,57,42,23,'太古里 · IFS',1,4,9,13],['锦江万达',0,82,61,8,'万达广场',14],['九眼桥',0,69,54,14,'滨江街区',15,22],
  ['建设路',1,68,20,14,'建设巷',2,12],['万象城',1,85,39,17,'双庆路',3,16],['二仙桥',1,87,11,6,'东郊片区',24],
  ['玉林',2,41,64,8,'玉林西路',19],['武侯祠',2,33,48,7,'武侯祠街区',18],['双楠',2,17,57,12,'双楠街区',17],
  ['桐梓林',2,44,77,12,'桐梓林街区',6,20],['科华北路',2,60,68,9,'科华街区',8],
  ['金融城',3,55,89,19,'交子大道',5],['高新南',3,73,83,13,'高新区商圈',10],
  ['茶店子',3,25,22,10,'茶店子街区',21],['交大',3,45,21,8,'交大片区',7],['光华村',3,13,37,7,'光华村街区',23],['犀浦',3,10,9,7,'大学城',11]
 ]
 function zones(s,stores,mode='growth'){
   const rows=s.zones.map(z=>{
     const shops=stores.filter(m=>z.ids.includes(m.id))
     const known=shops.filter(m=>m.weeks.some(w=>w.week==='2026-W50'))
     const gmv=known.length?total(known.map(m=>m.weeks.find(w=>w.week==='2026-W50').gmv)):null
     const stuck=shops.filter(m=>m.stage==='入驻审核'||m.stage==='套餐上架'||/驳回|下架/.test(m.audit_status)).length
     return {...z,shops,known:known.length,gmv,stuck}
   })
   const max=k=>Math.max(1,...rows.map(z=>z[k]??0))
   const cash=max('gmv'),leads=max('leads'),count=Math.max(...rows.map(r=>r.shops.length))
   for(const z of rows){
     const coverage=z.shops.length/count
     z.score=mode==='sales'?(z.gmv===null?null:Math.round(100*(.8*z.gmv/cash+.2*coverage))):
      mode==='risk'?z.stuck:Math.round(100*(.65*z.leads/leads+.35*coverage))
   }
   return rows.sort((a,b)=>(b.score??-1)-(a.score??-1))
 }
 function occurrence(event,year){
   const d=event.day
   if(!event.annual)return d
   const out=year+d.slice(4)
   return plus(out,0)===out?out:year+'-02-28'
 }
 function calendar(s,date=today(),horizon=365){
   const year=+date.slice(0,4),result=[]
   for(const e of s.events){
     for(const y of e.annual?[year-1,year,year+1]:[+e.day.slice(0,4)]){
       const day=occurrence(e,y), days=gap(day,date)
       if(days>horizon||days< -30||e.annual&&day<e.day)continue
       const key=e.id+'@'+day
       const remind=plus(day,-e.lead), ack=!!s.ack[key]
       result.push({...e,day,key,days,remind,ack,due:days>=0&&!ack&&days<=e.lead})
     }
   }
   return result.sort((a,b)=>a.day.localeCompare(b.day))
 }
 function milestones(day,lead){
   return [...new Set([lead,30,15,7,0,-7,-30].filter(n=>n<=lead))].map(n=>({
     day:plus(day,-n),label:n>30?'回顾往年方案，确认合作意向':n>15?'确认预算、门店与主推商品':n>7?'核对商品上架和预约库存':n>0?'排查未完成事项':n===0?'跟进活动和现场履约':n===-7?'复核核销与退款':'复盘收益，记录明年建议'
   }))
 }
 function parse(text,base=today()){
   const raw=text.normalize('NFKC').replace(/(\d),(?=\d{3}(?:\D|$))/g,'$1')
   const dates=Array.from(raw.matchAll(/(?:(20\d\d)[年./-])?(\d{1,2})[月./-](\d{1,2})(?:日|号)?/g),m=>
     [m[1]||base.slice(0,4),m[2].padStart(2,'0'),m[3].padStart(2,'0')].join('-'))
     .filter(x=>Number.isFinite(Date.parse(x))&&plus(x,0)===x)
   const start=dates[0]||base
   let end=dates[1]||plus(start,+(raw.match(/(\d{1,3})\s*天/)?.[1]||30)-1)
   if(end<start&&!raw.includes(end.slice(0,4)))end=occurrence({day:end,annual:true},+start.slice(0,4)+1)
   function num(re){
     const m=raw.match(re)
     return m?Math.round(+m[1]*(m[2]==='万'?10000:1)):0
   }
   const goals=[num(/(?:新签|签约|新增商户)[^\d，。\n]{0,8}(\d+(?:\.\d+)?)\s*(万)?/i),num(/动销[^\d，。\n]{0,8}(\d+(?:\.\d+)?)\s*(万)?/i),num(/(?:核销(?:金额|GMV)?|GMV)[^\d，。\n]{0,10}(\d+(?:\.\d+)?)\s*(万)?/i)]
   const name=raw.split(/[\n。:，,]|新签|签约|动销|核销|GMV/i)[0].replace(/^(?:请|帮我|新建|发布|接收|创建|项目名称|项目通知|认领|一个|拆解|\s)+/,'').slice(0,44).trim()
   return {name:name||'成都区域专项',goals,start,end}
 }
 function intent(text,s,stores){
   const q=text.trim(), id=q.toUpperCase().match(/M\d{3,}/)?.[0]
   if(/(新签|动销|签约|核销金额|GMV).{0,8}\d/i.test(q)&&/项目|专项|下发|认领|目标|计划|新建|拆[分解]/.test(q))return 'intake'
   if(/晨会|早会|早报|晨报/.test(q))return 'report:晨会'
   if(/复盘|报告|汇报|周报|日报|月报|总结|周会|结项/.test(q))return 'report:经营复盘'
   if(/模拟|如果|预测|能.*完成|月底|预计|达标/.test(q))return 'forecast'
   if(/年历|日历|周期|提醒|节点|周年|店庆|节日|到期|活动安排/.test(q))return 'calendar'
   if(/风险|预警|异常|落后|逾期|协调|卡点/.test(q))return 'alerts'
   if(id)return stores.some(m=>m.id===id)?'shop:'+id:'missing'
   const m=stores.find(m=>q.includes(m.name.split('（')[0]))
   if(m)return 'shop:'+m.id
   const z=s.zones.find(z=>q.includes(z.name)||q.includes(z.landmark))
   if(/商圈|地图|片区|核心区|哪.*区域|重点开发|街区/.test(q)||z)return 'map:'+(z?.id||'')
   if(/带教|培养|陪访|新人|一对一/.test(q))return 'coach'
   if(/漏斗|转化|阶段|上架/.test(q))return 'funnel'
   if(/分工|分配|组员|人手|负荷|安排谁|排班|团队|成员|负责/.test(q))return 'team'
   if(/认领|拆[分解]|分组|下发/.test(q))return 'split'
   if(/大盘|进度|业绩|核销|目标|缺口|动销|新签|GMV/i.test(q))return 'board'
   if(/项目|专项/.test(q))return 'projects'
   if(/任务|跟进|待办/.test(q))return 'tasks'
   if(/今天|今日|明天|优先|安排|先做|决策|你好/.test(q))return 'today'
   return 'tools'
 }

 function seed(date=today()){
   const teams=[['锦江一组','锦江片区',32,20,910000],['成华二组','成华片区',24,17,680000],['武侯三组','武侯片区',25,16,740000],['高新四组','高新与西区',20,14,620000]]
     .map(([name,area,...history])=>({name,area,history}))
   const people=['沈清 周宁 孙若溪 陈屿 梁言 张可','方圆 吴悠 陆一 陶然 杨柳','叶菲 何川 韩星 高蕾 蒋南','李禾 林初 金海 秦晓']
     .flatMap((names,g)=>names.split(' ').map((name,i)=>({
       id:'u'+g+i,g,name,lead:!i,cap:[4,6,5,5,4,4][i],
       role:['组长','品牌谈判','增量开拓','存量激活','商品协调','商圈走访'][i],
       strength:[[1,1,1],[2,2,4],[4,2,1],[1,4,3],[1,3,2],[3,1,1]][i]
     })))
   const zones=zoneSeed.map(([name,g,x,y,leads,landmark,...ids],i)=>({name,g,x,y,leads,landmark,id:'z'+i,ids:ids.map(n=>'M'+String(n).padStart(3,'0'))}))
   const s={version:1,teams,people,zones,projects:[],tasks:[],events:[],ack:{},log:[],active:'winter',created:date}
   const p=project(s,'成都餐饮增长专项',plus(date,-22),plus(date,7),[120,80,3000000],s.active)
   p.splits=[[38,25,900000],[28,19,690000],[30,20,780000],[24,16,630000]]
   p.confirmed=[true,true,true,false]
   const progress=[[28,17,612000],[22,15,549000],[24,16,623000],[17,13,508000]]
   s.teams.forEach((_,g)=>{
     distribute(s,p,g)
     const list=peopleFor(s,g), rows=rowsOf(progress[g],list.map(m=>p.members[m.id]))
     list.forEach((m,i)=>p.actual[m.id]=rows[i])
   })
   s.projects.push(p)
   s.tasks=[
    ['核对工作日午市试卖的成本边界','u31','M010',0,'待协调','商家希望先明确扣点后实收，请经理协助核价。'],
    ['复查预约容量与退款原因','u03','M015',-1,'跟进中','等待店长确认周末可约时段。'],
    ['跟进入驻审核，准备套餐文案','u02','M004',0,'待处理',''],
    ['确认老客复购需求及组合毛利','u01','M013',2,'待处理',''],
    ['核实双人餐预约及核销流程','u23','M008',1,'跟进中','已约店长明日回访。'],
    ['完成万象城餐饮商户走访','u12','M003',-1,'已完成','已补充店内主推套餐。']
   ].map(([title,who,shop,n,status,feedback],i)=>({id:'t'+i,title,who,shop,day:plus(date,n),status,feedback,project:p.id}))
   s.events=[
    ['年度合作回访','商家','M013','u01',7,30,'上次沟通关注组合毛利。带上往年核销明细，先确认本次预算。'],
    ['午市套餐换季','商家','M010','u31',15,30,'核实工作日接待能力及原料成本。'],
    ['锦江餐饮主题周','项目','','u00',3,7,'优先检查报名门店和资质。'],
    ['汤泉会员日','商家','M014','u03',44,30,'复查预约容量，确认退款规则。'],
    ['亲子体验季','行业','','u10',76,45,'对齐商家假期营业时间。'],
    ['城市消费季','城市','','u20',120,60,'收集各组报名意向。'],
    ['周年庆','商家','M003','u12',183,45,'复查去年优惠商品。'],
    ['秋季新品试吃','行业','','u02',242,30,'核算组合毛利。'],
    ['商家合作续约','商家','M008','u23',290,60,'复核年度合作条款。']
   ].map(([title,kind,shop,who,n,lead,notes],i)=>({id:'e'+i,title,kind,shop,who,day:plus(date,n),annual:kind!=='项目',lead,notes}))
   return validate(s)
 }
 return {categories,categoryOf,eligible,today,plus,gap,uid,metrics,units,total,sum,pct,amount,vector,blank,split,peopleFor,pending,capacity,suggest,project,distribute,validate,actual,progress,forecast,conflicts,zones,calendar,milestones,parse,intent,seed}
})()
if(typeof module!=='undefined')module.exports=City
