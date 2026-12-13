import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const logsDir = path.resolve(__dirname, '../logs');
const logFilePath = path.join(logsDir, 'requests.log');

export function attachRequestLogger(req, res, onLogWritten) {
  const startTime = Date.now();

  res.on('finish', async () => {
    const durationMs = Date.now() - startTime;
    const timestamp = new Date().toISOString();
    const method = req.method || 'UNKNOWN';
    const url = req.url || '/';
    const statusCode = res.statusCode;

    const logLine = `[${timestamp}] ${method} ${url} ${statusCode} ${durationMs}ms`;
    console.log(logLine);

    try {
      await mkdir(logsDir, { recursive: true });
      await appendFile(logFilePath, `${logLine}\n`, 'utf-8');
    } catch (error) {
      console.error('Failed to write request log:', error);
    }

    if (typeof onLogWritten === 'function') {
      onLogWritten();
    }
  });
}
