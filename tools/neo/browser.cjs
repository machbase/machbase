/* Run after building the site. Use --all for all pages, --widths for all breakpoints. */
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const origin = new URL(process.argv[2] || 'http://localhost:12345').origin;
assert(['127.0.0.1','localhost'].includes(new URL(origin).hostname));
const locales = {kr:['ko-KR','/kr/'],en:['en-US','/'],ja:['ja-JP','/ja/']};
const sizes = process.argv.includes('--widths') ? [320,390,768,1024,1440] : [390,1440];
const all = process.argv.includes('--all');
const problems = [];
let checkedTabs=0, checkedDiagrams=0;

async function open(browser, lang, width, options = {}) {
  const page = await browser.newPage({locale:locales[lang][0],viewport:{width,height:900},
    colorScheme:[390,768].includes(width)?'dark':'light',...options});
  page.setDefaultTimeout(16000);
  page.on('pageerror', e => problems.push([page.url(),e.message]));
  page.on('response', r => {
    if(r.url().startsWith(origin+'/') && r.status()>=400) problems.push([r.url(),r.status()]);
  });
  await page.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
  return page;
}

async function inspect(browser,lang,urls,width) {
  const page = await open(browser,lang,width);
  try {
    for (const url of urls) {
      const res = await page.goto(origin+url,{waitUntil:'load'});
      assert.equal(res.status(),200,url);
      if (width===390) {
        const info=await page.evaluate(async () => {
          let tabs=0;
          const mermaids=document.querySelectorAll('pre.mermaid');
          for (const group of document.querySelectorAll('article [role=tablist]')) {
            const controls=[...group.querySelectorAll('[role=tab]')];
            const prev=controls.find(c=>c.getAttribute('aria-selected')==='true');
            for(const control of controls){
              control.click();
              const panel=document.getElementById(control.getAttribute('aria-controls'));
              if(control.getAttribute('aria-selected')!=='true' || panel?.getAttribute('aria-hidden')!=='false'
                 || getComputedStyle(panel).display==='none')throw new Error(location.pathname+' tab '+control.textContent);
              tabs++;
            }
            prev?.click();
          }
          return {tabs, diagrams:mermaids.length};
        });
        checkedTabs+=info.tabs;
        if(info.diagrams){
          await page.waitForFunction(count=>document.querySelectorAll('pre.mermaid svg').length===count,info.diagrams);
          checkedDiagrams+=info.diagrams;
        }
      }
      const bad = await page.evaluate(() => {
        const issues=[], list = selector=>[...document.querySelectorAll(selector)];
        if (document.body.scrollWidth > innerWidth + 1) issues.push(['body overflow',document.body.scrollWidth]);
        if (list('main h1').length!==1) issues.push('expected one title');
        const active=list('#neo-tree a[aria-current="page"]');
        if(active.length!==1 || active[0].pathname!==location.pathname) issues.push('current page');
        if(list('.language-picker a[hreflang]').length!==3) issues.push('language links');
        if(innerWidth>=768){
          const menu=list('.products a');
          if(menu.length!==6 || menu.some(a=>!a.offsetWidth || a.getBoundingClientRect().bottom>66))
            issues.push('product bar');
          if(innerWidth>1000 && document.querySelector('.language-picker').getBoundingClientRect().bottom<innerHeight-3)
            issues.push('language selector');
        }
        for(const title of list('.showcase-card strong')){
          if(title.clientWidth<160 || title.scrollWidth>title.clientWidth+1) issues.push('showcase title clipped');
        }
        for(const el of list('main,.hero,.prose .hextra-code-block,.table-wrap,.hextra-tabs-panel,.prose img,.prose iframe, .nav-cards a')){
          const r=el.getBoundingClientRect();
          if(!r.width)continue;
          if(r.left < -2 || r.right>innerWidth+2)issues.push(['outside viewport',el.tagName,el.className.slice(0,38),r.right]);
          if(el.nodeName==='IMG' && el.src.startsWith(location.origin+'/') && el.complete && !el.naturalWidth)
            issues.push(['image',el.src]);
        }
        for (const tabs of list('article [role=tablist]')){
          const chosen=tabs.querySelectorAll('button[aria-selected=true]');
          if(chosen.length!==1 || document.getElementById(chosen[0].getAttribute('aria-controls'))?.getAttribute('aria-hidden')!=='false') issues.push('tabs');
        }
        for(const e of list('article .hextra-code-block')){
          if(e.querySelector('pre code') && !e.querySelector('.code-tools button')) issues.push('missing copy button');
        }
        return issues.slice(0,5);
      });
      if(bad.length)problems.push([url,width,bad]);
    }
  } finally { await page.close(); }
}

