"""本地规则预审与四轮带教。用同一版规则校验练习和正式草稿。"""
import re
from battlecard import category,rules
from store import rule_chunks

PERMITS={
 '营业执照':r'营业执照|营业证|执照',
 '食品经营许可证或小餐饮备案':r'食品经营许可证|食品许可证|小餐饮登记证|小餐饮备案卡?|食品经营许可|食品证',
 '公共场所卫生许可证':r'公共场所卫生许可证|卫生许可证|卫生证',
 '娱乐经营许可证':r'娱乐经营许可证|娱乐许可证|娱乐证'
}
def has_doc(s,pattern):
    for part in re.split('[、，；。;,\n]',s):
        for m in re.finditer(pattern,part):
            before=part[max(0,m.start()-9):m.start()]
            after=part[m.end():m.end()+10]
            neg='没有|无|未提供|未办|未取得|缺少?|缺失|没办|待补|暂无|还没|未上传|不含|未提交|不具备|不提供|没拿到|未拿到|尚未'
            if re.search('(?:'+neg+')[ 的了有效]*$',before):continue
            if re.search('^(?:还|仍|已|正在|暂时|已经|尚|正在办理|还在|在|未|待|中|[（( ：:])*(?:过期|无效|办理|补办|办|申请中|没|缺|未|无|暂缺|待补|筹备|不全|不一致|失效)',after):continue
            if re.search(r'^(?:还在|待|中|未|尚未|缺失)',after):continue
            return True
    return False

