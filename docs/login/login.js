'use strict'
const $=id=>document.getElementById(id)
let create=false
const pending=busy=>{
 document.querySelectorAll('button').forEach(b=>b.disabled=busy)
 $('submit').textContent=busy?'正在进入…':create?'注册并进入工作台':'登录'
}
if(Access.local){
 $('role').add(new Option('凭邀请码加入团队','join'))
 $('scope').textContent='本机账号保存在这台电脑上。体验区使用成都仿真数据，与你的账号分开保存。'
}else{
 $('scope').textContent='网页版账号和进度仅存于当前浏览器，清除网站数据后无法找回。请勿使用工作密码或真实客户资料。'
}
function updateInvite(){
 const join=create&&Access.local&&$('role').value==='join'
 $('join').hidden=!join
 $('invite').required=join
 if(!join)$('invite').value=''
}
$('role').onchange=updateInvite
$('mode').onclick=()=>{
 create=!create
 $('heading').textContent=create?'注册工作账号':'登录工作台'
 $('subtitle').textContent=create?'注册时确定角色，后续登录会自动识别。':'登录后，自动进入你的角色工作台。'
 $('pwd').autocomplete=create?'new-password':'current-password'
 $('pwd').value=''
 $('pick').hidden=!create
 updateInvite()
 $('error').textContent=''
 $('prompt').textContent=create?'已有账号？':'还没有账号？'
 $('mode').textContent=create?'返回登录':'注册账号'
 pending(false)
 $('user').focus()
}
function failure(e){
 $('error').textContent=e.name==='QuotaExceededError'?'浏览器空间不足，无法保存账号。':e.message
 pending(false)
}
$('sign').onsubmit=async e=>{
 e.preventDefault()
 if($('submit').disabled)return
 $('error').textContent=''
 pending(true)
 try{
  const data={name:$('user').value.trim(),password:$('pwd').value}
  if(create)Object.assign(data,{role:$('role').value,invite:$('invite').value.trim()})
  const result=await Access.api(create?'register':'login',data)
  $('pwd').value=''
  Access.redirect(result)
 }catch(err){failure(err)}
}
document.querySelectorAll('[data-demo]').forEach(b=>b.onclick=()=>{
 try{Access.preview(b.dataset.demo)}catch(e){failure(e)}
})
pending(true)
Access.enter('login').then(guest=>{if(guest)pending(false)}).catch(failure)
