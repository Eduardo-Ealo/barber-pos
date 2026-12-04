const os = require('node:os');
const env = require('../config/env');
const { queryOne } = require('../config/db');
const systemMetrics = require('./systemMetrics.service');
const systemHealthModel = require('../models/systemHealth.model');
const systemAlertModel = require('../models/systemAlert.model');

const getSnapshot = async () => {
  const databaseStartedAt = process.hrtime.bigint();
  let databaseConnected = false;

  try {
    const result = await queryOne('SELECT 1 AS connected');
    databaseConnected = Number(result?.connected) === 1;
  } catch (error) {
    console.error('System health: no se pudo comprobar la base de datos:', error.message);
  }

  const databaseResponseTimeMs = Number(
    (Number(process.hrtime.bigint() - databaseStartedAt) / 1e6).toFixed(1)
  );
  let alerts = [];
  let alertsAvailable = databaseConnected;
  if (databaseConnected) {
    try {
      alerts = await systemAlertModel.listRecent();
    } catch (error) {
      alertsAvailable = false;
      console.error('System health: no se pudieron consultar las alertas:', error.message);
    }
  }
  const processMemory = process.memoryUsage();
  const totalMemory = os.totalmem();
  const freeMemory = os.freemem();

  return {
    generatedAt: new Date().toISOString(),
    server: {
      status: 'online',
      environment: env.nodeEnv,
      nodeVersion: process.version,
      uptimeSeconds: Math.floor(process.uptime()),
    },
    database: {
      connected: databaseConnected,
      responseTimeMs: databaseResponseTimeMs,
    },
    traffic: {
      requestsPerMinute: systemMetrics.getRequestsPerMinute(),
    },
    cpu: {
      processPercent: systemMetrics.sampleProcessCpuPercent(),
      systemPercent: systemMetrics.sampleSystemCpuPercent(),
      logicalCores: os.cpus().length,
    },
    memory: {
      process: {
        rssBytes: processMemory.rss,
        heapUsedBytes: processMemory.heapUsed,
        heapTotalBytes: processMemory.heapTotal,
        externalBytes: processMemory.external,
      },
      system: {
        totalBytes: totalMemory,
        freeBytes: freeMemory,
        usedBytes: totalMemory - freeMemory,
        usedPercent: Number((((totalMemory - freeMemory) / totalMemory) * 100).toFixed(1)),
      },
    },
    recentErrors: systemMetrics.getRecentServerErrors(),
    alerts,
    alertsAvailable,
  };
};

const getHistory = (range) => systemHealthModel.findHistory(range);

module.exports = { getSnapshot, getHistory };
