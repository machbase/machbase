(() => {
  'use strict';
  const $ = (s, parent = document) => parent.querySelector(s);
  const $$ = (s, parent = document) => [...parent.querySelectorAll(s)];
  const menu = $('#dbms-nav');
  const toggle = $('.menu-btn');
  const dialog = $('#finder');
  const input = $('#find-input');
  const results = $('#results');
  const status = $('#dbms-finder-status');
  const base = document.body.dataset.base;
  const clean = text => text.toLowerCase().normalize('NFKC').replace(/[\s_.$·()/:\-]+/g, '');
  const elem = (tag, text) => Object.assign(document.createElement(tag), {textContent: text});
  const languages = $('.language-picker');
  const tree = $('#dbms-tree');
  function updateLanguageLinks() {
    const aliases = JSON.parse(languages.dataset.anchors || '{}');
    const fromKorean = languages.dataset.lang === 'kr';
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch (_) { id = ''; }
    id = document.getElementById(id)?.dataset.pageAnchor || id;
    const find = new URLSearchParams(location.search).get('find');
    const controls = $$('.lab[data-lab]').map(lab => lab.dataset.choices || '');
    for (const link of $$('a[data-lang]', languages)) {
      const toKorean = link.dataset.lang === 'kr';
      const url = new URL(link.href);
      if (id && document.getElementById(id)) {
        let target = id;
        if (fromKorean && !toKorean) target = aliases[id] || id;
        if (!fromKorean && toKorean) target = Object.keys(aliases).find(k=>aliases[k]===id) || id;
        url.hash = target;
      } else url.hash = '';
      if (find && /^[A-Za-z0-9_.$-]+$/.test(find)) url.searchParams.set('find', find);
      url.searchParams.delete('lab');
      if (controls.some(Boolean)) controls.forEach(value => url.searchParams.append('lab', value));
      link.href = url.href;
    }
  }
  updateLanguageLinks();
  window.addEventListener('hashchange',updateLanguageLinks);
  languages.addEventListener('toggle',()=>{ if (languages.open) updateLanguageLinks(); });
  document.addEventListener('click',e=>{ if (!languages.contains(e.target)) languages.open=false; });
  languages.addEventListener('focusout',e=>{ if (e.relatedTarget && !languages.contains(e.relatedTarget)) languages.open=false; });
  languages.addEventListener('keydown',e=>{
    if (e.key==='Escape' && languages.open) {
      e.stopPropagation();
      e.preventDefault();
      languages.open=false;
      $('summary',languages).focus();
    }
    if (e.key==='ArrowUp' || e.key==='ArrowDown') {
      e.preventDefault();
      languages.open=true;
      const list=$$('a',languages);
      const i=list.indexOf(document.activeElement);
      const delta=e.key==='ArrowDown' ? 1 : -1;
      list[(i<0 ? (delta>0?0:list.length-1) : (i+delta+list.length)%list.length)].focus();
    }
  });
  const showMenu = open => {
    if (!open) languages.open=false;
    document.body.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? manualStrings.close : manualStrings.open);
    $('.veil').hidden = !open;
    if (open) showCurrentTopic();
  };
  toggle.addEventListener('click', () => showMenu(!document.body.classList.contains('menu-open')));
  $('.veil').addEventListener('click', () => showMenu(false));
  $('.theme').addEventListener('click', () => {
    const root = document.documentElement;
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('dbms-theme', root.dataset.theme); } catch (_) {}
  });
  $('[data-top]')?.addEventListener('click', () => window.scrollTo(0, 0));

  let current = $$('a', tree).find(a => a.pathname === location.pathname);
  if (!current && location.pathname.startsWith(base + 'sql/functions/')) {
    // Function pages share a compact index. Add only the open entry to the tree.
    const ref = $$('a',tree).find(a => a.pathname === base + 'sql/functions/');
    if (ref) {
      const item = elem('li','');
      current = elem('a',$('main h1').textContent);
      current.href = location.pathname;
      item.append(current);
      ref.parentElement.after(item);
    }
  }
  function showCurrentTopic() {
    if (!current || !tree.clientHeight) return;
    const active = current.getBoundingClientRect(), box = tree.getBoundingClientRect();
    if (active.top < box.top || active.bottom > box.bottom) {
      tree.scrollTop += active.top - box.top - (box.height - active.height) / 2;
    }
  }
  if (current) {
    current.setAttribute('aria-current', 'page');
    for (let p = current.parentElement; p && p !== menu; p = p.parentElement) {
      if (p.tagName === 'DETAILS') p.open = true;
    }
    showCurrentTopic();
  }

  // Keep deep links useful for long catalog entries and folded examples.
  const section = el => el?.closest('h2,h3,h4,h5,h6') || el;
  function reveal(hash) {
    if (!hash) return;
    let id;
    try { id = decodeURIComponent(hash.slice(1)); } catch (_) { return; }
    const target = document.getElementById(id);
    if (!target) return;
    for (let p = target.parentElement; p; p = p.parentElement) {
      if (p.tagName === 'DETAILS') p.open = true;
    }
    section(target).scrollIntoView({block: 'start'});
  }
  $$('.prose table').forEach(table => {
    const wrap = document.createElement('div');
    wrap.className = 'table-wrap';
    table.before(wrap);
    wrap.append(table);
  });
  // Keep the transcript available. Offer SQL separately only for complete examples.
  function promptSQL(log) {
    if (!/^Mach> +/m.test(log) || /(?:\[ERR-|\.\.\.)/.test(log)) return '';
    const statements = [];
    let sql = '';
    for (const line of log.split('\n')) {
      if (line.startsWith('Mach> ')) {
        if (sql) return '';
        sql = line.slice(6).trim();
        if (!/^(?:select|insert|create)\s/i.test(sql)) return '';
      } else if (sql) {
        sql += '\n' + line.replace(/^\s*\d+\s+(?=[A-Za-z])/,'').trimEnd();
      }
      if (sql && /;\s*(?:(?:--|\/\/).*)?$/.test(sql)) {
        statements.push(sql.replace(/;\s*(?:(?:--|\/\/).*)?$/, ';'));
        sql = '';
      }
    }
    return sql ? '' : statements.join('\n');
  }
  function copyButton(text, label) {
    const copy = elem('button', label);
    copy.type = 'button';
    copy.setAttribute('aria-live','polite');
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(text);
        copy.textContent = manualStrings.copied;
      } catch (_) {
        // A preview opened over plain HTTP may not expose the Clipboard API.
        const field = document.createElement('textarea');
        field.value = text;
        field.readOnly = true;
        field.className = 'copy-buffer';
        document.body.append(field);
        field.select();
        try {
          copy.textContent = document.execCommand('copy') ? manualStrings.copied : manualStrings.select;
        } catch (_) {
          copy.textContent = manualStrings.select;
        }
        field.remove();
        copy.focus({preventScroll:true});
      }
      setTimeout(() => copy.textContent = label, 2000);
    });
    return copy;
  }
  function decorateCode(block) {
    if (!block || $('.code-tools',block)) return;
    const code = $('pre code',block);
    if (!code) return;
    const tools = document.createElement('div');
    tools.className = 'code-tools';
    const lang = code.dataset.lang || code.className.match(/language-(\w+)/)?.[1] || '';
    const record = lang === 'sql' && /^Mach> +/m.test(code.textContent);
    const sql = record ? promptSQL(code.textContent) : '';
    const caption = lang === 'sql' && !code.textContent.includes(';') ? manualStrings.sqlSyntax : lang.toUpperCase();
    tools.append(elem('span',record ? manualStrings.transcript : caption));
    const buttons = elem('div','');
    if (sql) buttons.append(copyButton(sql,manualStrings.onlySql));
    buttons.append(copyButton(code.textContent,record ? manualStrings.fullLog : manualStrings.copy));
    tools.append(buttons);
    block.prepend(tools);
    $('.hextra-code-copy-btn-container',block)?.remove();
  }
  $$('.prose .hextra-code-block').forEach(decorateCode);
  // A control change replaces the SQL, so decorate the newly opened example.
  document.addEventListener('toggle', e => {
    if (e.target.matches?.('.lab-view details[open]')) {
      decorateCode($('.hextra-code-block',e.target));
    }
  }, true);
  $$('.prose > div[class*="hx:rounded-lg"][class*="hx:border"]').forEach(a => a.classList.add('hextra-callout'));
  const toc = $$('.toc-inner a[href^="#"]').map(a => [a, section(document.getElementById(decodeURIComponent(a.hash.slice(1))))]).filter(t => t[1]);
  let active;
  function updateToc() {
    const target = toc.filter(([,n]) => n.getBoundingClientRect().top <= 120).at(-1)?.[0];
    if (target === active) return;
    active?.removeAttribute('aria-current');
    target?.setAttribute('aria-current', 'location');
    active = target;
  }
  if (toc.length) {
    window.addEventListener('scroll', updateToc, {passive: true});
    updateToc();
  }
  window.addEventListener('hashchange', () => reveal(location.hash));
  if (location.hash) window.addEventListener('load', () => reveal(location.hash));
  const topics = Object.entries(manualStrings.topics).map(([path, terms])=>[terms,path]);
  const direct = new Map(topics.flatMap(([terms, path]) => terms.split('|').map(term => [clean(term), path])));
  // SQL commands share stable destinations across all three languages.
  const syntax = {
    select: 'select-syntax', join: 'select-syntax#join', duration: 'select-syntax#duration',
    orderby: 'select-syntax#order-by', groupby: 'select-syntax#group-by--having',
    insert: 'dml-syntax#insert-into', insertinto: 'dml-syntax#insert-into',
    insertselect: 'dml-syntax#insert-select', update: 'dml-syntax#update', delete: 'dml-syntax#delete',
    copy: 'copy-syntax', copyto: 'copy-syntax#copy-to', dml: 'dml-syntax', ddl: 'ddl-syntax',
    createtable: 'ddl-syntax#create-table', altertable: 'ddl-syntax#alter-table',
    droptable: 'ddl-syntax#drop-table', createindex: 'ddl-syntax#create-index',
    dropindex: 'ddl-syntax#drop-index', truncatetable: 'ddl-syntax#truncate-table',
    autoincrement: 'auto-increment-syntax', pivot: 'pivot-syntax', rollup: 'rollup-syntax', sampleby: 'sample-fill-syntax',
    cte: 'cte-syntax', seriesby: 'series-syntax', over: 'window-function-over-syntax'
  };
  for (const [key, route] of Object.entries(syntax)) direct.set(key, 'sql/syntax/'+route);
  for (const key of ['asof','lt','nearest','window','horizon','splice','interpolate']) {
    direct.set(key+'join', 'query/joins/'+key);
    if (!direct.has(key)) direct.set(key, 'query/joins/'+key);
  }
  for (const format of ['csv','tsv','jsonl','parquet','hdf5','npy','npz','mcap','lerobot']) {
    direct.set(format, 'files/read/formats/'+format);
  }
  let index, loading;
  async function openSearch() {
    showMenu(false);
    if (!dialog.open) dialog.showModal();
    input.focus();
    input.select();
    if (!index) {
      status.textContent = manualStrings.loading;
      try {
        loading ||= fetch(document.body.dataset.search).then(response => {
          if (!response.ok) throw new Error(response.status);
          return response.json();
        });
        index = (await loading).map(row => ({
          ...row, name:clean(row.title), terms:clean(row.path + row.h), body:clean(row.text),
          lookup:new Map((row.lookup || []).map(name => [clean(name),name]))
        }));
      } catch (_) {
        loading = undefined;
        status.textContent = manualStrings.loadError;
        return;
      }
    }
    search();
  }
  function search() {
    if (!index) return;
    const q = clean(input.value.trim());
    const words = input.value.split(/\s+/).map(clean).filter(Boolean);
    const [path, hash] = (direct.get(q) || '').split('#');
    const error = /^(?:err)?(\d{3,5})$/.exec(q);
    const isState = /^[0-9a-z]{5}$/.test(q) && /[0-9]/.test(q);
    const errorPage = base+'reference/error-codes/';
    const statePage = base+'reference/sqlstate/';
    const ranked = [];
    for (const item of index) {
      let score = 0;
      let anchor = '';
      if (!q) {
        const order = ['getting-started/quick-start', 'ingestion/validate-load', 'query/joins', 'sql/functions', 'troubleshooting'];
        const pos = order.findIndex(v => item.url === base+v+'/');
        if (pos >= 0) score = 50-pos;
      } else if (path && item.url === base+path+'/') {
        score = 1000;
        if (hash) anchor = '#'+hash;
      } else if (item.name === q) score = 850;
      else if (item.url === statePage && isState && item.lookup.has(q)) {
        score = 820;
        anchor = '?find=' + encodeURIComponent(item.lookup.get(q));
      } else if (error && !path && item.url === errorPage) {
        score = 700;
        anchor = '?find=ERR-' + error[1].padStart(5,'0');
      } else if (item.lookup.has(q)) {
        score = item.url === statePage ? 570 : item.url === base+'reference/system-catalog/virtual-table-full/' ? 650 : 620;
        anchor = '?find=' + encodeURIComponent(item.lookup.get(q));
      }
      else if (item.name.startsWith(q)) score = 400;
      else if (item.name.includes(q)) score = 300;
      else if (item.terms.includes(q)) score = 160;
      else if (item.body.includes(q)) score = 100;
      else if (words.length > 1 && words.every(w => item.terms.includes(w) || item.body.includes(w) || item.name.includes(w))) score = 60;
      if (score) ranked.push({item,score,anchor});
    }
    ranked.sort((a,b)=>b.score-a.score || a.item.title.length-b.item.title.length);
    status.textContent = !q ? manualStrings.frequent : ranked.length ? manualStrings.searchCount.replace('{0}', ranked.length) : manualStrings.none;
    results.replaceChildren();
    ranked.slice(0,24).forEach(({item,anchor}) => {
      const a = document.createElement('a');
      a.href = item.url + anchor;
      const key = anchor.startsWith('?find=') ? decodeURIComponent(anchor.slice(6)) : '';
      a.append(elem('small', item.path || 'DBMS'), elem('b',key ? key+' · '+item.title : item.title), elem('span', item.summary));
      a.onclick = () => dialog.close();
      results.append(a);
    });
    results.scrollTop = 0;
  }
  $$('[data-find]').forEach(b => b.addEventListener('click', openSearch));
  input.addEventListener('input', search);
  dialog.addEventListener('click',e=>{
    if (e.target !== dialog) return;
    const b = dialog.getBoundingClientRect();
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) dialog.close();
  });
  document.addEventListener('keydown', e => {
    if (e.isComposing || e.keyCode === 229) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openSearch();
    }
    if (e.key === 'Escape') {
      if (dialog.open) { e.preventDefault(); dialog.close(); }
      showMenu(false);
      return;
    }
    if (!dialog.open) return;
    if (e.key === 'Enter' && document.activeElement === input) { e.preventDefault(); $('#results a')?.click(); }
    if (['ArrowUp','ArrowDown'].includes(e.key)) {
      e.preventDefault();
      const links = $$('a', results);
      const pos = links.indexOf(document.activeElement);
      const next = e.key === 'ArrowDown' ? links[pos+1] : pos < 0 ? links.at(-1) : links[pos-1];
      (next || input).focus();
    }
  });
})();

