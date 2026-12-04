const { query, queryOne } = require('../config/db');
const { escapeLike } = require('../utils/sql');

const findPlans = () =>
  query(
    `SELECT id, name, description, duration_months, price_cop, is_active, created_at, updated_at
       FROM plans
      ORDER BY is_active DESC, duration_months ASC, name ASC`
  );

const findActivePlans = () =>
  query(
    `SELECT id, name, description, duration_months, price_cop
       FROM plans
      WHERE is_active = 1
      ORDER BY duration_months ASC, name ASC`
  );

const findPlanById = (id, conn) =>
  queryOne(
    `SELECT id, name, description, duration_months, price_cop, is_active
       FROM plans
      WHERE id = ?${conn ? ' FOR UPDATE' : ''}`,
    [id],
    conn
  );

const createPlan = async ({ name, description, durationMonths, priceCop }, conn) => {
  const result = await query(
    `INSERT INTO plans (name, description, duration_months, price_cop)
     VALUES (?, ?, ?, ?)`,
    [name, description || null, durationMonths, priceCop],
    conn
  );
  return result.insertId;
};

const updatePlan = async (id, { name, description, durationMonths, priceCop, isActive }, conn) =>
  query(
    `UPDATE plans
        SET name = ?, description = ?, duration_months = ?, price_cop = ?, is_active = ?
      WHERE id = ?`,
    [name, description || null, durationMonths, priceCop, isActive ? 1 : 0, id],
    conn
  );

