
function showTab(key,scroll=false){
 document.querySelectorAll('#records .panel').forEach(p=>p.hidden=p.id!==key)
 document.querySelectorAll('#records nav button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.key===key))
 updateSearch();
 document.querySelectorAll('[data-section]').forEach(b=>b.setAttribute('aria-current',b.dataset.section===(key==='stock'||key==='purchases'?'stock':key==='sales'?'sales':'overview')?'page':'false'));
 if(scroll)document.getElementById('records').scrollIntoView({behavior:'smooth'})
}

function toggle(row){
 let r=row.nextElementSibling
 r.hidden=!r.hidden
 let btn=row.querySelector('button')
 btn.setAttribute('aria-expanded',!r.hidden)
 btn.textContent=(r.hidden?'＋':'−')+btn.textContent.slice(1)
}
const modal=document.getElementById('modal'),extras=document.getElementById('extras')
function openForm(){document.getElementById('warning').textContent='';modal.showModal()}
const form=document.getElementById('new'),sw=document.getElementById('switchProduct')
function productMode(create){
 const existing=document.getElementById('existing'),creating=document.getElementById('creating')
 existing.hidden=form.elements.namedItem('name').disabled=create
 creating.hidden=form.elements.new_name.disabled=!create
 sw.textContent=create?'← Выбрать из списка':'＋ Создать товар'
 document.getElementById('warning').textContent=''
}
sw.onclick=()=>productMode(form.elements.new_name.disabled)
function mode(select){
 extras.hidden=extras.disabled=!select.value
 sw.hidden=!!select.value
 productMode(false)
}

function updateSearch(){
 const query=(document.getElementById('record-search')?.value||'').trim().toLocaleLowerCase('ru');
 const active=document.querySelector('#records .panel:not([hidden])');
 if(!active)return;
 let visible=0;
 active.querySelectorAll('table tr').forEach(row=>{
  if(row.querySelector('th')||row.classList.contains('total')||row.cells.length<2)return;
  const match=row.textContent.toLocaleLowerCase('ru').includes(query);
  row.hidden=!match;
  if(row.classList.contains('expand')&&row.nextElementSibling){
   row.nextElementSibling.hidden=true;
   const b=row.querySelector('button');if(b){b.setAttribute('aria-expanded','false');b.textContent='＋'+b.textContent.slice(1)}
  }
  if(match)visible++;
 });
 const notice=document.getElementById('search-empty');
 notice.hidden=!query||visible>0;
 document.getElementById('record-search').setAttribute('aria-controls',active.id);
}
function notify(message){
 const el=document.getElementById('notice');el.textContent=message;el.hidden=false;
 clearTimeout(notify.timer);notify.timer=setTimeout(()=>el.hidden=true,6000);
}
document.querySelectorAll('[data-section]').forEach(b=>b.onclick=()=>{
 const section=b.dataset.section;
 if(section==='overview'){showTab('name');document.getElementById('overview').scrollIntoView({behavior:'smooth'})}
 else showTab(section==='stock'?'stock':'sales',true);
});
document.getElementById('record-search').addEventListener('input',updateSearch);
document.getElementById('export').onclick=()=>{
 const active=document.querySelector('#records .panel:not([hidden])');
 if(!active)return;
 const escape=s=>{s=s.trim();if(/^[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
 const rows=Array.from(active.querySelectorAll('table tr')).filter(r=>!r.hidden&&r.cells.length>1)
  .map(r=>Array.from(r.cells,c=>escape(c.textContent.replace(/^[＋−] /,''))).join(';'));
 if(rows.length<2){notify('Нет строк для выгрузки');return}
 const url=URL.createObjectURL(new Blob(['﻿'+rows.join('\r\n')],{type:'text/csv;charset=utf-8'}));
 const link=document.createElement('a');link.href=url;link.download='EXPIM-'+active.id+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 notify('Отчёт выгружен в CSV');
};
modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}});
showTab('name');

function updateChartHint(){
 const chart=document.getElementById('chart'),hint=document.getElementById('chart-scroll-hint');
 if(chart&&hint)hint.hidden=chart.hidden||chart.scrollWidth<=chart.clientWidth+1;
}
window.addEventListener('resize',updateChartHint);
requestAnimationFrame(updateChartHint);
