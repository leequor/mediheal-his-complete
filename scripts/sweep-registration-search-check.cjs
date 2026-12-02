// Regression for digit-normalized registry lookup in the actual front-desk dialog.
// Test-first: the pre-fix page fails on digit-only mobile and PhilHealth searches.
process.env.PW = process.env.PW || 'C:/Users/nekoc/node_modules/playwright-core/index.js';
process.env.OFFLINE = '1';
const H = require('./audit-harness.cjs');
let passed = 0, failed = 0;
function check(name, condition, detail) {
  if (condition) { passed++; console.log('PASS ' + name); }
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : ' ' + JSON.stringify(detail))); }
}
(async () => {
  const app = await H.boot();
  try {
    const context = await H.context(app.browser, { width: 1440, height: 1024 });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await H.login(page, app.base, 'registration', false);
    await H.go(page, app.base, 'registration');
    await page.locator('#new').click();
    const query = page.locator('#fpq');
    await query.waitFor({ state: 'visible' });
    for (const [label, value] of [
      ['mobile digits without punctuation', '639175550142'],
      ['mobile local digits', '9175550142'],
      ['PhilHealth digits without punctuation', '123456789012'],
      ['formatted mobile search remains supported', '+63 917 555 0142']
    ]) {
      await query.fill(value);
      const result = page.locator('#fp-res');
      const text = (await result.textContent()) || '';
      check(label + ' finds the existing registry patient', text.includes('PT-99213') && text.includes('Isabel Geliz V. Ramos'), { value, text });
    }
    check('registry search produces no page errors', errors.length === 0, errors);
    await context.close();
  } finally { await app.close(); }
  console.log(passed + ' passed, ' + failed + ' failed');
  process.exitCode = failed ? 1 : 0;
})().catch(error => { console.error(error); process.exitCode = 1; });
