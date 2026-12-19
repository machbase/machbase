// Capture only a local, fully built site. Run with Playwright and Chromium installed.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');
const {chromium} = require('playwright');
const origin = new URL(process.argv[2] || 'http://localhost:12345').origin;
assert(['127.0.0.1','localhost'].includes(new URL(origin).hostname));
const output = path.resolve(__dirname, '../../static/images/neo/review');
const views = [
  ['home-kr','/kr/neo/',1440,1160],
  ['home-en','/neo/',1440,1160],
  ['home-ja','/ja/neo/',1440,1160],
  ...require('../../data/sectors.json').map(({id}) =>
    ['sample-'+id,'/kr/neo/cookbook/'+id+'/',1440,930]),
  ['sample-finance-en','/neo/cookbook/finance/',1440,940],
  ['sample-robotics-ja','/ja/neo/cookbook/robotics/',1440,940],
  ['sample-energy-mobile-dark','/kr/neo/cookbook/energy/',390,880],
  ['menu-ja','/ja/neo/tql/',390,844],
  ['pump-start','/kr/neo/getting-started/first-dashboard/',1440,1024],
  ['pump-mobile','/kr/neo/cookbook/pump/',390,844],
  ['named-args','/kr/neo/getting-started/sql-editor/#named-arg-types',1440,1040],
  ['query-kr','/kr/neo/api-http/query/',1440,950],
  ['query-mobile','/kr/neo/api-http/query/',390,844],
  ['search-en','/neo/',1280,900],
  ['tql-dark','/kr/neo/tql/',1440,960],
  ['showcases','/kr/neo/showcases/',1440,1060],
  ['showcases-mobile','/kr/neo/showcases/',390,844],
  ['charts','/kr/neo/tql/chart/',1440,960]
];

async function capture(browser,[name,route,width,height]) {
  const page=await browser.newPage({viewport:{width,height},colorScheme:name.includes('dark')?'dark':'light'});
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
  await page.goto(origin+route);
  if (name.startsWith('sample-')) {
    const lab=page.locator('figure[data-ready=true]');
    await lab.waitFor();
    if (name.includes('energy')) await lab.locator('select').selectOption('7');
    if (name.includes('mobility')) await lab.locator('.sector-cursor input').fill('4');
    await lab.evaluate(e=>scrollTo({top:scrollY+e.getBoundingClientRect().top-85,behavior:'instant'}));
  } else if (name==='pump-start') {
    await page.locator('article #pump').evaluate(n=>n.parentElement.scrollIntoView());
  } else if (name==='pump-mobile') {
    await page.locator('figure[data-pump]').evaluate(e=>e.scrollIntoView({block:'start'}));
  } else if (name==='menu-ja') {
    await page.locator('.menu-btn').click();
    await page.locator('.language-picker summary').click();
  } else if (name==='query-kr' || name==='query-mobile') {
    await page.locator('[role=tablist]').first().getByRole('tab',{name:'Python'}).click();
    if (width<600) await page.locator('.hextra-scrollbar').first().evaluate(e=>e.scrollIntoView());
  } else if (name==='search-en') {
    await page.locator('.hero-search').click();
    await page.fill('#find-input','MQTT');
    await page.locator('#results a').first().waitFor();
  } else if (name==='tql-dark') {
    await page.locator('.hextra-scrollbar').first().evaluate(e=>e.scrollIntoView());
  } else if (name==='charts') {
    await page.locator('.hextra-cards').first().evaluate(e=>e.scrollIntoView());
  }
  await page.evaluate(async()=>{
    await document.fonts.ready;
    const visible=[...document.images].filter(i=>i.offsetWidth && i.getBoundingClientRect().top < innerHeight);
    await Promise.all(visible.map(img=>{img.loading='eager';return img.decode();}));
  });
  assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
  await page.screenshot({path:path.join(output,name+'.png'),animations:'disabled'});
  await page.close();
  console.log(name);
}

(async()=>{
  await fs.mkdir(output,{recursive:true});
  const browser=await chromium.launch();
  const names = process.argv.slice(3);
  try {
    for (const view of views) {
      if (!names.length || names.includes(view[0])) await capture(browser,view);
    }
  }
  finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
