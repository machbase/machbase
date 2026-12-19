(() => {
  'use strict';
  const { $, $$, base, clean, elem, input, results, status, dialog, showMenu, bindSearch } = manualUI;
  const labels = manualStrings;
  // Links from legacy builds contain the release shortcode's build-specific id.
  if (location.pathname === base + 'releases/') {
    const restoreBookmark = () => {
      const legacy = /-hahahugoshortcode\d+s(\d+)hbhb$/i.exec(location.hash);
      if (legacy) location.replace('#' + (legacy[1] === '0' ? 'latest-version' : 'changes'));
    };
    window.addEventListener('hashchange',restoreBookmark);
    restoreBookmark();
  }
  const localeRoot = base.slice(0, -'neo/'.length);
  const products = { neo: labels.neo, dbms: labels.dbms, 'dbms-8.5': 'DBMS 8.5', apps: 'Apps' };
  const scopeButtons = $$('[data-scope]', dialog);
  const destinations = new Map();
  for (const [route, names] of Object.entries(labels.topics)) {
    for (const name of names.split('|')) destinations.set(clean(name), base + route + '/');
  }

  // Keep the first search local to Neo. Cache both scopes independently.
  let all = false;
  const groups = new Map(), loading = new Map();
  const popular = ['getting-started/installation', 'getting-started/webui', 'api-http/query', 'tql', 'dashboard'];
  function collect(source, neo) {
    const pages = [];
    for (const [url, row] of Object.entries(source)) {
      if (!url.startsWith(localeRoot) || url.startsWith(base) !== neo) continue;
      const parts = url.slice(localeRoot.length).split('/').filter(Boolean);
      const product = products[parts[0]] || parts[0];
      const topic = parts.length > 2 ? source[localeRoot + parts.slice(0, -1).join('/') + '/']?.title : '';
      const sections = Object.entries(row.data).map(([key, body]) => {
        const [anchor, title] = key.split('#', 2);
        return { anchor, title: title || '', heading: clean(title || ''), body, text: clean(body) };
      });
      pages.push({url, title: row.title, name: clean(row.title), sections,
        path: [product, topic].filter(Boolean).join(' / '), route: clean(parts.slice(1).join('/'))});
    }
    groups.set(neo, pages);
  }

  async function load(neo) {
    if (groups.has(neo)) return;
    if (!loading.has(neo)) {
      const url = neo ? document.body.dataset.search : document.body.dataset.allSearch;
      loading.set(neo, fetch(url).then(r => {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      }).then(source => collect(source, neo)).finally(() => loading.delete(neo)));
    }
    return loading.get(neo);
  }

  function search() {
    if (!groups.has(true) || (all && !groups.has(false))) return;
    const raw = input.value.trim(), query = clean(raw);
    const terms = raw.split(/\s+/).map(clean).filter(Boolean);
    const preferred = all && query === 'sql' ? localeRoot + 'dbms/sql/' : destinations.get(query);
    const hits = [];
    for (const group of all ? [true, false] : [true]) {
      for (const page of groups.get(group)) {
        let score = 0, section = page.sections[0];
        if (!query) {
          const rank = popular.findIndex(slug => page.url === base + slug + '/');
          if (rank < 0) continue;
          score = 100 - rank;
        } else if (preferred === page.url) score = 1000;
        else if (page.name === query) score = 900;
        else {
          if (page.name.startsWith(query)) score = 740;
          else if (page.name.includes(query)) score = 630;
          else if (page.route === query) score = 620;
          for (const item of page.sections) {
            let value = 0;
            if (item.heading === query) value = 810;
            else if (item.heading.includes(query)) value = 500;
            else if (item.text.includes(query)) value = 250;
            else if (terms.length > 1 && terms.every(k =>
              page.name.includes(k) || item.heading.includes(k) || item.text.includes(k))) value = 160;
            if (value > score) { section = item; score = value; }
          }
        }
        if (score) hits.push({page, section, score: score + (group ? 5 : 0)});
      }
    }
    hits.sort((a, b) => b.score - a.score || a.page.title.length - b.page.title.length);
    results.replaceChildren();
    status.textContent = !query ? labels.frequent : hits.length ? labels.searchCount.replace('{0}',hits.length) : labels.none;
    for (const {page, section} of hits.slice(0, 24)) {
      const link = document.createElement('a');
      link.href = page.url + (section?.anchor ? '#' + encodeURIComponent(section.anchor) : '');
      const title = section?.title ? page.title + ' · ' + section.title : page.title;
      const text = (section?.body || '').replace(/\s+/g, ' ').trim();
      const start = Math.max(0, text.toLowerCase().indexOf(raw.toLowerCase()) - 36);
      link.append(elem('small', page.path), elem('b', title));
      if (text) link.append(elem('span', (start ? '…' : '') + text.slice(start, start + 132) +
        (start + 132 < text.length ? '…' : '')));
      link.addEventListener('click', () => dialog.close());
      results.append(link);
    }
    results.scrollTop = 0;
  }
  async function setScope(value) {
    all = value === 'all';
    for (const b of scopeButtons) b.setAttribute('aria-pressed', String(b.dataset.scope === value));
    results.replaceChildren();
    status.textContent = labels.loading;
    try {
      await Promise.all(all ? [load(true),load(false)] : [load(true)]);
      search();
    } catch {
      if (all === (value === 'all')) status.textContent = labels.loadError;
    }
  }
  function openSearch() {
    showMenu(false);
    if (!dialog.open) { dialog.showModal(); setScope('neo'); }
    input.focus();
    input.select();
  }
  for (const btn of scopeButtons) btn.addEventListener('click', () => {
    setScope(btn.dataset.scope);
    input.focus();
  });
  bindSearch(openSearch, search);

  const markdown = $('link[rel="alternate"][type="text/markdown"]')?.href;
  if (markdown) {
    let pageText;
    const loadText = () => pageText ||= fetch(new URL(markdown).pathname).then(r => {
      if (!r.ok) throw new Error(r.status);
      return r.text();
    }).catch(e => { pageText = null; throw e; });
    for (const button of $$('[data-copy-page]')) {
      const original = button.textContent;
      button.setAttribute('aria-live','polite');
      button.addEventListener('pointerenter', () => loadText().catch(() => {}));
      button.addEventListener('click', async () => {
        try {
          const text = await loadText();
          await manualUI.copyText(text,button);
          button.textContent = labels.copied;
        } catch { button.textContent = labels.copyError; }
        setTimeout(() => button.textContent = original, 2500);
      });
    }
  }

  // A publisher may remove a thumbnail while the linked showcase is still useful.
  for (const poster of $$('.hextra-card img[src*="img.youtube.com/"]')) {
    const fallback = () => {
      const preview = elem('span','');
      preview.className = 'video-placeholder';
      preview.setAttribute('aria-hidden','true');
      poster.replaceWith(preview);
    };
    if (poster.complete && !poster.naturalWidth) fallback();
    else poster.addEventListener('error',fallback,{once:true});
  }

  const zoom = $('#image-view');
  const large = $('img',zoom);
  for (const image of $$('.prose img')) {
    if (image.closest('a,button,.hero') || parseInt(image.getAttribute('width') || '200', 10) < 96) continue;
    const enable = () => {
      if (image.naturalWidth < 96 || image.naturalHeight < 60) return;
      image.classList.add('zoomable');
      image.setAttribute('role', 'button');
      image.tabIndex = 0;
      image.setAttribute('aria-label', [labels.expand, image.alt].filter(Boolean).join(' · '));
      const open = () => {
        large.src = image.currentSrc;
        large.alt = image.alt;
        zoom.showModal();
      };
      image.addEventListener('click',open);
      image.addEventListener('keydown',e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
      });
    };
    if (image.complete) enable();
    else image.addEventListener('load',enable,{once:true});
  }
  zoom.addEventListener('click',e => { if (e.target === zoom || e.target === large) zoom.close(); });
  zoom.addEventListener('close',() => large.removeAttribute('src'));
})();
