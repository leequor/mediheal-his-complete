// Behavioural regression: normal pointer clicks must reach intake actions.
// Isolated Chromium storage only; no owner browser and no persisted test patients.
const {chromium}=require(process.env.PW||'playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'}), results=[];
 try {
  const context=await browser.newContext({viewport:{width:390,height:844}}), page=await context.newPage();
  const base=process.env.BASE||'http://127.0.0.1:8770';
  await page.goto(base+'/');
  assert.ok(await page.evaluate(()=>HIS.auth.attempt('superadmin@mediheal.test','MediHeal2026!',true)),'authenticate isolated account');
  for(const slug of ['registration-form','outpatient-form']) for(const width of [1440,1366,1024,768,390,320]) for(const action of ['section','confirm']){
   await page.setViewportSize({width,height:844});
   await page.goto(base+'/'+slug+'.html');
   await page.locator('.ren-intake-index button').first().waitFor();
   await page.evaluate(()=>document.fonts.ready);
   if(width===390 && action==='confirm')await page.screenshot({path:'qa/hci-renovation/'+slug+'-390.png',fullPage:true});
   await page.locator('#f-first').fill('PointerDraft');
   const target=action==='section'?page.locator('.ren-intake-index button').last():page.getByRole('button',{name:'Confirm Registration',exact:true});
   await target.scrollIntoViewIfNeeded();
   const box=await target.boundingBox();
   const hit=await page.evaluate(({x,y})=>{const e=document.elementFromPoint(x,y);return {tag:e?.tagName,id:e?.id,cls:e?.className}}, {x:box.x+box.width/2,y:box.y+box.height/2});
   try{
    await target.click({timeout:1600});
    assert.equal(new URL(page.url()).pathname,'/'+slug+'.html','click must preserve intake route');
    assert.equal(await page.locator('#f-first').inputValue(),'PointerDraft','draft survives click');
    if(action==='section')assert.equal(await page.evaluate(()=>document.activeElement.id),await target.getAttribute('data-info-section'),'section heading receives focus');
    else assert.ok(await page.locator('.rf-err,.invalid,[aria-invalid=true]').count()>0 || await page.locator('[role=alert],.toast').count()>0,'invalid confirmation supplies validation feedback');
    results.push({slug,width,action,passed:true,hit});
   }catch(error){results.push({slug,width,action,passed:false,hit,error:String(error.message).split('\n')[0]});}
  }
  const report={passed:results.filter(r=>r.passed).length,failed:results.filter(r=>!r.passed).length,results};
  console.log(JSON.stringify(report,null,2)); if(process.env.OUT)fs.writeFileSync(process.env.OUT,JSON.stringify(report,null,2));
  assert.equal(report.failed,0,'intake pointer actions must remain reachable');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
