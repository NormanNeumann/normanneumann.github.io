const one = s => document.querySelector(s);
const all = s => [...document.querySelectorAll(s)];
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Sticky header subtle elevation on scroll
const syncHeaderScroll = () => document.body.classList.toggle('is-scrolled', scrollY > 12);
addEventListener('scroll', syncHeaderScroll, { passive: true });
syncHeaderScroll();

// Hero segmented tabs with morphing sliding pill indicator
const tabBar = one('.hero-tabs');
const tabs = all('[role=tab]');
function switchTo(index) {
  if (tabBar) tabBar.style.setProperty('--tab-index', String(index));
  tabs.forEach((tab, i) => {
    tab.tabIndex = i === index ? 0 : -1;
    tab.setAttribute('aria-selected', i === index);
    document.getElementById(tab.getAttribute('aria-controls')).hidden = i !== index;
  });
  one('.legend span').textContent = index ? '原图 / 拖动分隔线对比' : 'VisionLab v0.4.6 · 工程与实验';
  one('.legend a').href = index ? 'projects/vision/' : 'projects/visionlab/';
}
tabs.forEach((tab, i) => {
  tab.onclick = () => switchTo(i);
  tab.onkeydown = e => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? 1 : 1 - i;
    switchTo(next);
    tabs[next].focus();
  };
});

// Interactive Hero SVG pipeline nodes -> update status bar cleanly
const heroStatus = one('#hero-status');
if (heroStatus) {
  const defaultStatus = heroStatus.textContent;
  all('.hero-svg .pipe-node').forEach(node => {
    const show = () => {
      const note = node.dataset.stageNote;
      if (note) heroStatus.textContent = note;
    };
    const clear = () => { heroStatus.textContent = defaultStatus; };
    node.addEventListener('mouseenter', show);
    node.addEventListener('focus', show);
    node.addEventListener('mouseleave', clear);
    node.addEventListener('blur', clear);
  });
}

// AffectUI-inspired rolling KPI counters on first view
function animateCounters() {
  if (reducedMotion()) return;
  const nums = all('[data-count-target]');
  if (!nums.length) return;
  const start = performance.now();
  const duration = 760;
  function step(now) {
    const t = Math.min(1, (now - start) / duration);
    const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
    for (const el of nums) {
      const target = Number(el.dataset.countTarget);
      const dec = Number(el.dataset.countDecimals || 2);
      const val = (target * eased).toFixed(dec);
      el.textContent = (el.dataset.countPrefix || '') + val + (el.dataset.countSuffix || '');
    }
    if (t < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}
animateCounters();

// Scroll-triggered staggered reveal for project cards (keep #about always visible for fast scroll & screenshots)
const revealTargets = all('.project');
if (!reducedMotion() && 'IntersectionObserver' in window && revealTargets.length) {
  document.documentElement.classList.add('js-anim');
  revealTargets.forEach((el, idx) => {
    el.classList.add('reveal');
    el.style.transitionDelay = Math.min(idx * 55, 220) + 'ms';
  });
  const io = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-visible');
      setTimeout(() => { entry.target.style.transitionDelay = ''; }, 560);
      io.unobserve(entry.target);
    }
  }, { threshold: 0.08, rootMargin: '0px 0px -24px 0px' });
  revealTargets.forEach(el => io.observe(el));
}

// FLIP smooth layout reflow when filtering project cards
const filters = all('[data-key]');
const projects = all('.project');
const grid = one('.grid');

function filter(animate = false) {
  const key = filters.find(b => b.dataset.key === location.hash.slice(1).split('+')[0])?.dataset.key || 'all';
  const shouldFlip = animate && !reducedMotion() && typeof Element.prototype.animate === 'function';

  // FIRST: measure currently visible cards
  const firstRects = new Map();
  if (shouldFlip) {
    for (const p of projects) {
      if (!p.hidden) firstRects.set(p, p.getBoundingClientRect());
    }
  }

  filters.forEach(b => b.setAttribute('aria-pressed', b.dataset.key === key));
  projects.forEach(p => {
    const show = key === 'all' || p.dataset.tags.split(' ').includes(key);
    p.hidden = !show;
    if (show) p.classList.add('is-visible');
  });
  const visible = projects.filter(p => !p.hidden);
  grid.classList.toggle('is-filtered', key !== 'all');
  grid.style.setProperty('--columns', Math.min(3, visible.length));
  one('#count').textContent = visible.length + ' / ' + projects.length + ' 个项目';

  // LAST -> INVERT -> PLAY
  if (shouldFlip) {
    visible.forEach((p, idx) => {
      const prev = firstRects.get(p);
      if (prev) {
        const next = p.getBoundingClientRect();
        const dx = prev.left - next.left;
        const dy = prev.top - next.top;
        if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
          p.animate(
            [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }],
            { duration: 360, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
          );
        }
      } else {
        p.animate(
          [{ opacity: 0, transform: 'translateY(12px) scale(.98)' }, { opacity: 1, transform: 'none' }],
          { duration: 300, delay: idx * 35, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' }
        );
      }
    });
  }
  return key;
}

filters.forEach(b => b.onclick = () => {
  const key = b.dataset.key;
  history.pushState(null, '', '#' + (key === 'all' || b.getAttribute('aria-pressed') === 'true' ? 'work' : key));
  filter(true);
});
addEventListener('hashchange', () => filter(true));
if (filter(false) !== 'all') one('#work').scrollIntoView({ behavior: 'instant' });

// Email copy with tactile status feedback
const email = one('#email span').textContent;
all('[data-copy]').forEach(b => {
  const original = [...b.childNodes];
  let timer;
  b.onclick = async () => {
    try {
      await navigator.clipboard.writeText(email);
      b.classList.add('done');
      b.textContent = '已复制邮箱 ✓';
      one('#notice').textContent = '邮箱已复制';
      clearTimeout(timer);
      timer = setTimeout(() => { b.classList.remove('done'); b.replaceChildren(...original); one('#notice').textContent = ''; }, 2000);
    } catch {
      one('#about').scrollIntoView();
      const sel = getSelection();
      sel.selectAllChildren(one('#email span'));
      one('#notice').textContent = '请手动复制已选中的邮箱地址。';
    }
  };
});
