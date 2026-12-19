// Paired results from docs/evidence/vl03-replicates.json and ../confirmation.csv.
const batches=[
  {
    "seed": 73001,
    "baseline": 514,
    "retry": 526,
    "restored": 12,
    "wrong": 0,
    "lost": 0,
    "p95": [
      0.88454,
      0.92907
    ]
  },
  {
    "seed": 73002,
    "baseline": 515,
    "retry": 525,
    "restored": 10,
    "wrong": 0,
    "lost": 0,
    "p95": [
      0.86799,
      0.88965
    ]
  },
  {
    "seed": 73003,
    "baseline": 516,
    "retry": 525,
    "restored": 9,
    "wrong": 0,
    "lost": 0,
    "p95": [
      0.85842,
      0.90941
    ]
  },
  {
    "seed": 73004,
    "baseline": 520,
    "retry": 527,
    "restored": 7,
    "wrong": 0,
    "lost": 0,
    "p95": [
      0.85695,
      0.85549
    ]
  },
  {
    "seed": 73005,
    "baseline": 518,
    "retry": 525,
    "restored": 7,
    "wrong": 0,
    "lost": 0,
    "p95": [
      0.89131,
      0.88682
    ]
  }
];
const pairs=[
  {
    "seed": 0,
    "config": "baseline",
    "miou": 0.20465512175793585,
    "building": 0.22548707423753866,
    "sky": 0.5860113524164748,
    "window": 2.2964837007069342e-05,
    "stairs": 0.007099095540722858
  },
  {
    "seed": 0,
    "config": "selected",
    "miou": 0.30662036509075,
    "building": 0.6868587788952353,
    "sky": 0.5380082368868606,
    "window": 0.0004368470725541046,
    "stairs": 0.0011775975083501494
  },
  {
    "seed": 1,
    "config": "baseline",
    "miou": 0.2532818522710269,
    "building": 0.35457269378785305,
    "sky": 0.6513533403220623,
    "window": 0.0013347645839502517,
    "stairs": 0.005866610390241833
  },
  {
    "seed": 1,
    "config": "selected",
    "miou": 0.31283585183943746,
    "building": 0.8099066021990258,
    "sky": 0.4346459449332713,
    "window": 0.00325094559752214,
    "stairs": 0.003539914627930683
  },
  {
    "seed": 42,
    "config": "baseline",
    "miou": 0.20694701122642856,
    "building": 0.22359969305167446,
    "sky": 0.5971877230979628,
    "window": 2.2516292145673978e-05,
    "stairs": 0.006978112463931311
  },
  {
    "seed": 42,
    "config": "selected",
    "miou": 0.3424730865122604,
    "building": 0.7997378700617844,
    "sky": 0.5631384964048527,
    "window": 0.002348352744469082,
    "stairs": 0.004667626837935494
  }
];

// Development runs, same 528 images. Each tuple is [method, recovered, regressed].
const recipes=[['轻度降噪 ×2',13,42],['中值滤波 ×2',8,49],['灰度拉伸 ×2',0,18],['锐化 ×2',4,34],['放大 3 倍',2,17],['轻度降噪 ×3',5,27]];
const choices={recipe:0,seed:0,split:'平均',limit:5};
const pin='https://github.com/NormanNeumann/VisionLabAgent/blob/35ac242f455cf5963894fc953654c9a7a2e3c9f1/docs/';
const signed=x=>(x>0?'+':'')+x.toFixed(2);
function tabs(names,index,select){
 const box=node('div',null,'tabs options');
 names.forEach((name,i)=>{const b=btn(name,()=>{select(i);go(pos)});b.setAttribute('aria-pressed',i===index);box.append(b)});
 stage.append(box);
}
function bar(name,text,fraction,loss=false){
 const line=node('div',null,'line data-row'),track=node('div',null,'track'),fill=node('i',null,loss?'loss':'');
 fill.style.width=Math.min(100,Math.abs(fraction)*100)+'%';
 track.append(fill);line.append(node('span',name),track,node('b',text,loss?'orange':''));stage.append(line);
}
function stat(label,value){stage.append(node('small',label),node('div',value,'large'))}
function textBox(t,warn=false){story.append(node('div',t,'callout'+(warn?' warm':'')))}
function linkTo(key){location.hash=key}
function more(label,key){actions(label,()=>linkTo(key),'查看证据来源',()=>$('info').showModal())}

