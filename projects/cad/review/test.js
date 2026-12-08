'use strict';
const assert=require('node:assert/strict'),z=require('node:zlib'),fs=require('node:fs'),E=require('./engine'),P=require('./commands');
global.window={};require('./data.js');
const {rows,files}=window.CAD;
assert(rows.every(r=>!('kind' in r)));
const plan=P.parse(P.examples.change),a=E.analyze(rows,plan);
assert.deepEqual([a.n,a.edited,a.kept,a.queue,a.waiting,a.markedMiss,a.markedWrong],[210,51,113,46,46,0,0]);
assert.equal(P.parse('请把东区结构平面图02中的柱标号由 B 改为 A').target,'C');
assert.equal(P.parse('请帮我将 A-02 图纸中所有梁的材料标号 A 统一改为 B，板和柱保持不变。').target,'B');
for(const bad of ['将梁 A 改为 B','A-99 梁 A 改为 B','A-02 梁 A 改为 B，保留梁','A-02 梁 A 改为 B，删除其他图纸','新建图纸 D-01。在 (0,0) 绘制半径 0 的圆。'])assert.throws(()=>P.parse(bad));
for(const id of Object.keys(files))for(const target of ['B','S','C'])for(const from of ['A','B']){
 const scope={ids:[id],target,from,to:from==='A'?'B':'A'};
 for(const m of Object.keys(E.modeNames)){
   const r=E.analyze(rows,scope,{},m);
   assert.equal(r.edited+r.kept+r.waiting,35);
   assert(!r.list.some(x=>x.locked&&x.final==='edit'));
 }
}
for(const [action,op,correct] of [['edit','wrong','keep'],['keep','miss','edit']]){
 const r=a.list.find(x=>x.action===action&&!x.locked&&x.grade==='A');
 const states={[r.uid]:E.decide(r,op,'A')},state=()=>E.analyze(rows,plan,states);
 assert.equal(state().open,1);
 states[r.uid]=E.decide(state().list.find(x=>x.uid===r.uid),correct,'A');
 assert.equal(state().open,0);assert.equal(state().markedMiss+state().markedWrong,1);
 states[r.uid]=E.decide(r,'undo','A');assert.equal(state().markedMiss+state().markedWrong,0)
}
if(process.argv[2]){
 const dir=process.argv[2],truth=JSON.parse(fs.readFileSync(dir+'/ref.json','utf8'));
 assert.equal(a.list.filter(x=>x.final==='review'&&truth[x.uid]==='B').length,23);
 for(const [sheet,encoded] of Object.entries(files)){
   const raw=z.gunzipSync(Buffer.from(encoded,'base64')).toString(),scope={...plan,ids:[sheet]},local=E.analyze(rows,scope);
   assert.throws(()=>E.patch(raw,local.list));
   const choices=Object.fromEntries(local.list.filter(r=>r.action==='review').map(r=>[r.uid,{choice:truth[r.uid]==='B'?'edit':'keep'}]));
   const resolved=E.analyze(rows,scope,choices);
   const out=E.patch(raw,resolved.list);
   resolved.list[0].open=true;assert.throws(()=>E.patch(raw,resolved.list));
   fs.writeFileSync(dir+'/'+sheet+'.dxf',out)
 }
 fs.writeFileSync(dir+'/new.txt',P.dxf(P.parse(P.examples.draw)))
}
console.log('216 strategy cases, review flags, undo and requirement checks passed')
