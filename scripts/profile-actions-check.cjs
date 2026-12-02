const {chromium}=require(process.env.PW||'playwright-core');
const fs=require('node:fs/promises'),path=require('node:path');
const BASE=process.env.BASE||'http://127.0.0.1:8765';
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true}),c=await browser.newContext({viewport:{width:1440,height:1000},locale:'en-PH',timezoneId:'Asia/Manila'}),p=await c.newPage();p.setDefaultTimeout(5000);
 const results=[],errors=[];p.on('pageerror',e=>errors.push(e.message));
 function check(name,pass,detail){results.push({name,pass:!!pass,detail});console.log((pass?'PASS ':'FAIL ')+name+(pass?'':' '+JSON.stringify(detail)));}
 await p.goto(BASE+'/index.html');await p.evaluate(()=>HIS.auth.attempt('superadmin@mediheal.test','MediHeal2026!',true));
 for(const width of [1440,1366,1024,768,390,320]){
   await p.setViewportSize({width,height:1000});await p.goto(BASE+'/profile.html?id=PT-99213');await p.locator('.pf-head').waitFor();
  const hits=await p.evaluate(()=>Array.from(document.querySelectorAll('.pf-head .pf-btn')).map(button=>{const r=button.getBoundingClientRect(),points=[[.5,.5],[.25,.5],[.75,.5]];return {action:button.dataset.act,visible:r.width>0&&r.height>0,pass:points.every(([x,y])=>{const hit=document.elementFromPoint(r.x+r.width*x,r.y+r.height*y);return hit?.closest('button')===button;}),rect:{x:r.x,y:r.y,w:r.width,h:r.height}};}));
  for(const hit of hits)check(hit.action+' has an unobstructed pointer target at '+width,hit.visible&&hit.pass,hit);
  const back=await p.locator('.pf-back').evaluate(e=>{const r=e.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('a')===e;});
  check('Back to Registry has a bounded pointer target at '+width,back);
 }
  await p.setViewportSize({width:1440,height:1000});await p.goto(BASE+'/profile.html?id=PT-99213');await p.locator('.pf-head').waitFor();
 await p.locator('.pf-head [data-act=edit]').click();await p.locator('#pmodal [data-i="0"]').waitFor({state:'visible'});check('Edit opens the real profile dialog',await p.locator('#pmodal [role=dialog]').count()>0||await p.locator('#pmodal').isVisible());
 await p.keyboard.press('Escape');await p.locator('#pmodal [data-i="0"]').waitFor({state:'detached'});check('Escape closes the profile dialog',await p.locator('#pmodal [role=dialog]').count()===0);
 await p.goto(BASE+'/portal.html');
 await p.evaluate(()=>{HIS.auth.signOut();HIS.auth.attempt('patient@mediheal.test','MediHeal2026!',true);HIS.requests.create({patientId:'PT-99213',field:'Contact number',text:'Review-only correction request for layout verification.'});HIS.auth.signOut();HIS.auth.attempt('superadmin@mediheal.test','MediHeal2026!',true);});
 for(const width of [1440,390]){
   await p.setViewportSize({width,height:1000});await p.goto(BASE+'/profile.html?id=PT-99213');await p.locator('.pf-head').waitFor();
  const request=await p.evaluate(()=>{const banner=document.querySelector('.pf-req'),head=document.querySelector('.pf-head');return {exists:!!banner,native:!!banner?.closest('.info-patient-profile'),bottom:banner?.getBoundingClientRect().bottom,head:head.getBoundingClientRect().top};});
  check('pending request is grouped above the record at '+width,request.exists&&request.native&&request.bottom<=request.head,request);
 }
 check('no page exceptions',errors.length===0,errors);
 await browser.close();
 const out=process.env.OUT;if(out){await fs.mkdir(out,{recursive:true});await fs.writeFile(path.join(out,'profile-actions.json'),JSON.stringify(results,null,2));}
 const failed=results.filter(x=>!x.pass).length;console.log(`${results.length-failed} passed, ${failed} failed`);process.exitCode=failed?1:0;
})().catch(e=>{console.error(e);process.exit(1)});
