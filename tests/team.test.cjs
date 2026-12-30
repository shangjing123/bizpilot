const {test}=require('node:test')
const assert=require('node:assert/strict')
const City=require('../docs/manager/engine')
const {snapshot,checkState,dispatch}=require('../cloud/bizpilot-team')
const token='a'.repeat(43)
function fixture(){
 const state=City.seed()
 state.tasks=['u01','u02','u31'].map((who,i)=>({...state.tasks[0],id:'t'+i,who}))
 return {kind:'member',name:'test',seat:'u01',state,rev:2,bindings:{u01:'sample'}}
}
function repository(account){
 return async data=>{
  if(data.op==='session')return structuredClone(account)
  assert.equal(data.op,'write')
  assert.equal(data.rev,account.rev)
  assert.equal(data.expected,account.kind)
  account.state=data.state
  account.rev++
  return structuredClone(account)
 }
}
test('Cloud seats only see their own or their group’s subset, never manager data',()=>{
 const account=fixture()
 const individual=snapshot(account)
 assert.deepEqual(individual.state.tasks.map(t=>t.id),['t0'])
 assert.equal(individual.role,'sales')
 assert.equal(individual.bindings,undefined)
 assert.equal(individual.state.zones,undefined)
 const lead=snapshot({...account,seat:'u00'})
 assert.deepEqual(lead.state.tasks.map(t=>t.id),['t0','t1'])
 assert.equal(lead.role,'lead')
 assert.equal(lead.state.people.u31,undefined)
})
test('Only managers can replace a workspace. A member can change only their own task status and feedback.',async()=>{
 const acc=fixture(),db=repository(acc)
 const form={rev:2,id:'t0',status:'已完成',feedback:'到店',title:'x',who:'u02'}
 await assert.rejects(dispatch('save',{rev:2,state:acc.state},token,db),/forbidden/)
 await assert.rejects(dispatch('respond',{...form,id:'t1'},token,db),/forbidden/)
 await assert.rejects(dispatch('claim',{id:acc.state.active,rev:2},token,db),/forbidden/)
 const changed=await dispatch('respond',form,token,db)
 assert.equal(changed.state.tasks[0].who,'u01')
 assert.notEqual(changed.state.tasks[0].title,'x')
 assert.equal(changed.state.tasks[0].feedback,'到店')
 assert.equal(changed.rev,3)
 await assert.rejects(dispatch('session',{},'',db),/expired/)
})
test('Feedback can follow unrelated updates but cannot overwrite a concurrent edit to the same task',async()=>{
 const acc=fixture(),db=repository(acc)
 const before=structuredClone(acc.state.tasks[0])
 const data={id:'t0',rev:1,before,status:'已完成',feedback:'已到店'}
 await dispatch('respond',data,token,db)
 await assert.rejects(dispatch('respond',{...data,feedback:'旧反馈'},token,db),/conflict/)
 assert.equal(acc.state.tasks[0].feedback,'已到店')
})
test('Legacy migration checks the seat layout, owners and request size',()=>{
 const {state}=fixture()
 checkState(state)
 const invalid=structuredClone(state)
 invalid.people[2].lead=true
 assert.throws(()=>checkState(invalid),/bad/)
 state.tasks[0].who='u34'
 assert.throws(()=>checkState(state),/bad/)
 state.tasks[0].who='u05'
 checkState(state)
 state.artifact='x'.repeat(600001)
 assert.throws(()=>checkState(state),/size/)
})
test('Password verification and token hashing happen in the function, never in the database client',async()=>{
 let user
 const db=async data=>{
  assert.ok(!('password' in data))
  if(data.op==='lookup')return {salt:user.salt,verifier:user.verifier}
  if(data.op==='register')user=data
  if(data.op==='login')assert.equal(data.verifier,user.verifier)
  return {name:user.name,kind:user.kind,rev:0}
 }
 const form={name:'QA_Test',role:'sales',password:'example-only-password'}
 const first=await dispatch('register',form,null,db)
 const next=await dispatch('login',{...form,role:'manager'},null,db)
 assert.equal(next.role,'sales')
 assert.notEqual(first.token,next.token)
 assert.notEqual(user.sid,first.token)
 assert.notEqual(user.verifier,form.password)
 await assert.rejects(dispatch('login',{...form,password:'wrong-example'},null,db),/credentials/)
})
test('Actual manager forms render store lists, default to the bound seat and submit a complete task',async()=>{
 const vm=require('node:vm'),fs=require('node:fs')
 const stores=require('../docs/app/overview.json').stores
 const elements={}
 const document={
  head:{insertAdjacentHTML(){}},addEventListener(){},querySelectorAll:()=>[],
  querySelector:selector=>elements[selector]??={value:'',addEventListener(){},showModal(){},contains(){return false}}
 }
 const text=['workspace','projects','territory'].map(name=>
  fs.readFileSync(require.resolve('../docs/manager/'+name+'.js'),'utf8')).join('\n')
 const ui=vm.runInNewContext(text+`
 let dirty=false
 stores=fixtureStores
 state=C.seed()
 state.tasks=[]
 account={cloud:true,name:'manager',bindings:{u01:'rep'},rev:1}
 refresh=()=>{}
 showNotice=()=>{}
 ;({screens,actions,dlg})`,
 {City,document,District:{style:''},fixtureStores:stores,structuredClone,I:{},icon:()=>'',Access:{local:false,
   api:async(action,body)=>{
    assert.equal(action,'save')
    assert.equal(body.state.tasks[0].who,'u01')
    assert.equal(body.state.tasks[0].title,'现场回访')
    checkState(body.state)
    return {name:'manager',cloud:true,bindings:{u01:'rep'},state:body.state,rev:2}
   }}})
 for(const [id,v] of Object.entries({owner:'u01',status:'待处理',due:City.today(),'task-title':'现场回访',merchant:'',result:''})){
  document.querySelector('#'+id).value=v
 }
 ui.screens.task('new')
 assert.match(ui.dlg.innerHTML,/value="u01" selected/)
 assert.match(ui.dlg.innerHTML,/不关联单店/)
 assert.match(elements['#conflicts'].textContent,/同步给账号 rep/)
 await ui.actions.saveTask('new')
 assert.match(ui.dlg.innerHTML,/现场回访/)
 ui.screens.editEvent('new')
 assert.match(ui.dlg.innerHTML,/关联门店/)
})
