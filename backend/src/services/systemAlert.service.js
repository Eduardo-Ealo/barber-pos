const systemAlertModel = require('../models/systemAlert.model');
const systemMetrics = require('./systemMetrics.service');
const emailService = require('./email.service');

const ALERT_COOLDOWN_MS = 60 * 60 * 1000;
const ERROR_WINDOW_MS = 5 * 60 * 1000;
const HIGH_RESOURCE_THRESHOLD = 85;
const ERROR_THRESHOLD = 5;
const REQUIRED_HIGH_SAMPLES = 2;

let superadminEmails = [];
let recipientsRefreshedAt = 0;
let highCpuSamples = 0;
let highMemorySamples = 0;
const lastUnpersistedEmailAt = new Map();

const buildAlertCandidates = (snapshot, errorCount, cpuSamples, memorySamples) => {
  const alerts = [];
  const systemCpu = snapshot.cpu.systemPercent;
  const processCpu = snapshot.cpu.processPercent;
  const cpuPercent = systemCpu ?? processCpu;
  const memoryPercent = snapshot.memory.system.usedPercent;

  if (!snapshot.database.connected) {
    alerts.push({
      key: 'database_offline',
      severity: 'critical',
      title: 'Base de datos desconectada',
      message: `La comprobación de MySQL falló. Tiempo de respuesta: ${snapshot.database.responseTimeMs} ms.`,
    });
  }
  if (cpuSamples >= REQUIRED_HIGH_SAMPLES) {
    alerts.push({
      key: 'cpu_high',
      severity: 'warning',
      title: 'Uso de CPU elevado',
      message: `El uso de CPU alcanzó ${cpuPercent}%, por encima del umbral de ${HIGH_RESOURCE_THRESHOLD}%.`,
    });
  }
  if (memorySamples >= REQUIRED_HIGH_SAMPLES) {
    alerts.push({
      key: 'memory_high',
      severity: 'warning',
      title: 'Uso de memoria elevado',
      message: `El uso de memoria del sistema alcanzó ${memoryPercent}%, por encima del umbral de ${HIGH_RESOURCE_THRESHOLD}%.`,
    });
  }
  if (errorCount >= ERROR_THRESHOLD) {
    alerts.push({
      key: 'server_errors',
      severity: 'critical',
      title: 'Aumento de errores HTTP 5xx',
      message: `Se registraron ${errorCount} errores 5xx en los últimos 5 minutos (umbral: ${ERROR_THRESHOLD}).`,
    });
  }
  return alerts;
};

const refreshRecipients = async () => {
  if (Date.now() - recipientsRefreshedAt < 15 * 60 * 1000) return;
  recipientsRefreshedAt = Date.now();
  try {
    superadminEmails = await systemAlertModel.findActiveSuperadminEmails();
  } catch (error) {
    console.error('No se pudieron actualizar los destinatarios de alertas:', error.message);
  }
};

const sendAlertEmails = async (alert, persistedAlertId) => {
  if (!superadminEmails.length) {
    console.error(`Alerta "${alert.title}" sin correo enviado: no hay Superadmins activos disponibles.`);
    if (persistedAlertId) await systemAlertModel.markEmailAttempted(persistedAlertId);
    else lastUnpersistedEmailAt.set(alert.key, Date.now());
    return;
  }

  if (persistedAlertId) await systemAlertModel.markEmailAttempted(persistedAlertId);
  else lastUnpersistedEmailAt.set(alert.key, Date.now());

  const results = await Promise.allSettled(
    superadminEmails.map((email) => emailService.sendSystemAlertEmail(email, alert))
  );
  let sent = false;
  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      sent = true;
    } else {
      console.error(
        `No se pudo enviar la alerta "${alert.title}" a un Superadmin (destinatario ${index + 1}):`,
        result.reason?.message ?? result.reason
      );
    }
  });

  if (!sent) return;
  if (persistedAlertId) {
    await systemAlertModel.markEmailed(persistedAlertId);
  }
};

const processAlert = async (alert, databaseConnected) => {
  let persistedAlert;
  if (databaseConnected) {
    try {
      persistedAlert = await systemAlertModel.upsertActive(alert);
    } catch (error) {
      console.error(`No se pudo guardar la alerta "${alert.title}":`, error.message);
    }
  }

  const fallbackEmailDue =
    !persistedAlert &&
    Date.now() - (lastUnpersistedEmailAt.get(alert.key) ?? 0) >= ALERT_COOLDOWN_MS;
  if (persistedAlert?.shouldEmail || fallbackEmailDue) {
    await sendAlertEmails(alert, persistedAlert?.id);
  }
};

const evaluate = async (snapshot) => {
  const systemCpu = snapshot.cpu.systemPercent;
  const processCpu = snapshot.cpu.processPercent;
  const cpuPercent = systemCpu ?? processCpu;
  highCpuSamples =
    cpuPercent != null && cpuPercent >= HIGH_RESOURCE_THRESHOLD ? highCpuSamples + 1 : 0;

  const memoryPercent = snapshot.memory.system.usedPercent;
  highMemorySamples =
    memoryPercent >= HIGH_RESOURCE_THRESHOLD ? highMemorySamples + 1 : 0;

  const errorCount = systemMetrics.getServerErrorCountSince(Date.now() - ERROR_WINDOW_MS);
  const activeAlerts = buildAlertCandidates(
    snapshot,
    errorCount,
    highCpuSamples,
    highMemorySamples
  );

  await Promise.all(activeAlerts.map((alert) => processAlert(alert, snapshot.database.connected)));
  if (snapshot.database.connected) {
    try {
      await systemAlertModel.resolveInactive(activeAlerts.map((alert) => alert.key));
    } catch (error) {
      console.error('No se pudieron resolver las alertas que ya no están activas:', error.message);
    }
  }
};

module.exports = { evaluate, refreshRecipients, buildAlertCandidates };
