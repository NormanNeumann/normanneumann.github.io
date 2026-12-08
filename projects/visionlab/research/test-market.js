const assert=require('node:assert/strict'), estimate=require('./market.js');
const sample={raw:12000,brief:2000,direct:1500,after:1500,redo:10,peak:1,review:2};
const a=estimate(sample);
assert.equal(a.a2,39);
assert.equal(a.a3,28.9);
assert.equal(estimate({...sample,peak:.5}).intake,3);
assert.ok(Math.abs(estimate({...sample,redo:a.threshold}).saved)<1e-8);
assert.ok(estimate({...sample,redo:80}).saved<0);
assert.ok(estimate({...sample,raw:1500,brief:1200}).threshold<0);
assert.ok(estimate({...sample,raw:1000,after:8000,redo:100}).a3>0);
console.log('Market scenario tests passed');

for(const review of [2,4,8]){
 const x=estimate({...sample,review});
 assert.equal(x.a2,19.5*review);
 assert.equal(x.intake,6);
 assert(Math.abs(x.a3-(6+11.45*review))<1e-8);
 assert(Math.abs(estimate({...sample,review,redo:x.threshold}).saved)<1e-8);
}
// Cross-check the public chart against the downloadable pricing snapshot.
const fs=require('node:fs');
const read=name=>fs.readFileSync(__dirname+'/'+name,'utf8');
const prices=read('prices.csv').trim().split('\n').slice(1);
const chart=[...read('index.html').matchAll(/width:([\d.]+)%"><\/em><\/i><b>\$([\d.]+)/g)];
assert.equal(prices.length,8);
assert.equal(chart.length,prices.length);
prices.forEach((line,i)=>{
 const row=line.split(',');
 const cost=(row[3]*row[6]+row[4]*row[7])*row[8]/1e6;
 assert.equal(cost,+row[9]);
 assert.equal(cost,+chart[i][2]);
 assert(Math.abs(cost/160*100-Number(chart[i][1]))<1e-7);
 assert(read('index.html').includes('<small>'+row[2]+'</small>'));
});
