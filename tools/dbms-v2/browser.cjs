/* Browser review for a local Hugo preview. Run with Playwright + Chromium installed.
   node tools/dbms-v2/browser.cjs http://127.0.0.1:12345 [--all] [--widths] [--navigation] */
const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const root=process.argv[2]||'http://127.0.0.1:12345';
const path='/kr/dbms-v2/';
const all=process.argv.includes('--all');
const varied=process.argv.includes('--widths');
const problems=[];
function check(cond,msg){ if(!cond) problems.push(msg); }
async function page(browser,width,mode){
  const p=await browser.newPage({viewport:{width,height:900},locale:'ko-KR',colorScheme:mode});
  p.on('pageerror',e=>problems.push([p.url(),e.message]));
  p.on('response',r=>{if(r.status()>=400&&r.url().startsWith(root))problems.push([p.url(),r.url(),r.status()]);});
  await p.route('**/*',r=>r.request().url().startsWith(root+'/')?r.continue():r.abort());
  p.setDefaultTimeout(6500);
  return p;
}
const cases=[
 ['보간','query/joins/interpolate/'], ['최신값','query/latest/'], ['CSV 적재','sql/syntax/copy-syntax/'],
 ['불량 데이터','ingestion/validate-load/'], ['오류 데이터','reference/system-catalog/virtual-table-full/'],
 ['용량 초과','troubleshooting/express-3038/'],['3038','troubleshooting/express-3038/'],
 ['2391','troubleshooting/tie-conflict/'],['2392','reference/error-codes/'],['이전값','sql/syntax/window-function-over-syntax/'],
 ['차트 축소','query/subsample/'], ['계층 조회','sql/syntax/cte-syntax/'], ['배열','sql/types/array/'],
 ['Python','connect/python/'], ['백업','operations/admin/backup-restore-mount/'],
 ['ABS','sql/functions/abs/'],['V$INSERT_ERRORS','reference/system-catalog/virtual-table-full/'],
 ['LAG','sql/functions/lag/'],['EXPRESS-UP','operations/license/'],
 ['2393','reference/error-codes/'],['ERR-02101','sql/syntax/select-syntax/'],
 ['BNF','sql/grammar/'],['remote_range','files/read/remote-read/ranges/'],
 ['M$SYS_INDEXES','reference/system-catalog/meta/'],
 ['V$USER_AUTH_KEYS','reference/system-catalog/virtual-table-full/'],
 ['READ_REMOTE_MAX_SPOOL_BYTES','reference/configuration/configuration/'],
 ['CLUSTER_LINK_PORT_NO','reference/configuration/configuration-2/'],
 ['42P01','reference/sqlstate/'],['21000','reference/sqlstate/'],
 ['에지','getting-started/edge-platform/'],['ERR_QP_JOIN_ON_FUTURE_TABLE','reference/error-codes/']
];
async function navigation(browser){
  // Test real clicks in the existing product menu, including the collapsed mobile tree.
  for(const width of [1440,390]){
    const p=await page(browser,width,'light');
    await p.goto(root+'/kr/dbms/',{waitUntil:'load'});
    if(width<768){
      await p.locator('.hextra-hamburger-menu').first().click();
      await p.locator('.hextra-sidebar-container a[href="/kr/dbms-v2/"]').first().waitFor({state:'visible'});
    }
    const link=p.locator('a[href="/kr/dbms-v2/"]:visible').first();
    check((await link.innerText()).trim()==='DBMS(통합v2)',['review menu label',width]);
    await link.click();
    await p.waitForURL(root+path);
    check(await p.locator('.hero h1').isVisible(),['Korean v2 entry',width]);
    if(width<768)await p.locator('.menu-btn').click();
    const back=width<768?'.mobile-products a[href="/kr/dbms/"]':'.products a[href="/kr/dbms/"]';
    await p.locator(back).click();
    await p.waitForURL(root+'/kr/dbms/');
    check(!await p.locator('body.dbms-v2').count(),['Korean original',width]);
    await p.close();
  }
  const p=await page(browser,1440,'light');
  for(const uri of ['/dbms/','/ja/dbms/']){
    await p.goto(root+uri,{waitUntil:'load'});
    check(!await p.locator('a[href*="dbms-v2"]').count(),['review link outside Korean menu',uri]);
  }
  await p.close();
  console.log('기존 페이지에서 통합v2 왕복 · 데스크톱과 모바일 · 영어와 일본어 메뉴 분리');
}


