'use strict';
const $=id=>document.getElementById(id),D=window.CAD,E=Engine,P=Planner,
 pct=x=>x==null?'—':(x*100).toFixed(1)+'%',
 table=(head,body)=>'<table><thead><tr>'+head.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+body.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>',
 states={review:'待复核',edit:'拟改',keep:'保留'},sessions=new Map(),name=id=>id+' · '+P.drawings[id];
let draft,plan,manual,rows,stats,active,sheets,focusID='',page=0,summary,revision=0,api;
function group(list,key){let g={};for(const r of list)(g[r[key]]??=[]).push(r);return g}
function invalidate(){
 draft=null;$('steps').replaceChildren();$('execute').disabled=$('planFile').disabled=true;
 $('parseInfo').textContent='请先解析本次需求。';$('analysisLink').hidden=true;$('results').hidden=true;$('work').hidden=$('newDrawing').hidden=true;revision++
}
function parse(){
 invalidate();
 try{
   draft=P.parse($('request').value);
   $('steps').replaceChildren(...draft.steps.map(text=>{let li=document.createElement('li');li.textContent=text;return li}));
   $('execute').disabled=$('planFile').disabled=false;
   $('parseInfo').textContent=draft.type==='change'?'已识别标号变更，请核对图号与条件。':'已识别新绘任务，请核对坐标。'
 }catch(e){$('parseInfo').textContent=e.message}
}
function execute(){
 if(!draft)return;
 plan=draft;
 if(plan.type==='draw'){
   $('newDrawing').hidden=false;
   $('newTitle').textContent='03　新图预览 · '+plan.id;
   const a=plan.shapes,minX=Math.min(...a.map(q=>q.x-(q.r||0))),maxX=Math.max(...a.map(q=>q.x+(q.r||q.w))),
   minY=Math.min(...a.map(q=>q.y-(q.r||0))),maxY=Math.max(...a.map(q=>q.y+(q.r||q.h))),pad=Math.max(maxX-minX,maxY-minY)*.08;
   $('preview').innerHTML='<svg viewBox="'+[minX-pad,-maxY-pad,maxX-minX+2*pad,maxY-minY+2*pad].join(' ')+'"><g stroke="#55debd" stroke-width="'+pad/22+'" fill="none">'+a.map(q=>q.r?'<circle cx="'+q.x+'" cy="'+(-q.y)+'" r="'+q.r+'"/>':'<rect x="'+q.x+'" y="'+(-q.y-q.h)+'" width="'+q.w+'" height="'+q.h+'"/>').join('')+'</g></svg>';
   $('newDrawing').scrollIntoView();return
 }
 const key=JSON.stringify(plan);
 if(!sessions.has(key))sessions.set(key,{});
 manual=sessions.get(key);
 $('work').hidden=false;$('drawingSearch').value='';$('applied').textContent=P.names[plan.target]+' · '+plan.from+' → '+plan.to+'　/　豁免项锁定';
 filterDrawings();$('work').scrollIntoView()
}
function filterDrawings(){
 const q=$('drawingSearch').value.trim().toUpperCase();
 sheets=plan.ids.filter(id=>name(id).includes(q));
 $('range').replaceChildren(new Option('全部匹配图纸 ('+sheets.length+')',''),...sheets.map(id=>new Option(name(id),id)));
 selectScope()
}
function selectScope(){
 const ids=$('range').value?[$('range').value]:sheets;
 $('analysisLink').hidden=!ids.length;$('results').hidden=!ids.length;$('empty').hidden=!!ids.length;$('report').disabled=!ids.length;
 rows=D.rows.filter(r=>ids.includes(r.sheet));
 $('sheet').replaceChildren(...ids.map(s=>new Option(name(s),s)));
 $('scope').textContent=ids.length+' 张图纸　·　'+rows.length+' 个构件';
 if(!rows.length)return;
 stats=Object.fromEntries(Object.keys(E.modeNames).map(m=>[m,E.analyze(rows,plan,{},m)]));
 page=0;focusID='';$('search').value='';$('state').value='pending';render()
}
function render(){
 active=E.analyze(rows,plan,manual);
 if(!focusID)focusID=(active.list.find(r=>r.final==='review'||r.open)||active.list[0]).uid;
 const a=active;
 $('cards').innerHTML=[['剩余待复核',a.waiting+' 项','初始 '+a.queue+' 项 · 已核 '+(a.queue-a.waiting)+' 项'],['已标记漏改',a.markedMiss+' 项','由技术人员标记'],['已标记错改',a.markedWrong+' 项','两类标记共 '+a.open+' 项未处理'],['本批拟改',a.edited+' 项','另有 '+a.kept+' 项保留']].map(v=>'<div class="tile">'+v[0]+'<b>'+v[1]+'</b><small>'+v[2]+'</small></div>').join('');
 $('fill').style.width=pct(a.queue?1-a.waiting/a.queue:1);
 $('counter').textContent=(a.queue-a.waiting)+' / '+a.queue+' 已核';
 locate(focusID);analysis()
}
function flagName(r){return r.flag?(r.flag==='miss'?'已标记漏改':'已标记错改')+(r.open?' · 未处理':' · 已纠正'):'—'}
function locate(uid){
 focusID=uid;
 const r=active.list.find(x=>x.uid===uid),sheet=r.sheet,objects=active.list.filter(x=>x.sheet===sheet);
 $('sheet').value=sheet;
 let svg='<svg viewBox="-70 -56 740 432" aria-label="结构平面构件，点击定位"><defs><pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#214657" stroke-width=".7"/></pattern></defs><rect x="-70" y="-56" width="740" height="432" fill="url(#grid)"/>';
 for(let j=0;j<4;j++)svg+='<path stroke="#416271" stroke-dasharray="6 5" d="M'+j*200+' -28v376"/><text x="'+j*200+'" y="-34" text-anchor="middle" fill="#99b3c1">'+(1+j)+'</text>';
 for(let j=0;j<3;j++)svg+='<path stroke="#416271" stroke-dasharray="6 5" d="M-33 '+j*160+'h666"/><text x="-49" y="'+(j*160+5)+'" text-anchor="middle" fill="#99b3c1">'+['C','B','A'][j]+'</text>';
 for(const t of objects){
   const color=t.open?'#ff6f6d':{review:'#ffab53',keep:'#7997a7',edit:'#42d5b0'}[t.final],vertical=t.h>t.w;
   svg+='<g role="button" tabindex="0" aria-label="'+t.uid+' '+states[t.final]+'" data-id="'+t.uid+'" transform="translate('+t.x+' '+(320-t.y)+')"><title>'+t.uid+' · '+t.why+'</title>';
   if(t.uid===uid)svg+='<rect x="'+(-t.w/2-5)+'" y="'+(-t.h/2-5)+'" width="'+(t.w+10)+'" height="'+(t.h+10)+'" fill="none" stroke="#fff" stroke-width="2.6" stroke-dasharray="5 3"/>';
   svg+='<rect x="'+(-t.w/2)+'" y="'+(-t.h/2)+'" width="'+t.w+'" height="'+t.h+'" stroke="'+color+'" stroke-width="1.7" fill="'+color+'" fill-opacity=".18" rx="2"/><text transform="rotate('+(vertical?-90:0)+')" y="4" text-anchor="middle" font-family="monospace" font-size="'+(t.w===38?10:13)+'" fill="'+(t.final==='keep'?'#c1d3db':color)+'">'+t.tag+(t.w===38?'':' '+(t.final==='edit'?t.to:t.grade))+'</text></g>'
 }
 $('drawing').innerHTML=svg+'</svg>';
 const wait=objects.filter(x=>x.final==='review').length,errors=objects.filter(x=>x.open).length;
 $('sheetStats').textContent='本图待核 '+wait+'　未处理标记 '+errors;
 $('inspect').innerHTML='<h3>'+uid+' <span class="chip">'+states[r.final]+'</span></h3><div class="facts">'+[['可见编号',r.tag],['原始 → 拟定',r.grade+' → '+(r.final==='review'?'?':r.final==='edit'?r.to:r.grade)],['图层',r.layer],['索引',r.reference],['外框尺寸',r.w+' × '+r.h],['豁免',r.locked?'是':'否']].map(p=>'<span>'+p[0]+'<b>'+p[1]+'</b></span>').join('')+'</div><div class="hint">'+r.why+'。'+(r.action==='review'?'请结合图上位置与外形判断。':'该项由规则处理。')+'</div>';
 const locked=!!r.locked||r.grade!==plan.from;
 $('edit').textContent='确认改为 '+plan.to;
 $('edit').disabled=locked||r.final==='edit';$('keep').disabled=locked||r.final==='keep';$('undo').disabled=!r.chosen&&!r.flag;
 $('miss').disabled=locked||r.final!=='keep'||r.open;$('wrong').disabled=locked||r.final!=='edit'||r.open;
 $('next').disabled=!active.waiting&&!active.open;
 $('feedback').textContent=(r.flag?flagName(r)+'。':'')+(errors?'本图有 '+errors+' 项标记待处理，请纠正或撤销。':wait?'本图剩余 '+wait+' 项待复核。':'本图复核流程已完成，可导出副本。');
 $('dxf').disabled=!!(wait||errors);ledger()
}
function next(){
 const arr=active.list,i=arr.findIndex(r=>r.uid===focusID),r=arr.slice(i+1).concat(arr.slice(0,i+1)).find(r=>r.final==='review'||r.open);
 if(r)locate(r.uid)
}
function ledger(){
 const state=$('state').value,q=$('search').value.trim().toUpperCase(),items=active.list.filter(r=>r.uid.includes(q)&&({pending:r.final==='review',all:true,done:!!r.chosen,flag:!!r.flag,open:r.open,edit:r.final==='edit',keep:r.final==='keep'})[state]);
 const pages=Math.max(1,Math.ceil(items.length/6));page=Math.min(page,pages-1);
 $('count').textContent=items.length+' 项';$('page').textContent=(page+1)+' / '+pages;
 $('prev').disabled=!page;$('more').disabled=page===pages-1;
 $('queue').innerHTML=items.length?table(['构件编号','图层','可见编号','原标号','判定依据','处理状态','技术人员标记'],items.slice(page*6,page*6+6).map(r=>['<button data-id="'+r.uid+'">'+r.uid+'</button>',r.layer,r.tag,r.grade,r.why,states[r.final],flagName(r)])):'<p>当前筛选没有匹配构件。</p>';
 $('queue').querySelectorAll('[data-id]').forEach(el=>el.closest('tr').classList.toggle('sel',el.dataset.id===focusID))
}
function analysis(){
 const a=active,g=stats.guard;
 $('compare').innerHTML=Object.entries(stats).map(([m,r])=>'<div class="line"><b>'+E.modeNames[m]+'</b><small>拟改 '+r.edited+'　保留 '+r.kept+'　待核 '+r.queue+'</small></div><div class="stack">'+[r.edited,r.kept,r.queue].map((v,i)=>'<i title="'+['拟改','保留','待核'][i]+' '+v+'" class="'+['','slate','orange'][i]+'" style="width:'+100*v/r.n+'%"></i>').join('')+'</div>').join('');
 $('rates').innerHTML=table(['策略','拟改','保留','转人工率'],Object.entries(stats).map(([m,r])=>[E.modeNames[m],r.edited,r.kept,pct(r.queue/r.n)]));
 const reasons=Object.entries(group(g.list.filter(x=>x.action==='review'),'why')).map(([why,v])=>[why,v.length]).sort((a,b)=>b[1]-a[1]);
 $('reasons').innerHTML=reasons.map(([k,v])=>'<div class="item"><div class="line">'+k+'<b>'+v+' 项 · '+pct(v/g.queue)+'</b></div><div class="bar"><div style="width:'+pct(v/g.queue)+'"></div></div></div>').join('')||'没有待核项';
 const groups=Object.entries(group(a.list,'sheet')).map(([id,rs])=>[id,rs.length,rs.filter(x=>x.final==='edit').length,rs.filter(x=>x.final==='review').length,rs.filter(x=>x.flag).length]);
 $('typeTable').innerHTML=table(['图号','总数','拟改','待核','已标记'],groups);
 const notes=[['初始分流','按标号拟改 '+stats.text.edited+' 项，按图层拟改 '+stats.layer.edited+' 项。多条件校验转人工 '+g.queue+' 项，占 '+pct(g.queue/g.n)+'。'],['复核进度','已完成 '+(a.queue-a.waiting)+' 项初始待核任务。技术人员共标记 '+(a.markedMiss+a.markedWrong)+' 项，已纠正 '+(a.markedMiss+a.markedWrong-a.open)+' 项。'],['优先核查',a.open?'先处理 '+a.open+' 个未关闭的人工标记。':a.waiting?'当前仍有 '+a.waiting+' 项待核。初始队列中最多的是“'+reasons[0][0]+'”。':'当前范围没有未决项，导出前请核对图号和变更范围。']];
 $('findings').innerHTML=notes.map(([k,v])=>'<div><b>'+k+'</b><p>'+v+'</p></div>').join('');
 const {list,...current}=a;
 summary={strategies:Object.fromEntries(Object.entries(stats).map(([k,{list,...m}])=>[k,m])),reasons,groups,current,notes};
 revision++;$('answer').textContent=''
}
function save(name,content,type='text/plain'){
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
$('dxf').onclick=async()=>{
 const sheet=$('sheet').value,items=active.list.filter(x=>x.sheet===sheet);
 try{
 const raw=await new Response(new Blob([Uint8Array.from(atob(D.files[sheet]),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
 save(sheet+'-reviewed.dxf',E.patch(raw,items),'application/dxf')
 }catch(e){$('feedback').textContent='未导出。请检查源文件或使用支持 gzip 解压的现代浏览器。'}
};
$('csv').onclick=()=>save('review.csv','\ufeff'+['图纸,构件,句柄,图层,标注,原值,提议值,规则判断,原因,人工判断,技术人员标记',...active.list.map(r=>[r.sheet,r.uid,r.handle,r.layer,r.tag,r.grade,r.final==='review'?'待核':r.final==='edit'?r.to:r.grade,states[r.action],r.why,states[r.chosen]||'',flagName(r)].join(','))].join('\r\n'),'text/csv');
$('report').onclick=()=>save('review.md',['# 图纸变更校审','合成样本，仅描述复核进展与人员标记。','## 操作指令',...plan.steps,'当前筛选 '+$('scope').textContent,'## 过程解读',...summary.notes.map(n=>n.join('\n\n')),$('answer').textContent,'## 图纸明细（图号、总数、拟改、待核、已标记）','    '+JSON.stringify(summary,null,2).replaceAll('\n','\n    '),'样本 SHA-256 '+D.sha256].join('\n\n'),'text/markdown');
$('planFile').onclick=()=>save('commands.json',JSON.stringify(draft,null,2),'application/json');
$('saveNew').onclick=()=>save(plan.id+'.dxf',P.dxf(plan),'application/dxf');
$('sheet').onchange=()=>{let rs=active.list.filter(x=>x.sheet===$('sheet').value);locate((rs.find(x=>x.final==='review'||x.open)||rs[0]).uid)};
$('range').onchange=selectScope;$('drawingSearch').oninput=filterDrawings;
$('next').onclick=next;
for(const op of ['edit','keep','undo','miss','wrong'])$(op).onclick=()=>{
 const r=active.list.find(r=>r.uid===focusID);manual[focusID]=E.decide(r,op,plan.from);render()
};
for(const k of ['search','state'])$(k).oninput=()=>{page=0;ledger()};
$('prev').onclick=()=>{page--;ledger()};$('more').onclick=()=>{page++;ledger()};
document.onclick=e=>{const t=e.target.closest('[data-id]');if(t){const inQueue=t.closest('#queue');locate(t.dataset.id);if(inQueue)document.querySelector('.grid').scrollIntoView({block:'start'})}};
$('drawing').onkeydown=e=>{if(['Enter',' '].includes(e.key)&&e.target.dataset.id){e.preventDefault();locate(e.target.dataset.id)}};
$('audit').textContent='原始 '+D.audit.raw+' 行　/　合并重复 '+D.audit.duplicates+' 行　/　剔除无效 '+D.audit.invalid+' 行　/　有效 '+D.audit.valid+' 行';
if(['localhost','127.0.0.1'].includes(location.hostname))fetch('/api/status').then(r=>r.json()).then(r=>{if(r.ready){api=r;$('ask').textContent='发送汇总并分析 · 可能计费'}}).catch(()=>{});
$('ask').onclick=async()=>{
 if(!api)return $('modal').showModal();
 const n=revision,{notes,...facts}=summary;
 $('ask').disabled=true;$('answer').textContent='正在分析当前范围…';
 try{
 let r=await fetch('/api/analyze',{method:'POST',headers:{'Content-Type':'application/json','X-VisionLab':api.nonce},body:JSON.stringify(facts)});
 if(!r.ok)throw Error();const result=await r.json();
 if(n===revision)$('answer').textContent=['summary','metrics','trend','alerts'].map(k=>result[k]).join('\n')
 }catch{if(n===revision)$('answer').textContent='模型请求失败，已保留离线分析。'}finally{$('ask').disabled=false}
};
$('catalog').textContent=Object.keys(P.drawings).map(name).join('　');
$('request').oninput=invalidate;$('parse').onclick=parse;$('execute').onclick=execute;
for(const type of ['draw','change'])$(type+'Ex').onclick=()=>{$('request').value=P.examples[type];parse()};
$('changeEx').click();
if(location.hash==='#analysis'){execute();$('analysis').scrollIntoView()}
