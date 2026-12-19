const manualUI = (() => {
  'use strict';
  const $ = (s, parent = document) => parent.querySelector(s);
  const $$ = (s, parent = document) => [...parent.querySelectorAll(s)];
  const menu = $('.manual-nav');
  const toggle = $('.menu-btn');
  const dialog = $('#finder');
  const input = $('#find-input');
  const results = $('#results');
  const status = $('.finder-status');
  const base = document.body.dataset.base;
  const clean = text => text.toLowerCase().normalize('NFKC').replace(/[\s_.$·()/:\-]+/g, '');
  const elem = (tag, text) => Object.assign(document.createElement(tag), {textContent: text});
  if (/iPad|iPhone|Macintosh/.test(navigator.userAgent)) {
    for (const key of $$('[data-find] kbd')) key.textContent = '⌘ K';
  }
  const languages = $('.language-picker');
  const tree = $('.manual-tree');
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
        if (link.dataset.anchors) {
          // Neo can have three different section names in three languages.
          const translated = JSON.parse(link.dataset.anchors);
          target = translated[id] || id;
        } else if (fromKorean && !toKorean) {
          target = aliases[id] || id;
        } else if (!fromKorean && toKorean) {
          target = Object.keys(aliases).find(k=>aliases[k]===id) || id;
        }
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
    root.classList.toggle('dark', root.dataset.theme === 'dark');
    try { localStorage.setItem('color-theme', root.dataset.theme); } catch (_) {}
  });
  $('[data-top]')?.addEventListener('click', () => window.scrollTo(0, 0));

  let current = $$('a', tree).find(a => a.pathname === location.pathname);
  const detailParent = document.body.dataset.detailParent;
  if (!current && detailParent && location.pathname.startsWith(base + detailParent)) {
    // Only add the active entry of a chart gallery or function index.
    const ref = $$('a',tree).find(a => a.pathname === base + detailParent);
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
      if (p.matches('[role="tabpanel"][aria-hidden="true"]')) {
        document.getElementById(p.getAttribute('aria-labelledby'))?.click();
      }
      if (p.tagName === 'DETAILS') p.open = true;
    }
    const mobileToc = $('.mobile-toc');
    if (mobileToc) mobileToc.open = false;
    section(target).scrollIntoView({block: 'start'});
  }
  $$('.prose table:not(.lntable)').forEach(table => {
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
  async function copyText(text, button) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Plain HTTP previews may not expose the Clipboard API.
      const field = document.createElement('textarea');
      field.value = text;
      field.readOnly = true;
      field.className = 'copy-buffer';
      document.body.append(field);
      field.select();
      try {
        if (!document.execCommand('copy')) throw new Error('Copy failed');
      } finally {
        field.remove();
        button.focus({preventScroll:true});
      }
    }
  }
  function copyButton(text, label) {
    const copy = elem('button', label);
    copy.type = 'button';
    copy.setAttribute('aria-live','polite');
    copy.addEventListener('click', async () => {
      try {
        await copyText(text,copy);
        copy.textContent = manualStrings.copied;
      } catch {
        copy.textContent = manualStrings.select;
      }
      setTimeout(() => copy.textContent = label, 2000);
    });
    return copy;
  }
  function decorateCode(block) {
    if (!block || $('.code-tools',block)) return;
    // In a numbered Chroma block the first column only contains line numbers.
    const code = $('.lntable td:last-child pre code',block) || $('pre code',block);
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
  $$('.prose div[class*="hx:rounded-lg"][class*="hx:border"]:not(.hextra-card)').forEach(a => a.classList.add('hextra-callout'));
  const toc = $$('.toc-inner a[href^="#"]').map(a => [a, section(document.getElementById(decodeURIComponent(a.hash.slice(1))))]).filter(t => t[1]);
  let active;
  function updateToc() {
    const target = toc.filter(([,n]) => n.getClientRects().length && n.getBoundingClientRect().top <= 120).at(-1)?.[0];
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
  function bindSearch(openSearch, search) {
    $$('[data-find]').forEach(b => b.addEventListener('click', openSearch));
    input.addEventListener('input', e => { if (!e.isComposing) search(); });
    input.addEventListener('compositionend', search);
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
        if (document.body.classList.contains('menu-open')) toggle.focus();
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
  }
  return { $, $$, elem, clean, base, dialog, input, results, status, showMenu, copyText, bindSearch };
})();
