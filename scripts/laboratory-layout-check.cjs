const { chromium } = require(process.env.PW || 'C:/Users/nekoc/node_modules/playwright-core/index.js');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const BASE = process.env.BASE || 'http://127.0.0.1:8770';
const phase = process.argv.includes('--before') ? 'before' : 'after';
const out = path.resolve('qa/alignment-2026-12-02/laboratory');
(async () => {
 await fs.mkdir(out, {recursive:true});
 const browser = await chromium.launch({channel:'chrome',headless:true});
 const context = await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'Asia/Manila'});
 const page = await context.newPage();
 const errors=[]; page.on('pageerror', e=>errors.push(e.message));
 try {
  await page.goto(BASE+'/index.html');
  await page.locator('#sie').fill('laboratory@mediheal.test');
  await page.locator('#sip').fill('MediHeal2026!');
  await page.locator('#siBtn').click();
  await page.waitForURL(/dashboard|laboratory/);
  await page.goto(BASE+'/laboratory.html');
  await page.getByRole('heading',{name:'Test orders',exact:true}).waitFor();
  await page.evaluate(()=>document.fonts.ready);
  const measurements=[];
  for (const width of [1440,1366,1024,768,390,320]) {
   await page.setViewportSize({width,height:1000});
   await page.screenshot({path:path.join(out,phase+'-'+width+'.png'),fullPage:true});
   const m=await page.evaluate(()=>({width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth,rows:document.querySelectorAll('.ad-tr').length,clipped:[...document.querySelectorAll('.ad-tr .ad-who b,.ad-tr .ad-who small')].filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.textContent),toolbar:[...document.querySelector('.ad-bar').children].map(n=>({text:n.textContent,rect:n.getBoundingClientRect().toJSON()}))}));
   measurements.push(m);
   if(phase==='after'){
    assert.equal(m.overflow,false,'page overflow '+width);
    assert.deepEqual(m.clipped,[],'clipped row content '+width);
    const layout=await page.evaluate(()=>{
     const header=document.querySelector('.ad-th'), row=document.querySelector('.ad-tr');
     const visible=getComputedStyle(header).display!=='none';
     const edges=visible?[...header.children].map((cell,i)=>Math.abs(cell.getBoundingClientRect().left-row.children[i].getBoundingClientRect().left)):[];
     const controls=[...document.querySelectorAll('.ad-bar .ad-search,.ad-bar .ad-sel,.ad-bar .ad-btn')].map(n=>n.getBoundingClientRect());
     return {edges,controlsAligned:innerWidth<1280||controls.every(n=>Math.abs(n.top-controls[0].top)<1),captionsHidden:!visible||[...row.children].every(n=>getComputedStyle(n,'::before').display==='none')};
    });
    assert.ok(layout.edges.every(n=>n<1),'header/row left edges '+width);
    assert.equal(layout.captionsHidden,true,'table captions hidden '+width);
    assert.equal(layout.controlsAligned,true,'toolbar controls aligned '+width);
    m.alignment=layout;
   }
  }
  const flows=[];
  const observations=[];
  async function check(name, fn) { await fn(); flows.push(name); }
  if (phase==='after') {
   const row=id=>page.locator('.ad-tr').filter({has:page.getByText(id,{exact:true})});
   await check('search empty state and keyboard clear',async()=>{
    await page.getByRole('searchbox',{name:'Search orders'}).fill('no-such-order');
    await page.getByText('No orders match',{exact:true}).waitFor();
    await page.getByRole('searchbox',{name:'Search orders'}).press('Control+A');
    await page.getByRole('searchbox',{name:'Search orders'}).press('Backspace');
    await page.waitForFunction(()=>document.querySelectorAll('.ad-tr').length===7);
   });
   await check('status and priority filters',async()=>{
    await page.getByRole('combobox',{name:'Filter by status'}).selectOption('Ordered');
    await page.waitForFunction(()=>document.querySelectorAll('.ad-tr').length===1);
    await page.getByRole('combobox',{name:'Filter by status'}).selectOption('all');
    await page.getByRole('combobox',{name:'Filter by priority'}).selectOption('STAT');
    await page.waitForFunction(()=>document.querySelectorAll('.ad-tr').length===1);
    await page.getByRole('combobox',{name:'Filter by priority'}).selectOption('all');
   });
   await check('phone order form and Escape return',async()=>{
    for(const width of [390,320]) {
     await page.setViewportSize({width,height:844});
     await page.getByRole('button',{name:'+ New order',exact:true}).click();
     await page.getByRole('dialog').waitFor();
     await page.screenshot({path:path.join(out,'order-modal-'+width+'.png')});
     assert.equal(await page.getByRole('dialog').evaluate(n=>n.scrollWidth>n.clientWidth+1),false);
     await page.keyboard.press('Escape');
     await page.waitForFunction(()=>document.getElementById('lbNew')===document.activeElement);
    }
   });
   await check('create order through form',async()=>{
    await page.getByRole('button',{name:'+ New order',exact:true}).click();
    await page.getByLabel('Patient',{exact:true}).selectOption('PT-99212');
    await page.getByLabel('Test',{exact:true}).selectOption('Potassium');
    await page.getByLabel('Priority',{exact:true}).selectOption('Urgent');
    await page.getByLabel('Clinical note for the laboratory (optional)').fill('Layout verification sample only');
    await page.getByRole('button',{name:'Create order',exact:true}).click();
    await row('LAB-0008').waitFor();
   });
   await check('collection and processing use only allowed actions',async()=>{
    await row('LAB-0008').getByRole('button',{name:'Collect specimen',exact:true}).click();
    await row('LAB-0008').getByRole('button',{name:'Start processing',exact:true}).click();
    await row('LAB-0008').getByRole('button',{name:'Enter result',exact:true}).waitFor();
   });
   await check('empty and whitespace result errors retain draft',async()=>{
    await row('LAB-0008').getByRole('button',{name:'Enter result',exact:true}).click();
    await page.getByRole('button',{name:'Save result',exact:true}).click();
    assert.equal(await page.getByLabel('Result value or reading').evaluate(n=>n.validity.valueMissing),true);
    await page.getByLabel('Result value or reading').fill('   ');
    await page.getByRole('button',{name:'Save result',exact:true}).click();
    await page.locator('#mdErr').filter({hasText:/result/i}).waitFor();
    await page.screenshot({path:path.join(out,'result-error-320.png')});
    assert.equal(await page.evaluate(()=>HIS.lab.byId('LAB-0008').status),'In Process');
   });
   await check('critical result remains draft until validation',async()=>{
    await page.getByLabel('Result value or reading').fill('7.2');
    assert.equal(await page.getByLabel('Flag',{exact:true}).inputValue(),'Critical');
    await page.getByRole('button',{name:'Save result',exact:true}).click();
    await page.waitForFunction(()=>HIS.lab.byId('LAB-0008').status==='Resulted');
    await row('LAB-0008').getByRole('button',{name:'Validate',exact:true}).click();
    await page.waitForFunction(()=>HIS.lab.byId('LAB-0008').status==='Validated');
    await page.locator('.ad-alert-row').filter({hasText:'LAB-0008'}).getByRole('button',{name:'Acknowledge',exact:true}).click();
    await page.waitForFunction(()=>HIS.lab.byId('LAB-0008').criticalAck===true);
   });
   await check('cancel requires reason and preserves billing policy',async()=>{
    await row('LAB-0003').getByRole('button',{name:'Cancel',exact:true}).click();
    await page.getByRole('button',{name:'Cancel order',exact:true}).click();
    assert.equal(await page.getByLabel('Reason',{exact:true}).evaluate(n=>n.validity.valueMissing),true);
    assert.match(await page.getByRole('dialog').innerText(),/charge will be voided/i);
    await page.screenshot({path:path.join(out,'cancel-error-320.png')});
    await page.getByLabel('Reason',{exact:true}).fill('Layout verification cancellation');
    await page.getByRole('button',{name:'Cancel order',exact:true}).click();
    await page.waitForFunction(()=>HIS.lab.byId('LAB-0003').status==='Cancelled');
   });
   await check('long text result wraps across supported widths',async()=>{
    await row('LAB-0004').getByRole('button',{name:'Enter result',exact:true}).click();
    await page.getByLabel('Result value or reading').fill('Layout verification only: a long sample reading with several clauses and an_unbroken_identifier_123456789012345678901234567890');
    await page.getByRole('button',{name:'Save result',exact:true}).click();
    for(const width of [1440,1366,1024,768,390,320]) {
     await page.setViewportSize({width,height:1000});
     await row('LAB-0004').scrollIntoViewIfNeeded();
     const clipped=await row('LAB-0004').evaluate(n=>[...n.children].filter(c=>{const a=c.getBoundingClientRect(),b=n.getBoundingClientRect();return a.right>b.right+1||a.left<b.left-1||c.scrollWidth>c.clientWidth+1;}).map(c=>c.textContent));
     assert.deepEqual(clipped,[],'long row clipping '+width);
     await row('LAB-0004').screenshot({path:path.join(out,'long-result-'+width+'.png')});
    }
   });
   // Observe an existing domain limitation without changing or defining the rule.
   await row('LAB-0005').getByRole('button',{name:'Cancel',exact:true}).click();
   await page.getByLabel('Reason',{exact:true}).fill('   ');
   await page.getByRole('button',{name:'Cancel order',exact:true}).click();
   await page.waitForFunction(()=>HIS.lab.byId('LAB-0005').status==='Cancelled');
   observations.push(await page.evaluate(()=>({name:'Pre-existing whitespace cancellation reason acceptance',source:'assets/js/lab.js:303-312',order:{status:HIS.lab.byId('LAB-0005').status,cancelReason:HIS.lab.byId('LAB-0005').cancelReason}})));
   await check('report dialog readable on phone',async()=>{
    await row('LAB-0001').getByRole('button',{name:'View report',exact:true}).click();
    await page.getByRole('heading',{name:'Laboratory report',exact:true}).waitFor();
    assert.equal(await page.getByRole('dialog').evaluate(n=>n.scrollWidth>n.clientWidth+1),false);
    await page.screenshot({path:path.join(out,'report-modal-320.png')});
    await page.keyboard.press('Escape');
   });
  }
  await fs.writeFile(path.join(out,phase+'-measurements.json'),JSON.stringify({measurements,flows,observations,errors},null,2));
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({phase,measurements:measurements.map(({width,overflow,rows,clipped})=>({width,overflow,rows,clipped})),errors},null,2));
 } finally {await context.close();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
