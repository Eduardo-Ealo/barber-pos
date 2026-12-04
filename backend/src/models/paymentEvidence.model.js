const { query, queryOne } = require('../config/db');

const findShopConfig = (barbershopId, conn) =>
  queryOne(
    'SELECT id, name, payment_evidence_enabled FROM barbershops WHERE id = ? LIMIT 1',
    [barbershopId],
    conn
  );

const getUsageByShop = () =>
  query(
    `SELECT s.id AS barbershop_id, s.name AS barbershop_name,
            COUNT(e.id) AS evidence_count,
            SUM(e.id IS NOT NULL AND e.payment_id IS NOT NULL) AS attached_count,
            SUM(e.id IS NOT NULL AND e.payment_id IS NULL) AS unattached_count,
            MAX(e.created_at) AS latest_upload_at
       FROM barbershops s
       LEFT JOIN payment_evidence_uploads e ON e.barbershop_id = s.id
      GROUP BY s.id, s.name
      ORDER BY evidence_count DESC, s.name ASC`
  ).then((rows) =>
    rows.map((row) => ({
      ...row,
      barbershopId: Number(row.barbershop_id),
      evidenceCount: Number(row.evidence_count),
      attachedCount: Number(row.attached_count ?? 0),
      unattachedCount: Number(row.unattached_count ?? 0),
      latestUploadAt: row.latest_upload_at,
      barbershopName: row.barbershop_name,
    }))
  );

const createUpload = async ({ barbershopId, userId, publicId, secureUrl }) => {
  const result = await query(
    `INSERT INTO payment_evidence_uploads
       (barbershop_id, user_id, cloudinary_public_id, secure_url)
     VALUES (?, ?, ?, ?)`,
    [barbershopId, userId, publicId, secureUrl]
  );
  return result.insertId;
};

const findUsableUploadForUpdate = (id, barbershopId, userId, conn) =>
  queryOne(
    `SELECT id
       FROM payment_evidence_uploads
      WHERE id = ? AND barbershop_id = ? AND user_id = ?
        AND payment_id IS NULL AND is_deleting = 0
      FOR UPDATE`,
    [id, barbershopId, userId],
    conn
  );

const lockUploadForDeletion = (id, barbershopId, userId, conn) =>
  queryOne(
    `SELECT id, cloudinary_public_id, payment_id, is_deleting
       FROM payment_evidence_uploads
      WHERE id = ? AND barbershop_id = ? AND user_id = ?
      FOR UPDATE`,
    [id, barbershopId, userId],
    conn
  );

const markDeleting = (id, conn) =>
  query('UPDATE payment_evidence_uploads SET is_deleting = 1 WHERE id = ?', [id], conn);

const releaseDeletion = (id) =>
  query('UPDATE payment_evidence_uploads SET is_deleting = 0 WHERE id = ? AND payment_id IS NULL', [id]);

const deleteMarkedUpload = (id) =>
  query('DELETE FROM payment_evidence_uploads WHERE id = ? AND payment_id IS NULL AND is_deleting = 1', [id]);

const attachToPayment = (uploadId, paymentId, conn) =>
  query(
    `UPDATE payment_evidence_uploads
        SET payment_id = ?, attached_at = NOW()
      WHERE id = ? AND payment_id IS NULL AND is_deleting = 0`,
    [paymentId, uploadId],
    conn
  );

module.exports = {
  findShopConfig,
  getUsageByShop,
  createUpload,
  findUsableUploadForUpdate,
  lockUploadForDeletion,
  markDeleting,
  releaseDeletion,
  deleteMarkedUpload,
  attachToPayment,
};
