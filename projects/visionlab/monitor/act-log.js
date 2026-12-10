(() => {
  const log = document.getElementById('act-log');
  const source = document.getElementById('act-source');
  const labels = {decision: '决策完成 · 即将执行 Act', succeeded: 'Act 执行成功', failed: 'Act 执行失败'};
  const clock = new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    second: '2-digit', fractionalSecondDigits: 3, hourCycle: 'h23'
  });
  let cursor = 0;

  function element(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }

  function append(events) {
    const follow = log.scrollHeight - log.clientHeight - log.scrollTop < 8;
    const rows = document.createDocumentFragment();
    for (const event of events) {
      if (event.id <= cursor) continue;
      const row = document.createElement('div');
      row.className = 'act-line ' + event.phase;
      const head = document.createElement('header');
      const time = element('time', clock.format(new Date(event.time)));
      time.dateTime = event.time;
      time.title = event.time;
      head.append(time, element('strong', labels[event.phase]),
        element('span', event.task + ' · v' + event.version + ' / ' + event.action + ' · ' + event.attempt.slice(0, 8)));
      row.append(head);
      if (event.phase === 'decision') {
        row.append(element('p', '分析摘要　' + event.analysis), element('p', '决策摘要　' + event.decision));
      } else if (event.phase === 'failed') {
        row.append(element('p', '错误类型　' + event.error));
      }
      cursor = event.id;
      rows.append(row);
    }
    log.append(rows);
    while (log.childElementCount > 500) log.firstElementChild.remove();
    if (follow) log.scrollTop = log.scrollHeight;
  }

  function replay() {
    source.textContent = '历史回放 · 类别映射诊断 · 离线 Agent';
    append(window.VL_ACT_REPLAY);
  }

  async function poll() {
    let delay = 1000;
    try {
      const response = await fetch('api/act-log?after=' + cursor, {cache: 'no-store', signal: AbortSignal.timeout(5000)});
      if (response.status === 404 && !cursor) { replay(); return; }
      if (!response.ok) throw new Error('unavailable');
      const data = await response.json();
      append(data.events);
      source.textContent = cursor ? '本地实时 · 最多保留最近 500 条' : '本地实时 · 等待 Agent 决策';
      if (data.events.length === 100) delay = 0;
    } catch {
      source.textContent = '实时日志未连接 · 正在重试';
    }
    setTimeout(poll, delay);
  }

  if (location.protocol !== 'file:' && (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) ||
      new URLSearchParams(location.search).get('colab') === '1')) poll();
  else replay();
})();