async function actions(browser,lang) {
  const prefix=locales[lang][1], root=origin+prefix+'neo/';
  const p=await open(browser,lang,1440,{permissions:['clipboard-read','clipboard-write']});
  const loads=[];
  p.on('request', req=>{ if(req.url().includes('search') && req.url().endsWith('.json'))loads.push(req.url()); });
  const go=path=>p.goto(root+path,{waitUntil:'load'});
  try {
    await go('');
    assert(await p.locator('.hero h1').isVisible());
    assert.deepEqual(await p.locator('.nav-cards a').evaluateAll(a=>a.map(el=>el.pathname)),
      ['getting-started','ingestion','processing','analysis','visualization','applications'].map(path=>prefix+'neo/'+path+'/'));
    assert.equal(await p.locator('.shortcuts a[href$="/getting-started/webui/"]').count(),1);
    const version=(await p.locator('#neo-tree .nav-title span').innerText()).trim();
    assert.match(version,/^\d+\.\d+$/);
    assert((await p.locator('.hero .overline').innerText()).endsWith(version));
    assert.equal(await p.locator('#neo-tree .neo-chapters>.top-item').count(),13);
    assert.equal(await p.locator('.hero .actions a').first().getAttribute('href'),'#sectors');
    assert.equal(await p.locator('.hero .actions a').last().getAttribute('href'),prefix+'neo/getting-started/');
    assert.equal(await p.locator('.products a').count(),6);
    assert.equal(await p.locator('.products a[aria-current]').getAttribute('href'),prefix+'neo/');
    for (const selector of ['.shortcuts .sql-reference', '#neo-tree .sql-reference']) {
      assert.equal(await p.locator(selector).getAttribute('href'),prefix+'dbms/sql/');
      if(selector.startsWith('#neo-tree')) {
        await p.locator('.neo-chapters > li:nth-child(5) > details > summary').click();
      }
      await p.locator(selector).click();
      await p.waitForURL(origin+prefix+'dbms/sql/');
      assert.equal((await p.locator('#dbms-tree .nav-title span').innerText()).trim(),version);
      await go('');
    }
    await p.keyboard.press('Control+k');
    const search=p.locator('#find-input');
    await p.locator('#results a').first().waitFor();
    const cases=[['PUMP_07','cookbook/pump/'],['pump-preview.dsh','getting-started/first-dashboard/'],
      ['cookbook','cookbook/'],['VWAP','cookbook/finance/'],['CPU','cookbook/it/'],
      ['manufacturing','cookbook/manufacturing/'],['kWh','cookbook/energy/'],
      ['GPS','cookbook/mobility/'],['torque','cookbook/robotics/'],['MQTT','api-mqtt/'],['HTTP','api-http/'],['/db/query','api-http/query/'],
      ['Named Args','getting-started/sql-editor/'],['--config-dir','operations/server-config/'],
      ['--http-idle-timeout','operations/command-line/'],['/web/api/files','api-http/ui-api/'],
      ['CHART()','tql/chart/'],['TQL','tql/'],['JSH','jsh/'],['SQL','getting-started/sql-editor/'],
      [{kr:'대시보드',en:'Dashboard',ja:'ダッシュボード'}[lang],'dashboard/']];
    for (const [q,expected] of cases) {
      await search.fill(q);
      const paths=await p.locator('#results a').evaluateAll(ns=>ns.map(n=>n.pathname));
      assert.equal(paths[0],prefix+'neo/'+expected,lang+' '+q);
      assert(paths.every(path=>path.startsWith(prefix+'neo/')));
    }
    // Both query and write describe data.columns. Verify the JSON write section specifically.
    for(const [q,anchor] of [['data.columns','api-http/write/#json'],['named.since','getting-started/sql-editor/#named-arg-types'],
                             ['named(','tql/src/#named'],['--config-dir','operations/server-config/#config-source']]){
      await search.fill(q);
      assert.equal(await p.locator('#results a[href="'+prefix+'neo/'+anchor+'"]').count(),1,lang+' '+q);
    }
    assert.deepEqual(loads,[root+'search.json']);
    await search.fill('V$INSERT_ERRORS');
    await p.locator('[data-scope=all]').click();
    assert.equal(await search.inputValue(),'V$INSERT_ERRORS');
    await p.locator('#results a[href*="/dbms/"]').first().waitFor();
    assert.deepEqual(loads,[root+'search.json',origin+'/'+lang+'.search-data.json']);
    await search.fill('SQL');
    assert.equal(await p.locator('#results a').first().getAttribute('href'),prefix+'dbms/sql/');
    await p.locator('[data-scope=neo]').click();
    assert.equal(await p.locator('#results a[href*="/dbms/"]').count(),0);
    await p.keyboard.press('Escape');
    assert(!await p.locator('#finder').isVisible());
    await p.locator('.theme').click();
    assert.equal(await p.locator('html').getAttribute('data-theme'),'dark');
    await go('sql/');
    await p.waitForURL(origin+prefix+'dbms/sql/');
    // Some Japanese editions shared explicit Korean heading IDs.
    const bookmarks=[
      [lang==='en'?'use-named-args':'named-args-사용','named-args'],
      [{kr:'named-args에-타입-지정하기',en:'specify-a-type-for-a-named-argument',ja:'名前付き引数の型を指定する'}[lang],'named-arg-types'],
      [lang==='en'?'modify-data':'데이터-수정','modify-data'],
      [lang==='en'?'sql-guide':'sql-가이드','dbms']
    ];
    for (const [oldId,id] of bookmarks) {
      await go('sql/?source=bookmark#'+encodeURIComponent(oldId));
      await p.waitForURL(root+'getting-started/sql-editor/?source=bookmark#'+id);
      assert.equal(await p.locator('main #'+id).count(),1);
    }
    await go('sql/remove-duplicate/');
    await p.waitForURL(origin+prefix+'dbms/tables/tag/operations-lifecycle/#'+encodeURIComponent(lang==='kr'?'자동-중복-제거':'automatic-deduplication'));
    await go('api-http/query/');
    assert.equal(await p.locator('html').getAttribute('data-theme'),'dark');
    const first=p.locator('article [role=tablist]').first();
    await first.getByRole('tab',{name:'Python'}).click();
    const sync=p.locator('[data-tab-group="HTTP,cURL,Python,Javascript,C#"] button[aria-selected=true]');
    assert((await sync.count())>=2);
    assert((await sync.allTextContents()).every(t=>t.trim()==='Python'));
    const python=p.locator('article [role=tabpanel]:visible').first();
    await python.locator('.code-tools button').first().click();
    assert((await p.evaluate(()=>navigator.clipboard.readText())).includes('import requests'));
    await first.getByRole('tab',{name:'HTTP',exact:true}).click();
    await p.locator('article [role=tabpanel]:visible .code-tools button').first().click();
    const http=await p.evaluate(()=>navigator.clipboard.readText());
    assert(http.startsWith('GET ') && !http.includes('\x60\x60\x60'));
    await p.locator('.on-page button[data-copy-page]').click();
    await p.waitForFunction(async()=> (await navigator.clipboard.readText()).startsWith('# '));
    const mdURL=await p.locator('link[type="text/markdown"]').getAttribute('href');
    const md=await p.request.get(origin+new URL(mdURL).pathname);
    assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),await md.text());
    await go('tql/');
    const block = p.locator('.hextra-code-block:visible').filter({has:p.locator('.lntable')}).first();
    await block.locator('.code-tools button').first().click();
    const code=await block.locator('.lntable td:last-child code').textContent();
    assert(code.trim() && code===await p.evaluate(()=>navigator.clipboard.readText()));
    await go('tql/group/');
    assert(await p.locator('article math').count()>0);
    await go('api-mqtt/');
    await p.locator('pre.mermaid svg').nth(3).waitFor();
    assert.equal(await p.locator('pre.mermaid svg').count(),4);
    await go('timer/');
    const img=p.locator('figure img').first();
    await img.scrollIntoViewIfNeeded();
    await p.locator('figure img.zoomable').first().click();
    const zoom = p.locator('#image-view[open] img');
    await zoom.waitFor({state:'visible'});
    assert.equal(await zoom.evaluate(n=>n.currentSrc),await img.evaluate(n=>n.currentSrc));
    await p.keyboard.press('Escape');
    for (const path of ['timer/','tql/chart/']) {
      await go(path);
      const broken=await p.locator('article img').evaluateAll(async imgs=>{
        const local=imgs.filter(im=>im.src.startsWith(location.origin+'/'));
        await Promise.all(local.map(im=>{im.loading='eager';return im.decode().catch(()=>{});}));
        return local.filter(im=>!im.naturalWidth).map(im=>im.src);
      });
      assert.deepEqual(broken,[]);
    }
    await go('tql/chart/line/basic_line/');
    assert.equal(await p.locator('#neo-tree a[aria-current=page]').getAttribute('href'),prefix+'neo/tql/chart/line/basic_line/');
    await go('showcases/');
    const cards=p.locator('article .showcase-card');
    const urls=await cards.evaluateAll(nodes=>nodes.map(a=>a.pathname));
    assert.equal(new Set(urls).size,20);
    assert(urls.every(url=>url.startsWith(prefix+'neo/showcases/')));
    const filters=p.locator('.showcase-filters button:visible');
    assert.equal(await filters.count(),8);
    for(const button of await filters.all()){
      await button.click();
      const topic=await button.getAttribute('data-topic');
      const count=Number(await button.locator('span').innerText());
      const visible=await p.locator('.showcase-card:visible').evaluateAll(ns=>ns.map(n=>n.dataset.sectors.split(" ")));
      assert.equal(visible.length,count);
      assert(visible.every(value=>topic==='all'||value.includes(topic)));
    }
    for(const legacy of ['equipment','operations','analytics']) {
      await go('showcases/?topic='+legacy);
      assert.equal(await p.locator('.showcase-card:visible').count(),
        await p.locator('.showcase-card[data-group="'+legacy+'"]').count());
      assert.equal(await p.locator('.showcase-card:visible:not([data-group="'+legacy+'"])').count(),0);
    }
    await p.reload();
    assert.equal(await p.locator('.showcase-filters [aria-pressed=true]').getAttribute('data-topic'),'analytics');
    assert(await p.locator('.language-picker a[data-lang]').evaluateAll(links=>
      links.every(link=>new URL(link.href).searchParams.get('topic')==='analytics')));
    await filters.first().click();
    assert.equal(await p.locator('.showcase-card:visible').count(),20);
    await cards.first().click();
    await p.waitForURL(origin+urls[0]);
    await go('releases/#latest-version-hahahugoshortcode196s0hbhb');
    await p.waitForURL(root+'releases/#latest-version');
    const packages=await p.locator('article a[href*="/neo-server/releases/download/"]').evaluateAll(links=>links.map(a=>a.pathname));
    const latest=(await p.locator('article #latest-version').locator('..').innerText()).match(/v\d+\.\d+\.\d+/)[0];
    assert(packages.some(path=>path.endsWith('/'+latest+'/machbase-neo-'+latest+'-linux-amd64.zip')));
    await go('releases/#whats-changed-hahahugoshortcode196s21hbhb');
    await p.waitForURL(root+'releases/#changes');
  } finally {await p.close();}
  console.log(lang,'search scopes, tabs, copy, math, diagrams, images and release links passed');
}