function zxing(n){
 if(n===0){
  panel('01　/　开发集','528 张合成图','组合基线先直接读码，拒读时放大两倍再试。');
  stat('读对的图像','510 / 528');
  bar('读对','510',510/528);bar('低对比度拒读','14',14/528,true);bar('严重模糊拒读','4',4/528,true);
  note('ZXing-C++ 2.3.0','剩下的 18 张，怎么救？','48 个编码各生成 11 种成像条件。剩余拒读主要集中在低对比度图片，第一轮先测试六种替代方案。');
  list([['基线正确率','96.59%'],['已有误读','0 张'],['允许新增失败','0 张']]);
  textBox('如果处理方式让原本能读出的图像读不出来，就不能整体替换。');
  actions('逐项比较六个方案',()=>go(1));
 }else if(n===1){
  const [method,won,lost]=recipes[choices.recipe];
  panel('02　/　配对结果','点击切换配方','挽回和新增失败都相对同一个基线计算。');
  tabs(recipes.map(r=>r[0]),choices.recipe,i=>choices.recipe=i);
  stat('读对数量的净变化',(won-lost)+' 张');
  bar('挽回',won+' 张',won/50);bar('新增失败',lost+' 张',lost/50,true);
  note('第一轮 · 六项均未通过',method+' 的代价','对全部图片应用这个方案，共读对 '+(510+won-lost)+' 张。整体替换会破坏已有结果。');
  list([['原来拒读，现在读对',won+' 张'],['原来读对，现在失败',lost+' 张'],['保留原始结果','否']]);
  textBox('首轮停止后，开发者把「只重试拒读」加入允许列表。下一轮由控制器根据实测结果选择。',true);
  actions('改为只重试拒读图片',()=>go(2));
 }else if(n===2){
  panel('03　/　动作选择','开发集 · 同图配对','第二轮规则控制器按已授权动作执行，未生成新代码。');
  stat('基线结果全部保留','510 + 13');
  bar('原有拒读','18 张',1,true);bar('重试挽回','13 张',13/18);bar('仍然拒读','5 张',5/18,true);
  note('第二轮 · 规则自主选择','只对拒读图追加降噪','基线已有结果时立即返回。两次尝试都拒读时，才对原图轻度降噪并放大两倍。',true);
  list([['开发集读对','523 / 528'],['新增失败','0 张'],['首次新编码复验','519 → 527 / 528']]);
  textBox('首次复验的 P95 从 0.837 ms 增到 0.862 ms。确认配方后，再用五组新编码检验效果。');
  actions('查看五组追加复验',()=>go(3));
 }else{
  const batch=batches[choices.seed];
  panel('04　/　追加复验','5 × 528 张','每组包含 48 个不同编码，同一编码的 11 张图相互关联。');
  tabs(batches.map(x=>x.seed),choices.seed,i=>choices.seed=i);
  stat('种子 '+batch.seed+' · 读对数量',batch.baseline+' → '+batch.retry);
  bar('基线拒读',(528-batch.baseline)+' 张',(528-batch.baseline)/18,true);
  bar('重试后拒读',(528-batch.retry)+' 张',(528-batch.retry)/18);
  stage.append(node('small','本组 P95　'+batch.p95.map(x=>x.toFixed(3)).join(' → ')+' ms'));
  note('五组合计 · 2,640 张合成图','拒读从 57 次降至 12 次','冻结的重试方案额外读对 45 张。五组均无误读，也没有让原本能读出的图像失败。',true);
  list([['读对数量','2,583 → 2,628'],['正确率','97.84% → 99.55%'],['拒读减少','78.95%']]);
  textBox('三组的 P95 增加。真实设备上的延迟和误读风险还需要单独验证。');
  more('下一例 · 建筑分割','vision')
 }
}

