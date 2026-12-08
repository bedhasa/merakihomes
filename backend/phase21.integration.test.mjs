import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, readFile, rm, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes, scryptSync } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { createApp, migrate } from './index.mjs';

const hash=(password)=>{const salt=randomBytes(16);return `scrypt$${salt.toString('hex')}$${scryptSync(password,salt,64).toString('hex')}`;};

test('catalogue, packages, FAQs, promotions and career publishing flow against isolated PGlite and persistent upload directory',async(t)=>{
  const old={UPLOAD_DIR:process.env.UPLOAD_DIR,PRIVATE_UPLOAD_DIR:process.env.PRIVATE_UPLOAD_DIR,SESSION_SECRET:process.env.SESSION_SECRET};
  const root=await mkdtemp(join(tmpdir(),'meraki-phase21-'));
  process.env.UPLOAD_DIR=join(root,'public');process.env.PRIVATE_UPLOAD_DIR=join(root,'private');process.env.SESSION_SECRET='phase21-integration-test-session-secret-32';
  const db=new PGlite(); const pool={query:(...args)=>db.query(...args),connect:async()=>({query:(...args)=>db.query(...args),release(){}})};
  await migrate(pool,{skipBtreeGist:true,skipMigrations:['023']});
  const demoJobs=await db.query("SELECT status,published_at FROM career_jobs WHERE slug LIKE 'demo-%'");assert.equal(demoJobs.rows.length,0);
  await db.query("INSERT INTO staff_users(full_name,email,password_hash,role_id) VALUES('Test Admin','phase21@test.invalid',$1,'admin')",[hash('Phase21TestPassword123!')]);
  const buildServer=()=>createServer(createApp({pool,translateCatalogue:async({name,description})=>({name_am:`AM ${name}`,description_am:description?`AM ${description}`:''})}));
  let server=buildServer();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  t.after(async()=>{await new Promise(resolve=>server.close(resolve));await db.close();await rm(root,{recursive:true,force:true});for(const key of ['UPLOAD_DIR','PRIVATE_UPLOAD_DIR','SESSION_SECRET'])old[key]===undefined?delete process.env[key]:process.env[key]=old[key];});
  const login=await fetch(`${base}/api/management/auth/login`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'phase21@test.invalid',password:'Phase21TestPassword123!'})});assert.equal(login.status,200);
  const cookie=login.headers.get('set-cookie').split(';')[0], headers={'Content-Type':'application/json',Cookie:cookie};

  const firstImage=await fetch(`${base}/api/management/uploads`,{method:'POST',headers:{Cookie:cookie,'Content-Type':'image/jpeg','X-Filename':'service.jpg'},body:Buffer.from('service-image')});assert.equal(firstImage.status,201);const serviceImage=(await firstImage.json()).url;
  const service=await fetch(`${base}/api/management/services`,{method:'POST',headers,body:JSON.stringify({id:'test_service',categoryId:'cleaning',name:'Test Service',description:'A temporary service for integration tests.',pricingType:'quotation',basePrice:0,currency:'ETB',unit:'visit',durationMinutes:60,image:serviceImage,active:true})});assert.equal(service.status,201);
  const asPath=(value)=>value.startsWith('http')?new URL(value).pathname:value;
  let publicService=await fetch(`${base}/api/services/test_service`).then(r=>r.json());assert.equal(asPath(publicService.service.image),serviceImage);
  const changedImage=await fetch(`${base}/api/management/uploads`,{method:'POST',headers:{Cookie:cookie,'Content-Type':'image/jpeg','X-Filename':'service-new.jpg'},body:Buffer.from('replacement-service-image')});const newServiceImage=(await changedImage.json()).url;
  const patched=await fetch(`${base}/api/management/services/test_service`,{method:'PATCH',headers,body:JSON.stringify({name:'Test Service Updated',description:'Updated description for test service.',pricingType:'quotation',basePrice:0,currency:'ETB',unit:'visit',durationMinutes:60,image:newServiceImage,active:true,categoryId:'cleaning',displayOrder:1})});assert.equal(patched.status,200);
  publicService=await fetch(`${base}/api/services/test_service`).then(r=>r.json());assert.equal(publicService.service.description,'Updated description for test service.');assert.equal(asPath(publicService.service.image),newServiceImage);
  const deactivated=await fetch(`${base}/api/management/services/test_service`,{method:'PATCH',headers,body:JSON.stringify({name:'Test Service Updated',description:'Updated description for test service.',pricingType:'quotation',basePrice:0,currency:'ETB',unit:'visit',durationMinutes:60,image:newServiceImage,active:false,categoryId:'cleaning',displayOrder:1})});assert.equal(deactivated.status,200);assert.equal((await fetch(`${base}/api/services/test_service`)).status,404);
  await fetch(`${base}/api/management/services/test_service`,{method:'PATCH',headers,body:JSON.stringify({name:'Test Service Updated',description:'Updated description for test service.',pricingType:'quotation',basePrice:0,currency:'ETB',unit:'visit',durationMinutes:60,image:newServiceImage,active:true,categoryId:'cleaning',displayOrder:1})});

  const createdPackage=await fetch(`${base}/api/management/services/test_service/packages`,{method:'POST',headers,body:JSON.stringify({name:'Test Package',description:'Package for workflow testing.',basePrice:100,currency:'ETB',durationMinutes:60,active:true,image:newServiceImage,features:['Room one'],displayOrder:1})});assert.equal(createdPackage.status,201);const packageId=(await createdPackage.json()).package.id;
  const publicPackage=(await fetch(`${base}/api/services/test_service`).then(r=>r.json())).packages[0];assert.equal(asPath(publicPackage.image),newServiceImage);assert.deepEqual(publicPackage.features,['Room one']);
  const editedPackage=await fetch(`${base}/api/management/services/test_service/packages/${packageId}`,{method:'PATCH',headers,body:JSON.stringify({name:'Test Package Updated',description:'Edited package.',basePrice:125,currency:'ETB',durationMinutes:75,active:true,image:newServiceImage,features:['Room one','Room two'],displayOrder:2})});assert.equal(editedPackage.status,200);

  const faqBody=(id,question,displayOrder,isActive)=>({id,question,answer:'This is a test FAQ answer.',questionAm:'የሙከራ ጥያቄ?',answerAm:'የሙከራ መልስ።',displayOrder,isActive});
  for(const [id,order] of [['phase21-a',2],['phase21-b',1]])assert.equal((await fetch(`${base}/api/management/faqs`,{method:'POST',headers,body:JSON.stringify(faqBody(id,`Question ${id}`,order,true))})).status,201);
  let publicFaq=(await fetch(`${base}/api/faqs`).then(r=>r.json())).faqs.filter(x=>x.id.startsWith('phase21-'));assert.deepEqual(publicFaq.map(x=>x.id),['phase21-b','phase21-a']);
  assert.equal((await fetch(`${base}/api/management/faqs/phase21-a`,{method:'PATCH',headers,body:JSON.stringify(faqBody('phase21-a','Question phase21-a',0,false))})).status,200);publicFaq=(await fetch(`${base}/api/faqs`).then(r=>r.json())).faqs.filter(x=>x.id.startsWith('phase21-'));assert.deepEqual(publicFaq.map(x=>x.id),['phase21-b']);

  const career=await fetch(`${base}/api/management/career-jobs`,{method:'POST',headers,body:JSON.stringify({title:'Phase 21 Test Role',department:'Testing',employmentType:'Contract',city:'Addis Ababa',subCity:'Bole',description:'Temporary career listing for isolated integration testing only.',requirements:'No real vacancy.',applicationFields:[{id:'experience',label:'Relevant experience',type:'text',required:true,options:[]}],status:'open'})});assert.equal(career.status,201);const job=(await career.json()).job;
  assert.ok((await fetch(`${base}/api/career-jobs`).then(r=>r.json())).jobs.some(row=>row.id===job.id));
  const application=await fetch(`${base}/api/career-jobs/${job.slug}/applications`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({fullName:'Test Applicant',phone:'+251911222333',subCity:'Bole',answers:{experience:'Test only'}})});assert.equal(application.status,201);const appId=(await application.json()).application.id;
  assert.equal((await fetch(`${base}/api/management/career-jobs/${job.id}/applications`,{headers:{Cookie:cookie}}).then(r=>r.json())).applications.length,1);assert.equal((await fetch(`${base}/api/management/career-applications/${appId}`,{method:'PATCH',headers,body:JSON.stringify({status:'reviewing'})})).status,200);

  const promotionImage=await fetch(`${base}/api/management/uploads`,{method:'POST',headers:{Cookie:cookie,'Content-Type':'image/jpeg','X-Filename':'promo.jpg'},body:Buffer.from('promotion-image')});const promoUrl=(await promotionImage.json()).url;
  const promotion=await fetch(`${base}/api/management/home-promotions`,{method:'POST',headers,body:JSON.stringify({title:'Phase 21 Test Promotion',body:'Temporary test.',code:'TEST',imageUrl:promoUrl,mobileImageUrl:promoUrl,isActive:true,displayOrder:999})});assert.equal(promotion.status,201);const promo=(await promotion.json()).promotion;
  assert.ok((await fetch(`${base}/api/home-promotions`).then(r=>r.json())).promotions.some(row=>row.id===promo.id));assert.equal((await fetch(`${base}${promoUrl}`).then(r=>r.status)),200);
  const promoEdit=await fetch(`${base}/api/management/home-promotions/${promo.id}`,{method:'PATCH',headers,body:JSON.stringify({...promo,title:'Phase 21 Test Promotion Updated',imageUrl:newServiceImage,mobileImageUrl:newServiceImage,isActive:false,displayOrder:999})});assert.equal(promoEdit.status,200);assert.ok(!(await fetch(`${base}/api/home-promotions`).then(r=>r.json())).promotions.some(row=>row.id===promo.id));

  const persistedFile=await readFile(join(root,'public',newServiceImage.split('/').at(-1)));assert.equal(persistedFile.toString(),'replacement-service-image');
  await new Promise(resolve=>server.close(resolve));server=buildServer();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  assert.equal(await fetch(`http://127.0.0.1:${server.address().port}${newServiceImage}`).then(r=>r.status),200);await access(join(root,'public',newServiceImage.split('/').at(-1)));
});
