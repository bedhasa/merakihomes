// Private worker documents: Fayda card scans, police clearance, medical certificate and so on.
// Files live in private storage (never under /api/uploads) and are only streamed to staff, with an audit row per view.
const NOT_FOUND = 'Professional not found.';
const DOCUMENT_NOT_FOUND = 'Document not found.';
const FILE_GONE = 'The file is no longer available. Upload it again.';
const MAX_BYTES = 10 * 1024 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const DOCUMENT_TYPES = [
  'fayda_front',
  'fayda_back',
  'police_clearance',
  'medical_certificate',
  'guarantee_letter',
  'broker_agreement',
  'training_certificate',
];
// These expire, so approving one needs the date it stops being valid.
const NEEDS_EXPIRY = ['police_clearance', 'medical_certificate'];

const FILE_TYPES = {
  'image/jpeg': { ext: '.jpg', matches: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  'image/png': { ext: '.png', matches: (b) => b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])) },
  'image/webp': {
    ext: '.webp',
    matches: (b) => b.length >= 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP',
  },
  'application/pdf': { ext: '.pdf', matches: (b) => b.toString('latin1', 0, 4) === '%PDF' },
};

// Shared with the profile route so the WorkerDocument shape stays the same everywhere.
export const DOCUMENTS_SQL = `d.id,d.document_type AS type,d.review_status AS status,
  to_char(d.issued_on,'YYYY-MM-DD') AS "issuedOn",to_char(d.expires_at,'YYYY-MM-DD') AS "expiresOn",
  d.review_reason AS "reviewReason",d.reviewed_at AS "reviewedAt",rv.full_name AS "reviewedBy",
  f.original_filename AS "originalFilename",f.mime_type AS "mimeType",f.size_bytes::int AS "sizeBytes",
  d.created_at AS "createdAt"
  FROM worker_documents d
  JOIN file_attachments f ON f.id=d.file_id
  LEFT JOIN staff_users rv ON rv.id=d.reviewed_by`;

export function parseIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : value;
}

// Optional date: undefined/''/null mean "none"; anything else must be a real YYYY-MM-DD date.
function optionalDate(value) {
  if (value === undefined || value === null || value === '') return { value: null };
  const date = parseIsoDate(value);
  return date ? { value: date } : { error: 'Enter a valid date (YYYY-MM-DD).' };
}

function safeFilename(raw, ext) {
  const name = String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[\\/]/g, '_')
    .trim()
    .slice(0, 120);
  return name || `document${ext}`;
}