async function actions(browser){
 const p=await page(browser,1420,'light');
 const go=async s=>p.goto(root+path+s,{waitUntil:'load'});
 await go('');
 await p.keyboard.press('Control+k');
 await p.waitForSelector('#results a');
 for(const [term,slug] of cases){
    await p.fill('#find-input',term);
    const results=await p.locator('#results a').evaluateAll(aa=>aa.slice(0,3).map(a=>a.pathname));
    check(results.includes(path+slug),['search',term,results]);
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
 check(await p.locator('#v2-nav [aria-current=page]').innerText()==='AVG','active function');
 const clip=await p.context();
 await clip.grantPermissions(['clipboard-read','clipboard-write']);
 await p.getByRole('button',{name:'SQL만 복사',exact:true}).first().click();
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
   for (const mode of ['범위 지원','전체 응답','고정 사본']) {
     await ranges.locator('select').last().selectOption(mode);
     const text=await ranges.locator('svg').textContent();
     check(text.includes(bytes) && text.includes(mode==='범위 지원' ? '206' : '200'), ['range',format,mode]);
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
     check((await p.locator('.lab-answer').innerText()).includes('원본 8행'),['selected',mode,n]);
   }
 }
 check(selected===40,'sample count');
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
      check((await lab.locator('.lab-answer').innerText()).includes('조회할 수'),['80 GiB allowed']);
      await lab.locator('select').nth(1).selectOption('1바이트 추가');
      check((await lab.locator('.lab-answer').innerText()).includes('거절'),['80 GiB+1 blocked']);
   }
 }
 await p.setViewportSize({width:375,height:812});
 await go('sql/grammar/');
 const manualRail=p.locator('.syntax-figure').first();
 check(await manualRail.locator('.rail-compact').isVisible(),'mobile SQL diagram');
 const zoom=manualRail.locator('[data-expand-rail]');
 await zoom.click();
 check(await manualRail.locator('.rail-hint').isVisible(),'wide mobile diagram hint');
 await zoom.click();
 check(await manualRail.locator('.syntax-viewport').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'rail after zoom');
 await p.locator('.menu-btn').click();
 check(await p.locator('#v2-nav').isVisible(),'open mobile');
 await p.keyboard.press('Escape');
 check(!(await p.locator('#v2-nav').isVisible()),'close mobile');
 console.log('검색',cases.length,'· JOIN 42 · 표본',selected,'· 정지 경보 3 · 범위 응답 12 · 나머지 실습 10종과 메뉴/문법/필터/SQL 복사 확인');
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
     const q=sel=>Array.from(document.querySelectorAll(sel));
     for(const e of q('.lab,.syntax-figure,article img:not([loading=lazy]),main,header,.search-button,.nav-cards,.hero,.lab-view,.hero-story')){
       const rect=e.getBoundingClientRect();
       if(rect.width&&rect.right>innerWidth+3)a.push([e.className,rect.right]);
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
     if(q('#v2-nav [aria-current=page]').length!==1)a.push('active menu entry');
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
   if(process.argv.includes('--navigation'))await navigation(browser);
   await actions(browser);
   const p=await page(browser,1400,'light');
   const ix=await (await p.request.get(root+path+'search.json')).json();
   await p.close();
   const urls=ix.map(row=>row.url).filter(u=>all || /\/(dbms-v2|sql|grammar|copy-syntax|before-stop|edge-platform|interpolate|rollup|python|spike|validate-load|express-3038|first-file|tag|getting-started|array|boolean|manual-map|hybrid-search|functions-full|ranges|press-incident|error-codes|license|subsample)\/$/.test(u));
   const jobs=[];
   const screens=[[390,'dark'],[1440,'light']];
   if(varied)screens.push([320,'light'],[768,'dark'],[1024,'light']);
   for(const [width,mode] of screens){
     const num=all && !varied ? 3 : 1;
     for(let j=0;j<num;j++)jobs.push(inspect(browser,urls.filter((u,i)=>i%num===j),width,mode));
   }
   await Promise.all(jobs);
   console.log('렌더링',urls.length,'×',screens.length,'· 오류',problems.length);
   if(problems.length){console.log(JSON.stringify(problems));process.exitCode=1;}
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
