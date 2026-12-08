'use strict';
const Planner=(()=>{
 const drawings=Object.fromEntries([...('ABC')].flatMap((c,i)=>[1,2,3,4].map(j=>[c+'-0'+j,['东区','中区','西区'][i]+'结构平面图0'+j])));
 const names={B:'梁',C:'柱',S:'板'};
 const examples={
 change:'在 A-02、A-03、B-02、B-03、C-02、C-03 中，将梁的材料标号从 A 改为 B，保留板、柱及豁免构件。',
 draw:'新建图纸 D-01。在 (0,0) 绘制宽 600、高 400 的矩形。在 (300,200) 绘制半径 80 的圆。'
 };
 function parse(text){
   text=text.normalize('NFKC').trim().toUpperCase().replace(/[－—]/g,'-');
   if(!text||text.length>1000)throw Error('请输入 1 至 1000 字的绘图或变更需求。');
   if(/新建|绘制|画一个|画出/.test(text))return draw(text);
   for(const [id,name] of Object.entries(drawings))text=text.replaceAll(name,id);
   const ids=[...new Set(text.match(/[A-Z]+-\d+/g)||[])];
   if(!ids.length||ids.some(k=>!drawings[k]))throw Error('请指定样本库中完整的图名或图号，例如 A-02、B-03。');
   const clean=text.replace(/\s/g,'').replace(/[。.]$/,'')
    .replace(/^(请)?(帮我|麻烦你)/,'')
    .replace(/(\d)图纸/g,'$1')
    .replace(/(所有|全部)的/g,'$1')
    .replace(/([梁板柱])构件/g,'$1')
    .replace(/(板|梁|柱)(和|、|及)(板|梁|柱)(保持不变|不变|不修改|不改)$/, '保留$1、$3')
    .replace(/([AB])统一/g,'$1')
    .replace(/(图号为|图号)(?=[A-Z]+-)/g,'').replace(/图纸(?=[A-Z]+-)/g,'').replace(/(\d)中的/g,'$1中').replace(/(\d)上的/g,'$1上').replace(/[。.]$/,'');
   const match=clean.match(/^(?:请)?(?:在|对|把|将)?(?:图纸)?([A-Z]+-\d+(?:[、,和及][A-Z]+-\d+)*)(?:中|上|内)?[,的:]?(?:请)?(?:将|把)?(?:所有|全部)?([梁板柱])(?:的)?(?:材料)?(?:标号)?(?:从|由|为)?([AB])(?:批量)?(?:改成|修改成|更改为|修改为|改为|换成|替换成|替换为|变更为|变为|→|->)([AB])(?:[,;。]?(?:保留|排除|跳过)([板梁柱、及和,豁免构件项]+))?$/);
   if(!match)throw Error('无法完整解析，请使用“在 A-02、B-03 中，将梁的标号从 A 改为 B”。一次处理一类构件，暂不支持额外条件。');
   const [,scope,kind,from,to,except='']=match;
   if(from===to||except.includes(kind))throw Error('变更前后标号相同，或目标同时被要求保留。请检查需求。');
   const target=Object.keys(names).find(k=>names[k]===kind);
   return {type:'change',ids,target,from,to,
    commands:[{op:'open',sheets:ids},{op:'exclude',locked:true},{op:'select',kind:target,grade:from},
      {op:'review_conflicts',checks:['reference','layer','tag','shape']},{op:'preview_grade',from,to},{op:'export_copy',requireResolved:true}],
    steps:[
    '打开 '+ids.length+' 张图纸（'+ids.join('、')+'）',
    '锁定豁免对象，筛选当前标号为 '+from+' 的'+kind+'，保留其他构件',
    '核对索引、图层、编号与形状，将冲突项转交复核',
    '预览 '+from+' → '+to+'，逐图处理待核与标记项后导出副本']};
 }
 function draw(text){
   let parts=text.replace(/\s/g,'').replace(/图纸(?=[A-Z]+-)/g,'').replace(/(\d)中的/g,'$1中').replace(/(\d)上的/g,'$1上').split(/[。；;\n]+/).filter(Boolean),m=parts.shift()?.match(/^(?:请)?新建(?:图纸)?([A-Z]{1,6}-\d{1,5})$/);
   if(!m||!parts.length||parts.length>30||drawings[m[1]])throw Error('请先写“新建图纸 D-01。”并分句描述矩形或圆。图号不能与现有图纸重复。');
   const shapes=parts.map((p,i)=>{
     let q=p.match(/^在\((-?\d+),(-?\d+)\)(?:绘制|画出|画一个)(?:宽(\d+)[,、]?高(\d+)的?矩形|半径(\d+)的?圆)$/);
     if(!q)throw Error('第 '+(i+1)+' 个绘图动作未识别。请按示例用整数坐标与尺寸描述矩形或圆。');
     const [,x,y,w,h,r]=q.map(Number);
     if(Math.max(Math.abs(x),Math.abs(y),r||w,r||h)>1000000||!(r>0||w>0&&h>0))throw Error('坐标绝对值和尺寸不超过 1000000，尺寸必须为正。');
     return r?{x,y,r}:{x,y,w,h};
   });
   return {type:'draw',id:m[1],shapes,commands:[{op:'new',id:m[1]},...shapes.map(s=>({op:s.r?'circle':'rectangle',...s})),{op:'export_new'}],steps:['新建独立 DXF 图纸 '+m[1],...shapes.map(s=>s.r?'以 ('+s.x+', '+s.y+') 为圆心，绘制半径 '+s.r+' 的圆':'以 ('+s.x+', '+s.y+') 为左下角，绘制 '+s.w+' × '+s.h+' 矩形'),'预览图形并导出新图']};
 }
 function dxf(plan){
   let data=[0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1009',0,'ENDSEC',0,'SECTION',2,'ENTITIES'];
   for(const {x,y,r,w,h} of plan.shapes){
     if(r)data.push(0,'CIRCLE',8,'0',10,x,20,y,40,r);
     else{
       let a=[[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]];
       for(let i=0;i<4;i++)data.push(0,'LINE',8,'0',10,a[i][0],20,a[i][1],11,a[i+1][0],21,a[i+1][1])
     }
   }
   return [...data,0,'ENDSEC',0,'EOF',''].join('\r\n')
 }
 return {examples,drawings,names,parse,dxf}
})();
if(typeof module!=='undefined')module.exports=Planner;
