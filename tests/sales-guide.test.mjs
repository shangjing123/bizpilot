import {test} from 'node:test'
import assert from 'node:assert/strict'
import { SalesGuide } from '../docs/app/merchant_data/sales-guide.mjs'
import { localStep } from '../docs/app/merchant_data/dispatch.mjs'

const make = text => ({
  messages:[{role:'user',source:{kind:'user'},content:[{type:'text',text}]}],
  tools:['bizpilot_visit','bizpilot_plan','yunfan_merchant_search'].map(name=>({name}))
})
const complete=(options,data)=>{
  const id='localbiz_1', name=localStep(options).name
  options.messages.push({role:'assistant',content:[{type:'tool-call',id,name}]},
    {role:'tool',toolCallId:id,content:[{type:'text',text:JSON.stringify(data)}]})
  return localStep(options)
}
test('战略问题先定向查数，已核实的证据交给模型判断，未命中就停',()=>{
 const q='请做销售分析，比较 M014 的两周转化，老板担心扣点该怎么回应？'
 assert.deepEqual(localStep(make(q)),{name:'yunfan_merchant_search',args:{query:'M014 曝光 点击 下单 核销'}})
 assert.equal(complete(make(q),{salesFacts:'有两周明细'}),undefined)
 assert.deepEqual(complete(make(q),{answer:'没有档案'}),{text:'没有档案'})
 assert.deepEqual(complete(make(q),{ok:false,error:'请核对编号'}),{text:'请核对编号'})
})
test('单独查数仍由本地直答，未授权的写入、办公请求不会被销售分析接管',()=>{
 assert.deepEqual(complete(make('查 M014 本周核销'),{answer:'48 单'}),{text:'48 单'})
 for(const q of ['只查 M014 核销，不要分析','请保存这次销售分析','审批销售策略','谈判策略，仅本地','复盘陪练'])assert.equal(SalesGuide.wants(q),false)
 assert.equal(localStep(make('把 M014 的销售分析写入报销合同')),undefined)
})
test('KPI 明日计划只在用户需要深入判断时再交给模型',()=>{
 const simple='月底 KPI 明天优先推哪几家店？'
 assert.deepEqual(complete(make(simple),{report:'仅 1 家'}),{text:'仅 1 家'})
 assert.equal(complete(make('请做销售分析，'+simple),{report:'仅 1 家'}),undefined)
})
test('只投影指定门店的经营字段，区分未提供、零和比例',()=>{
 const base={id:'local-M014',title:'M014 · 某店'}
 const rows=[
   {...base,section:'门店档案与进度',content:'店长名字\n阶段为已动销。'},
   {...base,section:'拜访纪要',content:'私有纪要'},
   {...base,section:'W49(上周) · 动销明细',content:'曝光 200，点击 20，下单 5 单，实际核销 3 单。'},
   {...base,section:'W50(本周) · 动销明细',content:'曝光 0，点击 0，下单 0 单，实际核销 0 单。'},
   {id:'local-M015',title:'M015 · 别家',section:'门店档案与进度',content:'阶段为其他店。'}]
 const {metrics,text}=SalesGuide.project(rows,'M014')
 assert.doesNotMatch(text,/店长名字|私有纪要|其他店|NaN|Infinity/)
 assert.equal(metrics.previous.ctr,'10.00%')
 assert.equal(metrics.previous.cvr,'25.00%')
 assert.equal(metrics.previous.rate,'60.00%')
 assert.equal(metrics.current.used,0)
 assert.match(metrics.current.rate,/无法计算/)
 assert.match(SalesGuide.facts(rows.slice(0,3),'M014'),/本周明细未知/)
 assert.equal(SalesGuide.facts(rows,'M099'),'')
})
