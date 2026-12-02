// Accessible bypass navigation for the fixed staff shell and each patient-portal view.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PW || 'playwright-core');
const fs = require('node:fs'), path = require('node:path');
const WITHOUT = process.argv.includes('--without-fix');
(async () => {
  const { startServer, signIn } = await import('./_harness.mjs');
  const app = await startServer(0), base = 'http://127.0.0.1:' + app.server.address().port;
  let browser;
  const results = [];
  function check(name, pass, observed) {
    results.push({ name, pass: !!pass, observed });
    console.log((pass ? 'PASS ' : 'FAIL ') + name + (observed === undefined ? '' : ' ' + String(observed)));
  }
  try {
    browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' });
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-PH', timezoneId: 'Asia/Manila' });
    const page = await context.newPage();
    if (WITHOUT) {
      // Remove only the new shell bypass in this disposable browser to prove the test detects its absence.
      const shell = fs.readFileSync(path.join(__dirname, '../assets/js/shell.js'), 'utf8');
      const lines = shell.split('\n'), kept = lines.filter(line => !line.includes("class='skip-link'"));
      assert.equal(lines.length - kept.length, 1, 'Expected one shell skip-link insertion');
      await page.route('**/assets/js/shell.js', route => route.fulfill({ contentType: 'text/javascript', body: kept.join('\n') }));
    }
    await page.goto(base + '/index.html');
    const login = await signIn(page);
    assert.equal(login.ok, true);
    await page.goto(base + '/settings.html');
    const staffSkip = page.getByRole('link', { name: 'Skip to main content' });
    check('staff shell exposes a named skip link and main landmark', await staffSkip.count() === 1 && await page.locator('#stage[role=main][tabindex="-1"]').count() === 1, await staffSkip.count());
    await page.keyboard.press('Tab');
    check('skip link is the first staff keyboard stop', await staffSkip.evaluate(el => el === document.activeElement));
    await staffSkip.click();
    check('staff skip focuses the main stage', await page.locator('#stage').evaluate(el => el === document.activeElement));

    // A URL fragment moves the browser's sequential-focus starting point to that section, so the
    // first-Tab check uses the fragment-free entry URL; the fragment route checks DOM order instead.
    await page.goto(base + '/portal.html');
    const portalSkip = page.getByRole('link', { name: 'Skip to main content' });
    await page.keyboard.press('Tab');
    check('skip link is the first portal keyboard stop', await portalSkip.evaluate(el => el === document.activeElement));
    await page.goto(base + '/portal.html#signup');
    check('patient portal exposes one active main landmark', await page.locator('.pt-view.on [data-main-content][role=main][tabindex="-1"]').count() === 1);
    check('skip link precedes every other focusable control', await page.evaluate(() => document.querySelector('a[href],button,input,select,textarea') === document.querySelector('.pt-skip')));
    await portalSkip.focus();
    const route = await page.evaluate(() => location.hash);
    await portalSkip.click();
    check('portal skip focuses current view without changing its route', await page.evaluate(() => location.hash) === route && await page.locator('#pt-signup').evaluate(el => el === document.activeElement));
    await page.keyboard.press('Tab');
    check('portal keyboard navigation continues inside the current form', await page.evaluate(() => document.querySelector('#pt-signup').contains(document.activeElement) && document.activeElement !== document.querySelector('#pt-signup')));
    await page.goto(base + '/portal.html#signin');
    check('sign-in view has a main landmark and the hidden signup main is not exposed', await page.locator('.pt-view.on [data-main-content][role=main]').count() === 1 && await page.getByRole('main').count() === 1);
    await page.goto(base + '/portal.html#landing');
    check('landing view has one active main landmark', await page.getByRole('main').count() === 1);

    assert.equal(results.filter(result => !result.pass).length, 0, 'Skip-navigation checks failed');
    console.log('PASS ' + results.length + ' skip-navigation assertions');
    await context.close();
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => app.server.close(resolve));
  }
})().catch(error => { console.error(error.stack || error); process.exitCode = 1; });