async function pump(browser,lang) {
  const prefix=locales[lang][1];
  for(const width of [320,1440]) {
    const p=await open(browser,lang,width);
    try {
      for(const slug of ['neo/getting-started/first-dashboard/','neo/cookbook/pump/','dbms/getting-started/pump/']) {
        await p.goto(origin+prefix+slug);
        const graph=p.locator('figure[data-pump][data-ready=true]');
        await graph.waitFor();
        const values=await graph.locator('[data-speed]').evaluateAll(a=>a.map(e=>Number(e.dataset.speed)));
        assert.deepEqual(values,[2.1,2.4,2.3,7.8,4.1,2.5,2.2,2.6]);
        const check=async(which,value)=>assert.equal(await graph.locator('[data-'+which+']').textContent(),value);
        await check('delta','+5.5');
        await check('mean','3.65');
        await graph.locator('[data-seconds="8"]').click();
        await check('mean','3.25');
        await graph.locator('[data-speed="4.1"]').click();
        await check('delta','-3.7');
        await graph.locator('[data-seconds="4"]').click();
        await check('mean','2.85');
        await check('max','4.1');
        await graph.locator('[data-speed]').first().click();
        await check('delta','—');
        assert(await graph.evaluate(e=>e.scrollWidth<=e.clientWidth+1 &&
          [...e.querySelectorAll('.pump-trace span')].every(n=>n.offsetHeight<32)));
      }
    } finally {await p.close();}
  }
  console.log(lang,'pump samples, intervals, deltas and peaks in Neo and DBMS');
}

