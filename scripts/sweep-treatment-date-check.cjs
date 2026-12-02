// Behavioural regression: real treatment dialogs and admissions in an isolated, non-Manila browser.
process.env.PW = process.env.PW || 'C:/Users/nekoc/node_modules/playwright-core/index.js';
process.env.OFFLINE = '1';
const H = require('./audit-harness.cjs');
let passed = 0, failed = 0;
function check(name, condition, detail) {
  if (condition) { passed++; console.log('PASS ' + name); }
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : ' ' + JSON.stringify(detail))); }
}
const cases = [
  { name: 'same-day morning admission', date: '2026-08-29', at: '2026-08-29T09:10:00+08:00' },
  { name: 'Manila date differs from UTC', date: '2026-08-29', admittedAt: '2026-08-28T16:10:00Z', at: '2026-08-28T16:10:00Z' },
  { name: 'last millisecond of Manila day', date: '2026-08-29', admittedAt: '2026-08-29T15:59:59.999Z', at: '2026-08-29T15:59:59.999Z' },
  { name: 'later Manila day stays at midnight', date: '2026-08-30', at: '2026-08-30T00:00:00+08:00' },
  { name: 'day before admission is rejected', date: '2026-08-28' }
];
(async () => {
  const app = await H.boot();
  async function scenario(kind) {
    const context = await app.browser.newContext({ viewport: { width: 1440, height: 1024 }, timezoneId: 'America/Los_Angeles' });
    await H.installRoutes(context);
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    try {
      await H.login(page, app.base, 'superadmin', false);
      await H.go(page, app.base, 'treatment');
      const baseline = await page.evaluate(() => Object.fromEntries(Object.entries(localStorage)));
      const inputs = kind === 'summary' ? cases.concat([
        { name: 'written calendar date', date: 'August 29, 2026', at: '2026-08-29T09:10:00+08:00' },
        { name: 'impossible date is rejected', date: 'Feb 30, 2026' }
      ]) : cases;
      for (const input of inputs) {
        const name = (kind === 'bed' ? 'transfer' : 'discharge') + ': ' + input.name;
        try {
          await page.evaluate(data => { localStorage.clear(); Object.entries(data).forEach(([key, value]) => localStorage.setItem(key, value)); }, baseline);
          await H.go(page, app.base, 'treatment');
          const before = await page.evaluate(admittedAt => {
            if (admittedAt) {
              const rows = HIS.admissions.all();
              rows.find(a => a.id === 'ADM-0001').admittedAt = admittedAt;
              HIS.store.set('mh_admissions', rows);
            }
            return HIS.admissions.byId('ADM-0001');
          }, input.admittedAt);
          if (kind === 'summary') await page.goto(app.base + '/treatment.html?modal=summary', { waitUntil: 'load' });
          else await page.locator('[data-modal="bed"]').click();
          await page.locator('#tpmodal [data-i="2"]').fill(input.date);
          if (kind === 'bed') await page.locator('#tpmodal [data-i="1"]').selectOption({ label: 'C-201 (Private)' });
          else await page.locator('#tpmodal [data-i="5"]').fill('Stable for discharge.');
          await page.locator('#tpmodal .tp-m-ok[data-ok="1"]').click();
          // The UI queues commands under this lock; wait for the save or validation to finish.
          await page.evaluate(() => navigator.locks.request('mediheal-record-write', () => true));
          const result = await page.evaluate(() => ({ admission: HIS.admissions.byId('ADM-0001'), modal: HIS.tpState.modal }));
          const after = result.admission;
          if (input.at) {
            check(name + ' is accepted', kind === 'bed' ? after.bedLabel === 'C-201' && after.transfers.length === before.transfers.length + 1 : after.status === 'discharged', result);
            const at = kind === 'bed' ? after.transfers.at(-1)?.at : after.discharge?.at;
            check(name + ' stores the correct instant', at === input.at, { expected: input.at, actual: at });
          } else {
            check(name + ' without mutation', JSON.stringify(after) === JSON.stringify(before) && result.modal === kind, result);
          }
        } catch (error) { check(name + ': completed', false, String(error.stack || error)); }
      }
      check(kind + ': no page errors', errors.length === 0, errors);
    } finally { await context.close(); }
  }
  try { await scenario('bed'); await scenario('summary'); }
  finally { await app.close(); }
  console.log(passed + ' passed, ' + failed + ' failed');
  process.exitCode = failed ? 1 : 0;
})().catch(error => { console.error(error); process.exitCode = 1; });
