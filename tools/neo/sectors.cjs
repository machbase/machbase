/* Test the examples on a local preview only. No database or network connection is needed. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const sectors = require('../../data/sectors.json');
const origin = new URL(process.argv[2] || 'http://localhost:12345').origin;
assert(['127.0.0.1', 'localhost'].includes(new URL(origin).hostname));
const languages = {kr:'/kr/', en:'/', ja:'/ja/'};
const downloads = path.resolve(__dirname, '../../static/assets/examples');

async function pageFor(browser, width, script = true) {
  const p = await browser.newPage({
    viewport: {width, height: 900}, javaScriptEnabled: script,
    colorScheme: width === 320 ? 'dark' : 'light', reducedMotion: 'reduce'
  });
  p.setDefaultTimeout(8000);
  p.on('pageerror', error => { throw error; });
  await p.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort());
  return p;
}

async function exercise(p, track) {
  const lab = p.locator('figure[data-sector-view="'+track.id+'"][data-ready="true"]');
  await lab.waitFor();
  const slider = lab.locator('.sector-cursor input');
  const values = () => lab.locator('dd').allTextContents();
  const set = async i => {
    await slider.fill(String(i));
    assert.equal(await slider.inputValue(), String(i));
    assert.equal(await lab.locator('tr.is-current').count(), 1);
    assert.equal(await lab.locator('tr.is-current').evaluate(el=>el.sectionRowIndex), i);
    const utc = new Date(track.start + track.rows[i][0]).toISOString().slice(11,19);
    assert((await lab.locator('.sector-cursor output').innerText()).includes(utc));
  };
  const select = n => lab.locator('select').selectOption(String(n));
  assert.equal(await lab.locator('tbody tr').count(), track.rows.length);
  assert.deepEqual(await lab.locator('tbody tr').evaluateAll(ns=>ns.map(n=>
    Array.from(n.cells).map((cell,i)=>i ? Number(cell.textContent) : cell.textContent))),
    track.rows.map(([ms,...row])=>[new Date(track.start+ms).toISOString().slice(11,19),...row]));
  assert(await lab.locator('svg').isVisible());
  if (track.id === 'manufacturing') {
    await set(3);
    assert.deepEqual(await values(), ['7.8 mm/s','5.5','3.65']);
    await select(8);
    assert.equal((await values())[2], '3.25');
    await set(0);
    assert.equal((await values())[1], '—');
  } else if (track.id === 'finance') {
    assert.equal(await slider.inputValue(), '0');
    assert.deepEqual(await values(), ['100 · 104 · 98 · 102','100 USD','6','101','100']);
    await set(1);
    assert.equal((await values())[1], '104 USD');
    await set(2);
    assert.equal((await values())[1], '98 USD');
    await select(3);
    assert.deepEqual(await values(), ['100 · 108 · 98 · 103','98 USD','18','102.2222','100.6667']);
  } else if (track.id === 'it') {
    await set(4);
    assert.deepEqual(await values(), ['96 %','2 / 8','25%','610 ms','504','72%']);
    await lab.locator('.sector-tools input').fill('95');
    assert.deepEqual((await values()).slice(1,3), ['1 / 8','25%']);
    await select(0);
    assert.deepEqual((await values()).slice(1,3), ['0 / 4','25%']);
    await select(4);
    assert.deepEqual((await values()).slice(1,3), ['1 / 4','25%']);
  } else if (track.id === 'energy') {
    await select(7);
    await set(3);
    assert.deepEqual((await values()).slice(0,5), ['0 kW','0.6 kWh','1','6 kW','40.38']);
    await set(4);
    assert.equal((await values())[4], '0.2');
  } else {
    const play = lab.locator('button');
    const label = await play.innerText();
    await play.click();
    assert.notEqual(await play.innerText(), label);
    await p.waitForFunction(() => document.querySelector('.sector-cursor input').valueAsNumber > 0);
    await play.click();
    assert.equal(await play.innerText(), label);
    if (track.id === 'mobility') {
      await set(4);
      assert.deepEqual((await values()).slice(0,3), ['18 km/h','400 m','-3.5 m/s² · 0 °/s']);
      await set(5);
      const pos = (await values()).at(-1);
      await set(6);
      assert.equal((await values()).at(-1), pos);
      await set(8);
      assert.equal((await values())[1], '550 m');
    } else {
      await set(2);
      assert.equal((await values())[0], '60 °');
      await set(6);
      assert.equal((await values())[0], '85 °');
      await select(2);
      assert.deepEqual((await values()).slice(0,2), ['65 °','6']);
    }
  }
  const errors = await lab.evaluate(el => {
    const svg = el.querySelector('svg');
    const limits = svg.viewBox.baseVal;
    const broken = [...svg.querySelectorAll('text')].filter(t => {
      const b = t.getBBox();
      return b.x < -1 || b.y < -1 || b.x+b.width > limits.width+1 || b.y+b.height > limits.height+1;
    }).map(t=>t.textContent);
    if (/NaN|Infinity/.test(svg.outerHTML)) broken.push('non-finite chart coordinate');
    if (el.scrollWidth > el.clientWidth+1) broken.push('chart width');
    return broken;
  });
  assert.deepEqual(errors, [], p.url());
  await lab.locator('summary').click();
  assert(await lab.locator('table').isVisible());
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),p.url());
}

async function manual(browser, l, product, width) {
  const root = origin + languages[l] + product + '/';
  const p = await pageFor(browser, width);
  try {
    for (const slug of ['', 'cookbook/']) {
      await p.goto(root + slug);
      const tiles = p.locator('.sector-cards a');
      assert.deepEqual(await tiles.evaluateAll(ns=>ns.map(n=>n.href)), sectors.map(t=>root+'cookbook/'+t.id+'/'));
      assert.deepEqual(await tiles.locator('strong').allTextContents(), sectors.map(t=>t.label[l]));
      assert(await tiles.evaluateAll(ns=>ns.every(n=>n.scrollWidth<=n.clientWidth+1 && n.querySelector('use').getBBox().width>0)));
    }
    for (const track of sectors) {
      await p.goto(root + 'cookbook/' + track.id + '/');
      await p.evaluate(()=>document.fonts.ready);
      await exercise(p, track);
      const other = product==='neo' ? 'dbms' : 'neo';
      assert(await p.locator('article a[href^="'+languages[l]+other+'/cookbook/'+track.id+'/"]').count()>=1);
      if (product==='neo') assert.equal(await p.locator('article img[src="/images/examples/'+track.id+'.png"]').count(),1);
    }
    console.log(l, product, width, 'home, cookbook and six interactive exercises');
  } finally {
    await p.close();
  }
}

(async () => {
  const browser=await chromium.launch();
  try {
    const p=await pageFor(browser, 320, false);
    for (const name of ['all', ...sectors.map(d=>d.id)]) {
      const file=name+'.zip';
      const r=await p.request.get(origin+'/assets/examples/'+file);
      assert.equal(r.status(),200);
      assert((await r.body()).equals(await fs.readFile(path.join(downloads,file))));
    }
    for (const l of Object.keys(languages)) {
      for (const product of ['neo','dbms']) {
        for (const t of sectors) {
          await p.goto(origin + languages[l] + product + '/cookbook/' + t.id + '/');
          assert(await p.locator('figure[data-sector-view] table').isVisible());
          assert.equal(await p.locator('.sector-lab tbody tr').count(),t.rows.length);
          assert(!await p.locator('[data-plot-ui]').isVisible());
          assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),p.url());
        }
      }
    }
    await p.close();
    console.log('7 ZIP downloads and 36 no-script fallbacks passed');
    for (const l of Object.keys(languages)) {
      await Promise.all(['neo','dbms'].flatMap(product=>[320,1440].map(width=>manual(browser,l,product,width))));
    }
  } finally {
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