async function switching(browser) {
  for(const width of [390,1440]){
    const p=await open(browser,'kr',width);
    try {
      await p.goto(origin+'/kr/neo/api-http/query/');
      await p.evaluate(()=>location.hash=document.querySelector('article h2 span[id]').id);
      for(const lang of ['en','ja','kr']){
        if(width<1000)await p.locator('.menu-btn').click();
        await p.locator('.language-picker summary').click();
        await p.locator('.language-picker a[data-lang='+lang+']').click();
        await p.waitForLoadState();
        assert.equal(new URL(p.url()).pathname,locales[lang][1]+'neo/api-http/query/');
        assert.equal(decodeURIComponent(new URL(p.url()).hash.slice(1)),await p.locator('article h2 span[id]').first().getAttribute('id'));
      }
    }finally{await p.close();}
  }
  const p=await open(browser,'ja',390,{javaScriptEnabled:false});
  try {
    await p.goto(origin+'/ja/neo/');
    await p.locator('.top .drawer-link').click();
    await p.locator('.language-picker summary').click();
    await p.locator('.language-picker a[data-lang=kr]').click();
    await p.waitForURL(origin+'/kr/neo/');
    assert.equal(await p.locator('[role=tabpanel]:visible').count(),3);
    await p.goto(origin+'/kr/neo/showcases/');
    assert.equal(await p.locator('.showcase-card:visible').count(),20);
    assert(!await p.locator('.showcase-filters').isVisible());
  }finally{await p.close();}
  console.log('Language switch at section links, mobile drawer and basic navigation without scripts passed');
}

