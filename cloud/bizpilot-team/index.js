'use strict'
// The browser only knows the HTTP route. All database credentials are runtime secrets.
const http=require('node:http')
const {randomBytes,createHash,timingSafeEqual,pbkdf2}=require('node:crypto')
const derive=require('node:util').promisify(pbkdf2)
const hash=value=>createHash('sha256').update(value).digest('hex')
const random=n=>randomBytes(n).toString('base64url')
const errors={
 bad:[400,'请核对提交的内容。'], name:[400,'账号用 2–32 个汉字、字母或数字，密码用 8–128 个字符。'],
 limit:[429,'短时间操作次数过多，请十分钟后重试。'],credentials:[401,'账号或密码不正确。'],
 exists:[409,'账号已注册或席位已绑定，请登录后再试。'],invite:[400,'邀请码无效、已使用或已过期，请向经理获取新码。'],
 forbidden:[403,'当前账号无权进行这项操作。'],expired:[401,'登录已过期，请重新登录。'],
 seat:[400,'成员席位不可用，请联系团队经理。'],bound:[409,'账号或该席位已加入团队。'],
 conflict:[409,'团队进度已更新。请关闭编辑框，查看最新内容后再保存。'],
 size:[413,'项目数据过大，请减少内容后再保存。'],service:[503,'云端暂时不可用，请稍后重试。']
}
class Fault extends Error{
 constructor(code){super(code);this.code=code}
}
function requireThat(value,code='bad'){if(!value)throw new Fault(code)}
async function rpc(payload){
 const {BP_GATE:gate,BP_DATABASE:url,BP_PUBLISH:pk}=process.env
 requireThat(gate&&pk&&url,'service')
 const resp=await fetch(url,{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+pk,apikey:pk},
  signal:AbortSignal.timeout(8500),body:JSON.stringify({gate,payload})})
 if(!resp.ok){console.warn('PostgreSQL response',resp.status);throw new Fault('service')}
 const result=await resp.json()
 if(result.error)throw new Fault(result.error)
 return result
}
const statuses=['待处理','跟进中','待协调','已完成']
const validId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(id)
const validSeat=id=>typeof id==='string'&&/^u(?:0[0-5]|[12][0-4]|3[0-3])$/.test(id)
const vector=row=>Array.isArray(row)&&row.length===3&&row.every(x=>Number.isSafeInteger(x)&&x>=0)
const string=(s,n)=>typeof s==='string'&&s.length<=n
const date=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)
function checkState(s){
 requireThat(s&&['teams','projects','people','tasks','zones','events','log'].every(k=>Array.isArray(s[k])))
 const body=JSON.stringify(s)
 requireThat(Buffer.byteLength(body)<=600000,'size')
 requireThat(!/\bsk-[\w-]{12,}/i.test(body))
 requireThat(s.teams.length===4&&s.people.length===20&&s.projects.some(p=>p.id===s.active))
 for(const group of [s.people,s.projects,s.tasks])requireThat(new Set(group.map(p=>p.id)).size===group.length)
 for(const m of s.people){
  requireThat(validSeat(m.id)&&m.g===Number(m.id[1])&&m.lead===(m.id[2]==='0')&&string(m.name,40)&&string(m.role,30))
 }
 for(const p of s.projects){
  requireThat(validId(p.id)&&string(p.name,100)&&date(p.end)&&date(p.start)&&vector(p.goals))
  requireThat(s.people.every(m=>vector(p.splits?.[m.g])&&vector(p.members?.[m.id])&&vector(p.actual?.[m.id])&&typeof p.confirmed?.[m.g]==='boolean'))
 }
 for(const t of s.tasks){
  requireThat(validId(t.id)&&validSeat(t.who)&&s.projects.some(p=>p.id===t.project)&&date(t.day)&&
   statuses.includes(t.status)&&string(t.title,200)&&string(t.feedback,400)&&(!t.shop||/^M\d{3}$/.test(t.shop)))
 }
}
function snapshot(row){
 const {kind,name,rev,state:s,seat}=row
 if(kind==='manager')return {name,role:kind,rev,state:s,bindings:row.bindings||{}}
 if(kind==='sales')return {name,role:kind,rev,state:null}
 const m=s?.people?.find(p=>p.id===seat)
 requireThat(kind==='member'&&m,'seat')
 const subset=s.people.filter(p=>p.id===seat||(m.lead&&m.g===p.g))
 const people=Object.fromEntries(subset.map(p=>[p.id,p.name]))
 const tasks=s.tasks.filter(t=>Object.hasOwn(people,t.who)).map(({id,who,title,day,project,shop,status,feedback})=>
  ({id,who,title,day,project,shop,status,feedback}))
 const projects=s.projects.map(p=>({id:p.id,name:p.name,end:p.end,closed:p.closed,
  targets:m.lead?p.splits[m.g]:p.members[seat],confirmed:p.confirmed[m.g]}))
 return {name,rev,role:m.lead?'lead':'sales',state:{person:{id:m.id,name:m.name,role:m.role},people,tasks,projects}}
}
const inviteDigest=code=>{
 const normalized=String(code||'').trim().toUpperCase().replace(/[\s-]/g,'')
 requireThat(/^[A-F0-9]{24}$/.test(normalized),'invite')
 return hash(normalized)
}
async function auth(action,form,db){
 const name=String(form.name||'').trim().toLowerCase(),pwd=form.password
 requireThat(/^[\p{L}\p{N}_.-]{2,32}$/u.test(name)&&string(pwd,128)&&pwd.length>=8,'name')
 const create=action==='register', kind=form.invite?'member':form.role
 if(create)requireThat(['sales','manager','member'].includes(kind),'invite')
 const initial=create&&kind==='manager'?form.initial:undefined
 if(initial!==undefined)checkState(initial)
 const invite=create&&kind==='member'?inviteDigest(form.invite):null
 const found=create?null:await db({op:'lookup',name})
 const salt=found?.salt||random(24)
 const check=await derive(pwd,salt,600000,32,'sha256')
 if(!create)requireThat(found?.verifier&&timingSafeEqual(check,Buffer.from(found.verifier,'hex')),'credentials')
 const token=random(32)
 const row=await db({op:action,name,salt,verifier:check.toString('hex'),kind:create?kind:null,invite,initial,sid:hash(token)})
 return {...snapshot(row),token}
}
async function dispatch(action,data,token,db=rpc){
 if(action==='register'||action==='login')return auth(action,data,db)
 requireThat(typeof token==='string'&&/^[a-zA-Z0-9_-]{43}$/.test(token),'expired')
 const sid=hash(token)
 if(action==='logout'||action==='poll')return db({op:action,sid})
 if(action==='join')return snapshot(await db({op:'join',sid,invite:inviteDigest(data.invite)}))
 if(action==='invite'){
  requireThat(validSeat(data.member),'seat')
  const code=randomBytes(12).toString('hex').toUpperCase()
  await db({op:'invite',sid,seat:data.member,digest:hash(code)})
  return {code:code.match(/.{6}/g).join('-')}
 }
 const account=await db({op:'session',sid})
 if(action==='session')return snapshot(account)
 requireThat(!data.actor||data.actor===account.name,'forbidden')
 // Feedback on another seat should not invalidate a member's open draft.
 // Only rebase a response if every original task field is still identical.
 const base=data.before
 const live=action==='respond'&&account.kind==='member'&&account.state.tasks.find(t=>t.id===data.id&&t.who===account.seat)
 const unchanged=live&&base&&['id','who','project','shop','day','title','status','feedback'].every(key=>live[key]===base[key])
 requireThat(account.rev===data.rev||unchanged,'conflict')
 const write=state=>db({op:'write',sid,rev:account.rev,expected:account.kind,state}).then(snapshot)
 if(action==='save'){
  requireThat(account.kind==='manager','forbidden')
  checkState(data.state)
  return write(data.state)
 }
 requireThat(account.kind==='member','forbidden')
 const s=account.state,member=s.people.find(m=>m.id===account.seat)
 requireThat(member,'seat')
 if(action==='respond'){
  const task=s.tasks.find(t=>t.id===data.id&&t.who===member.id)
  requireThat(task,'forbidden')
  requireThat(statuses.includes(data.status)&&string(data.feedback,400)&&!/\bsk-[\w-]{12,}/i.test(data.feedback))
  task.status=data.status;task.feedback=data.feedback.trim()
 }else if(action==='claim'){
  const p=s.projects.find(p=>p.id===data.id&&!p.closed)
  requireThat(member.lead&&p,'forbidden')
  p.confirmed[member.g]=true
 }else throw new Fault('bad')
 return write(s)
}
async function handle(req,res){
 const allowed=process.env.BP_ORIGIN
 function send(status,body){
  res.writeHead(status,{'content-type':'application/json;charset=UTF-8','cache-control':'no-store',
   'x-content-type-options':'nosniff',vary:'Origin'})
  res.end(JSON.stringify(body))
 }
 try{
  if(!allowed||req.headers.origin!==allowed)return send(403,{error:'请从商拓副驾网页进入。'})
  res.setHeader('Access-Control-Allow-Origin',allowed)
  res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers','Content-Type')
  res.setHeader('Access-Control-Max-Age','600')
  if(req.method==='OPTIONS')return send(204,{})
  requireThat(req.method==='POST'&&/^application\/json\b/i.test(req.headers['content-type']||''))
  let size=0
  const parts=[]
  for await(const chunk of req){
   size+=chunk.length;requireThat(size<=660000,'size');parts.push(chunk)
  }
  const {action,token,data={}}=JSON.parse(Buffer.concat(parts).toString('utf8'))
  requireThat(typeof action==='string'&&data&&typeof data==='object')
  send(200,await dispatch(action,data,token))
 }catch(err){
  const code=err instanceof Fault&&Object.hasOwn(errors,err.code)?err.code:err instanceof SyntaxError?'bad':'service'
  const [status,error]=errors[code]
  if(code==='service')console.warn('Service failure',err.name,err.cause?.code||'')
  send(status,{code,error})
 }
}
if(require.main===module)http.createServer(handle).listen(9000,'0.0.0.0')
module.exports={snapshot,checkState,dispatch,handle}
