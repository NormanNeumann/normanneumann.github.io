"use strict";
const $ = id => document.getElementById(id);
const names = ["四类 mIoU","建筑","天空","窗玻璃","楼梯"];
const percent = n => n.toFixed(2) + "%";
const delta = n => (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n).toFixed(2);
const mean = rows => names.map((_,i) => rows.reduce((s,row) => s + row[i],0)*100/rows.length);

function readCSV(text, selection) {
  const groups = {};
  for (const line of text.trim().split(/\r?\n/).slice(1)) {
    const c = line.split(",");
    const key = selection ? c[1]+"/"+c[2] : (c[3]==="baseline" ? "4/4" : "8/8");
    const seed = selection ? c[0] : c[2];
    const values = c.slice(selection?3:4, selection?8:9).map(Number);
    if (values.length!==5 || !values.every(Number.isFinite)) throw Error("无效指标");
    (groups[key] ??= {})[seed] = values;
  }
  if(Object.keys(groups).length!==(selection?30:2) ||
    Object.values(groups).some(g=>Object.keys(g).join()!=="0,1,42")) throw Error("记录不完整");
  return groups;
}
function bind(id, select) {
  const buttons = [...$(id).querySelectorAll("button")];
  buttons.forEach((b,i)=>b.onclick=()=>{
    buttons.forEach(el=>el.setAttribute("aria-pressed",el===b));
    select(i);
  });
}
function drawHeat(rows) {
  const grid = $("heat");
  grid.innerHTML = "<b>↘</b>"+[4,5,6,7,8].map(n=>'<b>'+n+'</b>').join("");
  for(let a=3;a<=8;a++){
    grid.insertAdjacentHTML("beforeend","<b>"+a+"</b>");
    for(let r=4;r<=8;r++){
      const k=a+"/"+r, m=mean(Object.values(rows[k]));
      const b=document.createElement("button");
      b.textContent=m[0].toFixed(2);
      b.setAttribute("aria-label","外观簇 "+a+"，区域簇 "+r+"，mIoU "+percent(m[0]));
      const t=(m[0]-17)/15;
      b.style.backgroundColor="hsl(165 42% "+(96-t*73)+"%)";
      b.style.color=t>.62?"white":"#102f2b";
      b.setAttribute("aria-pressed","false");
      b.onclick=()=>{
        grid.querySelectorAll("button").forEach(el=>el.setAttribute("aria-pressed",el===b));
        $("detail").innerHTML="<b>配置 "+k+"</b>"+m.map((v,i)=>"<span>"+names[i]+" "+percent(v)+"</span>").join("");
      };
      grid.append(b);
    }
  }
  grid.lastElementChild.click();
}
function start(sets){
  let split=1, goal=0;
  const compare = () => {
    const data=sets[split], base=mean(Object.values(data["4/4"])), next=mean(Object.values(data["8/8"]));
    const d=next.map((v,i)=>v-base[i]);
    $("numbers").innerHTML=names.map((name,i)=>'<tr><td>'+name+'</td><td>'+percent(base[i])+'</td><td>'+percent(next[i])+'</td><td class="'+(d[i]>=0?"up":"down")+'">'+delta(d[i])+'</td></tr>').join("");
    const tol=Number($("tol").value);
    $("value").textContent=tol;
    $("limit").hidden=goal!==0;
    const pass=d[1]>0 && d[2]>=-tol;
    const decisions=[
      [pass?"8/8 通过示例条件":"保留 4/4，8/8 未通过", "建筑提升 "+d[1].toFixed(2)+" 个百分点，天空"+(d[2]<0?"下降 ":"提升 ")+Math.abs(d[2]).toFixed(2)+" 个百分点。"+(pass?"符合当前约束。":"降幅超过允许的 "+tol+" 个百分点。")],
      ["优先选择 8/8","只比较建筑 IoU，新配置提高 "+d[1].toFixed(2)+" 个百分点。"],
      [d[2]>0?"优先选择 8/8":"保留 4/4","天空 IoU 从 "+percent(base[2])+" 变为 "+percent(next[2])+"。"],
      ["两种配置均未达标","示例要求楼梯 IoU 至少达到 10%，两种配置均低于 1%。应先检查失败样本。"]
    ];
    $("verdict").textContent=(split?"确认集":"选型集")+" · "+decisions[goal][0];
    $("why").textContent=decisions[goal][1]+(split?"":" 还需查看独立确认结果。");
  };
  drawHeat(sets[0]);
  $("seeds").innerHTML=[0,1,42].map(s=>"<tr><td>"+s+"</td>"+sets.map(g=>"<td>"+delta((g["8/8"][s][2]-g["4/4"][s][2])*100)+"</td>").join("")+"</tr>").join("");
  bind("split", i=>{split=i;compare()});
  bind("goal", i=>{goal=i;compare()});
  $("tol").oninput=compare;
  compare();
}
$("print").onclick=()=>window.print();
const menu=[...document.querySelectorAll("aside nav a")];
function active(){
  const target=menu.filter(a=>$(a.hash.slice(1)).getBoundingClientRect().top<155).pop() || menu[0];
  menu.forEach(a=>a===target ? a.setAttribute("aria-current","location") : a.removeAttribute("aria-current"));
}
window.addEventListener("scroll",active,{passive:true});
active();
Promise.all(["selection_by_seed.csv","confirmation.csv"].map(async(file,i)=>{
  const res=await fetch(file);
  if(!res.ok) throw Error(file);
  return readCSV(await res.text(),i===0);
})).then(start).catch(()=>{
  $("heat").replaceWith("数据加载失败。请通过作品集网页访问，或在第八节下载 CSV。");
  $("verdict").textContent="无法载入验收数据，请刷新或查看原始记录。";
  document.querySelectorAll(".lab button, .lab input").forEach(b=>b.disabled=true);
});
