// Pure, read-only projection shared with the preview. Never forward raw CRM notes.
export const SalesGuide = (() => {
  const wants = q => !/只查|只算|仅查|只看|只问|只要数字|仅本地|不要分析|不用分析|不(?:用|要)(?:调用)?(?:大模型|AI)|不联网|报销|审批|请假|合同|写代码|生成文档|邮件|群发|保存|改周表|写入|预审|陪练|评分/i.test(q)
    && /销售分析|销售策略|转化(?:分析|问题|诊断|瓶颈|卡在)|归因分析|异议处理|谈判策略|帮我复盘.{0,8}(?:拜访|对话)|(?:怎么|如何)(?:说服|应对老板|打消|接话|破冰|谈判)|(?:老板|店长).{0,20}(?:嫌贵|顾虑|不愿|拒绝|担心|反对).{0,20}(?:怎么|如何|话术|回应)/.test(q)
  const percent = (n,d) => d ? (100*n/d).toFixed(2)+'%' : '分母为零，无法计算'
  function project(rows,id) {
    if(!/^M\d{3,}$/.test(id))return ''
    const out=[],weeks=[],metrics={}
    for(const row of rows||[]){
      if(row.id!==('local-'+id)&&!(row.title||'').startsWith(id+' '))continue
      const body = String(row.content||'')
      if(row.section==='门店档案与进度'){
        const lines=body.split('\n')
        out.push([row.title, ...lines.filter(s=>/^(阶段为|账号[已未]|审核状态为|套餐数|尚无本周明细|数据核对)/.test(s)).map(s=>s.split('。')[0])].join('。'))
      }
      if(!/动销明细/.test(row.section))continue
      const result=body.match(/曝光 (\d+)，点击 (\d+)，下单 (\d+) 单，实际核销 (\d+) 单/)
      if(!result)continue
      const [,views,clicks,orders,used]=result.map(Number)
      const label=row.section.includes('本周')?'current':row.section.includes('上周')?'previous':''
      if(label)metrics[label]={views,clicks,orders,used,ctr:percent(clicks,views),cvr:percent(orders,clicks),rate:percent(used,orders),original:body.match(/样例核销率 ([\d.]+%)/)?.[1]}
      const base=body.match(/核销 GMV [^\n]+?退款率 [^。]+。/)?.[0]||''
      weeks.push(row.section+'　'+result[0]+'。'+base+'曝光到点击 '+percent(clicks,views)+'，点击到下单 '+percent(orders,clicks)+'，下单到核销 '+percent(used,orders)+'。')
    }
    if(!out.length&&!weeks.length)return ''
    if(!weeks.some(w=>w.includes('本周')))weeks.unshift('本周明细未知，不能当作零。')
    return {metrics,summary:out.join('\n'),text:['仿真门店档案与周表 '+id,...out,...weeks].join('\n')}
  }
  const facts=(rows,id)=>project(rows,id)?.text||''
  return {wants,facts,project}
})()
