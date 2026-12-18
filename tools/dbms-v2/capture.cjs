// Korean review captures. Install Playwright and Chromium separately.
const {chromium} = require('playwright');
const path = require('node:path');
const fs = require('node:fs/promises');
const assert = require('node:assert/strict');
const host = new URL(process.argv[2] || 'http://127.0.0.1:12345');
assert(['localhost','127.0.0.1','[::1]'].includes(host.hostname), 'Use the local Hugo preview');
const dir = path.resolve(__dirname, '../../static/images/dbms-v2/review');
const views = [
  ['home', '', 1440, 1000],
  ['syntax', 'sql/grammar/', 1440, 1000, '.syntax-figure'],
  ['press-mobile', 'getting-started/press-incident/', 390, 844, '[data-lab=press]'],
  ['join-dark', 'query/joins/interpolate/', 1440, 970, '[data-lab=join]', 'dark'],
  ['syntax-mobile', 'sql/grammar/', 390, 1030, '.syntax-figure']
];

async function capture(browser, [name, route, width, height, target, colorScheme='light']) {
  const page = await browser.newPage({viewport:{width,height},deviceScaleFactor:1,
                                      locale:'ko-KR',colorScheme});
  await page.route('**/*',r=>new URL(r.request().url()).origin===host.origin ? r.continue() : r.abort());
  const response = await page.goto(host.origin + '/kr/dbms-v2/' + route, {waitUntil:'load'});
  assert.equal(response.status(), 200);
  await page.evaluate(() => document.fonts.ready);
  if (name === 'press-mobile') {
    await page.locator(target + ' select').selectOption('10:00:03');
    assert((await page.locator('.lab-answer').innerText()).includes('79°C'));
  }
  if (target) await page.locator(target).first().evaluate(e => e.scrollIntoView({block:'start'}));
  await page.evaluate(() => Promise.all([...document.images].filter(i=>i.loading!=='lazy').map(i=>i.decode())));
  assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
  await page.screenshot({path:path.join(dir,name+'.png'),animations:'disabled'});
  await page.close();
  console.log('captured', name);
}

(async()=>{
  await fs.mkdir(dir,{recursive:true});
  const browser=await chromium.launch();
  try {
    for (const view of views) await capture(browser,view);
  } finally {
    await browser.close();
  }
})().catch(e=>{ console.error(e);process.exitCode=1; });
