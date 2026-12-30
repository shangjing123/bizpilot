const {test}=require('node:test'), assert=require('node:assert/strict')
const C=require('../docs/manager/engine.js')
const {stores}=require('../docs/app/overview.json')
const day='2026-12-25',seed=()=>C.seed(day)
test('Sample targets and remaining period are independent of weekly sample turnover',()=>{
 const s=seed(),p=s.projects[0],r=C.progress(s,p,day)
 assert.deepEqual(r.current,[91,61,2292000])
 assert.equal(C.pct(r.current[2],p.goals[2]),'76.4%')
 assert.deepEqual(r.behind,[0])
 assert.equal(r.left,7)
 assert.equal(C.progress(s,p,'2025-01-01').used,0)
 assert.equal(C.progress(s,p,'2027-12-25').left,0)
})
test('Allocation conserves indivisible counts and refuses incomplete assignments',()=>{
 for(const n of [0,1,3,7,14,80,179,50000,979799]){
  const s=seed(),p=C.project(s,'模拟',day,day,[n,3,2*n+3],'test')
  s.projects.push(p)
  C.validate(s)
  assert.deepEqual(C.sum(Object.values(p.members)),p.goals)
  p.splits[0][0]++
  assert.throws(()=>C.validate(s),/认领/)
  p.splits[0][0]--;p.members.u00[0]++
  assert.throws(()=>C.validate(s),/个人/)
 }
 assert.throws(()=>C.split(50,[0,0]),/可用/)
})
test('Document intake recognizes amounts, dates, zero and unmentioned fields',()=>{
 const p=C.parse('成都餐饮专项，新增签约 120 家，动销80家，核销 GMV 300 万元，执行周期30天',day)
 assert.deepEqual(p.goals,[120,80,3000000])
 assert.equal(p.end,'2027-01-23')
 assert.deepEqual(C.parse('新签 12 家，核销金额 32,700 元',day).goals,[12,0,32700])
 const range=C.parse('项目 2026年12月25日到2027年1月15日',day)
 assert.deepEqual([range.start,range.end],[day,'2027-01-15'])
})
test('Territories cover each shop exactly once and keep missing data unknown',()=>{
 const s=seed(),z=C.zones(s,stores,'sales')
 assert.equal(z.length,17)
 assert.deepEqual(z.flatMap(a=>a.ids).sort(),stores.map(m=>m.id).sort())
 assert.equal(z.reduce((n,a)=>n+a.known,0),11)
 assert.ok(z.some(a=>a.score===null&&a.gmv===null))
 assert.equal(z.find(a=>a.name==='春熙路').shops.length,4)
})
test('Recurring event acknowledgement is scoped to a single year, leap dates have a safe fallback',()=>{
 const s=seed(),event=C.calendar(s,day).find(e=>e.due&&e.annual)
 s.ack[event.key]=true
 assert.equal(C.calendar(s,day).find(e=>e.key===event.key).due,false)
 const next=C.calendar(s,'2027-12-25').find(e=>e.id===event.id&&e.due)
 assert.ok(next)
 s.events=[{day:'2024-02-29',annual:true,id:'leap',lead:7}]
 assert.equal(C.calendar(s,'2027-02-24')[0].day,'2027-02-28')
 assert.ok(C.milestones(day,30).some(m=>m.day==='2027-01-24'))
})
test('Manager routes, workload checks, projections and scenario changes',()=>{
 const s=seed()
 for(const [q,r] of [['春熙路怎么分配','map:z0'],['明天优先做什么','today'],['成都专项项目 目标新签40家','intake'],['检查到期节点','calendar'],['开晨会','report:晨会'],['查 M014','shop:M014'],['M9876','missing'],['能完成吗','forecast']]){
   assert.equal(C.intent(q,s,stores),r)
 }
 const t={...s.tasks[0],id:'other',who:'u00'}
 assert.ok(C.conflicts(s,t).some(v=>v.includes('重复')))
 const proposals=C.forecast([23,46,230000],23,7)
 assert.deepEqual(proposals[1],[30,60,300000])
 assert.deepEqual(C.forecast([0,0,0],0,30)[0],[null,null,null])
})


test('Group action suggestions stay within project, territory and team and skip existing work',()=>{
 const fs=require('node:fs'),vm=require('node:vm')
 const s=C.seed()
 const p=s.projects[0]
 const scope={state:s,C,stores,project:()=>p,act:g=>C.actual(s,p,g),person:id=>s.people.find(x=>x.id===id),screens:{},actions:{}}
 vm.createContext(scope)
 vm.runInContext(fs.readFileSync(require.resolve('../docs/manager/briefs.js'),'utf8'),scope)
 assert.equal(scope.localRoute('锦江一组的核心商圈在哪，未来两个月有哪些老商家要回访，组员怎么分工？'),'planFor:0:')
 const plan=scope.groupPlan(0)
 assert.equal(plan.focus.name,'春熙路')
 assert.ok(plan.plan.length)
 assert.ok(plan.plan.every(t=>C.eligible(p,stores.find(m=>m.id===t.shop))))
 assert.ok(plan.plan.every(t=>!s.tasks.some(row=>row.shop===t.shop)))
 assert.ok(plan.plan.every(t=>scope.person(t.who).g===0))
 assert.equal(scope.groupPlan(0,'z0').plan.length,0)
 assert.ok(s.tasks.every(t=>C.eligible(p,stores.find(m=>m.id===t.shop))))
 assert.deepEqual(['餐饮','丽人','休闲娱乐','全行业'].map(x=>C.categoryOf(x)),C.categories.slice(1).concat('全行业'))
})
