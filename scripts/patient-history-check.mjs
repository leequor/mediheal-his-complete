// Fails if longitudinal charts disappear, use stale clinical copies, leak another chart, or
// invent history for a newly registered patient. Uses disposable browser state only.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {startServer, openBrowser, signIn} from './_harness.mjs';

const OUT = process.env.OUT || path.join(os.tmpdir(), 'opencode', 'mediheal-patient-history');
fs.mkdirSync(OUT, {recursive:true});
const app = process.env.SITE ? null : await startServer(0);
const BASE = (process.env.SITE || 'http://127.0.0.1:' + app.server.address().port).replace(/\/$/, '');
const {browser} = await openBrowser();
let passed = 0, failed = 0;
const errors = [], views = [];
function check(name, condition, detail = '') {
  console.log((condition ? 'PASS ' : 'FAIL ') + name + (condition ? '' : ' ' + JSON.stringify(detail)));
  condition ? passed++ : failed++;
}
async function go(page, route) {
  await page.goto(BASE + '/' + route, {waitUntil:'load'});
}

try {
  const context = await browser.newContext({viewport:{width:1440,height:1000},locale:'en-PH',timezoneId:'Asia/Manila'});
  const page = await context.newPage();
  page.on('pageerror', e=>errors.push(e.message));
  await go(page, 'index.html');
  await signIn(page);
  await go(page, 'profile.html?id=PT-99213');
  await page.locator('[data-patient-history="PT-99213"]').waitFor();
  const available = await page.locator('[data-patient-history="PT-99213"]').count();
  check('patient profile exposes a longitudinal chart', available === 1, {url:page.url(),body:(await page.locator('body').innerText()).slice(0,240)});
  if (available) await page.screenshot({path:path.join(OUT,'profile-seed-1440.png'),fullPage:true});
  if (available) {
    const joined=await page.evaluate(()=>{const panel=[...document.querySelectorAll('[data-patient-history] .ph-panel')].find(n=>n.querySelector(':scope > h3')?.textContent==='Hospital encounter record');return {count:panel?[...panel.querySelectorAll('li')].filter(n=>n.textContent.includes('Cardiology follow-up')).length:0};});
    check('shared prior visit appears once in staff history',joined.count===1,joined);
    const charts = await page.evaluate(()=>HIS.registry.all().map(p=>({id:p.id,chart:HIS.patientHistory.get(p.id)})));
    check('all thirteen established demo patients have distinct background histories', charts.length === 13 && charts.every(p=>p.chart?.background?.medical && p.chart.background.visits.length >= 3));
    check('histories describe different patients instead of repeating filler', new Set(charts.map(p=>p.chart.background.medical)).size === 13);
    check('background includes surgical, family, social, prevention and support information', charts.every(p=>['surgical','family','social','prevention','support','homeMedicines'].every(k=>!!p.chart.background[k])));
    check('past visits carry dates, providers and patient summaries', charts.every(p=>p.chart.background.visits.every(v=>/^\d{4}-\d{2}-\d{2}$/.test(v.date)&&v.provider&&v.summary)));
    check('unknown patient does not resolve to the default chart', await page.evaluate(()=>HIS.patientHistory.get('PT-MISSING') === null));
    const planMerge=await page.evaluate(()=>{HIS.store.set(HIS.store.KEY.treatment,{plans:{'PT-99213':{f:{next:'Review medication reconciliation'}}}});const chart=HIS.patientHistory.get('PT-99213');const values=Object.fromEntries(chart.present.map(row=>[row[0],row[1]]));HIS.store.remove(HIS.store.KEY.treatment);return values;});
    check('saved plan edits override the seed while retaining its other current details',planMerge['Recorded next step']==='Review medication reconciliation'&&planMerge['Plan review']==='Sep 3, 2026 · Dr. Laurice Laureta',planMerge);
    const original = await page.evaluate(()=>({dob:HIS.registry.byId('PT-99213').dob,blood:HIS.registry.byId('PT-99213').bloodType,text:document.querySelector('.info-patient-profile').innerText}));
    check('profile demographics use the canonical registry birthday and blood type', original.text.includes('Mar 14, 1972') && original.blood === 'O+' && original.text.includes('O+'));
    check('sample histories are explicitly identified as fictional', /synthetic.*history|fictional.*history/i.test(await page.locator('[data-patient-history]').innerText()));

    const saved = await page.evaluate(()=>{
      const result=HIS.registry.update('PT-99213',{conditions:'Owner-entered condition retained',allergies:'Chart fixture allergen'});
      const vital=HIS.vitals.record('PT-99213',{bp:'121/79',hr:'73',temp:'36.7',spo2:'98',note:'History integration fixture'});
      return {saved:result.ok,vital:vital.ok};
    });
    check('fixtures save through the owning registry and observation APIs', saved.saved && saved.vital, saved);
    await page.reload({waitUntil:'load'});
    let text=await page.locator('[data-patient-history]').innerText();
    check('saved medical history edits survive enrichment and reload', text.includes('Owner-entered condition retained'));
    check('allergy display follows the registry after an edit', text.includes('Chart fixture allergen') && !/Penicillin.*skin rash/.test(text));
    check('newly recorded vitals replace the old sample observation', text.includes('121/79') && text.includes('73 bpm'));
    const stable=await page.evaluate(()=>{
      const before=localStorage.getItem('mh_patients');
      for(let i=0;i<3;i++)HIS.patientHistory.get('PT-99213');
      return before===localStorage.getItem('mh_patients');
    });
    check('reading a rich chart never rewrites the patient record', stable);

    const newcomer=await page.evaluate(()=>HIS.registry.create({first:'Mara',last:'Historyfixture',dob:'2000-05-02',mobile:'09175559999',type:'Outpatient',dept:'General Medicine'}));
    check('new patient fixture can be registered', newcomer.ok, newcomer.error);
    if(newcomer.ok){
      await go(page,'profile.html?id='+newcomer.patient.id);
      const fresh=await page.locator('[data-patient-history]').innerText();
      check('new registrations show unrecorded background instead of synthetic diagnoses', /history.*not.*recorded|no.*history.*recorded/i.test(fresh)&&!/Type 2 diabetes|coronary artery|appendectomy/i.test(fresh));
      check('new registrations do not acquire fictional observations', await page.evaluate(id=>HIS.vitals.latest(id)===null,newcomer.patient.id));
    }

    await go(page,'consultation.html?id=PT-99213');
    await page.locator('[data-hist]').click();
    check('consultation history opens the same dated previous visits', /Aug 12, 2026/.test(await page.getByRole('dialog').innerText()));
    await page.keyboard.press('Escape');
    const note=await page.evaluate(()=>HIS.nursingRecords.note('PT-99213',{body:'STAFF-ONLY-HISTORY-FIXTURE',plan:'Internal handover only'}));
    check('staff-only note fixture is saved by its owner', note.ok, note.error);
    await page.locator('[data-hist]').click();
    check('staff history includes recorded nursing progress notes', (await page.getByRole('dialog').innerText()).includes('STAFF-ONLY-HISTORY-FIXTURE'));
    await page.keyboard.press('Escape');
    await page.locator('[data-modal=dx]').first().click();
    const diagnosis=['History integration diagnosis','Z00.0','Stable','','Outpatient review','Private diagnosis working note'];
    for(let i=0;i<diagnosis.length;i++){
      const field=page.locator('#tpmodal [data-i="'+i+'"]');
      if(i!==3&&await field.count())await field.fill(diagnosis[i]);
    }
    await page.locator('#csout').click();
    await page.locator('[data-oc="Prescribe medication"]').click();
    await page.locator('#tpmodal [data-ok]').click();
    await page.getByText(/Diagnosis saved for/).first().waitFor();
    await go(page,'profile.html?id=PT-99213');
    check('profile reads the diagnosis actually saved in Consultation', (await page.locator('[data-patient-history]').innerText()).includes('History integration diagnosis'));
    await page.evaluate(()=>HIS.registry.update('PT-99213',{conditions:'<img src=x onerror="window.chartInjection=true">'}));
    await page.reload({waitUntil:'load'});
    await page.locator('[data-patient-history]').waitFor();
    check('history values are rendered as text instead of executable markup', await page.evaluate(()=>!window.chartInjection&&!document.querySelector('[data-patient-history] img')&&document.querySelector('[data-patient-history]').textContent.includes('<img')));

    // Restore only this disposable fixture's text before the screenshots.
    await page.evaluate(()=>HIS.registry.update('PT-99213',{conditions:'Type 2 diabetes, hypertension',allergies:'Penicillin'}));
    await page.reload({waitUntil:'load'});
    await page.locator('.pf-head [data-act=print]').click();
    await page.locator('#pmodal [role="dialog"]').waitFor({state:'visible'});
    const [profilePdf]=await Promise.all([page.waitForEvent('download'),page.locator('#pmok').click()]);
    const pdfPath=await profilePdf.path();
    const pdf=fs.readFileSync(pdfPath,'latin1');
    // The shared PDF writer wraps text into separate Tj instructions; read the text
    // operands so a line break inside a visit title does not hide its actual content.
    const pdfText=[...pdf.matchAll(/\(((?:\\.|[^\\)])*)\) Tj/g)].map(m=>m[1]).join(' ');
    check('patient profile PDF export contains the added longitudinal chart',profilePdf.suggestedFilename()==='PT-99213_profile.pdf'&&pdf.startsWith('%PDF-1.4')&&pdfText.includes('PATIENT HISTORY AND CURRENT CARE')&&pdfText.includes('Previous visits')&&pdfText.includes('Cardiology follow-up'),{name:profilePdf.suggestedFilename(),bytes:pdf.length});
    for(const width of [1440,1024,768,390,320]){
      await page.setViewportSize({width,height:1000});
      await page.reload({waitUntil:'load'});
      await page.evaluate(()=>document.fonts.ready);
      const view=await page.evaluate(()=>({width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth+2,clipped:[...document.querySelectorAll('[data-patient-history] dt,[data-patient-history] dd,[data-patient-history] h3,[data-patient-history] p')].filter(n=>n.scrollWidth>n.clientWidth+2).map(n=>n.textContent.slice(0,80))}));
      views.push(view);
      check('profile history reflows without clipped content at '+width,!view.overflow&&!view.clipped.length,view);
      if([1440,390].includes(width))await page.screenshot({path:path.join(OUT,'profile-'+width+'.png'),fullPage:true});
    }
    await context.close();

    const patientContext=await browser.newContext({viewport:{width:390,height:900}});
    const patientPage=await patientContext.newPage();
    patientPage.on('pageerror',e=>errors.push(e.message));
    await go(patientPage,'index.html');
    await patientPage.evaluate(()=>HIS.auth.attempt('patient@mediheal.test','MediHeal2026!',true));
    await go(patientPage,'portal.html#medical');
    const own=await patientPage.locator('[data-patient-history="PT-99213"]').innerText();
    check('patient medical portal includes their own past history', /Aug 12, 2026/.test(own));
    check('patient portal excludes another patient history', !/Rilaneh|Eleanor|Kobayashi|Historyfixture/.test(own));
    check('history API refuses a foreign patient for a patient login', await patientPage.evaluate(()=>HIS.patientHistory.get('PT-99212')===null));
    const guardianPatient=await patientPage.evaluate(()=>{const r=HIS.registry.create({first:'Mara',last:'Guardianhistory',dob:'2001-05-02',type:'Outpatient'});return r.ok?{id:r.patient.id}:r;});
    check('guardian chart fixture is created in the same isolated account context',!!guardianPatient.id,guardianPatient);
    const guardian=await patientPage.evaluate(id=>{const r=HIS.registry.addGuardian({accountId:HIS.auth.account().id,patientId:id,relationship:'Parent',scope:'medical',reference:'Synthetic chart-access test'});return r.ok?{id:r.guardian.id,patientId:r.guardian.patientId}:r;},guardianPatient.id);
    check('medical-scoped guardian grant can read only the linked dependent chart',!!guardian.id&&await patientPage.evaluate(id=>HIS.patientHistory.get(id)?.patient.id===id,guardianPatient.id),guardian);
    const revoked=await patientPage.evaluate(id=>HIS.registry.revokeGuardian(id,'Synthetic test complete'),guardian.id);
    check('revoking a guardian grant removes dependent chart access',revoked.ok&&await patientPage.evaluate(id=>HIS.patientHistory.get(id)===null,guardianPatient.id));
    const billingPatient=await patientPage.evaluate(()=>{const r=HIS.registry.create({first:'Niko',last:'Billingguardian',dob:'2002-06-03',type:'Outpatient'});return r.ok?{id:r.patient.id}:r;});
    const billingGrant=await patientPage.evaluate(id=>HIS.registry.addGuardian({accountId:HIS.auth.account().id,patientId:id,relationship:'Parent',scope:'billing',reference:'Synthetic non-medical access test'}),billingPatient.id);
    check('a valid billing-only guardian grant does not reveal the medical chart',billingGrant.ok&&await patientPage.evaluate(id=>HIS.patientHistory.get(id)===null,billingPatient.id),billingGrant);
    check('patient history excludes staff notes', !own.includes('STAFF-ONLY') && await patientPage.evaluate(()=>HIS.patientHistory.get('PT-99213').notes.length===0));
    check('patient history exposes only validated laboratory results', await patientPage.evaluate(()=>HIS.patientHistory.get('PT-99213').labs.every(o=>o.status==='Validated')));
    check('portal rich history fits the phone viewport', await patientPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
    await patientPage.screenshot({path:path.join(OUT,'portal-seed-390.png'),fullPage:true});
    await patientContext.close();
  }
  await context.close().catch(()=>{});
  check('patient history flows produce no page errors',errors.length===0,errors);
} finally {
  await browser.close();
  if(app)await new Promise(resolve=>app.server.close(resolve));
}
fs.writeFileSync(path.join(OUT,'result.json'),JSON.stringify({base:BASE,passed,failed,errors,views},null,2));
console.log(JSON.stringify({passed,failed,evidence:OUT}));
process.exitCode=failed?1:0;
