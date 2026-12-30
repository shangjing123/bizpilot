'use strict'
// The credential lives in a disposable browser worker, never in a URL or persistent storage.
const customerAPI=(()=>{
 const city=document.body.dataset.workspace==='city'
 let worker=null,profile=null,sequence=0,previous=null,busy=false,setupTimer
 const apiIcon=()=>'<span class="connection-mark" aria-hidden="true">'+ic('plug',23)+'</span>'
 function draw(){
  const desk=$('#api-panel')
  if(!desk)return
  const ready=!!profile
  desk.innerHTML=apiIcon()+'<div class="api-copy"><strong>'+
    (ready?esc(profile.model):'接入自己的 API Key')+'</strong><small>'+
    (ready?esc(profile.host)+' · '+(profile.rejected?'请核对密钥或权限':profile.used?'已验证':'已设置，尚未验证')+' · 剩余 '+profile.remaining+' 次':'选填 · 使用个人额度')+'</small></div>'+
    btn('connection',ready?'管理 API':'设置 API','soft')
  if(ready&&previous)desk.querySelector('.api-copy').insertAdjacentHTML('beforeend',btn('forget-last','清除上一轮对话','forget'))
  $('#api-actions').innerHTML=ready?btn('cloud','用我的 API 提问','mainbtn cloud'):''
  $('.api-entry').textContent=ready?'管理 API':'API Key'
  if(ready)$('#api-actions button').disabled=busy||!profile.remaining
  $('#ask').placeholder=city?'输入经营问题，或把上级的项目通知拖到这里…':ready?'输入商拓问题，可选择本地发送或使用自己的 API':'输入店名或编号，查经营数据、准备话术，或记录拜访进展'
 }
 function reset(){
  clearTimeout(setupTimer)
  sequence++;busy=false;previous=null;profile=null
  worker?.terminate();worker=null
  const field=$('#customer-key')
  if(field)field.value=''
  draw()
 }
 function open(){
  if(!window.isSecureContext){showNotice('请通过 HTTPS 链接使用此功能。');return}
  if(profile){
   modal('我的 API',box(`<h3>${esc(profile.model)}</h3><p>${esc(profile.host)} · ${profile.rejected?'请核对密钥或权限':profile.used?'已验证':'已设置，首次提问时验证'}</p><p>本页剩余 ${profile.remaining} / ${profile.limit} 次。只在点击「用我的 API 提问」时请求，最多输出 640 个 token，不自动重试。</p>`,'teal')+
   box(`<h3>发送范围</h3><p>问题、上一轮简短对话${profile.attach?'及相关的仿真资料':''}会直接发给指定服务商。本站不会把密钥保存到服务器。刷新或断开后需要重新填写。</p>`)+
   `<div class="flex">${btn('disconnect','断开并清除','mainbtn')}${btn('replace','换一个 API','soft')}${btn('close','返回工作台','mini')}</div>`,-1,'仅当前页面有效')
   return
  }
  modal('接入自己的 API Key',`<div class="api-form stack">
    <div class="api-line">
     <label>服务商<select id="customer-provider"><option value="hub">AIHubMix</option><option value="deepseek">DeepSeek 官方</option><option value="custom">自定义兼容接口</option></select></label>
     <label>本页最多调用<select id="customer-limit"><option value="1">1 次</option><option value="3" selected>3 次</option><option value="5">5 次</option><option value="10">10 次</option></select></label>
    </div>
    <div class="stack" id="api-custom" hidden>
      <label>API 地址（HTTPS）<input id="customer-address" maxlength="270" autocomplete="off" placeholder="https://api.example.com/v1" type="url" spellcheck="false"></label>
      <label>模型名称<input id="customer-model" maxlength="96" autocomplete="off" spellcheck="false" placeholder="填写服务商提供的模型 ID"></label>
      <small>接口需兼容 Chat Completions，使用 Bearer 认证，且支持浏览器跨域请求。请核对域名，不要把 Key 放在地址里。</small>
    </div>
    <div id="api-preview" class="api-preview"></div>
    <div><label for="customer-key">你的 API Key</label><input type="password" id="customer-key" placeholder="粘贴你自己的密钥" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" data-1p-ignore data-lpignore="true" maxlength="512" aria-describedby="key-note">
    <small id="key-note">建议使用单独限额的测试密钥。只在当前页面内存中使用，不写入分享链接，刷新或断开即清除。</small></div>
    <label class="ai-check"><input type="checkbox" id="customer-context" checked>附带本次问题相关的仿真资料，方便模型核对门店与业绩</label>
    <div class="api-policy"><b>费用由你自己的服务商账号承担</b><p>设置不调用模型。点击「用我的 API 提问」才会把密钥、问题、上一轮简短对话和所选资料直接发给服务商。请勿填写真实客户信息。</p><p>每次只发 1 个请求，最多输出 640 个 token。请求一旦发出即占用次数，失败不自动重试。</p></div>
    <p id="setup-message" role="alert"></p>
    <div class="flex"><button type="button" id="connect-customer" class="mainbtn">仅本页启用</button>${btn('close','保持本地模式','soft')}</div>
   </div>`,-1,'选填 · 不填写也能使用全部本地工具')
  if(city){
   $('#customer-context').checked=false
   $('.ai-check').lastChild.textContent='附带当前项目的汇总指标和仿真商圈概览，不含成员姓名、反馈或文档原文'
  }
  const provider=$('#customer-provider'),address=$('#customer-address'),model=$('#customer-model'),key=$('#customer-key'),info=$('#setup-message'),save=$('#connect-customer')
  const show=()=>{
   key.value='';info.textContent=''
   const custom=provider.value==='custom'
   $('#api-custom').hidden=!custom
   let host=''
   if(custom)try{const u=new URL(address.value.trim());if(u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash)host=u.host}catch{}
   $('#api-preview').textContent=custom?(host?'密钥将直接发送到 '+host:'请填写可信服务商的 HTTPS 地址'):
    provider.value==='hub'?'aihubmix.com · deepseek-v4.1-flash':'api.deepseek.com · deepseek-flash'
  }
  provider.onchange=address.oninput=show;show()
  const failure=t=>{reset();save.disabled=false;info.textContent=t}
  save.onclick=()=>{
   if(save.disabled)return
   if(provider.value==='custom'&&(!address.value.trim()||!model.value.trim())){info.textContent='请填写 API 地址和模型名称。';return}
   if(!key.value.trim()){info.textContent='请输入你自己的 API Key。';key.focus();return}
   save.disabled=true;info.textContent='正在本页配置…'
   const limit=Number($('#customer-limit').value),attach=$('#customer-context').checked
   try{
    const w=new Worker(city?'../app/customer-api.js?v=10':'customer-api.js?v=10')
    worker=w
    setupTimer=setTimeout(()=>{if(worker===w&&!profile)failure('组件加载超时，请检查网络。')},18000)
    w.onmessage=({data:v})=>{
     if(worker!==w)return
     if(v.type==='invalid'){failure('请检查密钥格式、HTTPS 地址和模型名称。无需填写 Bearer 前缀。');return}
     if(v.type==='configured'){
      clearTimeout(setupTimer)
      if(!dlg.open||!save.isConnected){reset();return}
      profile={host:v.host,model:v.model,remaining:v.remaining,limit,attach,used:false}
      $('#feedback').textContent='';draw();dlg.close()
      return
     }
     receive(v)
    }
    w.onerror=()=>{
     if(worker!==w)return
     if(!profile)return failure('组件无法启动，请检查网络后重试。')
     reset()
     if(dlg.open)dlg.close()
     $('#feedback').textContent='API 已断开，请重新设置。'
    }
    w.postMessage({type:'configure',provider:provider.value,address:address.value.trim(),model:model.value.trim(),key:key.value.trim(),limit})
    key.value=''
   }catch{failure('无法启动浏览器组件，请更新浏览器后重试。')}
  }
 }
 async function evidence(q){
  if(!profile.attach)return ''
  if(city)return cityContext(q)
  const route=dispatch(q)
  if(route?.text)return route.text
  const ops={bizpilot_radar:'radar',bizpilot_plan:'plan',bizpilot_battlecard:'card',bizpilot_visit:'visit',bizpilot_compliance:'compliance',yunfan_merchant_search:'search'}
  let op=ops[route?.name],args=route?.args||{}
  const requested=[...new Set(q.normalize('NFKC').toUpperCase().match(/M\d{3,}/g)||[])]
  if(requested.some(id=>!byId(id)))return '指定编号缺少档案，请先核实，不能用其他门店替代。'
  const merchants=requested.length?requested.map(byId):M.filter(m=>match(q,m))
  if(!requested.length&&merchants.length>1)return '店名不唯一，请先确认门店编号。'
  if(/复盘.{0,6}陪练|模拟老板|扮演老板/.test(q))return ''
  if(!op){
   if(/明天|优先跟进|排店|跑店|联合方案/.test(q)&&!merchants.length){op='plan';args={text:q}}
   else if(/目标|缺口|KPI|月底|本月/i.test(q)&&!merchants.length){op='radar';args={text:q}}
   else if(merchants.length||/核销|下单|规则|费率|证照|预审|资质|违禁|扣点/.test(q)){op='search';args={query:q.slice(0,256)}}
   else return ''
  }
  if(op==='compliance'&&args.mode==='roleplay')return ''
  if(merchants.length===1&&(!op||op==='search'||op==='card')&&SalesGuide.wants(q)){
   const mid=merchants[0].id
   const result=await askAgent({op:'search',query:mid+' 曝光 点击 下单 核销'})
   if(!result?.ok)throw Error('data')
   return SalesGuide.facts(result.results,mid)||'没有匹配的经营数据，请向用户核实。'
  }
  const r=await askAgent({...args,op})
  if(!r?.ok)throw Error('data')
  if(op==='search')return (r.answer||r.results.slice(0,4).map(x=>x.title+' '+x.content).join('\n')||'未查到对应商家资料。').slice(0,1900)
  if(op==='plan')return ('入选门店和话术，仅限以下 '+r.candidates.length+' 家。\n'+JSON.stringify(r.candidates)+'\n'+r.markdown).slice(0,2000)
  return (r.markdown||'').slice(0,2000)
 }
 function receive(v){
  if(!profile)return
  profile.remaining=v.remaining
  if(v.type==='answer'){profile.used=true;profile.rejected=false}
  if(v.rejected)profile.rejected=true
  if(v.type==='sent'){draw();return}
  busy=false;draw()
  const panel=$('#api-response')
  if(!panel||!dlg.open)return
  if(v.type==='answer'){
    previous=[$('#api-question').textContent,v.content]
    panel.innerHTML=box(formatReport(v.content),'teal')+(v.truncated?hint('已到本次输出上限，没有自动续写。'):'')
  }else panel.innerHTML=box(esc(v.message),'yell')
  $('#api-count').textContent='本页剩余 '+profile.remaining+' / '+profile.limit+' 次'
  $('#api-finish').innerHTML=(profile.remaining?btn('continue-api','继续提问','mainbtn'):'')+btn('connection','管理 API','soft')+btn('close','关闭回答','mini')
 }
 async function ask(){
  if(!profile||busy)return
  const field=$('#ask'),q=field.value.trim(),msg=$('#feedback')
  msg.textContent=''
  if(!profile.remaining){msg.textContent='已到本页调用上限，请管理 API 或继续本地使用。';return}
  if(!q){msg.textContent='请先输入商拓问题。';field.focus();return}
  if(/\bsk-[\w-]{8,}|\bbearer\s+\S{7,}|(?:api[_ -]?key|密钥)\s*[:：=]\s*\S+/i.test(q)){msg.textContent='请从问题中移除密钥。';return}
  if(/年假|报销|考勤|提交审批|工号|请假|群发|发给外部/.test(q)){msg.textContent='演示版仅限商拓演练，不能处理办公或外发任务。';return}
  const id=++sequence
  busy=true;draw()
  modal(city?'经营分析':'商拓对话',`<div class="api-caption">${esc(profile.host)} · ${esc(profile.model)}</div><p id="api-question">${esc(q)}</p>
   <div id="api-response" role="status">正在准备问题…</div><div id="api-count" class="meta"></div>
   <div id="api-finish" class="flex">${btn('close','停止并关闭','mini')}</div>`,-1,'使用自己的 API，费用由所选服务商收取')
  let context
  try{context=await evidence(q)}catch{
    if(id===sequence)receive({type:'error',message:'仿真资料暂时无法读取，未发起模型请求。',remaining:profile.remaining})
    return
  }
  if(id!==sequence||!dlg.open||!$('#api-response'))return
  $('#api-response').textContent='正在等待模型回答…'
  worker.postMessage({type:'ask',question:q,context,last:previous,city})
 }
 function action(a){
  switch(a){
   case 'connection':open();break
   case 'disconnect':reset();dlg.close();$('#feedback').textContent='已断开，密钥和模型对话已清除。';break
   case 'replace':reset();open();break
   case 'cloud':ask();break
   case 'continue-api':dlg.close();$('#ask').value='';$('#ask').oninput();$('#ask').focus();break
   case 'forget-last':previous=null;draw();showNotice('已清除上一轮对话');break
  }
 }
 function init(){
   draw()
   dlg.addEventListener('close',()=>{
    if(!profile&&worker)reset()
    if(busy){sequence++;worker?.postMessage({type:'cancel'});busy=false;draw()}
   })
   window.addEventListener('pagehide',reset)
   window.addEventListener('hashchange',reset)
 }
 // Prepare an editable draft. Neither opening the panel nor filling the field sends it.
 function draft(text){
  const field=$('#ask')
  if(text&&field.value.trim()&&field.value.trim()!==text){
   modal('保留当前草稿？',box('<p>对话框里已有内容，可以保留原文，也可以改用这条问题。</p><p>'+esc(text)+'</p>')+
    '<div class="flex">'+btn('close','保留原文','mini')+'<button type="button" class="mainbtn" id="use-example">换成新问题</button></div>',-1,'仅填入，未发送')
   $('#use-example').onclick=()=>{field.value='';draft(text)}
   return
  }
  field.value=text||field.value||'请做销售分析，比较 M014 两周的曝光、点击、下单和核销。如果老板担心扣点，该怎么回应？'
  field.oninput()
  if(!profile||!profile.remaining)return open()
  dlg.close();field.focus()
  showNotice('问题已填入，检查后点「用我的 API 提问」')
 }
 return {init,action,draft}
})()
