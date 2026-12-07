'use strict';
const $=id=>document.getElementById(id),D=window.CAD,E=Engine,
 pct=x=>x==null?'—':(x*100).toFixed(1)+'%',num=x=>x.toFixed(1),
 table=(head,body)=>'<table><thead><tr>'+head.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+body.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>',
 status={review:'待复核',edit:'改为 B',keep:'保留'},manual={};
let rows,stats,active,sheets,focusID='',page=0,summary,revision=0,api;
const isError=r=>r.wrong||r.miss;
function group(list,key){
 let g={};for(const r of list)(g[r[key]]??=[]).push(r);return g
}
function selectScope(){
 rows=D.rows.filter(r=>r.sheet.startsWith($('block').value)&&$('floor').value.includes(r.sheet.at(-1)));
 sheets=Object.keys(group(rows,'sheet'));
 $('sheet').replaceChildren(...sheets.map(s=>new Option(s,s)));
 $('scope').textContent=sheets.length+' 张图纸　·　'+rows.length+' 个构件';
 stats=Object.fromEntries(Object.keys(E.modes).map(m=>[m,E.analyze(rows,m)]));
 page=0;focusID='';$('search').value='';$('state').value='pending';render()
}
function render(){
 active=E.analyze(rows,'guard',manual);
 if(!focusID)focusID=(active.list.find(r=>r.final==='review')||active.list[0]).uid;
 const a=active,g=stats.guard;
 $('cards').innerHTML=[['自动覆盖率',pct(g.coverage),g.tp+' / '+g.yes+' 个应改项自动命中'],['待人工复核',a.waiting+' 项','初始 '+g.queue+' 项 · 已核 '+(g.queue-a.waiting)+' 项'],['当前误改 / 漏改',a.fp+' / '+a.fn,'未决中另有 '+a.pendingTarget+' 个应改项'],['本批拟改',a.edits+' 项','应改 '+g.yes+' 项 · 应保留 '+g.no+' 项']].map(v=>'<div class="tile">'+v[0]+'<b>'+v[1]+'</b><small>'+v[2]+'</small></div>').join('');
 $('fill').style.width=pct(g.queue?1-a.waiting/g.queue:1);
 $('counter').textContent=(g.queue-a.waiting)+' / '+g.queue+' 已核';
 locate(focusID);analysis()
}
function locate(uid){
 focusID=uid;
 const r=active.list.find(x=>x.uid===uid),sheet=r.sheet,objects=active.list.filter(x=>x.sheet===sheet);
 $('sheet').value=sheet;
 let svg='<svg viewBox="-70 -56 740 432" aria-label="结构平面构件，点击定位"><defs><pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#214657" stroke-width=".7"/></pattern></defs><rect x="-70" y="-56" width="740" height="432" fill="url(#grid)"/>';
 for(let j=0;j<4;j++)svg+='<path stroke="#416271" stroke-dasharray="6 5" d="M'+j*200+' -28v376"/><text x="'+j*200+'" y="-34" text-anchor="middle" fill="#99b3c1">'+(1+j)+'</text>';
 for(let j=0;j<3;j++)svg+='<path stroke="#416271" stroke-dasharray="6 5" d="M-33 '+j*160+'h666"/><text x="-49" y="'+(j*160+5)+'" text-anchor="middle" fill="#99b3c1">'+['C','B','A'][j]+'</text>';
 for(const t of objects){
   const color=isError(t)?'#ff6f6d':{review:'#ffab53',keep:'#7997a7',edit:'#42d5b0'}[t.final],vertical=t.h>t.w;
   svg+='<g role="button" tabindex="0" aria-label="'+t.uid+' '+status[t.final]+'" data-id="'+t.uid+'" transform="translate('+t.x+' '+(320-t.y)+')"><title>'+t.uid+' · '+t.why+'</title>';
   if(t.uid===uid)svg+='<rect x="'+(-t.w/2-5)+'" y="'+(-t.h/2-5)+'" width="'+(t.w+10)+'" height="'+(t.h+10)+'" fill="none" stroke="#fff" stroke-width="2.6" stroke-dasharray="5 3"/>';
   svg+='<rect x="'+(-t.w/2)+'" y="'+(-t.h/2)+'" width="'+t.w+'" height="'+t.h+'" stroke="'+color+'" stroke-width="1.7" fill="'+color+'" fill-opacity=".18" rx="2"/><text transform="rotate('+(vertical?-90:0)+')" y="4" text-anchor="middle" font-family="monospace" font-size="'+(t.w===38?10:13)+'" fill="'+(t.final==='keep'?'#c1d3db':color)+'">'+t.tag+(t.w===38?'':' '+(t.final==='edit'?'B':t.grade))+'</text></g>'
 }
 $('drawing').innerHTML=svg+'</svg>';
 const wait=objects.filter(x=>x.final==='review').length,errors=objects.filter(isError).length;
 $('sheetStats').textContent='本图待核 '+wait+'　错误 '+errors;
 $('inspect').innerHTML='<h3>'+uid+' <span class="chip">'+status[r.final]+'</span></h3><div class="facts">'+[['可见编号',r.tag],['原始 → 拟定',r.grade+' → '+(r.final==='review'?'?':r.final==='edit'?'B':r.grade)],['图层',r.layer],['索引',r.reference],['外框尺寸',r.w+' × '+r.h],['豁免',r.locked?'是':'否']].map(p=>'<span>'+p[0]+'<b>'+p[1]+'</b></span>').join('')+'</div><div class="hint">'+r.why+'。'+(r.action==='review'?'请结合图上位置与外形判断。':'该项由规则处理。')+'</div>';
 $('edit').disabled=$('keep').disabled=r.action!=='review';$('undo').disabled=!r.chosen;
 $('next').disabled=!active.waiting;
 $('feedback').textContent=(r.chosen?(isError(r)?'与测试答案冲突，请重新选择。':'与测试答案一致。'):'')+(errors?'本图存在校验错误。':wait?'完成本图剩余 '+wait+' 项后可导出副本。':'本图通过样本校验，可导出副本。');
 $('dxf').disabled=!!(wait||errors);ledger()
}
function next(){
 const arr=active.list,i=arr.findIndex(r=>r.uid===focusID),r=arr.slice(i+1).concat(arr.slice(0,i+1)).find(r=>r.final==='review');
 if(r)locate(r.uid)
}
function ledger(){
 const state=$('state').value,q=$('search').value.trim().toUpperCase(),items=active.list.filter(r=>r.uid.includes(q)&&({pending:r.final==='review',all:true,done:!!r.chosen,error:isError(r),edit:r.final==='edit',keep:r.final==='keep'})[state]);
 const pages=Math.max(1,Math.ceil(items.length/6));page=Math.min(page,pages-1);
 $('count').textContent=items.length+' 项';$('page').textContent=(page+1)+' / '+pages;
 $('prev').disabled=!page;$('more').disabled=page===pages-1;
 $('queue').innerHTML=items.length?table(['构件编号','图层','可见编号','原标号','判定依据','处理状态','校验'],items.slice(page*6,page*6+6).map(r=>['<button data-id="'+r.uid+'">'+r.uid+'</button>',r.layer,r.tag,r.grade,r.why,status[r.final],r.final==='review'?'未决':isError(r)?'错误':'一致'])):'<p>当前筛选没有匹配构件。</p>';
 $('queue').querySelectorAll('[data-id]').forEach(el=>el.closest('tr').classList.toggle('sel',el.dataset.id===focusID))
}
function analysis(){
 const g=stats.guard,b=stats.text,l=stats.layer;
 $('compare').innerHTML=Object.entries(stats).map(([m,r])=>{
 const values=[r.tp,r.no-r.fp-(r.waiting-r.pendingTarget),r.fp,r.fn,r.waiting];
 return '<div class="line"><b>'+E.modes[m]+'</b><small>误改 '+r.fp+'　漏改 '+r.fn+'　待核 '+r.waiting+'</small></div><div class="stack">'+values.map((v,i)=>'<i title="'+['正确修改','正确保留','误改','漏改','转人工'][i]+' '+v+'" class="'+['','slate','red','blue','orange'][i]+'" style="width:'+100*v/r.n+'%"></i>').join('')+'</div>'}).join('');
 $('rates').innerHTML=table(['策略','误改率','漏改率','自动覆盖','转人工'],Object.entries(stats).map(([m,r])=>[E.modes[m],pct(r.fpr),pct(r.fnr),pct(r.coverage),pct(r.share)]));
 const reasons=Object.entries(group(g.list.filter(x=>x.action==='review'),'why')).map(([why,v])=>[why,v.length]).sort((a,b)=>b[1]-a[1]);
 $('reasons').innerHTML=reasons.map(([k,v])=>'<div class="item"><div class="line">'+k+'<b>'+v+' 项 · '+pct(v/g.queue)+'</b></div><div class="bar"><div style="width:'+pct(v/g.queue)+'"></div></div></div>').join('')||'没有待核项';
 const groups=Object.entries(group(g.list,'kind')).map(([k,rs])=>[E.labels[k],rs.length,rs.filter(x=>x.target).length,rs.filter(x=>x.final==='edit').length,rs.filter(x=>x.final==='review').length]);
 $('typeTable').innerHTML=table(['类型','总数','应改','自动改','待核'],groups);
 const notes=[['只看标号会改错哪些对象？','排除豁免项后，按标号替换仍会误改 '+b.fp+' 个板或柱。仅按图层会漏掉 '+l.fn+' 个目标梁。'],['自动覆盖了多少目标？','多条件校验自动命中 '+g.tp+' 个目标，另有 '+g.pendingTarget+' 个目标待判。初始转人工率为 '+pct(g.share)+'。'],['下一轮验证',reasons.length?'优先检查“'+reasons[0][0]+'”的 '+reasons[0][1]+' 项，在新图集复测转人工率并核对误改。':'扩大图纸样本，核查豁免项是否仍能保留。']];
 $('findings').innerHTML=notes.map(([k,v])=>'<div><b>'+k+'</b><p>'+v+'</p></div>').join('');
 summary={sheets,strategies:Object.fromEntries(Object.entries(stats).map(([k,{list,...m}])=>[k,m])),reasons,groups,current:{pending:active.waiting,false_edits:active.fp,misses:active.fn,proposed:active.edits},notes};
 forecast()
}
function forecast(){
 const m=+$('m').value,c=+$('c').value,s=+$('s').value;
 $('mVal').textContent=m+' 秒 / 件';$('cVal').textContent=c+' 秒 / 项';$('sVal').textContent=s+' 分钟 / 图';
 const f=E.scenario(stats.guard,sheets.length,m,c,s);
 const max=Math.max(f.baseline,f.cost);
 $('forecast').innerHTML='<strong style="color:'+(f.net<0?'#bd4e22':'#087866')+'">'+(f.net>=0?'节省 ':'增加 ')+num(Math.abs(f.net))+' 分钟</strong>'+[['全人工流程',f.baseline],['规则与人工复核',f.cost]].map(([k,v],i)=>'<div class="line">'+k+'<b>'+num(v)+' 分钟</b></div><div class="bar"><div style="width:'+pct(v/max)+';background:'+(i?'#11967d':'#8da3ae')+'"></div></div>').join('')+'<p>'+(f.threshold==null?'没有转人工项。':f.threshold<=0?'固定开销已达到人工总时长。':'每个待核项平均耗时低于 '+num(f.threshold)+' 秒时，辅助流程才节时。')+'这些工时均为假设，尚无真实设计院计时。</p>';
 summary.forecast={manual_seconds:m,review_seconds:c,setup_minutes:s,...f};revision++;$('answer').textContent=''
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
$('csv').onclick=()=>save('CR-01.csv','\ufeff'+['构件,句柄,图层,标注,原值,提议值,规则判断,原因,人工判断,测试答案,一致性',...active.list.map(r=>[r.uid,r.handle,r.layer,r.tag,r.grade,r.final==='review'?'待核':r.final==='edit'?'B':r.grade,status[r.action],r.why,status[r.chosen]||'',r.target?'修改':'保留',r.final==='review'?'未决':isError(r)?'错误':'一致'].join(','))].join('\r\n'),'text/csv');
$('report').onclick=()=>save('CR-01.md',['# 标号变更校审 · CR-01','合成 DXF 工作流验证，不能作为实际设计院绩效。','范围 '+sheets.join('、'),'## 策略对照',...summary.notes.map(n=>n.join('\n\n')),'## 人工复核','当前未决 '+active.waiting+'，误改 '+active.fp+'，漏改 '+active.fn+'。','## 工时情景',$('forecast').innerText,$('answer').textContent,'## 复核数据与假设','    '+JSON.stringify(summary,null,2).replaceAll('\n','\n    '),'样本 SHA-256 '+D.sha256].join('\n\n'),'text/markdown');
$('sheet').onchange=()=>{let rs=active.list.filter(x=>x.sheet===$('sheet').value);locate((rs.find(x=>x.final==='review')||rs[0]).uid)};
$('block').onchange=$('floor').onchange=selectScope;
$('next').onclick=next;
for(const op of ['edit','keep','undo'])$(op).onclick=()=>{if(op==='undo')delete manual[focusID];else manual[focusID]=op;render()};
for(const k of ['search','state'])$(k).oninput=()=>{page=0;ledger()};
$('prev').onclick=()=>{page--;ledger()};$('more').onclick=()=>{page++;ledger()};
document.onclick=e=>{const t=e.target.closest('[data-id]');if(t){const inQueue=t.closest('#queue');locate(t.dataset.id);if(inQueue)document.querySelector('.grid').scrollIntoView({block:'start'})}};
$('drawing').onkeydown=e=>{if(['Enter',' '].includes(e.key)&&e.target.dataset.id){e.preventDefault();locate(e.target.dataset.id)}};
for(const k of ['m','c','s'])$(k).oninput=forecast;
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
selectScope()
