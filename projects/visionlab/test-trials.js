const assert=require('node:assert/strict');
const {costs,diagnosis}=require('./trials');
const c=costs(70,10,8);
assert.equal(c.unit,10);assert(Math.abs(c.saving-20)<1e-8);
assert.equal(costs(40,1,0).saving,null);
assert(costs(90,20,8).saving<0);
const r=diagnosis(12,3,10,5,10);
assert.deepEqual([r.worst,r.mean,r.guided,r.limit],[130,75,45,5.2]);
for(let n=2;n<=30;n++)for(let rank=1;rank<=n;rank++){
 const t=diagnosis(n,rank,10,5,10);
 assert(t.speed<=t.limit);
 if(rank===n)assert(t.saved<0)
}
console.log('Cost and diagnostic scenarios passed');

const {delivery}=require('./trials');
assert.equal(delivery(60,8).change,0);
assert.equal(delivery(50,8).rate,.96);
assert.equal(delivery(20,0).change,-100);
assert(delivery(40,4).change<0);
