const os = require('node:os');

const MAX_RECENT_ERRORS = 50;
const ERROR_WINDOW_MS = 24 * 60 * 60 * 1000;
const requestBuckets = Array.from({ length: 60 }, () => ({ second: -1, count: 0 }));
const recentErrors = [];
let nextErrorId = 1;
let previousSystemCpus = null;
let previousProcessCpu = process.cpuUsage();
let previousProcessCpuAt = process.hrtime.bigint();

const recordRequest = (timestamp = Date.now()) => {
  const second = Math.floor(timestamp / 1000);
  const bucket = requestBuckets[second % requestBuckets.length];
  if (bucket.second !== second) {
    bucket.second = second;
    bucket.count = 0;
  }
  bucket.count += 1;
};

const getRequestsPerMinute = (timestamp = Date.now()) => {
  const currentSecond = Math.floor(timestamp / 1000);
  return requestBuckets.reduce(
    (total, bucket) =>
      bucket.second > currentSecond - 60 && bucket.second <= currentSecond
        ? total + bucket.count
        : total,
    0
  );
};

const getRequestRoute = (req) => {
  const routePath = req.route?.path;
  const route = routePath
    ? `${req.baseUrl || ''}${Array.isArray(routePath) ? routePath.join('|') : routePath}`
    : req.path || '/';
  return String(route).split('?')[0].slice(0, 200);
};

const recordServerError = (error) => {
  recentErrors.unshift({ ...error, id: nextErrorId });
  nextErrorId += 1;
  if (recentErrors.length > MAX_RECENT_ERRORS) recentErrors.length = MAX_RECENT_ERRORS;
};

const getRecentServerErrors = (timestamp = Date.now()) =>
  recentErrors
    .filter((error) => timestamp - Date.parse(error.occurredAt) <= ERROR_WINDOW_MS)
    .map((error) => ({ ...error }));

const getServerErrorCountSince = (timestamp) =>
  recentErrors.filter((error) => Date.parse(error.occurredAt) >= timestamp).length;

const trackRequest = (req, res, next) => {
  const startedAt = process.hrtime.bigint();
  res.once('finish', () => {
    const finishedAt = Date.now();
    recordRequest(finishedAt);

    if (res.statusCode >= 500) {
      recordServerError({
        method: req.method,
        route: getRequestRoute(req),
        status: res.statusCode,
        durationMs: Number(process.hrtime.bigint() - startedAt) / 1e6,
        occurredAt: new Date(finishedAt).toISOString(),
      });
    }
  });
  next();
};

const sampleProcessCpuPercent = () => {
  const currentCpu = process.cpuUsage();
  const currentAt = process.hrtime.bigint();
  const elapsedMicroseconds = Number(currentAt - previousProcessCpuAt) / 1000;
  const usedMicroseconds =
    currentCpu.user - previousProcessCpu.user + currentCpu.system - previousProcessCpu.system;

  previousProcessCpu = currentCpu;
  previousProcessCpuAt = currentAt;

  const logicalCores = os.cpus().length || 1;
  return elapsedMicroseconds > 0
    ? Number(((usedMicroseconds / elapsedMicroseconds / logicalCores) * 100).toFixed(1))
    : 0;
};

const sampleSystemCpuPercent = () => {
  const currentCpus = os.cpus();
  if (!previousSystemCpus || previousSystemCpus.length !== currentCpus.length) {
    previousSystemCpus = currentCpus.map((cpu) => ({ ...cpu.times }));
    return null;
  }

  let totalDelta = 0;
  let idleDelta = 0;
  currentCpus.forEach((cpu, index) => {
    const previous = previousSystemCpus[index];
    Object.keys(cpu.times).forEach((key) => {
      totalDelta += cpu.times[key] - previous[key];
    });
    idleDelta += cpu.times.idle - previous.idle;
  });
  previousSystemCpus = currentCpus.map((cpu) => ({ ...cpu.times }));

  return totalDelta > 0
    ? Number((((totalDelta - idleDelta) / totalDelta) * 100).toFixed(1))
    : 0;
};

module.exports = {
  recordRequest,
  getRequestsPerMinute,
  getRequestRoute,
  recordServerError,
  getRecentServerErrors,
  getServerErrorCountSince,
  trackRequest,
  sampleProcessCpuPercent,
  sampleSystemCpuPercent,
};
