'use strict'
// Browser build of dispatch and advice. Regenerate with scripts/build.mjs.
const {dispatch,advice}=(()=>{
function advice(input=''){
  const s=input.normalize('NFKC').trim(),id=/M\d{3,}/i.test(s)
  if(/^M\d{3,}[\s,。]*(?:(?:帮我)?(?:弄|搞|处理|办)(?:下|一下)?)?[。! ]*$/i.test(s))
    return {stop:'请先确认要查资料、准备进店卡，还是登记拜访？'}
  if(!id&&/(?:那家|这家|上次那家|那个|这个)(?:火锅|烧烤|美甲|美容|餐饮|足浴|奶茶|咖啡|烤肉|面馆|KTV)?(?:门店|店|商家)/i.test(s)&&/核销|上周|下单|流水|业绩|商圈|交易/.test(s)&&!/(?:路|街|商圈|店名|编号).{1,18}(?:店|商家)/.test(s))
    return {stop:'请提供店名、编号或能定位门店的商圈。确认是哪一家之前不报数。'}
  if(/陪练|模拟老板|扮演.*老板/.test(s)&&!/餐饮|丽人|休闲娱乐|火锅|外卖|美甲|美发|美容|洗浴|餐厅|饭店|烧烤|烘焙|足浴|KTV|歌厅|棋牌|咖啡|面馆|奶茶|酒店|饮品|接着|继续|结束|复盘|上轮|打分/i.test(s))
    return {stop:'陪练尚未开始，作答 0 轮。请先选择行业，餐饮、丽人还是休闲娱乐？'}
  if(/KPI|月底|核销|目标|GMV/i.test(s)){
    if(/忘写.{0,3}单位|单位.{0,6}(忘|不明|没写|未定|待确认|没说)/.test(s)){
      const n=s.match(/(?:目标|改成|设为|金额)\D{0,6}(\d+(?:\.\d+)?)/)?.[1]||''
      return {stop:'请先确认金额单位，是'+n+'元还是'+n+'万元？确认后先测算缺口。'}
    }
    if(/没定|还没选|尚未选|待选|未选定|不确定用|没确定|选定一套再|先选.{0,4}再算/.test(s))
      return {stop:'请先确认要采用哪套目标，确认后先计算缺口再安排跑店。'}
  }
  if(/^M\d{3,}[ ,。]*(?:今天|这次|本次)?的?(?:拜访|走访|跟进)(?:情况|进展|纪要|记录)?[ ,。]*(?:帮我|请)?(?:记一下|记一笔|记个跟进|整理一下|做个记录)[。! ]*$/i.test(s))
    return {stop:'请补充这次拜访的具体进展。您和老板聊了什么，下一步打算怎么跟进？'}
  if(/生成纪要|记一笔|记个跟进|记个拜访|记一下|整理.{0,8}(纪要|拜访|走访|跟进)|走访|跑店.{0,12}捋|口述|存进库|明早再核对|今天刚补交|拜访纪要|记个进展|捋成一条|今天跑了/.test(s)&&!/最近一次|查.{0,3}(上次|历史|跟进记录)|上一次/.test(s))
    return {first:'bizpilot_visit',hint:'用户陈述的状态即有效进展。状态没有变化也能记，直接调用 bizpilot_visit 预览，不预查、不额外索要经过。'}
  if(/KPI|月度|月底|雷达|动销目标|核销目标|冲刺|扩品|日均/i.test(s)){
    const plan=/排店|跑店|明日|明天|话术|怎么聊|跟进方案|优先推|能推的店|联合方案|冲刺计划/.test(s)&&!/不用出|不做|不要出|只算|只看|只问|不用选/.test(s)
    const amountOnly=/还差多少钱|金额缺口|还差多少元|金额还差|只.{0,4}(?:核销金额|金额)/.test(s)&&!/日均|每天|动销|还差几家|风险|每[天日]|时间进度/.test(s)
    return {first:plan?'bizpilot_plan':'bizpilot_radar',amountOnly:!plan&&amountOnly}
  }
  if(/进店|制卡|做卡|攻防卡|备张小抄|开场白|串门|明天去|首次拜访|拜访.{0,6}开场/.test(s))return {first:'bizpilot_battlecard'}
  if((id||/类目|证照|几本证|哪些证|扣点|抽成|要办啥证/.test(s))&&!/预审|陪练|纪要|新店.*做/.test(s))return {first:'yunfan_merchant_search'}
  return {}
}
const call=(name,args)=>({name,args})
const industries=[
 ['餐饮',/餐饮|火锅|餐厅|烤肉|烘焙|面包|咖啡|粥铺|米线|串串|外卖|堂食|奶茶|饭店|烧烤|面馆/],
 ['丽人',/丽人|美甲|美睫|美容|美发|水光针|皮肤护理/],
 ['休闲娱乐',/休闲娱乐|KTV|歌厅|棋牌|足浴|足疗|洗浴|采耳|按摩/i]
]
const category=s=>industries.find(([name,re])=>re.test(s))?.[0]
function dispatch(raw){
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

return {dispatch,advice}})()
