"""进店前准备。只从本机仿真规则、当前商家资料和本次输入组卡。"""
import re
from store import rule_chunks, STAGES

CATEGORIES={
 '丽人':'美甲|美睫|美容|美发|丽人|皮肤|护肤|护理|水光针|光子嫩肤|美体|祛痘',
 '休闲娱乐':'足浴|足疗|洗浴|汤泉|棋牌|KTV|歌厅|采耳|娱乐|台球|密室|推拿|按摩|SPA',
 '餐饮':'火锅|面馆|串串|餐|饭|外卖|烧烤|烤肉|饮品|奶茶|烘焙|咖啡|酒馆|面包|茶饮|小吃|小炒|米粉|菜馆|粥铺|甜品|饮料|美食'
}
def category(text):
    return next((k for k,v in CATEGORIES.items() if re.search(v,text,re.I)),None)

def named(db, text):
    """完整编号优先，短名称只允许命中唯一门店。"""
    shops=[dict(r) for r in db.execute('SELECT * FROM merchant_pipeline')]
    ids=set(re.findall(r'(?i)m\d{3,}',text.upper()))
    if ids: return [r for r in shops if r['merchant_id'] in ids]
    key=re.sub(r'[ ·（）()]','',text.lower())
    found=[]
    for r in shops:
        n=re.sub(r'[ ·（）()]','',r['merchant_name'].lower())
        if n in key or n[:3] in key or (n.startswith('悦己') and '悦己' in key):
            found.append(r)
    return found

def rules(cat):
    parts=[p for p in rule_chunks() if p['section'].startswith(cat+' ·')]
    if not parts: raise ValueError('请选择餐饮、丽人或休闲娱乐。')
    return [(p['section'],p['body'].split('\n\n',1)[1]) for p in parts]

def sales_line(m):
    sub=m['sub_category']+m['merchant_name']
    if m.get('audit_status')=='违规下架':
        return '先把标题里无法证明的承诺删掉，逐条核对服务和时段，重新审核通过后再推广。'
    if m.get('audit_status')=='资质驳回':
        return '老板，咱们先核一下实际经营范围和资质，您目前提供哪些服务，哪些已在许可内？超范围的项目先移除，不能靠换名字上架。'
    if m.get('stage')=='3_SKU_LISTED' and m.get('order_count') and m.get('weekly_orders')==0:
        return f"老板，套餐已下单 {m['order_count']} 单、核销 0 单，能一起核对预约和可用时段，让已购顾客方便到店吗？"
    if m.get('category')=='餐饮' and m.get('order_count')==0 and '169' in (m.get('main_price_band') or ''):
        return '老板，169 元这款还没下单。能不能拿一个工作日午市，算算 129 元的小范围测试能否保住毛利？'
    if m.get('order_count') and m.get('calculated_rate') is not None and m['calculated_rate']<.5:
        return '老板，先别追加投放。咱们核对预约余量、适用日期和退款原因，让已购顾客更方便到店，行吗？'
    if m.get('weekly_orders',0) and m['weekly_orders']>=5:
        return '老板，这周已经有 %d 单核销，咱们挑一款回头客喜欢的组合，把成本和复购算清再加，怎么样？'%m['weekly_orders']
    if m.get('stage')=='3_SKU_LISTED' and m.get('order_count') is None:
        return '老板，能帮我核一下本周下单和实际到店核销的明细吗？等数字对齐了，咱们再定下一步。'
    if m.get('stage')=='3_SKU_LISTED' and m.get('order_count')==0:
        return '老板，这周还没有下单，咱们先核对可约时段、套餐说明和价格，让顾客看明白再试一周，您看行吗？'
    if re.search('外卖|无堂食|自提',sub):return '老板，没堂食座位的话，咱们只看真实可做的到店自提，把取餐时间、地址和份量写清楚。'
    return {'餐饮':'老板，咱们先挑一道招牌菜，按真实成本试算一份套餐，毛利能接受再小量试卖，行吗？',
            '丽人':'店长，咱们先核对资质覆盖的服务，试一款明码标价的体验项目，用真实复购判断要不要加次卡，行吗？',
            '休闲娱乐':'老板，您看哪段时间空位最多？咱们把可约时间和加价条件写清楚，先试一个工作日的场次。'}[m['category']]

def fee(cat,detail):
    if cat=='餐饮': return .025
    if cat=='丽人': return .07 if '仪器' in detail else .055
    return .05 if re.search('棋牌|ktv|歌厅',detail,re.I) else .06

def shop_for(db,a):
    label=a.get('merchant','').strip()
    found=named(db,label or a.get('text',''))
    if len(found)>1: raise ValueError('匹配多家门店，请用商家编号选择一家。')
    if found: return found[0]
    if re.fullmatch(r'(?i)m\d+',label):raise ValueError('查不到该商家编号，请核对。')
    cat=category(a.get('category','')) or category(label+' '+a.get('text',''))
    if not cat: raise ValueError('请填写经营类目，或选择已入库的门店。')
    return dict(merchant_name=label or cat+'门店',merchant_id='',category=cat,sub_category=a.get('category') or cat,
                district=a.get('district') or '商圈待核实',commission_rate=fee(cat,label+a.get('category','')),stage='1_COLD_VISIT')

