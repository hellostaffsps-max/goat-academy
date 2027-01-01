import assert from 'node:assert/strict';
import fs from 'node:fs';
const {PGlite}=await import(process.env.PGLITE_MODULE || '/tmp/gja-pgqa/node_modules/@electric-sql/pglite/dist/index.js');
const pg=new PGlite();
try{
 await pg.exec("create role anon; create role authenticated; create role service_role bypassrls;");
 await pg.exec(fs.readFileSync('supabase-certificate-registry.sql','utf8'));
 for(let role of ['anon','authenticated']){
  await pg.exec('set role '+role);
  await assert.rejects(()=>pg.query('select * from public.gja_certificate_registry'),/permission denied/);
  await assert.rejects(()=>pg.query("select public.gja_publish_certificate('{}'::jsonb,0)"),/permission denied/);
  await pg.exec('reset role');
 }
 await pg.exec('set role service_role');
 const rec={token:'a'.repeat(32),number:'GJA-017',name:'Adam Sample',hours:12,date:'2027-01-01',status:'valid',honor:false,downloadable:false,pdf:null};
 const call=async(r,rev=0)=>(await pg.query('select public.gja_publish_certificate($1::jsonb,$2::integer) as v',[JSON.stringify(r),rev])).rows[0].v;
 let v=await call(rec);assert.equal(v.revision,1);assert.equal(v.honor,false);
 assert.equal((await pg.query("select count(*)::int as n from public.gja_certificate_registry where honor and status='valid'")).rows[0].n,0);
 assert.equal((await call(rec)).revision,1);assert.equal((await call({...rec,name:'Other Sample'},1)).error,'immutable_identity');
 let publicRec={...rec,honor:true,downloadable:true,pdf:'JVBERi0xLjcK'};v=await call(publicRec,1);assert.equal(v.revision,2);
 assert.equal((await pg.query("select count(*)::int n from public.gja_certificate_registry where honor and status='valid'")).rows[0].n,1);
 v=await call(rec,2);assert.equal(v.revision,3);assert.equal(v.downloadable,false);assert.equal((await pg.query("select pdf_base64 from public.gja_certificate_registry")).rows[0].pdf_base64,null);
 assert.equal((await call(publicRec,2)).error,'conflict');
 v=await call({...rec,status:'revoked'},3);assert.equal(v.status,'revoked');assert.equal(v.revision,4);
 assert.equal((await call(rec,4)).error,'already_revoked');
 assert.equal((await call({...rec,token:'b'.repeat(32)})).error,'duplicate_serial_or_token');
 assert.equal((await pg.query("select count(*)::int n from public.gja_certificate_registry where honor and status='valid'")).rows[0].n,0);
 console.log('PASS RLS and role grants, hidden private rows, honor opt-in, PDF opt-in and deletion on withdrawal, immutable identity, stale revision conflict, revocation terminal, duplicate serial rejected');
}finally{await pg.close()}
