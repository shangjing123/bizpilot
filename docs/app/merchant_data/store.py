"""云帆本地知识库。资料库、工作台和问答从同一 SQLite 快照取数。"""
from pathlib import Path
from contextlib import closing
from collections import Counter
from array import array
import json, os, math, re, hashlib, sqlite3, subprocess, unicodedata

BASE = Path(__file__).resolve().parent
KB = BASE.parent / 'knowledge_base'
DB = Path(os.environ.get('BIZPILOT_DB') or KB / 'merchant_pipeline.db')
ENCODER = BASE / '.build' / 'encode'
STAGES = dict(zip(('1_COLD_VISIT','2_ONBOARDING','3_SKU_LISTED','4_WEEKLY_SALES'),
                  ('已陌拜','入驻审核','套餐上架','已动销')))
TABLES = {
 'merchants': 'merchant_id,merchant_name,category,sub_category,district,contact_person,commission_rate,stage,is_registered,poi_claimed,audit_status,audit_reject_reason,sku_count,main_price_band,has_kol_cooperation,first_visit_date,last_follow_up_at,days_stagnant,risk_flag,next_action',
 'weekly_sales_metrics': 'merchant_id,week_label,exposure_count,click_count,order_count,redeemed_orders,redeemed_gmv,redemption_rate,refund_rate',
 'visit_follow_up_logs': 'merchant_id,follow_up_date,raw_note,extracted_stage,ai_summary',
 'kpi_targets': 'month_label,bd_name,target_active_merchants,target_new_signed,target_monthly_gmv,current_day_of_month,total_days_in_month'
}

def connect(path=DB, readonly=True):
    db = sqlite3.connect(Path(path).resolve().as_uri()+('?mode=ro' if readonly else '?mode=rwc'), uri=True,timeout=6)
    db.row_factory = sqlite3.Row
    db.execute('PRAGMA foreign_keys=ON')
    if readonly:
        db.execute('PRAGMA query_only=ON')
        db.execute('BEGIN')
    return db

def encode(lines):
    if not lines or not ENCODER.is_file():
        return [[] for _ in lines]
    try:
        result = subprocess.run([str(ENCODER)], input=json.dumps(lines,ensure_ascii=False), text=True,
                                capture_output=True,timeout=12,check=True,
                                env={'PATH':'/usr/bin:/bin','HOME':str(Path.home()),'LANG':'zh_CN.UTF-8'})
        rows = json.loads(result.stdout)
        if len(rows)==len(lines):
            return [array('f',v) for v in rows]
    except (OSError,ValueError,subprocess.SubprocessError):
        pass
    return [[] for _ in lines]

def piece(doc, title, section, body, tags=''):
    content = '## '+section+'\n\n'+body.strip()
    payload = (title+' '+section+' '+tags+' '+body).strip()
    return dict(doc_id='local-'+doc,title=title,section=section,body=content,keywords=tags,
                fingerprint=hashlib.sha256(payload.encode()).hexdigest())

def rule_chunks():
    for stem in ('category_rules','prohibited_words'):
        sections=(KB/(stem+'.md')).read_text().strip().split('\n## ')
        title=sections[0].splitlines()[0].lstrip('# ')
        for part in sections[1:]:
            name,tags,body=part.split('\n',2)
            yield piece(stem,title,name.replace(' | ',' · '),body,tags.removeprefix('检索词：').strip())

def guidance(row):
    # 留存样例原文以备核对，普通检索永远不推荐给违规服务换名。
    if row['merchant_id']=='M005':
        return '停止提报实际超范围项目。不得更名规避准入。仅核对并展示真实、资质覆盖的非医疗服务。'
    note=row['next_action']
    if '本周下单' in note:
        if row['order_count'] is None:return '本周缺少下单与核销明细，先补报表。'
        return f"本周下单 {row['order_count']} 单，实际核销 {row['weekly_orders']} 单。核对预约、到店和退款情况。"
    if re.search('本周核销|曝光[0-9]|上架满[0-9]|每周稳定核销',note):
        return '按对应周的下单、实际核销和退款明细复查，再确定跟进方式。'
    return note

def percent(x):
    return f'{x*100:.1f}%'

def check_progress(m, reference):
    """只标注有明细支持的状态，单独保留源数据标签。"""
    from datetime import date
    def elapsed(start):
        return (date.fromisoformat(reference)-date.fromisoformat(start[:10])).days
    if not m['is_registered'] and elapsed(m['first_visit_date'])>3:
        return '首访已超过 3 天，尚未注册'
    if m['weekly_orders']==0:
        if m['listed_at'] and elapsed(m['listed_at'])>=7:
            return '上架已满 7 天，本周零核销'
        return '本周零核销，尚无满 7 天的上架日期记录' if not m['listed_at'] else '本周零核销'
    if m['calculated_rate'] is not None and m['calculated_rate']<.45:
        return '按下单和核销明细复算，核销率低于 45%'
    return ''

