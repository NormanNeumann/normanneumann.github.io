'use strict';
function estimate({raw,brief,direct,after,redo,peak,review=4}) {
  // USD per thousand tasks. An extra review replays the full direct path.
  const a2=(raw*review+direct*review*5)/1000;
  const intake=peak*(raw*.30+brief*1.20)/1000;
  const audit=(brief*review+after*review*5)/1000;
  const replay=a2*redo/100;
  const a3=intake+audit+replay;
  return {a2,intake,audit,replay,a3,threshold:100*(1-(intake+audit)/a2),saved:100*(a2-a3)/a2};
}
if(typeof module!=='undefined') module.exports=estimate;
if(typeof document!=='undefined'){
 const el=id=>document.getElementById(id);
 const money=n=>'$'+n.toFixed(2);
 function render(){
  const v={review:Number(el("review").value)};
  for(const k of ['raw','brief','direct','after','redo','peak']){
   v[k]=Number(el(k).value);
   if(k!=='peak')el(k+'V').textContent=v[k].toLocaleString('en-US')+(k==='redo'?'%':'');
  }
  const {a2,a3,intake,audit,replay,threshold,saved}=estimate(v);
  [a2,a3].forEach((x,i)=>{
   el('sum'+(i+2)).textContent=money(x);
   el('bar'+(i+2)).style.width=100*x/Math.max(a2,a3)+'%';
  });
  el('bar3').style.background=saved<0?'var(--rust)':'var(--green)';
  el('parts').textContent='A3 明细　澄清 '+money(intake)+'　＋　审查 '+money(audit)+'　＋　回看 '+money(replay)+'（各项独立取整至美分）';
  el('result').textContent=(Math.abs(saved)<0.005?'两种路径费用持平。':'A3 比 A2 '+(saved>0?'节省':'多付')+Math.abs(saved).toFixed(2)+'%。')+
   (threshold>1e-8?' 回看率达到约 '+threshold.toFixed(2)+'% 时，两条路径费用相同。':' 即使完全不用回看原文，增加澄清也没有价格优势。');
 }
 el('scenario').addEventListener('input',render);
 el('scenario').addEventListener('reset',()=>setTimeout(render,0));
 function preset(raw,brief,redo){el('raw').value=raw;el('brief').value=brief;el('redo').value=redo;render()}
 el('short').onclick=()=>preset(1500,1200,10);
 el('heavy').onclick=()=>preset(12000,2000,80);
 el('print').onclick=()=>window.print();
 const entries=[...document.querySelectorAll('article')];
 const buttons=[...document.querySelectorAll('#filters button')];
 function show(filter){
  buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.show===filter)));
  entries.forEach(a=>a.hidden=filter!=='all'&&a.dataset.group!==filter);
  el('count').textContent='显示 '+entries.filter(a=>!a.hidden).length+' / '+entries.length+' 条';
 }
 buttons.forEach(b=>b.onclick=()=>show(b.dataset.show));
 function reveal(hash){
  const target=el(hash.slice(1));
  if(target?.tagName==='ARTICLE'&&target.hidden){show('all');target.scrollIntoView()}
 }
 window.addEventListener('hashchange',()=>reveal(location.hash));
 document.querySelectorAll('a[href^="#E"]').forEach(a=>a.addEventListener('click',()=>reveal(a.hash)));
 const nav=[...document.querySelectorAll('aside nav a')];
 function highlight(){
  const active=nav.filter(a=>el(a.hash.slice(1)).getBoundingClientRect().top<=130).pop()||nav[0];
  nav.forEach(a=>a===active?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'));
 }
 window.addEventListener('scroll',highlight,{passive:true});
 window.addEventListener('beforeprint',()=>{el('review').before(Object.assign(document.createElement('span'),{id:'reviewLabel',textContent:'　'+el('review').selectedOptions[0].textContent}))});
 window.addEventListener('afterprint',()=>el('reviewLabel')?.remove());
 window.addEventListener('beforeprint',()=>{el('peak').before(Object.assign(document.createElement('span'),{id:'tariff',textContent:'　'+el('peak').selectedOptions[0].textContent}))});
 window.addEventListener('afterprint',()=>el('tariff')?.remove());
 render();highlight();
}
