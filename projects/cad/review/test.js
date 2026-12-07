'use strict';
const assert=require('node:assert/strict'),z=require('node:zlib'),fs=require('node:fs'),E=require('./engine');
global.window={};require('./data.js');
const {rows,files,audit}=window.CAD;
assert.deepEqual(audit,{raw:429,duplicates:6,invalid:3,valid:420});
for(const b of ['','A','B','C'])for(const f of ['1','2','3','4','23','1234']){
 const rs=rows.filter(r=>r.sheet.startsWith(b)&&f.includes(r.sheet.at(-1)));
 assert.equal(rs.length,(b?1:3)*f.length*35);
 for(const mode of Object.keys(E.modes)){
  const a=E.analyze(rs,mode);
  assert.equal(a.tp+a.fn+a.pendingTarget,a.yes);
  assert.equal(a.tp+a.fp,a.edits);
  assert(!a.list.some(x=>x.locked&&x.final==='edit'));
  for(const r of rs)assert.deepEqual(E.assess(r,mode),E.assess({...r,kind:'unknown'},mode));
 }
}
const scope=rows.filter(r=>/[23]$/.test(r.sheet));
for(const [mode,exp] of Object.entries({guard:[0,0,46,51],text:[76,0,0,74],layer:[8,17,0,57]})){
 const a=E.analyze(scope,mode);
 assert.deepEqual([a.fp,a.fn,a.waiting,a.tp],exp)
}
assert.equal(E.analyze([]).coverage,null);
assert(Math.abs(E.scenario(E.analyze(scope),6,24,48,4).net-23.2)<1e-6);
assert(E.scenario(E.analyze(scope),6,24,100,4).net<0);
for(const [sheet,encoded] of Object.entries(files)){
 const raw=z.gunzipSync(Buffer.from(encoded,'base64')).toString(),rs=rows.filter(r=>r.sheet===sheet),a=E.analyze(rs);
 assert.throws(()=>E.patch(raw,a.list));
 const answers=Object.fromEntries(a.list.filter(r=>r.action==='review').map(r=>[r.uid,r.target?'edit':'keep']));
 const good=E.analyze(rs,'guard',answers);
 const out=E.patch(raw,good.list);
 const id=Object.keys(answers)[0];answers[id]=answers[id]==='edit'?'keep':'edit';
 assert.throws(()=>E.patch(raw,E.analyze(rs,'guard',answers).list));
 assert.equal(raw.split('\n').filter((x,i)=>out.split('\n')[i]!==x).length,good.yes);
 if(process.argv[2])fs.writeFileSync(process.argv[2]+'/'+sheet+'.dxf',out)
}
console.log('24 scopes × 3 strategies, decisions, locks, scenarios and 12 DXF patches passed');