document.querySelectorAll('[data-expand-rail]').forEach(button => {
  const figure = button.closest('figure');
  const viewport = figure.querySelector('.syntax-viewport');
  const hint = figure.querySelector('.rail-hint');
  const refresh = () => {
    hint.hidden = viewport.scrollWidth <= viewport.clientWidth + 1;
    if (!hint.hidden && button.getAttribute('aria-pressed') === 'false') hint.hidden = true;
  };
  button.addEventListener('click', () => {
    const enlarge = button.getAttribute('aria-pressed') === 'false';
    figure.classList.toggle('is-expanded', enlarge);
    for (const svg of viewport.querySelectorAll('svg')) {
      svg.style.width = enlarge ? svg.viewBox.baseVal.width * 1.4 + 'px' : '';
    }
    if (!enlarge) viewport.scrollLeft = 0;
    button.setAttribute('aria-pressed', String(enlarge));
    button.textContent = enlarge ? manualStrings.reset : manualStrings.larger;
    refresh();
  });
  new ResizeObserver(refresh).observe(viewport);
});

document.querySelectorAll('[data-filter]').forEach(filter => {
  const input = filter.querySelector('input');
  const list = filter.querySelector('ul');
  const status = filter.querySelector('[role=status]');
  const items = [...list.children];
  function update(){
    const q = input.value.trim().toLowerCase();
    list.hidden = q === '';
    let count = 0;
    items.forEach(item => {
      item.hidden = !item.textContent.toLowerCase().includes(q);
      if(!item.hidden) count++;
    });
    status.textContent = q ? manualStrings.matches.replace('{0}',count) : manualStrings.total.replace('{0}',items.length);
  }
  input.addEventListener('input', update);
  update();
});

