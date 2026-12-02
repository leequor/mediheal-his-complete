// Behavioral coverage for shared sample imports and category-scoped portal navigation.
// Uses isolated browser storage; never writes to the owner's browser.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {startServer, openBrowser, signIn} from './_harness.mjs';
const app = await startServer(0), {browser} = await openBrowser();
app.base='http://127.0.0.1:'+app.server.address().port;
const out = process.env.OUT || 'C:/Users/nekoc/AppData/Local/Temp/opencode/portal-grouped-history';
fs.mkdirSync(out, {recursive:true});
let passed=0;
function check(name, value) { assert.ok(value, name); console.log('PASS '+name); passed++; }
async function ready(page) { await page.waitForFunction(()=>!!HIS.sampleActivity); await page.evaluate(()=>HIS.sampleActivity.ready); }
async function go(page, route) { await page.goto(app.base+'/'+route); await ready(page); }
try {
  const ctx=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'Asia/Manila',acceptDownloads:true});
  const page=await ctx.newPage(), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(app.base+'/portal.html');
  if (await page.evaluate(()=>!!HIS.sampleActivity)) await page.evaluate(()=>HIS.sampleActivity.ready);
  // This consumer assertion must fail on the pre-feature application, independently of API names.
  let appts=await page.evaluate(()=>HIS.registry.appointmentsFor('PT-99213'));
  check('existing patient acquires three completed shared historical appointments', appts.filter(a=>a.status==='Completed').length===3);
  await ready(page);
  const graph=await page.evaluate(()=>{
    const p='PT-99213', bills=HIS.registry.invoicesFor(p), past=bills.filter(b=>b.sampleKey);
    return {bills:past,tx:HIS.ledger.forPatient(p),enc:HIS.encounters.forPatient(p),charges:HIS.charges.forPatient(p),
      totals:HIS.ledger.totals(),balance:HIS.ledger.balanceOf(HIS.billing.byId('BL-8801')),invariants:HIS.ledger.invariants(),
      historical:past.map(b=>({id:b.id,total:HIS.ledger.invoiceAmount(b),paid:HIS.ledger.paidOf(b),balance:HIS.ledger.balanceOf(b)}))};
  });
  check('three historical invoices have independent opening amounts and are fully paid', JSON.stringify(graph.historical.map(b=>[b.total,b.paid,b.balance]))===JSON.stringify([[1500,1500,0],[1600,1600,0],[1200,1200,0]]));
  check('new historical services are not double charged', graph.charges.every(c=>!c.sampleKey)&&graph.balance===7360);
  check('hospital totals gain exactly 4300 billed and collected with unchanged outstanding',graph.totals.billed===165160&&graph.totals.collected===105000&&graph.totals.outstanding===60160);
  check('ledger invariants hold for imported historical payments',graph.invariants.length===0);
  check('date-filtered figures include only August historical billing',await page.evaluate(()=>{const t=HIS.ledger.totals({from:'2026-08-01'});return t.billed===162360&&t.collected===102200;}));
  check('historical payments retain their actual visit date and no current cashier attribution',graph.tx.filter(t=>t.sampleKey).every(t=>t.sampleKey.endsWith(t.at.slice(0,10))&&t.cashierId===null&&Number.isInteger(t.amount)));
  check('each completed encounter explicitly links its appointment and invoice',graph.bills.every(b=>graph.enc.some(e=>e.id===b.encounterId&&e.invoiceId===b.id&&e.appointmentId&&e.status==='completed')));
  const replay=await page.evaluate(async()=>{
    const keys=['mh_invoices','mh_encounters','mh_appts_extra','mh_tx','mh_audit'];
    const before=keys.map(k=>localStorage.getItem(k));
    await Promise.all([HIS.sampleActivity.ensure(),HIS.sampleActivity.ensure()]);
    return keys.every((k,i)=>localStorage.getItem(k)===before[i]);
  });
  check('concurrent replays leave graph and audit bytes unchanged',replay);
  const timelineOrder=await page.evaluate(()=>{
    HIS.auth.attempt('patient@mediheal.test','MediHeal2026!',true);
    const original=HIS.encounters.all();
    HIS.store.set('mh_encounters',original.concat([
      {id:'ENC-8000',patientId:'PT-99213',kind:'outpatient',status:'completed',openedAt:'2026-08-11T09:00:00+08:00'},
      {id:'ENC-9000',patientId:'PT-99213',kind:'outpatient',status:'completed',openedAt:'2026-08-11T17:30:00Z'}
    ]));
    const ids=HIS.patientHistory.visits('PT-99213').map(v=>v.encounterId);
    HIS.store.set('mh_encounters',original);
    return ids.indexOf('ENC-9000')<ids.indexOf('ENC-8000');
  });
  check('timeline sorts UTC instants by their displayed Manila calendar date',timelineOrder);
  await page.evaluate(()=>HIS.auth.attempt('superadmin@mediheal.test','MediHeal2026!',true));
  await go(page,'appointments.html');
  await page.locator('.a-pages button[data-p="2"]:not([aria-label])').click();
  const sampleAppt=await page.evaluate(()=>{const visible=[...document.querySelectorAll('.a-row')].map(row=>row.dataset.id);return HIS.appointmentStore.all().find(a=>a.sampleKey&&visible.includes(a.id))?.id;});
  await page.locator('.a-row[data-id="'+sampleAppt+'"] [data-edit]').click();
  const protectedIdentity=await page.locator('.modal-bg select[disabled]').count();
  check('shared historical appointment cannot be reassigned to another patient',protectedIdentity);
  const baseline=await page.evaluate(()=>Object.fromEntries(Object.entries(HIS.store.snapshot()).map(([k,v])=>{
    if (Array.isArray(v)) v=v.filter(r=>!r.sampleKey && !(r.entity || '').startsWith('sample-visit:'));
    return [k,v];
  })));
  async function fixture(values, route='portal.html') {
    const context=await browser.newContext();
    await context.addInitScript(values=>{
      if (localStorage.getItem('fixture-installed')) return;
      Object.entries(values).forEach(([k,v])=>localStorage.setItem(k,JSON.stringify(v)));
      localStorage.setItem('fixture-installed','1');
    },values);
    const p=await context.newPage();
    await p.goto(app.base+'/'+route);
    if (route!=='index.html') await ready(p);
    return {context,p};
  }
  // Existing nonempty storage: new imports must use unused IDs without touching owner records.
  const collision=structuredClone(baseline);
  collision.mh_appts_extra=[{id:'APT-0007',pt:'PT-99210',patient:'Owner fixture',status:'Pending',when:'Dec 2, 2026 • 09:00 AM',doctor:'Dr. Elsie Chen'}];
  collision.mh_invoices.push({id:'BL-8802',pt:'PT-99210',name:'Owner fixture',full:'Owner fixture',amount:123,date:'Dec 2, 2026',type:'Outpatient'});
  collision.mh_encounters.push({id:'ENC-0007',patientId:'PT-99210',kind:'outpatient',status:'completed',openedAt:'2026-10-01T09:00:00+08:00'});
  collision.mh_tx.push({id:'TX-0004',patientId:'PT-99210',invoiceId:'BL-8802',kind:'payment',amount:100,status:'posted',at:'2026-10-01T10:00:00+08:00',method:'Cash'});
  const legacy=await fixture(collision);
  check('returning browser preserves owner IDs and imports three distinct graphs',await legacy.p.evaluate(()=>HIS.billing.byId('BL-8802').amount===123&&HIS.registry.invoicesFor('PT-99213').length===4&&HIS.registry.appointmentsFor('PT-99210').some(a=>a.id==='APT-0007')&&HIS.encounters.byId('ENC-0007').patientId==='PT-99210'&&HIS.ledger.all().find(t=>t.id==='TX-0004').amount===100));
  const modified=await legacy.p.evaluate(async()=>{
    HIS.auth.attempt('superadmin@mediheal.test','MediHeal2026!',true);
    const bills=HIS.registry.invoicesFor('PT-99213').filter(b=>b.sampleKey);
    const bill=bills.find(b=>b.sampleKey.endsWith('2026-05-19'));
    const refund=HIS.ledger.refund({invoiceId:bills.find(b=>b.sampleKey.endsWith('2026-08-12')).id,amount:200,method:'Cash',notes:'Fixture refund'});
    const tx=HIS.ledger.forInvoice(bill.id)[0];
    const rows=HIS.ledger.all(); rows.find(t=>t.id===tx.id).status='void'; HIS.ledger.save(rows);
    const edits=HIS.store.get('mh_appt_state',{}),a=HIS.registry.appointmentsFor('PT-99213').find(a=>a.sampleKey);
    edits[a.id]={status:'Cancelled'}; HIS.store.set('mh_appt_state',edits);
    const invoiceRows=HIS.billing.all(); invoiceRows.find(b=>b.id===bill.id).notes='Owner edited note'; HIS.store.set('mh_invoices',invoiceRows);
    await HIS.sampleActivity.ensure();
    return refund.ok&&HIS.ledger.forPatient('PT-99213').filter(t=>t.kind==='refund').length===1&&HIS.ledger.forInvoice(bill.id).length===1&&HIS.ledger.forInvoice(bill.id)[0].status==='void'&&HIS.billing.byId(bill.id).notes==='Owner edited note'&&HIS.registry.appointmentsFor('PT-99213').find(r=>r.id===a.id).status==='Cancelled';
  });
  check('replaying import preserves voided payment, cancelled appointment and invoice edit',modified);
  const reset=await legacy.p.evaluate(async()=>{HIS.store.reset();await HIS.sampleActivity.ensure();return HIS.registry.appointmentsFor('PT-99213').filter(a=>a.sampleKey).length===3&&HIS.registry.invoicesFor('PT-99213').filter(b=>b.sampleKey).length===3;});
  check('reset reseeds without duplicating preserved imported appointments',reset);
  const partial=await legacy.p.evaluate(async()=>{
    const e=HIS.encounters.forPatient('PT-99213').find(e=>e.sampleKey);
    const before=e.id;
    HIS.store.set('mh_encounters',HIS.encounters.all().filter(r=>r.id!==before));
    const r=await HIS.sampleActivity.ensure();
    return r.ok&&HIS.encounters.byId(before)?.sampleKey===e.sampleKey;
  });
  check('partial graph restores missing encounter using its saved invoice reference',partial);
  const paymentRecovery=await legacy.p.evaluate(async()=>{
    const bill=HIS.billing.all().find(b=>b.sampleKey&&b.sampleKey.endsWith('2026-08-12'));
    const enc=HIS.encounters.all().find(e=>e.sampleKey===bill.sampleKey);
    const tx=HIS.ledger.samplePayment(bill.sampleKey);
    HIS.store.set('mh_invoices',HIS.billing.all().filter(b=>b.id!==bill.id));
    HIS.store.set('mh_encounters',HIS.encounters.all().filter(e=>e.id!==enc.id));
    const result=await HIS.sampleActivity.ensure();
    const restored=HIS.billing.byId(bill.id), restoredEncounter=HIS.encounters.forPatient('PT-99213').find(e=>e.sampleKey===bill.sampleKey);
    return result.ok&&restored&&restoredEncounter&&tx.invoiceId===restored.id&&HIS.ledger.samplePayment(bill.sampleKey).id===tx.id;
  });
  check('surviving historical payment recovers its original invoice ID',paymentRecovery);
  await legacy.context.close();
  for(const route of ['appointments.html','billing.html','reports.html','profile.html?id=PT-99213']) {
    const staff=await fixture(baseline,'index.html');
    await signIn(staff.p); await go(staff.p,route);
    check('shared history initializes with '+route+' as staff entry',await staff.p.evaluate(()=>HIS.registry.invoicesFor('PT-99213').filter(b=>b.sampleKey).length===3));
    await staff.context.close();
  }
  const blocked=structuredClone(baseline);blocked.mh_patients.find(p=>p.id==='PT-99213').ownerEntered=true;
  const owner=await fixture(blocked);
  check('owner-entered identity never receives fictional financial history',await owner.p.evaluate(()=>HIS.registry.invoicesFor('PT-99213').filter(b=>b.sampleKey).length===0));
  await owner.context.close();
  const failure=await browser.newContext();
  await failure.addInitScript(values=>{
    Object.entries(values).forEach(([k,v])=>localStorage.setItem(k,JSON.stringify(v)));
    const set=Storage.prototype.setItem;
    window.restoreWrites=()=>{Storage.prototype.setItem=set;};
    Storage.prototype.setItem=function(k,v){if(k==='mh_tx'&&v.includes('sampleKey'))throw new DOMException('Full','QuotaExceededError');return set.call(this,k,v);};
  },baseline);
  const failedPage=await failure.newPage();await go(failedPage,'portal.html');
  const failed=await failedPage.evaluate(async()=>({result:await HIS.sampleActivity.ready,bills:HIS.billing.all().filter(b=>b.sampleKey).length,appts:HIS.registry.appointmentsFor('PT-99213').filter(a=>a.sampleKey).length}));
  check('storage failure rolls back invoice and appointment additions',failed.result.ok===false&&failed.bills===0&&failed.appts===0);
  check('retry after storage recovers imports the complete graph once',await failedPage.evaluate(async()=>{window.restoreWrites();const r=await HIS.sampleActivity.ensure();return r.ok&&HIS.registry.invoicesFor('PT-99213').filter(b=>b.sampleKey).length===3;}));
  await failure.close();
  const retryContext=await browser.newContext();
  await retryContext.addInitScript(values=>{
    if(!sessionStorage.getItem('retry-fixture')) {
      Object.entries(values).forEach(([k,v])=>localStorage.setItem(k,JSON.stringify(v)));
      sessionStorage.setItem('retry-fixture','1');
    }
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){if(!sessionStorage.getItem('writes-restored')&&k==='mh_tx'&&v.includes('sampleKey'))throw new DOMException('Full','QuotaExceededError');return set.call(this,k,v);};
  },baseline);
  const retryPage=await retryContext.newPage();
  await retryPage.goto(app.base+'/index.html');await signIn(retryPage);await go(retryPage,'reports.html');
  await retryPage.locator('[data-sample-activity-retry]').waitFor();
  await retryPage.evaluate(()=>sessionStorage.setItem('writes-restored','1'));
  await retryPage.locator('[data-sample-activity-retry]').click();
  await retryPage.locator('[data-sample-activity-error]').waitFor({state:'detached'});
  await ready(retryPage);
  check('successful staff history retry refreshes report totals',await retryPage.evaluate(()=>document.body.innerText.includes(HIS.ledger.peso(HIS.ledger.totals().billed))));
  await retryContext.close();
  const broken=structuredClone(baseline), duplicate=structuredClone(broken.mh_encounters.find(e=>e.patientId==='PT-99213'));
  duplicate.id='ENC-9998';duplicate.sampleKey='isabel-history-v1:2026-08-12';broken.mh_encounters.push(duplicate);
  for(const route of ['appointments.html','billing.html','reports.html','profile.html?id=PT-99213']) {
    const damaged=await fixture(broken,'index.html');await signIn(damaged.p);await go(damaged.p,route);
    check('failed import is visible with retry on '+route,await damaged.p.locator('[data-sample-activity-error]').count()===1&&await damaged.p.locator('[data-sample-activity-retry]').count()===1);
    await damaged.context.close();
  }
  await page.evaluate(()=>HIS.auth.attempt('patient@mediheal.test','MediHeal2026!',true));
  await go(page,'portal.html#docs');
  for(const b of graph.bills) {
    const [download]=await Promise.all([page.waitForEvent('download'),page.locator('[data-doc="statement:'+b.id+'"]').click()]);
    check('historical invoice '+b.id+' downloads its actual PDF',download.suggestedFilename()==='statement_'+b.id+'.pdf'&&fs.readFileSync(await download.path(),'latin1').startsWith('%PDF'));
  }
  for(const tx of graph.tx.filter(t=>t.sampleKey)) {
    const [download]=await Promise.all([page.waitForEvent('download'),page.locator('[data-doc="receipt:'+tx.id+'"]').click()]);
    const pdf=fs.readFileSync(await download.path(),'latin1');
    check('historical payment '+tx.id+' downloads its linked receipt',download.suggestedFilename()==='receipt_'+tx.id+'.pdf'&&pdf.startsWith('%PDF')&&pdf.includes(tx.invoiceId));
  }
  await go(page,'portal.html#medical');
  check('medical record has three navigable groups',await page.locator('.pt-record-group > h2').count()===3);
  const care=await page.evaluate(()=>{
    const chart=HIS.patientHistory.get('PT-99213'), summary=document.querySelector('.pt-current-summary');
    const current=chart.encounters.find(e=>e.status==='open');
    const exposed=[...document.querySelectorAll('#pt-stage dt,#pt-stage dd')].filter(n=>!n.closest('details')).map(n=>n.textContent);
    return {summary:summary?.innerText || '',count:document.querySelectorAll('.pt-current-summary').length,
      expected:chart.present.filter(r=>['Reason for visit','Recorded diagnosis / plan','Recorded next step','Care team'].includes(r[0])),
      status:chart.patient.status,date:current&&HIS.format.date(current.openedAt),exposed,
      allergies:HIS.consult.pts.find(p=>p.id==='PT-99213').rec.s2.filter(r=>/allerg/i.test(r[0]))};
  });
  check('one prominent current summary retains canonical reason diagnosis next step and care team',care.count===1&&care.expected.every(r=>care.summary.includes(r[1])));
  check('summary identifies the actual recorded visit date and status',care.summary.includes(care.date)&&care.summary.includes(care.status));
  check('diagnosis is not repeated in equally prominent supporting care',care.exposed.filter(v=>v===care.expected.find(r=>r[0]==='Recorded diagnosis / plan')[1]).length===1);
  check('consultation allergy and severity remain outside closed details',care.allergies.every(r=>care.exposed.includes(r[1])));
  check('critical released result remains exposed',await page.getByRole('cell',{name:'Critical',exact:true}).isVisible()&&await page.getByRole('cell',{name:'0.42 ng/mL',exact:true}).isVisible());
  check('desktop secondary details start closed',await page.locator('details[data-secondary][open]').count()===0);
  const consultation=page.locator('.pt-block').filter({has:page.getByRole('heading',{name:'Consultation details',exact:true})});
  check('supporting consultation uses one labeled disclosure',await consultation.locator('details').count()===1);
  check('all unique consultation values remain reachable',await page.evaluate(()=>{
    const rec=HIS.consult.pts.find(p=>p.id==='PT-99213').rec,text=document.querySelector('#pt-stage').textContent;
    return [rec.upd,...rec.s1.concat(rec.s2,rec.s3).map(r=>r[1])].every(v=>text.includes(v));
  }));
  check('three shared visits appear once rather than duplicating background summaries',await page.locator('[data-visit-key]').count()===3);
  const statement=page.locator('[data-invoice]').first(), billId=await statement.getAttribute('data-invoice');
  check('timeline statement has a comfortable pointer target',(await statement.boundingBox()).height>=24);
  await statement.click();
  await page.waitForFunction(id=>document.activeElement?.closest('[data-bill]')?.dataset.bill===id,billId);
  check('timeline statement opens and focuses its matching invoice',await page.locator('[data-bill="'+billId+'"]').count()===1);
  await go(page,'portal.html#me');
  check('profile has three navigable groups',await page.locator('.pt-record-group > h2').count()===3);
  check('profile offers one correction shortcut',await page.locator('.pt-group-action[data-info-section="pt-corrections"]').count()===1);
  check('coverage labels distinguish PhilHealth and HMO',await page.locator('.pt-record-group:has(> #pt-coverage) h3').allTextContents().then(t=>JSON.stringify(t)===JSON.stringify(['PhilHealth','HMO'])));
  check('all patient contact address emergency and coverage values remain reachable',await page.evaluate(()=>{
    const p=HIS.registry.byId('PT-99213'),text=document.querySelector('#pt-stage').textContent;
    return [p.name,HIS.format.date(p.dob),p.mobile,p.email,p.sex,p.civil,p.bloodType,p.allergies,...Object.values(p.address),...Object.values(p.emergency),p.philhealth.no,p.philhealth.category,p.philhealth.eligibility,p.philhealth.dependents,p.hmo.provider,p.hmo.status].filter(v=>v!=null).every(v=>text.includes(String(v)));
  }));
  await page.locator('[data-info-section="pt-corrections"]').first().click();
  await page.locator('#pt-req-send').click();
  check('empty correction request shows validation without saving',await page.locator('#pt-req-err').innerText().then(t=>t.length>0)&&await page.evaluate(()=>HIS.requests.forPatient('PT-99213').length===0));
  await page.locator('#pt-req').fill('Please review my mobile contact details.');
  await page.locator('#pt-req-send').click();
  check('correction request remains visible after submission',(await page.locator('#pt-stage').innerText()).includes('Please review my mobile contact details.'));
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('.kit-toast')).opacity==='0');
  for(const width of [1440,390,320]) {
    await page.setViewportSize({width,height:1000});
    for(const view of ['medical','me']) {
      await go(page,'portal.html#'+view);
      check(view+' reflows at '+width,await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      check(view+' has no clipped record text at '+width,await page.evaluate(()=>![...document.querySelectorAll('.pt-record-group dt,.pt-record-group dd,.pt-record-group p,.pt-record-group h3')].some(n=>n.getClientRects().length&&n.scrollWidth>n.clientWidth+2)));
      if(view==='medical') check('care summary and critical result stay exposed at '+width,await page.locator('.pt-current-summary').isVisible()&&await page.locator('.pt-tbl .pt-badge').filter({hasText:/^Critical$/}).isVisible());
      await page.screenshot({path:path.join(out,view+'-'+width+'.png'),fullPage:true});
      const targets=await page.locator('.pt-record-group > h2').evaluateAll(nodes=>nodes.map(n=>n.id));
      for(const id of targets) {
        await page.locator('[data-info-section="'+id+'"]').first().click();
        check(view+' section '+id+' receives focus at '+width,await page.evaluate(id=>document.activeElement?.id===id,id));
      }
      await page.locator('details[data-secondary]').evaluateAll(nodes=>nodes.forEach(n=>n.open=true));
      check(view+' expanded details fit at '+width,await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&![...document.querySelectorAll('.pt-record-group dt,.pt-record-group dd,.pt-record-group p')].some(n=>n.getClientRects().length&&n.scrollWidth>n.clientWidth+2)));
      await page.screenshot({path:path.join(out,view+'-expanded-'+width+'.png'),fullPage:true});
    }
  }
  await go(page,'portal.html#medical');
  const details=page.locator('details[data-secondary]').first();
  check('secondary details default closed on phones',!(await details.getAttribute('open'))&&await details.evaluate(d=>!d.open));
  await details.locator('summary').focus(); await page.keyboard.press('Enter');
  await page.setViewportSize({width:1440,height:1000});
  check('keyboard disclosure choice survives resizing',await details.evaluate(d=>d.open));

  // Restrict an existing owner through a real guardian link to a second account's subject.
  const acct=await page.evaluate(()=>HIS.auth.account().id);
  await page.evaluate(accountId=>{HIS.registry.addGuardian({accountId,patientId:'PT-99211',scope:'billing',relationship:'Guardian'});},acct);
  await go(page,'portal.html#home'); await page.locator('[data-subject="PT-99211"]').first().click();
  check('billing-only Overview hides clinical information',!/(migraine|Chief complaint|Active medications)/i.test(await page.locator('#pt-stage').innerText()));
  await go(page,'portal.html#medical');
  check('direct medical route is restricted to medical grants',/not authorized/i.test(await page.locator('#pt-stage').innerText()));
  await go(page,'portal.html#docs');
  check('documents need an explicit documents grant',await page.locator('[data-doc]').count()===0);
  await page.evaluate(()=>{const g=HIS.registry.guardianRowsFor('PT-99211')[0];g.scope='medical,documents';HIS.store.set('mh_guardians',[g]);});
  await go(page,'portal.html#medical');
  check('medical-only guardian can read clinical facts',/migraine/i.test(await page.locator('#pt-stage').innerText()));
  check('medical-only guardian cannot read financial fields',await page.locator('[data-invoice]').count()===0&&!(await page.locator('#pt-stage').innerText()).includes('BL-8798'));
  await page.setViewportSize({width:390,height:1000});
  await page.screenshot({path:path.join(out,'restricted-medical-390.png'),fullPage:true});
  await go(page,'portal.html#me');
  check('medical-only profile preserves account distinction and hides coverage',await page.locator('.pt-banner').innerText().then(t=>t.includes('patient@mediheal.test'))&&await page.locator('.pt-record-group:has(> #pt-coverage) h3').count()===0);
  await page.screenshot({path:path.join(out,'restricted-me-390.png'),fullPage:true});
  await go(page,'portal.html#docs');
  check('medical document grant cannot download billing or appointment records',await page.locator('[data-doc^="statement:"], [data-doc^="receipt:"], [data-doc^="slip:"]').count()===0);
  await page.screenshot({path:path.join(out,'restricted-documents.png'),fullPage:true});
  await page.evaluate(()=>{const g=HIS.registry.guardianRowsFor('PT-99211')[0];g.scope='appointments';HIS.store.set('mh_guardians',[g]);});
  await go(page,'portal.html#appts');
  check('appointments-only guardian can view appointments',await page.locator('.pt-tbl').count()===1);
  await go(page,'portal.html#billing');
  check('appointments-only guardian cannot open direct billing hash',/not authorized/i.test(await page.locator('#pt-stage').innerText()));
  await page.evaluate(()=>HIS.registry.revokeGuardian(HIS.registry.guardianRowsFor('PT-99211')[0].id,'Fixture complete'));
  await go(page,'portal.html#medical');
  check('revoked subject is not retained',!(await page.locator('#pt-pid').innerText()).includes('PT-99211'));
  await page.evaluate(()=>HIS.registry.addGuardian({accountId:HIS.auth.account().id,patientId:'PT-99210',scope:'medical,billing,documents,appointments',relationship:'Guardian'}));
  await go(page,'portal.html#home');await page.locator('[data-subject="PT-99210"]').first().click();
  await go(page,'portal.html#docs');
  check('foreign receipt action cannot download an owned-patient receipt after subject switch',await page.evaluate(()=>{
    let saves=0;HIS.pdf.save=()=>saves++;
    const button=document.createElement('button');button.dataset.doc='receipt:TX-0001';document.querySelector('#pt-stage').appendChild(button);button.click();return saves===0;
  }));
  const fresh=await fixture(baseline);
  await signIn(fresh.p);
  const newPatient=await fresh.p.evaluate(()=>{const r=HIS.registry.create({first:'Empty',last:'Portalfixture',dob:'2000-05-02',type:'Outpatient'});HIS.accounts.update(HIS.accounts.byEmail('patient@mediheal.test').id,{patientId:r.patient.id});HIS.auth.attempt('patient@mediheal.test','MediHeal2026!',true);return r.patient.id;});
  await go(fresh.p,'portal.html#medical');
  check('new patient has honest empty visit history',await fresh.p.locator('[data-visit-key]').count()===0&&(await fresh.p.locator('#pt-stage').innerText()).includes('No previous visits recorded'));
  check('empty care summary has no invented date or diagnosis',await fresh.p.locator('.pt-current-summary').innerText().then(t=>t.includes('No open visit recorded')&&!t.includes('Aug')&&!t.includes('Chest pain')));
  await fresh.p.setViewportSize({width:390,height:1000});
  await fresh.p.screenshot({path:path.join(out,'new-patient-empty.png'),fullPage:true});
  await go(fresh.p,'portal.html#me');
  await fresh.p.screenshot({path:path.join(out,'new-profile-empty.png'),fullPage:true});
  await fresh.context.close();
  check('no page script errors',errors.length===0);
  await ctx.close();
  console.log(passed+' passed');
} finally { await browser.close(); await new Promise(r=>app.server.close(r)); }