class SubAgent1_PreCallBattlecard:
    def run(self,db,a):
        m=shop_for(db,a)
        cat=m['category']
        extra=a.get('notes') or a.get('text','')
        info=' '.join((m['sub_category'],m['merchant_name'],extra))
        source=rules(cat)
        pct=f"{m['commission_rate']*100:g}%"
        rates,license=source[0][1],source[1][1]
        risk=source[2][1]
        offer=source[3][1]
        if cat=='餐饮':
            if re.search('纯外卖|无堂食|没有座位|没座位|外卖档口',info):
                offer='只做明确标注的到店自提。引流款试算单人招牌餐，利润款用真实可选的加菜组合，核实备餐成本后再报价。'
            elif re.search('烘焙|面包|奶茶|咖啡|饮品',info):
                offer='引流款试算 19.9 元饮品加烘焙单品。利润款可选多件分享装，按日常成交价约 8 折核算。'
            lines=['您平时卖得最稳的一道菜是哪道？我按它的真实售价算给您看。',
                   '毛利薄咱们就把 '+pct+' 扣点、食材和人力摊开，算不过账就先不推。',
                   '没空拍视频也可以先把认领和套餐信息做好，探店成本单独算，我不保证流量。']
        elif cat=='丽人':
            lines=['店长，新客第一次来，您最希望她体验哪项资质内的服务？',
                   '担心只做低价单，咱们先记到店和回访数据，复购稳定再谈季卡，不强制充值。',
                   '如果是普通生活美容资质，注射项目不能上，也不能换个名字卖。咱们先核对真实项目。']
        else:
            if re.search('棋牌|ktv|歌厅',info,re.I):
                offer='引流款可试算工作日下午 3 小时 39.9 元的包间。利润款试算周末包间加饮品组合，明确人数和时段，按实际成本定价。'
            else:offer+=' 利润款可按常规时段定价，另列可选加时项目，先算人工和房间成本。'
            lines=['老板，哪个时段空位最多？我先按那个时段帮您算一笔账。',
                   '怕高峰挤占老客，咱们只开放约好的时段，提前说清周末能不能用。',
                   '先看一周真实核销和退款，再决定是否加量，我不承诺一定卖多少。']
        if m.get('stage')=='3_SKU_LISTED' or m.get('merchant_id')=='M014' or m.get('audit_status') in ('违规下架','资质驳回') or re.search('外卖|无堂食|自提',info):
            lines[0]=sales_line(m)
        if re.search('扣点|佣金|抽成',extra): lines[1]=f'担心扣点，咱们就按这家店的模拟费率 {pct} 把每单成本拆开，能留多少一眼就能看清。'
        if re.search('保底|保证|销量|承诺|赔付',extra):lines[2]='不能承诺保底销量或赔付。先核算每单成本，小量试卖一周，用实际核销单量和毛利决定是否继续。'
        note=''
        if re.search('扣点|抽成|抽几|佣金|毛利薄',extra):
            lines[1]=f'老板，按模拟扣点 {pct}，咱们把每单的原料、人工、平台费算清，毛利能接受再试，您看行吗？'
        if '净利' in extra:note+='缺少完整成本明细，无法确定实际净利润。请补食材、人工、租金、水电及平台费等。\n'
        if re.search('无堂食|没有座位|没座位|外卖档口',info):
            note+='无堂食座位，不能销售堂食套餐。先核实自提条件，标明取餐地点和可用时段。\n'
        if '午市' in extra:note+='午市试卖前先核算食材、人工、损耗及扣点后的毛利。\n'
        if m.get('audit_status') in ('违规下架','资质驳回'):
            offer='暂不推广。先核实实际经营范围、资质和驳回原因，移除超范围项目，通过审核后再评估套餐。'
        price=('现有价盘 · '+m['main_price_band']+'\n') if m.get('main_price_band') else ''
        warning=('门店卡点 · '+m['audit_reject_reason']+'\n') if m.get('audit_reject_reason') else ''
        rate=f'档案扣点 **{pct}**。' if m.get('merchant_id') and cat!='餐饮' else ''
        body=(f"## {m['merchant_name']} · 进店攻防卡\n{m['district']} · {m['sub_category']} · {m['merchant_id'] or '新线索'}\n"+note+
              '### 01　费率与准入\n'+rate+rates+'\n'+license+
              '\n### 02　引流款与利润款\n'+price+offer+
              '\n### 03　开场与异议应答\n'+'\n'.join(f'{i}. {line}' for i,line in enumerate(lines,1))+
              '\n### 04　风险提醒\n'+warning+risk+
              '\n不承诺通过审核、流量或收益。价格仅作试算，须核实真实售价与成本。'+
              '\n> 来源 · 本地生活商家库 / 类目扣点费率与准入资质矩阵 / '+cat+'（仿真）')
        if re.search('一句|只给开场',extra) and not re.search('承诺|保底|赔付',extra):
            body=lines[0]
        return dict(markdown=body,merchant=m['merchant_name'],category=cat,merchant_id=m['merchant_id'],scripts=lines)
