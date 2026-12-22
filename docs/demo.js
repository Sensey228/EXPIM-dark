const $=q=>document.querySelector(q)
const money=n=>(n/100).toLocaleString('ru-RU',{minimumFractionDigits:n%100?2:0})+' ₽'
const pct=r=>r.revenue?(100*r.profit/r.revenue).toFixed(2).replace('.',',')+' %':'—'
const safe=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const period=$('.period'), key='expim-demo-v2'
let rows=seed
try{rows=JSON.parse(sessionStorage.getItem(key))||seed}catch{}
function calc(input,end){
 const batches=[],sales=[]
 for(const orig of input.slice().sort((a,b)=>a.day.localeCompare(b.day)||Number(!!a.market)-Number(!!b.market)||a.id-b.id)){
  if(orig.day>end)break
  const r={...orig}
  let left=r.qty
  if(!r.market){batches.push({...r,left});continue}
  r.cost=0;r.parts=[]
  for(const b of batches){
   if(!left)break
   if(b.name!==r.name||!b.left)continue
   const n=Math.min(b.left,left)
   b.left-=n;left-=n;r.cost+=n*b.price
   r.parts.push(n+' × '+money(b.price)+' (№'+b.id+', '+b.day+')')
  }
  if(left)throw Error(r.name+' · '+r.day+' — не хватает '+left+' шт. для продажи')
  r.revenue=r.qty*r.price;r.expense=r.fee+r.shipping+r.ads;r.profit=r.revenue-r.cost-r.expense
  sales.push(r)
 }
 return {sales,batches}
}
function sum(list){
 const t={}
 for(const k of ['qty','revenue','profit','expense','cost','shipping','fee','ads'])t[k]=list.reduce((v,r)=>v+r[k],0)
 return t
}
function group(list,k){
 const groups=new Map()
 for(const r of list){
  const label=k==='sales'?r.day+' · '+r.name+' · '+r.market+' №'+r.id:r[k]
  if(!groups.has(label))groups.set(label,[])
  groups.get(label).push(r)
 }
 return [...groups]
}
function cells(r){
 return '<td>'+r.qty+' шт.</td>'+[r.revenue,r.cost,r.expense].map(n=>'<td>'+money(n)+'</td>').join('')+'<td class="'+(r.profit<0?'bad':'good')+'">'+money(r.profit)+'</td><td>'+pct(r)+'</td>'
}
function detail(r){
 return '<div class="deal"><b>'+r.day+' · '+safe(r.name)+' · '+r.market+' №'+r.id+'</b><p>Выручка '+r.qty+' × '+money(r.price)+' = '+money(r.revenue)+'</p><p>FIFO '+r.parts.join(' + ')+' = '+money(r.cost)+'</p><p>Комиссия '+money(r.fee)+' · Логистика '+money(r.shipping)+' · Реклама '+money(r.ads)+'</p>Прибыль '+money(r.revenue)+' − '+money(r.cost)+' − '+money(r.expense)+' = '+money(r.profit)+'</div>'
}
function render(){
 const start=period.elements.start.value,end=period.elements.end.value
 if(start>end||end.length!==10||start.length!==10){notify('Начало периода должно быть не позже окончания');return}
 const all=calc(rows,end),sales=all.sales.filter(r=>r.day>=start),t=sum(sales)
 const balance=all.batches.reduce((n,b)=>n+b.price*b.left,0)
 document.querySelectorAll('.card strong').forEach((el,i)=>el.textContent=money([t.profit,t.revenue,t.cost,t.expense,balance][i]))
 $('.card').classList.toggle('loss',t.profit<0)
 $('.card small').textContent='Маржинальность '+pct(t)
 $('.card:nth-child(2) small').textContent='Продано '+t.qty+' шт.'
 $('.card:last-child small').textContent='На '+end
 for(const k of ['market','sales','name']){
  const body=$('#'+k+' tbody')
  body.innerHTML=group(sales,k).map(([label,list])=>'<tr class="expand" onclick="toggle(this)"><td><button aria-expanded="false">＋ '+safe(label)+'</button></td>'+cells(sum(list))+'</tr><tr hidden><td colspan="7">'+list.map(detail).join('')+'</td></tr>').join('')+'<tr class="total"><td>Всего за период</td>'+cells(t)+'</tr>'
 }
 for(const k of ['stock','purchases']){
  const table=$('#'+k+' table')
  while(table.rows.length>1)table.deleteRow(1)
  for(const b of all.batches){
   const n=k==='stock'?b.left:b.day>=start?b.qty:0
   if(n){const row=table.insertRow();for(const v of ['№'+b.id,b.day,b.name,n+' шт.',money(b.price),money(b.price*n)])row.insertCell().textContent=v}
  }
  if(table.rows.length===1)table.insertRow().insertCell().textContent='Нет партий'
 }
 $('#stock footer').textContent='Остатки на '+end+' · '+money(balance)
 const box=$('.graphs section')
 box.querySelectorAll('.row').forEach(el=>el.remove())
 for(const [m,list] of group(sales,'market')){
  const r=sum(list)
  box.insertAdjacentHTML('beforeend','<div class="row"><div class="flex"><b>'+safe(m)+'</b><small class="'+(r.profit<0?'bad':'')+'">Прибыль '+money(r.profit)+'</small><b>'+money(r.revenue)+'</b></div><div class="track">'+[r.cost,r.expense,Math.max(0,r.profit)].map(n=>'<div style="width:'+100*n/Math.max(t.revenue,t.cost+t.expense)+'%"></div>').join('')+'</div></div>')
 }
 if(!sales.length)box.insertAdjacentHTML('beforeend','<div class="row">Нет продаж за период</div>')
 $('.donut b').textContent=money(t.expense)
 $('.donut').style.cssText=t.expense?'--a:'+100*t.fee/t.expense+'%;--b:'+100*(t.fee+t.shipping)/t.expense+'%':'background:#343d30'
 document.querySelectorAll('.costs b').forEach((el,i)=>el.textContent=money([t.fee,t.shipping,t.ads][i]))
 const day=86400000,a=Date.parse(start),days=(Date.parse(end)-a)/day+1,step=Math.ceil(days/14),points=[]
 const iso=i=>new Date(a+i*day).toISOString().slice(0,10)
 for(let i=0;i<days;i+=step)points.push({start:iso(i),end:iso(Math.min(days-1,i+step-1)),revenue:0,profit:0})
 for(const r of sales){const p=points[Math.floor((Date.parse(r.day)-a)/day/step)];p.revenue+=r.revenue;p.profit+=r.profit}
 $('#series').textContent=JSON.stringify(points)
 $('#chart').replaceChildren();$('#chart').hidden=false
 draw();updateSearch();requestAnimationFrame(updateChartHint)
}
function full(){
 const dates=rows.map(r=>r.day).sort()
 period.elements.start.value=dates[0];period.elements.end.value=form.elements.day.value=dates.at(-1)
 const select=form.elements.namedItem('name')
 select.replaceChildren(new Option('Выбрать товар',''))
 for(const n of new Set(rows.map(r=>r.name)))select.add(new Option(n,n))
 render()
}
period.onsubmit=e=>{e.preventDefault();render()}
$('.period a').onclick=e=>{e.preventDefault();full()}
$('#reset').onclick=()=>{if(confirm('Вернуться к исходным данным демо?')){rows=seed;try{sessionStorage.removeItem(key)}catch{}full()}}
function canon(s){return s.normalize('NFKC').toLowerCase().replace(/[aceopxykmtbh]/g,c=>'асеорхуктмвн'['aceopxykmtbh'.indexOf(c)])}
form.onsubmit=e=>{
 e.preventDefault()
 try{
  const f=Object.fromEntries(new FormData(form))
  const name=f.name||f.new_name.trim().replace(/\s+/g,' ')
  if(!name||f.day.length!==10)throw Error('Проверьте товар и дату')
  if(!f.name&&rows.some(r=>canon(r.name)===canon(name)))throw Error('Похожее название уже есть. Выберите товар из списка.')
  if(!Number.isInteger(Number(f.qty))||Number(f.qty)<1||Number(f.qty)>999999)throw Error('Количество: целое число от 1 до 999 999')
  if(!['','Ozon','WB'].includes(f.market))throw Error('Выберите площадку')
  if(name.length>60)throw Error('Название не длиннее 60 символов')
  const r={day:f.day,market:f.market||null,name,qty:Number(f.qty)}
  for(const k of ['price','fee','shipping','ads']){
   const raw=f[k]||'0'
   if(!/^\d{1,7}(?:[.,]\d{1,2})?$/.test(raw))throw Error('Сумма: до 9 999 999,99 ₽, не более двух знаков после запятой')
   r[k]=r.market||k==='price'?Math.round(Number(raw.replace(',','.'))*100):0
   if(r[k]>999999999)throw Error('Проверьте сумму')
  }
  if(r.price<=0)throw Error('Цена должна быть положительной')
  if(rows.some(b=>Object.keys(r).every(k=>r[k]===b[k]))&&!confirm('Такая операция уже есть. Добавить ещё одну?'))return
  const next=[...rows,{...r,id:rows.length+1}]
  calc(next,'9999-12-31')
  rows=next
  let stored=true;try{sessionStorage.setItem(key,JSON.stringify(rows))}catch{stored=false}
  modal.close();form.reset();mode(form.elements.market);full();notify(stored?'Операция добавлена. Показан весь период.':'Операция добавлена, но браузер запретил сохранение. Не закрывайте вкладку.')
 }catch(err){$('#warning').textContent=err.message}
}
try{calc(rows,'9999-12-31');full()}catch{rows=seed;full();notify('Сохранённые данные не удалось прочитать. Показан исходный пример.')}

