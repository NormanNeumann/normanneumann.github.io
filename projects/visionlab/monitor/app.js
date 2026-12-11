const $=id=>document.getElementById(id),D=window.VL_DATA,avg=(r,k)=>r.reduce((s,x)=>s+x[k],0)/r.length,
 pct=n=>(100*n).toFixed(2)+'%',delta=n=>(n>0?'+':'')+(100*n).toFixed(2),cls=n=>n<0?'down':'up',
 table=(headers,rows)=>'<table><thead><tr>'+headers.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
let page='history',snapshot={},liveData={},api={},version=0,cell=[8,8];
function plot(steps,series){
 const ys=series.flatMap(s=>s.values).filter(Number.isFinite),low=Math.min(...ys),range=Math.max(.0004,Math.max(...ys)-low),x=i=>65+460*(steps[i]-steps[0])/(steps.at(-1)-steps[0]||1),y=v=>180-150*(v-low)/range;
 let svg='<svg class="plot" viewBox="0 0 570 221" role="img" aria-label="横轴为训练步数，纵轴为损失" fill="#607696" font-size="13">';
 for(let j=0;j<=4;j++){let v=low+range*j/4;svg+='<path stroke="#e0e8f6" d="M65 '+y(v)+'H525"/><text x="0" y="'+(y(v)+5)+'">'+v.toFixed(4)+'</text>'}
 steps.forEach((s,j)=>{if(j===steps.length-1||(j%Math.ceil(steps.length/5)===0 && (steps.at(-1)-s)/(steps.at(-1)-steps[0])>.12))svg+='<text text-anchor="middle" x="'+x(j)+'" y="210">'+s+'</text>'});
 for(let s of series){
 const path=s.values.map((v,j)=>Number.isFinite(v)?((Number.isFinite(s.values[j-1])?'L':'M')+x(j)+','+y(v)):'').join(' ');
 svg+='<path fill="none" stroke="'+s.color+'" stroke-width="3" d="'+path+'"/>';
 s.values.forEach((v,j)=>{if(Number.isFinite(v))svg+='<circle cx="'+x(j)+'" cy="'+y(v)+'" r="'+(steps.length<=30?4:2)+'" fill="'+s.color+'" stroke="white"><title>'+(s.label||s.arm||'Loss')+' · '+steps[j]+' · '+v.toFixed(6)+'</title></circle>'})}
 return svg+'</svg>'
}
const metrics=['miou','building','sky','window','stairs','dark_recall','bright_recall'],names=['mIoU','建筑','天空','窗户','楼梯','暗部召回','亮部召回'];
function summarize(rows){return Object.fromEntries(metrics.map(k=>[k,avg(rows,k)]))}
function refresh(){
 const role=$('role').value,arm=$('arm').value,seed=$('seed').value,filter=r=>seed==='all'||r.seed===+seed,
 rows=D.evaluation.filter(r=>filter(r)&&r.arm===arm&&r.role===role),group=c=>summarize(rows.filter(r=>r.config===c)),a=group('baseline'),b=group('selected'),diff=metrics.map(k=>b[k]-a[k]),limit=+$('limit').value;
 $('cards').innerHTML=[0,1,2,5].map(j=>'<div class="tile">'+names[j]+(j===1||j===2?' IoU':j===5?'率':'')+' · 8/8<div>'+pct(b[metrics[j]])+'</div><span class="'+cls(diff[j])+'">'+delta(diff[j])+' 个百分点</span>　<em>较 4/4</em></div>').join('');
 const steps=[128,256,384,512],series=['multi','single'].map((key,j)=>({arm:key,color:j?'#9563db':'#326afa',values:steps.map(step=>avg(D.training.filter(r=>filter(r)&&r.arm===key&&r.step===step),'mean_l1'))}));
 $('loss').innerHTML=plot(steps,series);
 $('lossnote').textContent='每 128 步记录一次。末窗多图 '+series[0].values[3].toFixed(5)+'，单图 '+series[1].values[3].toFixed(5)+'。';
 $('classes').innerHTML=metrics.slice(1,5).map((k,i)=>'<div class="pair">'+names[i+1]+'<div><u style="width:'+pct(a[k])+'"></u><u style="width:'+pct(b[k])+'"></u></div><div><small>'+pct(a[k])+'</small>'+pct(b[k])+'</div><b class="'+cls(diff[i+1])+'">'+delta(diff[i+1])+'</b></div>').join('');
 $('light').innerHTML=[5,6].map(j=>'<span>'+names[j]+'　'+pct(a[metrics[j]])+' → '+pct(b[metrics[j]])+'</span>').join('');
 const fail=diff[2]*100 < -limit,pass=!fail&&diff[0]>0;
 $('tol').value=limit;$('flag').textContent=pass?'进入独立复验':'暂缓替换基线';$('flag').className=pass?'up':'down';
 $('reason').textContent=(fail?'天空 IoU 降幅超过容许值。下一轮固定编码器与映射规则，在选型集分别测试 4/8 和 8/4，检查天空与建筑的混淆，再用新样本验证。':pass?'平均分提升且天空指标满足当前限制。锁定配置和阈值，用未参与选择的新图复验，并单独检查窗户与楼梯。':'平均分没有提高。保留 4/4，按种子排查分项变化。')+(seed==='all'?'':' 当前只选了一个种子，不能判断跨种子稳定性。');
 const test=D.backtest.filter(r=>filter(r)&&r.arm===arm);
 $('forecast').innerHTML=table(['种子','预测','实测','绝对误差'],test.map(r=>[r.seed,...['forecast','actual','error'].map(k=>r[k].toFixed(5))]))+'<b>趋势 MAE　'+avg(test,'error').toFixed(5)+'</b>　沿用上次　'+avg(test,'naive').toFixed(5)+'<p>'+(test.length===1?'仅 1 次回测，不能判断哪种方法更稳。':avg(test,'error')<avg(test,'naive')?'本组趋势外推误差更小，仍需更多实验。':'沿用上次更准，本组不宜依赖趋势外推。')+'</p>';
 const order=[1,2,3,4].sort((i,j)=>diff[j]-diff[i]),first=order[0],last=order.at(-1);
 let drops=rows.filter(r=>r.config==='selected'&&r.sky<rows.find(t=>t.seed===r.seed&&t.config==='baseline').sky).length;
 const note=names[first]+'增幅最高（'+delta(diff[first])+' 个百分点），对四类均值贡献 '+delta(diff[first]/4)+' 个百分点。'+names[last]+'增幅最低（'+delta(diff[last])+' 个百分点）。'+test.length+' 组配对中有 '+drops+' 组天空退步。重建损失只衡量像素还原，不能替代分项评测。';
 snapshot={role,arm,seed,baseline44:a,candidate88:b,delta_pp:Object.fromEntries(metrics.map((k,i)=>[k,+delta(diff[i])])),sky_drops:drops,steps,series,backtest:test,MAE:avg(test,'error'),naive_MAE:avg(test,'naive'),sky_limit_pp:limit,note,decision:$('flag').textContent+'。'+$('reason').textContent};
 heat();sync()
}
function heat(){
 const rows=D.selection.filter(r=>$('seed').value==='all'||r.seed===+$('seed').value),at=(i,j)=>summarize(rows.filter(r=>r.appearance===i&&r.region===j));
 let html='<span>K</span>'+[4,5,6,7,8].map(n=>'<span>'+n+'</span>').join('');
 for(let i=3;i<=8;i++){html+='<span>'+i+'</span>';for(let j=4;j<=8;j++){
 let v=at(i,j).miou,t=Math.min(1,Math.max(.07,(v-.10)*4));
 html+='<button class="'+(i===cell[0]&&j===cell[1]?'chosen':'')+'" data-cell="'+i+','+j+'" style="background:rgba(25,83,201,'+t+');color:'+(t>.59?'white':'#102347')+'">'+(100*v).toFixed(1)+'</button>'}}
 $('heat').innerHTML=html;let m=at(...cell);$('focus').textContent=cell.join('/')+'　'+metrics.slice(0,5).map((k,j)=>names[j]+' '+pct(m[k])).join('　');
 snapshot.selection_multi={K:cell,metrics:m}
}
$('heat').onclick=e=>{if(e.target.dataset.cell){cell=e.target.dataset.cell.split(',').map(Number);heat();sync()}};
for(let k of ['seed','role','arm','limit'])$(k).oninput=refresh;
function sync(keep=false){
 if(!keep){version++;$('answer').textContent=''}$('interpret').textContent=page==='history'?'离线指标解读 · '+snapshot.note:liveData.note||'开始训练后可解读当前进度。';
 $('analyze').disabled=page==='live'&&!liveData.note
}
document.querySelectorAll('nav button').forEach(btn=>btn.onclick=()=>{
 page=btn.dataset.tab;document.querySelectorAll('main > section').forEach(s=>s.hidden=s.id!==page);
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b===btn));
 const log = document.querySelector('.act-panel');
 if(page==='live') $('log-column').append(log); else $('log-home').after(log);
 $('context-label').textContent=page==='live'?'VISIONLAB　/　TRAINING':'VISIONLAB　/　SEGMENTATION';
 $('title').textContent={history:'建筑分割实验',live:'实时训练监控',audit:'数据与口径'}[page];$('save').hidden=$('ai').hidden=page==='audit';sync()
});
const defs={role:'评测集用途',arm:'single 单图 / multi 多图',seed:'随机初始化种子',step:'窗口末步数',mean_l1:'窗口内平均绝对重建误差，越低越好',device:'训练设备',init_sha256:'初始权重摘要，用于配对',appearance:'外观簇数',region:'区域簇数',config:'baseline 4/4 或 selected 8/8',miou:'四类平均交并比',building:'建筑 IoU',sky:'天空 IoU',window:'窗户 IoU',stairs:'楼梯 IoU',dark_recall:'建筑暗部召回率',bright_recall:'建筑亮部召回率'};
$('tables').innerHTML=table(['原表 ↓','原始','有效','重复','无效'],Object.entries(D.audit).map(([k,r])=>['<a download href="data/'+k+'.csv">'+k+'.csv</a>',r.raw,r.valid,r.duplicates,r.invalid]));
$('fields').innerHTML=Object.entries(D.fields).map(([k,v])=>'<div><b>'+k+'</b><p>'+v.map(f=>'<code>'+f+'</code> '+defs[f]).join('　')+'</p><details><summary>预览前 3 行及 SHA-256</summary>'+D[k].slice(0,3).map(r=>'<p>'+Object.values(r).join(' , ')+'</p>').join('')+D.audit[k].sha256+'</details></div>').join('');
function current(){return page==='history'?snapshot:liveData}
$('save').onclick=()=>{
 const data=current();if(!data.note)return alert('请先运行一轮训练。');
 const report=['# VisionLab · '+$('title').textContent,new Date().toISOString(),'## 指标解读',data.note,$('answer').textContent,'## 下一轮判断',data.decision,'## 复核数据',JSON.stringify({...data,history:page==='live'&&selected==='remote'?remote:undefined},null,2),'来源 https://normanneumann.github.io/projects/visionlab/monitor/'].join('\n\n');
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([report],{type:'text/markdown'}));a.download='VisionLab-'+page+'.md';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
};
$('analyze').onclick=async()=>{
 if(!api.ready)return $('setup').showModal();
 const n=++version,step=current().step,unit=current().unit||'步';$('analyze').disabled=true;$('answer').textContent='正在解读当前快照…';
 try{const {decision,note,...facts}=current(),res=await fetch('/api/analyze',{method:'POST',headers:{'X-VisionLab':api.nonce,'Content-Type':'application/json'},body:JSON.stringify(facts)}),o=await res.json();
 if(n===version)$('answer').textContent=res.ok?(step?'第 '+step+' '+unit+' 快照 · ':'')+['总体判断','核心指标','结构与趋势','异常与局限'].map((key,i)=>key+'　'+o[['summary','metrics','trend','alerts'][i]]).join('\n'):'调用失败，检查服务配置或稍后重试。'}
 catch{if(n===version)$('answer').textContent='无法连接分析服务。'}finally{if(n===version)$('analyze').disabled=false}
};
refresh()
