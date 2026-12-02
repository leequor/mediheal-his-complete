// Isolated appointment layout regression at the requested screen widths.
// Usage: BASE=http://127.0.0.1:8770 CDP=http://127.0.0.1:1 PW=C:/Users/nekoc/node_modules/playwright-core/index.js node scripts/appointment-layout-check.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(process.env.PW || 'C:/Users/nekoc/node_modules/playwright-core/index.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8770';
const OUT = path.resolve(process.env.OUT || 'qa/alignment-2026-12-02/appointment');
const widths = [1440, 1366, 1024, 768, 390, 320];

let browser, context;
(async () => {
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  context = await browser.newContext({ viewport: { width: 1440, height: 1024 }, timezoneId: 'Asia/Manila' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(BASE + '/index.html', { waitUntil: 'load' });
  const login = await page.evaluate(() => HIS.auth.attempt('superadmin@mediheal.test', 'MediHeal2026!', true));
  assert.equal(login.ok, true, 'Isolated preview login should work');
  const measurements = [];

  for (const width of widths) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(BASE + '/appointment-form.html', { waitUntil: 'load' });
    await page.waitForFunction(() => typeof document.getElementById('af-booking')?.onsubmit === 'function');
    const shot = await page.evaluate(w => {
      const box = s => { const r = document.querySelector(s).getBoundingClientRect(); return { x:r.x, y:r.y, width:r.width, height:r.height, right:r.right, bottom:r.bottom }; };
      const labels = [...document.querySelectorAll('.af-field label, .af-field .af-label')].map(n => ({ text:n.textContent.trim(), size:parseFloat(getComputedStyle(n).fontSize), height:n.getBoundingClientRect().height }));
      const controls = [...document.querySelectorAll('#af-booking input, #af-booking textarea, #af-booking .f-sel .b')].map(n => { const r=n.getBoundingClientRect(); return { id:n.id || n.closest('.f-sel')?.id || n.getAttribute('aria-label') || 'control', x:r.x, right:r.right, width:r.width, height:r.height }; });
      return { width:w, viewport:innerWidth, documentWidth:document.documentElement.scrollWidth, pageUrl:location.pathname, content:box('.af-content'), identity:box('#af-personal-title'), clinical:box('#af-clinical-title'), schedule:box('.af-appointment'), sections:[...document.querySelectorAll('.af-section')].map(n=>{const r=n.getBoundingClientRect();return{x:r.x,right:r.right,y:r.y,bottom:r.bottom,width:r.width}}), labels, controls };
    }, width);
    assert.equal(shot.pageUrl, '/appointment-form.html', width + 'px must stay on the booking form');
    assert.ok(shot.documentWidth <= width, width + 'px must not scroll horizontally (' + shot.documentWidth + 'px document)');
    assert.ok(shot.content.x >= -1 && shot.content.right <= width + 1, width + 'px form content must fit the viewport');
    assert.ok(shot.sections.every(s => s.x >= -1 && s.right <= width + 1), width + 'px sections must fit without clipping');
    assert.ok(shot.labels.every(l => l.size >= 12 && l.height >= 16), width + 'px field labels must remain readable');
    assert.ok(shot.controls.every(c => c.width >= 24 && c.height >= 40 && c.x >= -1 && c.right <= width + 1), width + 'px controls must remain visible and usable');
    if (width >= 1366) assert.ok(shot.schedule.width >= 440, width + 'px schedule panel should have room for doctor/date/time');
    if (width <= 1100) assert.ok(shot.schedule.y > shot.sections[1].bottom - 1, width + 'px schedule should follow identity and clinical information in reading order');
    await page.screenshot({ path: path.join(OUT, 'after-' + width + '.png'), fullPage: true });
    measurements.push({ width, scrollWidth:shot.documentWidth, contentWidth:Math.round(shot.content.width), scheduleWidth:Math.round(shot.schedule.width), scheduleY:Math.round(shot.schedule.y), fieldCount:shot.controls.length });
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(BASE + '/appointment-form.html', { waitUntil: 'load' });
  await page.getByRole('button', { name: /Doctor assigned/ }).focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#s-doc .b').getAttribute('aria-expanded'), 'true', 'Doctor picker opens with the keyboard');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#s-doc .b').getAttribute('aria-expanded'), 'false', 'Escape closes the doctor picker');
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await page.waitForFunction(() => {
    const msg = document.getElementById('msg');
    return msg && msg.textContent.trim() && getComputedStyle(msg).display !== 'none';
  });
  assert.ok(await page.locator('#msg').isVisible(), 'Invalid submission exposes a visible alert');
  assert.match(await page.locator('#msg').textContent(), /complete|date|time/i, 'Invalid submission explains what needs attention');
  assert.equal(await page.locator('#fn').getAttribute('aria-invalid'), 'true', 'Required first name is marked invalid');
  assert.equal(await page.locator('#dt').getAttribute('aria-invalid'), 'true', 'Required appointment date is marked invalid');
  assert.equal(await page.locator('#tm').getAttribute('aria-invalid'), 'true', 'Required appointment time is marked invalid');
  await page.screenshot({ path: path.join(OUT, 'after-390-validation.png'), fullPage: true });
  assert.deepEqual(errors, [], 'Appointment page must have no uncaught script errors');
  console.log(JSON.stringify({ passed: true, viewportCount: widths.length, widths: measurements, validation: 'visible invalid-date alert; required first-name/date/time marked invalid', keyboard: 'doctor list opens; Escape closes', screenshotDirectory: OUT }));
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
  if (context) await context.close().catch(() => {});
  if (browser) await browser.close().catch(() => {});
});
