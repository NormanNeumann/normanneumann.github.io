'use strict';
const Engine=(()=>{
 const labels={B:'梁',S:'板',C:'柱'},modes={text:'按标号替换',layer:'按图层筛选',guard:'多条件校验'};
 function assess(r,mode){
   if(r.locked)return ['keep','变更单明确豁免'];
   if(r.grade!=='A')return ['keep','已有标号 B'];
   if(mode==='text')return ['edit','仅匹配标号 A'];
   if(mode==='layer')return r.layer==='BEAM'?['edit','图层为 BEAM']:['keep','图层非 BEAM'];
   if(r.reference!==r.uid)return ['review','索引缺失或错配'];
   const layer={BEAM:'B',COLUMN:'C',SLAB:'S'}[r.layer],tag=r.tag[0];
   if(!layer||!labels[tag])return ['review','图层或编号缺失'];
   if(layer!==tag)return ['review','图层与编号冲突'];
   if((Math.max(r.w,r.h)/Math.min(r.w,r.h)>=4)!==(tag==='B'))return ['review','外形与构件类型冲突'];
   return layer==='B'?['edit','索引、图层、编号与外形一致']:['keep','非目标构件'];
 }
 function analyze(rows,mode='guard',manual={}){
   let list=rows.map(r=>{
     let [action,why]=assess(r,mode),chosen=action==='review'?manual[r.uid]:null;
     const final=chosen||action,target=r.kind==='B'&&r.grade==='A'&&!r.locked;
     return {...r,action,why,chosen,final,target,wrong:final==='edit'&&!target,miss:final==='keep'&&target}
   });
   let n=list.length,count=f=>list.filter(f).length,yes=count(x=>x.target),no=n-yes,
   fp=count(x=>x.wrong),fn=count(x=>x.miss),waiting=count(x=>x.final==='review'),queue=count(x=>x.action==='review'),
   edits=count(x=>x.final==='edit'),tp=edits-fp,pendingTarget=count(x=>x.target&&x.final==='review');
   return {list,n,yes,no,fp,fn,waiting,edits,tp,queue,pendingTarget,
     fpr:no?fp/no:null,fnr:yes?fn/yes:null,coverage:yes?tp/yes:null,share:n?queue/n:null}
 }
 function scenario(r,sheets,manual,check,setup){
   const baseline=r.n*manual/60,cost=sheets*setup+r.queue*check/60;
   return {baseline,cost,net:baseline-cost,threshold:r.queue?(baseline-sheets*setup)*60/r.queue:null};
 }
 function patch(raw,rows){
   if(rows.some(r=>r.final==='review'||r.wrong||r.miss))throw Error('尚有待核项或校验错误');
   const updates=new Map(rows.filter(r=>r.final==='edit').map(r=>[r.handle,r]));
   let lines=raw.split('\n'),id='',entity='';
   for(let i=0;i+1<lines.length;i+=2){
     const code=lines[i].trim(),val=lines[i+1];
     if(code==='0'){entity=val;id=''}
     if(code==='5')id=val;
     if(entity==='TEXT'&&code==='1'&&updates.has(id)){
       const r=updates.get(id);
       if(val!==r.tag+' A'||r.locked)throw Error('原始标号与索引不一致');
       lines[i+1]=r.tag+' B';updates.delete(id)
     }
   }
   if(updates.size)throw Error('实体不存在');
   return lines.join('\n')
 }
 return {labels,modes,assess,analyze,scenario,patch};
})();
if(typeof module!=='undefined')module.exports=Engine;
