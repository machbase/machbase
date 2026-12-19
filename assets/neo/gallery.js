(() => {
  const filters = document.querySelector('.showcase-filters');
  if (!filters) return;
  const buttons = [...filters.querySelectorAll('button[data-topic]')];
  const cards = document.querySelectorAll('.showcase-card');

  function withTopic(href, topic) {
    const url = new URL(href);
    if (topic === 'all') url.searchParams.delete('topic');
    else url.searchParams.set('topic', topic);
    return url;
  }

  function select(topic) {
    const legacy = buttons.some(b => b.dataset.topic === topic && b.hasAttribute('data-legacy'));
    for (const button of buttons) {
      if (button.hasAttribute('data-legacy')) button.hidden = button.dataset.topic !== topic;
      button.setAttribute('aria-pressed', String(button.dataset.topic === topic));
    }
    for (const link of document.querySelectorAll('.language-picker a[data-lang]')) {
      link.href = withTopic(link.href, topic);
    }
    for (const card of cards) {
      const match = legacy ? card.dataset.group === topic : card.dataset.sectors.split(' ').includes(topic);
      card.hidden = topic !== 'all' && !match;
    }
  }

  function restore() {
    const topic = new URL(location.href).searchParams.get('topic');
    select(buttons.some(b => b.dataset.topic === topic) ? topic : 'all');
  }

  for (const button of buttons) {
    button.addEventListener('click', () => {
      const topic = button.dataset.topic;
      select(topic);
      history.replaceState(history.state, '', withTopic(location.href, topic));
    });
  }
  restore();
  filters.hidden = false;
  window.addEventListener('pageshow', restore);
  window.addEventListener('popstate', restore);
})();
