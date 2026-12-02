const {chromium}=require(process.env.PW||'playwright-core');
const assert=require('node:assert/strict');
const BASE=process.env.BASE||'http://127.0.0.1:8765';
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const ctx=await browser.newContext({viewport:{width:390,height:1000},locale:'en-PH',timezoneId:'Asia/Manila'});
 const p=await ctx.newPage();p.setDefaultTimeout(5000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
 let pass=0,fail=0;const check=(name,fn)=>{try{fn();pass++;console.log('PASS '+name);}catch(e){fail++;console.log('FAIL '+name+' — '+e.message);}};
 await p.goto(BASE+'/index.html');await p.evaluate(()=>HIS.auth.attempt('superadmin@mediheal.test','MediHeal2026!',true));
 for(const route of ['consultation','treatment','nursing','personnel']){
  await p.goto(BASE+'/'+route+'.html');await p.waitForTimeout(100);
  const r=await p.evaluate(()=>{const n=document.querySelector('.tp-name,.pe-name');return {y:n?.getBoundingClientRect().y,dir:!!document.querySelector('details.info-directory'),closed:document.querySelector('details.info-directory')?.open===false,fields:document.querySelectorAll('.info-selected-record .info-field').length,actions:!!document.querySelector('.info-selected-record .info-record-actions')};});
  check(route+' shows selected identity within the first screen',()=>assert.ok(r.y>=0&&r.y<800,JSON.stringify(r)));
  check(route+' has an expandable mobile directory',()=>assert.ok(r.dir&&r.closed));
  check(route+' groups labeled record fields and contextual actions',()=>assert.ok(r.fields>=6&&r.actions));
  if(r.dir){
   await p.locator('details.info-directory > summary').click();
   const first=p.locator('details.info-directory [data-pt],details.info-directory [data-plan],details.info-directory [data-emp]').first();
   await first.click();await p.waitForTimeout(100);
   const closed=await p.locator('details.info-directory').evaluate(e=>!e.open);
   check(route+' collapses directory after choosing a record',()=>assert.equal(closed,true));
   const focused=await p.evaluate(()=>document.activeElement.matches('.info-selected-record .tp-name,.info-selected-record .pe-name'));
   check(route+' returns focus to the selected identity',()=>assert.equal(focused,true));
  }
 }
 for(const route of ['claims','reports','accounts','laboratory','pharmacy']){
  await p.goto(BASE+'/'+route+'.html');await p.waitForTimeout(100);
  const labeled=await p.locator('.ad-tr [data-label]').count();
  check(route+' gives mobile values their column labels',()=>assert.ok(labeled>0));
  const mismatches=await p.evaluate(()=>Array.from(document.querySelectorAll('.ad-card')).flatMap(card=>{const header=card.querySelector('.ad-th');if(!header)return[];return Array.from(card.querySelectorAll('.ad-tr')).filter(row=>row.children.length!==header.children.length).map(row=>({header:header.children.length,row:row.children.length}));}));
  check(route+' aligns every value with its matching column',()=>assert.deepEqual(mismatches,[]));
 }
 await p.goto(BASE+'/reports.html');
 const text=await p.locator('#stage').innerText();
 check('reports separates patient accounts from bed capacity',()=>{assert.match(text,/Patient accounts/);assert.match(text,/Beds and admissions/);});
 check('reports explains coverage in the balance',()=>assert.match(text,/Balance = charges.*payments.*coverage/i));
 const sort=await p.evaluate(()=>{
  const input=[{id:'closed',status:'Validated',priority:'STAT',orderedAt:'2026-08-01'},{id:'routine',status:'Ordered',priority:'Routine',orderedAt:'2026-08-01'},{id:'urgent-new',status:'Ordered',priority:'Urgent',orderedAt:'2026-08-03'},{id:'urgent-old',status:'Ordered',priority:'Urgent',orderedAt:'2026-08-02'},{id:'stat',status:'Ordered',priority:'STAT',orderedAt:'2026-08-04'}];
  const before=JSON.stringify(input);return {order:HIS.info.workQueue(input,['Validated','Cancelled'],true).map(x=>x.id),unchanged:JSON.stringify(input)===before};
 });
 check('work queue uses explicit priority then oldest open order',()=>assert.deepEqual(sort.order,['stat','urgent-old','urgent-new','routine','closed']));
 check('presentation sorting leaves the source array unchanged',()=>assert.equal(sort.unchanged,true));
 await p.goto(BASE+'/departments.html');const names=await p.locator('.dp-name').allTextContents();
 check('department directory is alphabetical',()=>assert.deepEqual(names,names.slice().sort((a,b)=>a.localeCompare(b,'en-PH'))));
 await p.goto(BASE+'/billing.html');const billOrder=await p.evaluate(()=>Array.from(document.querySelectorAll('.bl-row')).map(r=>({id:r.dataset.id,paid:HIS.ledger.balanceOf(HIS.billing.byId(r.dataset.id))<=0})));
 check('unpaid invoices precede settled invoices',()=>assert.deepEqual(billOrder.map(r=>r.paid),billOrder.map(r=>r.paid).sort()));
 await p.goto(BASE+'/profile.html');
 const profile=await p.locator('#stage').innerText();
 check('profile groups care before personal administration',()=>assert.ok(profile.indexOf('Visit and care')>=0&&profile.indexOf('Visit and care')<profile.indexOf('Personal and contact')));
 await p.setViewportSize({width:1440,height:1000});await p.goto(BASE+'/consultation.html');
 const desktop=await p.locator('details.info-directory').count();
 check('desktop retains a visible directory',()=>assert.ok(desktop>0));
 if(desktop){const open=await p.locator('details.info-directory').evaluate(e=>e.open);check('desktop directory is expanded',()=>assert.equal(open,true));}
 const desktopSize=await p.locator('.info-selected-record').evaluate(e=>e.getBoundingClientRect().width).catch(()=>0);
 check('desktop gives the selected record a readable content width',()=>assert.ok(desktopSize>600,String(desktopSize)));
 check('no browser exceptions',()=>assert.deepEqual(errors,[]));
 await browser.close();console.log(`${pass} passed, ${fail} failed`);process.exitCode=fail?1:0;
})().catch(e=>{console.error(e);process.exit(1)});
