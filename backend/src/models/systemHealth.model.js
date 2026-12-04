const { query } = require('../config/db');

const HISTORY_RANGES = {
  '24h': { hours: 24, bucketSeconds: 300 },
  '7d': { hours: 24 * 7, bucketSeconds: 3600 },
  '30d': { hours: 24 * 30, bucketSeconds: 10800 },
};

const saveSnapshot = (snapshot) =>
  query(
    `INSERT INTO system_health_snapshots
       (database_connected, database_response_ms, requests_per_minute,
        process_cpu_percent, system_cpu_percent, process_rss_bytes, process_heap_bytes,
        system_memory_percent, system_memory_used, system_memory_total)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      snapshot.database.connected ? 1 : 0,
      snapshot.database.responseTimeMs,
      snapshot.traffic.requestsPerMinute,
      snapshot.cpu.processPercent,
      snapshot.cpu.systemPercent,
      snapshot.memory.process.rssBytes,
      snapshot.memory.process.heapUsedBytes,
      snapshot.memory.system.usedPercent,
      snapshot.memory.system.usedBytes,
      snapshot.memory.system.totalBytes,
    ]
  );

const findHistory = async (range = '24h') => {
  const { hours, bucketSeconds } = HISTORY_RANGES[range] ?? HISTORY_RANGES['24h'];
  const rows = await query(
    `SELECT FROM_UNIXTIME(FLOOR(UNIX_TIMESTAMP(collected_at) / ${bucketSeconds}) * ${bucketSeconds}) AS collectedAt,
            ROUND(AVG(requests_per_minute), 1) AS requestsPerMinute,
            ROUND(AVG(process_cpu_percent), 1) AS processCpuPercent,
            ROUND(AVG(system_cpu_percent), 1) AS systemCpuPercent,
            ROUND(AVG(system_memory_percent), 1) AS systemMemoryPercent,
            ROUND(AVG(database_response_ms), 1) AS databaseResponseTimeMs,
            MIN(database_connected) AS databaseConnected
       FROM system_health_snapshots
      WHERE collected_at >= DATE_SUB(NOW(), INTERVAL ${hours} HOUR)
      GROUP BY FLOOR(UNIX_TIMESTAMP(collected_at) / ${bucketSeconds})
      ORDER BY collectedAt ASC`
  );
  return {
    range,
    bucketSeconds,
    points: rows.map((row) => ({
      ...row,
      requestsPerMinute: Number(row.requestsPerMinute ?? 0),
      processCpuPercent: row.processCpuPercent == null ? null : Number(row.processCpuPercent),
      systemCpuPercent: row.systemCpuPercent == null ? null : Number(row.systemCpuPercent),
      systemMemoryPercent: Number(row.systemMemoryPercent ?? 0),
      databaseResponseTimeMs: Number(row.databaseResponseTimeMs ?? 0),
      databaseConnected: Boolean(row.databaseConnected),
    })),
  };
};

const deleteSnapshotsOlderThanRetention = () =>
  query('DELETE FROM system_health_snapshots WHERE collected_at < DATE_SUB(NOW(), INTERVAL 30 DAY)');

module.exports = { saveSnapshot, findHistory, deleteSnapshotsOlderThanRetention };
