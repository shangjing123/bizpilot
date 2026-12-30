'use strict'
// A single entry point under either /bizpilot/ (Pages) or / (loopback).
const Access=(()=>{
 const root=new URL('./',document.currentScript.src)
 const local=['localhost','127.0.0.1'].includes(root.hostname)
 const ticket='bizpilot:v2:session', prefix='bizpilot:v2:account:'
 const guest={role:'guest'}, roles=['sales','manager']
 const encode=new TextEncoder(), decode=new TextDecoder()
 const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
 function base64(data){
  const array=new Uint8Array(data)
  let raw=''
  for(let i=0;i<array.length;i+=8192)raw+=String.fromCharCode(...array.subarray(i,i+8192))
  return btoa(raw)
 }
 function current(){return JSON.parse(sessionStorage.getItem(ticket)||'null')||{}}
 function remember(session){sessionStorage.setItem(ticket,JSON.stringify(session))}
 function clear(){sessionStorage.removeItem(ticket)}
 async function server(action,data){
  const r=await fetch(new URL('api/city/'+action,root),{method:'POST',cache:'no-store',
   headers:{'Content-Type':'application/json','X-BizPilot':'city'},body:JSON.stringify(data)})
  if(!r.headers.get('content-type')?.includes('application/json'))throw Error('请用项目启动文件开启本机账号服务。')
  const result=await r.json()
  if(!r.ok)throw Error(result.error||'操作未完成。')
  return result
 }
 // Pages has no account server. Encrypt each browser profile, including its role.
 // Only the current tab holds the unlocked key, never the password or model key.
 async function derive(password,salt){
  const material=await crypto.subtle.importKey('raw',encode.encode(password),'PBKDF2',false,['deriveKey'])
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt:bytes(salt)},
   material,{name:'AES-GCM',length:256},true,['encrypt','decrypt'])
 }
 const cipher=(name,iv)=>({name:'AES-GCM',iv,additionalData:encode.encode(prefix+name)})
 async function seal(record,key,salt){
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const ciphertext=await crypto.subtle.encrypt(cipher(record.name,iv),key,encode.encode(JSON.stringify(record)))
  return JSON.stringify({salt,iv:base64(iv),data:base64(ciphertext)})
 }
 async function open(name,key,item){
  const raw=await crypto.subtle.decrypt(cipher(name,bytes(item.iv)),key,bytes(item.data))
  const record=JSON.parse(decode.decode(raw))
  if(record.name!==name||!roles.includes(record.role))throw Error('账号数据无效。')
  return record
 }
 const exclusive=(name,fn)=>navigator.locks?navigator.locks.request(prefix+name,fn):fn()
 async function unlock(action,{name,password,role}){
  name=name.trim().toLowerCase()
  if(!/^[\p{L}\p{N}_.-]{2,32}$/u.test(name)||password.length<8||password.length>128)
   throw Error('账号用 2–32 个汉字、字母或数字，密码用 8–128 个字符。')
  if(!crypto.subtle)throw Error('请使用支持安全连接的现代浏览器。')
  return exclusive(name,async()=>{
   const id=prefix+name, item=JSON.parse(localStorage.getItem(id)||'null')
   const create=action==='register'
   if(create&&item)throw Error('当前浏览器已有这个账号，请直接登录。')
   if(create&&!roles.includes(role))throw Error('请选择工作角色。')
   if(!item&&!create)throw Error('当前浏览器没有这个账号，请先注册。')
   const salt=item?.salt||base64(crypto.getRandomValues(new Uint8Array(16)))
   const key=await derive(password,salt)
   let record
   if(create){
    record={name,role,rev:0,state:null}
    localStorage.setItem(id,await seal(record,key,salt))
   }else{
    try{record=await open(name,key,item)}catch{throw Error('密码不正确或账号数据已损坏。')}
   }
   remember({name,key:base64(await crypto.subtle.exportKey('raw',key))})
   return record
  })
 }
 async function profile(action,data,session){
  if(!session.key||!session.name)return guest
  const name=session.name
  return exclusive(name,async()=>{
   const id=prefix+name,item=JSON.parse(localStorage.getItem(id)||'null')
   if(!item){clear();if(action==='session')return guest;throw Error('登录已失效，请重新登录。')}
   const key=await crypto.subtle.importKey('raw',bytes(session.key),'AES-GCM',false,['encrypt','decrypt'])
   let record
   try{record=await open(name,key,item)}catch{clear();throw Error('请重新登录以解锁账号。')}
   if(action==='session')return record
   if(action!=='save'||record.role!=='manager')throw Error('当前账号没有该权限。')
   if(data.rev!==record.rev)throw Error('其他页面已更改这个项目，请刷新后重试。')
   record.state=data.state;record.rev++
   const next=await seal(record,key,item.salt)
   if(current().key!==session.key)throw Error('登录已变更，请刷新。')
   localStorage.setItem(id,next)
   return record
  })
 }
 async function api(action,data={}){
  if(action==='register'||action==='login'){
   if(!local)return unlock(action,data)
   const result=await server(action,data)
   clear();return result
  }
  const session=current()
  if(action==='session'&&roles.includes(session.demo))return {role:session.demo,demo:true}
  if(local)return server(action,data)
  if(action!=='session'&&!session.key)throw Error('请先登录。')
  return profile(action,data,session)
 }
 function destination(route){
  const url=new URL(route+'/',root),query=new URL(location.href).searchParams
  const view=query.get('view'),id=query.get('id')
  if((route!=='manager'||view==='connection')&&['connection','plan','play','audit','radar','visit','stores','card','lookup'].includes(view)){
   url.searchParams.set('view',view)
   if(view==='card'&&/^M\d{3}$/.test(id))url.searchParams.set('id',id)
  }
  return url.href
 }
 function route(person){
  if(person.role==='manager')return 'manager'
  if(person.role==='lead'||person.role==='sales')return 'app'
  return 'login'
 }
 function redirect(person){location.replace(destination(route(person)))}
 function preview(role){
  if(!roles.includes(role))return
  remember({demo:role});redirect({role})
 }
 async function logout(){
  if(local&&!current().demo)await server('logout',{})
  clear()
  location.replace(new URL('login/',root).href)
 }
 async function enter(page){
  const person=await api('session')
  if(page==='manager'&&person.state?.person&&route(person)==='app'&&
    new URL(location.href).searchParams.get('work')==='mine')return person
  if(route(person)!==page){redirect(person);return null}
  return person
 }
 function failure(error){
  const rootNode=document.getElementById('root')
  const message=document.createElement('p'),back=document.createElement('a')
  message.textContent=error.message||'无法载入工作台。'
  back.href=new URL('login/',root).href;back.textContent='返回登录页'
  rootNode.replaceChildren(message,back)
 }
 window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()})
 return {local,api,enter,preview,redirect,logout,failure}
})()
