// A proposal flag must not label a date-effective price as inactive.
// Real configuration form and pricing store; disposable browser state only.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const { chromium } = require(process.env.PW || 'playwright-core');
const OUT = process.env.OUT || path.join(os.tmpdir(), 'mediheal-tariff-date-contract');
(async () => {
  const { startServer, signIn } = await import('./_harness.mjs');
  const app = await startServer(0), base = 'http://127.0.0.1:' + app.server.address().port;
  let browser;
  const results = [];
  function check(name, pass, observed) {
    results.push({ name, pass: !!pass, observed });
    console.log((pass ? 'PASS ' : 'FAIL ') + name + ' ' + JSON.stringify(observed));
  }
  try {
    browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' });
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'en-PH', timezoneId: 'Asia/Manila' });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    if (process.argv.includes('--without-fix')) {
      const source = fs.readFileSync(path.join(__dirname, '../assets/js/settings-page.js'), 'utf8');
      const fixed = `          "<span><span class='badge ok'>Active</span></span>" +`;
      const original = `          "<span>" + (t.proposed ? "<span class='badge warn'>Proposed</span>" : "<span class='badge ok'>Active</span>") + '</span>' +`;
      assert.equal(source.split(fixed).length, 2, 'Expected one tariff state display');
      await page.route('**/assets/js/settings-page.js', r => r.fulfill({ contentType: 'text/javascript', body: source.replace(fixed, original) }));
    }
    await page.goto(base + '/index.html');
    assert.equal((await signIn(page)).ok, true);
    await page.goto(base + '/settings.html');
    const before = await page.evaluate(() => JSON.stringify(HIS.tariffs.history('CONS-MED')));
    async function price(code, amount, date) {
      await page.getByRole('button', { name: '+ New price', exact: true }).click();
      await page.locator('#cfCode').selectOption(code);
      await page.locator('#cfPrice').fill(amount);
      await page.locator('#cfFrom').fill(date);
      await page.locator('#cfProp').selectOption('1');
      await page.locator('.ac-bg button[type=submit]').click();
      await page.locator('#cfFrom').waitFor({ state: 'detached' });
    }
    await price('CONS-MED', '1775', '2026-09-02');
    const dates = await page.evaluate(() => ({
      before: HIS.tariffs.priceFor('CONS-MED', '2026-09-01').price,
      on: HIS.tariffs.priceFor('CONS-MED', '2026-09-02').price,
      after: HIS.tariffs.priceFor('CONS-MED', '2026-09-03').price,
      priorRows: JSON.stringify(HIS.tariffs.history('CONS-MED').slice(0, -1))
    }));
    check('scheduled proposal leaves earlier price in force', dates.before === 1600, dates.before);
    check('proposal activates on its effective date', dates.on === 1775, dates.on);
    check('proposal remains effective after that date', dates.after === 1775, dates.after);
    check('earlier history rows remain unchanged', dates.priorRows === before, dates.priorRows === before);
    await price('CONS-GEN', '1325', '2026-08-31');
    const row = page.locator('.ad-tr').filter({ has: page.locator('[data-code="CONS-GEN"]') });
    const state = await row.locator('.badge').textContent();
    check('date-effective proposal is displayed as Active', state.trim() === 'Active', state);
    check('active displayed price agrees with store', (await row.innerText()).includes('1,325.00') && await page.evaluate(() => HIS.tariffs.priceFor('CONS-GEN', '2026-08-31').price === 1325), await row.innerText());
    await page.reload();
    check('effective state survives reload', (await row.locator('.badge').textContent()).trim() === 'Active', await row.locator('.badge').textContent());
    fs.mkdirSync(OUT, { recursive: true });
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: path.join(OUT, 'settings-' + width + '.png'), fullPage: true });
      await page.getByRole('button', { name: '+ New price', exact: true }).click();
      await page.screenshot({ path: path.join(OUT, 'new-price-' + width + '.png'), fullPage: true });
      await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    }
    check('workflow has no browser exceptions', errors.length === 0, errors);
    fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
    await context.close();
    assert.equal(results.filter(r => !r.pass).length, 0, 'Tariff date/UI contract failed');
    console.log('PASS ' + results.length + ' tariff date/UI assertions');
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => app.server.close(resolve));
  }
})().catch(e => { console.error(e.stack || e); process.exitCode = 1; });
