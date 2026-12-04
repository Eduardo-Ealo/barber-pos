const systemHealthService = require('./systemHealth.service');
const systemHealthModel = require('../models/systemHealth.model');
const systemAlertService = require('./systemAlert.service');

const SAMPLE_INTERVAL_MS = 60 * 1000;

const startSystemMonitoringScheduler = () => {
  let running = false;
  let lastRetentionSweepAt = 0;

  const collect = async () => {
    if (running) return;
    running = true;
    try {
      await systemAlertService.refreshRecipients();
      const snapshot = await systemHealthService.getSnapshot();
      if (snapshot.database.connected) {
        await systemHealthModel.saveSnapshot(snapshot);
        if (Date.now() - lastRetentionSweepAt >= 24 * 60 * 60 * 1000) {
          await systemHealthModel.deleteSnapshotsOlderThanRetention();
          lastRetentionSweepAt = Date.now();
        }
      }
      await systemAlertService.evaluate(snapshot);
    } catch (error) {
      console.error('Falló la recolección de métricas del sistema:', error);
    } finally {
      running = false;
    }
  };

  void collect();
  return setInterval(collect, SAMPLE_INTERVAL_MS);
};

module.exports = { startSystemMonitoringScheduler };
