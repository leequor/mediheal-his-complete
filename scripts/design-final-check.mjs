// Rendered regressions from the final design scan. Uses disposable Chrome/storage.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {startServer,openBrowser,signIn} from './_harness.mjs';
const app=process.env.SITE?null:await startServer(0);
const base=(process.env.SITE||'http://127.0.0.1:'+app.server.address().port).replace(/\/$/,'');
const out=process.env.OUT; if(out)fs.mkdirSync(out,{recursive:true});
const {browser}=await openBrowser();const results=[];
function check(name,value,detail){results.push({name,pass:!!value,detail});console.log((value?'PASS ':'FAIL ')+name+(value?'':' '+JSON.stringify(detail)));}
async function go(page,file){await page.goto(base+'/'+file);await page.evaluate(async()=>{if(HIS.sampleActivity)await HIS.sampleActivity.ready;await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});}
async function fullText(locator){return locator.evaluateAll(nodes=>nodes.filter(e=>e.checkVisibility({checkVisibilityCSS:true})).filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>({text:e.textContent,width:e.clientWidth,need:e.scrollWidth})));}
try{
 const c=await browser.newContext({viewport:{width:1440,height:900}}),p=await c.newPage();
 await go(p,'index.html');assert.equal((await signIn(p)).ok,true);
 for(const width of [1920,1440,1366,1024,768,390,320]){
  await p.setViewportSize({width,height:900});
  await go(p,'charges.html');
  const charge=await fullText(p.locator('.ad-g-chg .ad-who b,.ad-g-chg .ad-who small,.ad-g-enc .ad-who b'));
  check('charge descriptions and patient names remain readable at '+width,!charge.length,charge);
  await go(p,'settings.html');const services=await fullText(p.locator('.ad-g-cfg .ad-who b'));
  check('service tariff names remain readable at '+width,!services.length,services);
  await go(p,'personnel.html');
  const directory=p.locator('details.info-directory');
  if(!await directory.evaluate(n=>n.open))await directory.locator('summary').click();
  const avatar=await p.locator('.info-directory-content .pe-r .av').evaluateAll(nodes=>nodes.filter(e=>e.checkVisibility()).map(e=>{const r=e.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(e);const t=range.getBoundingClientRect();return {text:e.textContent,offset:Math.abs((r.top+r.bottom-t.top-t.bottom)/2),contained:t.top>=r.top&&t.bottom<=r.bottom};}));
  check('personnel initials are centered and contained at '+width,avatar.length>0&&avatar.every(a=>a.offset<=2&&a.contained),avatar);
  }
  for(const [width,height] of [[1440,900],[1440,768],[1024,768],[390,844],[320,640],[844,390]]){
   await p.setViewportSize({width,height});
   for(const [file,trigger,selector] of [
    ['appointments.html','button[data-edit]','.modal'],
    ['claims.html','button[data-open]','.cl-card'],
    ['personnel.html','button[data-modal=edit]','.pe-modal'],
    ['consultation.html','button[data-hist]','.modal']
   ]){
    await go(p,file);await p.locator(trigger).first().click();
    const dialog=p.locator(selector).last();await dialog.waitFor({state:'visible'});
    const layout=await dialog.evaluate(d=>{const r=d.getBoundingClientRect(),bad=[];for(const e of d.querySelectorAll('input,select,textarea,button,h3,p,label,.pe-m-l')){const b=e.getBoundingClientRect();if(!b.width||!b.height||!e.checkVisibility())continue;if(b.left<r.left-1||b.right>r.right+1)bad.push(e.textContent||e.name);}return {fit:r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1,bad,scroll: getComputedStyle(d).overflowY};});
    check(file+' dialog fits '+width+'x'+height,layout.fit&&!layout.bad.length,layout);
    const actions=await dialog.locator('button').evaluateAll(nodes=>nodes.filter(e=>e.checkVisibility()).map(e=>{e.scrollIntoView({block:'nearest',inline:'nearest'});const r=e.getBoundingClientRect();return {text:e.textContent,reachable:r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1};}));
    check(file+' dialog actions remain reachable '+width+'x'+height,actions.length>0&&actions.every(a=>a.reachable),actions);
    if(file==='personnel.html'&&width<1440){
     const pairs=await dialog.locator('input,select,textarea').evaluateAll(nodes=>nodes.map(f=>{const label=f.labels[0],r=f.getBoundingClientRect(),l=label?.getBoundingClientRect();return {field:f.dataset.f,label:!!l,ordered:!!l&&l.bottom<=r.top+1&&r.top-l.bottom<24};}));
     check('personnel labels sit above their fields '+width+'x'+height,pairs.every(v=>v.label&&v.ordered),pairs);
    }
    if(out&&[320,844,1440].includes(width))await p.screenshot({path:path.join(out,file.replace('.html','')+'-dialog-'+width+'x'+height+'.png')});
   }
  }
  await p.setViewportSize({width:1440,height:900});await go(p,'claims.html');
  await p.locator('.ad-alert-row').first().waitFor({state:'visible'});
  const followUps=await p.locator('.ad-alert-row').allTextContents();
  check('claim follow-up dates use the shared date format',followUps.length>0&&!followUps.join(' ').match(/\b\d{4}-\d{2}-\d{2}\b/),followUps);
  await go(p,'payroll.html');check('payroll payment date uses the shared date format',!(await p.locator('.pr-date').innerText()).match(/\b\d{4}-\d{2}-\d{2}\b/));
  await go(p,'portal.html');assert.equal((await p.evaluate(()=>HIS.auth.attempt('patient@mediheal.test','MediHeal2026!',true))).ok,true);
 for(const width of [1440,1366,1200,1100,1024,960,900,820,800,780,768,761,760,700,600,390,320]){
  await p.setViewportSize({width,height:900});await go(p,'portal.html#medical');
  const tables=await p.locator('.pt-record-group .pt-tbl').evaluateAll(nodes=>nodes.filter(t=>t.checkVisibility()).map(t=>{const a=t.getBoundingClientRect(),b=t.closest('.pt-block-b').getBoundingClientRect();return {section:t.closest('.pt-block').querySelector('h3').textContent,right:a.right-b.right,left:b.left-a.left};}));
  check('portal clinical tables fit their content column at '+width,tables.length>0&&tables.every(t=>t.right<=1&&t.left<=1),tables);
  check('critical result stays visible at '+width,await p.locator('.pt-tbl .pt-badge').filter({hasText:/^Critical$/}).isVisible());
  if(out&&[1440,1024,768,390].includes(width))await p.screenshot({path:path.join(out,'medical-'+width+'.png'),fullPage:true});
 }
 await c.close();
}finally{await browser.close();if(app)await new Promise(r=>app.server.close(r));}
if(out)fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2));
console.log(results.filter(r=>r.pass).length+' passed, '+results.filter(r=>!r.pass).length+' failed');
assert.ok(results.every(r=>r.pass),'Final design regressions must pass');
