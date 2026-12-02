// Private-context clinical regression sweep. No shared browser or external requests.
const assert = require('node:assert/strict');
const path = require('node:path');
process.env.PW = process.env.PW || 'C:/Users/nekoc/node_modules/playwright-core';
process.env.OFFLINE = '1';
process.env.OUT = process.env.OUT || 'C:/Users/nekoc/mediheal-sweep-2026-11-30/review/clinical-regressions';
const h = require('./audit-harness.cjs');
(async () => {
  const app = await h.boot(), results = [];
  async function test(name, fn) {
    const ctx = await h.context(app.browser), page = await ctx.newPage();
    page.setDefaultTimeout(5000);
    try {
      await h.login(page, app.base, 'superadmin', false);
      const detail = await fn(page);
      results.push({ name, pass: true, detail });
      console.log('PASS ' + name);
    } catch (error) { results.push({ name, pass: false, error: error.message }); console.log('FAIL ' + name + ' ' + error.message); }
    finally { await ctx.close(); }
  }
  const go = (p, slug) => p.goto(app.base + '/' + slug, {waitUntil:'load'});
  const submitKit = p => p.locator('.modal-bg .actions button:not([data-x])').click();
  try {
    await test('appointment reassignment changes canonical patient identity', async p => {
      await go(p, 'appointments.html');
      await p.locator('[data-edit="0"]').click();
      await p.locator('.modal-bg [name=patient]').selectOption({label:'Tobias Reyes'});
      await submitKit(p);
      await p.locator('.modal-bg').waitFor({state:'detached'});
      const data = await p.evaluate(() => { const a=HIS.appointmentStore.all().find(a=>a.id==='APT-0001'); return {appointment:a, oldPortal:HIS.registry.appointmentsFor('PT-99213').some(a=>a.id==='APT-0001'), newPortal:HIS.registry.appointmentsFor('PT-99210').some(a=>a.id==='APT-0001')}; });
      assert.equal(data.appointment.pt,'PT-99210',JSON.stringify(data)); assert.equal(data.oldPortal,false); assert.equal(data.newPortal,true); return data;
    });
    await test('failed appointment edit keeps entered values and visible record unchanged', async p => {
      await go(p,'appointments.html');
      const before=await p.evaluate(()=>HIS.appointmentStore.all().find(a=>a.id==='APT-0001'));
      await p.locator('[data-edit="0"]').click();
      await p.locator('.modal-bg [name=time]').fill('15:20');
      await p.evaluate(()=>{const original=Storage.prototype.setItem; Storage.prototype.setItem=function(k,v){if(k==='mh_appt_state')throw new DOMException('Audit quota fault','QuotaExceededError'); return original.call(this,k,v);};});
      await submitKit(p);
      await p.waitForFunction(()=>document.querySelector('.modal-err')?.textContent.trim());
      assert.equal(await p.locator('.modal-bg [name=time]').count(),1,'Failed save closed the editor');
      assert.equal(await p.locator('.modal-bg [name=time]').inputValue(),'15:20');
      const after=await p.evaluate(()=>HIS.appointmentStore.all().find(a=>a.id==='APT-0001'));
      assert.deepEqual(after,before); return {draft:'15:20',persistedUnchanged:true};
    });
    for (const [label,value] of [['mobile','917 555 0142'],['PhilHealth','12-345678901-2']]) {
      await test('find existing patient searches canonical '+label, async p => {
        await go(p,'registration.html'); await p.locator('#new').click(); await p.locator('#fpq').fill(value);
        const text=await p.locator('#fp-res').innerText(); assert.match(text,/Isabel Geliz/); return text;
      });
    }
    await test('newly ordered test displays honest pending results', async p => {
      await go(p,'treatment.html?id=PT-99213'); await p.locator('[data-modal=order]').click();
      await p.locator('#tpmodal [data-i="0"]').fill('CBC with platelet count');
      await p.locator('#tpmodal [data-ok]').click(); await p.locator('[data-modal=results]').click();
      const data=await p.locator('#tpmodal [data-i]').evaluateAll(nodes=>nodes.map(n=>n.value));
      assert.ok(!data.some(v=>v.includes('0.42')||v.includes('myocardial')),'New CBC order shows fabricated troponin report: '+JSON.stringify(data));
      assert.ok(data.some(v=>/pending|not.*released|awaiting/i.test(v))); await h.shot(p,'treatment-pending-results'); return data;
    });
    await test('treatment displays the corrected released laboratory value', async p => {
      await go(p,'treatment.html?id=PT-99213');
      await p.locator('[data-modal=order]').click(); await p.locator('#tpmodal [data-i="0"]').fill('Troponin I'); await p.locator('#tpmodal [data-ok]').click();
      await p.locator('#tpmodal [data-ok]').waitFor({state:'detached'});
      const corrected=await p.evaluate(()=>{const order=HIS.lab.forPatient('PT-99213').filter(o=>o.test==='Troponin I').slice(-1)[0];HIS.lab.collect(order.id);HIS.lab.process(order.id);HIS.lab.enterResult(order.id,{value:'0.20'});HIS.lab.validate(order.id);return HIS.lab.correctResult(order.id,{value:'0.01'},'Audit corrected report');});
      assert.equal(corrected.ok,true);
      await p.locator('[data-modal=results]').click();
      const data=await p.locator('#tpmodal [data-i]').evaluateAll(nodes=>nodes.map(n=>n.value));
      assert.ok(data.some(v=>v.includes('0.01')),'Corrected released value missing: '+JSON.stringify(data)); await h.shot(p,'treatment-released-results'); return data;
    });
    await test('new repeat test never borrows a prior released result',async p=>{
      await go(p,'treatment.html?id=PT-99213');await p.locator('[data-modal=order]').click();await p.locator('#tpmodal [data-i="0"]').fill('Troponin I');await p.locator('#tpmodal [data-ok]').click();await p.locator('[data-modal=results]').click();
      const data=await p.locator('#tpmodal [data-i]').evaluateAll(nodes=>nodes.map(n=>n.value));assert.ok(!data.some(v=>v.includes('0.42')),'New repeat shows previous result: '+JSON.stringify(data));return data;
    });
    await test('reopening discharge restores the original encounter lifecycle', async p => {
      await go(p,'admissions.html');
      const data=await p.evaluate(()=>{const a=HIS.admissions.byId('ADM-0001');const d=HIS.admissions.discharge(a.id,{disposition:'Discharged home',summary:'Audit discharge'});const r=HIS.admissions.cancelDischarge(a.id,'Audit reversal');const e=HIS.encounters.byId(a.encounterId);return {discharge:d.ok,reopen:r.ok,encounter:e,active:HIS.admissions.activeForPatient(a.patientId)};});
      assert.equal(data.discharge,true); assert.equal(data.reopen,true); assert.equal(data.encounter.status,'open',JSON.stringify(data)); assert.equal(data.encounter.closedAt,null); return data;
    });
    await test('reopening refuses a patient already readmitted elsewhere', async p => {
      await go(p,'admissions.html');
      const data=await p.evaluate(()=>{const a=HIS.admissions.byId('ADM-0001');const d=HIS.admissions.discharge(a.id,{disposition:'Discharged home',summary:'Audit discharge'});const b=HIS.admissions.bedBoard().find(b=>b.status==='available');const n=HIS.admissions.admit({patientId:a.patientId,bedId:b.id,diagnosis:'Audit readmission'});const r=HIS.admissions.cancelDischarge(a.id,'Audit old episode');return {discharged:d.ok,readmitted:n.ok,reopen:r,active:HIS.admissions.active().filter(x=>x.patientId===a.patientId)};});
      assert.equal(data.discharged,true); assert.equal(data.readmitted,true); assert.equal(data.reopen.ok,false,JSON.stringify(data)); assert.equal(data.active.length,1); return data;
    });
    await test('received known medication keeps its retail price and reorder metadata', async p => {
      await go(p,'pharmacy.html'); await p.locator('[data-tab=stock]').click(); await p.locator('#phReceive').click();
      await p.locator('#phRDrug').selectOption({label:'Amlodipine 5 mg tablet'}); await p.locator('#phRBatch').fill('SWEEP-RECEIVE-1'); await p.locator('#phRExp').fill('2027-01-31'); await p.locator('#phRCost').fill('3.20');
      await h.shot(p,'pharmacy-receive-metadata');
      await p.locator('.ac-bg button[type=submit]').click();
      await p.locator('.ac-bg').waitFor({state:'detached'});
      const batch=await p.evaluate(()=>HIS.pharmacy.stock().find(b=>b.batch==='SWEEP-RECEIVE-1'));
      assert.ok(batch,'Receipt not saved'); assert.equal(batch.price,5,JSON.stringify(batch)); assert.equal(batch.reorder,100); assert.equal(batch.unit,'tablet'); return batch;
    });
    await test('new drug receipt refuses missing retail pricing', async p => {
      await go(p,'pharmacy.html'); const r=await p.evaluate(()=>HIS.pharmacy.receive({drug:'Unpriced audit medication',qty:10,expiry:'2027-12-31',unitCost:10}));
      assert.equal(r.ok,false,'Unpriced stock accepted: '+JSON.stringify(r)); return r;
    });
    async function registration(p, inpatient) {
      await go(p,inpatient?'registration-form.html':'outpatient-form.html');
      for(const [key,value] of Object.entries({first:'Sweep',last:inpatient?'BedIntegration':'VisitIntegration',dob:'01/01/2000',phone:'09175550198',reason:'Audit registration integration',adate:'31/08/2026'})) await p.locator('#f-'+key).fill(value);
      async function choose(key,label) { await p.locator('#f-'+key+' .rf-sb').click(); const list=p.locator('#f-'+key+' [role=option]'); await (label?list.filter({hasText:new RegExp('^'+label+'$')}):list.first()).click(); }
      await choose('gender','Female'); await choose('dept','Cardiology'); await choose('doctor','Dr. Laurice Laureta');
      if(inpatient) { await choose('pcond','Stable'); await choose('ward','Cardiology Ward'); await choose('bed'); }
      else { await choose('atype'); await p.locator('#f-atime').fill('10:30 AM'); }
    }
    await test('inpatient registration reserves its selected bed through Admissions',async p=>{
      await registration(p,true); await p.locator('#confirm').click(); await p.waitForURL('**/registration.html');
      const data=await p.evaluate(()=>{const patient=HIS.registry.search('BedIntegration')[0],admission=HIS.admissions.activeForPatient(patient.id);return {patient,admission,bed:admission&&HIS.admissions.bedView(admission.bedId),encounter:admission&&HIS.encounters.byId(admission.encounterId)};});
      assert.ok(data.admission,'Registered inpatient has no admission: '+JSON.stringify(data)); assert.equal(data.bed.status,'occupied'); assert.equal(data.bed.patientId,data.patient.id); return data;
    });
    await test('inpatient failed admission rolls back the new chart and preserves draft',async p=>{
      await registration(p,true);
      await p.evaluate(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='mh_admissions')throw new DOMException('Audit quota fault','QuotaExceededError');return original.call(this,k,v);};});
      await p.locator('#confirm').click();
      await p.waitForFunction(()=>document.querySelector('.toast,.kit-toast,[role=status]')?.textContent || location.pathname.endsWith('/registration.html'));
      assert.ok(p.url().endsWith('/registration-form.html'),'Failed admission navigated away');
      assert.equal(await p.locator('#f-first').inputValue(),'Sweep');assert.equal(await p.evaluate(()=>HIS.registry.search('BedIntegration').length),0);return {draftPreserved:true,chartRolledBack:true};
    });
    await test('outpatient registration books the selected clinic appointment',async p=>{
      await registration(p,false);await p.locator('#confirm').click();await p.waitForURL('**/registration.html');
      const data=await p.evaluate(()=>{const patient=HIS.registry.search('VisitIntegration')[0];return {patient,appointments:HIS.registry.appointmentsFor(patient.id)};});
      assert.equal(data.appointments.length,1,'Registration saved no clinic appointment: '+JSON.stringify(data));assert.equal(data.appointments[0].date,'2026-08-31');assert.equal(data.appointments[0].time,'10:30');assert.equal(data.appointments[0].pt,data.patient.id);return data;
    });
    await test('outpatient failed booking rolls back the new chart and preserves draft',async p=>{
      await registration(p,false);
      await p.evaluate(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='mh_appts_extra')throw new DOMException('Audit quota fault','QuotaExceededError');return original.call(this,k,v);};});
      await p.locator('#confirm').click();
      await p.waitForFunction(()=>document.querySelector('.toast,.kit-toast,[role=status]')?.textContent || location.pathname.endsWith('/registration.html'));
      assert.ok(p.url().endsWith('/outpatient-form.html'),'Failed booking navigated away');
      assert.equal(await p.locator('#f-first').inputValue(),'Sweep');assert.equal(await p.evaluate(()=>HIS.registry.search('VisitIntegration').length),0);return {draftPreserved:true,chartRolledBack:true};
    });
    await test('admission encounter keeps the entered admission timestamp',async p=>{
      await go(p,'admissions.html');const data=await p.evaluate(()=>{const r=HIS.admissions.admit({patientId:'PT-99210',bedId:'BED-C-201',diagnosis:'Audit dated admission',admittedAt:'2026-08-30T09:00:00+08:00'});return {ok:r.ok,admission:r.admission,encounter:r.ok&&HIS.encounters.byId(r.admission.encounterId)};});
      assert.equal(data.ok,true);assert.equal(data.encounter.openedAt,'2026-08-30T09:00:00+08:00');return data;
    });
    await test('treatment discharge uses the entered discharge calendar date',async p=>{
      await go(p,'treatment.html?id=PT-99213&modal=summary');await p.locator('#tpmodal [data-i="2"]').fill('Aug 30, 2026');await p.locator('#tpmodal [data-ok]').click();await p.locator('#tpmodal [data-ok]').waitFor({state:'detached'});
      const data=await p.evaluate(()=>HIS.admissions.byId('ADM-0001').discharge);assert.equal(data.at,'2026-08-30T00:00:00+08:00');return data;
    });
    await test('treatment bed assignment uses the entered admission date',async p=>{
      await go(p,'treatment.html?id=PT-99210');await p.locator('[data-modal=bed]').click();await p.locator('#tpmodal [data-i="2"]').fill('2026-08-30');await p.locator('#tpmodal [data-ok]').click();await p.locator('#tpmodal [data-ok]').waitFor({state:'detached'});
      const data=await p.evaluate(()=>HIS.admissions.activeForPatient('PT-99210'));assert.equal(data.admittedAt,'2026-08-30T00:00:00+08:00');return data;
    });
    for(const [kind,dateIndex,date] of [['summary',2,'Feb 31, 2026'],['proc',3,'Feb 31, 2026']]) {
      await test('treatment '+kind+' refuses an impossible calendar date',async p=>{
        await go(p,'treatment.html?id=PT-99213'+(kind==='summary'?'&modal=summary':''));if(kind!=='summary')await p.locator('[data-modal=proc]').click();
        await p.locator('#tpmodal [data-i="'+dateIndex+'"]').fill(date);await p.locator('#tpmodal [data-ok]').click();
        await p.waitForFunction(()=>document.querySelector('.tp-tip')?.textContent);
        assert.equal(await p.locator('#tpmodal [data-ok]').count(),1,'Impossible date was accepted');
        if(kind==='summary')assert.equal(await p.evaluate(()=>HIS.admissions.byId('ADM-0001').status),'active');return {kind,date,rejected:true};
      });
    }
    await test('cancelled appointment cannot transition to completed at save boundary',async p=>{
      await go(p,'appointments.html');const data=await p.evaluate(()=>{const row=HIS.appointments.find(a=>a.id==='APT-0003');const result=saveApptEdit(row,{status:'Completed'});return {result,appointment:HIS.appointmentStore.all().find(a=>a.id==='APT-0003')};});
      assert.equal(data.result.ok,false,'Cancelled appointment transitioned: '+JSON.stringify(data));assert.equal(data.appointment.status,'Cancelled');return data;
    });
    await test('default ward transfer takes effect on the declared hospital calendar',async p=>{
      await go(p,'admissions.html');const data=await p.evaluate(()=>{const clock=HIS.admissions.clock().toISOString(),r=HIS.admissions.transfer('ADM-0001',{bedId:'BED-C-206',reason:'Audit hospital-clock transfer'});return {clock,transfer:r.admission.transfers.slice(-1)[0],nextDay:HIS.admissions.bedAt(r.admission,'2026-09-01T12:00:00+08:00')};});
      assert.equal(data.transfer.at,data.clock);assert.equal(data.nextDay.bedId,'BED-C-206');return data;
    });
    h.save('results.json',results);
  } finally { await app.close(); }
  console.log(JSON.stringify({passed:results.filter(r=>r.pass).length,failed:results.filter(r=>!r.pass).length,total:results.length}));
  if(results.some(r=>!r.pass)) process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
