"""主 Agent、网页和本机终端共用同一组工具。"""
import json,sys,re,sqlite3
from pathlib import Path
from contextlib import closing
sys.path.insert(0,str(Path(__file__).resolve().parent))
from store import DB,connect
from battlecard import SubAgent1_PreCallBattlecard,category
from visits import SubAgent2_DailyVisitTracker,priority
from compliance import SubAgent3_ComplianceAndRoleplay
from radar import SubAgent4_MonthlyKpiRadar

class MainWorkstationAgent:
    def __init__(self,path=DB):
        self.path=path
        self.tools={'card':SubAgent1_PreCallBattlecard(),'visit':SubAgent2_DailyVisitTracker(),
                    'compliance':SubAgent3_ComplianceAndRoleplay(),'radar':SubAgent4_MonthlyKpiRadar()}

    @staticmethod
    def route(text):
        if re.fullmatch(r'\s*[mM]\d{3,}[\s，,。]*(?:(?:帮我)?(?:弄|办|处理|搞)(?:一下|下)?)?[。！! ]*',text):
            raise ValueError('请说明是查数据、做进店卡还是整理跟进。')
        if re.search('陪练|扮演|模拟老板|练话术',text):return 'roleplay'
        if re.search('预审|违禁|合规|准入|过审|审查套餐|审核文案|违规吗',text):return 'compliance'
        if re.search('kpi|月底|冲刺|月度|目标缺口|gmv目标',text,re.I):
            if re.search('不用|不要|不必|无需|只算|仅算|仅查|只查|只答',text) or ('扩品' in text and not re.search('明日|明天|话术|跑店',text)):
                return 'radar'
            return 'plan' if re.search('优先|跟进|哪几家|聊|话术|沟通|计划|安排|策略|方案|明天',text) else 'radar'
        if re.search('今天跑|拜访纪要|跟进纪要|跟进记录|走访|记一下|记录拜访|今天拜访|今天去了|日结|拜访记录|整理纪要',text): return 'visit'
        if re.search(r'攻防|进店|话术|怎么聊|怎么谈|拜访|破冰|商圈|沟通|[mM]\d{3}',text):return 'card'
        raise ValueError('请说明要准备进店、整理拜访、预审套餐、练习对话还是测算 KPI。')

    def run(self,request):
        if not isinstance(request,dict):raise ValueError('请求格式有误。')
        a=dict(request)
        text=a.get('text','').strip()
        op=a.get('op','auto')
        if op=='clarify':
            return dict(ok=False,needsConfirmation=True,error=str(a.get('question') or '请先确认任务。')[:256])
        if op=='auto':
            op=self.route(text)
            if op=='roleplay' and not a.get('category'):a['category']=category(text)
        if op in ('plan','radar') and re.search(r'忘写.{0,2}单位|单位.{0,5}(?:忘|不明|没写|未定|待确认)|还没定|未选定|尚未选|没确定|没选|选定一套再|先确认.{0,4}再算',text):
            raise ValueError('请先确认金额单位和选用的目标，再测算与排店。')
        if op=='roleplay':op='compliance';a['mode']='roleplay'
        write=op=='save'
        if write:op='visit'
        if op not in (*self.tools.keys(),'plan','dashboard'):raise ValueError('未知任务。')
        if len(text)>6000:raise ValueError('一次最多处理 6000 字。')
        with closing(connect(self.path,not write)) as db,db:
            if write:db.execute('BEGIN IMMEDIATE')
            path=[op]
            if op in ('dashboard','plan'):
                path=['radar','visit']
                summary=self.tools['radar'].run(db,{**a,'full_report':True})
                stores=priority(db,summary['week'])
                picks=[{k:m[k] for k in ('merchant_id','merchant_name','main_price_band','weekly_orders','order_count','days_stagnant','category','district')} for m in stores]
                result={**summary,'picks':picks,'stores':db.execute('SELECT count(*) FROM merchants').fetchone()[0]}
                if op=='plan':
                    # 扩品榜不等于可推广名单。联合方案只展示本次入选门店的话术。
                    report=summary['markdown'].split('\n### 扩品候选\n',1)[0]
                    report=report.replace('已上架零核销门店','已上架且核销待提升的门店')
                    parts=[report,'## '+('下一期 · ' if summary['days_left']==0 else '')+'明日跟进顺序']
                    if len(picks)==1:parts.append('本次仅有 1 家符合推广条件，没有第二家。只列这家门店和对应话术。')
                    result['scripts']=[]
                    if picks:path.append('card')
                    for i,m in enumerate(picks,1):
                        card=self.tools['card'].run(db,{'merchant':m['merchant_id']})
                        proof=('尚无周数据，下单和核销均未知，不能当作 0。先核对是否已有首单并补充该周明细' if m['order_count'] is None else
                              f"下单 {m['order_count']} 单，核销 {m['weekly_orders']} 单")
                        signal=('核实后再决定跟进方式' if m['order_count'] is None else
                                '看套餐详情和价格，核实可试卖的时段' if not m['order_count'] else
                                '先核对预约路径，争取首单到店' if not m['weekly_orders'] else
                                '核对已购未到店的原因和可约时段')
                        line=card['scripts'][0]
                        parts.extend([f"### {i}　{m['merchant_id']} · {m['merchant_name']}",proof+'。'+signal+'。','> '+line])
                        result['scripts'].append(line)
                    if not picks:parts.append('暂无可直接推广的上架门店，名单与推广话术均为空。先核对在审、资质驳回和下架原因。')
                    if len(picks)!=len(result['scripts']):raise ValueError('候选门店与话术数量不一致。')
                    result['candidates']=[dict(merchant_id=m['merchant_id'],merchant_name=m['merchant_name'],
                        week=summary['week'],order_count=m['order_count'],redeemed_orders=m['weekly_orders'],
                        data_status='missing' if m['order_count'] is None else 'observed',script=line)
                        for m,line in zip(picks,result['scripts'])]
                    for ref in dict.fromkeys(re.findall(r'(?i)M\d{3,}',text.upper())):
                        if any(p['merchant_id']==ref for p in picks):continue
                        m=db.execute('SELECT audit_status,stage FROM merchants WHERE merchant_id=?',(ref,)).fetchone()
                        if not m:parts.append(f'核查 · {ref} 查无档案，先核对编号。')
                        elif m['audit_status']!='审核通过':
                            parts.append(f"排除 · {ref} 当前为{m['audit_status']}，不可直接推广。核对违规或补件原因，更正实际项目及文案，重新通过审核并确认在售后再评估。")
                        else:parts.append(f'核查 · {ref} 未排入本次优先名单。')
                    parts.append('> '+summary['note'])
                    result['markdown']='\n'.join(parts)+'\n> 依据 · 本地生活商家库 / 周明细、门店档案与类目规则。话术仅供复制，未发送。'
            elif op=='visit':result=self.tools[op].run(db,a,write)
            else:result=self.tools[op].run(db,a)
            return dict(ok=True,route=path,**result)

def main():
    try:
        r=MainWorkstationAgent().run(json.loads(sys.stdin.read()))
    except ValueError as exc:
        r={'ok':False,'error':str(exc) if not str(exc).isascii() else '请检查输入的数值、文本或材料。'}
    except sqlite3.IntegrityError:
        r={'ok':False,'error':'已有同名门店或内容冲突，未保存。请用编号或不同商圈区分。'}
    except Exception:
        r={'ok':False,'error':'处理未完成，请检查输入和本机商家库。'}
    print(json.dumps(r,ensure_ascii=False))

if __name__=='__main__':main()
