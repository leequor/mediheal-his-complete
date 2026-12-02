// Badges and text must stay inside their own column on the admin tables (a status badge once
// spilled into the Ordered column on Laboratory). Measures leaf elements against the next cell.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PW || 'playwright-core');
const PAGES = ['laboratory.html', 'pharmacy.html', 'claims.html', 'charges.html', 'admissions.html', 'accounts.html', 'settings.html', 'audit.html'];
(async () => {
  const { startServer, signIn } = await import('./_harness.mjs');
  const app = await startServer(0), base = 'http://127.0.0.1:' + app.server.address().port;
  const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' });
  const fails = [];
  try {
    for (const w of [1440, 1366, 1200, 1024]) {
      const page = await (await browser.newContext({ viewport: { width: w, height: 900 } })).newPage();
      await page.goto(base + '/index.html'); assert.equal((await signIn(page)).ok, true);
      for (const pg of PAGES) {
        await page.goto(base + '/' + pg); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(200);
        const bad = await page.evaluate(() => {
          const out = [];
          document.querySelectorAll('.ad-tr').forEach(row => {
            const cells = [...row.children];
            cells.forEach((cell, i) => {
              const next = cells[i + 1]; if (!next) return;
              const nr = next.getBoundingClientRect();
              cell.querySelectorAll('*').forEach(el => {
                if (el.children.length) return;
                const r = el.getBoundingClientRect();
                if (r.width && r.right > nr.left + 1 && r.left < nr.right && r.top < nr.bottom && r.bottom > nr.top) out.push(el.textContent.trim().slice(0, 30));
              });
            });
          });
          return out;
        });
        if (bad.length) fails.push(pg + ' ' + w + ': ' + bad.slice(0, 3).join(', '));
      }
    }
  } finally { await browser.close(); await new Promise(r => app.server.close(r)); }
  fails.forEach(f => console.log('FAIL ' + f));
  assert.equal(fails.length, 0, 'Table cells overlap their neighbours');
  console.log('PASS ' + PAGES.length * 4 + ' table page/width overlap checks');
})().catch(e => { console.error(e.message); process.exitCode = 1; });
