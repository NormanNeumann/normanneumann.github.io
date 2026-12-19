const canvas=$('source'),ctx=canvas.getContext('2d'),image=new Image();
let worker,timer,paused=false,busy=false,local=[],remote=[],remoteID='',selected='local',finished=false;
const ext=$('runs'), browserPanel=$('browser-controls'), remotePanel=$('remote-controls');
const notebook=document.createElement('a');
notebook.href='https://colab.research.google.com/github/NormanNeumann/normanneumann.github.io/blob/main/projects/visionlab/monitor/VisionLab_Colab.ipynb';
notebook.className='link-ref';notebook.textContent='在 Colab 中试用内联曲线';
notebook.target='_blank';remotePanel.prepend(notebook);
function show(which){
 if(page==='live')sync();
 selected=which;trainingViews.setSource(which);browserPanel.hidden=which!=='local';remotePanel.hidden=which==='local';
 $('localView').classList.toggle('primary',which==='local');$('remoteView').classList.toggle('primary',which!=='local');update()
}
$('localView').onclick=()=>show('local');$('remoteView').onclick=()=>show('remote');
image.onload=()=>{ctx.drawImage(image,0,0,300,200);$('run').disabled=false;$('status').textContent='已就绪 · 60,000 像素 · 最多 36 轮'};
image.onerror=()=>{$('status').textContent='图片加载失败，请通过本地服务或作品集网址打开。'};image.src='data/building.jpg';
function epochView(rows){
 const r=rows.at(-1),valid=rows.filter(x=>x.val_loss!=null),best=valid.reduce((b,x)=>!b||x.val_loss<b.val_loss?x:b,null),
 prior=valid.at(-2),last=valid.at(-1),risk=prior&&last.val_loss>prior.val_loss&&last.loss<prior.loss,
 end=r.step===r.total,fmt=n=>n==null?'—':n.toFixed(6),
 note=(best?'最低验证损失 '+fmt(best.val_loss)+'，出现在第 '+best.step+' 轮。':'尚无验证记录。')+
 (!prior?'有效验证点不足两个，无法判断趋势。':risk?'最近两个验证点间训练损失降低、验证损失升高，可能出现过拟合，单次背离不足以确认。':'最近两个验证点间未出现训练下降、验证上升的背离。')+(r.val_loss==null?'本轮没有验证值。':''),
 decision=!prior?'下一次记录时补充同一验证集的损失。':risk?'保留最低验证损失对应的检查点，复核后续验证趋势，再判断是否早停。':end?'以验证损失最低的轮次为候选，用新种子复验，并对比分项任务指标。':'继续按原间隔记录，保留验证损失最低的检查点。';
 liveData={run:remoteID,unit:'epoch',step:r.step,total:r.total,finished:end,observations:rows.length,best_validation_loss:best,metric:'loss = train_loss, val_loss = validation loss',recent:rows.slice(-8),last_validations:valid.slice(-2),note,decision};
 const view=rows.slice(-1000);
 $('feed').innerHTML='<div class="row"><b>Epoch '+r.step+' / '+r.total+'　·　'+pct(r.step/r.total)+'</b><div><i></i>Train loss　'+fmt(r.loss)+'　<i class="purple"></i>Val loss　'+fmt(r.val_loss)+'</div></div><progress max="'+r.total+'" value="'+r.step+'"></progress>'+
 plot(view.map(x=>x.step),[{label:'Train',color:'#2963ea',values:view.map(x=>x.loss)},{label:'Val',color:'#9563db',values:view.map(x=>x.val_loss)}])+
 '<p>横轴 Epoch　·　纵轴 Loss ↓　·　'+view.length+' 个采样点'+(r.ts?'　·　'+new Date(r.ts*1000).toLocaleTimeString()+' 更新':'　·　历史示例')+'</p><p>'+note+'</p><b>下一轮判断　'+decision+'</b>';
 $('samples').innerHTML=table(['Epoch','Train loss','Val loss','Val mIoU'],view.slice().reverse().map(x=>[x.step,fmt(x.loss),fmt(x.val_loss),x.val_miou==null?'—':pct(x.val_miou)]));
 if(page==='live')sync(true)
}
function update(){
 const isLocal=selected==='local',rows=isLocal?local:remote,r=rows.at(-1);
 if(!r){if(!isLocal){$('feed').textContent='等待训练指标';$('samples').textContent='暂无采样';}liveData={};if(page==='live')sync();return}
 if(!isLocal&&r.unit==='epoch')return epochView(rows);
 const end=isLocal?finished:r.step===r.total,last=rows.slice(-4),prior=last[0].loss,
 change=last.length===4&&prior>0?(prior-r.loss)/prior:null,
 val=rows.filter(x=>x.val_miou!=null),best=val.reduce((a,x)=>!a||a.val_miou<x.val_miou?x:a,null);
 let note=(isLocal?'RGB 均方误差':'训练损失')+' '+r.loss.toFixed(6)+'。'+(change===null?'近期变化样本不足。':'最近 4 次记录首尾降幅 '+pct(change)+'。')+
 (best?'最高验证 mIoU '+pct(best.val_miou)+'，出现在第 '+best.step+' 步。':'缺少验证 mIoU，无法判断语义质量。');
 let decision=!end?'继续观察，等待本轮结束。':isLocal?(change!==null&&Math.abs(change)<.005?'近期误差变化小于 0.5%，下一轮固定图像与预算，对比相邻 K 值并人工检查边界。':'本轮已到预算，下一轮固定 K 并增加迭代预算，检查误差是否继续下降。'):val.length<2?'验证数据不足，下一轮增加至少两次同口径验证。':best.val_miou>val.at(-1).val_miou?'复验最佳验证步与最后验证步的检查点，检查泛化回落。':'用新种子重复当前配置，并补充分项 IoU 后再决定是否替换基线。';
 liveData={run:isLocal?'RGB K-means':remoteID,metric:isLocal?'RGB normalized MSE':'training loss',K:isLocal?r.sizes.length:undefined,step:r.step,total:r.total,finished:end,observations:rows.length,recent:last,best_validation:best,change,note,decision};
 if(isLocal){$('advice').textContent=note+' '+decision}
 else{
 $('samples').innerHTML=table(['Batch','Loss'],rows.slice(-200).reverse().map(x=>[x.step,x.loss.toFixed(6)]));
 $('feed').innerHTML='<progress max="'+r.total+'" value="'+r.step+'"></progress><b>Batch '+r.step+' / '+r.total+'　·　'+pct(r.step/r.total)+'　·　Loss '+r.loss+'</b>'+chart(rows.slice(-200))+'<p>最近 200 条以内的损失记录 · '+new Date(r.ts*1000).toLocaleTimeString()+' 更新</p><p>'+note+'</p><b>下一轮判断　'+decision+'</b>'
 }
 if(page==='live')sync(true)
}
function chart(rows){return plot(rows.map(x=>x.step),[{color:'#2963ea',values:rows.map(x=>x.loss)}])}
function tick(){if(!paused&&!busy&&!finished){busy=true;worker.postMessage({})}}
$('run').onclick=()=>{
 clearTimeout(timer);worker?.terminate();worker=new Worker('worker.js?v=grid-1');local=[];finished=false;busy=true;paused=false;
 $('bar').value=0;$('curve').textContent='等待第一轮结果';$('advice').textContent='';
 for(const id of ['result','points']){const c=$(id);c.getContext('2d').clearRect(0,0,c.width,c.height);}
 $('k').disabled=true;$('pause').disabled=false;$('pause').textContent='暂停';$('run').textContent='重新训练';
 worker.onerror=()=>{$('status').textContent='训练线程未能加载，请使用本地服务。';$('k').disabled=false;$('pause').disabled=true};
 worker.onmessage=({data:r})=>{
 busy=false;drawProjection(r.points);$('result').getContext('2d').putImageData(new ImageData(r.image,300,200),0,0);
 local.push({step:r.step,total:36,loss:r.loss,sizes:r.sizes});$('bar').value=r.step;$('curve').innerHTML=chart(local);
 finished=r.step===36;$('status').textContent=(finished?'已完成':'迭代')+'　'+r.step+' / 36　·　各簇像素数　'+r.sizes.join(' / ');
 if(finished){worker.terminate();$('pause').disabled=true;$('k').disabled=false}else if(!paused)timer=setTimeout(tick,300);
 if(selected==='local')update()
 };
 worker.postMessage({pixels:ctx.getImageData(0,0,300,200).data,k:+$('k').value})
};
$('pause').onclick=()=>{paused=!paused;clearTimeout(timer);$('pause').textContent=paused?'继续':'暂停';if(!paused)tick()};
const clusterColors=['#155eef','#cf4365','#119771','#d38800','#825ac8','#078fa9','#a05933','#526887','#ee6844','#009a9e','#75801b','#cc5597'];
function drawProjection(points){
 const canvas=$('points'), context=canvas.getContext('2d');
 context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);
 context.strokeStyle='#b8c2ce';context.strokeRect(14,10,372,204);
 for(let i=0;i<points.length;i+=3){
   context.fillStyle=clusterColors[points[i+2]];
   context.fillRect(14+points[i]/255*372,214-points[i+1]/255*204,3,3);
 }
}
let follow=true;
const followBtn=document.createElement('button');
followBtn.textContent='跟随最新任务';
followBtn.hidden=true;
ext.after(followBtn);
followBtn.onclick=()=>{follow=true;followBtn.hidden=true;remoteID='';trainingViews.setFrames('',[]);remote=[];$('feed').innerHTML='';update()};
ext.onchange=()=>{follow=false;followBtn.hidden=false;remoteID=ext.value;trainingViews.setFrames(remoteID,[]);remote=[];$('feed').innerHTML='';update()};
async function poll(){
 try{
 const id=remoteID,endpoint='api/events?run='+encodeURIComponent(id)+'&after='+(remote.at(-1)?.step||0);
 const res=await fetch(endpoint,{cache:'no-store',signal:AbortSignal.timeout(6000)}),obj=await res.json();
 if(id!==remoteID)return;
 if(follow&&obj.runs.length&&obj.runs[0]!==obj.run){remoteID='';trainingViews.setFrames('',[]);remote=[];$('feed').innerHTML='';update();return}
 if(obj.run!==remoteID){remoteID=obj.run;remote=[];$('feed').innerHTML=''}
 trainingViews.setFrames(obj.run,obj.visuals || []);
 ext.hidden=!obj.runs.length;
 if([...ext.options].map(o=>o.value).join('|')!==obj.runs.join('|'))ext.replaceChildren(...obj.runs.map(x=>new Option(x,x)));
 ext.value=remoteID;
 remote.push(...obj.events);
 const last=remote.at(-1);
 $('external').textContent=!last?(obj.visuals?.length?'实时图像已接入，等待训练指标。':'服务已连接，等待训练数据。'):last.step===last.total?'本轮已完成。':Date.now()/1000-last.ts>30?'距上次采样超过 30 秒，正在等待下一次上报。':'正在监听 · 每秒同步增量记录';
 if(selected==='remote'&&(obj.events.length||!last))update()
 }catch{$('external').textContent='连接中断，保留上次观测，正在重试。'}
 finally{setTimeout(poll,1000)}
}
const colab=location.search.includes('colab=1')||location.hash==='#remote';
const connected=colab||['localhost','127.0.0.1'].includes(location.hostname);
if(!connected){remote=window.VL_EPOCHS;remoteID='offline-patch-example'}
show('remote');if(colab)document.querySelector('[data-tab=live]').click();
if(connected){
 $('external').textContent='正在连接训练服务…';
 fetch('api/status').then(r=>r.json()).then(o=>{api=o;if(o.ready){$('mode').textContent=o.provider+' / '+o.model+' · 发送指标摘要，可能计费';$('analyze').textContent='生成 AI 解读'}poll()}).catch(()=>{$('external').textContent='未连接，请启动 server.py 并访问其提供的地址。'})
}
