const AppError = require('../utils/AppError');
const { getPagination, buildMeta } = require('../utils/pagination');
const { withTransaction } = require('../config/db');
const env = require('../config/env');
const subscriptionModel = require('../models/subscription.model');
const superadminAuditModel = require('../models/superadminAudit.model');
const notificationService = require('./notification.service');

const getAuditActor = (actor) =>
  typeof actor === 'object' && actor !== null
    ? { actorId: actor.id, actorName: actor.name }
    : { actorId: actor ?? null, actorName: 'Superadmin' };

const listShops = async ({ page, limit, search }) => {
  const pagination = getPagination({ page, limit });
  const [items, total] = await Promise.all([
    subscriptionModel.listShops({ ...pagination, search }),
    subscriptionModel.countShops(search),
  ]);
  return { items, meta: buildMeta(pagination, total) };
};

const listPlans = () => subscriptionModel.findPlans();

const dashboardSummary = () => subscriptionModel.getDashboardSummary();

const listPaymentRequests = async ({ page, limit, status = 'pending' }) => {
  const pagination = getPagination({ page, limit });
  const [items, total] = await Promise.all([
    subscriptionModel.listPaymentRequests({ ...pagination, status }),
    subscriptionModel.countPaymentRequests(status),
  ]);
  return { items, meta: buildMeta(pagination, total) };
};

const createPlan = async (input, actor) => {
  const id = await withTransaction(async (conn) => {
    const planId = await subscriptionModel.createPlan(input, conn);
    await superadminAuditModel.insert(
      {
        ...getAuditActor(actor),
        action: 'plan.created',
        entityType: 'plan',
        entityId: planId,
        entityLabel: input.name,
        details: { name: input.name, durationMonths: input.durationMonths, priceCop: input.priceCop },
      },
      conn
    );
    return planId;
  });
  return (await subscriptionModel.findPlans()).find((plan) => plan.id === id);
};

const updatePlan = async (id, input, actor) => {
  await withTransaction(async (conn) => {
    const current = await subscriptionModel.findPlanById(id, conn);
    if (!current) throw AppError.notFound('Plan no encontrado');
    await subscriptionModel.updatePlan(id, input, conn);
    await superadminAuditModel.insert(
      {
        ...getAuditActor(actor),
        action: 'plan.updated',
        entityType: 'plan',
        entityId: id,
        entityLabel: input.name,
        details: {
          before: current,
          after: {
            name: input.name,
            description: input.description ?? null,
            durationMonths: input.durationMonths,
            priceCop: input.priceCop,
            isActive: Boolean(input.isActive),
          },
        },
      },
      conn
    );
  });
  return (await subscriptionModel.findPlans()).find((plan) => plan.id === id);
};

const setPaymentEvidenceEnabled = async (shopId, enabled, actor) => {
  if (enabled && !env.cloudinary.cloudName) {
    throw AppError.conflict('Configura Cloudinary antes de habilitar capturas de pago');
  }
  return withTransaction(async (conn) => {
    const shop = await subscriptionModel.lockShop(shopId, conn);
    if (!shop) throw AppError.notFound('Barbería no encontrada');
    if (Boolean(shop.payment_evidence_enabled) !== enabled) {
      await subscriptionModel.setPaymentEvidenceEnabled(shopId, enabled, conn);
      await superadminAuditModel.insert(
        {
          ...getAuditActor(actor),
          action: enabled ? 'payment_evidence.enabled' : 'payment_evidence.disabled',
          entityType: 'barbershop',
          entityId: shop.id,
          entityLabel: shop.name,
          barbershopId: shop.id,
          barbershopName: shop.name,
          details: { enabled },
        },
        conn
      );
    }
    return { barbershopId: shopId, enabled };
  });
};

