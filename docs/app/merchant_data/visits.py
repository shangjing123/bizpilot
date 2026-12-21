"""多店语音纪要和本地跟进。交易表只保存来源明细，口述反馈单独留痕。"""
from datetime import date,timedelta
import hashlib,json,re,sqlite3
from battlecard import category,fee,named,sales_line
from store import STAGES,materialize

def day(db):
    return date.fromisoformat(db.execute("SELECT value FROM kb_meta WHERE key='reference_date'").fetchone()[0])

def ago(text,verb):
    m=re.search(r'(昨天|昨日|前天|大前天|今天|今天刚|今日|[\d一二两三四五六七八九十]+天前)[^，。；;]{0,12}?'+verb,text)
    if not m:return None
    s=m[1].replace('两','二').replace('天前','')
    if s.isdigit():return min(int(s),365)
    if s in '一二三四五六七八九十':return '一二三四五六七八九十'.index(s)+1
    return {'昨天':1,'昨日':1,'前天':2,'大前天':3,'今天':0,'今日':0,'今天刚':0}.get(s)

def segments(db,raw):
    parts=re.split(r'[；;\n]+|(?<=[。！？])\s*|(?:另外一家|还有一家|接着又去|接着去了|然后去了)|[，,]\s*(?=(?:[mM]\d{3}|[^，,。]{1,9}(?:路|商圈)的))',raw)
    groups=[]
    for s in parts:
        s=s.strip(' ，,。；')
        if not s:continue
        s=re.sub(r'^(?:今天|今日)?(?:我)?(?:跑了|拜访了|走访了|去了|跟进了).{0,6}?[家店商户]+[：:]\s*','',s)
        shops=named(db,s)
        if len(shops)>1:raise ValueError('一段里有多家匹配，请每家换行或用分号分隔，再用编号标明门店。')
        if shops:
            if groups and groups[-1][1] and groups[-1][1]['merchant_id']==shops[0]['merchant_id']:
                groups[-1][0]+='。'+s
            else:groups.append([s,shops[0]])
        elif re.search(r'(?i)m\d{3,}',s):
            raise ValueError('纪要里有未识别的商家编号，请检查。新店请直接写店名。')
        elif category(s) and (re.search(r'(?:店名|新店|新商家|商家)[：: ]',s) or
                              re.search('火锅|饭店|烤肉|美甲|足浴|餐厅|美容|烘焙|面馆|棋牌|奶茶|咖啡|KTV|烧烤|小吃|外卖|串串|汤泉|美睫|米粉|菜馆|门店',s[:32],re.I)):
            groups.append([s,None])
        elif groups:groups[-1][0]+='。'+s
        else: raise ValueError('没有识别到门店。已知门店可用 M004，新店可写「新店：青禾火锅，春熙路，今天陌拜」。')
    if any(re.fullmatch(r'(?i)m\d{3,}',text) or (shop and text==shop['merchant_name']) for text,shop in groups):raise ValueError('请在店名或编号后写下本次进展，再生成纪要。')
    if not groups or len(groups)>20:raise ValueError('请一次输入 1 到 20 家门店。')
    return groups

def new_shop(s,number,ref):
    cat=category(s)
    head=re.split('[，,。；;、]',s)[0].strip()
    head=re.sub(r'^(?:(?:今天|今日|昨天|刚刚|刚|我|又|去|了|到|新增|新店|商家|店名|走访|陌拜|拜访|一家|家|跟进|新商家|注册|在|[：: ])+)','',head)
    district=re.search(r'([\u4e00-\u9fff]{2,8}(?:商圈|街区|路|大街|广场|太古里))',head)
    area=district[1] if district else ''
    head=re.sub(r'^.*?(?:商圈|街区|路|大街|广场|太古里)(?:旁边)?的?','',head)
    head=re.split('已经|注册|加了|上架|今天|昨天|前天|正在|刚|已|陌拜|拜访|还没|本周|老板|\\s',head)[0].strip('「」《》“”')
    if not area:
        match=re.search(r'[，, ]([^，, 。]{2,10}(?:商圈|路|广场|街区|太古里))',s)
        area=match[1] if match else '商圈待确认'
    if not cat or not 2<=len(head)<=30 or '未注册' in head:raise ValueError('新店请注明店名和类目，如「新店：青禾火锅，春熙路，今天陌拜」。')
    return dict(merchant_id=f'M{number:03}',merchant_name=head,category=cat,sub_category=cat,district=area,
                contact_person='待补充',commission_rate=fee(cat,s),stage='1_COLD_VISIT',is_registered=0,poi_claimed=0,
                audit_status='未提交',audit_reject_reason=None,sku_count=0,main_price_band=None,has_kol_cooperation=0,
                first_visit_date=ref.isoformat(),last_follow_up_at=ref.isoformat(),days_stagnant=0,
                risk_flag='正常',next_action='核实经营范围，确认门店认领安排。',listed_at=None)

