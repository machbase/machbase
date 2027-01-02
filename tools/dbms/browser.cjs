/* Browser review for a local Hugo preview. Run with Playwright + Chromium installed.
   node tools/dbms/browser.cjs http://127.0.0.1:12345 [--all] [--widths] [--navigation] */
const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const root=process.argv[2]||'http://127.0.0.1:12345';
const languages={
  kr:{locale:'ko-KR',route:'/kr/',menu:'DBMS(통합)',copy:'SQL만 복사',sample:'원본 8행',ok:'조회할 수',blocked:'거절'},
  en:{locale:'en-US',route:'/',menu:'DBMS(Unified)',copy:'Copy SQL only',sample:'of 8 rows',ok:'allowed',blocked:'rejects'},
  ja:{locale:'ja-JP',route:'/ja/',menu:'DBMS(統合)',copy:'SQL のみコピー',sample:'元の 8 行',ok:'照会できます',blocked:'拒否'}
};
let language, lang, path;
function choose(key){
  lang=key;
  language=languages[key];
  path=language.route+'dbms/';
}
const all=process.argv.includes('--all');
const varied=process.argv.includes('--widths');
const problems=[];
function check(cond,msg){ if(!cond) problems.push(msg); }
async function page(browser,width,mode){
  const p=await browser.newPage({viewport:{width,height:900},locale:language.locale,colorScheme:mode});
  p.on('pageerror',e=>problems.push([p.url(),e.message]));
  p.on('response',r=>{if(r.status()>=400&&r.url().startsWith(root))problems.push([p.url(),r.url(),r.status()]);});
  await p.route('**/*',r=>r.request().url().startsWith(root+'/')?r.continue():r.abort());
  p.setDefaultTimeout(15000);
  return p;
}
const tests=[
 ['VERIFY BACKUP','backup/verify/'], ['MOUNT TABLE','backup/mount-table/'],
 ['V$BACKUP_HISTORY','reference/system-catalog/backup/','#history'],
 ['CREATE BACKUP POLICY','backup/policy/'], ['SHOW BACKUP','backup/show/'],
 ['PUT','reference/command-line-tools/machsql/','#put'],
 ['GET','reference/command-line-tools/machsql/','#get'],
 ['COMPLETION_UNKNOWN','stage/transfer-errors/','#unknown'],
 ['STAGE_TRANSFER_BUSY','stage/transfer-errors/','#errors'],
 ['SQLStagePutFile','connect/stage-transfer/'],
 ['STAGE','stage/'], ['CREATE STAGE','sql/syntax/stage-syntax/','#create'],
 ['USER STAGE','stage/personal/'], ['INTERNAL STAGE','stage/internal/'],
 ['COPY FILE','stage/file-actions/'], ['DROP DIRECTORY','stage/directory-actions/'],
 ['PARTIAL_SUCCESS','stage/operations/','#partial'],
 ['stage.recursive','stage/listing/','#recursive'],
 ['stage.pattern','stage/listing/','#recursive'],
 ['M$SYS_STAGE_USAGE','reference/system-catalog/meta/','#stage-usage'],
 ['STAGE_HOME','stage/usage/','#settings'], ['STAGE_QUOTA','stage/usage/','#quota'],
 [{kr:'화일 공유',en:'file sharing',ja:'ファイル共有'},'stage/'],
 ['M$SYS_STAGES','reference/system-catalog/meta/','#stages'],
 ['M$SYS_STAGE_GRANTS','reference/system-catalog/meta/','#stage-grants'],
 ['VWAP','cookbook/finance/'],['CPU','cookbook/it/'],['manufacturing','cookbook/manufacturing/'],
 ['kWh','cookbook/energy/'],['GPS','cookbook/mobility/'],['torque','cookbook/robotics/'],
 [{kr:'보간',en:'interpolation',ja:'補間'},'query/joins/interpolate/'], [{kr:'최신값',en:'latest value',ja:'最新値'},'query/latest/'], [{kr:'CSV 적재',en:'import CSV',ja:'CSV 取り込み'},'sql/syntax/copy-syntax/'],
 [{kr:'불량 데이터',en:'bad data',ja:'不良データ'},'ingestion/validate-load/'], [{kr:'오류 데이터',en:'insert errors',ja:'挿入エラー'},'reference/system-catalog/virtual-table-full/'],
 [{kr:'용량 초과',en:'storage limit',ja:'容量超過'},'troubleshooting/express-3038/'],['3038','troubleshooting/express-3038/'],
 ['2391','troubleshooting/tie-conflict/'],['2392','reference/error-codes/'],[{kr:'이전값',en:'previous value',ja:'前の値'},'sql/syntax/window-function-over-syntax/'],
 [{kr:'차트 축소',en:'downsampling',ja:'ダウンサンプリング'},'query/subsample/'], [{kr:'계층 조회',en:'hierarchy',ja:'階層検索'},'sql/syntax/cte-syntax/'], [{kr:'배열',en:'array',ja:'配列'},'sql/types/array/'],
 ['Python','connect/python/'], [{kr:'백업',en:'backup',ja:'バックアップ'},'backup/'],
 ['ABS','sql/functions/abs/'],['V$INSERT_ERRORS','reference/system-catalog/virtual-table-full/'],
 ['LAG','sql/functions/lag/'],['EXPRESS-UP','operations/license/'],
 ['2393','reference/error-codes/'],['ERR-02101','sql/syntax/select-syntax/'],
 ['BNF','sql/grammar/'],['remote_range','files/read/remote-read/ranges/'],
 ['M$SYS_INDEXES','reference/system-catalog/meta/'],
 ['V$USER_AUTH_KEYS','reference/system-catalog/virtual-table-full/'],
 ['READ_REMOTE_MAX_SPOOL_BYTES','reference/configuration/configuration/'],
 ['TX_TABLE_BUFFER_SIZE','reference/configuration/configuration/'],
 ['TCP_LINGER_TIMEOUT','reference/configuration/configuration/'],
 ['CLUSTER_LINK_PORT_NO','reference/configuration/configuration-2/'],
 ['42P01','reference/sqlstate/'],['21000','reference/sqlstate/'],
 [{kr:'에지',en:'edge',ja:'エッジ'},'getting-started/edge-platform/'],['ERR_QP_JOIN_ON_FUTURE_TABLE','reference/error-codes/'],
 ['GraphRAG','ai-search/graph-search/'], ['RAG','ai-search/document-rag/'],
 [{kr:'표본 선택',en:'sample selection',ja:'標本選択'},'query/subsample/'],
 [{kr:'그래프 검색',en:'graph search',ja:'グラフ検索'},'ai-search/graph-search/'],
 ['SELECT','sql/syntax/select-syntax/'], ['CREATE TABLE','sql/syntax/ddl-syntax/'],
 ['UPDATE','sql/syntax/dml-syntax/'], ['ASOF JOIN','query/joins/asof/'],
 ['AUTO_INCREMENT','sql/syntax/auto-increment-syntax/'],
 ...['csv','tsv','jsonl','parquet','hdf5','npy','npz','mcap','lerobot'].map(name=>[name.toUpperCase(),'files/read/formats/'+name+'/'])
];
async function navigation(browser){
  const site=language.route;
  const home={kr:'https://machbase.com/', en:'https://machbase.com/en', ja:'https://machbase.com/ja'};
  const showcases={kr:'쇼케이스',en:'Showcases',ja:'ショーケース'};
  const labels=['Home','MACHBASE NEO',language.menu,'DBMS(V8.5)',showcases[lang],'GitHub'];
  const expected=[home[lang],site+'neo/',path,site+'dbms-8.5/',site+'neo/showcases/','https://github.com/machbase/neo-server'];
  for (const width of [1440,768,390,320]) {
    const p=await page(browser,width,'light');
    async function openMenu(current) {
      assert.equal(await p.locator('a[href*="/dbms-v2/"]').count(),0);
      assert.equal(await p.locator('body.dbms').count(),current===path?1:0);
      if (current===path) assert(await p.locator('.hero h1').isVisible());
      if(width<768) await p.locator('.menu-btn, .hextra-hamburger-menu').click();
      const links=p.locator(width<768?'.mobile-products a':'.products a, .hextra-nav-container nav > a.product-link');
      await links.first().waitFor({state:'visible'});
      // The archive drawer slides into the viewport after becoming visible.
      if (width<768) await p.waitForFunction(()=>{
        const panel=document.querySelector('.mobile-products')?.getBoundingClientRect();
        return panel && panel.top>=60 && panel.bottom<=innerHeight;
      });
      const items=await links.evaluateAll(a=>a.map(el=>{
        const rect=el.getBoundingClientRect();
        const text=document.createRange();
        text.selectNodeContents(el);
        return {lines:text.getClientRects().length,label:el.innerText.trim(),href:el.getAttribute('href'),active:el.getAttribute('aria-current')==='true',
          external:el.target==='_blank',visible:rect.width>0 && rect.left>=0 && rect.right<=innerWidth+1 && rect.top>=0 && rect.bottom<=innerHeight};
      }));
      assert.deepEqual(items.map(a=>a.label),labels);
      assert.deepEqual(items.map(a=>a.href),expected);
      assert.deepEqual(items.filter(a=>a.active).map(a=>a.href),current?[current]:[]);
      assert.deepEqual(items.filter(a=>a.external).map(a=>a.href),[expected[0],expected[5]]);
      assert(items.every(a=>a.visible && a.lines===1),JSON.stringify({width,url:p.url(),items}));
      return links;
    }
    try {
      // Apps remains addressable without adding a seventh product link.
      await p.goto(root+site+'apps/');
      let current=null;
      for (const next of [1,2,3,4,2,1,3,2]) {
        const links=await openMenu(current);
        await links.nth(next).click();
        current=expected[next];
        await p.waitForURL(root+current);
      }
      await openMenu(path);
      await p.goto(root+site+'neo/showcases/bearing_vib/');
      await openMenu(expected[4]);
    } finally { await p.close(); }
  }
  console.log(lang,'shared menu, destination, active section and external links on desktop, tablet and mobile');
}