def all_chunks(db):
    yield from rule_chunks()
    reference=db.execute("SELECT value FROM kb_meta WHERE key='reference_date'").fetchone()[0]
    for m in db.execute('SELECT * FROM merchant_pipeline ORDER BY merchant_id'):
        mid=m['merchant_id']
        label=mid+' · '+m['merchant_name']
        tags=' '.join((m['category'],m['sub_category'],m['district'],m['risk_flag']))
        body=(f"{m['category']} / {m['sub_category']} · {m['district']} · {m['contact_person']}\n"
              f"阶段为{STAGES[m['stage']]}，模拟扣点 {percent(m['commission_rate'])}。"
              f"账号{'已' if m['is_registered'] else '未'}注册，门店{'已' if m['poi_claimed'] else '未'}认领。\n"
              f"审核状态为{m['audit_status']}。{m['audit_reject_reason'] or ''}\n"
              f"套餐数 {m['sku_count']}，主力价格带 {m['main_price_band'] or '未提供'}。达人合作{'已对接' if m['has_kol_cooperation'] else '未对接'}。\n"
              f"首访 {m['first_visit_date']}，最近跟进 {m['last_follow_up_at']}，样例停滞 {m['days_stagnant']} 天。\n"
              f"样例标签为{m['risk_flag']}。历史跟进建议（不代表当前事实）：{guidance(m)}")
        if m['listed_at']:body+='\n已记录上架日期 '+m['listed_at']+'。'
        if m['stage'] in ('3_SKU_LISTED','4_WEEKLY_SALES') and m['week_label'] is None:
            body+='\n尚无本周明细，本周下单和实际核销均未知，不能算成零。'
        check=check_progress(m,reference)
        if check: body+='\n数据核对：'+check+'。'
        yield piece(mid,label,'门店档案与进度',body,tags+' 注册 证件 认领 风险 跟进')
        for w in db.execute('SELECT * FROM weekly_sales_metrics WHERE merchant_id=? ORDER BY week_label DESC',(mid,)):
            paid=w['order_count']
            actual=percent(w['redeemed_orders']/paid) if paid else '无下单，不计算'
            body=(f"曝光 {w['exposure_count']}，点击 {w['click_count']}，下单 {paid} 单，实际核销 {w['redeemed_orders']} 单。"
                  f"核销 GMV {w['redeemed_gmv']:,.2f} 元，样例核销率 {percent(w['redemption_rate'])}，按订单复算 {actual}，退款率 {percent(w['refund_rate'])}。下单笔数不能当作人数，未提供去重顾客数。")
            yield piece(mid,label,w['week_label']+' · 动销明细',body,tags+' 核销率 支付 下单 销量 退款率 核销金额')
        for log in db.execute('SELECT * FROM visit_follow_up_logs WHERE merchant_id=? ORDER BY follow_up_date DESC,log_id DESC',(mid,)):
            yield piece(mid,label,log['follow_up_date']+' · 拜访纪要',
                        '原始记录：'+log['raw_note']+'\n阶段：'+STAGES[log['extracted_stage']]+'\n摘要：'+log['ai_summary'],tags+' 拜访记录 沟通')
    for k in db.execute('SELECT * FROM kpi_targets ORDER BY month_label DESC'):
        body=(f"模拟负责人为{k['bd_name']}。动销目标 {k['target_active_merchants']} 家，新签上架目标 {k['target_new_signed']} 家，"
              f"月核销 GMV 目标 {k['target_monthly_gmv']:,.2f} 元。\n"
              f"冲刺演练使用第 {k['current_day_of_month']} 天 / 共 {k['total_days_in_month']} 天，剩余 {k['total_days_in_month']-k['current_day_of_month']} 天。"
              "此为模拟考核时钟，不能据此推断真实日期。周指标只覆盖部分周，不代表全月完成值。")
        yield piece('kpi-'+k['month_label'],k['month_label']+' · 月度 KPI 目标','考核目标与时间口径',body,'考核指标 目标 门店数 时间进度 月底冲刺 核销金额')

def records(db):
    seq=Counter()
    for item in all_chunks(db):
        key=item['doc_id']
        item['position']=seq[key]
        seq[key]+=1
        yield item

def materialize(db):
    prior={r[0]:r[1] for r in db.execute('SELECT fingerprint,embedding FROM kb_chunks WHERE embedding IS NOT NULL')}
    rows=list(records(db))
    missing=[r for r in rows if r['fingerprint'] not in prior]
    vectors=encode([r['title']+' '+r['section']+' '+r['keywords']+' '+r['body'][:110] for r in missing])
    for r,v in zip(missing,vectors):
        if v: prior[r['fingerprint']]=v.tobytes()
    # 只更新本模块维护的索引。业务表不重建。
    for r in rows:
        db.execute('''INSERT INTO kb_chunks(doc_id,position,title,section,body,keywords,fingerprint,embedding)
            VALUES (:doc_id,:position,:title,:section,:body,:keywords,:fingerprint,:embedding)
            ON CONFLICT(doc_id,position) DO UPDATE SET title=excluded.title,section=excluded.section,body=excluded.body,
            keywords=excluded.keywords,fingerprint=excluded.fingerprint,embedding=excluded.embedding
            WHERE excluded.fingerprint<>kb_chunks.fingerprint OR kb_chunks.embedding IS NULL''',
            dict(r,embedding=prior.get(r['fingerprint'])))
    current={(r['doc_id'],r['position']) for r in rows}
    stale=set(map(tuple,db.execute('SELECT doc_id,position FROM kb_chunks')))-current
    db.executemany('DELETE FROM kb_chunks WHERE doc_id=? AND position=?',list(stale))
    return len(rows),len(current),sum(r['fingerprint'] in prior for r in rows)

# 保留最初 18 家的原始资料，评测可以固定在旧样例上重跑。