(async()=>{
  const browser=await chromium.launch();
  try {
    if(!process.argv.includes('--layout-only')) await switching(browser);
    let total=0;
    for(const [lang,[,prefix]] of Object.entries(locales)){
      if(!process.argv.includes('--layout-only')) { await actions(browser,lang); await pump(browser,lang); }
      // The sitemap includes sections with no prose.
      const ctx=await browser.newContext();
      const xml=await (await ctx.request.get(origin+'/'+lang+'/sitemap.xml')).text();
      await ctx.close();
      const urls=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]).pathname).filter(p=>p.startsWith(prefix+'neo/'));
      assert.equal(urls.length,244,lang+' sitemap');
      const routes=all?urls:urls.filter(url=>url.startsWith(prefix+'neo/cookbook/')||['','introduction/','getting-started/first-dashboard/','ingestion/','processing/','storage/','analysis/','visualization/','applications/','automation/','cookbook/','cookbook/pump/','cookbook/motor/','cookbook/stops/','cookbook/power/','reference/','getting-started/sql-editor/','api-http/query/','api-http/write/','api-http/ui-api/','operations/command-line/','operations/server-config/','tql/src/','tql/','tql/chart/','tql/group/','getting-started/installation/','api-mqtt/','timer/','dashboard/','jsh/','showcases/','operations/','releases/'].includes(url.slice((prefix+'neo/').length)));
      await Promise.all(sizes.map(width=>inspect(browser,lang,routes,width)));
      total+=routes.length*sizes.length;
      console.log(lang,routes.length,'×',sizes.length,'pages, issues so far',problems.length);
    }
    console.log(total,'rendered pages at',sizes,'tabs',checkedTabs,'diagrams',checkedDiagrams);
    if (all) {
      assert.equal(checkedTabs,942);
      assert.equal(checkedDiagrams,24);
    }
    if(problems.length){console.log(JSON.stringify(problems));process.exitCode=1;}
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
