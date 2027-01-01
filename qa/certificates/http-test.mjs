import assert from 'node:assert/strict';
const {PGlite}=await import(process.env.PGLITE_MODULE || '/tmp/gja-pgqa/node_modules/@electric-sql/pglite/dist/index.js');
import fs from 'node:fs';
import http from 'node:http';import {spawn} from 'node:child_process';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
const db=new PGlite();await db.exec("create role anon; create role authenticated; create role service_role bypassrls;");
await db.exec(fs.readFileSync('supabase-certificate-registry.sql','utf8'));await db.exec('set role service_role');
const server=http.createServer(async(req,res)=>{try{
 let u=new URL(req.url,'http://127.0.0.1:18771'),p=u.searchParams;res.setHeader('Content-Type','application/json');
 if(u.pathname==='/rest/v1/rpc/gja_publish_certificate'){let chunks=[];for await(const c of req)chunks.push(c);const b=JSON.parse(Buffer.concat(chunks).toString());let x=await db.query('select public.gja_publish_certificate($1::jsonb,$2::integer) as v',[JSON.stringify(b.payload),b.expected_revision]);return res.end(JSON.stringify(x.rows[0].v))}
 if(u.pathname!=='/rest/v1/gja_certificate_registry'){res.statusCode=404;return res.end('{}')}
 let clauses=[],args=[];for(let key of ['token','status','honor','downloadable','name','number'])if(p.has(key)){let v=p.get(key),i=v.indexOf('.'),op=v.slice(0,i),value=v.slice(i+1);assert(['eq','ilike'].includes(op));args.push(value);clauses.push(key+(op==='eq'?' = ':' ilike ')+'$'+args.length)}
 const where=clauses.length?' where '+clauses.join(' and '):'';
 let n=(await db.query('select count(*)::int n from public.gja_certificate_registry'+where,args)).rows[0].n;
 const requested=(p.get('select')||'*').split(',');assert(requested.every(k=>/^\w+$/.test(k)||k==='*'));
 let data=(await db.query('select '+requested.join(',')+' from public.gja_certificate_registry'+where+' order by issued_date desc,number desc',args)).rows;
 let offset=Number(p.get('offset')||0),limit=Number(p.get('limit')||data.length);data=data.slice(offset,offset+limit);
 res.setHeader('Content-Range',data.length?`${offset}-${offset+data.length-1}/${n}`:`*/${n}`);
 if(req.method==='HEAD')return res.end();
 return res.end(JSON.stringify(data))
 }catch(e){res.statusCode=500;res.end(JSON.stringify({error:e.message}))}});
