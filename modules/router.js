import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getAll, getById, create } from './storage.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.resolve(__dirname, '../public');

const ALLOWED_PRIORITIES = ['low', 'medium', 'high'];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    ...extraHeaders,
  });
  res.end(JSON.stringify(payload));
}

function sendHtml(res, statusCode, html) {
  res.writeHead(statusCode, {
    'Content-Type': 'text/html; charset=utf-8',
  });
  res.end(html);
}

async function serveStaticFile(res, filename) {
  const safeName = path.basename(filename);
  const filePath = path.join(publicDir, safeName);
  const ext = path.extname(filePath);
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  try {
    const content = await readFile(filePath);
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(content);
  } catch (error) {
    if (error.code === 'ENOENT') {
      sendHtml(res, 404, '<h1>404 Not Found</h1><p>Static file not found.</p>');
      return;
    }
    throw error;
  }
}

async function readJsonBody(req) {
  const chunks = [];

  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }

  const rawBody = Buffer.concat(chunks).toString('utf-8').trim();
  if (!rawBody) {
    return { error: 'Request body must not be empty' };
  }

  try {
    const parsed = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { error: 'Request body must be a JSON object' };
    }
    return { data: parsed };
  } catch {
    return { error: 'Invalid JSON in request body' };
  }
}

function isValidDateString(value) {
  if (typeof value !== 'string') {
    return false;
  }
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRegex.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return false;
  }
  return date.toISOString().slice(0, 10) === value;
}

function validateTaskPayload(body) {
  if (typeof body.title !== 'string' || body.title.trim().length < 2) {
    return 'Field "title" is required and must be a string with at least 2 characters';
  }

  if (typeof body.subject !== 'string' || body.subject.trim().length < 2) {
    return 'Field "subject" is required and must be a string with at least 2 characters';
  }

  if (!isValidDateString(body.deadline)) {
    return 'Field "deadline" is required and must be a valid date in YYYY-MM-DD format';
  }

  if (typeof body.priority !== 'string' || !ALLOWED_PRIORITIES.includes(body.priority)) {
    return `Field "priority" is required and must be one of: ${ALLOWED_PRIORITIES.join(', ')}`;
  }

  if (body.done !== undefined && typeof body.done !== 'boolean') {
    return 'Field "done" must be a boolean (true or false)';
  }

  return null;
}

export async function handleRequest(req, res) {
  const method = req.method || 'GET';
  const parsedUrl = new URL(req.url || '/', 'http://localhost');
  const pathname = parsedUrl.pathname;

  if (pathname === '/') {
    if (method !== 'GET') {
      sendJson(res, 405, { error: `Method ${method} not allowed` }, { Allow: 'GET' });
      return;
    }
    await serveStaticFile(res, 'index.html');
    return;
  }

  if (pathname === '/style.css' || pathname === '/app.js') {
    if (method !== 'GET') {
      sendJson(res, 405, { error: `Method ${method} not allowed` }, { Allow: 'GET' });
      return;
    }
    await serveStaticFile(res, pathname.slice(1));
    return;
  }

  if (pathname === '/api/tasks') {
    if (method === 'GET') {
      const priorityParam = parsedUrl.searchParams.get('priority');

      if (priorityParam !== null) {
        if (!ALLOWED_PRIORITIES.includes(priorityParam)) {
          sendJson(res, 400, {
            error: `Invalid priority filter "${priorityParam}". Allowed values: ${ALLOWED_PRIORITIES.join(', ')}`,
          });
          return;
        }
        const filteredTasks = await getAll({ priority: priorityParam });
        sendJson(res, 200, filteredTasks);
        return;
      }

      const allTasks = await getAll();
      sendJson(res, 200, allTasks);
      return;
    }

    if (method === 'POST') {
      const { data: body, error: bodyError } = await readJsonBody(req);
      if (bodyError) {
        sendJson(res, 400, { error: bodyError });
        return;
      }

      const validationError = validateTaskPayload(body);
      if (validationError) {
        sendJson(res, 400, { error: validationError });
        return;
      }

      const normalizedTask = {
        title: body.title.trim(),
        subject: body.subject.trim(),
        deadline: body.deadline,
        priority: body.priority,
        done: body.done ?? false,
      };

      const createdTask = await create(normalizedTask);
      sendJson(res, 201, createdTask);
      return;
    }

    sendJson(res, 405, { error: `Method ${method} not allowed on /api/tasks` }, { Allow: 'GET, POST' });
    return;
  }

  const taskByIdMatch = pathname.match(/^\/api\/tasks\/([^/]+)$/);
  if (taskByIdMatch) {
    if (method === 'GET') {
      const id = decodeURIComponent(taskByIdMatch[1]);
      const task = await getById(id);

      if (!task) {
        sendJson(res, 404, { error: `Task with id "${id}" not found` });
        return;
      }

      sendJson(res, 200, task);
      return;
    }

    sendJson(
      res,
      405,
      { error: `Method ${method} not allowed on /api/tasks/:id` },
      { Allow: 'GET' }
    );
    return;
  }

  if (pathname.startsWith('/api')) {
    sendJson(res, 404, { error: `Route "${pathname}" not found` });
    return;
  }

  sendHtml(
    res,
    404,
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>404 Not Found</title></head><body><h1>404 Not Found</h1><p>The requested page does not exist.</p></body></html>'
  );
}
