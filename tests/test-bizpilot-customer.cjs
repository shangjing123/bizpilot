// Local worker contract tests only. All HTTP responses are fabricated.
const {test}=require('node:test'),assert=require('node:assert/strict')
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path')
const code=fs.readFileSync(path.join(__dirname,'../docs/app/customer-api.js'),'utf8')
const key='synthetic-credential-for-tests-only'
const profile={type:'configure',provider:'hub',key,limit:3}
const q={type:'ask',question:'帮我查 M021 本周核销量',context:'本周无数据。'}
const fake=async()=>({ok:true,json:async()=>({choices:[{message:{content:'本周核销量未知。'}}]})})
function boot(transport=fake){
 const out=[],calls=[]
 const s={URL,self:{location:{origin:'https://preview.example.org'}},postMessage:x=>out.push(x),AbortController,setTimeout,clearTimeout,fetch:(u,init)=>{calls.push({u,init});return transport(u,init)}}
 vm.runInNewContext(code,s)
 return {out,calls,send:v=>s.self.onmessage({data:v})}
}
test('Unconfigured visitors cannot send a paid request. Configuration makes no HTTP request.',async()=>{
 const t=boot();await t.send(q);await t.send(profile)
 assert.equal(t.calls.length,0);assert.equal(t.out.at(-1).type,'configured')
 assert(!JSON.stringify(t.out).includes(key))
})
test('Explicit send sends only one call to the selected provider with no cookies or redirects',async()=>{
 for(const [provider,host,model] of [['hub','aihubmix.com','deepseek-v4.1-flash'],['deepseek','api.deepseek.com','deepseek-flash'],['custom','customer.example.org','sample-v5']]){
  const t=boot();await t.send({...profile,provider,address:'https://customer.example.org/v1',model:'sample-v5'});await t.send(q)
  assert.equal(t.calls.length,1);let {u,init}=t.calls[0]
  assert.equal(u,'https://'+host+'/v1/chat/completions')
  assert.equal(init.headers.Authorization,'Bearer '+key);assert.equal(init.redirect,'error')
  assert.equal(init.credentials,'omit');assert.equal(init.referrerPolicy,'no-referrer')
  assert(!init.body.includes(key));assert(!JSON.stringify(t.out).includes(key))
  const parsed=JSON.parse(init.body)
  assert.equal(parsed.model,model);assert.equal(parsed.max_tokens,640);assert(parsed.messages.at(-1).content.includes(q.context))
  assert.equal(t.out.at(-1).type,'answer')
 }
})
test('A full Chat Completions URL is accepted without doubling its suffix',async()=>{
 const t=boot();const address='https://gateway.example.net/custom/v1/chat/completions'
 await t.send({...profile,provider:'custom',address,model:'demo'});await t.send(q);assert.equal(t.calls[0].u,address)
})
test('Invalid settings or suspicious inputs cannot trigger network calls',async()=>{
 for(const address of ['http://customer.test','https://localhost/v1','https://example.com/v1#token','https://example.com/?key=oops','https://127.0.0.1/v1','https://preview.example.org','https://one:two@example.com','file:///x']){
  const t=boot();await t.send({...profile,address,provider:'custom',model:'fake'});await t.send(q)
  assert.equal(t.out.at(-1).type,'invalid');assert.equal(t.calls.length,0)
 }
 const t=boot();await t.send(profile);await t.send({...q,question:'key '+key});assert.equal(t.calls.length,0)
})
test('Failed calls use allowance, do not retry, and never echo server details',async()=>{
 const t=boot(async()=>({ok:false,status:401,text:async()=>key}));await t.send(profile)
 for(let i=0;i<6;i++)await t.send(q)
 assert.equal(t.calls.length,3);assert.equal(t.out.at(-1).remaining,0);assert(!JSON.stringify(t.out).includes(key))
})
test('Provider content cannot reflect the supplied API key. Context length is bounded.',async()=>{
 const t=boot(async()=>({ok:true,json:async()=>({choices:[{message:{content:'前缀'+key}}]})}))
 await t.send(profile);await t.send({...q,last:['x'.repeat(5000),'y'.repeat(4000)],context:'z'.repeat(10000)})
 const body=JSON.parse(t.calls[0].init.body)
 assert.equal(body.messages[1].content.length,650);assert(body.messages[3].content.length<2100)
 assert(!JSON.stringify(t.out).includes(key))
})
test('Simultaneous send is ignored and cancel stops a request with no auto-retry',async()=>{
 const t=boot((u,o)=>new Promise((r,j)=>o.signal.addEventListener('abort',()=>j(Error()))))
 await t.send(profile);const active=t.send(q);await t.send(q);await t.send({type:'cancel'});await active
 assert.equal(t.calls.length,1);assert.equal(t.out.at(-1).type,'error')
})

test('City workbench config is local, explicit questions use the manager prompt and only attached context',async()=>{
 const t=boot()
 await t.send(profile)
 assert.equal(t.calls.length,0)
 await t.send({type:'ask',city:true,question:'本周怎么分工？',context:'目标 30 家'})
 assert.equal(t.calls.length,1)
 const payload=JSON.parse(t.calls[0].init.body)
 assert.match(payload.messages[0].content,/城市经理人/)
 assert.match(payload.messages[1].content,/目标 30 家/)
 assert.equal(payload.max_tokens,640)
})