const fields={miou:'四类 mIoU',building:'建筑',sky:'天空',window:'窗玻璃',stairs:'楼梯'};
const seeds=['平均','0','1','42'];
function compare(key,split='平均'){
 const val=kind=>{
  const rows=pairs.filter(r=>r.config===kind&&(split==='平均'||String(r.seed)===split));
  return rows.reduce((acc,r)=>acc+r[key],0)/rows.length;
 };
 const before=val('baseline'),after=val('selected');
 return {before,after,delta:(after-before)*100};
}
function vision(n){
 if(n===0){
  panel('01　/　单图观察','左右拖动','左侧是输入照片，右侧是 32 张训练图模型的预测。');
  const image=node('div',null,'photo'),slider=node('input');
  slider.type='range';slider.value=52;slider.setAttribute('aria-label','调整建筑原图比例');
  slider.oninput=()=>{pause();image.style.setProperty('--x',slider.value+'%')};
  image.append(node('div',null,'overlay'),node('div',null,'handle'),slider);stage.append(image);
  note('目视检查','台阶为什么变成了天空？','蓝色代表天空，橙色代表建筑。这张街景的台阶有大片区域被标成蓝色。单张照片没有像素级真值，只能提示排查方向。');
  list([['表征学习','卷积自编码器'],['聚类方法','两级 K-Means'],['独立确认集','56 张有标注图像']]);
  textBox('接下来固定多图编码器，只对照聚类与类别映射配置。');
  actions('查看四类得分',()=>go(1));
 }else if(n===1){
  panel('02　/　IoU 变化','单位 · 百分点','横条按变化的绝对值绘制，橙色表示退步。');
  tabs(['三次平均','种子 0','种子 1','种子 42'],seeds.indexOf(choices.split),i=>choices.split=seeds[i]);
  for(const [k,v] of Object.entries(fields)){
   const d=compare(k,choices.split).delta;
   bar(v,signed(d),d/55,d<0);
  }
  const miou=compare('miou',choices.split),sky=compare('sky',choices.split);
  note('固定编码器 · 4/4 → 8/8','平均分掩盖了天空退步','两级簇数同时从 4 调到 8，类别映射也随之放宽。建筑识别的收益拉高了总分。');
  list([['四类 mIoU',pct(miou.before)+' → '+pct(miou.after)],['天空 IoU',pct(sky.before)+' → '+pct(sky.after)]]);
  textBox('配置和映射同时变化，现有对照还无法拆开两者的贡献。',true);
  actions('核对三个随机种子',()=>go(2));
 }else if(n===2){
  panel('03　/　稳定性','天空 IoU','三个随机种子复用相同的确认图。');
  stat('天空 IoU 平均变化',signed(compare('sky').delta)+' pp');
  for(const s of seeds.slice(1)){
   const d=compare('sky',s).delta;
   bar('种子 '+s,signed(d)+' pp',d/22,true);
  }
  note('逐种子配对','三次都退步，幅度却不同','平均下降 9.96 个百分点。种子 1 下降超过 21 个百分点，只看平均值会低估最差情况。');
  list([['平均 mIoU 变化','+9.90 个百分点'],['天空退步','3 / 3 个种子']]);
  textBox('如果天空识别是关键要求，验收时就需要明确每次运行最多可以损失多少。');
  actions('模拟不同的验收要求',()=>go(3));
 }else{
  panel('04　/　验收模拟','调整门槛','基于历史结果试算，未重新训练模型。');
  const label=node('label','每个种子允许的天空 IoU 降幅（百分点）'),limit=node('input'),value=node('div',null,'large'),output=node('p');
  limit.type='range';limit.id='limit';limit.min=0;limit.max=25;limit.step=.5;limit.value=choices.limit;label.htmlFor='limit';
  stage.append(label,value,limit,output);
  const title=node('h2'),explain=node('p');
  story.append(node('div','模拟判据 · 需要同时满足两项','note'),title,explain);
  list([['平均 mIoU','必须提高'],['天空 IoU','每次降幅均在上限内']]);
  textBox('调节滑块可以检验决策对门槛的敏感程度。正式验收应在查看确认集前固定门槛。');
  function update(){
   const failed=seeds.slice(1).filter(s=>-compare('sky',s).delta>choices.limit);
   value.textContent=choices.limit.toFixed(1)+' pp';
   output.textContent=failed.length?'超限的随机种子　'+failed.join('、'):'所有种子均在上限内';
   title.textContent=failed.length?'保留原配置':'通过这两项模拟判据';
   explain.textContent=failed.length?'四类平均分提高，但有 '+failed.length+' 次天空退步超过你设定的上限。':'允许的降幅覆盖了最差一次退步。窗玻璃和楼梯的平均 IoU 仍低于 1%，实际使用前还要核对其他类别。';
  }
  limit.oninput=()=>{pause();choices.limit=Number(limit.value);update()};update();
  more('下一例 · 实验治理','digits');
 }
}