const activate = async (shopId, input, actor) =>
  withTransaction(async (conn) => {
    const { actorId } = getAuditActor(actor);
    const shop = await subscriptionModel.lockShop(shopId, conn);
    if (!shop) throw AppError.notFound('Barbería no encontrada');
    const pendingRequest = await subscriptionModel.findPendingPaymentRequestForShop(shopId, conn);
    if (pendingRequest) {
      throw AppError.conflict('Revisa o rechaza la solicitud de pago pendiente antes de activar manualmente');
    }

    const plan = await subscriptionModel.findPlanById(input.planId, conn);
    if (!plan || !plan.is_active) throw AppError.badRequest('El plan no existe o está deshabilitado');

    const previous = await subscriptionModel.lockSubscriptionByShop(shopId, conn);
    const period = await subscriptionModel.getNextPeriod(previous?.ends_at ?? null, plan.duration_months, conn);
    const subscriptionId = previous
      ? previous.id
      : await subscriptionModel.createSubscription({ shopId, planId: plan.id, period }, conn);

    if (previous) {
      await subscriptionModel.updateSubscription(subscriptionId, { planId: plan.id, period }, conn);
    }

    const paymentId = await subscriptionModel.createPayment(
      {
        subscriptionId,
        planId: plan.id,
        amountCop: plan.price_cop,
        reference: input.reference,
        notes: input.notes,
        actorId,
      },
      conn
    );

    const action = !previous
      ? 'activated'
      : previous.plan_id !== plan.id
        ? 'plan_changed'
        : 'renewed';
    await subscriptionModel.createEvent(
      {
        subscriptionId,
        action,
        previousPlanId: previous?.plan_id ?? null,
        planId: plan.id,
        paymentId,
        previousEndsAt: previous?.ends_at ?? null,
        endsAt: period.ends_at,
        reason: input.notes,
        actorId,
      },
      conn
    );

    await superadminAuditModel.insert(
      {
        ...getAuditActor(actor),
        action: `subscription.${action}`,
        entityType: 'barbershop',
        entityId: shop.id,
        entityLabel: shop.name,
        barbershopId: shop.id,
        barbershopName: shop.name,
        details: {
          planName: plan.name,
          amountCop: plan.price_cop,
          startsAt: period.starts_at,
          endsAt: period.ends_at,
          previousPlanId: previous?.plan_id ?? null,
        },
      },
      conn
    );

    return {
      action,
      planName: plan.name,
      amountCop: plan.price_cop,
      startsAt: period.starts_at,
      endsAt: period.ends_at,
      graceUntil: period.grace_until,
    };
  });

const suspend = async (shopId, { reason }, actor) =>
  withTransaction(async (conn) => {
    const { actorId } = getAuditActor(actor);
    const shop = await subscriptionModel.lockShop(shopId, conn);
    if (!shop) throw AppError.notFound('Barbería no encontrada');
    const subscription = await subscriptionModel.lockSubscriptionByShop(shopId, conn);
    if (!subscription) throw AppError.badRequest('La barbería no tiene una suscripción activa');

    await subscriptionModel.suspendSubscription(subscription.id, conn);
    await subscriptionModel.createEvent(
      {
        subscriptionId: subscription.id,
        action: 'suspended',
        previousPlanId: subscription.plan_id,
        planId: subscription.plan_id,
        previousEndsAt: subscription.ends_at,
        endsAt: subscription.ends_at,
        reason,
        actorId,
      },
      conn
    );
    await superadminAuditModel.insert(
      {
        ...getAuditActor(actor),
        action: 'subscription.suspended',
        entityType: 'barbershop',
        entityId: shop.id,
        entityLabel: shop.name,
        barbershopId: shop.id,
        barbershopName: shop.name,
        details: { reason },
      },
      conn
    );
    return { status: 'suspended' };
  });

const current = (shopId) => subscriptionModel.findShopSubscription(shopId);

const history = async (shopId) => {
  const subscription = await subscriptionModel.findShopSubscription(shopId);
  if (!subscription) return [];
  return subscriptionModel.findEvents(shopId);
};

