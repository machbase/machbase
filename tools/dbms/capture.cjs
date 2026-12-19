// DBMS review captures. Install Playwright and Chromium separately.
const {chromium} = require('playwright');
const path = require('node:path');
const fs = require('node:fs/promises');
const assert = require('node:assert/strict');
const host = new URL(process.argv[2] || 'http://127.0.0.1:12345');
assert(['localhost','127.0.0.1','[::1]'].includes(host.hostname), 'Use the local Hugo preview');
const dir = path.resolve(__dirname, '../../static/images/dbms/review');
const views = [
  ['home', '', 1440, 1000],
  ['sectors', '', 1440, 920, '.sector-cards'],
  ['ohlc', 'cookbook/finance/', 1440, 1080, '#analyze'],
  ['syntax', 'sql/grammar/', 1440, 1000, '.syntax-figure'],
  ['press-mobile', 'getting-started/press-incident/', 390, 844, '[data-lab=press]'],
  ['join-dark', 'query/joins/interpolate/', 1440, 970, '[data-lab=join]', 'dark'],
  ['syntax-mobile', 'sql/grammar/', 390, 1030, '.syntax-figure'],
  ['home-en', '', 1440, 1000, null, 'light', 'en'],
  ['home-ja', '', 1440, 1000, null, 'light', 'ja'],
  ['menu-mobile-ja', 'query/subsample/minmax/', 390, 844, null, 'light', 'ja'],
  ['syntax-en', 'sql/grammar/', 1440, 1000, '.syntax-figure', 'dark', 'en'],
  ['press-mobile-ja', 'getting-started/press-incident/', 390, 844, '[data-lab=press]', 'light', 'ja'],
  ['sample-en', 'query/subsample/', 1440, 1000, '[data-lab=samples]', 'light', 'en']
];

async function capture(browser, [name, route, width, height, target, colorScheme='light', language='kr']) {
  const page = await browser.newPage({viewport:{width,height},deviceScaleFactor:1,
                                      locale:({kr:'ko-KR',ja:'ja-JP',en:'en-US'})[language],colorScheme});
  await page.route('**/*',r=>new URL(r.request().url()).origin===host.origin ? r.continue() : r.abort());
  const prefix = language === 'en' ? '/' : '/' + language + '/';
  const response = await page.goto(host.origin + prefix + 'dbms/' + route, {waitUntil:'load'});
  assert.equal(response.status(), 200);
  await page.evaluate(() => document.fonts.ready);
  if (name === 'home-en' || name === 'menu-mobile-ja') {
    if (width < 1000) await page.locator('.menu-btn').click();
    await page.locator('.language-picker summary').click();
    assert.equal(await page.locator('.language-picker a:visible').count(),3);
  }
  if (name === 'sample-en') {
    await page.locator(target + ' select').first().selectOption('MINMAX');
    await page.locator(target + ' details summary').click();
    await page.locator(target + ' .code-tools button').waitFor();
  }
  if (name.startsWith('press-mobile')) {
    await page.locator(target + ' select').selectOption('10:00:03');
    assert((await page.locator('.lab-answer').innerText()).includes('79°C'));
  }
  if (name==='sectors' || name==='ohlc') {
    await page.locator(target).evaluate(e=>scrollTo({top:scrollY+e.getBoundingClientRect().top-(e.id?90:215),behavior:'instant'}));
  } else if (target) await page.locator(target).first().evaluate(e => e.scrollIntoView({block:'start'}));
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
    const names = process.argv.slice(3);
    for (const view of views) {
      if (!names.length || names.includes(view[0])) await capture(browser,view);
    }
  } finally {
    await browser.close();
  }
})().catch(e=>{ console.error(e);process.exitCode=1; });
