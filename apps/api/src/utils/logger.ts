export type LogLevel = 'INFO' | 'WARN' | 'ERROR' | 'DEBUG';

export function log(level: LogLevel, message: string, meta?: Record<string, unknown>): void {
  const entry = {
    severity: level,
    timestamp: new Date().toISOString(),
    service: 'resqswarm-api',
    message,
    ...(meta ? { meta } : {}),
  };
  if (level === 'ERROR') {
    console.error(JSON.stringify(entry));
  } else {
    console.log(JSON.stringify(entry));
  }
}
