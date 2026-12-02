// Browser-owned synthetic fixtures: concurrent saves, external clearing, rollback and bulk ledger.
const fs=require('node:fs'),path=require('node:path');
const {boot,context,go,login,save,OUT}=require('./audit-harness.cjs');
const results=[];
function check(name,pass,detail){results.push({name,pass:!!pass,...(!pass?{detail}:{})});save('coordination.json',results);console.log((pass?'PASS ':'FAIL ')+name+(!pass?' '+JSON.stringify(detail):''))}
(async()=>{const app=await boot();try{
 const c=await context(app.browser),a=await c.newPage(),b=await c.newPage(),errors=[];
 for(const p of[a,b]){p.setDefaultTimeout(10000);p.on('pageerror',e=>errors.push(e.message))}
 await login(a,app.base,'superadmin',false);await go(a,app.base,'billing');await go(b,app.base,'billing');
 await a.evaluate(()=>HIS.ledger.all());const before=await a.evaluate(()=>HIS.ledger.balanceOf(HIS.billing.byId('BL-8801')));
 const accepted=[];for(let round=0;round<60;round++)accepted.push(...await Promise.all([a,b].map((p,tab)=>p.evaluate(([round,tab])=>HIS.store.exclusive(()=>{const reference='COORD-'+round+'-'+tab,r=HIS.ledger.recordPayment({invoiceId:'BL-8801',amount:.01,method:'Cash',reference});return{ok:r.ok,reference}}),[round,tab]))));
 const paid=await a.evaluate(()=>HIS.ledger.all().filter(t=>String(t.reference).startsWith('COORD-')).map(t=>({id:t.id,reference:t.reference})));
 check('All 120 simultaneous API payments are acknowledged and durable',accepted.length===120&&accepted.every(x=>x.ok&&paid.some(t=>t.reference===x.reference)),{accepted:accepted.length,rows:paid.length});
 check('Concurrent transaction identifiers remain unique',new Set(paid.map(x=>x.id)).size===120);
 const after=await a.evaluate(()=>HIS.ledger.balanceOf(HIS.billing.byId('BL-8801')));
 check('Concurrent payments reconcile to the centavo',Math.round((before-after)*100)===120,{before,after});
 await a.reload({waitUntil:'domcontentloaded'});check('All concurrent payments survive reload',await a.evaluate(()=>HIS.ledger.all().filter(t=>String(t.reference).startsWith('COORD-')).length)===120);
 // Native removals and repairs are authoritative, not worker-cache inputs to resurrect.
 await a.evaluate(()=>HIS.store.exclusive(()=>HIS.store.set('mh_nursing_notes',['old-fixture'])));
 await b.evaluate(()=>localStorage.removeItem('mh_nursing_notes'));
 check('A native single-key removal is not resurrected',await a.evaluate(()=>HIS.store.exclusive(()=>HIS.store.get('mh_nursing_notes',[]).length))===0);
 await a.evaluate(()=>HIS.store.exclusive(()=>HIS.store.set('mh_nursing_notes',['old-fixture'])));
 const oldRevision=await a.evaluate(()=>localStorage.getItem('_mediheal_write_revision'));
 await a.evaluate(()=>localStorage.setItem('mh_nursing_notes','["repaired-fixture"]'));
 check('An external repair is read unchanged',await a.evaluate(()=>HIS.store.exclusive(()=>HIS.store.get('mh_nursing_notes',[])[0]))==='repaired-fixture');
 const handoff=await b.evaluate(async oldRevision=>{const original=Storage.prototype.getItem;Storage.prototype.getItem=function(key){if(key==='_mediheal_write_revision')return oldRevision;if(key==='mh_nursing_notes')return '["old-fixture"]';return original.call(this,key)};try{return await HIS.store.exclusive(()=>HIS.store.get('mh_nursing_notes',[])[0])}finally{Storage.prototype.getItem=original}},oldRevision);
 check('An externally repaired value also reaches a stale tab',handoff==='repaired-fixture',handoff);
 const repairRevision=await a.evaluate(()=>localStorage.getItem('_mediheal_write_revision'));
 await a.evaluate(()=>localStorage.setItem('mh_nursing_notes','["second-repair"]'));
 await a.evaluate(()=>HIS.store.exclusive(()=>HIS.store.set('mh_coord_fixture',['new-command'])));
 const repairAndSave=await b.evaluate(async revision=>{const original=Storage.prototype.getItem;Storage.prototype.getItem=function(key){if(key==='_mediheal_write_revision')return revision;if(key==='mh_nursing_notes')return '["repaired-fixture"]';if(key==='mh_coord_fixture')return null;return original.call(this,key)};try{return await HIS.store.exclusive(()=>[HIS.store.get('mh_nursing_notes',[])[0],HIS.store.get('mh_coord_fixture',[])[0]])}finally{Storage.prototype.getItem=original}},repairRevision);
 check('A repair followed by a save preserves both checkpoint values',JSON.stringify(repairAndSave)==='["second-repair","new-command"]',repairAndSave);
 await a.evaluate(()=>localStorage.clear());
 check('Clearing browser storage cannot resurrect cached records',await a.evaluate(()=>HIS.store.exclusive(()=>HIS.store.get('mh_nursing_notes',[]).length))===0);
 check('Another live tab respects an external full clear',await b.evaluate(()=>HIS.store.exclusive(()=>HIS.store.get('mh_nursing_notes',[]).length))===0);
 await a.evaluate(()=>HIS.store.exclusive(()=>HIS.store.set('mh_nursing_notes',['new-fixture'])));
 check('A new save after clearing contains only new records',await b.evaluate(()=>HIS.store.exclusive(()=>JSON.stringify(HIS.store.get('mh_nursing_notes',[]))))==='["new-fixture"]');
 await a.evaluate(()=>HIS.store.exclusive(()=>HIS.store.reset({includeOwner:true})));
 check('The native demonstration reset remains cleared on the next save',await b.evaluate(()=>HIS.store.exclusive(()=>HIS.store.get('mh_nursing_notes',[]).length))===0);
 await a.evaluate(()=>HIS.store.exclusive(()=>{HIS.store.set('mh_nursing_notes',[1]);HIS.store.set('mh_tx',[2])}));
 const rollback=await a.evaluate(()=>HIS.store.exclusive(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='mh_tx')throw new DOMException('Synthetic failure','QuotaExceededError');return original.call(this,k,v)};try{return HIS.store.transaction(()=>{HIS.store.set('mh_nursing_notes',[3]);HIS.store.set('mh_tx',[4]);return{ok:true}})}finally{Storage.prototype.setItem=original}}));
 check('A late coordinated transaction failure reports failure',rollback.ok===false);
 check('Coordinated rollback restores primary and worker-visible records',await b.evaluate(()=>HIS.store.exclusive(()=>JSON.stringify([HIS.store.get('mh_nursing_notes'),HIS.store.get('mh_tx')])) )==='[[1],[2]]');
 const meta=await a.evaluate(async()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='_mediheal_write_revision')throw new DOMException('Synthetic metadata failure','QuotaExceededError');return original.call(this,k,v)};try{await HIS.store.exclusive(()=>HIS.store.set('mh_nursing_notes',[5]));return{caught:false}}catch(e){return{caught:true,mayBeSaved:e.mayBeSaved,saved:localStorage.getItem('mh_nursing_notes')==='[5]'}}finally{Storage.prototype.setItem=original}});
 check('A post-write coordination failure honestly reports possible saved data',meta.caught&&meta.mayBeSaved&&meta.saved,meta);
 check('Coordination scenarios have no uncaught browser errors',errors.length===0,errors);await c.close();
 // Failed sign-out must not redirect or falsely claim success.
 const sc=await context(app.browser),s=await sc.newPage();await login(s,app.base,'superadmin',false);await go(s,app.base,'billing');
 await s.evaluate(()=>{window.__remove=Storage.prototype.removeItem;Storage.prototype.removeItem=function(k){if(k==='mh_session'||k==='mh_session_tab')throw new Error('Synthetic removal failure');return window.__remove.call(this,k)}});
 await s.locator('.profile').click();await s.locator('[data-act=signout]').click();await s.locator('#storage-error').waitFor();
 check('Failed sign-out retains the signed-in screen with a visible warning',s.url().includes('billing.html')&&await s.evaluate(()=>HIS.auth.isSignedIn())&&/Sign-out could not be confirmed/.test(await s.locator('#storage-error').textContent()));
 await s.evaluate(()=>Storage.prototype.removeItem=window.__remove);await s.locator('[data-act=signout]').click();await s.waitForURL(/index\.html/);check('Sign-out can be retried successfully',await s.evaluate(()=>!HIS.auth.isSignedIn()));await sc.close();
 const fc=await context(app.browser);await fc.addInitScript(()=>{window.SharedWorker=function(){throw new Error('Synthetic coordinator failure')}});const f=await fc.newPage();await login(f,app.base,'superadmin',false);await go(f,app.base,'billing');await f.locator('[data-modal=pay]').click();await f.locator('#blmodal [data-i="2"]').fill('1.25');const native=await f.evaluate(()=>localStorage.getItem('mh_tx'));await f.locator('#blok').click();await f.locator('#storage-error').waitFor();check('An unavailable supported coordinator fails before altering records',await f.locator('#blmodal [data-i="2"]').inputValue()==='1.25'&&native===await f.evaluate(()=>localStorage.getItem('mh_tx')));await fc.close();
 // Exercise the actual centavo transaction key, not the obsolete mh_ledger fixture.
 const bc=await context(app.browser),p=await bc.newPage(),bulkErrors=[];p.on('pageerror',e=>bulkErrors.push(e.message));await login(p,app.base,'superadmin',false);await go(p,app.base,'billing');
 const bulk=await p.evaluate(()=>HIS.store.exclusive(()=>{const bill=HIS.billing.byId('BL-8801'),before=HIS.ledger.balanceOf(bill),rows=HIS.ledger.all();for(let i=0;i<2500;i++)rows.push({id:'TX-'+(100000+i),kind:'payment',invoiceId:bill.id,patientId:bill.pt,method:'Cash',reference:'BULK-'+i,amount:1,at:'2026-11-27T08:00:00.000Z',cashier:'Synthetic bulk fixture',status:'posted',notes:'Synthetic 1-centavo payment'});const ok=HIS.store.set('mh_tx',rows);return{ok,before,after:HIS.ledger.balanceOf(bill)}}));
 check('2,500 actual ledger rows preserve centavo arithmetic',bulk.ok&&Math.round((bulk.before-bulk.after)*100)===2500,bulk);
 for(const width of[1440,390,320]){await p.setViewportSize({width,height:900});const start=Date.now();await p.reload({waitUntil:'domcontentloaded'});await p.locator('[data-modal=pay]').waitFor();const data=await p.evaluate(()=>({rows:HIS.ledger.all().filter(t=>String(t.reference).startsWith('BULK-')).length,width:innerWidth,scroll:document.documentElement.scrollWidth}));check('Bulk ledger reload remains complete and fits '+width,data.rows===2500&&data.scroll<=data.width,{...data,ms:Date.now()-start});if(width!==320)await p.screenshot({path:path.join(OUT,'screenshots','bulk-billing-'+width+'.png')})}
 check('Bulk ledger rendering produces no uncaught exception',!bulkErrors.length,bulkErrors);await bc.close();
}finally{await app.close()}console.log(JSON.stringify({checks:results.length,passed:results.filter(x=>x.pass).length,failed:results.filter(x=>!x.pass).length}));process.exitCode=results.some(x=>!x.pass)?1:0})().catch(e=>{console.error(e);process.exitCode=1});
