import type { MiddlewareHandler } from 'hono';

export type LogSeverity = 'DEBUG' | 'INFO' | 'WARNING' | 'ERROR';

export interface StructuredLogEntry {
  severity: LogSeverity;
  message: string;
  [key: string]: unknown;
}

/**
 * Emits single-line JSON compatible with Google Cloud Logging.
 * Cloud Run parses `severity`, `message`, `httpRequest`, and `logging.googleapis.com/trace`
 * automatically with zero paid APM agents.
 */
export function writeStructuredLog(entry: StructuredLogEntry): void {
  const payload = {
    timestamp: new Date().toISOString(),
    ...entry,
  };
  const line = JSON.stringify(payload);
  if (entry.severity === 'ERROR') {
    console.error(line);
  } else if (entry.severity === 'WARNING') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

function buildTraceField(
  traceHeader: string | undefined,
  gcpProject: string | undefined
): string | undefined {
  if (!traceHeader || !gcpProject) return undefined;
  const traceId = traceHeader.split('/')[0]?.trim();
  if (!traceId) return undefined;
  return `projects/${gcpProject}/traces/${traceId}`;
}

export function createRequestLoggerMiddleware(options: {
  gcpProject?: string;
  silent?: boolean;
}): MiddlewareHandler {
  return async (c, next) => {
    const start = Date.now();
    await next();
    if (options.silent) return;

    const latencyMs = Date.now() - start;
    const status = c.res.status;
    const path = c.req.path;
    const method = c.req.method;

    const isHealthOk = path === '/health' && status < 400;
    const severity: LogSeverity =
      status >= 500
        ? 'ERROR'
        : status === 429 || status === 401 || status === 403
          ? 'WARNING'
          : isHealthOk
            ? 'DEBUG'
            : 'INFO';

    const user = c.get('user') as { uid?: string } | undefined;
    const quota = c.get('quota') as { remaining?: number; limit?: number } | undefined;
    const trace = buildTraceField(c.req.header('X-Cloud-Trace-Context'), options.gcpProject);

    writeStructuredLog({
      severity,
      message: `${method} ${path} ${status} (${latencyMs}ms)`,
      route: path,
      method,
      status,
      latencyMs,
      ...(user?.uid ? { uid: user.uid } : {}),
      ...(quota ? { quotaRemaining: quota.remaining, quotaLimit: quota.limit } : {}),
      ...(trace ? { 'logging.googleapis.com/trace': trace } : {}),
      httpRequest: {
        requestMethod: method,
        requestUrl: path,
        status,
        latency: `${(latencyMs / 1000).toFixed(3)}s`,
        userAgent: c.req.header('User-Agent') || undefined,
      },
    });
  };
}
