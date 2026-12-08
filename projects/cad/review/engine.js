'use strict';
const Engine=(()=>{
 const modeNames={text:'按标号替换',layer:'按图层筛选',guard:'多条件校验'};
 function assess(r,plan,mode='guard'){
   if(r.locked)return ['keep','变更单明确豁免'];
   if(r.grade!==plan.from)return ['keep','标号不在变更范围'];
   if(mode==='text')return ['edit','原标号匹配'];
   const layer={BEAM:'B',COLUMN:'C',SLAB:'S'}[r.layer],tag=r.tag[0];
   if(mode==='layer')return layer===plan.target?['edit','目标图层']:['keep','其他图层'];
   if(r.reference!==r.uid)return ['review','索引缺失或错配'];
   if(!layer||!['B','C','S'].includes(tag))return ['review','图层或编号缺失'];
   if(layer!==tag)return ['review','图层与编号冲突'];
   if((Math.max(r.w,r.h)/Math.min(r.w,r.h)>=4)!==(tag==='B'))return ['review','外形与构件类型冲突'];
   return layer===plan.target?['edit','索引、图层、编号与外形一致']:['keep','非目标构件'];
 }
 function analyze(rows,plan,decisions={},mode='guard'){
   const list=rows.filter(r=>plan.ids.includes(r.sheet)).map(r=>{
     const [action,why]=assess(r,plan,mode),state=decisions[r.uid]||{};
     const final=state.choice||action;
     return {...r,action,why,final,flag:state.flag,open:!!state.open,chosen:state.choice,to:plan.to}
   });
   const count=fn=>list.filter(fn).length;
   return {list,n:list.length,queue:count(r=>r.action==='review'),waiting:count(r=>r.final==='review'),
     edited:count(r=>r.final==='edit'),kept:count(r=>r.final==='keep'),markedMiss:count(r=>r.flag==='miss'),
     markedWrong:count(r=>r.flag==='wrong'),open:count(r=>r.open)}
 }
 function decide(r,op,from){
   if(op==='undo')return {};
   if(r.locked||r.grade!==from)throw Error('对象不在可改范围');
   if(op==='miss'||op==='wrong'){
     if(r.final!==(op==='miss'?'keep':'edit'))throw Error('标记与当前操作不符');
     return {choice:r.chosen,flag:op,open:true}
   }
   if(!['edit','keep'].includes(op))throw Error('未知操作');
   if(r.open&&op===r.final)throw Error('请纠正标记或撤销');
   return {choice:op,flag:r.flag,open:false}
 }
 function patch(raw,rows){
   if(!rows.length||new Set(rows.map(r=>r.sheet)).size!==1||rows.some(r=>r.final==='review'||r.open))throw Error('本图仍有未决项或图号不一致');
   const updates=new Map(rows.filter(r=>r.final==='edit').map(r=>[r.handle,r]));
   let lines=raw.split('\n'),id='',entity='';
   for(let i=0;i+1<lines.length;i+=2){
     const code=lines[i].trim(),val=lines[i+1];
     if(code==='0'){entity=val;id=''}
     if(code==='5')id=val;
     if(entity==='TEXT'&&code==='1'&&updates.has(id)){
       const r=updates.get(id);
       if(val!==r.tag+' '+r.grade||r.locked||r.to===r.grade)throw Error('原始标号与索引不一致');
       lines[i+1]=r.tag+' '+r.to;updates.delete(id)
     }
   }
   if(updates.size)throw Error('实体不存在');
   return lines.join('\n')
 }
 return {modeNames,assess,analyze,decide,patch}
})();
if(typeof module!=='undefined')module.exports=Engine;
