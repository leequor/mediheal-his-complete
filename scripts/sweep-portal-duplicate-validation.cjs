// Exercises duplicate-offer linking in disposable browser state.
// Invalid password, consent, or stale identity must not create/link an account or a session.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const OUT=process.env.OUT||path.join(os.tmpdir(),'mediheal-portal-duplicate-validation');
const {chromium}=require(process.env.PW||'playwright-core');
let BASE=process.env.BASE;
const scenarios=[
 {name:'weak password',change:async p=>p.locator('#pt-pw').fill('weak'),message:/at least 12 characters/i,password:'weak',privacy:true,terms:true},
 {name:'missing privacy consent',change:async p=>p.locator('#pt-privacy').uncheck(),message:/Privacy Notice and Terms/i,password:'ValidPassword2026',privacy:false,terms:true},
 {name:'missing terms consent',change:async p=>p.locator('#pt-terms').uncheck(),message:/Privacy Notice and Terms/i,password:'ValidPassword2026',privacy:true,terms:false},
 {name:'stale duplicate identity',change:async p=>p.locator('#pt-signup input[name=last]').fill('Different'),message:/record match changed/i,password:'ValidPassword2026',privacy:true,terms:true},
 {name:'changed date of birth',change:async p=>p.locator('#pt-signup input[name=dob]').fill('1993-08-16'),message:/record match changed/i,password:'ValidPassword2026',privacy:true,terms:true},
 {name:'missing first name',change:async p=>p.locator('#pt-signup input[name=first]').fill(''),message:/first and last name/i,password:'ValidPassword2026',privacy:true,terms:true},
 {name:'invalid edited email',change:async p=>p.locator('#pt-signup input[name=email]').fill('invalid'),message:/valid email/i,password:'ValidPassword2026',privacy:true,terms:true},
 {name:'changed registry mobile after duplicate offer',change:async()=>{},race:async(p,patient)=>{const r=await p.evaluate(id=>HIS.registry.update(id,{mobile:'09176660234'}),patient.id);if(!r.ok)throw new Error(r.error);},message:/mobile number you entered does not match/i,password:'ValidPassword2026',privacy:true,terms:true}
];
async function storage(page){return page.evaluate(()=>JSON.stringify({local:Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).sort().map(k=>[k,localStorage.getItem(k)]),session:Array.from({length:sessionStorage.length},(_,i)=>sessionStorage.key(i)).sort().map(k=>[k,sessionStorage.getItem(k)])}));}
async function setup(browser,email){
 const context=await browser.newContext({viewport:{width:1280,height:900},locale:'en-PH',timezoneId:'Asia/Manila'}),page=await context.newPage();
 if(process.argv.includes('--without-fix')) {
  const source=fs.readFileSync(path.join(__dirname,'../assets/js/portal.js'),'utf8');
  // Restore the pre-fix linkDuplicate body: no revalidation and the stale offered candidate.
  const guard="    var checked = validateSignUp($('#pt-signup'), p);\n    if (!checked.ok) { say(checked.error, 'bad'); return; }\n    p = checked.candidate;\n    var mobile = checked.data.mobile;";
  assert.equal(source.split(guard).length,2,'Expected exactly one duplicate-link validation guard');
  const original=source.replace(guard,"    var f = new FormData($('#pt-signup'));\n    var mobile = String(f.get('mobile') || '');");
  await page.route('**/assets/js/portal.js',r=>r.fulfill({contentType:'text/javascript',body:original}));
 }
 await page.goto(BASE+'/portal.html#signup',{waitUntil:'load'});
 const patient=await page.evaluate(()=>{const r=HIS.registry.create({first:'Portal',last:'Boundary',name:'Portal Boundary',dob:'1992-08-16',mobile:'09175550123',email:'portal-boundary@example.ph',type:'Outpatient'});if(!r.ok)throw new Error(r.error);return{id:r.patient.id,mobile:r.patient.mobile};});
 await page.locator('#pt-signup input[name=first]').fill('Portal');
 await page.locator('#pt-signup input[name=last]').fill('Boundary');
 await page.locator('#pt-signup input[name=dob]').fill('1992-08-16');
 await page.locator('#pt-signup input[name=mobile]').fill(patient.mobile);
 await page.locator('#pt-signup input[name=email]').fill(email);
 await page.locator('#pt-pw').fill('ValidPassword2026');
 await page.locator('#pt-privacy').check();await page.locator('#pt-terms').check();
 await page.locator('#pt-signup button[type=submit]').click();
 await page.getByRole('button',{name:/This is me.*link my record/i}).waitFor({state:'visible'});
 return{context,page,patient,before:await storage(page)};
}
(async()=>{
 let app, browser; const results=[];
 fs.mkdirSync(OUT,{recursive:true});
 try{
  if(!BASE){app=await(await import('./_harness.mjs')).startServer(0);BASE='http://127.0.0.1:'+app.server.address().port;}
  browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',headless:true});
  for(let i=0;i<scenarios.length;i++){
   const test=scenarios[i],email='duplicate-'+i+'@example.ph',state=await setup(browser,email);
   try{
    await test.change(state.page);
    if(test.race)await test.race(state.page,state.patient);
    state.before=await storage(state.page);
    await state.page.locator('[data-dup=link]').click();
    await state.page.waitForFunction(()=>location.hash==='#home'||(document.querySelector('#pt-signup-error')||{}).textContent.trim().length>0);
    const after=await state.page.evaluate(({email,before,patientId})=>({account:!!HIS.accounts.byEmail(email),linked:!!HIS.registry.accountFor(patientId),signedIn:!!HIS.auth.account(),unchanged:JSON.stringify({local:Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).sort().map(k=>[k,localStorage.getItem(k)]),session:Array.from({length:sessionStorage.length},(_,i)=>sessionStorage.key(i)).sort().map(k=>[k,sessionStorage.getItem(k)])})===before,hash:location.hash,message:(document.querySelector('#pt-signup-error')||{}).textContent||'',password:document.querySelector('#pt-pw')?.value||'',privacy:document.querySelector('#pt-privacy')?.checked,terms:document.querySelector('#pt-terms')?.checked}),{email,before:state.before,patientId:state.patient.id});
    const pass=!after.account&&!after.linked&&!after.signedIn&&after.unchanged&&after.hash==='#signup'&&test.message.test(after.message)&&after.password===test.password&&after.privacy===test.privacy&&after.terms===test.terms;
    results.push({name:test.name,pass,observed:after});console.log((pass?'PASS ':'FAIL ')+JSON.stringify(results[results.length-1]));
     if(test.name==='missing privacy consent'&&!process.argv.includes('--without-fix')){await state.page.setViewportSize({width:390,height:900});await state.page.evaluate(()=>document.fonts.ready);await state.page.screenshot({path:path.join(OUT,'signup-validation-390.png'),fullPage:true});}
   }finally{await state.context.close();}
  }
  const email='duplicate-valid@example.ph',state=await setup(browser,email);
  try{
   await state.page.locator('[data-dup=link]').click();
   await state.page.waitForFunction(()=>location.hash==='#home');
   const valid=await state.page.evaluate(({email,patientId})=>({account:HIS.accounts.byEmail(email),linked:HIS.registry.accountFor(patientId),signedIn:!!HIS.auth.account(),hash:location.hash}),{email,patientId:state.patient.id});
   const pass=!!valid.account&&valid.linked?.id===valid.account.id&&valid.signedIn&&valid.hash==='#home';
   results.push({name:'valid duplicate link still succeeds',pass,observed:{account:!!valid.account,linked:valid.linked?.id||null,signedIn:valid.signedIn,hash:valid.hash}});console.log((pass?'PASS ':'FAIL ')+JSON.stringify(results[results.length-1]));
  }finally{await state.context.close();}
 }finally{if(browser)await browser.close();if(app)await new Promise(r=>app.server.close(r));}
 fs.writeFileSync(path.join(OUT,process.argv.includes('--without-fix')?'without-fix.json':'results.json'),JSON.stringify(results,null,2));
 assert.equal(results.filter(x=>!x.pass).length,0,'Portal duplicate-link assertions failed');
 console.log('PASS '+results.length+' portal duplicate-link assertions');
})().catch(e=>{console.error(e.stack||e);process.exitCode=1;});
