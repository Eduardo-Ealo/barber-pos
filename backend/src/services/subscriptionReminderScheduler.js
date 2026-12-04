const subscriptionService = require('./subscription.service');

const HOUR_MS = 60 * 60 * 1000;

const startSubscriptionReminderScheduler = () => {
  let running = false;
  const sweep = async () => {
    if (running) return;
    running = true;
    try {
      const count = await subscriptionService.runReminderSweep();
      if (count > 0) console.info(`🔔 Recordatorios de suscripción revisados: ${count}`);
    } catch (error) {
      console.error('❌ Falló el envío de recordatorios de suscripción:', error);
    } finally {
      running = false;
    }
  };

  void sweep();
  return setInterval(sweep, HOUR_MS);
};

module.exports = { startSubscriptionReminderScheduler };
