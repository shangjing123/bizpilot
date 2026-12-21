"""原资料库与云帆查询工具共用的只读入口。"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from store import connect,encode,records,STAGES,DB,guidance
from array import array
from collections import Counter
from contextlib import closing
import json,math,re,unicodedata

def normalized(s):
    return re.sub(r'[\W_]+','',unicodedata.normalize('NFKC',s).lower())

def terms(s):
    s=normalized(s)
    return {s} if len(s)<2 and s else {s[i:i+n] for n in (2,3) for i in range(len(s)-n+1)}

def cosine(a,b):
    if not a or len(a)!=len(b): return 0.0
    d=math.sqrt(sum(x*x for x in a)*sum(y*y for y in b))
    return sum(x*y for x,y in zip(a,b))/d if d else 0.0

def search(db,query,limit=7):
    q=normalized(query)
    if not q: return {'results':[],'mode':'empty'}
    chunks=list(records(db))
    cache={row[0]:row[1] for row in db.execute('SELECT fingerprint,embedding FROM kb_chunks WHERE embedding IS NOT NULL')}
    vec=encode([query])[0] if cache else []
    words=terms(query)
    corpus=[terms(r['title']+r['section']+r['keywords']+r['body']) for r in chunks]
    df=Counter(t for doc in corpus for t in doc)
    weights={t:math.log((len(chunks)+1)/(1+df[t]))+1 for t in words}
    norm=sum(weights.values()) or 1
    results=[]
    # 先确认门店标识，避免相似门店相互串档。只从当前快照投影文档。
    ids=set(re.findall(r'm\d{3,}',q))
    selected={m['merchant_id'].lower() for m in db.execute('SELECT merchant_id,merchant_name FROM merchants')
              if normalized(m['merchant_name']) in q or normalized(m['merchant_name'])[:3] in q}
    requested=ids or selected
    # 中文句向量在短问句之间常有较高的背景相似度，先限定相关业务范围再排位。
    categories=set()
    for category,pattern in [
            ('餐饮','餐饮|饭店|吃饭|餐馆|烧烤|面包|美食|火锅|酒馆|外卖|奶茶|饮品|烘焙|堂食|食品|饮料'),
            ('丽人','丽人|美甲|美睫|美容|美发|水光针|热玛吉|皮肤管理|玻尿酸|注射'),
            ('休闲娱乐','休闲娱乐|ktv|唱歌|歌厅|卡拉ok|足疗|足浴|洗脚|棋牌|洗浴|采耳|按摩|spa')]:
        if re.search(pattern,q): categories.add(category)
    permits=bool(re.search('要办|办啥|证照|证件|办证|资质|执照|许可证|许可|入驻|需要什么证|什么材料',q))
    fees=bool(re.search('佣金|抽成|收几个点|抽几个点|手续费|费率|服务费|扣点|抽佣|提成',q))
    deny=bool(re.search('违规|红线|能上架|禁用|改名|水光针|热玛吉|玻尿酸|注射|医美',q))
    for r,doc in zip(chunks,corpus):
        slug=r['doc_id'].removeprefix('local-').lower()
        if requested and slug not in requested: continue
        title=normalized(r['title'])
        exact= q in title or q in normalized(r['body']+r['keywords'])
        common=words & doc
        lex=sum(weights[t] for t in common)/norm
        data=cache.get(r['fingerprint'])
        semantic=cosine(vec,array('f',data)) if data else 0
        rule=slug=='category_rules'
        relevant=rule and any(r['section'].startswith(c) for c in categories)
        if not (exact or common or requested or relevant and (fees or permits or semantic>.7)): continue
        score=lex*1.7+semantic*.68+(.55 if exact else 0)
        if relevant: score+=.34
        if rule and (not categories or relevant):
            if fees and re.search('费率|服务费',r['section']): score+=1.65
            if permits and re.search('入驻证照|KTV 证照|卫生许可',r['section']): score+=1.55
            if deny and '医美' in r['section']: score+=.7
        if slug=='prohibited_words' and exact: score+=.65
        if '动销明细' in r['section'] and '本周' in r['section'] and '上周' not in q: score+=.06
        if '拜访纪要' in r['section'] and re.search('跟进|历史|记录|拜访|纪要',q): score+=.72
        if q in title and r['position']==0: score+=1.2
        if slug in ('category_rules','prohibited_words') and not requested:
            if any(w in q for w in ['规则','多少','证件','资质','费率','扣点','上架','条件','抽成','需要','执照','违规','红线','禁用','办证']): score+=.23
            if any(w in q and w in normalized(r['keywords']+title+r['section']) for w in ('美甲','餐饮','ktv','火锅','足浴','美容','娱乐','丽人')): score+=.24
        if ('核销' in q or '下单' in q or 'gmv' in q) and '动销明细' in r['section']: score+=.30
        if requested and '本周' in q and '上周' not in q and '上周' in r['section']:continue
        if requested and '上周' in q and '本周' not in q and '本周' in r['section']:continue
        if '本周' in q and '本周' in r['section']: score+=.36
        if requested and '本周' in q and '尚无本周明细' in r['body']:score+=1.1
        if ('上周' in q and '上周' in r['section']): score+=.36
        if ('目标' in q or 'kpi' in q) and slug.startswith('kpi-'): score+=1.2
        results.append(dict(id=r['doc_id'],title=r['title'],section=r['section'],index=r['position'],
                            content=r['body'],score=round(score,4),semantic=round(semantic,4)))
    results.sort(key=lambda r:-r['score'])
    if results:
        threshold=0 if requested else max(.19,results[0]['score']*.43)
        results=[r for r in results if r['score']>=threshold]
    return {'results':results[:limit],'mode':'关键词 + 中文语义' if vec else '关键词'}

def shelf(db):
    docs={}
    for r in records(db):
        docs.setdefault(r['doc_id'],dict(id=r['doc_id'],title=r['title'],local=True,status='completed'))
    return {'id':'local-merchants','name':'本地生活商家库','description':'规则、门店档案与月度目标 · 仿真','docs':list(docs.values())}

def read_doc(db,doc):
    offset=0
    found=[]
    for r in records(db):
        if r['doc_id']!=doc: continue
        s=r['body']
        found.append(dict(index=r['position'],content=s,start=offset+1,end=offset+len(s)))
        offset+=len(s)
    if not found: raise LookupError('资料不存在')
    return {'chunks':found,'total':len(found)}

def pipeline(db):
    items=[]
    for row in db.execute('SELECT * FROM merchant_pipeline ORDER BY stage,merchant_id'):
        m=dict(row)
        m['next_action']=guidance(m)
        m['stage_name']=STAGES[m['stage']]
        items.append(m)
    return {'items':items,'reference_date':db.execute("SELECT value FROM kb_meta WHERE key='reference_date'").fetchone()[0],
            'stages':STAGES,'metrics':db.execute('SELECT count(*) FROM weekly_sales_metrics').fetchone()[0],
            'visits':db.execute('SELECT count(*) FROM visit_follow_up_logs').fetchone()[0],
            'targets':db.execute('SELECT count(*) FROM kpi_targets').fetchone()[0]}

def run(req,db_path=DB):
    q=str(req.get('query','')).strip()
    if len(q)>256: raise ValueError('查询长度超过限制')
    with closing(connect(db_path)) as db:
        op=req.get('op')
        if op=='list': result={'library':shelf(db)}
        elif op=='document': result=read_doc(db,q)
        elif op=='pipeline': result=pipeline(db)
        elif op=='search':
            from facts import direct_answer
            result=search(db,q,10)
            answer=direct_answer(db,q,result['results'])
            if answer:result['answer']=answer
        else: raise ValueError('不支持的操作')
        return {'ok':True,'source':'商拓副驾 · 本地生活商家库（仿真）',**result}

if __name__=='__main__':
    try:
        req=json.loads(sys.stdin.read()) if len(sys.argv)==1 else dict(op=sys.argv[1],query=' '.join(sys.argv[2:]))
        print(json.dumps(run(req),ensure_ascii=False))
    except Exception:
        print(json.dumps({'ok':False,'error':'商家库不可用，请核对查询或检查本机数据。'},ensure_ascii=False))