const submitPaymentRequest = async (shopId, input, actorId) =>
  withTransaction(async (conn) => {
    const shop = await subscriptionModel.lockShop(shopId, conn);
    if (!shop) throw AppError.notFound('Barbería no encontrada');

    const pending = await subscriptionModel.findPendingPaymentRequestForShop(shopId, conn);
    if (pending) throw AppError.conflict('Ya tienes una solicitud de pago pendiente de revisión');

    const plan = await subscriptionModel.findPlanById(input.planId, conn);
    if (!plan || !plan.is_active) throw AppError.badRequest('El plan no existe o no está disponible');

    const id = await subscriptionModel.createPaymentRequest(
      { shopId, plan, reference: input.reference, notes: input.notes, submittedBy: actorId },
      conn
    );
    return { id, status: 'pending' };
  });

const getBilling = async (shopId) => {
  const [subscription, history] = await Promise.all([
    subscriptionModel.findShopSubscription(shopId),
    subscriptionModel.findPaymentRequestsForShop(shopId),
  ]);
  return {
    subscription,
    plans: await subscriptionModel.findActivePlans(),
    paymentRequests: history,
  };
};

const approvePaymentRequest = async (requestId, actor) => {
  const { actorId } = getAuditActor(actor);
  const requestShop = await subscriptionModel.findPaymentRequestShopId(requestId);
  if (!requestShop) throw AppError.notFound('Solicitud de pago no encontrada');

  return withTransaction(async (conn) => {
    const shop = await subscriptionModel.lockShop(requestShop.barbershop_id, conn);
    if (!shop) throw AppError.notFound('Barbería no encontrada');
    const request = await subscriptionModel.lockPaymentRequestById(requestId, conn);
    if (!request) throw AppError.notFound('Solicitud de pago no encontrada');
    if (request.status !== 'pending') throw AppError.conflict('La solicitud ya fue revisada');

    const previous = await subscriptionModel.lockSubscriptionByShop(shop.id, conn);
    const period = await subscriptionModel.getNextPeriod(
      previous?.ends_at ?? null,
      request.duration_months,
      conn
    );
    const subscriptionId = previous
      ? previous.id
      : await subscriptionModel.createSubscription(
          { shopId: shop.id, planId: request.plan_id, period },
          conn
        );
    if (previous) {
      await subscriptionModel.updateSubscription(
        subscriptionId,
        { planId: request.plan_id, period },
        conn
      );
    }

    const paymentId = await subscriptionModel.createPayment(
      {
        subscriptionId,
        paymentRequestId: request.id,
        planId: request.plan_id,
        amountCop: request.amount_cop,
        reference: request.external_reference,
        notes: request.notes,
        actorId,
      },
      conn
    );
    const action = !previous
      ? 'activated'
      : previous.plan_id !== request.plan_id
        ? 'plan_changed'
        : 'renewed';
    await subscriptionModel.createEvent(
      {
        subscriptionId,
        action,
        previousPlanId: previous?.plan_id ?? null,
        planId: request.plan_id,
        paymentId,
        previousEndsAt: previous?.ends_at ?? null,
        endsAt: period.ends_at,
        reason: request.notes,
        actorId,
      },
      conn
    );
    await subscriptionModel.markPaymentRequestReviewed(
      request.id,
      { status: 'approved', reviewedBy: actorId },
      conn
    );
    await notificationService.createForAdmins(
      conn,
      {
        barbershopId: shop.id,
        type: 'subscription_payment_approved',
        title: 'Pago de suscripción aprobado',
        message: `Tu pago para el plan ${request.plan_name_snapshot} fue aprobado. La suscripción vence el ${String(
          period.ends_at
        ).slice(0, 10)}.`,
      }
    );

    await superadminAuditModel.insert(
      {
        ...getAuditActor(actor),
        action: 'payment_request.approved',
        entityType: 'payment_request',
        entityId: request.id,
        entityLabel: `Solicitud de pago #${request.id}`,
        barbershopId: shop.id,
        barbershopName: shop.name,
        details: {
          planName: request.plan_name_snapshot,
          amountCop: request.amount_cop,
          endsAt: period.ends_at,
        },
      },
      conn
    );

    return { shopId: shop.id, endsAt: period.ends_at, planName: request.plan_name_snapshot };
  });
};

