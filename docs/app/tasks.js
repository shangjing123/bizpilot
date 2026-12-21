'use strict'
let runner,counter=0,state='正在加载新版商拓工具…'
const waiting=new Map()
function notice(t){
 state=t
 const el=document.getElementById('runtime')
 if(el)el.textContent=t
 if(t.includes('失败'))showNotice('商拓工具加载失败，请在左侧工作台重试。')
}
let reconnect,attempt=0
function failed(){
 if(!runner)return
 if(runner)runner.terminate()
 runner=null
 if(attempt<3){
  attempt+=1
  notice('连接中断，正在重新加载工具…')
  reconnect=setTimeout(launch,1200*attempt*attempt)
  return
 }
 attempt=0
 notice('工具加载失败，点这里重试')
 for(const {done} of waiting.values())done({ok:false,error:'工具还没有加载，关闭后请点击左侧工作台里的重试入口。'})
 waiting.clear()
}
function launch(){
 if(runner)return
 clearTimeout(reconnect)
 notice('正在加载新版商拓工具…')
 try{
  const current=new Worker('engine.js?build='+D.revision)
  runner=current
  runner.onmessage=({data:v})=>{
   if(runner!==current)return
   if(v.type==='failed')return failed()
   if(v.type==='ready'){attempt=0;return notice('V3 商拓工具已就绪')}
   waiting.get(v.id)?.done(v.result)
   waiting.delete(v.id)
  }
  runner.onerror=()=>{if(current===runner)failed()}
  const {db,files,rulesSource,counts}=D
  runner.postMessage({type:'init',bundle:{db,files,rulesSource,counts}})
  for(const [id,{req}] of waiting)runner.postMessage({id,req})
 }catch{failed()}
}
function askAgent(req){
 if(!runner)launch()
 if(!runner)return Promise.resolve({ok:false,error:'请用新版浏览器打开测试链接。'})
 if(waiting.size>=5)return Promise.resolve({ok:false,error:'请等待上一项任务完成。'})
 return new Promise(done=>{
  const id=++counter
  waiting.set(id,{req,done})
  runner.postMessage({id,req})
 })
}
function formatReport(text){
 const cleanText=String(text||'')
 return '<div class="reply">'+cleanText.split(/\n/).filter(Boolean).map(line=>{
  if(/^#{2,3} /.test(line))return '<h3>'+clean(line.replace(/^#+ /,''))+'</h3>'
  if(line.startsWith('>'))return '<p class="copytext">'+clean(line.slice(1))+'</p>'
  return '<p>'+clean(line)+'</p>'
 }).join('')+'</div>'
}
function present(r,req){
 if(!r.ok)return box(esc(r.error||'请补充业务信息。'),'yell')
 if(req.op==='search'){
  if(r.answer)return box(formatReport(r.answer),'teal')
  if(!r.results.length)return box('查不到对应资料。请核对门店编号、名称或类目。','yell')
  return r.results.slice(0,5).map(x=>box('<b>'+esc(x.title)+'</b>'+formatReport(x.content))).join('')
 }
 if(req.op==='radar'&&req.text&&advice(req.text).amountOnly)return box('按仿真周表测算，月度核销金额缺口为 '+fmt(r.gap,2)+' 元。周表并非完整月度流水。','teal')
 return box(formatReport(r.markdown),'teal')
}
function weeklyView({metrics,summary,text}){
 const {current,previous}=metrics
 if(!current&&!previous)return box(formatReport(text))
 const value=(w,key)=>{
  const n=w?.[key]
  return n==null?'未知':typeof n==='number'?n.toLocaleString('zh-CN'):n.startsWith('分母')?'—':n
 }
 const steps=[['曝光','views'],['点击','clicks'],['下单','orders'],['实际核销','used']]
 const rates=[['曝光到点击','ctr'],['点击到下单','cvr'],['下单到核销','rate'],['周表核销率','original']]
 const row=([title,key])=>`<tr><th scope="row">${title}</th><td>${value(previous,key)}</td><td>${value(current,key)}</td></tr>`
 return `<section class="di-week"><h3>${esc(summary.split('。')[0]||'门店经营周报')}</h3>
 <table aria-label="仿真门店转化对比"><thead><tr><th>经营指标</th><th>上周 W49</th><th>本周 W50</th></tr></thead>
 <tbody>${steps.map(row).join('')}</tbody><tbody>${rates.map(row).join('')}</tbody></table>
 <small>仿真周表 · 订单按单计算。转化率按明细复算，分母为零时显示「—」。</small>
 <details><summary>核对原始数据与门店进度</summary>${formatReport(text)}</details></section>`
}
async function renderInto(target,req){
 const id=String(++counter)
 target.dataset.run=id
 target.innerHTML=hint(state.includes('加载')?'首次使用需加载商拓工具，请稍候…':'正在查阅仿真资料…')
 const r=await askAgent(req)
 if(!target.isConnected||target.dataset.run!==id)return
 target.innerHTML=present(r,req)
 if(r.ok&&req.op==='search'&&SalesGuide.wants(req.query)){
  const ids=[...new Set(req.query.toUpperCase().match(/M\d{3,}/g)||[])]
  const report=ids.length===1&&SalesGuide.project(r.results,ids[0])
  if(report)target.innerHTML=weeklyView(report)+hint('以上为本地复算。需要分析原因或准备话术，可选择个人 API。')+btn('coach','AI 销售分析','mini')
 }
 if(r.ok&&req.op==='plan')for(const p of r.candidates)target.insertAdjacentHTML('beforeend',btn('card:'+p.merchant_id,'查看 '+esc(p.merchant_name)+' 的进店卡','mini'))
 return r
}
function resultView(title,req,mode=-1){
 modal(title,'<div id="out" class="stack" role="status"></div>'+btn('close','回到工作台','mini'),mode,'商拓副驾 V3 · 仿真只读')
 return renderInto($('#out'),req)
}
function send(){
 const input=$('#ask'),s=input.value.trim(),f=$('#feedback')
 f.textContent=''
 if(!s){f.textContent='请输入要做的事，或选择推荐问题。';input.focus();return}
 if(/年假|请假|报销|审批单|考勤|差旅|日历|邮件|合同|工号|OA系统|API[_ ]?KEY/i.test(s)){
  f.textContent='演示版只开放商拓仿真工具，未连接个人办公系统。';return
 }
 const selected=dispatch(s),intent=advice(s)
 if(selected?.text){f.textContent=selected.text;return}
 const found=M.filter(m=>match(s,m)),mid=found.length===1?found[0].id:undefined
 const code=s.match(/[mM]\d{3,}/)?.[0]?.toUpperCase()
 if(code&&!byId(code)){f.textContent='查不到 '+code+' 的档案，请核对门店编号。';return}
 const name=selected?.name,args=selected?.args
 if(args?.mode==='roleplay'||/陪练|扮演|模拟老板/.test(s))return play(mid,Object.keys(D.scenes).find(c=>s.includes(c))||args?.category)
 if(name==='bizpilot_compliance')return resultView('套餐预审',{op:'compliance',...args},2)
 if(name==='bizpilot_visit')return visit(mid,s,true)
 if(name==='bizpilot_plan')return plan({text:s})
 if(name==='bizpilot_radar')return resultView('业绩测算',{op:'radar',...args},3)
 if(name==='bizpilot_battlecard')return resultView('进店攻防卡',{op:'card',...args},0)
 if(name==='yunfan_merchant_search')return resultView('商家资料',{op:'search',query:s})
 if(/预审|准入|违规|违禁/.test(s))return audit(mid,s)
 if(/纪要|今天跑|今天拜访|记录一下|拜访跟进|今天去了/.test(s))return visit(mid,s,!!mid)
 if(/明日|明天|哪几家|哪两家|优先|联合方案|先跟进/.test(s)&&!mid)return plan({text:s})
 if(/目标|KPI|GMV|缺口|月底|达标|还差|低核销|核销风险/i.test(s)&&!mid)return resultView('业绩测算',{op:'radar',text:s},3)
 if(found.length>1)return stores()
 if(mid&&/攻防卡|拜访卡|话术|开场白|进店|怎么聊/.test(s))return resultView('进店攻防卡',{op:'card',merchant:mid,notes:s},0)
 if(mid||intent.first==='yunfan_merchant_search'||/查资料|费用|资质|规则|许可证|扣点|佣金|证照|违禁词/.test(s))return resultView('商家资料',{op:'search',query:s})
 if(/进店|攻防|话术|拜访|怎么聊|商家|门店/.test(s))return stores()
 if(M.some(m=>[m.district,m.name,m.category,m.sub_category].some(v=>v.includes(s))))return stores(s)
 f.textContent='可测试查门店、准备进店卡、整理拜访、预审、陪练和 KPI 测算。如需深入分析，请选择「AI 销售分析」并接入个人 API。'
}
function plan(params={}){
 record('plan','明日跟进方案')
 return resultView('明日跟进顺序',{op:'plan',...params},3)
}
function play(mid,cat){
 category=cat||byId(mid)?.category||'餐饮'
 turns=[];record('play','老板陪练')
 practice()
}
let playSeq=0
async function practice(finish=false){
 const seq=++playSeq
 const n=turns.length
 const form=()=>modal('老板陪练',`<div class="flex">${btn('audit','准入预审','tab')}<span class="tab on">老板陪练</span>${n?btn('play','重新开始','mini'):''}</div>`+
 (!n?'<select id="rolecat" aria-label="陪练行业">'+catOptions(category)+'</select>':'')+'<div class="stack" id="training" role="status">正在加载本轮练习…</div>',2,'四轮实战演练 · 仅在当前页面处理')
 form()
 if(!n)$('#rolecat').onchange=e=>{category=e.target.value;practice()}
 const target=$('#training')
 const request={op:'compliance',mode:'roleplay',category,messages:[...turns],finish}
 const r=await askAgent(request)
 if(!target.isConnected||seq!==playSeq)return
 if(!r.ok||r.done){target.innerHTML=present(r,request)+btn('play','开始新练习','mainbtn')+(r.ok&&n?btn('review','填入 AI 复盘问题','mini'):'');return}
 target.innerHTML=box(`<h3>${esc(category)}老板 · 第 ${r.turn} / 4 轮</h3><p>${esc(r.prompt)}</p>`,'lav')+
 `<form id="respond" class="stack"><textarea id="answer" aria-label="回应老板" required maxlength="500" placeholder="你会怎样回应老板？"></textarea><div class="flex"><button class="mainbtn">发送回应</button>${btn('finish','结束并查看点评','mini')}</div></form>`+
 turns.map((t,i)=>'<details class="pane"><summary>第 '+(i+1)+' 轮回应</summary><p>'+esc(t)+'</p></details>').join('')
 $('#respond').onsubmit=e=>{
  e.preventDefault()
  const answer=$('#answer').value.trim()
  if(!answer)return
  if(/^(结束|结束陪练)$/.test(answer))return practice(true)
  turns.push(answer);practice()
 }
}
