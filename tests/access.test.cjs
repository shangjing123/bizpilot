const test=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const vm=require('node:vm')
const source=readFileSync(require.resolve('../docs/access.js'),'utf8')
const base='https://demo.invalid/bizpilot/'
function storage(){
 const items=new Map()
 return {items,getItem:k=>items.get(k)??null,setItem:(k,v)=>items.set(k,v),removeItem:k=>items.delete(k)}
}
function browser(localStorage=storage(),sessionStorage=storage(),root=base,fetch=()=>assert.fail('Unexpected network request')){
 const location={href:root+'login/',replace(url){this.href=url}}
 const events={}
 const access=vm.runInNewContext(source+'\nAccess',{
  location,localStorage,sessionStorage,URL,AbortController,setTimeout,clearTimeout,TextEncoder,TextDecoder,atob,btoa,crypto:require('node:crypto').webcrypto,
  navigator:{},document:{currentScript:{src:root+'access.js'}},window:{addEventListener:(name,fn)=>events[name]=fn},fetch
 })
 return {access,location,events,localStorage,sessionStorage}
}
const sample={name:'销售账号',password:'test-only-pwd',role:'sales'}
test('Old sales links pass through the shared login. Only supported parameters survive.',async()=>{
 const {access,location}=browser()
 location.href=base+'app/?view=card&id=M008&next=https://example.org&more=private'
 assert.equal(await access.enter('app'),null)
 assert.equal(location.href,base+'login/?view=card&id=M008')
 access.preview('sales')
 assert.equal(location.href,base+'app/?view=card&id=M008')
 assert.equal((await access.enter('app')).demo,true)
 await access.logout()
 assert.equal(location.href,base+'login/')
 const noUser=await access.enter('login')
 assert.equal(noUser.role,'guest')
 location.href=base+'manager/'
 await access.enter('manager')
 assert.equal(location.href,base+'login/')
 access.preview('manager')
 assert.equal(location.href,base+'manager/')
 assert.equal(await access.enter('app'),null)
 assert.equal(location.href,base+'manager/')
})
test('Pages uses the stored role on login. Sales cannot save a city or open a member seat.',async()=>{
 const {access,location,localStorage,sessionStorage}=browser()
 const rep=await access.api('register',sample)
 access.redirect(rep)
 assert.equal(location.href,base+'app/')
 await assert.rejects(access.api('save',{state:{},rev:0}),/权限/)
 await access.logout()
 assert.equal(sessionStorage.items.size,0)
 await assert.rejects(access.api('login',{...sample,password:'bad-password'}),/密码/)
 await assert.rejects(access.api('register',sample),/已有/)
 assert.equal((await access.api('session')).role,'guest')
 await access.api('login',{...sample,role:'manager'})
 location.href=base+'manager/?work=mine'
 assert.equal(await access.enter('manager'),null)
 assert.equal(location.href,base+'app/')
 assert.equal((await access.enter('app')).role,'sales')
 assert.ok(![...localStorage.items.values(),...sessionStorage.items.values()].join().includes(sample.password))
})
test('City data is encrypted, separate per account, version-checked and restored after login',async()=>{
 const {access,localStorage,sessionStorage}=browser()
 const manager={...sample,name:'经理A',role:'manager'}
 const profile=await access.api('register',manager)
 assert.equal(profile.role,'manager')
 const state={project:'北区跟进'.repeat(8192)}
 const saved=await access.api('save',{rev:0,state})
 assert.equal(saved.rev,1)
 assert.ok(![...localStorage.items.values()].join().includes('北区跟进'))
 const reload=browser(localStorage,sessionStorage)
 assert.equal((await reload.access.enter('manager')).state.project,state.project)
 await assert.rejects(access.api('save',{rev:0,state:{}}),/刷新/)
 await access.logout()
 await assert.rejects(access.api('save',{rev:1,state:{}}),/登录/)
 const other=await access.api('register',{...manager,name:'经理B'})
 assert.equal(other.state,null)
 await access.logout()
 const restored=await access.api('login',{...manager,role:'sales'})
 assert.equal(restored.state.project,state.project)
 assert.equal(restored.role,'manager')
 assert.equal(restored.name,'经理a')
})
test('Loopback uses the server session and limits the member view to an invited seat',async()=>{
 const root='http://127.0.0.1:8765/',log=[]
 const {access,location,sessionStorage}=browser(storage(),storage(),root,async (url,options)=>{
  log.push([url.href,options.method])
  return Response.json({role:'lead',name:'seat',state:{person:{id:'u30'}}})
 })
 const user=await access.api('login',sample)
 access.redirect(user)
 assert.equal(location.href,root+'app/')
 location.href=root+'manager/'
 assert.equal(await access.enter('manager'),null)
 assert.equal(location.href,root+'app/')
 location.href=root+'manager/?work=mine'
 assert.equal((await access.enter('manager')).role,'lead')
 await access.logout()
 assert.equal(sessionStorage.items.size,0)
 assert.deepEqual(log.map(([url])=>url),['login','session','session','logout'].map(a=>root+'api/city/'+a))
 assert.ok(log.every(([,method])=>method==='POST'))
})
test('Restoring a page from browser history revalidates the session',()=>{
 const {location,events}=browser()
 let reloaded=0
 location.reload=()=>reloaded++
 events.pageshow({persisted:false})
 assert.equal(reloaded,0)
 events.pageshow({persisted:true})
 assert.equal(reloaded,1)
})
test('Hosted sign-in connects only after an explicit cloud action. The tab stores a session, not the form.',async()=>{
 const root='https://shangjing123.github.io/bizpilot/', requests=[]
 const {access,sessionStorage,localStorage,location}=browser(storage(),storage(),root,async(url,options)=>{
  assert.equal(options.credentials,'omit')
  assert.equal(options.redirect,'error')
  assert.equal(new URL(url).pathname,'/bizpilot-team')
  const body=JSON.parse(options.body)
  requests.push(body.action)
  if(body.action==='login')return Response.json({token:'test-session',role:'sales',name:'rep'})
  assert.equal(body.token,'test-session')
  if(body.action==='logout')return Response.json({ok:true})
  return Response.json({role:'sales',name:'rep',rev:1})
 })
 assert.equal((await access.api('session')).role,'guest')
 access.preview('manager')
 assert.equal((await access.api('session')).demo,true)
 await access.logout()
 assert.deepEqual(requests,[])
 const rep=await access.api('login',{name:'rep',password:'sample-private-password'})
 assert.equal(rep.cloud,true)
 assert.equal(rep.token,undefined)
 assert.equal(localStorage.items.size,0)
 assert.equal([...sessionStorage.items.values()].join().includes('sample-private-password'),false)
 access.redirect(rep)
 assert.equal(location.href,root+'app/')
 assert.equal((await access.enter('app')).name,'rep')
 await access.logout()
 assert.equal(sessionStorage.items.size,0)
 assert.deepEqual(requests,['login','session','logout'])
})
test('A hosted page can still unlock a legacy browser profile without sending credentials',async()=>{
 const disk=storage()
 await browser(disk).access.api('register',sample)
 const {access}=browser(disk,storage(),'https://shangjing123.github.io/bizpilot/')
 const old=await access.api('legacy',sample)
 assert.equal(old.role,'sales')
 assert.ok(!old.cloud)
 assert.equal((await access.api('session')).name,sample.name)
})
