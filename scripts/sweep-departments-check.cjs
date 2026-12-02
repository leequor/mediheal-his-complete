// Department accessibility and empty-search regression.
process.env.PW = process.env.PW || 'C:/Users/nekoc/node_modules/playwright-core/index.js';
process.env.OFFLINE = '1';
const H = require('./audit-harness.cjs');
let passed = 0, failed = 0;
function check(name, condition, detail) { if (condition) { passed++; console.log('PASS ' + name); } else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : ' ' + JSON.stringify(detail))); } }
function ratio(fg, bg) { const parse = x => { const nums = x.match(/\d+(?:\.\d+)?/g).map(Number); const alpha = x.startsWith('rgba') ? nums[3] : 1; const rgb = nums.slice(0, 3).map(v => v / 255); if (alpha === 0) return [1, 1, 1]; return rgb.map(v => alpha * v + (1 - alpha)); }; const l = c => c <= .03928 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); const a = parse(fg).map(l), b = parse(bg).map(l); const la = .2126*a[0]+.7152*a[1]+.0722*a[2], lb = .2126*b[0]+.7152*b[1]+.0722*b[2]; return (Math.max(la,lb)+.05)/(Math.min(la,lb)+.05); }
(async () => { const app = await H.boot(); try {
  const context = await H.context(app.browser, {width: 1440, height: 1024}); const page = await context.newPage(); const errors=[]; page.on('pageerror', e => errors.push(e.message));
  await H.login(page, app.base, 'superadmin', false); await page.goto(app.base + '/departments.html#cardiology', {waitUntil:'load'}); await page.waitForTimeout(120);
  await page.locator('#dpq').fill('qzzzz-not-a-member'); await page.waitForTimeout(40);
  const state = await page.evaluate(() => { const empty=document.querySelector('.dp-detail-empty'); const rows=[...document.querySelectorAll('.dp-row')]; const sample=document.querySelector('.dp-dm'); const cs=sample && getComputedStyle(sample); return {emptyVisible:!!empty && !empty.hidden, emptyText:empty?.textContent || '', visibleRows:rows.filter(r=>!r.hidden).length, color:cs?.color || '', background:cs?.backgroundColor || 'rgb(255, 255, 255)'}; });
  check('department detail search shows a no-results message', state.emptyVisible && /no doctors match/i.test(state.emptyText), state); check('department detail search hides all unmatched rows', state.visibleRows===0,state); check('department secondary text meets 4.5:1 against its background', ratio(state.color,state.background)>=4.5,{ratio:ratio(state.color,state.background),color:state.color,background:state.background}); check('department search has no page errors',errors.length===0,errors); await context.close();
 } finally { await app.close(); } console.log(passed+' passed, '+failed+' failed'); process.exitCode=failed?1:0; })().catch(e=>{console.error(e);process.exitCode=1});
