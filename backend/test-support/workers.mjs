// Test helper: make a worker fully verified (consent, Fayda, approved police clearance)
// so it is bookable under BOOKABLE_SQL. Works with a PGlite instance or a pg pool.
export async function verifyWorkerForTests(db, workerId, { policeExpiresOn = '2099-12-31' } = {}) {
  const staff = (
    await db.query(
      `INSERT INTO staff_users(full_name,email,password_hash,role_id)
       VALUES('Test Verifier','verifier@test-support.invalid','x','admin')
       ON CONFLICT(email) DO UPDATE SET full_name=EXCLUDED.full_name
       RETURNING id`,
    )
  ).rows[0].id;
  await db.query(
    'UPDATE workers SET consent_recorded_at=now(),consent_recorded_by=$2,fayda_verified_at=now(),fayda_verified_by=$2 WHERE id=$1',
    [workerId, staff],
  );
  const file = (
    await db.query(
      `INSERT INTO file_attachments(storage_key,original_filename,mime_type,size_bytes,uploaded_by_staff,visibility)
       VALUES($1,'police-clearance.pdf','application/pdf',1,$2,'private') RETURNING id`,
      [`test-police-${workerId}-${Date.now()}-${Math.random().toString(36).slice(2)}.pdf`, staff],
    )
  ).rows[0].id;
  await db.query(
    `INSERT INTO worker_documents(worker_id,file_id,document_type,review_status,reviewed_by,reviewed_at,expires_at)
     VALUES($1,$2,'police_clearance','approved',$3,now(),$4)`,
    [workerId, file, staff, policeExpiresOn],
  );
}
