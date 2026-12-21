import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dispatch, localStep, installLocal } from '../docs/app/merchant_data/dispatch.mjs'

const user = text => ({role:'user',source:{kind:'user'}, content:[{type:'text',text}]})
const options = text => ({tools:['bizpilot_visit','yunfan_merchant_search'].map(name=>({name})),messages:[user(text)]})
test('新编号和不同数字沿用用户原文，不代填查询结果',()=>{
  for(const id of ['M021','m024','M7526']){
    const query='请查 '+id+' 上周的核销和下单量。'
    assert.deepEqual(dispatch(query),{name:'yunfan_merchant_search',args:{query}})
  }
  const text='核销目标 38.6 万元，给我明天的跑店顺序。'
  assert.deepEqual(dispatch(text),{name:'bizpilot_plan',args:{text}})
  assert.match(dispatch('核销目标 37.5，忘写单位了').text,/37\.5元还是37\.5万元/)
  assert.match(dispatch('核销目标 32 万还是 36 万没定'.replaceAll(' ', '')).text,/32万.*36万/)
})
test('办公、额外写作、未识别和多店对比交回通用模型',()=>{
  for(const q of ['请查 M021 的核销，做成表格发邮件','把核销目标写进合同','周五请假','帮我翻译 KPI 邮件','把 M021 与 M022 的上周核销比较一下','继续陪练，接着上轮','给我一首七言诗']){
    assert.equal(dispatch(q),undefined,q)
  }
})
test('保留未经改写的拜访口述，只有对应工具的回执才能作为直接回答',()=>{
  const text='把这次拜访整理成纪要，M024 王店长说周六下午三点再谈，不要保存。'
  assert.deepEqual(dispatch(text),{name:'bizpilot_visit',args:{text}})
  const opts=options('帮我看 M021 上周核销量')
  const id='localbiz_8'
  const block={type:'tool-call',id,name:'yunfan_merchant_search'}
  opts.messages.push({role:'assistant',content:[block]})
  assert.equal(localStep(opts),undefined)
  const receipt={role:'tool',toolCallId:'unrelated',content:[{type:'text',text:JSON.stringify({answer:'测试工具返回的实际结果'})}]}
  opts.messages.push(receipt)
  assert.equal(localStep(opts),undefined)
  receipt.toolCallId=id
  assert.deepEqual(localStep(opts),{text:'测试工具返回的实际结果'})
  receipt.isError=true
  assert.equal(localStep(opts),undefined)
})
test('无工具权限、辅助模型、附件、非用户消息不能直接接管',()=>{
  const o=options('帮我查 M024 本周下单量')
  assert.ok(localStep(o)?.name)
  assert.equal(localStep({...o,tools:o.tools.slice(0,1)}),undefined)
  assert.equal(localStep({...o,purpose:'title'}),undefined)
  o.messages[0].source.kind='tool'
  assert.equal(localStep(o),undefined)
  o.messages[0].source.kind='user'
  o.messages[0].content.push({type:'image'})
  assert.equal(localStep(o),undefined)
})
test('关闭本地分流时不挂载处理函数',()=>{
  const saved=process.env.YF_PILOT_FORCE_MODEL
  try{
    process.env.YF_PILOT_FORCE_MODEL='1'
    installLocal({on(){assert.fail('不应接管')}})
  }finally{
    if(saved===undefined)delete process.env.YF_PILOT_FORCE_MODEL
    else process.env.YF_PILOT_FORCE_MODEL=saved
  }
})
