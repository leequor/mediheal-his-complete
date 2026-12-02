// Adversarial regressions for money boundaries, claim write access and truthful save feedback.
// All records are synthetic in fresh private contexts. OFFLINE prevents external requests.
const os = require('node:os');
const path = require('node:path');
process.env.OUT = process.env.OUT || path.join(os.tmpdir(), 'mediheal-sweep-finance');
process.env.OFFLINE = '1';
const H = require('./audit-harness.cjs');
let passed = 0, failed = 0;
function check(name, condition, detail) {
  if (condition) { passed++; console.log('ok   ' + name); }
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : ' -> ' + JSON.stringify(detail))); }
}
(async () => {
  const h = await H.boot();
  async function scenario(name, role, slug, fn) {
    const c = await H.context(h.browser);
    const p = await c.newPage(); p.setDefaultTimeout(5000);
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    try { await H.login(p, h.base, role, false); await H.go(p, h.base, slug); await fn(p); check(name + ': no page errors', !errors.length, errors); }
    catch (e) { check(name + ': completed', false, String(e.stack || e)); }
    finally { await c.close(); }
  }
  async function coverageForm(p, ph, hmo, refs = ['PH-SWEEP', 'HMO-SWEEP']) {
    await p.locator('[data-modal=cov]').click();
    for (const [i, value] of [[0, refs[0]], [1, ph], [2, refs[1]], [3, hmo], [4, '0']]) await p.locator('[data-i="' + i + '"]').fill(String(value));
  }
  try {
    await scenario('pending confirmation', 'finance', 'billing', async p => {
      const r = await p.evaluate(() => {
        const b = HIS.billing.byId('BL-8801');
        const intent = HIS.ledger.recordPayment({invoiceId:b.id, amount:100, method:'GCash', reference:'PENDING-SWEEP'});
        HIS.ledger.recordPayment({invoiceId:b.id, amount:HIS.ledger.balanceOf(b), method:'Cash'});
        const before = {tx:localStorage.getItem('mh_tx'),audit:localStorage.getItem('mh_audit')};
        const rejected = HIS.ledger.confirm(intent.transaction.id);
        return {rejected, before, after:{tx:localStorage.getItem('mh_tx'),audit:localStorage.getItem('mh_audit')}, balance:HIS.ledger.balanceOf(b), problems:HIS.ledger.invariants()};
      });
      check('a pending intent cannot over-collect a subsequently paid invoice', r.rejected.ok === false, r.rejected);
      check('rejected confirmation preserves transaction and audit bytes', JSON.stringify(r.before) === JSON.stringify(r.after));
      check('rejected confirmation preserves zero balance and no posted over-collection', r.balance === 0 && !r.problems.some(x => ['negative-balance','over-collected','over-covered'].includes(x.code)), r);
      const valid = await p.evaluate(() => {
        const b = HIS.billing.byId('BL-8798');
        const intent = HIS.ledger.recordPayment({invoiceId:b.id,amount:0.01,method:'Maya',reference:'CENTAVO-SWEEP'});
        const before = HIS.ledger.balanceOf(b);
        const done = HIS.ledger.confirm(intent.transaction.id), again = HIS.ledger.confirm(intent.transaction.id);
        return {done,again,delta:Math.round((before-HIS.ledger.balanceOf(b))*100), problems:HIS.ledger.invariants().filter(x=>x.invoice===b.id)};
      });
      check('one-centavo confirmation posts exactly once', valid.done.ok && !valid.again.ok && valid.delta === 1 && !valid.problems.length, valid);
      await p.reload();
      check('confirmed one-centavo survives reload', await p.evaluate(() => HIS.ledger.forInvoice('BL-8798').some(t=>t.reference==='CENTAVO-SWEEP'&&t.status==='posted'&&t.amount===1)));
    });
    await scenario('charge reductions', 'finance', 'charges', async p => {
      const r = await p.evaluate(() => {
        const c = HIS.charges.unbilled()[0], b = HIS.billing.forPatient(c.patientId)[0];
        HIS.charges.assign(c.id,b.id,'Sweep assignment');
        HIS.ledger.recordCoverage({invoiceId:b.id,amount:100,payer:'PhilHealth',reference:'COV-SWEEP'});
        HIS.ledger.recordPayment({invoiceId:b.id,amount:HIS.ledger.balanceOf(b),method:'Cash'});
        const before = {charges:localStorage.getItem('mh_charges'),tx:localStorage.getItem('mh_tx'),audit:localStorage.getItem('mh_audit')};
        const unassign = HIS.charges.unassign(c.id,'Sweep removal');
        HIS.store.set('mh_charges',JSON.parse(before.charges)); HIS.store.set('mh_audit',JSON.parse(before.audit));
        const voided = HIS.charges.void(c.id,'Sweep reversal');
        return {unassign,voided,before,after:{charges:localStorage.getItem('mh_charges'),tx:localStorage.getItem('mh_tx'),audit:localStorage.getItem('mh_audit')},problems:HIS.ledger.invariants(),id:c.id};
      });
      check('paid and covered charge cannot be unassigned', r.unassign.ok === false, r.unassign);
      check('paid and covered charge cannot be voided', r.voided.ok === false, r.voided);
      check('rejected charge reductions change no records or audit rows', JSON.stringify(r.before) === JSON.stringify(r.after));
      check('charge reductions leave the ledger invariants intact', !r.problems.length, r.problems);
      await p.getByRole('button',{name:'All charges',exact:true}).click();
      if (!(await p.locator('[data-act=unassign][data-id="'+r.id+'"]').count())) return;
      await p.locator('[data-act=unassign][data-id="'+r.id+'"]').click();
      await p.locator('#usWhy').fill('Cannot remove a settled charge');
      await p.getByRole('button',{name:'Unassign',exact:true}).last().click();
      await p.waitForFunction(()=>!!document.querySelector('#mdErr')?.textContent || !document.querySelector('.ac-bg'));
      check('charge form keeps the reason and shows a rejection', await p.evaluate(()=>!!document.querySelector('.ac-bg') && !!document.querySelector('#mdErr').textContent && document.querySelector('#usWhy').value==='Cannot remove a settled charge'));
    });
    await scenario('source reversal rollback', 'finance', 'charges', async p => {
      const r = await p.evaluate(() => {
        const b = HIS.billing.byId('BL-8798');
        for (const [code,amount] of [['A',3000],['B',5000]]) HIS.charges.add({patientId:b.pt,invoiceId:b.id,source:'manual',sourceId:'BATCH-SWEEP',code,description:'Sweep '+code,unitPrice:amount});
        HIS.ledger.recordPayment({invoiceId:b.id,amount:56000,method:'Cash'});
        const before={charges:localStorage.getItem('mh_charges'),audit:localStorage.getItem('mh_audit')};
        const result=HIS.charges.voidForSource('manual','BATCH-SWEEP','Sweep batch reversal');
        return {result,before,after:{charges:localStorage.getItem('mh_charges'),audit:localStorage.getItem('mh_audit')},problems:HIS.ledger.invariants()};
      });
      check('source reversal refuses a combined reduction below receipts', r.result.ok === false, r.result);
      check('failed source reversal rolls back every charge and audit row', JSON.stringify(r.before)===JSON.stringify(r.after));
      check('failed source reversal preserves all ledger invariants', !r.problems.length,r.problems);
    });
    await scenario('aggregate source reversal preflight', 'finance', 'charges', async p => {
      const r = await p.evaluate(() => {
        const b = HIS.billing.byId('BL-8798');
        const sourceId = 'BATCH-PARTIAL-SWEEP';
        const adds=[]; for (const code of ['C','D']) adds.push(HIS.charges.add({patientId:b.pt,invoiceId:b.id,source:'nursing',sourceId,code,description:'Sweep '+code,unitPrice:0.60}));
        const afterCharges = HIS.ledger.balanceOf(b);
        HIS.ledger.recordPayment({invoiceId:b.id,amount:afterCharges-1,method:'Cash'});
        const before={charges:localStorage.getItem('mh_charges'),audit:localStorage.getItem('mh_audit'),tx:localStorage.getItem('mh_tx')};
        const result=HIS.charges.voidForSource('nursing',sourceId,'Sweep aggregate reversal');
        const after={charges:localStorage.getItem('mh_charges'),audit:localStorage.getItem('mh_audit'),tx:localStorage.getItem('mh_tx')};
        return {result,adds,before,after,active:HIS.charges.forInvoice(b.id).filter(c=>c.sourceId===sourceId).length,balance:HIS.ledger.balanceOf(b),current:HIS.charges.forInvoice(b.id).filter(c=>c.sourceId===sourceId).map(c=>({source:c.source,amount:c.amount,status:c.status})),problems:HIS.ledger.invariants().filter(x=>x.invoice===b.id)};
      });
      check('aggregate source reversal refuses when its combined price exceeds outstanding',!r.result.ok,r);
      check('rejected aggregate reversal changes no charge or audit rows',JSON.stringify(r.before)===JSON.stringify(r.after),r);
      check('rejected aggregate reversal leaves both charges active',r.active===2,r);
      check('rejected aggregate reversal preserves ledger balance invariants',!r.problems.some(x=>['negative-balance','over-collected','over-covered'].includes(x.code)),r.problems);
    });
    await scenario('coverage validation', 'finance', 'billing', async p => {
      await coverageForm(p, 7359, 2);
      const before = await p.evaluate(()=>({tx:localStorage.getItem('mh_tx'),audit:localStorage.getItem('mh_audit')}));
      await p.locator('#blok').click();
      await p.waitForFunction(()=>!document.querySelector('#blmodal')||!!document.querySelector('.bl-tip'));
      const r = await p.evaluate(()=>({tx:localStorage.getItem('mh_tx'),audit:localStorage.getItem('mh_audit'),open:!!document.querySelector('#blmodal'),values:[...document.querySelectorAll('#blmodal input')].map(e=>e.value)}));
      check('combined coverage above the balance posts nothing',r.tx===before.tx&&r.audit===before.audit,r);
      check('invalid coverage keeps the form and values',r.open&&r.values.includes('7359')&&r.values.includes('2'),r);
    });
    await scenario('coverage references', 'finance', 'billing', async p => {
      await coverageForm(p,100,200,['PH-SWEEP','']);
      const beforeRef=await p.evaluate(()=>localStorage.getItem('mh_tx'));
      await p.locator('#blok').click();
      await p.waitForFunction(()=>!document.querySelector('#blmodal')||/reference|authorisation/i.test(document.querySelector('.bl-tip')?.textContent||''));
      check('missing second reference rejects the whole bundle',await p.evaluate((v)=>!!document.querySelector('#blmodal')&&localStorage.getItem('mh_tx')===v,beforeRef));
    });
    await scenario('coverage save failure', 'finance', 'billing', async p => {
      await coverageForm(p,100,200);
      const before=await p.evaluate(()=>{window.sweepOriginalSet=Storage.prototype.setItem;window.sweepFailure=true;Storage.prototype.setItem=function(k,v){if(k==='mh_audit'&&window.sweepFailure){window.sweepFailure=false;throw new DOMException('Synthetic quota failure','QuotaExceededError')}return window.sweepOriginalSet.call(this,k,v)};return {tx:localStorage.getItem('mh_tx'),audit:localStorage.getItem('mh_audit')};});
      await p.locator('#blok').click();
      await p.waitForFunction(()=>!!document.querySelector('#storage-error'));
      const failedSave=await p.evaluate(()=>({tx:localStorage.getItem('mh_tx'),audit:localStorage.getItem('mh_audit'),open:!!document.querySelector('#blmodal')}));
      check('audit write failure rolls back the entire coverage bundle',failedSave.tx===before.tx&&failedSave.audit===before.audit,failedSave);
      check('failed coverage save keeps the form open',failedSave.open);
      await p.evaluate(()=>{Storage.prototype.setItem=window.sweepOriginalSet});
      if(failedSave.open){await p.locator('#blok').click();await p.waitForFunction(()=>!document.querySelector('#blmodal'));await p.reload();const saved=await p.evaluate(()=>({rows:HIS.ledger.forInvoice('BL-8801').filter(t=>t.reference==='PH-SWEEP'||t.reference==='HMO-SWEEP'),balance:HIS.ledger.balanceOf(HIS.billing.byId('BL-8801')),problems:HIS.ledger.invariants()}));check('retry stores both coverages exactly once after reload',saved.rows.length===2&&saved.balance===7060&&!saved.problems.length,saved);}
    });
    await scenario('auditor claim access', 'auditor', 'claims', async p => {
      await p.locator('[data-open="CLM-2026-0003"]').first().click();
      check('auditor has no enabled document write control',await p.locator('button[data-doc]:not([disabled])').count()===0);
      check('auditor has no Add note write control',!(await p.getByRole('button',{name:'Add note',exact:true}).count()));
      const r=await p.evaluate(()=>{const before=localStorage.getItem('mh_claims');const doc=HIS.claims.setDocument('CLM-2026-0003',3,true),note=HIS.claims.addNote('CLM-2026-0003','Denied auditor note');return{doc,note,unchanged:before===localStorage.getItem('mh_claims')};});
      check('claim model rejects auditor document and note writes',!r.doc.ok&&!r.note.ok&&r.unchanged,r);
    });
    await scenario('claim document editing', 'finance', 'claims', async p => {
      await p.locator('[data-open="CLM-2026-0003"]').first().click();
      const before=await p.evaluate(()=>HIS.audit.list().length);
      await p.locator('[data-doc="3"]').click();
      await p.waitForFunction(()=>!document.querySelector('.cl-bg')||document.querySelector('[data-doc="3"]')?.getAttribute('aria-pressed')==='true');
      const r=await p.evaluate(()=>({received:HIS.claims.get('CLM-2026-0003').documents[3].received,open:!!document.querySelector('.cl-bg'),audits:HIS.audit.list().length}));
      check('document toggle refreshes the same open claim',r.received&&r.open,r);
      check('document receipt change is audited',r.audits===before+1,r);
      if(r.open)await p.locator('.cl-x').click();
      await p.getByRole('button',{name:'New claim',exact:true}).click();
      await p.locator('[name=memberRef]').fill('SYN-MEMBER');await p.locator('[name=requestedAmount]').fill('-1');
      await p.getByRole('button',{name:'Create claim',exact:true}).click();
      await p.waitForFunction(()=>!document.querySelector('.modal-bg')||!!document.querySelector('.modal-err')?.textContent);
      check('rejected new claim keeps user edits and validation feedback',await p.evaluate(()=>!!document.querySelector('.modal-bg')&&!!document.querySelector('.modal-err').textContent&&document.querySelector('[name=memberRef]').value==='SYN-MEMBER'));
    });
    await scenario('account save feedback', 'superadmin', 'accounts', async p => {
      await p.locator('[data-id="USR-0003"]').click();const before=await p.evaluate(()=>HIS.audit.list().length);
      await p.locator('#acName').fill('Synthetic renamed doctor');await p.locator('#acTitleIn').fill('Synthetic renamed title');
      await p.getByRole('button',{name:'Save changes',exact:true}).click();await p.waitForFunction(()=>!document.querySelector('.ac-bg'));
      const r=await p.evaluate(()=>({name:HIS.accounts.byId('USR-0003').name,title:HIS.accounts.byId('USR-0003').title,audits:HIS.audit.list().length,last:HIS.audit.list().at(-1),toast:document.querySelector('#kit-toast')?.textContent}));
      check('name and title edits get a truthful saved message',r.toast==='Account updated.'&&r.name==='Synthetic renamed doctor'&&r.title==='Synthetic renamed title',r);
      check('name and title edits append a complete account audit row',r.audits===before+1&&r.last.after.includes('Synthetic renamed doctor')&&r.last.after.includes('Synthetic renamed title'),r.last);
    });
  } finally { await h.close(); }
  console.log(passed+' passed, '+failed+' failed');process.exitCode=failed?1:0;
})().catch(e=>{console.error(e);process.exitCode=1;});
