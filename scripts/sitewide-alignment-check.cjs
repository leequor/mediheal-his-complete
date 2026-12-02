// Rendered alignment regression: checks text edges, column tracks and overflow.
// Isolated Chrome/storage only. Set ONLY=reports for the focused proof.
const {chromium}=require(process.env.PW||'playwright-core');
const fs=require('node:fs');const path=require('node:path');const assert=require('node:assert/strict');
const base=process.env.BASE||'http://127.0.0.1:8770';
const widths=(process.env.WIDTHS||'1917,1440,1366,1024,768,390,320').split(',').map(Number);
const pages=process.env.ONLY?process.env.ONLY.split(',').map(x=>x.replace(/\.html$/,'')):['reports','audit','settings','accounts','charges','claims','admissions','laboratory','pharmacy','registration','appointments','payroll','attendance','billing'];
(async()=>{const browser=await chromium.launch({channel:'chrome'});const samples=[],failures=[];let alignedColumns=0;
 const out=process.env.OUT||'qa/alignment-2026-12-02/sitewide.json';fs.mkdirSync(path.dirname(out),{recursive:true});
 try{const c=await browser.newContext({viewport:{width:1440,height:1000}}),p=await c.newPage();
 await p.goto(base+'/');assert.ok(await p.evaluate(()=>HIS.auth.attempt('superadmin@mediheal.test','MediHeal2026!',true)));
 for(const slug of pages)for(const width of widths){await p.setViewportSize({width,height:1000});await p.goto(base+'/'+slug+'.html');await p.locator('h1').first().waitFor();await p.evaluate(()=>document.fonts.ready);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const v=await p.evaluate(()=>{const bad=[],cols=[];const visible=e=>e&&e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0&&getComputedStyle(e).display!=='none';const box=e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}};const glyph=e=>{const r=document.createRange();r.selectNodeContents(e);const b=r.getBoundingClientRect();return {left:b.left,right:b.right}};
 document.querySelectorAll('.ad-th').forEach(h=>{if(!visible(h))return;const root=h.closest('.ad-card')||h.parentElement;const rows=[...root.querySelectorAll('.ad-tr')].filter(r=>visible(r)&&r.closest('.ad-card')===h.closest('.ad-card'));
 const hs=[...h.children];rows.forEach((r,ri)=>{const cs=[...r.children];if(cs.length!==hs.length){bad.push({kind:'column-count',heading:root.querySelector('h2')?.textContent,row:ri,headers:hs.length,cells:cs.length});return;}
 cs.forEach((cell,i)=>{const hc=hs[i],b=box(cell),hb=box(hc);if(Math.abs(b.left-hb.left)>2||Math.abs(b.right-hb.right)>2)bad.push({kind:'column-track',column:hc.textContent,row:ri,body:b,header:hb});
 if(cell.classList.contains('num')){const a=getComputedStyle(cell).textAlign,ha=getComputedStyle(hc).textAlign;const cg=glyph(cell),hg=glyph(hc);cols.push({heading:root.querySelector('h2')?.textContent,column:hc.textContent,bodyAlign:a,headerAlign:ha,delta:Math.round((cg.right-hg.right)*100)/100});if(a!==ha||Math.abs(cg.right-hg.right)>2)bad.push({kind:'numeric-edge',column:hc.textContent,row:ri,bodyAlign:a,headerAlign:ha,delta:cg.right-hg.right});}
 });});});
 return {overflow:document.documentElement.scrollWidth>innerWidth+1,bad,cols};});
 alignedColumns+=v.cols.length;if(v.overflow)failures.push({slug,width,kind:'document-overflow'});v.bad.forEach(b=>failures.push({slug,width,...b}));samples.push({slug,width,columns:v.cols.length,issues:v.bad.length,overflow:v.overflow});
 if(slug==='reports'&&[1917,390].includes(width)){const suffix=process.env.PHASE||'current';await p.screenshot({path:path.dirname(out)+'/reports-'+width+'-'+suffix+'.png',fullPage:true});}
 }
 const report={samples:samples.length,alignedColumns,failures:failures.length,results:samples,issues:failures};fs.writeFileSync(out,JSON.stringify(report,null,2));console.log(JSON.stringify({samples:report.samples,alignedColumns,failures:report.failures,issues:failures.slice(0,12)},null,2));assert.equal(failures.length,0,'Header and data text edges must align');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
