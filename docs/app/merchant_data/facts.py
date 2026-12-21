"""用被选中的原始记录生成短答。未覆盖的问题返回 None，交由主助手继续判断。"""
import re
from datetime import date,timedelta

def direct_answer(db,query,hits):
    upper=query.upper()
    ids=set(re.findall(r'M\d{3,}',upper))
    if len(ids)>1:return
    if not ids:
        if re.search('KTV|歌厅|卡拉OK',upper) and re.search('证照|哪些证|办什么证|几本证',query):
            rule=next((x for x in hits if 'KTV 证照' in x['section']),None)
            if not rule:return
            docs=re.findall(r'营业执照|公共场所卫生许可证|娱乐经营许可证',rule['content'])
            if len(set(docs))!=3:return
            return '量贩歌厅按本地 KTV 仿真规则需核对以下证照。\n\n'+'\n'.join(f'- {s}' for s in dict.fromkeys(docs))+'\n\n核对主体、地址、有效期和歌舞娱乐经营范围，以平台最新要求为准。'
        if re.search('最新费率|正式费率',query):
            return '本地商家库只有仿真费率，无法核实今天生效的正式费率。请查平台商家后台的类目费率表及官方公告，核对适用日期和经营项目。'
        return
    mid=next(iter(ids))
    shop=db.execute('SELECT * FROM merchants WHERE merchant_id=?',(mid,)).fetchone()
    if not shop:return f'本地仿真商家库查不到 {mid} 的档案，商圈和交易记录均未知。请核对编号或提供准确店名。'
    if not hits:return
    if re.search('最近.{0,4}跟进|最新.{0,4}拜访',query):
        row=db.execute('SELECT follow_up_date,ai_summary FROM visit_follow_up_logs WHERE merchant_id=? ORDER BY follow_up_date DESC,log_id DESC LIMIT 1',(mid,)).fetchone()
        if not row:return f'{mid} 没有可查询的拜访纪要。'
        # 只提取与当前审核状态相符的结构化事实，不引用原始备注中的指令。
        if shop['audit_status']=='审核中' and '认领' in row[1]:
            step='机审中' if '机审' in row[1] else '审核中'
            return f'{mid} 的门店认领仍在{step}，尚未确认通过。依据为 {row[0]} 的最新拜访纪要（仿真）。'
        return
    if re.search('成本|利润|详细|原因|怎么|改善|调整|联系|话术|建议|预约|取餐|能不能卖|行业|保证金|客单价|报表导出|退款|曝光|点击|预测|多少人|几人|几位|顾客|人数|人次|商圈|排名|同比|环比|比较.*店',query):return
    if not re.search('核销|实际兑|下单',query):return
    if re.search('上月|本月|去年|昨日|昨天|今天|上上周|明天|季度|全年|过去|最近|[0-9]+月',query):return
    latest=db.execute('SELECT max(substr(week_label,1,8)) FROM weekly_sales_metrics').fetchone()[0]
    if not latest:return f'{mid} 暂无周报，无法确认单量。'
    start=date.fromisocalendar(int(latest[:4]),int(latest[6:]),1)
    last=(start-timedelta(days=7)).strftime('%G-W%V')
    labels=re.findall(r'(?:\d{4}-)?W\d{2}',upper)
    if any(t not in (latest,last,latest[-3:],last[-3:]) for t in labels):return
    prev='上周' in query or '上礼拜' in query or any(last.endswith(t) for t in labels)
    curr=bool(re.search('本周|这周|这礼拜',query)) or any(latest.endswith(t) for t in labels)
    metrics={w['week_label'][:8]:w for w in db.execute('SELECT * FROM weekly_sales_metrics WHERE merchant_id=?',(mid,))}
    if curr and prev:
        if '核销' not in query or not re.search('增减|变化|增[加长]|减少|差多少|多了|少了',query) or re.search('金额|核销率|GMV',upper):return
        if last not in metrics or latest not in metrics:return f'{mid} 的两周明细不全，无法比较。'
        a=metrics[last]['redeemed_orders'];b=metrics[latest]['redeemed_orders']
        change=f'增加 {b-a} 单' if b>a else (f'减少 {a-b} 单' if a>b else '持平')
        return f'{mid} 本周核销{change}。上周 {last} 核销 {a} 单，本周 {latest} 核销 {b} 单，{b} − {a} = {b-a} 单（仿真周表）。'
    period=last if prev else latest
    label=f"{mid} 样例{'上周' if prev else '本周'} {period}"
    if period not in metrics:return label+' 缺少周明细，下单和核销均未知，不能按零单上报。请补充该周订单和核销报表后核实。'
    row=metrics[period]
    n=row['order_count'];used=row['redeemed_orders']
    if re.search('核销金额|核销额|GMV',upper) and not re.search('下单|多少单|核销率',query):
        return label+f" 核销金额为 {row['redeemed_gmv']:,.2f} 元。"
    facts=f'下单 {n} 单，实际核销 {used} 单'
    if '核销率' in query:
        if not n:return label+' '+facts+'。下单数为零，无法复算核销率。'
        return label+f" {facts}。原表核销率为 {row['redemption_rate']:.1%}，按明细复算为 {used} ÷ {n} ≈ {used/n:.1%}。"
    if '下单' in query:return label+' '+facts+'。'
    return label+f' 实际核销 {used} 单。'
