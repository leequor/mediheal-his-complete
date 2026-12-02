// Behavioral nursing regression: real registry/admission APIs and the vitals dialog.
// A private Chromium process and a fresh context per case leave owner storage untouched.
const assert = require('node:assert/strict');
const path = require('node:path');
const os = require('node:os');
process.env.PW = process.env.PW || require.resolve('playwright-core');
process.env.OFFLINE = '1';
process.env.OUT = process.env.OUT || path.join(os.tmpdir(), 'mediheal-nursing-check');
const h = require('./audit-harness.cjs');

(async () => {
  const app = await h.boot(), results = [];
  const go = (p, slug) => p.goto(app.base + '/' + slug, { waitUntil: 'load' });
  const vitals = p => p.locator('.info-record-section').filter({ has: p.getByRole('heading', { name: 'Vitals chart · today', exact: true, includeHidden: true }) });
  async function test(name, fn) {
    const ctx = await h.context(app.browser), p = await ctx.newPage(), errors = [];
    p.setDefaultTimeout(5000);
    p.on('pageerror', e => errors.push(e.message));
    try {
      await h.login(p, app.base, 'superadmin', false);
      const detail = await fn(p);
      assert.deepEqual(errors, [], 'Browser exceptions');
      results.push({ name, pass: true, detail });
      console.log('PASS ' + name);
    } catch (error) {
      results.push({ name, pass: false, error: error.message });
      console.log('FAIL ' + name + '\n' + error.message);
      await h.shot(p, 'failure-' + results.length);
    } finally { await ctx.close(); }
  }
  async function inpatient(p) {
    await go(p, 'admissions.html');
    const made = await p.evaluate(() => {
      const registered = HIS.registry.register({ id: HIS.registry.nextMrn(), name: 'Nursing Sweep Patient', dob: '1990-01-01', type: 'Inpatient', details: {} });
      if (!registered.ok) return { registered };
      const bed = HIS.admissions.bedBoard().find(b => b.status === 'available');
      const admission = HIS.admissions.admit({ patientId: registered.patient.id, bedId: bed.id, diagnosis: 'Synthetic nursing regression observation' });
      return { registered, admission };
    });
    assert.equal(made.registered.ok, true, JSON.stringify(made));
    assert.equal(made.admission.ok, true, JSON.stringify(made));
    const id = made.registered.patient.id;
    await nursing(p, id);
    assert.equal(await p.evaluate(id => HIS.vitals.latest(id), id), null, 'New chart must have no fabricated vitals');
    assert.deepEqual(await p.evaluate(id => HIS.nursing.pts.find(x => x.id === id).rec.vit, id), [['Observations', 'Not recorded']]);
    return id;
  }
  async function nursing(p, id) {
    const login = await p.evaluate(pw => HIS.auth.attempt('nurse@mediheal.test', pw, true), h.DEMO);
    assert.equal(login.ok, true, JSON.stringify(login));
    await go(p, 'nursing.html?id=' + encodeURIComponent(id));
    await p.getByRole('heading', { name: 'Nursing care record', exact: true }).waitFor();
    assert.equal(await p.evaluate(() => HIS.ncState.sel), id);
  }
  async function fillVitals(p, bp = '121/81') {
    await p.getByRole('button', { name: 'Record vitals', exact: true }).click();
    // These legacy dialog inputs have no programmatic label; data-i is their stable field key.
    for (const [i, value] of ['' + bp, '71 bpm', '36.7 °C', '99%', '2 of 10', 'Synthetic nursing sweep'].entries()) {
      await p.locator('#tpmodal [data-i="' + i + '"]').fill(value);
    }
  }
  async function saveVitals(p, bp) {
    await fillVitals(p, bp);
    await p.getByRole('button', { name: 'Save vitals', exact: true }).click();
    await p.getByRole('dialog', { name: 'Record vitals', exact: true }).waitFor({ state: 'detached' });
  }
  async function chart(p, id) {
    return { ...await p.evaluate(id => ({ latest: HIS.vitals.latest(id), count: HIS.vitals.list(id).length, rows: HIS.nursing.pts.find(x => x.id === id).rec.vit }), id), rendered: await vitals(p).innerText() };
  }
  async function latestShown(p, id, bp) {
    const seen = await chart(p, id);
    assert.equal(seen.latest.bp, bp, 'Canonical observation was not saved: ' + JSON.stringify(seen));
    assert.equal(seen.latest.hr, '71');
    assert.equal(seen.latest.temp, '36.7');
    assert.equal(seen.latest.spo2, '99');
    console.log('EVIDENCE ' + JSON.stringify(seen));
    assert.equal(seen.rows.filter(row => row[1].includes('BP ' + bp)).length, 1, 'Stored latest exists but nursing record omits or duplicates it: ' + JSON.stringify(seen));
    for (const value of ['BP ' + bp, 'HR 71', '36.7 °C', 'SpO₂ 99%']) assert.ok(seen.rendered.includes(value), 'Rendered vitals omit ' + value + ': ' + JSON.stringify(seen));
    assert.equal(seen.rows.some(row => row[0] === 'Observations' && row[1] === 'Not recorded'), false, 'Recorded chart still claims no observations');
    return seen;
  }
  async function snapshot(p, id) {
    return p.evaluate(id => ({
      records: Object.entries(localStorage).filter(([k]) => k.startsWith('mh_') && !/session/.test(k)).sort(([a], [b]) => a.localeCompare(b)),
      chart: HIS.nursing.pts.find(x => x.id === id).rec,
      counters: { doses: HIS.ncState.doses, vitDue: HIS.ncState.vitDue, vitDone: HIS.ncState.vitDone }
    }), id);
  }
  try {
    await test('new inpatient renders saved vitals immediately and after reload', async p => {
      const id = await inpatient(p);
      await saveVitals(p, '121/81');
      const first = await latestShown(p, id, '121/81');
      assert.equal(first.count, 1);
      await h.shot(p, 'new-inpatient-vitals');
      await p.reload({ waitUntil: 'load' });
      await latestShown(p, id, '121/81');
      return { id, observations: first.count };
    });
    await test('new inpatient repeated saves replace the latest row without duplicates', async p => {
      const id = await inpatient(p);
      await saveVitals(p, '121/81');
      const before = await chart(p, id);
      await saveVitals(p, '122/82');
      const after = await latestShown(p, id, '122/82');
      assert.equal(after.count, 2);
      assert.equal(after.rows.length, before.rows.length, 'Second observation duplicated the display row');
      await p.reload({ waitUntil: 'load' });
      assert.equal((await latestShown(p, id, '122/82')).rows.length, after.rows.length);
      return { observations: after.count, chartRows: after.rows.length };
    });
    await test('existing inpatient chart keeps the latest reading after repeated saves', async p => {
      const id = 'PT-99213';
      await nursing(p, id);
      const original = await chart(p, id);
      await saveVitals(p, '121/81');
      await latestShown(p, id, '121/81');
      await saveVitals(p, '122/82');
      const after = await latestShown(p, id, '122/82');
      assert.equal(after.count, original.count + 2);
      assert.equal(after.rows.length, original.rows.length, 'Existing chart grew duplicate latest rows');
      await h.shot(p, 'existing-inpatient-vitals');
      await p.reload({ waitUntil: 'load' });
      await latestShown(p, id, '122/82');
      return { observations: after.count, chartRows: after.rows.length };
    });
    await test('reopening an existing nursing record reads canonical latest API observation', async p => {
      const id = await inpatient(p);
      // Persist the honest empty chart through the real progress-note UI, as an older saved chart.
      await p.getByRole('button', { name: 'Add note', exact: true }).click();
      await p.locator('#tpmodal [data-i="4"]').fill('Synthetic note before observations');
      await p.getByRole('button', { name: 'Save note', exact: true }).click();
      await p.getByRole('dialog', { name: 'Add progress note', exact: true }).waitFor({ state: 'detached' });
      const saved = await p.evaluate(id => HIS.vitals.record(id, { bp: '121/81', hr: '71', temp: '36.7', spo2: '99' }), id);
      assert.equal(saved.ok, true, JSON.stringify(saved));
      await p.reload({ waitUntil: 'load' });
      return latestShown(p, id, '121/81');
    });
    for (const existing of [false, true]) for (const key of ['mh_vitals', 'mh_nursing_state']) {
      await test((existing ? 'existing' : 'new') + ' inpatient rolls back failed ' + key + ' save and retries once', async p => {
        const id = existing ? 'PT-99213' : await inpatient(p);
        if (existing) await nursing(p, id);
        // Initialise read-owned seed state before comparing every durable record and audit entry.
        await p.evaluate(() => { HIS.vitals.all(); HIS.audit.list(); });
        await fillVitals(p, '121/81');
        const before = await snapshot(p, id), rendered = await vitals(p).innerText();
        await p.evaluate(key => {
          window.__nursingNativeSet = Storage.prototype.setItem;
          Storage.prototype.setItem = function (k, v) {
            if (k === key) throw new DOMException('Synthetic nursing quota fault', 'QuotaExceededError');
            return window.__nursingNativeSet.call(this, k, v);
          };
        }, key);
        await p.getByRole('button', { name: 'Save vitals', exact: true }).click();
        await p.waitForFunction(() => /could not be saved|not saved|retry/i.test(document.querySelector('.tp-tip')?.textContent || ''));
        assert.equal(await p.getByRole('dialog', { name: 'Record vitals', exact: true }).count(), 1, 'Failed save closed the draft');
        assert.equal(await p.locator('#tpmodal [data-i="0"]').inputValue(), '121/81');
        assert.deepEqual(await snapshot(p, id), before, 'Failed save leaked a chart, counter, observation or audit mutation');
        assert.equal(await vitals(p).innerText(), rendered, 'Failed save changed visible observations');
        await p.evaluate(() => { Storage.prototype.setItem = window.__nursingNativeSet; });
        await p.getByRole('button', { name: 'Save vitals', exact: true }).click();
        await p.getByRole('dialog', { name: 'Record vitals', exact: true }).waitFor({ state: 'detached' });
        const after = await latestShown(p, id, '121/81');
        await p.reload({ waitUntil: 'load' });
        await latestShown(p, id, '121/81');
        return { id, failedKey: key, rolledBack: true, observations: after.count };
      });
    }
  } finally { h.save('results.json', results); await app.close(); }
  const summary = { passed: results.filter(r => r.pass).length, failed: results.filter(r => !r.pass).length, total: results.length, artifacts: h.OUT };
  console.log(JSON.stringify(summary));
  if (summary.failed) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
