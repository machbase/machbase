// Use the same one-second readings on both sides of the Neo / DBMS guide.
for (const graph of document.querySelectorAll('[data-pump]')) {
  const points = [...graph.querySelectorAll('[data-speed]')];
  const windows = [...graph.querySelectorAll('[data-seconds]')];
  const speeds = points.map(b => Number(b.dataset.speed));
  const find = name => graph.querySelector('[data-' + name + ']');
  let index = points.findIndex(b => b.getAttribute('aria-pressed') === 'true');
  let width = Number(windows.find(b => b.getAttribute('aria-pressed') === 'true').dataset.seconds);
  const set = (node, attrs) => {
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  };
  function render() {
    const start = Math.floor(index / width) * width;
    const group = speeds.slice(start, start + width);
    const mean = group.reduce((sum, v) => sum + v, 0) / group.length;
    const change = speeds[index] - speeds[index - 1];
    const y = 170 - mean * 20;
    const x = 50 + index * 100;
    set(find('band'), {x: start * 100, width: width * 100});
    set(find('average'), {x1: start * 100, x2: (start + width) * 100, y1: y, y2: y});
    set(find('cursor'), {x1: x, x2: x});
    find('reading').textContent = speeds[index].toFixed(1);
    find('delta').textContent = index ? (change > 0 ? '+' : '') + change.toFixed(1) : '—';
    find('mean').textContent = String(Number(mean.toFixed(3)));
    find('max').textContent = Math.max(...group).toFixed(1);
    points.forEach((b, i) => b.setAttribute('aria-pressed', String(i === index)));
    windows.forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.seconds) === width)));
  }
  points.forEach((b, i) => b.addEventListener('click', () => { index = i; render(); }));
  windows.forEach(b => b.addEventListener('click', () => { width = Number(b.dataset.seconds); render(); }));
  graph.querySelector('.pump-trace').addEventListener('click', e => {
    const box = e.currentTarget.getBoundingClientRect();
    index = Math.min(points.length - 1, Math.max(0, Math.floor((e.clientX - box.left) * points.length / box.width)));
    render();
  });
  graph.dataset.ready = 'true';
  render();
}
