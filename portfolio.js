const one = s => document.querySelector(s);
const all = s => [...document.querySelectorAll(s)];
const tabs = all('[role=tab]');
function switchTo(index) {
  tabs.forEach((tab,i) => {
    tab.tabIndex = i===index ? 0 : -1;
    tab.setAttribute('aria-selected', i===index);
    document.getElementById(tab.getAttribute('aria-controls')).hidden = i!==index;
  });
  one('.legend span').textContent = index ? '原图 / 拖动分隔线对比' : 'VisionLab v0.4.6 · 工程与实验';
  one('.legend a').href = index ? 'projects/vision/' : 'projects/visionlab/';
}
tabs.forEach((tab,i) => {
  tab.onclick = ()=>switchTo(i);
  tab.onkeydown = e=>{
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return;
    e.preventDefault();
    const next = e.key==='Home'?0:e.key==='End'?1:1-i;
    switchTo(next);
    tabs[next].focus();
  };
});
const filters=all('[data-key]'), projects=all('.project');
function filter(){
  const key=filters.find(b=>b.dataset.key===location.hash.slice(1).split('+')[0])?.dataset.key || 'all';
  filters.forEach(b=>b.setAttribute('aria-pressed',b.dataset.key===key));
  projects.forEach(p=>p.hidden=key!=='all' && !p.dataset.tags.split(' ').includes(key));
  const n=projects.filter(p=>!p.hidden).length;
  one('.grid').classList.toggle('is-filtered', key!=='all');
  one('.grid').style.setProperty('--columns',Math.min(3,n));
  one('#count').textContent=n+' / '+projects.length+' 个项目';
  return key;
}
filters.forEach(b=>b.onclick=()=>{
  const key=b.dataset.key;
  history.pushState(null,'','#'+(key==='all'||b.getAttribute('aria-pressed')==='true'?'work':key));
  filter();
});
addEventListener('hashchange',filter);
if(filter()!=='all')one('#work').scrollIntoView({behavior:'instant'});
const email=one('#email span').textContent;
all('[data-copy]').forEach(b=>{
  const original=[...b.childNodes];
  let timer;
  b.onclick=async()=>{
    try {
      await navigator.clipboard.writeText(email);
      b.classList.add('done');
      b.textContent='已复制邮箱 ✓';
      one('#notice').textContent='邮箱已复制';
      clearTimeout(timer);
      timer=setTimeout(()=>{b.classList.remove('done');b.replaceChildren(...original);one('#notice').textContent=''},2000);
    } catch {
      one('#about').scrollIntoView();
      const sel=getSelection();
      sel.selectAllChildren(one('#email span'));
      one('#notice').textContent='请手动复制已选中的邮箱地址。';
    }
  };
});
