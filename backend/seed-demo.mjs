import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPool } from './index.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const catalogue = JSON.parse(readFileSync(resolve(here, 'demo-catalogue.json'), 'utf8'));
const workers = JSON.parse(readFileSync(resolve(here, 'demo-workers.json'), 'utf8'));

// Seeds the demo catalogue (categories -> services -> packages) and demo workers.
// Runs on one checked-out client so BEGIN/COMMIT cover every statement (pool.query may use different connections).
export async function seedDemo(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const category of catalogue.categories) {
      await client.query(
        `INSERT INTO service_categories(id,name,name_am,description,description_am,image,display_order,is_active)
        VALUES($1,$2,$3,$4,$5,$6,$7,TRUE)
        ON CONFLICT(id) DO UPDATE SET name=EXCLUDED.name,name_am=EXCLUDED.name_am,description=EXCLUDED.description,description_am=EXCLUDED.description_am,image=EXCLUDED.image,display_order=EXCLUDED.display_order,updated_at=now()`,
        [
          category.id,
          category.name,
          category.name_am,
          category.description,
          category.description_am,
          category.image,
          category.displayOrder,
        ],
      );
      for (const service of category.services) {
        const startingPrice = Math.min(...service.packages.map((item) => item.basePrice));
        await client.query(
          `INSERT INTO services(id,name,name_am,description,description_am,pricing_type,base_price,currency,unit,estimated_duration_minutes,image,is_active,category_id,display_order)
          VALUES($1,$2,$3,$4,$5,$6,$7,'ETB',$8,$9,$10,TRUE,$11,$12)
          ON CONFLICT(id) DO UPDATE SET name=EXCLUDED.name,name_am=EXCLUDED.name_am,description=EXCLUDED.description,description_am=EXCLUDED.description_am,pricing_type=EXCLUDED.pricing_type,base_price=EXCLUDED.base_price,unit=EXCLUDED.unit,estimated_duration_minutes=EXCLUDED.estimated_duration_minutes,image=EXCLUDED.image,category_id=EXCLUDED.category_id,display_order=EXCLUDED.display_order,updated_at=now()`,
          [
            service.id,
            service.name,
            service.name_am,
            service.description,
            service.description_am,
            service.pricingType,
            startingPrice,
            service.unit,
            service.durationMinutes,
            service.image,
            category.id,
            service.displayOrder,
          ],
        );
        for (const item of service.packages) {
          const seedKey = `demo:${service.id}:${item.name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '')}`;
          await client.query(
            `INSERT INTO service_packages(service_id,name,name_am,description,base_price,currency,estimated_duration_minutes,is_active,demo_seed_key)
            VALUES($1,$2,$3,$4,$5,$6,$7,TRUE,$8)
            ON CONFLICT(demo_seed_key) DO UPDATE SET name=EXCLUDED.name,name_am=EXCLUDED.name_am,description=EXCLUDED.description,base_price=EXCLUDED.base_price,currency=EXCLUDED.currency,estimated_duration_minutes=EXCLUDED.estimated_duration_minutes`,
            [
              service.id,
              item.name,
              item.name_am,
              item.description,
              item.basePrice,
              item.currency,
              item.durationMinutes,
              seedKey,
            ],
          );
        }
      }
    }
    for (const [index, item] of workers.entries()) {
      // Placeholder profile: names split from the demo name, no real identity data anywhere.
      const [firstName, fathersName = ''] = item.name.split(/\s+/);
      const bio = `Demo profile for local testing. Friendly, reliable and experienced in ${item.skills
        .map(([, qualification]) => qualification.toLowerCase())
        .join(' and ')}.`;
      const worker = (
        await client.query(
          `INSERT INTO workers(worker_code,full_name,photo_url,operational_status,eligibility_status,service_area,latitude,longitude,base_rate,rate_currency,is_demo,rating,review_count,
            first_name,fathers_name,languages,bio,years_experience,consent_recorded_at,fayda_verified_at,fayda_last4)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,'ETB',TRUE,$10,$11,$12,$13,'{am,en}',$14,$15,now(),now(),'0000')
        ON CONFLICT(worker_code) DO UPDATE SET full_name=EXCLUDED.full_name,photo_url=EXCLUDED.photo_url,service_area=EXCLUDED.service_area,base_rate=EXCLUDED.base_rate,rating=EXCLUDED.rating,review_count=EXCLUDED.review_count,
          first_name=EXCLUDED.first_name,fathers_name=EXCLUDED.fathers_name,languages=EXCLUDED.languages,bio=EXCLUDED.bio,years_experience=EXCLUDED.years_experience,
          consent_recorded_at=COALESCE(workers.consent_recorded_at,EXCLUDED.consent_recorded_at),fayda_verified_at=COALESCE(workers.fayda_verified_at,EXCLUDED.fayda_verified_at),fayda_last4=COALESCE(workers.fayda_last4,EXCLUDED.fayda_last4)
        RETURNING id`,
          [
            item.code,
            item.name,
            item.photoUrl || '',
            item.pending ? 'unavailable' : 'active',
            item.pending ? 'pending_review' : 'eligible',
            item.area,
            item.lat,
            item.lon,
            item.rate || null,
            item.rating ?? null,
            item.reviewCount || 0,
            firstName,
            fathersName,
            bio,
            2 + (index % 7),
          ],
        )
      ).rows[0];
      // Synthetic police clearance so demo workers pass the bookability rule. The storage key has no file on disk,
      // so it cannot be downloaded; the demo worker is the recorded uploader and reviewed_by stays NULL, so no staff user is invented.
      const clearance = (
        await client.query(
          `INSERT INTO file_attachments(storage_key,original_filename,mime_type,size_bytes,uploaded_by_worker,visibility)
          VALUES($1,'police-clearance-demo.pdf','application/pdf',1,$2,'private')
          ON CONFLICT(storage_key) DO UPDATE SET storage_key=EXCLUDED.storage_key RETURNING id`,
          [`demo-${item.code}.pdf`, worker.id],
        )
      ).rows[0];
      await client.query(
        `INSERT INTO worker_documents(worker_id,file_id,document_type,review_status,reviewed_at,issued_on,expires_at)
        SELECT $1,$2,'police_clearance','approved',now(),CURRENT_DATE,CURRENT_DATE+365
        WHERE NOT EXISTS(SELECT 1 FROM worker_documents WHERE worker_id=$1 AND document_type='police_clearance' AND file_id=$2)`,
        [worker.id, clearance.id],
      );
      await client.query(
        `UPDATE worker_documents SET review_status='approved',expires_at=GREATEST(expires_at,CURRENT_DATE+365)
        WHERE worker_id=$1 AND file_id=$2 AND document_type='police_clearance'`,
        [worker.id, clearance.id],
      );
      for (const [serviceId, qualification] of item.skills) {
        const pending = item.reviewSkill === serviceId || item.pending;
        await client.query(
          `INSERT INTO worker_services(worker_id,service_id,qualification_status,qualification_name,demo_qualification)
          VALUES($1,$2,$3,$4,TRUE) ON CONFLICT(worker_id,service_id) DO NOTHING`,
          [worker.id, serviceId, pending ? 'pending_review' : 'verified', qualification],
        );
        const requiredSkills = (
          await client.query(
            `SELECT skill_id FROM service_skill_requirements WHERE service_id=$1 AND is_mandatory`,
            [serviceId],
          )
        ).rows;
        for (const skill of requiredSkills) {
          await client.query(
            `INSERT INTO worker_skills(worker_id,skill_id,verification_status,verified_at)
            VALUES($1,$2,$3,CASE WHEN $3='verified' THEN now() END)
            ON CONFLICT(worker_id,skill_id) DO UPDATE SET verification_status=EXCLUDED.verification_status,verified_at=EXCLUDED.verified_at`,
            [worker.id, skill.skill_id, pending ? 'pending' : 'verified'],
          );
        }
      }
      for (const weekday of item.days) {
        await client.query(
          `INSERT INTO worker_availability(worker_id,weekday,start_time,end_time,timezone)
          SELECT $1,$2,'09:00','18:00','Africa/Addis_Ababa'
          WHERE NOT EXISTS(SELECT 1 FROM worker_availability WHERE worker_id=$1 AND weekday=$2 AND specific_date IS NULL AND start_time='09:00' AND end_time='18:00')`,
          [worker.id, weekday],
        );
      }
    }
    const busy = (await client.query("SELECT id FROM workers WHERE worker_code='DEMO-W001'")).rows[0];
    if (busy) {
      const starts = new Date();
      starts.setDate(starts.getDate() + 1);
      starts.setHours(10, 0, 0, 0);
      const ends = new Date(starts.getTime() + 2 * 60 * 60 * 1000);
      await client.query(
        `INSERT INTO worker_unavailability(worker_id,starts_at,ends_at,reason,is_demo,demo_seed_key)
        VALUES($1,$2,$3,'Seeded busy-time example; demo data only',TRUE,'demo:busy-w001') ON CONFLICT(demo_seed_key) DO NOTHING`,
        [busy.id, starts, ends],
      );
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
  const result =
    await pool.query(`SELECT (SELECT count(*)::int FROM service_categories WHERE is_active) AS active_categories,
    (SELECT count(*)::int FROM services WHERE is_active) AS active_services,
    (SELECT count(*)::int FROM service_packages WHERE is_active) AS active_packages,
    (SELECT count(*)::int FROM workers WHERE is_demo) AS demo_workers,
    (SELECT count(DISTINCT service_id)::int FROM worker_services WHERE demo_qualification) AS worker_skill_services`);
  return result.rows[0];
}

// CLI entry point: `node backend/seed-demo.mjs`. Importing this module does not seed or open a pool.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const pool = createPool();
  try {
    const counts = await seedDemo(pool);
    console.log(JSON.stringify({ seed: 'demo catalogue', ...counts }, null, 2));
  } catch (error) {
    console.error(`Demo seed failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