document.querySelectorAll('[data-lookup]').forEach(widget => {
  const normalize = s => s.normalize('NFKC').toLowerCase().replace(/[\s_.$-]/g,'');
  const q = widget.querySelector('input');
  const list = widget.querySelector('ul');
  const status = widget.querySelector('[role=status]');
  const items = [];
  let latest = '', section = '';
  function entry(type,node,label,summary) {
    if (!label) return;
    items.push({node,type,label,summary,match:normalize(label),body:normalize(summary)});
  }
  document.querySelectorAll('.prose h2,.prose h3,.prose h4,.prose tbody tr').forEach(el => {
    if (el.closest('.lookup')) return;
    if (el.tagName.startsWith('H')) {
      if(el.tagName==='H2')section=el.textContent.trim();
      latest=el.textContent.trim();
      entry(manualStrings.heading,el,latest,section===latest?'':section);
    } else {
      const cells=Array.from(el.cells,c=>c.textContent.trim());
      entry(manualStrings.entry,el,cells[0],latest+' · '+cells.slice(1).join(' / '));
    }
  });
  const show = () => {
    let key = normalize(q.value);
    list.replaceChildren();
    if(!key){status.textContent=manualStrings.hint;return;}
    if((/^err\d{3,5}$/.test(key) || /^\d{3,4}$/.test(key)) && location.pathname.match(/\/(error-codes|sqlstate)\//)){
      key='err'+key.replace(/^err/,'').padStart(5,'0');
    }
    const found=items.filter(e=>e.match.includes(key)||e.body.includes(key));
    const score=e=>e.match===key?3:e.match.startsWith(key)?2:e.match.includes(key)?1:0;
    found.sort((a,b)=>score(b)-score(a));
    status.textContent = found.length ? manualStrings.found.replace('{0}',found.length) : manualStrings.notFound;
    for (const x of found.slice(0,40)) {
      const li=document.createElement('li'), button=document.createElement('button');
      const name=document.createElement('b'),summary=document.createElement('span');
      name.textContent=x.label;summary.textContent=x.summary.slice(0,145);
      button.append(name,summary);
      button.addEventListener('click',()=>{
        for(let p=x.node.parentElement;p;p=p.parentElement) if(p.tagName==='DETAILS')p.open=true;
        x.node.scrollIntoView({block:'center',inline:'nearest'});
        x.node.setAttribute('tabindex','-1');
        x.node.focus({preventScroll:true});
        x.node.classList.add('found-row');
        window.setTimeout(()=>x.node.classList.remove('found-row'),3200);
      });
      li.append(button);
      list.append(li);
    }
  };
  q.addEventListener('input',show);
  q.addEventListener('keydown', e => {
    if (!e.isComposing && (e.key === 'Enter' || e.key === 'ArrowDown') && list.firstChild) {
      e.preventDefault();
      const first = list.querySelector('button');
      if (e.key === 'Enter') first.click();
      else first.focus();
    }
  });
  q.value=new URLSearchParams(location.search).get('find')||'';
  show();
});