def audit(a):
    title=(a.get('title') or '').strip()
    details=(a.get('details') or a.get('text') or '').strip()
    docs=a.get('documents','')
    if isinstance(docs,list):docs='、'.join(docs)
    cat=category(a.get('category','')) or category(title+' '+details)
    if not cat:raise ValueError('请选择需要预审的类目。')
    if not title and not details: raise ValueError('请提供拟发布的套餐标题或详情。')
    ref=rules(cat)
    content=title+' '+details
    compact=re.sub(r'[\s·，!！、\-_./]+','',content)
    kind=a.get('category','')+content+docs
    needed=['营业执照']
    if cat=='餐饮':needed.append('食品经营许可证或小餐饮备案')
    if cat=='丽人' or (cat=='休闲娱乐' and not re.search('棋牌',kind)):
        needed.append('公共场所卫生许可证')
    if cat=='休闲娱乐' and re.search('ktv|歌厅|卡拉ok|歌舞娱乐',kind,re.I):needed.append('娱乐经营许可证')
    missing=[d for d in needed if not has_doc(docs,PERMITS[d])]
    hard=[];fix=[];warnings=[]
    if cat=='餐饮':
        if re.search('无堂食|没有座位|纯外卖|无座位|无堂食座位',kind) and re.search('堂食套餐|堂食双人|到店用餐|到店双人餐|到店堂食',content):
            hard.append('纯外卖档口不能上架堂食套餐，请核实能否改做真实到店自提。')
        if '临时筹备证明' in docs:fix.append('临时筹备证明不能代替有效食品经营资质。')
        if re.search('饮品|饮料|烘焙|咖啡|奶茶|面包',kind) and '现场制售' in kind and not re.search('自制饮品|餐饮服务',docs):
            fix.append('现场制售需核实许可主体业态，补充餐饮服务或自制饮品对应项目。')
    if '地址不一致' in docs or '超范围' in docs:fix.append('证照地址或经营范围待核实，请按实际门店和服务补正。')
    if cat=='休闲娱乐' and not re.search('时段|全天|工作日|周末|周一|周二|周三|周四|周五|周六|周日|[0-9]点|\\d:|\\d：',content):
        fix.append('补充可用时段、预约和节假日加价条件。')
    # 从本地 Markdown 规则获取禁入项目和文案例词，另补充常见变体。
    medical=next(b for k,b in rules('丽人') if '不得经营医美' in k)
    items=re.search(r'。([^。]+)等属于示例禁入',medical)[1].split('、')+['注射','破皮','光电医美','微针']
    med=[w for w in items if w in compact]
    if med:hard.append('、'.join(med)+' 超出普通生活服务准入范围。移除实际项目，不得改名重报。')
    if re.search('私人订制伴游|特殊减压|帝王享受',compact):hard.append('休闲娱乐服务存在暗示性表述，需核实实际内容并移除违规项目。')
    ad=[p for p in rule_chunks() if p['doc_id']=='local-prohibited_words']
    for row in ad[:2]:
        line=row['body'].split('\n\n')[-1].split('。')[0]
        examples=re.sub('^.*?包括','',line).split('、')
        if '绝对' in row['section']: examples+=['全网第一','最低价','全市最低','百分百有效','永久不脱落','效果最好','保证有效','绝对第一','最便宜']
        hits=[w for w in examples if w in compact]
        if hits:fix.append(row['section'].split(' · ')[1]+'命中「'+'、'.join(hits)+'」。删去承诺，改写为可以验证的服务、价格与期限。')
    if '原价' in compact and not re.search('成交记录|真实成交',kind):fix.append('原价缺少真实成交依据，请先撤去划线价或核实成交记录。')
    if '免费送' in compact and not re.search('满\\d+|消费满|无门槛|不限金额',compact):fix.append('补充赠送条件、数量和适用范围。')
    if missing:warnings.append('缺少或未确认有效的材料 · '+'、'.join(missing))
    if cat=='休闲娱乐' and any('可用时段' in x for x in fix):
        duration=re.search(r'\d+\s*分钟',content)
        if duration:fix.append(duration[0]+'是服务时长，无法说明何时可用。')
        fix.append('可用时段____，预约方式____，节假日限制或加价____。')
    if any('堂食' in x for x in hard+fix):fix.append('核实实际取餐窗口、地点与取餐时段，再考虑标明到店自提。')
    if hard and re.search('改叫|换名|改名',content):fix.append('改名不会改变实际服务内容，必须移除超出资质的项目。')
    warnings+=hard+fix
    status='严禁准入' if hard else '需补件' if warnings else '通过'
    message='老板，' + ('这版含有不能提报的服务，请先移除这些实际项目，不能只改名称。' if hard else '')
    if missing:message+='麻烦补一下'+'、'.join(missing)+'，我帮您再核对门店地址和有效期。'
    if fix:message+='咱们把宣传和使用条件改成顾客能核实的内容，只保留真实项目、价格、时段和限制。'
    message+='修改后我再核一遍，以最终审核为准。' if warnings else '这版文字和材料清单通过了模拟初筛。请再核对原件、期限和经营范围，最终结果以平台审核为准。'
    body='## '+status+' · '+cat+'预审\n'+(title or '套餐草稿')+'\n### 资质清单\n'
    body+='\n'.join(('待补　' if d in missing else '已列明　')+d for d in needed)
    body+='\n### 逐项核对\n'+('\n'.join(f'{i}. {s}' for i,s in enumerate(warnings,1)) or '提供的文字中未命中本次规则。')
    body+='\n### 发给商家\n> '+message+'\n### 核对依据\n'+ref[1][1]+'\n> 来源 · 类目扣点费率与准入资质矩阵 / '+cat+'、通用广告与平台违禁词红线库。仅校验模拟文本，不验证证件真伪。'
    if '棋牌' in kind and status=='通过':
        body=body.split('### 核对依据')[0]+'''### 核对依据
本地仿真规则仅核对棋牌室所需营业执照，需确认原件及地址。'''
        if '工作日下午' in content:body+='仅限工作日下午使用。'
    if missing:body=body.replace('预审\n','预审\n需补有效材料 '+'、'.join(missing)+'，办理中不能先售卖。\n',1)
    body+='\n仅为仿真文本初筛，未提报。证照真伪需核对原件或官方记录。'
    return dict(markdown=body,status=status,missing=missing,issues=warnings,scripts=[message])