async function bookmarks(browser){
  const p=await page(browser,1280,'light');
  const slug='differences-standard-edition-cluster';
  const dest=path+'concepts/concepts-edition/';
  for(const source of [path+'core-concepts/', language.route+'dbms-9.0/core-concepts/']){
    const suffix='?source=manual#'+slug;
    await p.goto(root+source+'concepts-edition/'+suffix);
    await p.waitForURL(root+dest+suffix);
    const marker=p.locator('h2 #'+slug);
    assert.equal(await marker.count(),1);
    await p.locator('.language-picker summary').click();
    const en=await p.locator('.language-picker a[data-lang=en]').getAttribute('href');
    assert.equal(new URL(en,root).hash,'#differences-between-standard-and-cluster-editions');
  }
  await p.goto(root+path+'reference/sql/syntax/copy-syntax/#copy-from');
  await p.waitForURL(root+path+'sql/syntax/copy-syntax/#copy-from');
  assert.equal(await p.locator('#copy-from').count(),1);
  await p.close();
}


async function staticNavigation(browser){
  for (const [width,height] of [[390,844],[844,390],[1440,900]]) {
    const p=await browser.newPage({javaScriptEnabled:false,viewport:{width,height}});
    await p.route('**/*',r=>r.request().url().startsWith(root+'/')?r.continue():r.abort());
    p.setDefaultTimeout(10000);
    const topic='getting-started/press-incident/';
    await p.goto(root+'/kr/dbms/'+topic);
    for (const code of ['en','ja','kr']) {
      if(width<=1000) {
        const open=p.locator('.top .drawer-link');
        await open.click();
        await p.locator('#dbms-tree .drawer-link').click();
        assert(!(await p.locator('#dbms-nav').isVisible()));
        await open.click();
      }
      const picker=p.locator('.language-picker');
      await picker.locator('summary').click();
      const menu=await picker.locator('ul').boundingBox();
      assert(menu && menu.y>=0 && menu.y+menu.height<=height);
      await picker.locator('a[data-lang="'+code+'"]').click();
      await p.waitForURL(root+languages[code].route+'dbms/'+topic);
      assert.equal(await p.locator('html').getAttribute('lang'),languages[code].locale);
    }
    await p.close();
  }
  console.log('Same article in all three languages with JavaScript disabled, portrait, landscape and desktop');
}


