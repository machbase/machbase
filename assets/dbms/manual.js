(() => {
  'use strict';
  const { elem, clean, base, dialog, input, results, status, showMenu, bindSearch } = manualUI;
  const topics = Object.entries(manualStrings.topics).map(([path, terms])=>[terms,path]);
  const direct = new Map(topics.flatMap(([terms, path]) => terms.split('|').map(term => [clean(term), path])));
  // SQL commands share stable destinations across all three languages.
  const syntax = {
    select: 'select-syntax', join: 'select-syntax#join', duration: 'select-syntax#duration',
    orderby: 'select-syntax#order-by', groupby: 'select-syntax#group-by--having',
    insert: 'dml-syntax#insert-into', insertinto: 'dml-syntax#insert-into',
    insertselect: 'dml-syntax#insert-select', update: 'dml-syntax#update', delete: 'dml-syntax#delete',
    copy: 'copy-syntax', copyto: 'copy-syntax#copy-to', dml: 'dml-syntax', ddl: 'ddl-syntax',
    createstage: 'stage-syntax#create', alterstage: 'stage-syntax#alter', dropstage: 'stage-syntax#drop',
    showstages: 'stage-syntax#show', descstage: 'stage-syntax#desc', liststage: 'stage-syntax#list',
    grantonstage: 'stage-syntax#grant', revokeonstage: 'stage-syntax#revoke',
    includingstages: 'backup-restore-mount-syntax#restore',
    createtable: 'ddl-syntax#create-table', altertable: 'ddl-syntax#alter-table',
    droptable: 'ddl-syntax#drop-table', createindex: 'ddl-syntax#create-index',
    dropindex: 'ddl-syntax#drop-index', truncatetable: 'ddl-syntax#truncate-table',
    autoincrement: 'auto-increment-syntax', pivot: 'pivot-syntax', rollup: 'rollup-syntax', sampleby: 'sample-fill-syntax',
    cte: 'cte-syntax', seriesby: 'series-syntax', over: 'window-function-over-syntax'
  };
  for (const [key, route] of Object.entries(syntax)) direct.set(key, 'sql/syntax/'+route);
  direct.set('msysstages', 'reference/system-catalog/meta#stages');
  direct.set('msysstagegrants', 'reference/system-catalog/meta#stage-grants');
  direct.set('stagechanged', 'files/stage/operations#errors');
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
  bindSearch(openSearch, search);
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
