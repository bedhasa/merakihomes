// Test helper: make a worker fully verified (consent, Fayda, approved police clearance)
// so it is bookable under BOOKABLE_SQL. Works with a PGlite instance or a pg pool.
async function testStaffId(db) {
  return (
    await db.query(
      `INSERT INTO staff_users(full_name,email,password_hash,role_id)
       VALUES('Test Verifier','verifier@test-support.invalid','x','admin')
       ON CONFLICT(email) DO UPDATE SET full_name=EXCLUDED.full_name
       RETURNING id`,
    )
  ).rows[0].id;
}

// Test helper: attach a private document of the given type to a worker and return its id.
export async function addWorkerDocument(db, workerId, type, { status = 'approved', expiresOn = null } = {}) {
  const staff = await testStaffId(db);
  const file = (
    await db.query(
      `INSERT INTO file_attachments(storage_key,original_filename,mime_type,size_bytes,uploaded_by_staff,visibility)
       VALUES($1,$2,'application/pdf',1,$3,'private') RETURNING id`,
      [
        `test-${type}-${workerId}-${Date.now()}-${Math.random().toString(36).slice(2)}.pdf`,
        `${type}.pdf`,
        staff,
      ],
    )
  ).rows[0].id;
  return (
    await db.query(
      `INSERT INTO worker_documents(worker_id,file_id,document_type,review_status,reviewed_by,reviewed_at,expires_at)
       VALUES($1,$2,$3,$4,$5,now(),$6) RETURNING id`,
      [workerId, file, type, status, staff, expiresOn],
    )
  ).rows[0].id;
}

export async function verifyWorkerForTests(db, workerId, { policeExpiresOn = '2099-12-31' } = {}) {
  const staff = await testStaffId(db);
  await db.query(
    'UPDATE workers SET consent_recorded_at=now(),consent_recorded_by=$2,fayda_verified_at=now(),fayda_verified_by=$2 WHERE id=$1',
    [workerId, staff],
  );
  await addWorkerDocument(db, workerId, 'police_clearance', { status: 'approved', expiresOn: policeExpiresOn });
}
