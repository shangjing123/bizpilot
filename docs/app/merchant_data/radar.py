"""月度目标情景测算。样例周不能假装成完整的自然月流水。"""
import math,re
from datetime import date,timedelta
from decimal import Decimal,ROUND_CEILING

def value(a,key,pattern,default,lo,hi,integer=True):
    v=a.get(key)
    if v in ('',None):
        hit=re.search(pattern,a.get('text','').replace(',',''),re.I)
        if not hit:return default
        v=float(hit[1])*(10000 if hit.lastindex>1 and hit[2]=='万' else 1)
    n=float(v)
    if not math.isfinite(n) or not lo<=n<=hi or (integer and not n.is_integer()):
        raise ValueError(f'请检查目标或天数，数值范围为 {lo} 到 {hi}。')
    return int(n) if integer else round(n,2)

def normalize_targets(text):
    # 仅对带目标单位的数值做转换，门店名称和编号保持原样。
    def number(m):
        digits='零一二三四五六七八九'
        value=m[0].replace('两','二').replace('〇','零')
        if '十' in value:
            a,b=value.split('十',1)
            if len(a)>1 or len(b)>1:return m[0]
            return str((digits.index(a) if a else 1)*10+(digits.index(b) if b else 0))
        return ''.join(str(digits.index(ch)) for ch in value)
    s=re.sub('[〇零一二两三四五六七八九十]+(?=家|元|万|天|周|星期)',number,text)
    return re.sub(r'(?:还剩|剩余|就剩|剩|还有)\s*(\d+)\s*(?:星期|周)',lambda m:'剩'+str(int(m[1])*7)+'天',s)

