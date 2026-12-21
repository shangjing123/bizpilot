'use strict'
const q=selector=>document.querySelector(selector)
const stores={
  M008:['川西坝子串串香（科华北路店）','本周下单 1 单，核销 0 单','老板，套餐已下单 1 单、核销 0 单，能一起核对预约和可用时段，让已购顾客方便到店吗？','先确认预约时段'],
  M010:['鼎盛海鲜自助餐厅','本周尚无订单','老板，169 元这款还没下单。能不能拿一个工作日午市，算算 129 元的小范围测试能否保住毛利？','先核算午市毛利']
}
const buttons=document.querySelectorAll('[data-shop]')
buttons.forEach(button=>button.addEventListener('click',()=>{
  const id=button.dataset.shop
  buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===button)))
  const values=stores[id]
  ;['merchant','orders','opening','next'].forEach((k,i)=>q('#'+k).textContent=values[i])
  q('#card').href='./app/?view=card&id='+id
}))
q('#copy').onclick=async event=>{
  try{
    await navigator.clipboard.writeText(q('#commands').textContent)
    q('#copy').textContent='已复制'
  }catch{
    const range=document.createRange()
    range.selectNodeContents(q('#commands'))
    const selection=getSelection()
    selection.removeAllRanges();selection.addRange(range)
    q('#copy').textContent='已选中，请手动复制'
  }
  setTimeout(()=>{q('#copy').textContent='复制命令'},2400)
}
