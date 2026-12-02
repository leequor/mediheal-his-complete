// Real currency glyph bounds, not only block boxes: html overflow-x:hidden can conceal clipping.
// Uses the established local preview and disposable browser storage; never writes owner data.
// PW=<playwright-core> BASE=http://127.0.0.1:8770 node scripts/sweep-reports-layout-check.cjs [--proof]
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { chromium } = require(process.env.PW || 'playwright-core');
const BASE = process.env.BASE || 'http://127.0.0.1:8770';
const OUT = process.env.OUT || path.join(os.tmpdir(), 'mediheal-reports-layout');
const widths = [1440, 1200, 1000, 800, 700, 640, 601, 600, 440, 414, 390, 381, 380, 360, 320];
const css = fs.readFileSync(path.join(__dirname, '../assets/css/responsive.css'), 'utf8');
const previousCss = css.split(String.fromCharCode(10)).filter(line => !line.includes('body[data-page="reports"] .ad-kpi') && !line.includes('Keep long currency figures')).join(String.fromCharCode(10));

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-PH', timezoneId: 'Asia/Manila' });
  const page = await ctx.newPage(), errors = [], results = [];
  let activeCss = css;
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/assets/css/responsive.css', route => route.fulfill({ contentType: 'text/css', body: activeCss }));
  async function load(width) {
    await page.setViewportSize({ width, height: 900 });
    const response = await page.goto(BASE + '/reports.html', { waitUntil: 'load' });
    assert.equal(response.status(), 200, 'Report route responds successfully');
    assert.equal(new URL(page.url()).pathname, '/reports.html', 'Report route must not redirect to sign-in');
    await page.evaluate(() => document.fonts.ready);
    const rendered = await page.evaluate(() => ({ page: document.body.dataset.page, grids: document.querySelectorAll('.ad-kpis').length, cards: document.querySelectorAll('.ad-kpi').length, values: document.querySelectorAll('.ad-kpi .v').length }));
    assert.deepEqual(rendered, { page: 'reports', grids: 2, cards: 7, values: 7 }, 'Both populated report sections must be present');
  }
  const measure = () => page.evaluate(() => {
    const problems = [], stages = document.querySelectorAll('.stage');
    stages.forEach(stage => { if (stage.scrollWidth > stage.clientWidth + 1) problems.push('stage scrolls ' + stage.scrollWidth + '/' + stage.clientWidth); });
    document.querySelectorAll('.ad-kpis').forEach((grid, gridIndex) => {
      const bounds = grid.getBoundingClientRect(), cs = getComputedStyle(grid);
      const columns = cs.gridTemplateColumns.split(' ').filter(x => parseFloat(x) > 0).length;
      if (innerWidth <= 380 && columns !== 1) problems.push('grid ' + gridIndex + ' must have one column');
      grid.querySelectorAll('.ad-kpi').forEach((card, index) => {
        const r = card.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) problems.push('report card is hidden');
        if (r.left < bounds.left - 1 || r.right > bounds.right + 1 || r.right > innerWidth + 1) problems.push('card ' + gridIndex + '/' + index + ' exceeds grid or viewport');
        card.querySelectorAll('.l,.v,.d').forEach(el => {
          const range = document.createRange(); range.selectNodeContents(el);
          for (const glyph of range.getClientRects()) {
            if (glyph.left < r.left - 1 || glyph.right > r.right + 1 || glyph.right > innerWidth + 1) problems.push(el.textContent.trim() + ' text exceeds card');
          }
        });
      });
    });
    return { width: innerWidth, problems };
  });
  try {
    fs.mkdirSync(OUT, { recursive: true });
    await page.goto(BASE + '/index.html');
    const demo = fs.readFileSync(path.join(__dirname, '_harness.mjs'), 'utf8').match(/HIS\.auth\.attempt\('superadmin@mediheal\.test', '([^']+)'/)[1];
    const signedIn = await page.evaluate(pw => HIS.auth.attempt('superadmin@mediheal.test', pw, true), demo);
    assert.equal(signedIn.ok, true, 'Synthetic administrator sign-in');
    if (process.argv.includes('--proof')) {
      activeCss = previousCss; await load(390);
      const before = await measure();
      assert.ok(before.problems.length > 0, 'Original report layout must reproduce clipping');
      console.log('RED original 390px: ' + before.problems.join('; '));
      activeCss = css;
    }
    for (const width of widths) {
      await load(width);
      const measured = await measure(); results.push(measured);
      console.log((measured.problems.length ? 'FAIL ' : 'PASS ') + width + 'px: ' + (measured.problems.join('; ') || 'cards and currency text fit'));
      if ([390, 320].includes(width)) await page.screenshot({ path: path.join(OUT, 'reports-' + width + '.png'), fullPage: true, animations: 'disabled' });
    }
    activeCss = previousCss; await load(1440);
    const desktopBefore = await page.screenshot({ fullPage: true, animations: 'disabled' });
    activeCss = css; await load(1440);
    const desktopAfter = await page.screenshot({ fullPage: true, animations: 'disabled' });
    assert.ok(desktopBefore.equals(desktopAfter), 'Report repair must leave 1440px desktop pixels unchanged');
    console.log('PASS 1440px desktop screenshot is byte-identical with repair removed');
    if (process.argv.includes('--proof')) {
      activeCss = previousCss; await load(390);
      assert.ok((await measure()).problems.length > 0, 'Removing repair must reproduce clipping again');
      console.log('RED AGAIN removing report repair reproduces clipping');
    }
    fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ results, errors }, null, 2));
    assert.deepEqual(errors, [], 'Browser exceptions');
    assert.deepEqual(results.filter(r => r.problems.length), [], 'Report layout failures');
    console.log('PASS ' + results.length + ' viewports, real glyph containment and desktop preservation');
  } finally { await ctx.close(); await browser.close(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
