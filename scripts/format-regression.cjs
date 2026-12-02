// Real viewport, long-name, keyboard and booking regressions from the final formatting scan.
const {boot,context,go,login,save}=require('./audit-harness.cjs');
const results=[];
function check(name,pass,detail){results.push({name,pass:!!pass,detail});console.log(pass?'PASS':'FAIL',name,JSON.stringify(detail||''));save('format-regression.json',results);}
(async()=>{const app=await boot();try{
 const c=await context(app.browser),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await login(p,app.base,'superadmin',false);
 for(const width of [1440,1366,768,390,320]){
  await p.setViewportSize({width,height:900});await go(p,app.base,'appointment-form');
  const r=await p.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,inputs:[...document.querySelectorAll('.f-in,.f-sel .b')].map(e=>({id:e.id||e.parentElement.id,height:e.getBoundingClientRect().height,label:e.labels?.length||e.getAttribute('aria-label')||e.getAttribute('aria-labelledby')}))}));
  check('Appointment form fits and every input is named at '+width,r.scroll<=r.width&&r.inputs.every(x=>x.height>=44&&x.label),r);
  await p.locator('#confirm').click();await p.waitForFunction(()=>!!document.getElementById('msg')?.textContent.trim());check('Empty booking gives a visible reason at '+width,await p.locator('#msg').isVisible()&&!!(await p.locator('#msg').textContent()).trim()&&p.url().endsWith('appointment-form.html'));
  await p.locator('#s-doc .b').focus();await p.keyboard.press('ArrowDown');await p.keyboard.press('Enter');check('Keyboard chooses a doctor and returns to its trigger at '+width,await p.locator('#s-doc .b').evaluate(e=>e===document.activeElement&&e.getAttribute('aria-expanded')==='false'&&e.textContent.trim()!=='Doctors'));
  await p.locator('#s-kind .b').click();await p.locator('h1').click();check('Outside click updates expanded state at '+width,await p.locator('#s-kind .b').getAttribute('aria-expanded')==='false');
 }
 await p.setViewportSize({width:1440,height:900});await go(p,app.base,'dashboard');await p.locator('.profile .nm').evaluate(e=>e.textContent='Alexandria María Dela Cruz '.repeat(12));check('Long signed-in name cannot widen the desktop',await p.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
 for(const width of [390,320]){
  await p.setViewportSize({width,height:900});await go(p,app.base,'personnel');if(await p.locator('details.info-directory:not([open])').count())await p.locator('details.info-directory > summary').click();
  const row=await p.locator('[data-emp=EMP-004]').evaluate(e=>{e.scrollIntoView({block:'center'});const get=s=>e.querySelector(s).getBoundingClientRect().toJSON();return{box:e.getBoundingClientRect().toJSON(),name:get('.nm'),role:get('.rl'),id:get('.id')};});
  check('Personnel names, roles and IDs stay on separate lines at '+width,row.name.bottom<=row.role.top+1&&row.role.bottom<=row.id.top+1&&row.id.right<=row.box.right,row);
  check('Personnel cards have no empty backplates at '+width,await p.locator('.pe-dir').isHidden()&&await p.locator('.pe-prof').isHidden()&&await p.locator('.pe-directory').isVisible());
  await go(p,app.base,'registration-form');const summary=await p.locator('.rf-pb').evaluate(e=>{const r=e.getBoundingClientRect(),n=e.querySelector('b').getBoundingClientRect();return n.top>=r.top&&n.bottom<=r.bottom;});check('Registration summary stays in its own card at '+width,summary);
 }
 // Full keyboard submit through the new semantic form, then reload the stored record.
 await go(p,app.base,'appointment-form');await p.locator('#fn').fill('Formatting');await p.locator('#ln').fill('Keyboard');await p.locator('#ph').fill('+63 917 123 4567');await p.locator('#em').fill('formatting@example.test');await p.locator('#nt').fill('Preserve these notes after redesign');
 for(const id of ['s-doc','s-kind']){await p.locator('#'+id+' .b').focus();await p.keyboard.press('ArrowDown');await p.keyboard.press('Enter');}
 await p.locator('#dt').fill('11/26/2026');await p.locator('#tm').fill('10:30 AM');await p.locator('#tm').press('Enter');await p.waitForURL(u=>u.pathname.endsWith('/appointment-confirmed.html'),{waitUntil:'load'});
 await go(p,app.base,'appointments');const saved=await p.evaluate(()=>HIS.appointmentStore.all().find(x=>x.patient==='Formatting Keyboard'));check('Keyboard booking persists all contact and note data',saved?.patientInfo?.notes==='Preserve these notes after redesign'&&saved.patientInfo.email==='formatting@example.test'&&saved.patientInfo.phone==='+63 917 123 4567',saved?.id);
 check('Formatting regressions have no browser exceptions',!errors.length,errors);await c.close();
}finally{await app.close();}console.log('RESULT',results.filter(x=>x.pass).length,'pass',results.filter(x=>!x.pass).length,'fail');process.exitCode=results.some(x=>!x.pass)?1:0;})().catch(e=>{console.error(e);process.exitCode=1});