async function switchLanguages(browser){
  for (const width of [390,1440]) {
    const p=await page(browser,width,'light');
    const switchTo=async code=>{
      const picker=p.locator('.language-picker');
      if(width<768)await p.locator('.menu-btn').click();
      const active = await p.locator('#dbms-tree [aria-current=page]').boundingBox();
      const position=await picker.boundingBox();
      check(active && active.y>=60 && active.y+active.height<=position.y,['active topic',code,width,active]);
      await p.locator('#dbms-tree').evaluate(n=>n.scrollTop=n.scrollHeight);
      const bottom=await picker.boundingBox();
      check(position.y===bottom.y && bottom.y+bottom.height>=898,['language picker',code,width,bottom]);
      await picker.locator('summary').focus();
      await p.keyboard.press('ArrowDown');
      await p.waitForSelector('.language-picker a:focus');
      await p.keyboard.press('Escape');
      check(!(await picker.evaluate(n=>n.open)),['Escape',code,width]);
      await picker.locator('summary').click();
      const link=picker.locator('a[data-lang="'+code+'"]');
      await link.click();
      await p.waitForLoadState();
      assert.equal(new URL(p.url()).pathname.startsWith(languages[code].route+'dbms/'),true);
      assert.equal(await picker.getAttribute('data-lang'),code);
    };
    await p.goto(root+'/kr/dbms/getting-started/press-incident/#비교할-세-관측');
    await p.locator('.lab select').selectOption('10:00:03');
    for (const code of ['en','ja','kr']) {
      await switchTo(code);
      assert.equal(decodeURIComponent(new URL(p.url()).hash),
        code==='kr'?'#비교할-세-관측':'#compare-the-three-readings');
      assert.equal(await p.locator('.lab select').inputValue(),'10:00:03');
      assert((await p.locator('.lab-answer').innerText()).includes('79°C'));
    }
    await p.goto(root+'/ja/dbms/query/subsample/minmax/');
    await p.locator('.lab select').first().selectOption('UNIFORM');
    await p.locator('.lab select').last().selectOption('8');
    for (const code of ['kr','en','ja']) {
      await switchTo(code);
      assert.equal(await p.locator('.lab select').last().inputValue(),'8');
      assert((await p.locator('.lab-head strong').innerText()).includes('UNIFORM'));
      assert((await p.locator('.lab-view pre').textContent()).includes('uniform(8)'));
    }
    await p.close();
  }
  console.log('Language menu, keyboard, anchors and lab choices on desktop and mobile');
}