// Header-safe name: printable ASCII only, no quotes, backslashes or semicolons.
function contentDisposition(original) {
  const ascii = original
    .replace(/[^\x20-\x7e]/g, '')
    .replace(/["\\;]/g, '')
    .trim();
  const encoded = encodeURIComponent(original).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return `inline; filename="${ascii || 'document'}"; filename*=UTF-8''${encoded}`;
}

export function registerWorkerDocumentRoutes(app, { pool, staffAuth, apiError, asyncRoute, storage, audit, withTransaction }) {
  const base = '/api/management/workers/:id/documents';
  const loadDocument = async (db, documentId) =>
    (await db.query(`SELECT ${DOCUMENTS_SQL} WHERE d.id=$1`, [documentId])).rows[0];

  app.post(
    base,
    staffAuth('workers.manage'),
    asyncRoute(async (req, res) => {
      if (!UUID.test(req.params.id) || !(await pool.query('SELECT 1 FROM workers WHERE id=$1', [req.params.id])).rows[0])
        return apiError(res, 404, NOT_FOUND);
      const fields = {};
      const type = String(req.get('x-document-type') || '').trim();
      if (!DOCUMENT_TYPES.includes(type)) fields.documentType = 'Choose a valid document type.';
      const issued = optionalDate(req.get('x-issued-on'));
      const expires = optionalDate(req.get('x-expires-on'));
      if (issued.error) fields.issuedOn = issued.error;
      if (expires.error) fields.expiresOn = expires.error;
      if (issued.value && expires.value && expires.value < issued.value)
        fields.expiresOn = 'The expiry date cannot be before the issue date.';
      const mimeType = String(req.get('content-type') || '')
        .split(';')[0]
        .trim()
        .toLowerCase();
      const kind = FILE_TYPES[mimeType];
      if (!kind) fields.file = 'Upload a JPEG, PNG, WebP or PDF file.';
      let filename = null;
      try {
        filename = decodeURIComponent(String(req.get('x-filename') || ''));
      } catch {
        fields.file = 'The file name is not valid. Rename the file and try again.';
      }
      const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (!fields.file) {
        if (!buffer.length) fields.file = 'The file is empty.';
        else if (buffer.length > MAX_BYTES) fields.file = 'Files must be 10 MB or smaller.';
        else if (!kind.matches(buffer)) fields.file = 'The file contents do not match its type. Upload a JPEG, PNG, WebP or PDF file.';
      }
      if (Object.keys(fields).length) return apiError(res, 400, 'Check the document and try again.', fields);

      const originalFilename = safeFilename(filename, kind.ext);
      const storageKey = storage.save(buffer, kind.ext);
      const documentId = await withTransaction(async (client) => {
        const file = (
          await client.query(
            `INSERT INTO file_attachments(storage_key,original_filename,mime_type,size_bytes,uploaded_by_staff,visibility)
             VALUES($1,$2,$3,$4,$5,'private') RETURNING id`,
            [storageKey, originalFilename, mimeType, buffer.length, req.staff.id],
          )
        ).rows[0];
        const doc = (
          await client.query(
            `INSERT INTO worker_documents(worker_id,file_id,document_type,review_status,issued_on,expires_at)
             VALUES($1,$2,$3,'pending',$4,$5) RETURNING id`,
            [req.params.id, file.id, type, issued.value, expires.value],
          )
        ).rows[0];
        await audit(client, req, 'worker.document_uploaded', req.params.id, 'Worker document uploaded', {
          documentId: doc.id,
          type,
          filename: originalFilename,
          mimeType,
          sizeBytes: buffer.length,
        });
        return doc.id;
      });
      res.status(201).json({ document: await loadDocument(pool, documentId) });
    }),
  );

  app.patch(
    `${base}/:documentId`,
    staffAuth('workers.manage'),
    asyncRoute(async (req, res) => {
      const { id, documentId } = req.params;
      if (!UUID.test(id) || !UUID.test(documentId)) return apiError(res, 404, DOCUMENT_NOT_FOUND);
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const fields = {};
      if (!['approved', 'rejected'].includes(body.status)) fields.status = 'Choose approved or rejected.';
      if (body.reason !== undefined && body.reason !== null && typeof body.reason !== 'string')
        fields.reason = 'Enter text for the reason.';
      const reason = String(body.reason ?? '').trim();
      if (reason.length > 500) fields.reason = 'Use 500 characters or fewer.';
      const issued = body.issuedOn === undefined ? { keep: true } : optionalDate(body.issuedOn);
      const expires = body.expiresOn === undefined ? { keep: true } : optionalDate(body.expiresOn);
      if (issued.error) fields.issuedOn = issued.error;
      if (expires.error) fields.expiresOn = expires.error;
      if (Object.keys(fields).length) return apiError(res, 400, 'Check the review and try again.', fields);

      const result = await withTransaction(async (client) => {
        const current = (
          await client.query(
            `SELECT review_status,document_type,to_char(issued_on,'YYYY-MM-DD') AS issued_on,to_char(expires_at,'YYYY-MM-DD') AS expires_at
             FROM worker_documents WHERE id=$1 AND worker_id=$2 FOR UPDATE`,
            [documentId, id],
          )
        ).rows[0];
        if (!current) return { notFound: true };
        const issuedOn = issued.keep ? current.issued_on : issued.value;
        const expiresOn = expires.keep ? current.expires_at : expires.value;
        if (body.status === 'approved' && NEEDS_EXPIRY.includes(current.document_type) && !expiresOn)
          return { fields: { expiresOn: 'Enter the date this document expires before approving it.' } };
        if (issuedOn && expiresOn && expiresOn < issuedOn)
          return { fields: { expiresOn: 'The expiry date cannot be before the issue date.' } };
        await client.query(
          `UPDATE worker_documents SET review_status=$2,review_reason=$3,reviewed_by=$4,reviewed_at=now(),issued_on=$5,expires_at=$6 WHERE id=$1`,
          [documentId, body.status, reason, req.staff.id, issuedOn, expiresOn],
        );
        await client.query(
          'INSERT INTO worker_document_history(document_id,from_status,to_status,reason,changed_by) VALUES($1,$2,$3,$4,$5)',
          [documentId, current.review_status, body.status, reason, req.staff.id],
        );
        await audit(client, req, 'worker.document_reviewed', id, reason || `Worker document ${body.status}`, {
          documentId,
          type: current.document_type,
          from: current.review_status,
          to: body.status,
          expiresOn,
        });
        // The Fayda badge rests on the card scan: once no usable front scan is left, the verification is withdrawn.
        if (current.document_type === 'fayda_front' && body.status === 'rejected') {
          const remaining = (
            await client.query(
              "SELECT 1 FROM worker_documents WHERE worker_id=$1 AND document_type='fayda_front' AND review_status<>'rejected' LIMIT 1",
              [id],
            )
          ).rows[0];
          if (!remaining) {
            const revoked = await client.query(
              'UPDATE workers SET fayda_verified_at=NULL,fayda_verified_by=NULL,updated_at=now() WHERE id=$1 AND fayda_verified_at IS NOT NULL',
              [id],
            );
            if (revoked.rowCount)
              await audit(client, req, 'worker.fayda_unverified', id, 'fayda_front rejected', { documentId });
          }
        }
        return { ok: true };
      });
      if (result.notFound) return apiError(res, 404, DOCUMENT_NOT_FOUND);
      if (result.fields) return apiError(res, 400, 'Check the review and try again.', result.fields);
      res.json({ document: await loadDocument(pool, documentId) });
    }),
  );

  app.get(
    `${base}/:documentId/file`,
    staffAuth('workers.read'),
    asyncRoute(async (req, res) => {
      const { id, documentId } = req.params;
      if (!UUID.test(id) || !UUID.test(documentId)) return apiError(res, 404, DOCUMENT_NOT_FOUND);
      const row = (
        await pool.query(
          `SELECT f.storage_key,f.original_filename,f.mime_type,d.document_type
           FROM worker_documents d JOIN file_attachments f ON f.id=d.file_id
           WHERE d.id=$1 AND d.worker_id=$2 AND f.visibility='private'`,
          [documentId, id],
        )
      ).rows[0];
      if (!row) return apiError(res, 404, DOCUMENT_NOT_FOUND);
      if (!storage.exists(row.storage_key)) return apiError(res, 404, FILE_GONE);
      // Audit first: if the log cannot be written the file is not released.
      await audit(pool, req, 'worker.document_viewed', id, 'Worker document viewed', {
        documentId,
        type: row.document_type,
        filename: row.original_filename,
      });
      const stream = storage.open(row.storage_key);
      if (!stream) return apiError(res, 404, FILE_GONE);
      res.setHeader('Content-Type', row.mime_type);
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Disposition', contentDisposition(row.original_filename));
      stream.on('error', () => res.destroy());
      stream.pipe(res);
    }),
  );
}