const listShops = ({ search, limit, offset }) => {
  const where = [];
  const params = [];
  if (search) {
    const term = `%${escapeLike(search)}%`;
    where.push("(s.name LIKE ? ESCAPE '!' OR s.slug LIKE ? ESCAPE '!' OR s.phone LIKE ? ESCAPE '!')");
    params.push(term, term, term);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  return query(
    `SELECT s.id, s.name, s.slug, s.phone, s.address, s.is_active,
            s.payment_evidence_enabled, s.created_at,
            sub.id AS subscription_id, sub.status AS subscription_status,
            sub.starts_at, sub.ends_at, sub.grace_until,
            p.id AS plan_id, p.name AS plan_name, p.price_cop,
            CASE
              WHEN sub.id IS NULL THEN 'unpaid'
              WHEN sub.status = 'suspended' THEN 'suspended'
              WHEN sub.grace_until < NOW() THEN 'expired'
              WHEN sub.ends_at < NOW() THEN 'grace'
              ELSE 'active'
            END AS subscription_state
       FROM barbershops s
       LEFT JOIN subscriptions sub ON sub.barbershop_id = s.id
       LEFT JOIN plans p ON p.id = sub.plan_id
       ${whereSql}
      ORDER BY s.created_at DESC, s.id DESC
      LIMIT ? OFFSET ?`,
    [...params, String(limit), String(offset)]
  );
};

const countShops = async (search) => {
  const where = [];
  const params = [];
  if (search) {
    const term = `%${escapeLike(search)}%`;
    where.push("(name LIKE ? ESCAPE '!' OR slug LIKE ? ESCAPE '!' OR phone LIKE ? ESCAPE '!')");
    params.push(term, term, term);
  }
  const row = await queryOne(
    `SELECT COUNT(*) AS total FROM barbershops ${where.length ? `WHERE ${where.join(' AND ')}` : ''}`,
    params
  );
  return row.total;
};

const getDashboardSummary = async () => {
  const [shops, requests, payments] = await Promise.all([
    queryOne(
      `SELECT COUNT(s.id) AS total_shops,
              SUM(sub.id IS NULL) AS unpaid,
              SUM(sub.status = 'suspended') AS suspended,
              SUM(sub.status = 'active' AND sub.ends_at >= NOW()) AS active,
              SUM(sub.status = 'active' AND sub.ends_at < NOW() AND sub.grace_until >= NOW()) AS in_grace,
              SUM(sub.status = 'active' AND sub.grace_until < NOW()) AS expired,
              SUM(sub.status = 'active' AND sub.ends_at >= NOW()
                  AND sub.ends_at <= DATE_ADD(NOW(), INTERVAL 7 DAY)) AS expiring_soon
         FROM barbershops s
         LEFT JOIN subscriptions sub ON sub.barbershop_id = s.id`
    ),
    queryOne("SELECT COUNT(*) AS total FROM subscription_payment_requests WHERE status = 'pending'"),
    queryOne(
      `SELECT COUNT(*) AS count, COALESCE(SUM(amount_cop), 0) AS total_cop
         FROM subscription_payments
        WHERE verified_at >= DATE_FORMAT(NOW(), '%Y-%m-01 00:00:00')`
    ),
  ]);
  return {
    totalShops: Number(shops.total_shops ?? 0),
    unpaid: Number(shops.unpaid ?? 0),
    suspended: Number(shops.suspended ?? 0),
    active: Number(shops.active ?? 0),
    inGrace: Number(shops.in_grace ?? 0),
    expired: Number(shops.expired ?? 0),
    expiringSoon: Number(shops.expiring_soon ?? 0),
    pendingPaymentRequests: Number(requests.total ?? 0),
    paymentsThisMonth: Number(payments.count ?? 0),
    collectedThisMonthCop: Number(payments.total_cop ?? 0),
  };
};

const listPaymentRequests = ({ status, limit, offset }) =>
  query(
    `SELECT r.id, r.barbershop_id, s.name AS barbershop_name, s.slug, s.phone,
            r.plan_id, r.plan_name_snapshot, r.duration_months, r.amount_cop,
            r.external_reference, r.notes, r.status, r.submitted_at,
            r.rejection_reason, submitter.name AS submitted_by_name
       FROM subscription_payment_requests r
       JOIN barbershops s ON s.id = r.barbershop_id
       JOIN users submitter ON submitter.id = r.submitted_by
      WHERE r.status = ?
      ORDER BY r.submitted_at ASC, r.id ASC
      LIMIT ? OFFSET ?`,
    [status, String(limit), String(offset)]
  );

const countPaymentRequests = async (status) => {
  const row = await queryOne(
    'SELECT COUNT(*) AS total FROM subscription_payment_requests WHERE status = ?',
    [status]
  );
  return row.total;
};

const lockShop = (shopId, conn) =>
  queryOne(
    'SELECT id, name, payment_evidence_enabled FROM barbershops WHERE id = ? FOR UPDATE',
    [shopId],
    conn
  );

const setPaymentEvidenceEnabled = (shopId, enabled, conn) =>
  query(
    'UPDATE barbershops SET payment_evidence_enabled = ? WHERE id = ?',
    [enabled ? 1 : 0, shopId],
    conn
  );

const findShopId = (shopId) => queryOne('SELECT id FROM barbershops WHERE id = ?', [shopId]);

const lockSubscriptionByShop = (shopId, conn) =>
  queryOne(
    `SELECT id, plan_id, status, starts_at, ends_at, grace_until
       FROM subscriptions
      WHERE barbershop_id = ?
      FOR UPDATE`,
    [shopId],
    conn
  );

const getNextPeriod = async (previousEndsAt, durationMonths, conn) => {
  if (!Number.isInteger(durationMonths) || durationMonths < 1 || durationMonths > 36) {
    throw new Error('Invalid plan duration in database');
  }
  return queryOne(
    `SELECT
       GREATEST(COALESCE(?, NOW()), NOW()) AS starts_at,
       DATE_ADD(GREATEST(COALESCE(?, NOW()), NOW()), INTERVAL ${durationMonths} MONTH) AS ends_at,
       DATE_ADD(
         DATE_ADD(GREATEST(COALESCE(?, NOW()), NOW()), INTERVAL ${durationMonths} MONTH),
         INTERVAL 3 DAY
       ) AS grace_until`,
    [previousEndsAt, previousEndsAt, previousEndsAt],
    conn
  );
};

const createSubscription = async ({ shopId, planId, period }, conn) => {
  const result = await query(
    `INSERT INTO subscriptions (barbershop_id, plan_id, status, starts_at, ends_at, grace_until)
     VALUES (?, ?, 'active', ?, ?, ?)`,
    [shopId, planId, period.starts_at, period.ends_at, period.grace_until],
    conn
  );
  return result.insertId;
};

const updateSubscription = (id, { planId, period }, conn) =>
  query(
    `UPDATE subscriptions
        SET plan_id = ?, status = 'active', starts_at = ?, ends_at = ?, grace_until = ?
      WHERE id = ?`,
    [planId, period.starts_at, period.ends_at, period.grace_until, id],
    conn
  );

const createPayment = async (
  { subscriptionId, paymentRequestId = null, planId, amountCop, reference, notes, actorId },
  conn
) => {
  const result = await query(
    `INSERT INTO subscription_payments
       (subscription_id, payment_request_id, plan_id, amount_cop, payment_method, external_reference, notes, verified_by)
     VALUES (?, ?, ?, ?, 'nequi', ?, ?, ?)`,
    [subscriptionId, paymentRequestId, planId, amountCop, reference, notes || null, actorId],
    conn
  );
  return result.insertId;
};

const createPaymentRequest = async ({ shopId, plan, reference, notes, submittedBy }, conn) => {
  const result = await query(
    `INSERT INTO subscription_payment_requests
       (barbershop_id, plan_id, plan_name_snapshot, duration_months, amount_cop,
        external_reference, notes, submitted_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      shopId,
      plan.id,
      plan.name,
      plan.duration_months,
      plan.price_cop,
      reference,
      notes || null,
      submittedBy,
    ],
    conn
  );
  return result.insertId;
};

const findPendingPaymentRequestForShop = (shopId, conn) =>
  queryOne(
    `SELECT id
       FROM subscription_payment_requests
      WHERE barbershop_id = ? AND status = 'pending'
      LIMIT 1
      FOR UPDATE`,
    [shopId],
    conn
  );

const findPaymentRequestShopId = (id) =>
  queryOne('SELECT barbershop_id FROM subscription_payment_requests WHERE id = ?', [id]);

const lockPaymentRequestById = (id, conn) =>
  queryOne(
    `SELECT id, barbershop_id, plan_id, plan_name_snapshot, duration_months, amount_cop,
            external_reference, notes, status, submitted_by
       FROM subscription_payment_requests
      WHERE id = ?
      FOR UPDATE`,
    [id],
    conn
  );

const markPaymentRequestReviewed = (id, { status, reviewedBy, rejectionReason = null }, conn) =>
  query(
    `UPDATE subscription_payment_requests
        SET status = ?, reviewed_by = ?, reviewed_at = NOW(), rejection_reason = ?
      WHERE id = ?`,
    [status, reviewedBy, rejectionReason, id],
    conn
  );

const findPaymentRequestsForShop = (shopId) =>
  query(
    `SELECT r.id, r.plan_name_snapshot, r.duration_months, r.amount_cop,
            r.external_reference, r.notes, r.status, r.submitted_at,
            r.reviewed_at, r.rejection_reason, reviewer.name AS reviewer_name
       FROM subscription_payment_requests r
       LEFT JOIN users reviewer ON reviewer.id = r.reviewed_by
      WHERE r.barbershop_id = ?
      ORDER BY r.submitted_at DESC, r.id DESC
      LIMIT 20`,
    [shopId]
  );

const createEvent = (
  { subscriptionId, action, previousPlanId, planId, paymentId, previousEndsAt, endsAt, reason, actorId },
  conn
) =>
  query(
    `INSERT INTO subscription_events
       (subscription_id, action, previous_plan_id, plan_id, payment_id, previous_ends_at, ends_at, reason, actor_user_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      subscriptionId,
      action,
      previousPlanId,
      planId,
      paymentId,
      previousEndsAt,
      endsAt,
      reason || null,
      actorId,
    ],
    conn
  );

const findShopSubscription = (shopId) =>
  queryOne(
    `SELECT sub.id, sub.status, sub.starts_at, sub.ends_at, sub.grace_until,
            p.id AS plan_id, p.name AS plan_name, p.duration_months, p.price_cop,
            CASE
              WHEN sub.id IS NULL THEN 'unpaid'
              WHEN sub.status = 'suspended' THEN 'suspended'
              WHEN sub.grace_until < NOW() THEN 'expired'
              WHEN sub.ends_at < NOW() THEN 'grace'
              ELSE 'active'
            END AS subscription_state
       FROM subscriptions sub
       JOIN plans p ON p.id = sub.plan_id
      WHERE sub.barbershop_id = ?`,
    [shopId]
  );

const hasOperationalAccess = async (shopId) => {
  const row = await queryOne(
    `SELECT 1 AS allowed
       FROM subscriptions
      WHERE barbershop_id = ? AND status = 'active' AND grace_until >= NOW()
      LIMIT 1`,
    [shopId]
  );
  return Boolean(row);
};

const suspendSubscription = (id, conn) =>
  query("UPDATE subscriptions SET status = 'suspended' WHERE id = ?", [id], conn);

const findEvents = (shopId) =>
  query(
    `SELECT e.id, e.action, e.previous_ends_at, e.ends_at, e.reason, e.created_at,
            previous_plan.name AS previous_plan_name, p.name AS plan_name,
            payment.amount_cop, payment.external_reference, u.name AS actor_name
       FROM subscriptions sub
       JOIN subscription_events e ON e.subscription_id = sub.id
       LEFT JOIN plans previous_plan ON previous_plan.id = e.previous_plan_id
       LEFT JOIN plans p ON p.id = e.plan_id
       LEFT JOIN subscription_payments payment ON payment.id = e.payment_id
       JOIN users u ON u.id = e.actor_user_id
      WHERE sub.barbershop_id = ?
      ORDER BY e.created_at DESC, e.id DESC`,
    [shopId]
  );

const findDueReminders = () =>
  query(
    `SELECT sub.id AS subscription_id, sub.barbershop_id, sub.ends_at,
            sub.ends_at AS reminder_end, 'expiring' AS reminder_key
       FROM subscriptions sub
      WHERE sub.status = 'active' AND sub.ends_at > NOW()
        AND sub.ends_at <= DATE_ADD(NOW(), INTERVAL 3 DAY)
        AND NOT EXISTS (
          SELECT 1 FROM subscription_reminders r
           WHERE r.subscription_id = sub.id AND r.reminder_key = 'expiring' AND r.ends_at = sub.ends_at
        )
     UNION ALL
     SELECT sub.id, sub.barbershop_id, sub.ends_at,
            sub.ends_at AS reminder_end, 'grace_ending'
       FROM subscriptions sub
      WHERE sub.status = 'active' AND sub.ends_at < NOW()
        AND sub.grace_until >= NOW()
        AND sub.grace_until <= DATE_ADD(NOW(), INTERVAL 1 DAY)
        AND NOT EXISTS (
          SELECT 1 FROM subscription_reminders r
           WHERE r.subscription_id = sub.id AND r.reminder_key = 'grace_ending' AND r.ends_at = sub.ends_at
        )
     UNION ALL
     SELECT sub.id, sub.barbershop_id, sub.ends_at,
            sub.ends_at AS reminder_end, 'expired'
       FROM subscriptions sub
      WHERE sub.status = 'active' AND sub.grace_until < NOW()
        AND NOT EXISTS (
          SELECT 1 FROM subscription_reminders r
           WHERE r.subscription_id = sub.id AND r.reminder_key = 'expired' AND r.ends_at = sub.ends_at
        )`
  );

const lockReminderSubscriptionIfDue = ({ subscriptionId, reminderKey, endsAt }, conn) =>
  queryOne(
        `SELECT id
           FROM subscriptions
          WHERE id = ? AND status = 'active' AND ends_at = ?
            AND (
              (? = 'expiring' AND ends_at > NOW() AND ends_at <= DATE_ADD(NOW(), INTERVAL 3 DAY))
              OR (? = 'grace_ending' AND ends_at < NOW() AND grace_until >= NOW()
                  AND grace_until <= DATE_ADD(NOW(), INTERVAL 1 DAY))
              OR (? = 'expired' AND grace_until < NOW())
            )
          FOR UPDATE`,
        [subscriptionId, endsAt, reminderKey, reminderKey, reminderKey],
        conn
  );

const claimReminder = async ({ subscriptionId, reminderKey, endsAt }, conn) => {
  const result = await query(
    `INSERT IGNORE INTO subscription_reminders (subscription_id, reminder_key, ends_at)
     VALUES (?, ?, ?)`,
    [subscriptionId, reminderKey, endsAt],
    conn
  );
  return result.affectedRows === 1;
};

module.exports = {
  findPlans,
  findActivePlans,
  findPlanById,
  createPlan,
  updatePlan,
  listShops,
  countShops,
  setPaymentEvidenceEnabled,
  findShopId,
  getDashboardSummary,
  listPaymentRequests,
  countPaymentRequests,
  lockShop,
  lockSubscriptionByShop,
  getNextPeriod,
  createSubscription,
  updateSubscription,
  createPayment,
  createPaymentRequest,
  findPendingPaymentRequestForShop,
  findPaymentRequestShopId,
  lockPaymentRequestById,
  markPaymentRequestReviewed,
  findPaymentRequestsForShop,
  createEvent,
  findShopSubscription,
  hasOperationalAccess,
  suspendSubscription,
  findEvents,
  findDueReminders,
  lockReminderSubscriptionIfDue,
  claimReminder,
};