const cases={
 digits:{title:'更快的模型，值得换吗？',label:'手写数字识别',intro:'用一次真实的本机实验，试着替研究者做决定。你可以查看错例、批准复验，或叫停实验。'},
 zxing:{title:'多读对 45 张，代价是什么？',label:'ZXing Data Matrix',intro:'回看控制器如何根据失败记录改变策略。切换候选配方和复验批次，检查读码率与延迟。',show:zxing,
  steps:['检查基线','检验替代','拒读重试','独立复验'],
  source:'VisionLab v0.3 云端 CPU 实跑，使用 ZXing-C++ 2.3.0。两轮之间由开发者增加重试动作。复验在新编码上执行，独立进程按图复算，沿用相同的解码库。',links:[['验收报告',pin+'v0.3.md'],['五组原始结果',pin+'evidence/vl03-replicates.json']],
  export:()=>({case:'ZXing v0.3',development:{baseline:510,methods:recipes,columns:['配方','挽回','新增失败'],fallback:523,total:528},batches,selectedSeed:batches[choices.seed].seed})},
 vision:{title:'总分提高了，天空却更难认？',label:'建筑图像分割',intro:'拖动分隔线检查预测，逐项比较三个随机种子，再设置可接受的退步上限。',show:vision,
  steps:['观察预测','分项对照','逐次检查','模拟验收'],
  source:'图像滑块仅作定性示例。定量比较来自多图编码器的 56 张独立确认图，按种子 0、1、42 配对，计算三次等权均值。门槛由访客模拟设定。',links:[['确认集 CSV','../confirmation.csv'],['原始实验设计','../proposal-v0.5.html#case']],
  export:()=>({case:'建筑分割',pairs,simulatedLimitPP:choices.limit,selectedSeed:choices.split})}
};
function resetCase(){
 Object.assign(choices,{recipe:0,seed:0,split:'平均',limit:5});
 go(0);
}
function chooseCase(){
 pause();
 const hash=location.hash.slice(1);
 active=Object.hasOwn(cases,hash)?hash:'digits';
 const entry=cases[active],keys=Object.keys(cases),next=keys[(keys.indexOf(active)+1)%keys.length];
 document.querySelector('h1').textContent=entry.title;
 document.querySelector('.eyebrow').textContent='实验回放　/　'+entry.label;
 document.querySelector('.intro p').textContent=entry.intro;
 $('nextCase').href='#'+next;$('nextCase').className='link-ref';$('nextCase').textContent='下一案例 · '+cases[next].label;
 for(const button of document.querySelectorAll('[data-case]')){
  button.setAttribute('aria-pressed',button.dataset.case===active);
  button.onclick=()=>{if(active!==button.dataset.case)linkTo(button.dataset.case)};
 }
 $('digitsInfo').hidden=active!=='digits';
 $('moreInfo').hidden=active==='digits';
 if(active!=='digits'){
  const top=node('div',null,'line');top.append(node('h2',entry.label),btn('关闭',()=>$('info').close(),'soft'));
  $('moreInfo').replaceChildren(top,node('p',entry.source));
  for(const [name,url] of entry.links){const a=node('a',name,'link-ref');a.href=url;if(url.startsWith('https:')){a.target='_blank';a.rel='noopener'}$('moreInfo').append(a)}
 }
 resetCase();window.scrollTo(0,0);
}
addEventListener('hashchange',chooseCase);chooseCase();
