'use strict'
const $=id=>document.getElementById(id)
let create=false,legacy=false
const pending=busy=>{
 document.querySelectorAll('button').forEach(b=>b.disabled=busy)
 $('submit').textContent=busy?'正在进入…':create?'注册并进入工作台':'登录'
}
if(Access.local||Access.cloud)$('role').add(new Option('凭邀请码加入团队','join'))
if(Access.cloud){
 $('scope').textContent='账号、项目与反馈保存在云端，支持跨设备登录。请使用测试资料和独立密码。免注册体验只在本机保存。'
 $('subtitle').textContent='团队协作已开启。登录后按角色进入工作台。'
 $('user').placeholder='输入云端账号'
 $('legacy').hidden=!Access.hasLegacy()
 $('legacy').onclick=()=>{
  legacy=!legacy
  $('user').placeholder=legacy?'输入旧版浏览器账号':'输入云端账号'
  $('user').value='';$('pwd').value='';$('error').textContent=''
  $('heading').textContent=legacy?'旧版浏览器账号':'登录工作台'
  $('subtitle').textContent=legacy?'仅打开本机旧数据，密码不会发送到云端。':'登录后，自动进入你的角色工作台。'
  $('legacy').textContent=legacy?'返回云端登录':'使用旧版浏览器账号'
  document.querySelector('.switch').hidden=legacy
  $('scope').textContent=legacy?'旧版账号仅保存在当前浏览器，不会自动上传。如需团队协作，请返回云端注册。':'云端账号支持跨设备登录，免注册体验只在本机保存。'
 }
}else if(Access.local){
 $('scope').textContent='本机账号保存在这台电脑上。体验区使用成都仿真数据，与你的账号分开保存。'
}else{
 $('scope').textContent='网页版账号和进度仅存于当前浏览器，清除网站数据后无法找回。请勿使用工作密码或真实客户资料。'
}
function updateInvite(){
 const join=create&&(Access.local||Access.cloud)&&$('role').value==='join'
 $('join').hidden=!join
 $('invite').required=join
 if(create&&Access.cloud)$('subtitle').textContent=join?'填写经理发给你的邀请码，加入指定的团队席位。':$('role').value==='manager'?'创建独立团队，可邀请组长和销售加入。':'如已收到团队邀请码，请在工作角色里选择「凭邀请码加入团队」。'
 if(!join)$('invite').value=''
}
$('role').onchange=updateInvite
$('mode').onclick=()=>{
 create=!create
 if(Access.cloud)$('legacy').hidden=create||!Access.hasLegacy()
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
  const result=await Access.api(create?'register':legacy?'legacy':'login',data)
  $('pwd').value=''
  Access.redirect(result)
 }catch(err){failure(err)}
}
document.querySelectorAll('[data-demo]').forEach(b=>b.onclick=()=>{
 try{Access.preview(b.dataset.demo)}catch(e){failure(e)}
})
pending(true)
Access.enter('login').then(guest=>{if(guest)pending(false)}).catch(failure)
