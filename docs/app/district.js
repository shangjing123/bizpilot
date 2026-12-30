// The public preview and the desktop composer share this compact sales briefing.
const District = (() => {
  const mark='M0 23 7 11h5L5 23zm8 0L19 4h5L13 23zm8 0L27 4h5L21 23z'
  const emblem='<svg viewBox="0 0 32 28" width="29" height="25" fill="currentColor" aria-hidden="true"><path d="'+mark+'"/></svg>'
  const toggleIcon='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/></svg>'
  const style=`
   .br-mist{position:fixed;pointer-events:none;user-select:none;z-index:1;clip-path:inset(5px round 16px)}
   @media(prefers-reduced-motion:reduce){.br-mist{display:none}}
   .sales-brief{position:relative;z-index:2;display:block;max-width:100%;padding:0 4px;font:400 1rem/1.55 -apple-system,BlinkMacSystemFont,"Helvetica Neue","PingFang SC","Microsoft YaHei",sans-serif;text-align:left;letter-spacing:normal;white-space:normal;user-select:none;-webkit-user-select:none;touch-action:pan-y pinch-zoom;pointer-events:auto;color:#2b2d2a}
   .sales-brief *{box-sizing:border-box}
   .sales-brief [hidden]{display:none!important}
   .sales-brief .br-line,.sales-brief .br-brand,.sales-brief .br-nav,.sales-brief .br-note,.sales-brief .br-heading{display:flex;align-items:center}
   .sales-brief .br-line,.sales-brief .br-heading{justify-content:space-between;gap:16px}
   .sales-brief .br-brand{color:#5e615d;font-size:1rem;font-weight:580;gap:9px;white-space:nowrap}
   .sales-brief .br-brand>svg{display:block;margin-left:-1px;color:#424743}
   .sales-brief .br-period{font-size:.8125rem;font-weight:420;color:#777a75;line-height:1.1;border-left:1px solid #d5d6d0;padding-left:13px;margin-left:4px}
   .sales-brief .br-nav{margin-right:-4px;gap:1px}
   .sales-brief .br-nav button{width:34px;height:32px;display:grid;place-items:center;border:0;padding:0;border-radius:5px;cursor:pointer;background:none;box-shadow:none;transform:none}
   .sales-brief .br-nav button:after{content:"";height:3px;display:block;width:25px;background:#d5d6d1;border-radius:1px}
   .sales-brief .br-nav button[aria-current=true]:after{background:#444b46}
   .sales-brief .br-nav button:hover:after{background:#79857c}
   .sales-brief .br-slide{display:block;margin-top:23px;cursor:grab;transition:opacity 140ms,transform 150ms ease-out}
   .sales-brief[data-drag] .br-slide{cursor:grabbing;transition:none}
   .sales-brief .br-title{font-size:clamp(1.68rem,3.6vw,2.15rem);line-height:1.4;letter-spacing:-.025em;font-weight:530;color:#282a27;margin:0;overflow-wrap:anywhere}
   .sales-brief .br-meter{display:flex;gap:4px;height:21px;transform:skewX(-19deg);margin-right:5px;flex:none;align-items:stretch}
   .sales-brief .br-meter i{display:block;width:7px;background:#e2e4df}
   .sales-brief .br-meter i.br-full{background:#75847b}
   .sales-brief .br-note{gap:0 16px;margin-top:9px;font-size:.9375rem;line-height:1.65;color:#6e706a;flex-wrap:wrap}
   .sales-brief .br-note button{display:inline-flex;align-items:center;gap:6px;cursor:pointer;font-family:inherit;font-size:.9rem;font-weight:500;line-height:1.65;background:none;color:#3f6354;border:0;padding:1px 0;border-radius:0;box-shadow:none;text-decoration:underline;text-underline-offset:4px;text-decoration-color:#a9bcb2;transform:none}
   .sales-brief .br-note .br-fill{color:#555e58;text-decoration-color:#cdd0ca}
   .sales-brief .br-status{font-size:.8125rem;color:#77573a}
   .sales-brief .br-status:empty{display:none}
   .sales-brief .br-note button:hover{color:#1d392c;text-decoration-color:currentColor}
   .sales-brief button:focus-visible{outline:2px solid #507965;outline-offset:3px}
   @media(max-width:600px){
     .sales-brief .br-meter{display:none}
     .sales-brief .br-note{font-size:.875rem;column-gap:11px}
     .sales-brief .br-nav button{width:27px}
     .sales-brief .br-nav button:after{width:19px}
     .sales-brief .br-period{padding-left:9px;margin-left:1px}
     .sales-brief .br-line{gap:4px}
     .sales-brief .br-slide{margin-top:18px}
     .sales-brief .br-title{font-size:clamp(1.32rem,6vw,1.75rem)}
   }
   @media(max-width:440px){
     .sales-brief .br-note>span:first-child{flex:0 0 100%;margin-bottom:5px}
     .sales-brief .br-note button{min-height:30px}
     .sales-brief .br-note{column-gap:18px}
     .sales-brief .br-status{flex-basis:100%}
   }
   @media(max-width:360px){.sales-brief .br-brand{gap:5px}.sales-brief .br-brand svg{display:none}}
   @media(max-height:480px){.sales-brief .br-slide{margin-top:6px}.sales-brief .br-title{font-size:1.25rem}.sales-brief .br-note{margin-top:3px}}
   @media(max-height:370px){.sales-brief .br-slide{display:none}}
   @media(prefers-reduced-motion:reduce){.sales-brief .br-slide,.district-drawer{transition:none!important}}
   .district-edge{position:fixed;left:0;top:0;bottom:0;z-index:69;width:22px;background:none;touch-action:pan-y}
   .district-drawer{position:fixed;z-index:70;inset:0 auto 0 0;width:min(326px,90vw);color:#262624;background:#f2f1ee;border-right:1px solid #dddcd7;box-shadow:6px 0 26px #2c2b2412;visibility:hidden;transform:translateX(-102%);transition:transform .17s ease-out,visibility .17s;display:flex;flex-direction:column;overscroll-behavior:contain;overflow-y:auto;scrollbar-width:thin;text-align:left;line-height:1.5;padding:max(16px,env(safe-area-inset-top)) 13px max(16px,env(safe-area-inset-bottom));gap:12px;box-sizing:border-box;user-select:none}
   .district-drawer.is-open{visibility:visible;transform:none}
   .district-drawer>*{flex-shrink:0}
   .district-drawer button{font-family:inherit;cursor:pointer;color:inherit}
   .district-drawer .di-brand,.district-drawer .di-row{display:flex;gap:11px;align-items:center;padding:0 11px;font-size:14px;font-weight:480;min-height:38px;box-sizing:border-box;width:100%;text-align:left;border:1px solid transparent;border-radius:8px;background:transparent}
   .district-drawer .di-brand{padding:10px;min-height:55px;cursor:pointer;background:white;border-color:#e6e5e0;box-shadow:0 1px 3px #29251d06;font-size:16px;font-weight:600}
   .di-brand>svg:first-child,.di-brand img{border-radius:7px;width:30px;height:30px}
   .di-brand>svg:last-child,.district-drawer .di-count{margin-left:auto;color:#726f67;font-size:13px;font-weight:400}
   .district-drawer .di-row:hover,.district-drawer .di-row:focus-visible{background:#fff;border-color:#e4e3de}
   .district-drawer .di-group{display:grid;gap:2px}
   .district-drawer .di-group+.di-group{border-top:1px solid #deded9;padding-top:10px}
   .district-drawer button:focus-visible{outline:2px solid #527766;outline-offset:-2px}
   .di-title{display:block;font-size:13px;color:#76736d;letter-spacing:.045em;margin:4px 12px 6px;font-weight:500}
  `
  function pages(data){
    if(!data||data.ok===false||!Number.isFinite(data.active)||!Number.isFinite(data.target_active_merchants)){
      return [{title:'今天先跟进哪家店？',note:'输入店名或门店编号，准备拜访。',label:'工作台'}]
    }
    const active=data.active,target=data.target_active_merchants,left=target-active
    const time=Number.isFinite(data.days_left)?data.days_left>0?'剩余 '+data.days_left+' 天':'已到考核期末':''
    const picks=(data.picks||data.candidates||[]).filter(p=>p.merchant_id&&p.merchant_name).slice(0,2)
    const summary={
      title:left>0?'本月动销还差 '+left+' 家':left===0?'本月动销目标已达成':'本月动销已超出目标 '+(-left)+' 家',
      note:'已完成 '+active+' / '+target+' 家'+(time?'，'+time:''),
      label:'月度进度',action:picks.length?'查看跟进计划':'查看目标明细',path:picks.length?'plan':'radar',active,target,
    }
    return [summary,...picks.map(p=>{
      const used=p.weekly_orders??p.redeemed_orders,orders=p.order_count
      const stats=orders==null||used==null?'本周明细待补充':orders===0&&used===0?'本周尚无订单':'本周下单 '+orders+' 单，核销 '+used+' 单'
      return {title:p.merchant_name,label:'优先跟进 '+p.merchant_name,
        note:p.merchant_id+'　'+stats,action:'准备进店卡',path:'card',id:p.merchant_id}
    })]
  }
  function briefing(host,go,on){
    host.innerHTML=`<span class="br-line"><span class="br-brand">${emblem}商拓副驾<span class="br-period"></span></span>
      <span class="br-nav" role="group" aria-label="切换销售简报"></span></span>
      <span class="br-slide"><span class="br-heading"><span class="br-title" role="heading" aria-level="1" aria-live="polite"></span><span class="br-meter"></span></span>
      <span class="br-note"><span></span><button type="button"></button><button class="br-fill" type="button">填入店号</button><span role="status" class="br-status"></span></span></span>`
    const find=sel=>host.querySelector(sel)
    const nav=find('.br-nav'),slide=find('.br-slide'),button=find('.br-note button'),meter=find('.br-meter')
    let list=[],index=0
    const fill=find('.br-fill'),message=find('.br-status')
    const current=()=>list[index]
    const choose=i=>{
      index=(i+list.length)%list.length
      const page=current()
      find('.br-title').textContent=page.title
      find('.br-note span').textContent=page.note
      button.textContent=page.action||''
      button.hidden=!page.action
      fill.hidden=!page.id
      message.textContent=''
      meter.hidden=!(page.target>0&&page.target<=20)
      if(!meter.hidden){
        meter.replaceChildren()
        meter.setAttribute('role','img')
        meter.setAttribute('aria-label',page.meterLabel||'动销目标完成 '+page.active+' / '+page.target)
        for(let n=0;n<page.target;n++){
          const tick=document.createElement('i')
          if(n<page.active)tick.className='br-full'
          meter.append(tick)
        }
      }
      Array.from(nav.children).forEach((b,j)=>b.setAttribute('aria-current',String(j===index)))
    }
    const update=data=>{
      const id=current()?.key||current()?.id, before=list.map(x=>x.label).join('|')
      list=data?.slides||pages(data)
      const month=String(data?.month||'').match(/-(\d{2})$/)
      nav.setAttribute('aria-label',data?.slides?'切换城市简报':'切换销售简报')
      find('.br-period').textContent=data?.period||(month?Number(month[1])+' 月':'')+'仿真简报'
      if(before!==list.map(x=>x.label).join('|')){
        nav.hidden=list.length<2
        nav.replaceChildren(...list.map(p=>{
          const b=document.createElement('button')
          b.type='button';b.setAttribute('aria-label',p.label);b.title=p.label
          return b
        }))
      }
      choose(Math.max(0,list.findIndex(x=>(x.key||x.id)===id)))
    }
    on(nav,'click',e=>{
      const i=Array.from(nav.children).indexOf(e.target.closest('button'))
      if(i!==-1)choose(i)
    })
    on(nav,'keydown',e=>{
      if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return
      e.preventDefault();choose(index+(e.key==='ArrowRight'?1:-1));nav.children[index].focus()
    })
    on(button,'click',()=>go(current().path,current().id))
    on(fill,'click',()=>{
      if(current().id)message.textContent=go('insert',current().id)||''
    })
    on(document,'input',e=>{
      if(e.target.closest?.('.district-box,[data-composer-card]'))message.textContent=''
    })
    const calm=matchMedia('(prefers-reduced-motion:reduce)')
    return {update,reset:()=>choose(0),canDrag:()=>list.length>1,
      drag(x){
        if(calm.matches)return
        host.setAttribute('data-drag','')
        slide.style.transform='translateX('+Math.max(-26,Math.min(26,x*.23))+'px)'
        slide.style.opacity=String(1-Math.min(.33,Math.abs(x)/300))
      },
      release(dir=0){
        if(dir)choose(index+dir)
        host.removeAttribute('data-drag')
        slide.style.removeProperty('transform');slide.style.removeProperty('opacity')
      }}
  }
  // A soft mask reveals a fixed, borderless texture. Its opacity is capped
  // by the tile, so retracing a line never builds up an opaque trail.
  function mist(on,area,blocked){
    const reduced=matchMedia('(prefers-reduced-motion:reduce)')
    const life=720,radius=85
    let canvas,ctx,pattern,brush,frame=0,path=[],box,dirty
    function reset(){
      cancelAnimationFrame(frame);frame=0;path=[]
      canvas?.remove();canvas=ctx=pattern=brush=box=dirty=null
    }
    function init(){
      const tile=document.createElement('canvas')
      tile.width=64;tile.height=111
      const ink=tile.getContext('2d')
      canvas=document.createElement('canvas')
      ctx=canvas.getContext('2d')
      if(!ctx||!ink){reset();return}
      // One pale sage wash with four slightly different cell tones, no strokes.
      ink.fillStyle='rgba(125,150,141,.067)';ink.fillRect(0,0,64,111)
      for(let j=0;j<=4;j++)for(let i=0;i<=2;i++){
        const x=(i+(j%2)/2)*32,y=j*27.75
        const opacity=[.057,.024,.043,.063,.032,.054,.047,.027][(j%4)*2+i%2]
        ink.fillStyle='rgba(101,135,124,'+opacity+')'
        ink.beginPath()
        for(let k=0;k<6;k++){
          const angle=k*Math.PI/3
          ink.lineTo(x+17.6*Math.sin(angle),y+17.6*Math.cos(angle))
        }
        ink.closePath();ink.fill()
      }
      box=area.getBoundingClientRect()
      canvas.className='br-mist';canvas.setAttribute('aria-hidden','true')
      canvas.style.left=box.left+'px';canvas.style.top=box.top+'px'
      canvas.width=Math.ceil(box.width);canvas.height=Math.ceil(box.height)
      pattern=ctx.createPattern(tile,'repeat')
      pattern.setTransform(new DOMMatrix().scale(.5))
      brush=ctx.createRadialGradient(0,0,0,0,0,radius)
      brush.addColorStop(0,'rgba(0,0,0,.88)')
      brush.addColorStop(.38,'rgba(0,0,0,.38)')
      brush.addColorStop(1,'rgba(0,0,0,0)')
      document.body.append(canvas)
    }
    function paint(now){
      path=path.filter(p=>now-p.t<life)
      if(!path.length){reset();return}
      // A continuous hover only repaints the small region around the cursor.
      if(dirty)ctx.clearRect(...dirty)
      const xs=path.map(p=>p.x),ys=path.map(p=>p.y)
      const left=Math.floor(Math.min(...xs))-radius,top=Math.floor(Math.min(...ys))-radius
      dirty=[left,top,Math.ceil(Math.max(...xs))+radius-left,Math.ceil(Math.max(...ys))+radius-top]
      ctx.save()
      ctx.beginPath();ctx.rect(...dirty);ctx.clip()
      ctx.save()
      ctx.fillStyle=brush
      for(const p of path){
        ctx.globalAlpha=(1-Math.max(0,now-p.t)/life)**2.3
        ctx.setTransform(1,0,0,1,p.x,p.y)
        ctx.fillRect(-radius,-radius,radius*2,radius*2)
      }
      ctx.restore()
      ctx.globalCompositeOperation='source-in'
      ctx.fillStyle=pattern;ctx.fillRect(...dirty)
      ctx.restore()
      frame=requestAnimationFrame(paint)
    }
    function trace(e){
      if(reduced.matches||e.pointerType!=='mouse'||e.buttons!==0||blocked())return
      if(!canvas)init()
      if(!ctx)return
      const t=performance.now(),x=e.clientX-box.left,y=e.clientY-box.top
      const prev=path.at(-1)
      const d=prev?Math.hypot(x-prev.x,y-prev.y):0
      if(prev&&d<3&&t-prev.t<50)return
      // Fill sparse pointer samples without connecting separate strokes.
      if(prev&&t-prev.t<90&&d<320&&prev.id===e.pointerId){
        const steps=Math.ceil(d/18)
        for(let n=1;n<steps;n++){
          const u=n/steps
          path.push({x:prev.x+(x-prev.x)*u,y:prev.y+(y-prev.y)*u,t:prev.t+(t-prev.t)*u})
        }
      }
      path.push({x,y,t,id:e.pointerId})
      if(path.length>24)path.splice(0,path.length-24)
      if(!frame)frame=requestAnimationFrame(paint)
    }
    // Hover is independent of the briefing swipe and has no axis threshold.
    on(area,'pointermove',trace,{passive:true})
    on(document,'pointerdown',reset,{capture:true,passive:true})
    on(area,'pointerleave',()=>{if(path.length)path.at(-1).id=null})
    on(window,'resize',reset)
    on(window,'blur',reset)
    on(reduced,'change',reset)
    return {reset}
  }
  function mount(drawer,edge,toggle,brief,go){
    const events=new AbortController(),signal=events.signal
    const on=(node,type,fn,opts={})=>node.addEventListener(type,fn,{...opts,signal})
    let timer,open=false,swipe,drag
    const report=briefing(brief,go,on)
    const area=brief.closest('.district-page,[data-content-phase=hero]')||brief
    const trail=mist(on,area,()=>open||document.body.hasAttribute('data-yf-wide'))
    report.update()
    const set=value=>{
      clearTimeout(timer);timer=0
      if(value)trail.reset()
      open=value;drawer.classList.toggle('is-open',value)
      drawer.inert=!value
      toggle?.setAttribute('aria-expanded',String(value))
    }
    function show(focus=false){
      set(true)
      if(focus)drawer.querySelector('button')?.focus({preventScroll:true})
    }
    const hide=()=>set(false)
    const leave=()=>{
      clearTimeout(timer)
      timer=setTimeout(()=>{
        timer=0
        if(!edge.matches(':hover')&&!drawer.matches(':hover'))hide()
      },230)
    }
    const canHover=e=>e.pointerType!=='touch'&&!e.buttons
    on(edge,'pointerenter',e=>{if(canHover(e))show()})
    on(drawer,'pointerenter',()=>{clearTimeout(timer);timer=0})
    on(drawer,'pointerleave',e=>{if(canHover(e)&&e.clientX>=drawer.offsetWidth)leave()})
    function cancelDrag(){
      if(drag)report.release()
      drag=swipe=null
    }
    on(document,'selectstart',e=>{if(drag)e.preventDefault()})
    on(document,'pointerdown',e=>{
      if(!e.isPrimary||e.button!==0)return
      const inside=drawer.contains(e.target),wasOpen=open
      if(!inside&&!toggle?.contains(e.target)&&e.target!==edge)hide()
      if(e.pointerType==='touch'&&(e.clientX<34||inside)){
        swipe=[e.clientX,e.clientY];return
      }
      if(!report.canDrag()||wasOpen||document.body.hasAttribute('data-yf-wide')||e.target.closest('button,a,input,select,textarea,dialog,[contenteditable],[role="dialog"],[data-composer-card],.district-box,.district-drawer,.district-edge'))return
      if(!area.contains(e.target))return
      drag={x:e.clientX,y:e.clientY,id:e.pointerId}
    },{passive:true})
    on(document,'pointermove',e=>{
      if(swipe&&Math.abs(e.clientY-swipe[1])<44&&Math.abs(e.clientX-swipe[0])>34){
        set(e.clientX>swipe[0]);swipe=null;return
      }
      if(open&&!drawer.contains(e.target)&&e.clientX>drawer.offsetWidth+2&&canHover(e)&&!timer)leave()
      if(!drag||drag.id!==e.pointerId)return
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y
      if(!drag.started&&Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx))return cancelDrag()
      if(!drag.started&&Math.abs(dx)<7)return
      if(!drag.started){
        drag.started=true
        if(brief.setPointerCapture)brief.setPointerCapture(e.pointerId)
      }
      report.drag(dx)
    },{passive:true})
    on(document,'pointerup',e=>{
      if(drag?.id===e.pointerId){
        const dx=e.clientX-drag.x
        report.release(drag.started&&Math.abs(dx)>=46?-Math.sign(dx):0)
        drag=null
      }
      swipe=null
    })
    on(document,'pointercancel',cancelDrag)
    if(toggle)on(toggle,'click',e=>open?hide():show(e.detail===0))
    on(document,'keydown',e=>{
      if(e.key==='Escape'&&open){hide();toggle?.focus();e.preventDefault()}
      if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='b'&&!document.querySelector('dialog[open]')){
        e.preventDefault();open?hide():show(true)
      }
    })
    on(drawer,'focusout',e=>{if(e.relatedTarget&&!drawer.contains(e.relatedTarget))hide()})
    on(window,'blur',()=>{cancelDrag();hide()})
    hide()
    return {show,hide,update:report.update,reset:report.reset,destroy(){events.abort();clearTimeout(timer);trail.reset()}}
  }
  return {toggleIcon,style,mount,pages,mark}
})()
