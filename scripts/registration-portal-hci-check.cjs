// Local, isolated UI acceptance checks. No CDP connection or owner browser storage.
// PW=<playwright-core> BASE=http://127.0.0.1:8770 node scripts/registration-portal-hci-check.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require(process.env.PW || 'C:/Users/nekoc/node_modules/playwright-core/index.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8770';
const OUT = process.env.HCI_OUT || path.join(os.tmpdir(), 'mediheal-registration-portal-hci');
fs.mkdirSync(OUT, { recursive: true });
let passed = 0, failed = 0;
const measurements = [];
async function test(name, fn) {
  try { await fn(); passed++; console.log('PASS ' + name); }
  catch (error) { failed++; console.error('FAIL ' + name + ': ' + error.message); }
}
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, baseURL: BASE });
    const page = await context.newPage();
    page.setDefaultTimeout(2500);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/index.html');
    assert.equal(await page.evaluate(() => HIS.auth.attempt('reception@mediheal.test', 'MediHeal2026!', true).ok), true);
    await page.goto('/registration.html');
    // Seed once through the real owning store in this disposable browser context.
    await page.evaluate(() => {
      const template = HIS.registry.byId('PT-99213');
      const seeded = HIS.registry.all();
      const patients = seeded.concat(Array.from({length:1000-seeded.length}, (_, index) => { const i=index+seeded.length; return ({...template,
        id:'PT-HCI-' + String(i).padStart(4, '0'), name:'Synthetic Patient ' + String(i).padStart(4, '0'),
        first:'Synthetic', last:'Patient ' + i, mobile:'+63 917 ' + String(i).padStart(7, '0'),
        philhealth:{no:'99-' + String(i).padStart(9, '0') + '-1'},
        type:i % 2 ? 'Outpatient':'Inpatient', dept:i % 3 ? 'Cardiology':'Neurology',
        status:i % 5 ? 'Admitted':'Waiting', attention:i % 7 === 0
      }); }));
      HIS.store.set('mh_patients', patients);
      HIS.store.set('mh_regs_extra', []);
      HIS.store.set('mh_patient_requests', Array.from({length:61}, (_, i) => ({
        id:'RQ-HCI-' + String(i).padStart(3,'0'), patientId:patients[i].id, patientName:patients[i].name,
        field:'Mobile', text:'Synthetic correction number ' + i, status:'open', at:'2026-12-01T00:00:00Z'
      })));
    });
    await page.reload();
    await page.locator('#rows .rrow').first().waitFor();
    const original = await page.evaluate(() => JSON.stringify(HIS.registry.all()));
    const records = page.locator('#rows .rrow');
    const query = page.getByRole('searchbox', {name:'Search records'});
    const next = page.getByRole('button', {name:'Next page', exact:true});
    const previous = page.getByRole('button', {name:'Previous page', exact:true});
    const filter = async (id, value) => {
      await page.locator(id + ' .dd-btn').click();
      await page.locator(id + ' .dd-panel').getByRole('button', {name:value, exact:true}).click();
    };
    await test('1,000 patients render only 25 rows with clear range and page count', async () => {
      assert.equal(await records.count(),25);
      assert.match(await page.locator('#reg-results').innerText(), /1–25 of 1,000 patients/);
      assert.match(await page.locator('#reg-page').innerText(), /Page 1 of 40/);
      assert.equal(await previous.isDisabled(),true);
    });
    await page.screenshot({path:path.join(OUT,process.env.BEFORE ? 'registration-before-desktop.png':'registration-desktop.png'),fullPage:false});
    if (await next.count()) {
      await test('all 40 pages contain each patient once in stored order', async () => {
        const ids=[];
        for(let n=0;n<40;n++) {
          ids.push(...await records.locator('.go-btn[data-id]').evaluateAll(nodes=>nodes.map(node=>node.dataset.id)));
          if(n<39) await next.click();
        }
        assert.equal(ids.length,1000); assert.equal(new Set(ids).size,1000);
        assert.deepEqual(ids,JSON.parse(original).map(p=>p.id));
        assert.equal(await next.isDisabled(),true);
        await previous.click(); assert.match(await page.locator('#reg-page').innerText(),/Page 39 of 40/);
      });
    }
    await test('search finds final-page name and patient ID, resetting page',async()=>{
      await query.fill('Synthetic Patient 0999'); assert.equal(await records.count(),1);
      assert.match(await records.innerText(),/PT-HCI-0999/);
      if(await page.locator('#reg-page').count()) assert.match(await page.locator('#reg-page').innerText(),/Page 1 of 1/);
      await query.fill('PT-HCI-0998'); assert.equal(await records.count(),1);assert.match(await records.innerText(),/0998/);
    });
    await test('type, department, status and search combine across full dataset before paging',async()=>{
      await query.fill('Synthetic'); await page.locator('#tabs').getByRole('button',{name:'Outpatient',exact:true}).click();
      await query.fill('Synthetic'); await filter('#dd-dept','Cardiology'); await filter('#dd-stat','Admitted');
      const expected=JSON.parse(original).filter(p=>p.type==='Outpatient'&&p.dept==='Cardiology'&&p.status==='Admitted');
      assert.equal(await records.count(),25);
      assert.match(await page.locator('#reg-results').innerText(),new RegExp('of '+expected.length+' patients'));
      assert.deepEqual(await records.locator('[data-id]').evaluateAll(ns=>ns.map(n=>n.dataset.id)),expected.slice(0,25).map(p=>p.id));
      await next.click();
      await query.fill('PT-HCI-0997');assert.equal(await records.count(),1);assert.match(await records.innerText(),/0997/);
      assert.match(await page.locator('#reg-page').innerText(),/Page 1 of 1/);
    });
    await test('each filter resets a later page and preserves keyboard paging',async()=>{
      await query.fill('');await page.locator('#tabs').getByRole('button',{name:'All',exact:true}).click();
      await filter('#dd-dept','All Departments');await filter('#dd-stat','All Statuses');
      await next.focus();await page.keyboard.press('Enter');assert.match(await page.locator('#reg-page').innerText(),/Page 2 of 40/);
      await page.locator('#tabs').getByRole('button',{name:'Inpatient',exact:true}).click();assert.match(await page.locator('#reg-page').innerText(),/Page 1 of/);
      await next.click();await filter('#dd-dept','Cardiology');assert.match(await page.locator('#reg-page').innerText(),/Page 1 of/);
      await next.click();await filter('#dd-stat','Waiting');assert.match(await page.locator('#reg-page').innerText(),/Page 1 of/);
    });
    await test('no-match state has zero count and disabled pager',async()=>{
      await query.fill('no such patient anywhere');assert.equal(await records.count(),0);
      assert.match(await page.locator('#rows').innerText(),/No patients match/);
      assert.match(await page.locator('#reg-results').innerText(),/0 patients/);
      assert.equal(await next.isDisabled(),true);assert.equal(await previous.isDisabled(),true);
    });
    await query.fill('');await page.locator('#tabs').getByRole('button',{name:'All',exact:true}).click();
    await filter('#dd-dept','All Departments');await filter('#dd-stat','All Statuses');
    await test('duplicate guard finds a patient beyond the first rendered page',async()=>{
      await page.locator('#new').click();await page.getByRole('textbox',{name:'Search registry'}).fill('PT-HCI-0999');
      assert.match(await page.locator('#fp-res').innerText(),/PT-HCI-0999/);
      assert.match(await page.getByRole('link',{name:'Open profile',exact:true}).getAttribute('href'),/PT-HCI-0999/);
      assert.equal(await page.getByRole('link',{name:'New inpatient'}).getAttribute('href'),'registration-form.html');
      assert.equal(await page.getByRole('link',{name:'New outpatient'}).getAttribute('href'),'outpatient-form.html');
      await page.locator('.fp-x').click();
    });
    await test('last-page patient action opens the correct profile',async()=>{
      await query.fill('PT-HCI-0999');await records.getByRole('button',{name:'Open profile for Synthetic Patient 0999'}).click();
      await page.waitForURL('**/profile.html?id=PT-HCI-0999');
      assert.match(await page.locator('.pf-head').innerText(),/Synthetic Patient 0999/);
      await page.goto('/registration.html');await page.locator('#rows .rrow').first().waitFor();
    });
    await test('requests paginate after search and retain open/resolve/dismiss actions',async()=>{
      await page.locator('#tabs').getByRole('button',{name:/Requests/}).click();
      assert.equal(await records.count(),25);assert.match(await page.locator('#reg-page').innerText(),/Page 1 of 3/);
      await next.click();assert.equal(await records.count(),25);await next.click();assert.equal(await records.count(),11);
      assert.equal(await records.first().locator('[data-req-open]').count(),1);
      assert.equal(await records.first().getByRole('button',{name:'Resolve',exact:true}).count(),1);
      assert.equal(await records.first().getByRole('button',{name:'Dismiss',exact:true}).count(),1);
      await query.fill('Synthetic correction number 60');assert.equal(await records.count(),1);
      assert.match(await page.locator('#reg-page').innerText(),/Page 1 of 1/);
    });
    await test('request rows use request-specific labels on phones',async()=>{
      await page.setViewportSize({width:390,height:900});
      await page.waitForFunction(()=>document.querySelector('#rows .req-text')?.dataset.label==='Details');
      assert.equal(await records.first().locator('.req-text').getAttribute('data-label'),'Details');
      assert.equal(await page.locator('#dd-dept').isVisible(),false);assert.equal(await page.locator('#dd-stat').isVisible(),false);
      await page.screenshot({path:path.join(OUT,'registration-requests-390.png'),fullPage:false});
      await page.setViewportSize({width:1440,height:1000});
    });
    await test('pagination clamps after the request dataset shrinks',async()=>{
      await query.fill('');await next.click();await next.click();
      await page.evaluate(()=>HIS.store.set('mh_patient_requests',HIS.requests.all().slice(0,10)));
      await page.evaluate(()=>render());assert.match(await page.locator('#reg-page').innerText(),/Page 1 of 1/);assert.equal(await records.count(),10);
    });
    await test('zero open requests removes the request-count badge',async()=>{
      await page.evaluate(()=>{HIS.store.set('mh_patient_requests',HIS.requests.all().map(r=>({...r,status:'resolved'})));render();});
      assert.equal(await page.locator('#tabs .tab-n').isVisible(),false);
    });
    await test('presentation never mutates registry identities or order',async()=>assert.equal(await page.evaluate(()=>JSON.stringify(HIS.registry.all())),original));
    await page.locator('#tabs').getByRole('button',{name:'All',exact:true}).click();
    for(const width of [1440,1366,1024,768,390,320]) {
      await page.setViewportSize({width,height:900});
      await test('registration readable compact summary and reachable lookup at '+width,async()=>{
        const r=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth+1,summary:document.querySelector('#kpis').getBoundingClientRect().height,q:document.querySelector('#q').getBoundingClientRect().top}));
        measurements.push({view:'registration',width,...r});
        assert.equal(r.overflow,false);assert.ok(r.summary<=150,JSON.stringify(r));assert.ok(r.q<640,JSON.stringify(r));
      });
      if([1440,390].includes(width)) await page.screenshot({path:path.join(OUT,'registration-'+width+'.png'),fullPage:false});
    }
    await context.close();
    const patientContext=await browser.newContext({viewport:{width:1440,height:1000},baseURL:BASE,acceptDownloads:true});
    const portal=await patientContext.newPage();portal.setDefaultTimeout(2500);portal.on('pageerror',e=>errors.push(e.message));
    await portal.goto('/portal.html#signin');
    await portal.getByRole('textbox',{name:'Email address',exact:true}).fill('patient@mediheal.test');
    await portal.locator('#pt-signin input[name=password]').fill('MediHeal2026!');
    await portal.locator('#pt-signin button[type=submit]').click();
    await portal.waitForURL('**/portal.html#home');await portal.locator('#pt-stage .pt-card').first().waitFor();
    await test('portal retains the shared marble and blue gradient identity',async()=>{
      const r=await portal.evaluate(()=>({background:getComputedStyle(document.body).backgroundImage,header:getComputedStyle(document.querySelector('.pt-appbar')).backgroundImage,muted:getComputedStyle(document.querySelector('.pt-sub')).color}));
      assert.match(r.background,/background.jpg/);assert.match(r.header,/linear-gradient/);assert.equal(r.muted,'rgb(82, 107, 121)');
    });
    await test('overview first card is ledger-derived total due with statement link',async()=>{
      assert.equal(await portal.locator('#pt-stage .pt-card .l').first().innerText(),'Total amount due');
      const r=await portal.evaluate(()=>({shown:document.querySelector('#pt-stage .pt-card .n').textContent,expected:HIS.ledger.peso(HIS.registry.invoicesFor(HIS.auth.account().patientId).reduce((c,b)=>c+HIS.ledger.toCentavos(HIS.ledger.balanceOf(b)),0)/100)}));
      assert.equal(r.shown,r.expected);
      assert.equal(await portal.getByRole('link',{name:'View statement',exact:true}).getAttribute('href'),'#billing');
    });
    for(const width of [1440,1366,1024,768,390,320]) {
      await portal.setViewportSize({width,height:900});
      await test('amount due visually leads subordinate summaries without clipping at '+width,async()=>{
        const r=await portal.evaluate(()=>{const cs=[...document.querySelectorAll('#pt-stage .pt-card')];const a=cs[0].getBoundingClientRect(),b=cs[1].getBoundingClientRect();return {overflow:document.documentElement.scrollWidth>innerWidth+1,first:cs[0].querySelector('.l').textContent,top:a.top,otherTop:b.top,size:parseFloat(getComputedStyle(cs[0].querySelector('.n')).fontSize),otherSize:parseFloat(getComputedStyle(cs[1].querySelector('.n')).fontSize)};});
        measurements.push({view:'portal',width,...r});
        assert.equal(r.first,'Total amount due');assert.equal(r.overflow,false);assert.ok(r.top<r.otherTop);assert.ok(r.size>r.otherSize);
      });
      if([1440,390].includes(width)) await portal.screenshot({path:path.join(OUT,'portal-'+width+'.png'),fullPage:false});
    }
    await test('overview statement path opens own billing and downloads its statement',async()=>{
      await portal.getByRole('link',{name:'View statement',exact:true}).click();await portal.waitForURL('**#billing');
      await portal.getByRole('heading',{name:/Invoice BL-8801/}).waitFor();
      const downloadPromise=portal.waitForEvent('download');await portal.locator('[data-doc="statement:BL-8801"]').click();const dl=await downloadPromise;
      assert.equal(dl.suggestedFilename(),'statement_BL-8801.pdf');assert.equal(await dl.failure(),null);
    });
    await test('no registration or portal page errors',async()=>assert.deepEqual(errors,[]));
    await patientContext.close();
  } finally {await browser.close();}
  const result={checkedAt:new Date().toISOString(),passed,failed,base:BASE,fixturePatients:1000,screenshots:OUT,measurements};
  fs.writeFileSync(path.join(OUT,'results.json'),JSON.stringify(result,null,2));
  console.log(JSON.stringify(result));process.exitCode=failed?1:0;
})().catch(e=>{console.error(e);process.exitCode=1;});