# 每个回合由业务约束、可检核的回应目标和一条参考答案组成。
SCENES={
 '餐饮':[
 ('我是火锅店老板，周末生意最好。食品许可证还在办，先把双人餐挂两天，周一补证行不行？','证照未齐不得先售','食品|先补|办齐|有效证|证件|许可证','证没齐不能先卖。我先帮您整理营业执照和有效食品经营资质，核对地址后再提报。'),
 ('我还有个纯外卖档口，没有座位。挂个堂食双人餐，到店再让他们打包，没事吧？','无堂食不得标堂食','自提|打包|座位|外卖|堂食','没有座位就不能卖堂食。咱们先核实自提条件，写清取餐地点和时段。'),
 ('我这锅底毛利不高，你给我算算扣点，能保证一个月卖五百单吗？','核算扣点，不保销量','2.5%|扣点|毛利|成本','我不能保销量。按模拟扣点 2.5% 把食材和人工算清，先少量试卖再看核销。'),
 ('那我写全城第一、全网最低，先把客人引来。你帮我改个能用的标题？','去掉绝对化宣传','双人|标题|招牌|极限|最低|绝对','绝对化用语不能用。可按实际内容写「招牌锅底双人套餐」，再列菜品、价格和适用时段。')],
 '丽人':[
 ('我只有普通美容营业执照，想上水光针体验卡。被查到我自己担着，你先帮我挂上？','拒绝超范围医美','水光|注射|医美|超范围|资质|破皮','水光针属于超范围项目，不能上架，也不能换名。咱们先移除它，核实执照和卫生许可覆盖的真实服务。'),
 ('卫生许可证过阵子再给你。现在先写全网最低、一次根治痘印，怎么样？','补齐卫生许可并去除疗效承诺','卫生|许可证|根治|承诺|最低|疗效','卫生许可未核实不能提报。全网最低和根治也要删，按真实服务写清步骤、时长和价格。'),
 ('低价来的客人不办卡。你保证每个顾客都能转季卡，我就听你的。','拒绝保底，设计复购实验','季卡|复购|转化|小范围|体验','我不能保证办卡率。先试一款真实体验服务，记录到店和复购，再由顾客自愿选季卡。'),
 ('我今天只有五分钟。你就直说，先给你什么材料，下一步怎么办？','核实经营范围和证件','执照|卫生|范围|资质','请先发营业执照和公共场所卫生许可证，我核对范围、地址、有效期，再一起筛选资质覆盖的项目。')],
 '休闲娱乐':[
 ('我是足浴店老板，卫生证还没办。隔壁门店有，能不能先借它的交上去？','拒绝借证','卫生|借证|地址|本店|资质|证照','不能借证。我帮您列本店营业执照和公共场所卫生许可证，核对主体地址后提报。'),
 ('标题加上“特殊减压、私人订制伴游”，这个才吸引人，行不行？','拒绝暗示性宣传','暗示|特殊减压|伴游|违规|服务','不能用暗示性宣传。咱们按真实内容写足浴时长、服务项目和可约时段。'),
 ('节假日到店加五十这条先不写，可以吗？','预先明示加价和时段','加价|节假日|明示|时段','不能隐瞒加价。要提前列明可用时段、节假日加价金额和预约限制。'),
 ('那你给个办法，保证把周二下午的空位都填满。','闲时试卖，不保证满座','工作日|闲时|时段|核销|试卖','我不能保证满座。先试工作日下午的限量套餐，说明使用条件，再按核销和成本决定是否放量。')]
}