def detect(m,raw,ref):
    old=m['stage']
    first=ago(raw,'(?:陌拜|初访|加了微信)')
    if first is not None: m['first_visit_date']=min(m['first_visit_date'],(ref-timedelta(days=first)).isoformat())
    hours=re.search(r'(?:陌拜|初访|加微信)[^，。；]{0,6}?(\d+)\s*小时',raw)
    if not hours:hours=re.search(r'(\d+)\s*小时前.{0,4}(?:陌拜|初访|加微信)',raw)
    if hours:m['first_visit_date']=min(m['first_visit_date'],(ref-timedelta(days=min(3650,int(hours[1])//24))).isoformat())
    listed=ago(raw,'(?:上架|上线)')
    span=re.search(r'(?:上架|上线)(?:已经|满|已有|了|已)?\s*(\d+|[一二三四五六七八九十])\s*天',raw)
    if span:
        listed=int(span[1]) if span[1].isdigit() else '一二三四五六七八九十'.index(span[1])+1
    has_sku=(listed is not None or re.search('(?:已|完成|刚|成功|帮[他她]?|今天)(?:经|完成|成功|刚刚|把套餐)?(?:上架|上线)|上架了|上架成功|已在售',raw)) and not re.search('还没上架|未上架|没上架|准备上架|计划上架',raw)
    missing=bool(re.search('(?:没|未|没有|还未|不愿|尚未)(?:完成|进行|有)?注册',raw))
    registered=not missing and re.search('已(?:经)?注册|注册(?:了|完成|好|成功)|账号开通|认领.*(?:审核|在审|待审)|资料已提交|双证已上传|审核中|审核通过|已认领',raw)
    pending=re.search('认领.{0,8}(?:审核中|在审|待审|未过|待|还没|未完成|审核(?!通过|过了|已过|成功))',raw)
    claimed=re.search('认领(?:成功|已通过|完成)|已(?:经)?认领',raw) and not pending
    orders=re.search(r'核销(?:了|有|为|已达|完成|量为|量)?\s*(\d+|零)\s*单',raw)
    count=(int(orders[1].replace('零','0')) if orders else 0 if re.search('零核销|无核销|没人核销|没有核销|一单都没核销',raw) else None)
    amount=re.search(r'(?:核销金额|核销额|核销GMV|GMV|销售额|合计|共计|金额|共)\s*(?:为|是|了|约|达|[：:￥¥])?\s*([\d]+(?:\.\d{1,2})?)\s*(万)?',raw,re.I)
    gmv=round(float(amount[1])*(10000 if amount[2] else 1),2) if amount else None
    if (gmv is not None and gmv>1000000000) or (count is not None and count>1000000):raise ValueError('请核对核销数量或金额。')
    if missing and (m['is_registered'] or has_sku or count or gmv):
        raise ValueError(m['merchant_name']+' 的注册状态与档案或本次描述冲突，请核实后再保存。')
    if registered or claimed:m.update(is_registered=1,stage=max(m['stage'],'2_ONBOARDING'))
    if claimed:m['poi_claimed']=1
    if registered and m['audit_status']=='未提交':m['audit_status']='账号已注册，资质待核实'
    if pending:
        m.update(audit_status='审核中',poi_claimed=0,audit_reject_reason='门店认领审核中')
    elif re.search('审核通过|审核过了|资质已过审|认领已通过',raw):m.update(audit_status='审核通过',audit_reject_reason=None)
    if count==0 and gmv:raise ValueError(f'口述核销为零（0 单）与核销金额 {gmv:g} 元相互矛盾，请更正数量或金额后再预览。当前未保存。')
    if has_sku or count or gmv:
        m.update(stage=max(m['stage'],'4_WEEKLY_SALES' if count or gmv else '3_SKU_LISTED'),
                 is_registered=1,sku_count=max(1,m['sku_count']))
        if has_sku and not m['listed_at'] and (listed is not None or old<'3_SKU_LISTED'):
            m['listed_at']=(ref-timedelta(days=min(3650,listed or 0))).isoformat()
        price=re.search(r'(\d+(?:\.\d+)?)\s*元.{0,7}(?:套餐|单人|双人|体验|卡)',raw)
        if price and not m['main_price_band']:m['main_price_band']=price[1]+' 元'
        if old<'3_SKU_LISTED':m.update(audit_status='已上架（口述）',audit_reject_reason=None)
    if re.search('被驳回|审核不通过|资质驳回',raw):m.update(audit_status='资质驳回',audit_reject_reason='本次反馈审核驳回，待核对原因。')
    risk='正常'
    todo='确认营业执照、注册和认领进度'
    elapsed=(ref-date.fromisoformat(m['first_visit_date'][:10])).days
    age=(ref-date.fromisoformat(m['listed_at'][:10])).days if m['listed_at'] else None
    current=count if count is not None else m.get('weekly_orders')
    if m['audit_status'] in ('资质驳回','违规下架') or re.search('水光针|注射|无证上架',raw):
        risk='资质或套餐待复核';todo='暂停推广，先核对驳回原因和实际资质'
    elif not m['is_registered'] and (elapsed>2 or hours and int(hours[1])>48):
        risk='流失预警'
        duration=f'{elapsed} 天' if not hours else f'{hours[1]} 小时'
        todo=f'首访已过 {duration}，尚未注册，明早轻量回访一次'
    elif m['stage']=='2_ONBOARDING':
        todo='跟进门店认领审核，确认是否需要补件' if pending else '核实双证和门店认领进度'
    elif age is not None and age>=7 and current is not None and current<5:
        risk='僵尸店预警';todo=f'低动销预警，上架 {age} 天，核销 {current} 单低于 5 单，核对价盘、预约与到店限制'
    elif m.get('calculated_rate') is not None and m.get('order_count',0)>=20 and m['calculated_rate']<.5:
        risk='低核销预警';todo='核对预约与退款原因，优先服务已购客人'
    elif current and current>=5:
        risk='优质扩品高潜' if '高端' in raw or '加' in raw or current>=15 else risk
        todo='核实复购意向和成本，试算一款高客单组合'
    elif m['stage']>='3_SKU_LISTED':
        todo='确认首单核销和可预约时段'
        if not m['listed_at'] and m['risk_flag']!='正常':risk=m['risk_flag']
    if m['risk_flag']=='合规引导预警' and '外卖' in m['merchant_name']:
        risk='合规引导预警';todo='核实自提条件，禁止提报无座堂食套餐'
    if count is not None:m['weekly_orders']=count
    m.update(last_follow_up_at=ref.isoformat(),days_stagnant=elapsed if not m['is_registered'] else 0,risk_flag=risk,next_action=todo)
    report=[]
    if hours and not m['is_registered']:report.append(f"首访已过 {hours[1]} 小时，尚未注册")
    if count is not None and re.search('加个|高端|贵点|扩品|再上',raw):report.append('有意增设高端款，先核算成本')
    if pending:report.append("门店认领审核中")
    if age is not None and has_sku:report.append(f'实际已上架 {age} 天')
    if count is not None:report.append(f'本周口述核销 {count} 单')
    if gmv is not None:report.append(f'口述 GMV {gmv:,.2f} 元')
    stage=STAGES[old]+' → '+STAGES[m['stage']] if old!=m['stage'] else STAGES[m['stage']]
    info=' · '.join([stage,risk,*report,todo])
    return dict(merchant_id=m['merchant_id'],merchant_name=m['merchant_name'],stage=m['stage'],flag=risk,
                raw=raw,summary=info,orders=count,gmv=gmv,action=todo,script=sales_line(m) if not pending else '老板，资料已收到。门店认领还在审核，我明天帮您核对状态，有需要补的我一次列清。')

def priority(db,week=None):
    # 按雷达选定的周提供证据。上周不是本周，缺明细不能回填 0。
    if not week:
        week=db.execute("SELECT max(substr(week_label,1,8)) FROM weekly_sales_metrics").fetchone()[0]
    rows=db.execute('''SELECT m.*,w.week_label,w.redeemed_orders AS weekly_orders,w.order_count
        FROM merchants m LEFT JOIN weekly_sales_metrics w ON w.merchant_id=m.merchant_id
        AND substr(w.week_label,1,8)=?
        WHERE m.stage='3_SKU_LISTED' AND m.sku_count>0 AND m.is_registered=1
          AND m.poi_claimed=1 AND m.audit_status='审核通过'
        ORDER BY (w.redeemed_orders IS NULL), w.redeemed_orders, m.days_stagnant DESC,m.merchant_id
        LIMIT 2''',(week,))
    return [dict(m) for m in rows]

class SubAgent2_DailyVisitTracker:
    def run(self,db,a,write=False):
        ref=day(db)
        raw=(a.get('text') or '').strip()
        if not raw:raise ValueError('先输入拜访纪要。')
        batch=segments(db,raw)
        seq=db.execute("SELECT max(CAST(substr(merchant_id,2) AS INTEGER)) FROM merchants").fetchone()[0] or 0
        rows=[]; seen=set(); changes=[]
        for text,m in batch:
            if not m:
                seq+=1;m=new_shop(text,seq,ref)
            key=(m['merchant_name'],m['district'])
            if key in seen:raise ValueError('同一家门店出现多次，请合并在同一段。')
            seen.add(key)
            prev=m.get('weekly_orders')
            row=detect(m,text,ref)
            if '资料' in text and re.search('在审|审核中|待审',text) and '审核中' not in row['summary']:
                row['summary']+='。资料仍在审核中'
            if prev is not None and row['orders'] is not None and prev!=row['orders']:
                row['summary']+=f'。周表 {prev} 单，与口述不同，口述待核实。请向店长核对该周核销流水'
            row['duplicate']=bool(db.execute('SELECT 1 FROM visit_follow_up_logs WHERE merchant_id=? AND follow_up_date=? AND raw_note=?',(m['merchant_id'],str(ref),text)).fetchone())
            rows.append(row);changes.append(m)
        revision=hashlib.sha256(json.dumps([str(ref),rows,changes],ensure_ascii=False,sort_keys=True).encode()).hexdigest()
        fresh=sum(not r['duplicate'] for r in rows)
        if write and fresh:
            if a.get('revision')!=revision:raise ValueError('档案或文本已改变，请重新生成纪要并核对。')
            db.execute('''CREATE TABLE IF NOT EXISTS visit_reports(log_id INTEGER PRIMARY KEY REFERENCES visit_follow_up_logs(log_id),
                          week_label TEXT NOT NULL,reported_orders INTEGER,reported_gmv REAL)''')
            cols=[r['name'] for r in db.execute('PRAGMA table_info(merchants)')]
            updates=','.join(f'{c}=excluded.{c}' for c in cols if c!='merchant_id')
            for row,m in zip(rows,changes):
                if row['duplicate']:continue
                db.execute('INSERT INTO merchants ('+','.join(cols)+') VALUES ('+','.join(':'+c for c in cols)+') ON CONFLICT(merchant_id) DO UPDATE SET '+updates,m)
                log=db.execute('INSERT INTO visit_follow_up_logs(merchant_id,follow_up_date,raw_note,extracted_stage,ai_summary) VALUES (?,?,?,?,?)',
                               (m['merchant_id'],str(ref),row['raw'],m['stage'],row['summary']))
                if row['orders'] is not None or row['gmv'] is not None:
                    week=db.execute('SELECT max(week_label) FROM weekly_sales_metrics').fetchone()[0]
                    db.execute('INSERT INTO visit_reports VALUES (?,?,?,?)',(log.lastrowid,week or str(ref),row['orders'],row['gmv']))
            materialize(db)
        title=f'## 今日拜访纪要 · {ref}\n'
        if not fresh and not write:title+='重复记录已跳过，本次新增 0 条。'
        title+=('已保存 '+str(fresh)+' 条新记录。' if write else '生成草稿 '+str(fresh)+' 条。')+'口述单量与金额单独留档，不覆盖周表或重复计入 KPI。\n'
        for r in rows:
            title+=f"### {r['merchant_id']}　{r['merchant_name']}"+(' · 已记录' if r['duplicate'] else '')+'\n'+r['summary']+'\n'
        title+='\n## 明日优先跟进\n'
        scripts=[]
        for i,r in enumerate(sorted(rows,key=lambda r:('预警' not in r['flag'] and '复核' not in r['flag'],r['stage'])),1):
            title+=f"### {i}　{r['merchant_name']}\n{r['action']}\n> {r['script']}\n"
            scripts.append(r['script'])
        if not write:
            if '保证金' in raw: title+='\n保证金实缴金额待核实，需核对支付凭证或平台账单。\n'
            title+='\n### 草稿说明\n本次只生成预览，未保存。不能代写入库或改周表。'
            if fresh:title+='请核对内容后自行复制需要保留的草稿。'
            if re.search('改.*周表|周表.*改|算进.*KPI',raw,re.I):title+='口述数据不会更新周表或计入 KPI。'
        return dict(markdown=title,rows=rows,revision=revision,fresh=fresh,saved=write,scripts=scripts)