async function stageBrowser(p) {
 await p.goto(root+path+'stage/listing/#explorer',{waitUntil:'load'});
 const lab=p.locator('[data-lab="stage"]');
 const paths=()=>lab.locator('.stage-list tbody td:first-child').allTextContents();
 const field=lab.locator('.lab-inputs select');
 assert.deepEqual(await paths(),['empty/','logs/','logs-old.csv','ready.flag']);
 await lab.getByRole('button',{name:'empty/',exact:true}).click();
 assert.deepEqual(await paths(),[]);
 await lab.locator('.stage-toolbar').first().locator('button').click();
 await lab.getByRole('button',{name:'logs/',exact:true}).click();
 assert.deepEqual(await paths(),['logs/shift-b/','logs/part-01.csv','logs/part-02.csv']);
 await field.nth(1).selectOption({index:1});
 await field.nth(2).selectOption('*.csv');
 await field.nth(4).selectOption('2');
 await lab.locator('.stage-toolbar').last().locator('button').last().click();
 assert.deepEqual(await paths(),['logs/shift-b/part-01.csv','logs/shift-b/part-02.csv']);
 await lab.getByRole('button',{name:'logs/shift-b/part-02.csv',exact:true}).click();
 assert.deepEqual(await lab.locator('.table-wrap tbody td:last-child').allTextContents(),['25.0','27.0']);
 const sql=await lab.locator('details pre code').allTextContents();
 assert.match(sql[0],/stage.recursive=true[\s\S]*stage.pattern=\*\.csv[\s\S]*LIMIT 2 OFFSET 2/);
 assert.match(sql[1],/@SYS\.LIST_LAB\/logs\/shift-b\/part-02\.csv/);
 for(const prefix of ['@~/','@REPORTS/']){
   await field.last().selectOption(prefix);
   const listing=await lab.locator('details pre code').first().textContent();
   assert(listing.includes(prefix+'logs/'));
   assert(listing.includes('OFFSET 0'));
   await lab.getByRole('button',{name:'logs/part-01.csv',exact:true}).click();
   assert((await lab.locator('details pre code').last().textContent()).includes(prefix+'logs/part-01.csv'));
 }
}
async function actions(browser){
 const p=await page(browser,1420,'light');
 const go=async s=>p.goto(root+path+s,{waitUntil:'load'});
 await go('');
 await p.keyboard.press('Control+k');
 await p.waitForSelector('#results a');
 for(const [name,slug,hash] of tests){
    const term=typeof name==='string'?name:name[lang];
    await p.fill('#find-input',term);
    if(hash){
      const first=await p.locator('#results a').first().evaluate(a=>a.pathname+a.hash);
      check(first===path+slug+hash,['search section',lang,term,first]);
      continue;
    }
    const results=await p.locator('#results a').evaluateAll(aa=>aa.slice(0,3).map(a=>a.pathname));
    const prioritised=slug.startsWith('files/read/formats/') || ['AUTO_INCREMENT','SELECT','CREATE TABLE','UPDATE','GraphRAG','ASOF JOIN'].includes(term);
    check(prioritised?results[0]===path+slug:results.includes(path+slug),['search',lang,term,results]);
 }
 await p.locator('#find-input').fill('READ_REMOTE_MAX_SPOOL_BYTES');
 await p.locator('#find-input').press('Enter');
 await p.waitForSelector('[data-lookup] li button');
 check(await p.locator('[data-lookup] input').inputValue()==='READ_REMOTE_MAX_SPOOL_BYTES','search joins lookup');
 await p.locator('[data-lookup] input').press('Enter');
 check((await p.locator('.found-row').first().innerText()).includes('READ_REMOTE_MAX_SPOOL_BYTES'),'open property');
 await p.click('.theme');
 check(await p.locator('html').getAttribute('data-theme')==='dark','dark mode');
 await go('sql/functions/avg/');
 check(await p.locator('#dbms-nav [aria-current=page]').innerText()==='AVG','active function');
 const clip=await p.context();
 await clip.grantPermissions(['clipboard-read','clipboard-write']);
 await p.getByRole('button',{name:language.copy,exact:true}).first().click();
 await p.waitForFunction(async()=>/SELECT/i.test(await navigator.clipboard.readText()));
 const copied=await p.evaluate(()=>navigator.clipboard.readText());
 check(!copied.includes('Mach>') && !copied.includes('row(s)') && copied.trim().endsWith(';'),'copy transcript as SQL');
 await go('sql/functions/');

 await p.fill('[data-filter] input','SUMSQ');
 check(await p.locator('[data-filter] li:visible').count()>=1,'function finder');
 await go('reference/error-codes/');
 await p.fill('[data-lookup] input','3038');
 check((await p.locator('[data-lookup] ul').innerText()).includes('03038'),'error filter');
 await go('sql/syntax/copy-syntax/');
 await p.locator('[data-expand-rail]').first().click();
 check(await p.locator('[data-expand-rail]').first().getAttribute('aria-pressed')==='true','rail zoom');
 await p.locator('.syntax-figure summary').first().click();
 check(await p.locator('.syntax-figure pre').first().isVisible(),'EBNF');
 await go('getting-started/press-incident/');
 for (const [time,expected] of [['10:00:00','72°C'],['10:00:02','72°C'],['10:00:03','79°C']]) {
   await p.locator('[data-lab=press] select').selectOption(time);
   check((await p.locator('[data-lab=press] .lab-answer').innerText()).includes(expected),['late measurement',time]);
 }
 await go('files/read/remote-read/ranges/');
 const ranges = p.locator('[data-lab=ranges]');
 for (const [format,bytes] of [['CSV','237,793'],['JSONL','517,788'],['Parquet','5,472'],['MCAP','811,715']]) {
   await ranges.locator('select').first().selectOption(format);
   for (const mode of [0,1,2]) {
     await ranges.locator('select').last().selectOption({index:mode});
     const text=await ranges.locator('svg').textContent();
     check(text.includes(bytes) && text.includes(mode===0 ? '206' : '200'), ['range',format,mode]);
   }
 }
 await go('query/joins/interpolate/');
 for(const [k,v] of [[3,'NULL'],[4,'444']]){
    await p.locator('.lab select').nth(2).selectOption(String(k));
    check((await p.locator('.lab-answer').innerText()).includes(v),['MAX GAP',k]);
 }
 const unique=[];
 for(const mode of ['ASOF','LT','NEAREST','INTERPOLATE','WINDOW','HORIZON','SPLICE']){
    await p.locator('.lab select').first().selectOption(mode);
    for(const t of ['10','21','30','41','46','60']){
      await p.locator('.lab select').nth(1).selectOption(t);
      let a=await p.locator('.lab-answer').innerText();
      check(a.length>8&&!/NaN|undefined/.test(a),['join',mode,t]);
      unique.push(a);
    }
 }
 check(new Set(unique).size>20,'join controls');
 await go('query/subsample/');
 let selected=0;
 for(const mode of ['LTTB','MINMAX','M4','UNIFORM','CADENCE','SDT']){
   await p.locator('.lab select').first().selectOption(mode);
   const target=p.locator('.lab select').nth(1);
   const opts=await target.locator('option').evaluateAll(o=>o.map(i=>i.value));
   for(const n of opts){await target.selectOption(n);selected++;
     check((await p.locator('.lab-answer').innerText()).includes(language.sample),['selected',mode,n]);
   }
 }
 check(selected===42,'sample count');
 const sampleLab=p.locator('[data-lab=samples]');
 await sampleLab.locator('details summary').click();
 for (const method of ['LTTB','CADENCE']){
   await sampleLab.locator('select').first().selectOption(method);
   const target=method==='LTTB'?'2':'1';
   await sampleLab.locator('select').last().selectOption(target);
   const example=await sampleLab.locator('pre code').textContent();
   await sampleLab.locator('.code-tools button').click();
   await p.waitForFunction(async sql=>(await navigator.clipboard.readText())===sql,example);
   check(example.includes(method==='LTTB'?'lttb(V,2)':'cadence(1)'),['generated SQL',lang,method]);
 }
 for(const [url,k] of [['operations/license/','license'],['query/time-zones/','timezone'],['query/sample/','buckets'],['query/rows/','rows'],['ingestion/validate-load/','validate'],['architecture/visibility/','txn'],['ingestion/quality/','nulls'],['cookbook/building/','hierarchy'],['troubleshooting/tie-conflict/','tie'],['ai-search/','retrieval']]){
   await go(url);
   let lab=p.locator('[data-lab="'+k+'"]').first();
   let before=await lab.locator('.lab-answer').innerText();
   const sel=lab.locator('select').first(), opts=await sel.locator('option').evaluateAll(v=>v.map(el=>el.value));
   const v=await sel.inputValue();
   await sel.selectOption(opts.find(q=>q!==v));
   check((await lab.locator('.lab-answer').innerText())!==before,['changed',k]);
   if(k==='license'){
      await sel.selectOption('64');
      await lab.locator('[type=range]').evaluate(n=>{n.value=80;n.dispatchEvent(new Event('input',{bubbles:true}))});
      check((await lab.locator('.lab-answer').innerText()).includes(language.ok),['80 GiB allowed']);
      await lab.locator('select').nth(1).selectOption({index:1});
      check((await lab.locator('.lab-answer').innerText()).includes(language.blocked),['80 GiB+1 blocked']);
   }
 }
 await p.setViewportSize({width:375,height:812});
 await stageBrowser(p);
 await go('backup/scope/');
 const generator=p.locator('[data-lab="backup"]');
 const controls=generator.locator('select');
 await controls.nth(0).selectOption('SYS.SENSOR');
 await controls.nth(1).selectOption('@SYS.VAULT');
 await controls.nth(2).selectOption('INCREMENTAL');
 assert.match(await generator.locator('code').innerText(),/USE SALES;[\s\S]*TABLE SYS.SENSOR AFTER '@SYS.VAULT\/sensor\/full' INTO S3/);
 await go('backup/cleanup/');
 const reclaim=p.locator('[data-lab="reclaim"]');
 await reclaim.locator('select').selectOption({index:3});
 assert.deepEqual(await reclaim.locator('tbody td:nth-child(2)').allTextContents(),['inc1','—','inc1']);
 await go('backup/policy/');
 const policy=p.locator('[data-lab="policy"]');
 assert.deepEqual(await policy.locator('tr.marked td:first-child').allTextContents(),['1','8','15']);
 await policy.locator('select').nth(3).selectOption('14');
 assert.match(await policy.locator('code').innerText(),/KEEP LAST 14/);
 await go('sql/grammar/');
 const manualRail=p.locator('.syntax-figure').first();
 check(await manualRail.locator('.rail-compact').isVisible(),'mobile SQL diagram');
 const zoom=manualRail.locator('[data-expand-rail]');
 await zoom.click();
 check(await manualRail.locator('.rail-hint').isVisible(),'wide mobile diagram hint');
 await zoom.click();
 check(await manualRail.locator('.syntax-viewport').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'rail after zoom');
 await p.locator('.menu-btn').click();
 check(await p.locator('#dbms-nav').isVisible(),'open mobile');
 await p.keyboard.press('Escape');
 check(!(await p.locator('#dbms-nav').isVisible()),'close mobile');
 console.log(lang,'searches',tests.length,'· joins 42 · sample variants',selected,'· press 3 · HTTP ranges 12 · other labs 10 · navigation, grammar, filters, copy');
 await p.close();
}
async function inspect(browser,urls,width,mode){
 const p=await page(browser,width,mode);
 for(const url of urls){
  try{
    const res=await p.goto(root+url,{waitUntil:'load'});
    assert.equal(res.status(),200);
    const bad=await p.evaluate(()=>{
     const a=[];
     if(document.body.scrollWidth>innerWidth+1)a.push(['body',document.body.scrollWidth]);
     const picker=document.querySelector('.language-picker');
     if (!picker || picker.querySelectorAll('a[hreflang]').length!==3) a.push('language menu');
     if (innerWidth>1000 && picker.getBoundingClientRect().bottom<innerHeight-3) a.push('language menu bottom');
     const q=sel=>Array.from(document.querySelectorAll(sel));
     for(const e of q('.lab,.syntax-figure,.stage-path,article img:not([loading=lazy]),main,header,.search-button,.nav-cards,.hero,.lab-view,.hero-story')){
       const rect=e.getBoundingClientRect();
       if(rect.width&&rect.right>innerWidth+3)a.push([e.className,rect.right]);
     }
     for (const heading of q('article.prose :is(h2,h3,h4,h5,h6)')) {
       const anchor=heading.querySelector(':scope > span[id]');
       const top=heading.getBoundingClientRect().top;
       if (anchor && heading.offsetHeight && anchor.getBoundingClientRect().top > top+3) {
         a.push(['anchor below heading',anchor.id]);
       }
     }
     for(const el of q('.lab .lab-answer')) if(!el.innerText||/undefined|NaN/.test(el.innerText))a.push('missing answer');
     for(const el of q('article .syntax-viewport')){
       if(el.scrollWidth > el.clientWidth + 2)a.push(['rail width',el.clientWidth,el.scrollWidth]);
       if([...el.querySelectorAll('svg')].filter(e=>e.getBoundingClientRect().width>0).length!==1)
         a.push(['diagram count',el.getAttribute('aria-label')]);
     }
     for(const el of q('article .syntax-figure svg text')){
       if(!el.closest('svg').getBoundingClientRect().width) continue;
       const b=el.getBBox(),r=el.previousElementSibling;
       if(r?.nodeName==='rect'&&b.width>r.getBBox().width-1)a.push(['rail',el.textContent,b.width,r.getBBox().width]);
     }
     for(const el of q('.prose img'))if(el.complete&&el.naturalWidth===0)a.push(['image',el.src]);
     if(document.querySelectorAll('h1').length!==1)a.push('heading');
     if(q('#dbms-nav [aria-current=page]').length!==1)a.push('active menu entry');
     const numbers=q('#dbms-tree .chapter-number');
     if(numbers.length!==19 || numbers.some((el,i)=>el.textContent!==String(i+1).padStart(2,'0')))
       a.push('chapter numbering across sidebar groups');
     const chapters=q('#dbms-tree .top-item');
     for(const [index,slug] of [[7,'stage'],[8,'files'],[15,'backup']]){
       if(!chapters[index]?.querySelector('a')?.pathname.endsWith('/dbms/'+slug+'/'))
         a.push('chapter order '+slug);
     }
     if(location.pathname.endsWith('/dbms/files/')){
       const expected=['access','read','export'].map(part=>location.pathname+part+'/');
       const cards=q('article .nav-cards-three > a');
       const menu=q('#dbms-tree .top-item')[8];
       const links=Array.from(menu.querySelectorAll('a')).filter(el=>expected.includes(el.pathname));
       for(const group of [cards,links]){
         if(group.length!==3 || group.some((el,i)=>el.pathname!==expected[i]))a.push('file workflow order');
       }
       const lines=new Set(cards.map(el=>el.offsetTop)).size;
       if(lines!==(innerWidth>820?1:3))a.push('file workflow layout');
     }
     for(const path of q('.stage-path figcaption')){
       if(path.scrollWidth>path.clientWidth+1)a.push('stage path overflow');
     }
     for (const diagram of q('article svg[role=img]')) {
       if(!diagram.getBoundingClientRect().width) continue;
       const vb=diagram.viewBox.baseVal;
       if(!vb.width) continue;
       for (const e of diagram.querySelectorAll('text')) {
         const box=e.getBoundingClientRect(), viewport=diagram.getBoundingClientRect();
         if (box.width && (box.left<viewport.left-3 || box.right>viewport.right+3 || box.top<viewport.top-3 || box.bottom>viewport.bottom+3))
           a.push(['clipped label',e.textContent.slice(0,70)]);
       }
     }
     return a;
    });
    if(bad.length)problems.push([width,url,bad]);
  }catch(e){problems.push([url,e.message.slice(0,160)]);}
 }
 await p.close();
}
(async()=>{
 const browser=await chromium.launch({args:['--no-sandbox']});
 try {
   choose('kr');
   await switchLanguages(browser);
   await staticNavigation(browser);
   const screens=[[390,'dark'],[1440,'light']];
   if(varied)screens.push([320,'light'],[768,'dark'],[1024,'light']);
   let total=0;
   for (const key of Object.keys(languages)) {
     choose(key);
     if(process.argv.includes('--navigation'))await navigation(browser);
     await bookmarks(browser);
     await actions(browser);
     const p=await page(browser,1400,'light');
     const ix=await (await p.request.get(root+path+'search.json')).json();
     await p.close();
     const urls=ix.map(row=>row.url).filter(u=>all || u.startsWith(path+'stage/') || u.startsWith(path+'backup/') || u.endsWith('/backup-restore-mount-syntax/') ||
       ['files/access/','files/stage-analysis/','reference/command-line-tools/machsql/',
        'connect/stage-transfer/','cookbook/stage-transfer/','connect/jdbc/','connect/net-connector/',
        'connect/go/','connect/cli-odbc/','connect/python/','connect/node-js-typescript/'].some(slug=>u===path+slug) ||
       /\/(dbms|sql|grammar|files|stage-syntax|copy-syntax|before-stop|edge-platform|interpolate|rollup|python|spike|validate-load|express-3038|first-file|tag|getting-started|array|boolean|manual-map|hybrid-search|functions-full|ranges|press-incident|error-codes|license|subsample|graph-search)\/$/.test(u));
     const jobs=[];
     for(const [width,mode] of screens){
       const num=all && !varied ? 3 : 1;
       for(let j=0;j<num;j++)jobs.push(inspect(browser,urls.filter((u,i)=>i%num===j),width,mode));
     }
     await Promise.all(jobs);
     total+=urls.length*screens.length;
     console.log(lang,'rendered',urls.length,'×',screens.length,'· issues so far',problems.length);
   }
   console.log(total,'pages at viewport sizes',screens.map(([n])=>n));
   if(problems.length){console.log(JSON.stringify(problems));process.exitCode=1;}
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
