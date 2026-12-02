// Behavioral regression for the appointment form. Each case uses a private browser context;
// offline routes serve the current worktree without touching the owner's browser or records.
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');
process.env.OFFLINE = '1';
process.env.OUT = process.env.OUT || path.join(os.tmpdir(), 'mediheal-appointment-form-check');
const h = require('./audit-harness.cjs');

(async () => {
  const app = await h.boot(), results = [];
  async function choose(page, name, value) {
    await page.getByRole('button', { name, exact: true }).click();
    const options = page.getByRole('listbox', { name, exact: true }).getByRole('option');
    await (value ? options.filter({ hasText: new RegExp('^' + value + '$') }) : options.first()).click();
  }
  async function fill(page, { date = '09/01/2026', email = 'appointment.check@example.ph', dob = ['January', '15', '1990'] } = {}) {
    for (const [label, value] of Object.entries({ 'First name': 'Sweep', 'Middle initial': 'R', 'Last name': 'Appointment', 'Phone number': '+63 917 555 0198', Email: email, 'Street address': '12 Check Street, Quezon City', 'Blood pressure': '120/80', 'Temperature (°C)': '36.8', 'Weight (kg)': '70', 'Height (cm)': '170', 'Notes / main complaint': 'Preserve this appointment draft' })) {
      await page.getByLabel(label, { exact: false }).fill(value);
    }
    if (dob) for (const [i, label] of ['Birth month', 'Birth day', 'Birth year'].entries()) await choose(page, label, dob[i]);
    await choose(page, 'Sex', 'Female');
    await choose(page, 'Civil status', 'Single');
    await choose(page, /^Doctor assigned/);
    await choose(page, /^Appointment type/);
    await page.getByPlaceholder('MM/DD/YYYY').fill(date);
    await page.getByLabel(/^Time slot/).fill('12:30 AM');
  }
  const draft = page => page.locator('#af-booking').evaluate(form => ({
    inputs: Object.fromEntries([...form.querySelectorAll('input,textarea')].map(n => [n.id, n.value])),
    selects: Object.fromEntries([...form.querySelectorAll('.f-sel')].map(n => [n.id, n.querySelector('.v').textContent]))
  }));
  const stored = page => page.evaluate(() => localStorage.getItem('mh_appts_extra'));
  async function submit(page, keyboard = false) {
    const confirm = page.getByRole('button', { name: 'Confirm', exact: true });
    if (keyboard) await confirm.press('Enter');
    else await confirm.click();
    await page.waitForFunction(() => location.pathname.endsWith('/appointment-confirmed.html') || document.getElementById('msg')?.textContent.trim());
  }
  async function refused(page, pattern, field) {
    const before = await stored(page), entered = await draft(page);
    await submit(page);
    assert.equal(await stored(page), before, 'Invalid appointment was persisted and navigated to ' + page.url());
    assert.ok(page.url().endsWith('/appointment-form.html'), 'Rejected submit navigated away');
    assert.deepEqual(await draft(page), entered, 'Rejected submit lost entered values');
    const message = await page.locator('#msg').innerText();
    assert.match(message, pattern, 'Refusal must name the invalid field');
    assert.equal(await page.locator(field).getAttribute('aria-invalid'), 'true');
    const descriptions = (await page.locator(field).getAttribute('aria-describedby') || '').split(/\s+/);
    const visibleError = await page.evaluate(ids => ids.some(id => {
      const n = document.getElementById(id);
      return n && n.textContent.trim() && n.getClientRects().length && /real|valid|past|today/i.test(n.textContent);
    }), descriptions);
    assert.equal(visibleError, true, 'Invalid field needs a visible, associated error message');
    return { rejected: true, draftPreserved: true, message };
  }
  async function saved(page, keyboard = false) {
    await submit(page, keyboard);
    await page.waitForURL('**/appointment-confirmed.html');
    const rows = JSON.parse(await stored(page));
    assert.equal(rows.length, 1, 'Booking must save exactly once');
    return rows[0];
  }
  async function test(name, run, { timezoneId = 'Asia/Manila', width = 1440 } = {}) {
    const ctx = await app.browser.newContext({ timezoneId, viewport: { width, height: 1024 } });
    await h.installRoutes(ctx);
    const page = await ctx.newPage(), errors = [];
    page.setDefaultTimeout(5000);
    page.on('pageerror', error => errors.push(error.message));
    try {
      await page.goto(app.base + '/index.html', { waitUntil: 'load' });
      const auth = await page.evaluate(password => HIS.auth.attempt('superadmin@mediheal.test', password, true), h.DEMO);
      assert.equal(auth.ok, true, 'Private fixture login failed');
      await page.goto(app.base + '/appointment-form.html', { waitUntil: 'load' });
      await page.waitForFunction(() => typeof document.getElementById('af-booking')?.onsubmit === 'function');
      const detail = await run(page);
      assert.deepEqual(errors, [], 'Unexpected application script errors');
      results.push({ name, pass: true, detail });
      console.log('PASS ' + name);
    } catch (error) {
      results.push({ name, pass: false, error: error.message });
      console.log('FAIL ' + name + ': ' + error.message);
    } finally { await ctx.close(); }
  }
  try {
    await test('past appointment date 08/01/2020 is refused without saving', async page => {
      await fill(page, { date: '08/01/2020' });
      const result = await refused(page, /appointment date.*(past|today|later)/i, '#dt');
      await h.shot(page, 'past-date-refused');
      return result;
    });
    await test('impossible DOB February 31, 2026 is refused without saving', async page => {
      await fill(page, { dob: ['February', '31', '2026'] });
      const result = await refused(page, /date of birth.*(real|valid)/i, '#s-day .b');
      await h.shot(page, 'impossible-dob-refused');
      return result;
    });
    await test('malformed optional email not-an-email is refused without saving', async page => {
      await fill(page, { email: 'not-an-email' });
      const result = await refused(page, /email.*valid|valid.*email/i, '#em');
      await h.shot(page, 'malformed-email-refused');
      return result;
    });
    await test('blank optional email and DOB still allow a booking', async page => {
      await fill(page, { email: '', dob: null });
      const row = await saved(page);
      assert.equal(row.patientInfo.email, '');
      assert.deepEqual(row.patientInfo.dob, ['', '', '']);
      return { date: row.date, optionalFieldsBlank: true };
    });
    await test('valid leap-day DOB and email save their entered values', async page => {
      await fill(page, { dob: ['February', '29', '2024'] });
      const row = await saved(page);
      assert.deepEqual(row.patientInfo.dob, ['February', '29', '2024']);
      assert.equal(row.patientInfo.email, 'appointment.check@example.ph');
      assert.equal(row.patientInfo.phone, '+63 917 555 0198');
      return row;
    });
    await test('hospital calendar day and Manila time survive a western browser timezone', async page => {
      await fill(page, { date: '08/31/2026' });
      assert.equal(await page.locator('html').getAttribute('lang'), 'en-PH');
      const row = await saved(page);
      assert.equal(row.date, '2026-08-31');
      assert.equal(row.time, '00:30');
      assert.match(row.when, /Aug 31, 2026.*12:30 AM/);
      return { date: row.date, time: row.time, display: row.when };
    }, { timezoneId: 'America/Los_Angeles' });
    await test('failed storage keeps all inputs and permits a single successful retry', async page => {
      await fill(page);
      const before = await stored(page), entered = await draft(page);
      await page.evaluate(() => {
        window.__appointmentSetItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, value) {
          if (key === 'mh_appts_extra') throw new DOMException('Appointment regression quota fault', 'QuotaExceededError');
          return window.__appointmentSetItem.call(this, key, value);
        };
      });
      await submit(page);
      assert.ok(page.url().endsWith('/appointment-form.html'), 'Failed save left the form');
      assert.match(await page.locator('#msg').innerText(), /could not be saved|retry/i);
      assert.equal(await stored(page), before, 'Failed save persisted an appointment');
      assert.deepEqual(await draft(page), entered, 'Failed save lost the draft');
      await h.shot(page, 'save-failure-draft-phone');
      await page.evaluate(() => { Storage.prototype.setItem = window.__appointmentSetItem; });
      // The existing mobile storage banner overlaps the pointer target; Enter remains usable.
      const row = await saved(page, true);
      assert.equal(row.patientInfo.notes, 'Preserve this appointment draft');
      return { draftPreserved: true, retrySavedOnce: true };
    }, { width: 390 });
    h.save('results.json', results);
  } finally { await app.close(); }
  const summary = { passed: results.filter(r => r.pass).length, failed: results.filter(r => !r.pass).length, total: results.length, artifacts: h.OUT };
  console.log(JSON.stringify(summary));
  if (summary.failed) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
