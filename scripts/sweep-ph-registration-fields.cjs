// Philippine registration conventions on both staff registration forms:
// Last / First / Middle / Suffix name order (PhilHealth PMRF), Sex, Barangay and City/Municipality,
// a Senior Citizen / PWD ID field, and those values saved into the shared patient registry.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const { chromium } = require(process.env.PW || 'playwright-core');
const OUT = process.env.OUT || path.join(os.tmpdir(), 'mediheal-ph-registration');
(async () => {
  const { startServer, signIn } = await import('./_harness.mjs');
  const app = await startServer(0), base = 'http://127.0.0.1:' + app.server.address().port;
  let browser; const results = [];
  const check = (name, pass, observed) => { results.push({ name, pass: !!pass, observed }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (observed === undefined ? '' : ' ' + JSON.stringify(observed))); };
  fs.mkdirSync(OUT, { recursive: true });
  try {
    browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' });
    for (const form of [{ page: 'registration-form.html', kind: 'Inpatient' }, { page: 'outpatient-form.html', kind: 'Outpatient' }]) {
      const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'en-PH', timezoneId: 'Asia/Manila' });
      const page = await context.newPage(); const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(base + '/index.html'); assert.equal((await signIn(page)).ok, true);
      await page.goto(base + '/' + form.page);
      const labels = await page.$$eval('.rf-sec:first-of-type .rf-l', els => els.map(e => e.textContent.replace('*', '').trim()));
      check(form.kind + ' name order is Last, First, Middle, Suffix', labels.slice(0, 4).join('|') === 'Last Name|First Name|Middle Name|Suffix', labels.slice(0, 4));
      check(form.kind + ' asks for Sex, not Gender', labels.includes('Sex') && !labels.includes('Gender'), labels.filter(l => /sex|gender/i.test(l)));
      check(form.kind + ' address has Barangay and City / Municipality', labels.includes('Barangay') && labels.includes('City / Municipality'), labels.filter(l => /barangay|city/i.test(l)));
      check(form.kind + ' records a Senior Citizen / PWD ID', await page.locator('#f-scid').count() === 1);
      const prov = await page.evaluate(() => { const i = document.getElementById('f-prov'), l = i && i.list; return l ? { n: l.options.length, cebu: [...l.options].some(o => o.value === 'Cebu'), ncr: [...l.options].some(o => o.value === 'Metro Manila') } : null; });
      check(form.kind + ' suggests all Philippine provinces plus Metro Manila', prov && prov.n === 83 && prov.cebu && prov.ncr, prov);
      check(form.kind + ' ZIP accepts four digits', await page.locator('#f-zip').getAttribute('maxlength') === '4');
      const v = { 'f-last': 'Dela Cruz', 'f-first': 'Juan', 'f-middle': 'Santos', 'f-suffix': 'Jr.', 'f-dob': '12/04/1950', 'f-phone': '0917 555 0911', 'f-street': '12 Mabini Street', 'f-brgy': 'Barangay San Roque', 'f-city': 'Quezon City', 'f-prov': 'Metro Manila', 'f-zip': '1103', 'f-scid': 'QC-SC-004512', 'f-adate': '02/09/2026', 'f-atime': '10:30 AM', 'f-reason': 'Follow-up consultation' };
      await page.evaluate(vals => Object.entries(vals).forEach(([id, value]) => { const e = document.getElementById(id); if (e) { e.value = value; e.dispatchEvent(new Event('input', { bubbles: true })); } }), v);
      check(form.kind + ' summary shows the Filipino name order with suffix', (await page.locator('#s-name').textContent()) === 'Juan S. Dela Cruz Jr.', await page.locator('#s-name').textContent());
      for (let i = 0; i < 30; i++) {
        const progressed = await page.evaluate(() => { for (const b of [...document.querySelectorAll('button.rf-sb')].filter(x => x.offsetWidth)) { if (!/please select/i.test(b.querySelector('.v').textContent)) continue; b.click(); const o = [...b.parentElement.querySelectorAll('.rf-p button')]; if (!o.length) { b.click(); continue; } o[0].click(); return true; } return false; });
        if (!progressed) break;
      }
      await page.evaluate(vals => Object.entries(vals).forEach(([id, value]) => { const e = document.getElementById(id); if (e && e.value !== value) { e.value = value; e.dispatchEvent(new Event('input', { bubbles: true })); } }), v);
      await page.screenshot({ path: path.join(OUT, form.page.replace('.html', '') + '-1440.png'), fullPage: true });
      await page.locator('#confirm').click();
      await page.waitForURL(u => u.pathname.endsWith('/registration.html'), { timeout: 8000 }).catch(() => null);
      const saved = await page.evaluate(() => { const p = HIS.registry.all().find(x => x.last === 'Dela Cruz' && x.first === 'Juan'); return p && { name: p.name, middle: p.middle, suffix: p.suffix, sex: p.sex, barangay: p.address && p.address.barangay, city: p.address && p.address.city, scid: p.seniorPwdId }; });
      check(form.kind + ' saves the PH identity fields to the registry', saved && saved.name === 'Juan S. Dela Cruz Jr.' && saved.middle === 'Santos' && saved.suffix === 'Jr.' && saved.barangay === 'Barangay San Roque' && saved.city === 'Quezon City' && saved.scid === 'QC-SC-004512' && !!saved.sex, saved);
      await page.goto(base + '/' + form.page);
      await page.evaluate(() => { const z = document.getElementById('f-zip'); z.value = '11'; z.dispatchEvent(new Event('input', { bubbles: true })); });
      await page.locator('#confirm').click();
      check(form.kind + ' flags a ZIP that is not four digits', await page.locator('#f-zip').getAttribute('aria-invalid') === 'true');
      check(form.kind + ' raises no browser exceptions', errors.length === 0, errors);
      await context.close();
    }
  } finally { if (browser) await browser.close(); await new Promise(r => app.server.close(r)); }
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
  assert.equal(results.filter(r => !r.pass).length, 0, 'Philippine registration field checks failed');
  console.log('PASS ' + results.length + ' Philippine registration assertions');
})().catch(e => { console.error(e.stack || e.message); process.exitCode = 1; });
