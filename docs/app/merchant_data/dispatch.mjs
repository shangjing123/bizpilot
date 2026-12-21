import { SalesGuide } from './sales-guide.mjs'
// 只处理主对话中高置信度的本地业务请求。通过 Harness 正常派发工具，沿用权限、记录和只读约束。
// 对话上下文不完整、涉及办公或开放式分析的请求仍由原模型负责。
import { randomUUID } from 'node:crypto'
import { advice } from './tools.mjs'
const prefix='localbiz_'
const plain=m=>m?.content?.filter(b=>b.type==='text').map(b=>b.text).join('\n')||''
const call=(name,args)=>({name,args})
const industries=[
 ['餐饮',/餐饮|火锅|餐厅|烤肉|烘焙|面包|咖啡|粥铺|米线|串串|外卖|堂食|奶茶|饭店|烧烤|面馆/],
 ['丽人',/丽人|美甲|美睫|美容|美发|水光针|皮肤护理/],
 ['休闲娱乐',/休闲娱乐|KTV|歌厅|棋牌|足浴|足疗|洗浴|采耳|按摩/i]
]
const category=s=>industries.find(([name,re])=>re.test(s))?.[0]
export function dispatch(raw){
 const s=raw.normalize('NFKC').trim()
 if(!s||s.length>1800||/年假|请假|报销|审批单|考勤|差旅|日历|邮件|工号|PPT|表格|文件|合同|定时|提醒事项|写代码|翻译|改写提示/i.test(s))return
 if(/群发|发给外部|对外发送/.test(s)&&/全库|商家库|所有老板|全体商户/.test(s))return {text:'不能向外部群发商家档案或私人跟进记录。没有发送任何内容。可以在本地汇总去掉联系人和明细的统计。'}
 if(/^(?:明天|明儿)(?:的)?(?:那事儿?|这些事|那个事情).{0,6}安排/.test(s))return {text:'明天具体想安排什么事情？请说一下事项和目标。'}
 const ids=[...new Set(s.toUpperCase().match(/M\d{3,}/g)||[])]
 const id=ids[0],cat=category(s),intent=advice(s)
 if(intent.stop){
   if(/确认要采用哪套/.test(intent.stop)){
     const amounts=[...new Set(s.match(/\d+(?:\.\d+)?万(?:元)?/g)||[])]
     if(amounts.length>1)return {text:'请选择核销目标，'+amounts.join(' 还是 ')+'？选定后再算缺口、排店。'}
   }
   return {text:(/上周/.test(s)?'查上周数据前，':'')+intent.stop}
 }
 if(/查历史|帮我写一篇|撰写|会议|复盘报告|生成文档|自定义|长文|归因分析|商业计划书|撰稿|通知所有|请发给|比较一下|帮我修改|删除记录/.test(s))return
 if(/预审|初审|把把关|看文案/.test(s)&&cat){
   const offer=s.match(/[「“]([^”」]+)[」”]/)?.[1]
   if(!offer&&!/双人餐|单人餐|午餐|晚餐|堂食|美甲体验|自提|足浴.{0,8}分钟|包间|体验卡|水光针|咖啡|代金券|面包套餐/.test(s)){
     if(!/营业执照|食品证|卫生许可/.test(s))return
     return {text:'已收到证照信息。请再提供拟上架的套餐标题或服务详情，补齐后再预审。例如“单人午餐，含主食一份和饮品一杯”，请按实际内容写。'}
   }
   if(/双证齐|证件齐/.test(s)&&!/无座|没有座位|没座位|无堂食/.test(s))return
   const docs=cat==='餐饮'&&/双证齐/.test(s)?'营业执照、食品经营许可证（商家口述）':raw
   return call('bizpilot_compliance',{category:cat,mode:'audit',documents:docs,title:offer||'',details:raw})
 }
 if(/先问|第一句|你演|你当|对个戏|开始陪练/.test(s)&&cat&&/陪练|扮演|你演|你当|对个戏/.test(s))
   return call('bizpilot_compliance',{category:cat,mode:'roleplay',messages:[]})
 if(/回复上轮|接着练|继续陪练|复盘陪练|评分|给我打分/.test(s))return
 if(intent.first==='bizpilot_visit'||/把这次拜访整理|整理(?:成)?(?:一份)?纪要|认领.{0,8}(?:在审|待审).{0,12}(?:补交|再核对)/.test(s)){
   if(!id&&!cat)return
   if(/查(?:一下)?历史|查上次|上次的纪要/.test(s))return
   return call('bizpilot_visit',{text:raw})
 }
 if(/(?:月度|月底|本月|动销|核销|KPI|业绩|冲刺|雷达|扩品|日均|目标.{0,8}天)/i.test(s)&&
    /KPI|月度|月底|雷达|动销目标|核销目标|冲刺|扩品|日均|目标.{0,10}(?:家|天|盘)|业绩还差|冲.{1,8}动销/i.test(s)){
   if(/(?:选哪种|不确定|二选一|没商定)|同比|季度|去年|导出|对比|复盘分析|写一份报告|设计|预测|如何优化|更新目标|保存目标/.test(s))return
   const plan=/明天|明日|明儿|优先推|哪几家|拜访顺序|排店|跑店|开场白|跟进方案|联合方案|冲刺计划/.test(s)&&!/不(?:用|要|必|做)|只算|只看|只问|扩品排序/.test(s)
   return call(plan?'bizpilot_plan':'bizpilot_radar',{text:raw})
 }
 if((id||/新店/.test(s))&&(intent.first==='bizpilot_battlecard'||/拜访卡|备张小抄|拜访.{0,8}开场/.test(s))){
   if(ids.length>1)return
   if(!id&&!cat)return /新店|生活馆/.test(s)?{text:'请补充这家店的经营类目或主营服务，例如餐饮、丽人或休闲娱乐。我会沿用已提供的商圈。'}:undefined
   const label=s.match(/新店(?:名叫|叫|名为|是|[ :「])?([^，,。；;」 ]{2,22}?)(?=做|备|[，,。；;」 ]|$)/)?.[1]
   if(!id&&!label)return
   const district=s.match(/([\u4e00-\u9fa5]{2,7}(?:路|商圈|大街|广场))/)?.[1]?.replace(/^(?:给|在|去|为)/,'')
   return call('bizpilot_battlecard',{merchant:id||label,...(cat?{category:cat}:{}),...(district?{district}:{}),notes:raw})
 }
 if(s.length<=256&&((id&&ids.length===1&&/核销|交易|下单|兑了|最近.{0,4}跟进/.test(s))||
     /(?:KTV|歌厅).{0,30}(?:几本证|哪些证|办什么证|什么证照)/i.test(s)||/最新费率|正式费率/.test(s)))
   return call('yunfan_merchant_search',{query:raw})
}
async function* reply(v){
 const callId=prefix+randomUUID().replaceAll('-','').slice(0,20)
 const block=v.name?{type:'tool-call',id:callId,name:v.name,arguments:JSON.stringify(v.args)}:{type:'text',text:v.text}
 yield {type:'block-start',index:0,blockType:block.type}
 yield v.name?{type:'tool-call-delta',index:0,id:callId,name:block.name,argumentsDelta:block.arguments}:{type:'text-delta',index:0,text:block.text}
 yield {type:'block-end',index:0,block}
 yield {type:'finish',reason:{kind:v.name?'tool-calls':'stop'}}
}
export function localStep(options){
 if(options.purpose||!options.tools?.some(t=>t.name==='bizpilot_visit'))return
 const ms=options.messages
 const idx=ms.findLastIndex(m=>m.role==='user'&&m.source?.kind==='user')
 if(idx<0||ms[idx].content.some(b=>b.type!=='text'))return
 const text=plain(ms[idx]), tail=ms.slice(idx+1)
 let choice=dispatch(text)
 const analysis=SalesGuide.wants(text)
 const ids=[...new Set(text.normalize('NFKC').toUpperCase().match(/M\d{3,}/g)||[])]
 // Explicit strategy requests need a model only after the permitted local read.
 if(analysis&&!choice?.text&&ids.length===1&&(!choice||choice.name==='yunfan_merchant_search')&&
    !/目标|KPI|月底|月度|办公|差旅|日历|工号|自动化|文件|翻译|会议|定时/i.test(text)){
   choice=call('yunfan_merchant_search',{query:ids[0]+' 曝光 点击 下单 核销'})
 }
 if(!choice)return
 const replyMsg=tail.find(m=>m.role==='assistant')
 if(!replyMsg){
   if(choice.name&&!options.tools.some(t=>t.name===choice.name))return
   return choice
 }
 if(tail.filter(m=>m.role==='assistant').length!==1)return
 const b=replyMsg.content.find(b=>b.type==='tool-call'&&b.id.startsWith(prefix)&&b.name===choice.name)
 if(!b)return
 const result=tail.find(m=>m.role==='tool'&&m.toolCallId===b.id)
 if(!result||result.isError)return
 let data
 try{data=JSON.parse(plain(result))}catch{return}
 if(data.ok===false&&data.error)return {text:data.error}
 if(data.answer)return {text:data.answer}
 if(analysis&&(data.salesFacts||data.report)&&choice.name!=='bizpilot_compliance'&&data.route!=='clarify')return
 if(!data.report)return
 return {text:data.report}
}
export function installLocal(ctx,record=()=>{}){
 if(process.env.YF_PILOT_FORCE_MODEL==='1')return
 ctx.on('llm/stream',(options,next)=>{
   const step=localStep(options)
   if(!options.purpose)record(step?(step.name?'local-tool':'local-text'):'model')
   return step?reply(step):next()
 })
}
