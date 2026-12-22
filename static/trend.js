(()=>{
const data=JSON.parse(document.getElementById('series').textContent)
const chart=document.getElementById('chart'), output=document.getElementById('readout')
const money=n=>(n/100).toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽'
const day=s=>s.split('-').reverse().join('.')
const top=Math.max(0,...data.map(d=>d.revenue))
const low=Math.min(0,...data.map(d=>d.profit))
const scale=100/(top-low||1)
const zero=-low*scale
function describe(d){
 const period=day(d.start)+(d.start===d.end?'':' — '+day(d.end))
 return period+'   ·   Выручка '+money(d.revenue)+'   ·   Прибыль '+money(d.profit)
}
function selectDay(btn,d){
 for(const b of chart.querySelectorAll('button')) b.classList.toggle('active',b===btn)
 output.textContent=describe(d)
 output.classList.toggle('bad',d.profit<0)
}
if(!top){
 chart.hidden=true
 output.textContent='Нет продаж за этот период'
}else{
 const axis=document.createElement('aside')
 for(const n of new Set([top,0,low||top/2])){
   if(n && Math.abs(n)*scale<14)continue
   const label=document.createElement('span')
   label.style.bottom=(zero+n*scale)+'%'
   label.textContent=money(n)
   axis.append(label)
 }
 chart.append(axis)
 data.forEach((d,i)=>{
   const btn=document.createElement('button')
   btn.setAttribute('aria-label',describe(d))
   const plot=document.createElement('div')
   plot.style.setProperty('--zero',zero+'%')
   for(const n of [d.revenue,d.profit]){
     const bar=document.createElement('i')
     bar.style.height=Math.abs(n)*scale+'%'
     bar.style.bottom=(zero+Math.min(0,n)*scale)+'%'
     if(n<0)bar.className='negative'
     plot.append(bar)
   }
   const tick=document.createElement('small')
   tick.textContent=day(d.start).slice(0,5)
   btn.append(plot,tick)
   btn.onfocus=btn.onmouseenter=btn.onclick=()=>selectDay(btn,d)
   chart.append(btn)
   if(i===data.length-1)selectDay(btn,d)
 })
}
document.querySelectorAll('table').forEach(table=>{
 const labels=Array.from(table.rows[0].cells,c=>c.textContent)
 for(const row of Array.from(table.rows).slice(1)){
   if(row.cells.length>1){
     row.classList.add('mobileRow')
     Array.from(row.cells).forEach((c,i)=>c.dataset.label=labels[i])
   }
 }
})

})()


requestAnimationFrame(updateChartHint);