await new Promise(r=>server.listen(18771,'127.0.0.1',r));
const key='Q'.repeat(48),app=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-p','18772','-H','127.0.0.1'],{env:{...process.env,GJA_CERT_PUBLISH_ENABLED:'1',GJA_CERT_REGISTRY_URL:'http://127.0.0.1:18771',GJA_CERT_REGISTRY_SECRET:'synthetic-test-service-role',GJA_CERT_OWNER_TOKEN:key},stdio:['ignore','pipe','pipe']});
const root='http://127.0.0.1:18772',token='d'.repeat(32),token2='e'.repeat(32);
let browser;
try{
 for(let i=0;i<80;i++){try{let r=await fetch(root+'/verify');if(r.ok)break}catch{}await new Promise(r=>setTimeout(r,250))}
 const api=root+'/api/academy-certificates',auth={Authorization:'Bearer '+key,'Content-Type':'application/json',Origin:'https://appassets.androidplatform.net'};
 assert.equal((await fetch(api)).status,401);assert.equal((await fetch(api,{headers:{...auth,Origin:'https://invalid.example'}})).status,403);
 let ready=await fetch(api,{headers:auth});assert.equal(ready.status,200);assert.equal((await ready.json()).verifyBase,'https://www.goatjourney.online/verify/');
 const call=async(rec)=>{let r=await fetch(api,{method:'POST',headers:auth,body:JSON.stringify(rec)});return {status:r.status,data:await r.json()}};
 let body={token,number:'GJA-017',name:'Adam Sample',hours:12,date:'2027-01-01',status:'valid',honor:false,downloadable:false,pdf:null,expectedRevision:0};
 let p=await call(body);assert.equal(p.status,200);assert.equal(p.data.revision,1);
 let verify=await fetch(root+'/verify/'+token);assert.equal(verify.status,200);assert.match(verify.headers.get('cache-control'),/no-store/);assert.match(await verify.text(),/Adam Sample/);
 assert.equal((await fetch(root+'/verify/'+token+'/pdf')).status,404);
 let list=await (await fetch(root+'/honor-roll')).text();assert(!list.includes('Adam Sample'));
 const samplePdf=fs.readFileSync(process.env.GJA_TEST_PDF || '../academy-ops-app-v24/qa/v24/Goat Journey Academy - SAMPLE Certificate.pdf');
 p=await call({...body,honor:true,downloadable:true,pdf:samplePdf.toString('base64'),expectedRevision:1});assert.equal(p.status,200);assert.equal(p.data.revision,2);
 assert.equal((await call({...body,token:token2,number:'GJA-018',name:'Private Sample'})).status,200);
 for(const [token,number,name] of [['b'.repeat(32),'GJA-019','Demo Trainee Two'],['c'.repeat(32),'GJA-020','Demo Trainee Three'],['f'.repeat(32),'GJA-021','Demo Trainee Four']])assert.equal((await call({...body,token,number,name,honor:true})).status,200);
 let page=await fetch(root+'/honor-roll');list=await page.text();assert(list.includes('Adam Sample'));assert(!list.includes('Private Sample'));assert.match(page.headers.get('x-robots-tag'),/noindex/);
 let download=await fetch(root+'/verify/'+token+'/pdf');assert.equal(download.status,200);assert.deepEqual(Buffer.from(await download.arrayBuffer()),samplePdf);
 let search=await (await fetch(root+'/honor-roll?q=Private')).text();assert(!search.includes('Private Sample'));assert(!search.includes('Adam Sample'));
 let verified=await (await fetch(root+'/verify/'+token)).text();assert(verified.includes('زيارة موقع الأكاديمية'));assert(verified.includes('تحميل الشهادة PDF'));assert(!verified.includes(key));
 browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE || '/tmp/gja-android-tools/chrome-headless-shell-linux64/chrome-headless-shell',args:['--no-sandbox']});
 const p1=await browser.newPage({viewport:{width:420,height:1000},deviceScaleFactor:2});await p1.goto(root+'/verify/'+token);await p1.locator('h1').waitFor();assert.equal(await p1.locator('body').evaluate(x=>x.scrollWidth<=innerWidth),true);
 const banner=async(tab)=>tab.evaluate(()=>{const el=document.createElement('div');el.textContent='DEMO / بيانات تجريبية – ليست شهادة حقيقية';el.style.cssText='position:relative;background:#fff2cc;color:#6b4b10;text-align:center;font:bold 12px system-ui;padding:9px;z-index:10000';document.body.prepend(el)});
 await banner(p1);await p1.screenshot({path:'qa/certificates/verification-mobile.png',fullPage:true});
 const p2=await browser.newPage({viewport:{width:1100,height:1000},deviceScaleFactor:1});await p2.goto(root+'/honor-roll');await p2.getByRole('heading',{name:'لوحة الشرف'}).waitFor();await banner(p2);await p2.screenshot({path:'qa/certificates/honor-roll.png',fullPage:true});
 p=await call({...body,status:'revoked',expectedRevision:2});assert.equal(p.status,200);
 list=await (await fetch(root+'/honor-roll')).text();assert(!list.includes('Adam Sample'));
 assert.equal((await fetch(root+'/verify/'+token+'/pdf')).status,404);
 assert.match(await (await fetch(root+'/verify/'+token)).text(),/Certificate revoked/);
 assert.equal((await call({...body,honor:true,expectedRevision:2})).status,409);
 assert.equal((await fetch(root+'/verify/'+'1'.repeat(32))).status,404);
 console.log('PASS actual built Next routes with isolated synthetic Postgres backend: auth, CORS, readiness, publication, consent, private omission, honor search, PDF byte-for-byte, no-store/noindex, revocation, official home link, responsive mobile and desktop screenshots');
}finally{await browser?.close();app.kill();server.close();await db.close()}
