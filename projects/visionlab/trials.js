'use strict';
function costs(execution,extra,passed){
 const base=100/8, unit=passed?(execution+extra)/passed:null;
 return {base,unit,saving:passed?100*(1-unit/base):null}
}
function delivery(minutes,passed){
 const rate=passed*60/(10*minutes);
 return {rate,change:100*(rate/.8-1),saved:100*(1-minutes/60)}
}
function diagnosis(n,rank,minutes,overhead,verify){
 const worst=n*minutes+verify,mean=(n+1)*minutes/2+verify;
 const guided=rank*minutes+overhead+verify,best=minutes+overhead+verify;
 return {worst,mean,guided,speed:worst/guided,limit:worst/best,
   saved:100*(1-guided/worst),typical:100*(1-guided/mean)}
}
if(typeof module!=='undefined')module.exports={costs,diagnosis,delivery};
if(typeof document!=='undefined'){
 const el=id=>document.getElementById(id);
 function read(id,out,suffix=''){
   const value=+el(id).value;
   el(out).value=value+suffix;
   return value
 }
 function bars(id,rows,suffix){
   const max=Math.max(...rows.map(x=>x[1]));
   el(id).replaceChildren(...rows.map(([label,v],i)=>{
     const row=document.createElement('div'),track=document.createElement('span'),fill=document.createElement('i'),result=document.createElement('b');
     row.append(label,track,result);
     fill.style.width=(100*v/max)+'%';
     track.append(fill);
     result.textContent=v===null?'无合格交付':(+v.toFixed(2))+suffix;
     return row
   }))
 }
 const difference=v=>Math.abs(v)<1e-8?'持平':(v>0?'降低 ':'增加 ')+Math.abs(v).toFixed(1)+'%';
 function recalc(){
   const c=costs(read('workCost','workV'),read('extraCost','extraV'),read('passed','passV',' / 10'));
   bars('costRows',[['单模型组',c.base],['分工组',c.unit]],' 单位');
   el('costResult').textContent=c.unit===null?'分工组没有合格报告，无法计算单位成本。':'每份合格报告成本'+difference(c.saving)+'。'+(c.saving>=15-1e-8?'达到示例成本目标。':'未达到示例成本目标。')+(+el('passed').value<8?'合格率已低于容许范围。':'仍需核查严谨度、事实准确性和用时。');
   const d=delivery(read('duration','durationV',' 分钟'),+el('passed').value);
   el('rateResult').textContent='单项耗时'+difference(d.saved)+'。每小时合格交付从 0.80 份变为 '+d.rate.toFixed(2)+' 份，吞吐量'+(Math.abs(d.change)<1e-8?'持平':(d.change>0?'提高 ':'下降 ')+Math.abs(d.change).toFixed(1)+'%')+'。';
   const n=read('checks','countV',' 项');
   el('rank').max=n;
   if(+el('rank').value>n)el('rank').value=n;
   const t=diagnosis(n,read('rank','rankV',' 项'),read('minutes','minutesV',' 分钟'),read('overhead','overheadV',' 分钟'),read('verify','verifyV',' 分钟'));
   bars('timeRows',[['清单最坏顺序',t.worst],['随机顺序期望',t.mean],['引导排查',t.guided]],' 分钟');
   el('timeResult').textContent='相对最坏顺序，耗时'+difference(t.saved)+'，加速比 '+t.speed.toFixed(2)+'×。相对随机顺序期望，耗时'+difference(t.typical)+'。按当前开销，首项命中的加速比上限为 '+t.limit.toFixed(2)+'×，最多节省 '+(100*(1-1/t.limit)).toFixed(1)+'% 的时间。';
 }
 document.querySelectorAll('.trial input').forEach(x=>x.addEventListener('input',recalc));recalc()
}
