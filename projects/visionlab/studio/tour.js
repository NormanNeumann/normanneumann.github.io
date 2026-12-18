const $=id=>document.getElementById(id);
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const btn=(title,action,cls)=>{const b=node('button',title,cls);b.onclick=()=>{pause();action()};return b};
const pct=x=>(100*x).toFixed(2)+'%', ms=x=>x.toFixed(2)+' ms';
const [a,b,c]=data.metrics,score=data.scores[0],speed=(1-b.batch_ms/a.batch_ms)*100;
let pos=0,approved=null,mode=0,start=0,playing=false;
const stage=$('stage'),story=$('story'),cap=$('cap');
let active='digits';
const digitSteps=['开发集对照','复验审批','封存复算','重复拦截'];
function plot(host,r,i,held){
 const [y,base,trial,pixels]=r;
 const box=node('div',null,'digit'),cv=node('canvas');cv.width=cv.height=8;
 const g=cv.getContext('2d');
 for(let k=0;k<64;k++){g.fillStyle='rgba(181,255,213,'+parseInt(pixels[k],17)/16+')';g.fillRect(k%8,Math.floor(k/8),1,1)}
 cv.setAttribute('aria-label','手写数字 '+y);cv.setAttribute('role','img');
 const p=node('div',null,'prediction');
 p.append(node('span','真值'),node('b',y),node('i','→'),node('span',held?'基线':'候选'),node('b',held?base:trial,(held?base:trial)==y?'':'err'));
 box.append(node('div','#'+String(i+1).padStart(3,'0'),'num'),cv,p);host.append(box)
}
function gallery(held=false){
 const rows=held?data.held:data.dev;
 const groups=held?['误判','正确']:['新增误判','纠正','共同误判'];
 const matches=rows.map(([y,u,v],i)=>({i,group:held?+(y===u):y===u?(y===v?-1:0):y===v?1:2}));
 const tabs=node('div',null,'tabs');
 groups.forEach((t,m)=>{const button=btn(t+' '+matches.filter(x=>x.group===m).length,()=>{mode=m;start=0;gallery(held)});button.setAttribute('aria-pressed',m===mode);tabs.append(button)});
 const selected=matches.filter(x=>x.group===mode);
 const cards=node('div',null,'digits');selected.slice(start,start+3).forEach(({i})=>plot(cards,rows[i],i,held));
 const bottom=node('div',null,'paging');
 bottom.append(node('span',held?'按封存集样本顺序展示':['基线认对了，候选却认错了。','基线把 2 认成了 7，候选把它认对了。','两个模型都认错的数字。'][mode]));
 if(selected.length>3){const more=node('div');more.append(btn('换一组 →',()=>{start=start+3>=selected.length?0:start+3;gallery(held)}));bottom.append(more)}
 stage.replaceChildren(tabs,cards,bottom)
}
function grid(lock=false,stop=false){
 const whole=node('div',null,'matrix'+(lock?' locked':stop?' stopped':''));
 whole.setAttribute('aria-hidden','true');
 data.held.forEach(([y,p])=>whole.append(node('span',null,!stop&&!lock&&y!==p?'wrong':'')));stage.append(whole)
}
function note(t,h,p,ok=false){story.append(node('div',t,'note'+(ok?' ok':'')),node('h2',h),node('p',p))}
function list(rows){const dl=node('dl',null,'list');for(const [t,v] of rows){const pair=node('div',null,'line');pair.append(node('dt',t),node('b',v));dl.append(pair)}story.append(dl)}
function actions(title,f,alt,fn){
 const box=node('div',null,'actions'),main=btn(title,f,'primary');main.append(node('span','→'));box.append(main);
 if(alt)box.append(btn(alt,fn,'sub'));story.append(box)
}
function panel(title,tag,caption){$('panel').textContent=title;$('tag').textContent=tag;cap.append(node('span',caption))}
function go(n,decision=approved){
 if(active==='digits'&&(n>1&&decision===null||n>2&&!decision))return;
 approved=n<2?null:decision;pos=n;mode=0;start=0;
 $('steps').replaceChildren();const steps=active==='digits'?digitSteps:cases[active].steps;
 steps.forEach((s,i)=>{
 const b=btn(null,()=>go(i),'step');b.append(node('b','0'+(i+1)),node('span',active==='digits'&&i===2&&approved===false?'停止实验':s));
 b.disabled=active==='digits'&&(i>1&&approved===null||i>2&&!approved);
 if(i===n)b.setAttribute('aria-current','step');$('steps').append(b)
 });
 stage.replaceChildren();story.replaceChildren();cap.replaceChildren();
 if(active!=='digits')cases[active].show(n);
 else if(n===0){
 panel('01　/　开发集错例','实测 · 225 张','每张图片放大自 8 × 8 像素的原始样本。');
 cap.append(node('b','SVC　/　DIGITS'));gallery();
 note('候选未达标','耗时少了 '+speed.toFixed(1)+'%，却多错了两张','候选把像素缩放到 0–1，并调整了分类器参数。它纠正了 1 张旧错例，却引入 3 张新错例。');
 const table=node('table');[['开发集','基线','候选'],['准确率',pct(a.accuracy),pct(b.accuracy)],['识别错误',a.errors+' 张',b.errors+' 张'],['整批推理',ms(a.batch_ms),ms(b.batch_ms)]].forEach((row,i)=>{const tr=node('tr');row.forEach((t,j)=>tr.append(node(i?'td':'th',t,j===2&&i?i===3?'good':'bad':'')));table.append(tr)});story.append(table);
 story.append(node('div','允许准确率下降 0.50 个百分点，实际下降 '+((a.accuracy-b.accuracy)*100).toFixed(2)+' 个百分点。候选不能进入封存复验。','callout warm'));
 actions('查看复验申请',()=>go(1))
 }else if(n===1){
 panel('02　/　数据划分','待你决定','封存集不参与选型，只用于最终复核。');
 stage.append(node('small','手写数字样本总数'),node('div','1,797','large'));
 const bar=node('div',null,'bar'),legend=node('div',null,'legend');
 for(const [name,v] of [['训练集','673'],['开发集','225'],['封存集','899']]){bar.append(node('span'));const t=node('small',name);t.append(node('strong',v));legend.append(t)}
 stage.append(bar,legend);
 note('半自动模式 · 等待审批','只复核原始基线吗？','没有候选通过筛选。你仍可以使用封存集，检查原始模型能否复现公开示例的准确率。');
 list([['复核对象','原始 SVC'],['公开参考','97.00%'],['最低可接受值','96.50%']]);
 story.append(node('div','批准后，这批样本在同一研究中只能用这一次。驳回会保留开发集记录。','callout'));
 actions('批准基线复验',()=>go(2,true),'驳回并停止',()=>go(2,false))
 }else if(n===2&&approved){
 panel('03　/　封存集结果','仅基线 · 899 张','薄荷绿为正确，橙色为误判。每个方格代表 1 张图片。');
 function heat(){stage.replaceChildren(node('small','识别正确'),node('div','871 / 899','large'));grid();cap.lastElementChild.textContent='查看错例 →'}
 const toggle=btn('查看错例 →',()=>{if(stage.querySelector('.matrix')){mode=start=0;gallery(true);toggle.textContent='返回分布图';cap.firstChild.textContent='封存集 · 真实标签与基线预测'}else{heat();cap.firstChild.textContent='薄荷绿为正确，橙色为误判。每个方格代表 1 张图片。'}});cap.append(toggle);heat();
 note('按样本 ID 复算 · 通过','基线达到复现门槛','工作台用另行读取的标签核对了 899 条预测，准确率超过 96.50% 的最低要求。',true);
 list([['基线准确率',pct(score.accuracy)],['宏平均召回率',pct(score.macro_recall)],['识别错误',c.errors+' 张']]);
 story.append(node('div','本轮只验证了基线。候选没有参加复验，不能据此替换模型。','callout'));
 actions('尝试再次使用这批数据',()=>go(3))
 }else if(n===2){
 panel('03　/　模拟驳回','未放行','本分支模拟停止，未展示封存结果。');
 stage.append(node('small','未使用的封存样本'),node('div','899','large'));grid(false,true);
 note('审批分支 · 模拟','实验已在复验前停止','保留本轮开发集的对照结果，候选仍未达标。你可以先重新设计实验，再决定什么时候使用封存集。');
 list([['开发集','225 张已对照'],['候选','不予替换'],['封存集','未使用']]);
 actions('返回审批，体验另一分支',()=>go(1),'重新体验',()=>go(0))
 }else{
 panel('04　/　跨运行查重','已拦截','橙色方格表示与上次封存清单重叠的样本。');
 stage.append(node('small','与历史封存集重叠'),node('div','899 / 899','large orange'));grid(true);
 note('本机探针 · 暂停新实验','同一批考题，不能再考一次','第二次运行刚提交样本清单，工作台就发现了重复使用。评测还没开始，实验已暂停。');
 list([['冲突对象','上次已用封存集'],['源任务书','v1 · 保持原样'],['修订提案','待审批']]);
 story.append(node('div','建议重新划分数据并准备新的封存集。即使批准修改任务书，重复样本仍会被拦截。','callout warm'));
 actions('查看实验依据',()=>$('info').showModal(),'从头体验',()=>go(0))
 }
 if(window.innerWidth<781&&(playing||$('steps').getBoundingClientRect().top<0))$('steps').scrollIntoView({block:'start'})
}
let elapsed=0,last=0,frame=0;
function pause(){$('play').classList.remove('active');playing=false;cancelAnimationFrame(frame);$('playText').textContent='▶　自动演示 30 秒';$('timer').style.width='0'}
function tick(now){
 if(!playing)return;
 elapsed+=Math.min(120,now-last);last=now;
 $('timer').style.width=(elapsed/300)+'%';
 const n=elapsed<8500?0:elapsed<15500?1:elapsed<23500?2:3;
 if(n!==pos)go(n,n>=2?true:null);
 if(elapsed>=30000){pause();return}frame=requestAnimationFrame(tick)
}
$('play').onclick=()=>{if(playing){pause();return}elapsed=0;last=performance.now();resetCase();playing=true;$('play').classList.add('active');go(0);$('playText').textContent='Ⅱ　接管演示';frame=requestAnimationFrame(tick)};
$('reset').onclick=()=>{pause();resetCase()};
$('hash').textContent=data.trace;$('sources').onclick=()=>{pause();$('info').showModal()};$('close').onclick=()=>$('info').close();
$('export').onclick=()=>{
 const summary=active!=='digits'?cases[active].export():{version:'0.4.6',source:'本机历史实跑，访客审批仅为交互模拟',run:data.run,adapter_sha256:data.adapter,trace_sha256:data.trace,manifest_sha256:data.manifest,development:data.metrics.slice(0,2),visitor_decision:approved===null?'未决策':approved?'模拟批准':'模拟驳回'};
 if(active==='digits'){if(approved)summary.sealed_baseline=score;if(pos===3)summary.reuse_check=data.probe;}
 const a=node('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(summary,null,2)],{type:'application/json'}));a.download='VisionLab-'+active+'-review.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
};
