import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { randomBytes, scryptSync } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { createApp, migrate } from './index.mjs';

function hash(password) { const salt=randomBytes(16); return `scrypt$${salt.toString('hex')}$${scryptSync(password,salt,64).toString('hex')}`; }
test('FAQ management CRUD is permission gated and public API returns active ordered localized records', async (t) => {
  process.env.SESSION_SECRET='faq-test-session-secret-at-least-32-characters';
  const db=new PGlite();
  const pool={query:(...args)=>db.query(...args),connect:async()=>({query:(...args)=>db.query(...args),release(){}})};
  await migrate(pool,{skipBtreeGist:true});
  await db.query("INSERT INTO staff_roles(id,name) VALUES('faq-readonly','FAQ Read Only')");
  const password=hash('FaqStaffPassword123!');
  await db.query('INSERT INTO staff_users(full_name,email,password_hash,role_id) VALUES($1,$2,$3,$4),($5,$6,$3,$7)', ['FAQ Admin','faq-admin@test.invalid',password,'admin','FAQ Worker','faq-worker@test.invalid','faq-readonly']);
  const server=createServer(createApp({pool,translateCatalogue:async()=>null}));
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(async()=>{server.close();await db.close();});
  const base=`http://127.0.0.1:${server.address().port}`;
  async function auth(email){const res=await fetch(`${base}/api/management/auth/login`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password:'FaqStaffPassword123!'})});return res.headers.get('set-cookie')?.split(';')[0]||'';}
  const cookie=await auth('faq-admin@test.invalid');
  const create=await fetch(`${base}/api/management/faqs`,{method:'POST',headers:{Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify({id:'test-faq',question:'Can I book online?',answer:'Yes, submit a request online.',questionAm:'በመስመር ላይ ማስያዝ እችላለሁ?',answerAm:'አዎ፣ ጥያቄ ያስገቡ።',isActive:true,displayOrder:2})});
  assert.equal(create.status,201);
  const publicRows=await fetch(`${base}/api/faqs`,{headers:{'Accept-Language':'am'}}).then(r=>r.json());
  assert.equal(publicRows.faqs.length,1); assert.equal(publicRows.faqs[0].questionAm,'በመስመር ላይ ማስያዝ እችላለሁ?');
  const update=await fetch(`${base}/api/management/faqs/test-faq`,{method:'PATCH',headers:{Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify({id:'test-faq',question:'Can I book online?',answer:'Yes. Contact us if you need help.',questionAm:'',answerAm:'',isActive:false,displayOrder:1})});
  assert.equal(update.status,200); assert.equal((await fetch(`${base}/api/faqs`).then(r=>r.json())).faqs.length,0);
  const forbidden=await fetch(`${base}/api/management/faqs`,{headers:{Cookie:await auth('faq-worker@test.invalid')}}); assert.equal(forbidden.status,403);
  const deleted=await fetch(`${base}/api/management/faqs/test-faq`,{method:'DELETE',headers:{Cookie:cookie}}); assert.equal(deleted.status,200);
});