class SubAgent4_MonthlyKpiRadar:
    def run(self,db,a):
        k=db.execute('SELECT * FROM kpi_targets ORDER BY month_label DESC LIMIT 1').fetchone()
        if not k:raise ValueError('尚未设置考核目标。')
        wording=normalize_targets(a.get('text',''))
        a={**a,'text':wording}
        month=k['month_label']
        if a.get('target_active_merchants') in (None,''):
            count=re.search(r'(\d+)\s*家\s*动销',wording)
            if count:a['target_active_merchants']=int(count[1])
        if a.get('target_monthly_gmv') in (None,''):
            money=re.search(r'(?:核销(?:金额)?(?:目标)?(?:改成|改为|按|要|为)?\s*|[、，,]\s*)(\d+(?:\.\d+)?)\s*(万)?\s*(?:元|核销|(?<=万))',wording.replace(',',''))
            if money and re.search('目标|试算|冲|假设|改成|按.+算',wording):a['target_monthly_gmv']=float(money[1])*(10000 if money[2] else 1)
        total=k['total_days_in_month']
        left=value(a,'days_left',r'(?:还剩|剩余|剩|还有|倒数|最后|距月底|距离月底)\s*(\d+)\s*天',total-k['current_day_of_month'],0,total)
        target=value(a,'target_active_merchants',r'(?:动销|门店目标|目标)[^\d，。]{0,10}(\d+)\s*家',k['target_active_merchants'],1,100000)
        goal=value(a,'target_monthly_gmv',r'(?:gmv|金额目标|核销目标|目标金额|目标)[^\d，。]{0,8}(\d+(?:\.\d+)?)(?![\d.])\s*(万)?(?!\s*(?:家|天|单))',k['target_monthly_gmv'],.01,1e12,False)
        # 去掉月外周。跨月周完整纳入演算，但不能直接作为自然月确数。
        sales=[];covered=set();periods=set();cross=[];active=set();cents=0
        for row in db.execute('SELECT w.*,m.merchant_name FROM weekly_sales_metrics w JOIN merchants m USING(merchant_id) ORDER BY week_label DESC,merchant_id'):
            key=row['week_label'][:8]
            first=date.fromisocalendar(int(key[:4]),int(key[6:8]),1)
            days=[first+timedelta(days=i) for i in range(7)]
            included={d for d in days if str(d).startswith(month)}
            if not included:continue
            if len(included)<7 and key not in cross:cross.append(key)
            covered.update(included);periods.add(key)
            cents+=round(row['redeemed_gmv']*100)
            if row['redeemed_orders']>0: active.add(row['merchant_id'])
            sales.append(row)
        if not sales:raise ValueError('当前目标月份没有可用的周明细。')
        latest=max(periods);risk=[];grow=[];observations=[]
        for w in sales:
            if w['week_label'][:8]!=latest:continue
            paid=w['order_count'];used=w['redeemed_orders']
            label=w['merchant_id']+' '+w['merchant_name']
            if re.search(r'(?i)(?<![a-z0-9])'+re.escape(w['merchant_id'])+r'(?!\d)',wording) and re.search('风险|预警|低核销|核销低',wording):
                flag=paid>=20 and used<paid*.5
                actual=f'{used} ÷ {paid} = {used/paid:.1%}' if paid else '未下单，核销率不可复算'
                observations.append(f"{label} 下单 {paid} 单，实际核销 {used} 单，{actual}。"+('触发' if flag else '未触发')+'低核销预警。门槛为下单至少 20 单（含 20）且核销率严格低于 50%。')
            if paid>=20 and used<paid*.5:
                risk.append(f'{label} · 下单 {paid}，核销 {used}，复算 {used/paid:.1%}，周表 {w["redemption_rate"]:.1%}，退款率 {w["refund_rate"]:.1%}。先查预约、到期和退款原因，防范月底集中退款，暂缓拉新投放。')
            if used>=10 and used>=paid*.8:grow.append((w['redeemed_gmv'],label,used))
        expansion=[f'{label} · {used} 单，核销 {v:,.2f} 元。先问复购需求，再核算组合毛利。' for v,label,used in sorted(grow,reverse=True)[:2]]
        current=cents/100
        unfilled=max(0,round(goal*100)-cents)
        daily=float((Decimal(unfilled)/100/left).quantize(Decimal('0.01'),rounding=ROUND_CEILING)) if left else None
        active_gap=max(0,target-len(active))
        elapsed=(total-left)/total
        pace=lambda x:'滞后' if x<elapsed else '达标' if x>=1 else '领先或持平'
        remain=('已到考核期末，不再计算日均缺口。' if not left else
                f'未来 {left} 天平均每天还需核销 **{daily:,.2f} 元**，日均新增动销 {active_gap/left:.2f} 家。')
        plan=('本期已结束，核对退款与结算明细，准备下期名单。' if not left else
              '最后一周暂停盲目陌拜扫街。新店难在窗口内完成注册、审核、上架和到店。优先激活已上架零核销门店，再为高核销店扩品。' if left<=7 else
              '优先推动已上架门店首单核销，同时推进在审门店补件，留出新店注册、审核和试卖时间。')
        note=('目标与天数仅供本次试算，不改原考核目标。' if any(a.get(key) is not None for key in ('target_active_merchants','target_monthly_gmv','days_left')) or goal!=k['target_monthly_gmv'] or target!=k['target_active_merchants'] else '')+'仅按 '+'、'.join(sorted(periods))+f' 的 {len(sales)} 条周明细演算。'
        if cross:note+='、'.join(cross)+' 跨月，整周纳入。'
        note+='缺少逐日与完整月度流水，不能据此确认实际月业绩或保证达标。'
        gmv_pct=current/goal;shop_pct=len(active)/target
        title='已达到两项目标' if not unfilled and not active_gap else '仍有缺口'
        text=(f'## {month} 目标演算 · {title}\n模拟第 {total-left} / {total} 天，时间进度 {elapsed:.1%}，剩余 {left} 天。\n'
              f'### 核销金额 · {pace(gmv_pct)}\n**{current:,.2f} 元** / {goal:,.2f} 元，完成 {gmv_pct:.1%}，缺口 {unfilled/100:,.2f} 元。\n'
              f'### 动销门店 · {pace(shop_pct)}\n**{len(active)} 家** / {target} 家，完成 {shop_pct:.1%}，还差 {active_gap} 家。按有核销的门店去重。\n'
              f'{remain}\n### 时间窗口\n{plan}\n### 核销风险 · 下单至少 20 单且核销率低于 50%\n'+
              ('\n'.join(risk) or '最新一周未发现符合条件的门店。')+'\n### 扩品候选\n'+('\n'.join(expansion) or '暂缺高核销门店。')+
              '\n> '+note)
        if a.get('full_report'):pass
        elif observations:
            text='\n'.join(observations)+'\n已知数据不能证明关店或其他原因，请核实营业时间、预约和退款情况。\n> 本地仿真周表 '+latest
        elif re.search('扩品',wording) and '方案' not in wording:
            text='本地仿真 '+latest+' 扩品候选按本周核销金额从高到低排列。\n\n'+('\n\n'.join(expansion) or '暂无符合条件的门店。')
        elif re.search('实际核销.*精确|自然月.*精确|精确总额',wording):
            text=f'无法确认 {month} 至今精确的自然月核销总额。'+note+'请补充当月 1 日起逐日核销与退款明细。'
        elif re.search('风险|下单很多|低核销',wording) and '明天' not in wording:
            text='按本地仿真周表，下单至少 20 单且核销率低于 50% 的门店如下。\n\n'+('\n\n'.join(risk) or '本周未发现。')
        elif re.search('日均|每天|一天得',wording) and left>0:
            text=f'按本地仿真数据，剩余 {left} 天，每天至少需核销 {daily:,.2f} 元，日均金额向上取整到分。\n\n'+plan+'\n\n'+note
        elif re.search('只下单|没核销|未核销',wording):
            text='只下单不算动销，需要有实际核销。不能虚报达标。\n'+text
        return dict(markdown=text,month=month,total_days=total,days_left=left,active=len(active),target_active_merchants=target,
                    target_monthly_gmv=goal,gmv=current,gap=unfilled/100,daily=daily,elapsed=elapsed,active_gap=active_gap,
                    gmv_pct=gmv_pct,active_pct=shop_pct,risk=risk,expansion=expansion,note=note,plan=plan,week=latest)
