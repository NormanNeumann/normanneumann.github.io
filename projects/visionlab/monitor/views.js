// One checkbox per available view. Switching sources keeps each view's selection.
const trainingViews = (() => {
  const grid = $('visual-grid');
  const options = $('view-options');
  const frames = new Map();
  let source = 'remote';
  let currentRun = '';

  function applySelection() {
    let visible = 0;
    for (const card of grid.children) {
      card.hidden = card.dataset.view !== source || card.dataset.enabled === 'off';
      if (!card.hidden) visible++;
    }
    $('no-views').hidden = visible > 0;
  }

  function menu() {
    options.replaceChildren();
    for (const card of grid.children) {
      if (card.dataset.view !== source) continue;
      const label = document.createElement('label');
      const check = document.createElement('input');
      check.type = 'checkbox';
      check.checked = card.dataset.enabled !== 'off';
      check.onchange = () => {
        card.dataset.enabled = check.checked ? 'on' : 'off';
        applySelection();
      };
      label.append(check, card.querySelector('h2').textContent);
      options.append(label);
    }
    applySelection();
  }

  function setFrames(run, visuals) {
    let changed = false;
    if (run !== currentRun) {
      for (const card of frames.values()) card.remove();
      changed = frames.size > 0;
      frames.clear();
      currentRun = run;
    }
    for (const {name, step} of visuals) {
      let card = frames.get(name);
      if (!card) {
        card = document.createElement('article');
        card.dataset.view = 'remote';
        const title = document.createElement('h2');
        title.textContent = name;
        const image = document.createElement('img');
        image.alt = name;
        card.append(title, image, document.createElement('p'));
        grid.append(card);
        frames.set(name, card);
        changed = true;
      }
      if (card.dataset.step === String(step)) continue;
      card.dataset.step = step;
      card.querySelector('img').src = 'api/frame?' + new URLSearchParams({run, name, step});
      card.querySelector('p').textContent = '第 ' + step + ' 步';
    }
    if (changed) menu();
  }

  $('grid-columns').onchange = e => { grid.dataset.columns = e.target.value; };
  return {setSource(which) { source = which; menu(); }, setFrames};
})();
