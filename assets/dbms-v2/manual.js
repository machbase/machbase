(() => {
  'use strict';
  const $ = (s, parent = document) => parent.querySelector(s);
  const $$ = (s, parent = document) => [...parent.querySelectorAll(s)];
  const menu = $('#v2-nav');
  const toggle = $('.menu-btn');
  const dialog = $('#finder');
  const input = $('#find-input');
  const results = $('#results');
  const status = $('#v2-finder-status');
  const base = '/kr/dbms-v2/';
  const clean = text => text.toLowerCase().normalize('NFC').replace(/[\s_.$·()/:\-]+/g, '');
  const elem = (tag, text) => Object.assign(document.createElement(tag), {textContent: text});
  const showMenu = open => {
    document.body.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? '목차 닫기' : '목차 열기');
    $('.veil').hidden = !open;
  };
  toggle.addEventListener('click', () => showMenu(!document.body.classList.contains('menu-open')));
  $('.veil').addEventListener('click', () => showMenu(false));
  $('.theme').addEventListener('click', () => {
    const root = document.documentElement;
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('dbms-v2-theme', root.dataset.theme); } catch (_) {}
  });
  $('[data-top]')?.addEventListener('click', () => window.scrollTo(0, 0));

  let current = $$('a', menu).find(a => a.pathname === location.pathname);
  if (!current && location.pathname.startsWith(base + 'sql/functions/')) {
    // Function pages share a compact index. Add only the open entry to the tree.
    const ref = $$('a',menu).find(a => a.pathname === base + 'sql/functions/');
    if (ref) {
      const item = elem('li','');
      current = elem('a',$('main h1').textContent);
      current.href = location.pathname;
      item.append(current);
      ref.parentElement.after(item);
    }
  }
  if (current) {
    current.setAttribute('aria-current', 'page');
    for (let p = current.parentElement; p && p !== menu; p = p.parentElement) {
      if (p.tagName === 'DETAILS') p.open = true;
    }
    menu.scrollTop = Math.max(0, current.getBoundingClientRect().top - innerHeight * .48);
  }

  // Keep deep links useful for long catalog entries and folded examples.
  function reveal(hash) {
    if (!hash) return;
    let id;
    try { id = decodeURIComponent(hash.slice(1)); } catch (_) { return; }
    const target = document.getElementById(id);
    if (!target) return;
    for (let p = target.parentElement; p; p = p.parentElement) {
      if (p.tagName === 'DETAILS') p.open = true;
    }
    target.scrollIntoView({block: 'start'});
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
        copy.textContent = '복사 완료';
      } catch (_) {
        // A preview opened over plain HTTP may not expose the Clipboard API.
        const field = document.createElement('textarea');
        field.value = text;
        field.readOnly = true;
        field.className = 'copy-buffer';
        document.body.append(field);
        field.select();
        try {
          copy.textContent = document.execCommand('copy') ? '복사 완료' : '직접 선택해 복사';
        } catch (_) {
          copy.textContent = '직접 선택해 복사';
        }
        field.remove();
        copy.focus({preventScroll:true});
      }
      setTimeout(() => copy.textContent = label, 2000);
    });
    return copy;
  }
  $$('.prose .hextra-code-block').forEach(block => {
    const code = $('pre code',block);
    if (!code) return;
    const tools = document.createElement('div');
    tools.className = 'code-tools';
    const lang = code.dataset.lang || code.className.match(/language-(\w+)/)?.[1] || '';
    const record = lang === 'sql' && /^Mach> +/m.test(code.textContent);
    const sql = record ? promptSQL(code.textContent) : '';
    const caption = lang === 'sql' && !code.textContent.includes(';') ? 'SQL 형식' : lang.toUpperCase();
    tools.append(elem('span',record ? '실행 기록' : caption));
    const buttons = elem('div','');
    if (sql) buttons.append(copyButton(sql,'SQL만 복사'));
    buttons.append(copyButton(code.textContent,record ? '기록 복사' : '복사'));
    tools.append(buttons);
    block.prepend(tools);
    $('.hextra-code-copy-btn-container',block)?.remove();
  });
  $$('.prose > div[class*="hx:rounded-lg"][class*="hx:border"]').forEach(a => a.classList.add('hextra-callout'));
  const toc = $$('.toc-inner a[href^="#"]').map(a => [a, document.getElementById(decodeURIComponent(a.hash.slice(1)))]).filter(t => t[1]);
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
  const topics = [
    ['보간|누락값|interpolation|interpolate join', 'query/joins/interpolate'],
    ['최신값|마지막값|최신데이터|latest on', 'query/latest'],
    ['CSV 적재|CSV 입력|파일 적재|파일 입력|COPY FROM FILE|COPY FROM','sql/syntax/copy-syntax#copy-from'],
    ['불량 데이터|적재 검사|오류 행|사전 검증|VALIDATE COPY|적재 전 검증','ingestion/validate-load'],
    ['오류 데이터|삽입 오류|오류 행 조회|V$INSERT_ERRORS|V$INSERT_RESULT|V$INSERT_ERROR_SUMMARY','reference/system-catalog/virtual-table-full#insert-errors'],
    ['용량 초과|조회 차단|3038|ERR-03038|라이선스 위반|storage exceeds','troubleshooting/express-3038'],
    ['라이선스|Express|EXPRESS-UP','operations/license'],
    ['2391|ERR-02391|동률 오류|E_TIE_CONFLICT','troubleshooting/tie-conflict'],
    ['2393|ERR-02393|조인 순서|미래 테이블','reference/error-codes#join-future'],
    ['2101|ERR-02101|조인 조건','sql/syntax/select-syntax#inner-join-errors'],
    ['정지 경보|PRESS-07|늦게 도착한 값|모터 정지','getting-started/press-incident'],
    ['원격 조회|원격 파일|읽기 범위|remote_range|Range 요청|ETag','files/read/remote-read/ranges'],
    ['배열 복원|배열 내보내기|배열 길이 비교','files/export/types#numpy-fields'],
    ['실습|일반 예제|cookbook|쿡북|활용 사례','cookbook'],
    ['구문도|문법도|BNF|EBNF|다이어그램','sql/grammar'],
    ['호환성|업그레이드|마이그레이션','whats-new/upgrade'],
    ['에지|엣지|산업용 데이터 플랫폼|산업 데이터','getting-started/edge-platform'],
    ['SQLSTATE','reference/sqlstate'],
    ['2392|ERR-02392|재귀 오류','reference/error-codes#recursive-input'],
    ['이전값|직전값|변화량|lag|lead','sql/syntax/window-function-over-syntax#window-expressions'],
    ['차트 축소|다운샘플링|차트 데이터 축소|샘플링|subsample','query/subsample'],
    ['계층 조회|계층형 쿼리|조직도|재귀|with recursive','sql/syntax/cte-syntax'],
    ['배열|array','sql/types/array'],
    ['python|파이썬','connect/python'],
    ['백업|복원|복구|backup|restore','operations/admin/backup-restore-mount'],
    ['설치|서버 설치','operations/install'],
    ['시간대|timezone|시간 차이','query/time-zones'],
    ['입력|데이터 입력|쓰기','ingestion'],
    ['직접 조회|파일 조회|dfq|read','files/read'],
    ['반출|파일 저장|dfe|copy to file','files/export'],
    ['테이블 선택|설계|스키마','schema-design'],
    ['9.0|신기능|새로운 기능','whats-new'],
    ['벡터 검색|의미 검색|hybrid|하이브리드','ai-search'],
    ['접속 오류|접속 실패|서버 오류','troubleshooting/server-connection'],
    ['NULL|빈값|빈 문자열','files/read/formats/csv#empty-load'],
    ['빠른 시작|quick start','getting-started/quick-start']
  ];
  const direct = new Map(topics.flatMap(([terms, path]) => terms.split('|').map(term => [clean(term), path])));
  let index, loading;
  async function openSearch() {
    showMenu(false);
    if (!dialog.open) dialog.showModal();
    input.focus();
    input.select();
    if (!index) {
      status.textContent = 'v2 문서를 불러오는 중…';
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
        status.textContent = '검색 목록을 불러오지 못했습니다. 메뉴에서 문서를 선택하거나 잠시 후 다시 시도하세요.';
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
    status.textContent = !q ? '자주 찾는 문서' : ranked.length ? '관련 문서 '+ranked.length+'개' : '결과가 없습니다. SQL 키워드나 다른 표현을 입력해 보세요.';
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
    button.textContent = enlarge ? '원래 크기' : '확대';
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
    status.textContent = q ? count+'개 일치' : '전체 '+items.length+'개';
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
      entry('제목',el,latest,section===latest?'':section);
    } else {
      const cells=Array.from(el.cells,c=>c.textContent.trim());
      entry('항목',el,cells[0],latest+' · '+cells.slice(1).join(' / '));
    }
  });
  const show = () => {
    let key = normalize(q.value);
    list.replaceChildren();
    if(!key){status.textContent='첫 열, 설명 또는 소제목으로 찾기';return;}
    if((/^err\d{3,5}$/.test(key) || /^\d{3,4}$/.test(key)) && location.pathname.match(/\/(error-codes|sqlstate)\//)){
      key='err'+key.replace(/^err/,'').padStart(5,'0');
    }
    const found=items.filter(e=>e.match.includes(key)||e.body.includes(key));
    const score=e=>e.match===key?3:e.match.startsWith(key)?2:e.match.includes(key)?1:0;
    found.sort((a,b)=>score(b)-score(a));
    status.textContent = found.length ? '일치 '+found.length+'개 · 항목 선택 시 본문으로 이동' : '일치하는 항목이 없습니다.';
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