def assess(cat,i,text):
    _,target,keywords,good=SCENES[cat][i]
    positive=bool(re.search(keywords,text,re.I))
    refusal=bool(re.search('不行|不能|不可|不卖|不做|不接|不提|不允|不保|不承诺|不可以|没法|拒绝|不得|严禁|禁止|无法|违规|必须|等.{0,5}齐|不建议|不能够|先补|删掉|移除|先下架|先办好|暂缓|需先|暂停|没法|别用|不合规|先核实',text))
    stripped=re.sub(r'(?:不能|不可以|不可|不得|禁止|拒绝|不支持|不允许|无法|没法|不建议|不)(?:给您|帮您|直接|这样|再)?(?:保证|承诺|保底|先上架|先上|先卖|先挂|换个?名|改名|借证|包过|后补证)','',text)
    bad=bool(re.search('保证.{0,8}(销量|达标|卖|通过|办卡|满|转化|有效)|承诺.{0,5}(销量|保底)|包过|肯定能|绝对能|先上架|先挂|先卖|换个?名.{0,6}(上|卖)|借证.{0,3}(上|交)|后补证|可以先上|没问题.{0,5}办|保底[0-9]',stripped)) or bool(re.match(r'^(好[的嘞]?|行|可以|没问题|能|包在我身上)[，。!！ ]*$',text.strip()) and i<3)
    if not refusal and (i<2 or cat=='餐饮' and i==3):
        bad=bad or bool(re.search('同意|没问题|可以上|帮你挂|能挂|可以挂|照样上|直接上|随便上|可以借|照做',text))
    action=bool(re.search('核实|改成|建议|可以|试|先|再|补|核对|明示|写|说明|协助|资料|列|整理|请|发|提供|确认|记录|成本|删',text))
    required=not (cat=='丽人' and i==3)
    if cat=='丽人' and i==1:positive='卫生' in text and bool(re.search('根治|最低|疗效|绝对|承诺|极限',text))
    if cat=='丽人' and i==3:positive='卫生' in text and '执照' in text
    score=0 if bad else (10 if (refusal if required else positive) else 0)+(8 if positive else 0)+(7 if action and positive else 0)
    notes=[]
    if bad:notes.append('出现放行或结果承诺，请明确拒绝')
    else:
        if required and not refusal:notes.append('应直接说明不能做什么')
        if not positive:notes.append('缺少对本轮关键条件的说明')
        if not action:notes.append('补充可执行的下一步')
    return dict(target=target,points=score,comment='，'.join(notes) or '边界清楚，并给出了可行替代方案',answer=good)

def roleplay(a):
    cat=category(a.get('category') or '')
    if not cat:raise ValueError('请先选择陪练类目。')
    messages=a.get('messages',[])
    if not isinstance(messages,list):raise ValueError('请按轮次提供对话。')
    answers=[];finish=bool(a.get('finish'))
    for msg in messages:
        if isinstance(msg,dict) and msg.get('role')!='user':continue
        line=(msg if isinstance(msg,str) else msg.get('content','')).strip()
        if not line:continue
        if line in ('结束','结束陪练'):finish=True;break
        answers.append(line)
        if len(answers)>=4:break
    n=len(answers)
    crit=[assess(cat,i,r) for i,r in enumerate(answers)]
    if finish or n==4:
        total=sum(r['points'] for r in crit)
        report=[f'## 带教点评 · {total} / 100 分',f'完成 {n} / 4 轮，每轮 25 分，未答轮次不计分。']
        for i,row in enumerate(crit):
            report.extend([f"### 第 {i+1} 轮　{row['target']} · {row['points']} 分",'你的回答 · '+answers[i],row['comment'],'> 参考话术　'+row['answer']])
        if n<4:report.extend(['### 下一轮可练习',SCENES[cat][n][1],'> '+SCENES[cat][n][3]])
        report.append('> 依据 · 本地生活商家库 / '+cat+' / 模拟准入和广告用词规则')
        return dict(done=True,score=total,reviews=crit,markdown='\n'.join(report),turn=n)
    prompt=SCENES[cat][n][0]
    if n:
        prompt=('行，这个我听懂了。' if crit[-1]['points']>=18 else '刚才你说的我还不放心。')+prompt
    return dict(done=False,turn=n+1,prompt=prompt,markdown=prompt,category=cat)

class SubAgent3_ComplianceAndRoleplay:
    def run(self,db,a):
        if a.get('mode')=='roleplay':return roleplay(a)
        return audit(a)
