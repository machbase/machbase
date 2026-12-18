/* Browser review for a local Hugo preview. Run with Playwright + Chromium installed.
   node tools/dbms-v2/browser.cjs http://127.0.0.1:12345 [--all] */
const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const root=process.argv[2]||'http://127.0.0.1:12345';
const path='/kr/dbms-v2/';
const all=process.argv.includes('--all');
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
 ['LAG','sql/functions/lag/'],['EXPRESS-UP','operations/license/']
];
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
 await p.keyboard.press('Escape');
 await p.click('.theme');
 check(await p.locator('html').getAttribute('data-theme')==='dark','dark mode');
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
 await p.locator('.menu-btn').click();
 check(await p.locator('#v2-nav').isVisible(),'open mobile');
 await p.keyboard.press('Escape');
 check(!(await p.locator('#v2-nav').isVisible()),'close mobile');
 console.log('검색',cases.length,'· JOIN 42 · 표본',selected,'· 나머지 실습 10종과 메뉴/문법/필터 확인');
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
     for(const el of q('article .syntax-figure svg text')){
       const b=el.getBBox(),r=el.previousElementSibling;
       if(r?.nodeName==='rect'&&b.width>r.getBBox().width-1)a.push(['rail',el.textContent,b.width,r.getBBox().width]);
     }
     for(const el of q('.prose img'))if(el.complete&&el.naturalWidth===0)a.push(['image',el.src]);
     if(document.querySelectorAll('h1').length!==1)a.push('heading');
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
   await actions(browser);
   const p=await page(browser,1400,'light');
   const ix=await (await p.request.get(root+path+'search.json')).json();
   await p.close();
   const urls=ix.map(row=>row.url).filter(u=>all || /\/(dbms-v2|sql|grammar|copy-syntax|before-stop|edge-platform|interpolate|rollup|python|spike|validate-load|express-3038|first-file|tag|getting-started|array|boolean|manual-map|hybrid-search|functions-full|error-codes|license|subsample)\/$/.test(u));
   const jobs=[];
   for(const [width,mode] of [[390,'dark'],[1440,'light']]){
     const num=all?3:1;
     for(let j=0;j<num;j++)jobs.push(inspect(browser,urls.filter((u,i)=>i%num===j),width,mode));
   }
   await Promise.all(jobs);
   console.log('렌더링',urls.length,'× 2 · 오류',problems.length);
   if(problems.length){console.log(JSON.stringify(problems));process.exitCode=1;}
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