const rejectPaymentRequest = async (requestId, { reason }, actor) => {
  const { actorId } = getAuditActor(actor);
  const requestShop = await subscriptionModel.findPaymentRequestShopId(requestId);
  if (!requestShop) throw AppError.notFound('Solicitud de pago no encontrada');

  return withTransaction(async (conn) => {
    const shop = await subscriptionModel.lockShop(requestShop.barbershop_id, conn);
    if (!shop) throw AppError.notFound('Barbería no encontrada');
    const request = await subscriptionModel.lockPaymentRequestById(requestId, conn);
    if (!request) throw AppError.notFound('Solicitud de pago no encontrada');
    if (request.status !== 'pending') throw AppError.conflict('La solicitud ya fue revisada');

    await subscriptionModel.markPaymentRequestReviewed(
      request.id,
      { status: 'rejected', reviewedBy: actorId, rejectionReason: reason },
      conn
    );
    await notificationService.createForAdmins(conn, {
      barbershopId: shop.id,
      type: 'subscription_payment_rejected',
      title: 'Solicitud de pago rechazada',
      message: `La referencia ${request.external_reference} fue rechazada. Motivo: ${reason}`,
    });
    await superadminAuditModel.insert(
      {
        ...getAuditActor(actor),
        action: 'payment_request.rejected',
        entityType: 'payment_request',
        entityId: request.id,
        entityLabel: `Solicitud de pago #${request.id}`,
        barbershopId: shop.id,
        barbershopName: shop.name,
        details: { reason },
      },
      conn
    );
    return { shopId: shop.id, status: 'rejected' };
  });
};

const runReminderSweep = async () => {
  const reminders = await subscriptionModel.findDueReminders();
  let processed = 0;
  for (const reminder of reminders) {
    await withTransaction(async (conn) => {
      const current = await subscriptionModel.lockReminderSubscriptionIfDue(
        {
          subscriptionId: reminder.subscription_id,
          reminderKey: reminder.reminder_key,
          endsAt: reminder.reminder_end,
        },
        conn
      );
      if (!current) return;
      const claimed = await subscriptionModel.claimReminder(
        {
          subscriptionId: reminder.subscription_id,
          reminderKey: reminder.reminder_key,
          endsAt: reminder.reminder_end,
        },
        conn
      );
      if (!claimed) return;
      processed += 1;

      const labels = {
        expiring: {
          type: 'subscription_expiring',
          title: 'Tu suscripción está por vencer',
          message: `Tu suscripción vence el ${String(reminder.ends_at).slice(0, 10)}. Solicita la renovación antes de esa fecha.`,
        },
        grace_ending: {
          type: 'subscription_grace_ending',
          title: 'Tu periodo de gracia está por terminar',
          message: 'Tu suscripción venció y el periodo de gracia termina pronto. Solicita la renovación para evitar interrupciones.',
        },
        expired: {
          type: 'subscription_expired',
          title: 'Tu suscripción venció',
          message: 'El periodo de gracia terminó. Envía tu referencia de pago para solicitar la reactivación.',
        },
      };
      await notificationService.createForAdmins(conn, {
        barbershopId: reminder.barbershop_id,
        ...labels[reminder.reminder_key],
      });
    });
  }
  return processed;
};

module.exports = {
  listShops,
  listPlans,
  createPlan,
  updatePlan,
  setPaymentEvidenceEnabled,
  activate,
  suspend,
  current,
  history,
  dashboardSummary,
  listPaymentRequests,
  submitPaymentRequest,
  getBilling,
  approvePaymentRequest,
  rejectPaymentRequest,
  runReminderSweep,
};
