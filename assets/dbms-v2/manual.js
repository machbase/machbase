(() => {
  'use strict';
  const $ = (s, parent = document) => parent.querySelector(s);
  const $$ = (s, parent = document) => [...parent.querySelectorAll(s)];
  const menu = $('#v2-nav');
  const toggle = $('.menu-btn');
  const dialog = $('#finder');
  const input = $('#find-input');
  const results = $('#results');
  const status = $('#search-status');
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

  const current = $$('a', menu).find(a => a.pathname === location.pathname);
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
  $$('.prose .hextra-code-block').forEach(block => {
    const code = $('pre code', block);
    if (!code) return;
    const tools = document.createElement('div');
    tools.className = 'code-tools';
    const lang = code.dataset.lang || code.className.match(/language-(\w+)/)?.[1] || '';
    tools.append(elem('span', lang === 'text' ? 'TEXT' : lang.toUpperCase()));
    const copy = elem('button', '복사');
    copy.type = 'button';
    copy.setAttribute('aria-live', 'polite');
    copy.addEventListener('click', async () => {
      try {
        if (!navigator.clipboard) throw new Error();
        await navigator.clipboard.writeText(code.textContent);
        copy.textContent = '복사 완료';
      } catch (_) {
        const range = document.createRange();
        range.selectNodeContents(code);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        copy.textContent = document.execCommand('copy') ? '복사 완료' : '선택됨 · 직접 복사';
      }
      setTimeout(() => copy.textContent = '복사', 2000);
    });
    tools.append(copy);
    block.prepend(tools);
    $('.hextra-code-copy-btn-container', block)?.remove();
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
    ['2392|ERR-02392|재귀 오류','reference/error-codes#recursive-input'],
    ['이전값|직전값|변화량|lag|lead','sql/syntax/window-function-over-syntax#window-expressions'],
    ['차트 축소|다운샘플링|차트 데이터 축소|샘플링|subsample','query/subsample'],
    ['계층 조회|계층형 쿼리|조직도|재귀|with recursive','sql/syntax/cte-syntax'],
    ['배열|array','sql/types/array'],
    ['python|파이썬','connect/python'],
    ['백업|복원|복구|backup|restore','operations/admin/backup-restore-mount'],
    ['docker|설치|서버 설치','operations/install'],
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
        index = (await loading).map(row => ({...row, name:clean(row.title), terms:clean(row.path + row.h), body:clean(row.text)}));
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
    const error = /^(?:err)?(\d{4,5})$/.exec(q);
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
      } else if (error && !path && item.url === base+'reference/error-codes/') {
        score = 700;
      } else if (item.name === q) score = 600;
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
      a.append(elem('small', item.path || 'DBMS'), elem('b', item.title), elem('span', item.summary));
      a.onclick = () => dialog.close();
      results.append(a);
    });
    results.scrollTop = 0;
  }
  $$('[data-find]').forEach(b => b.addEventListener('click', openSearch));
  input.addEventListener('input', search);
  document.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openSearch();
    }
    if (e.key === 'Escape') showMenu(false);
    if (!dialog.open) return;
    if (e.key === 'Enter' && document.activeElement === input) $('#results a')?.click();
    if (['ArrowUp','ArrowDown'].includes(e.key)) {
      e.preventDefault();
      const links = $$('a', results);
      const pos = links.indexOf(document.activeElement);
      const next = e.key === 'ArrowDown' ? links[pos+1] : links[pos-1];
      (next || input).focus();
    }
  });
})();

document.querySelectorAll('[data-expand-rail]').forEach(button => {
  const svg = button.closest('figure').querySelector('svg');
  const size = svg.viewBox.baseVal;
  button.addEventListener('click', () => {
    const enlarge = button.getAttribute('aria-pressed') === 'false';
    svg.style.width = size.width * (enlarge ? 1.4 : 1) + 'px';
    svg.style.height = size.height * (enlarge ? 1.4 : 1) + 'px';
    button.setAttribute('aria-pressed', String(enlarge));
    button.textContent = enlarge ? '원래 크기' : '확대';
  });
});
