import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createToken, hashPassword, verifyPassword, verifyToken } from './auth.js';
import {
  addActivity,
  createComment,
  createLead as insertLead,
  createUser,
  createWebhook,
  createWebhookLog,
  deleteWebhook,
  findLeadById,
  findLeads as queryLeads,
  findUserByEmail,
  findUserById,
  findWebhookById,
  getDashboard,
  getLeadDetails,
  getLogs,
  listActiveWebhooks,
  listWebhooks,
  updateLead,
  updateWebhook,
} from './storage.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, '..', 'public');

const statusLabels = {
  new: 'Новый',
  in_progress: 'В работе',
  qualified: 'Квалифицирован',
  won: 'Сделка',
  lost: 'Отказ',
};

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

class ApiError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function createServer() {
  return http.createServer(async (req, res) => {
    try {
      if (req.url?.startsWith('/api/')) {
        await handleApi(req, res);
        return;
      }

      await serveStatic(req, res);
    } catch (error) {
      const statusCode = error.statusCode || 500;

      if (statusCode === 500) {
        console.error(error);
      }

      sendJson(res, statusCode, { message: statusCode === 500 ? 'Server error' : error.message });
    }
  });
}

async function handleApi(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const user = await getUserFromRequest(req);

  if (req.method === 'POST' && url.pathname === '/api/auth/register') {
    const body = await readBody(req);
    const email = String(body.email || '').trim().toLowerCase();

    if (!String(body.name || '').trim() || !email || !body.password) {
      sendJson(res, 400, { message: 'Name, email and password are required' });
      return;
    }

    if (!isValidEmail(email)) {
      sendJson(res, 400, { message: 'Valid email is required' });
      return;
    }

    if (String(body.password).length < 6) {
      sendJson(res, 400, { message: 'Password must contain at least 6 characters' });
      return;
    }

    if (await findUserByEmail(email)) {
      sendJson(res, 409, { message: 'User with this email already exists' });
      return;
    }

    const newUser = await createUser({
      name: String(body.name).trim(),
      email,
      passwordHash: hashPassword(body.password),
    });

    sendJson(res, 201, { token: createToken(newUser), user: publicUser(newUser) });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/auth/login') {
    const body = await readBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    const foundUser = await findUserByEmail(email);

    if (!foundUser || !verifyPassword(body.password || '', foundUser.passwordHash)) {
      sendJson(res, 401, { message: 'Invalid email or password' });
      return;
    }

    sendJson(res, 200, { token: createToken(foundUser), user: publicUser(foundUser) });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/public/leads') {
    const body = await readBody(req);
    const validationError = validateLeadBody(body);

    if (validationError) {
      sendJson(res, 400, { message: validationError });
      return;
    }

    const lead = await insertLead(
      buildLeadInput(body, 'landing'),
      'Лид создан из публичной формы',
      sanitizeIncomingPayload(body),
    );

    await sendWebhookNotifications(lead);
    sendJson(res, 201, { lead });
    return;
  }

  if (!user) {
    sendJson(res, 401, { message: 'Authorization required' });
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/me') {
    sendJson(res, 200, { user: publicUser(user) });
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/dashboard') {
    sendJson(res, 200, await buildDashboard());
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/leads') {
    sendJson(res, 200, { leads: await findLeads(url.searchParams) });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/leads') {
    const body = await readBody(req);
    const validationError = validateLeadBody(body);

    if (validationError) {
      sendJson(res, 400, { message: validationError });
      return;
    }

    const lead = await insertLead(buildLeadInput(body, body.source || 'manual'), 'Лид создан менеджером');

    await sendWebhookNotifications(lead);
    sendJson(res, 201, { lead });
    return;
  }

  const leadMatch = url.pathname.match(/^\/api\/leads\/([^/]+)$/);

  if (leadMatch && req.method === 'GET') {
    const details = await getLeadDetails(leadMatch[1]);
    if (!details) {
      sendJson(res, 404, { message: 'Lead not found' });
      return;
    }

    sendJson(res, 200, details);
    return;
  }

  if (leadMatch && req.method === 'PATCH') {
    const body = await readBody(req);
    const lead = await findLeadById(leadMatch[1]);

    if (!lead) {
      sendJson(res, 404, { message: 'Lead not found' });
      return;
    }

    if (body.status && !statusLabels[body.status]) {
      sendJson(res, 400, { message: 'Invalid lead status' });
      return;
    }

    const validationError = validateLeadUpdateBody(body);

    if (validationError) {
      sendJson(res, 400, { message: validationError });
      return;
    }

    const oldStatus = lead.status;
    const updatedLead = await updateLead(lead.id, pickLeadFields(body));

    if (body.status && body.status !== oldStatus) {
      await addActivity(lead.id, 'status_changed', `Статус изменен на "${statusLabels[body.status]}"`);
    }

    sendJson(res, 200, await getLeadDetails(updatedLead.id));
    return;
  }

  const commentMatch = url.pathname.match(/^\/api\/leads\/([^/]+)\/comments$/);

  if (commentMatch && req.method === 'POST') {
    const body = await readBody(req);
    const lead = await findLeadById(commentMatch[1]);

    if (!lead) {
      sendJson(res, 404, { message: 'Lead not found' });
      return;
    }

    const text = String(body.text || '').trim();

    if (!text) {
      sendJson(res, 400, { message: 'Comment text is required' });
      return;
    }

    const comment = await createComment({
      leadId: lead.id,
      userId: user.id,
      text,
    });

    sendJson(res, 201, { comment });
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/logs') {
    sendJson(res, 200, await getLogs());
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/webhooks') {
    sendJson(res, 200, {
      webhooks: await listWebhooks(),
    });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/webhooks') {
    const body = await readBody(req);
    const validationError = validateWebhookBody(body);

    if (validationError) {
      sendJson(res, 400, { message: validationError });
      return;
    }

    const webhook = await createWebhook({
      name: String(body.name).trim(),
      url: String(body.url).trim(),
      isActive: Boolean(body.isActive),
    });

    sendJson(res, 201, { webhook });
    return;
  }

  const webhookMatch = url.pathname.match(/^\/api\/webhooks\/([^/]+)$/);

  if (webhookMatch && req.method === 'PATCH') {
    const body = await readBody(req);
    const webhook = await findWebhookById(webhookMatch[1]);

    if (!webhook) {
      sendJson(res, 404, { message: 'Webhook not found' });
      return;
    }

    if (body.name !== undefined || body.url !== undefined) {
      const validationError = validateWebhookBody({ ...webhook, ...body });

      if (validationError) {
        sendJson(res, 400, { message: validationError });
        return;
      }
    }

    const changes = {};

    if (body.name !== undefined) {
      changes.name = String(body.name).trim();
    }

    if (body.url !== undefined) {
      changes.url = String(body.url).trim();
    }

    if (body.isActive !== undefined) {
      changes.isActive = Boolean(body.isActive);
    }

    sendJson(res, 200, { webhook: await updateWebhook(webhook.id, changes) });
    return;
  }

  if (webhookMatch && req.method === 'DELETE') {
    const webhook = await findWebhookById(webhookMatch[1]);

    if (!webhook) {
      sendJson(res, 404, { message: 'Webhook not found' });
      return;
    }

    await deleteWebhook(webhook.id);
    sendJson(res, 200, { ok: true });
    return;
  }

  sendJson(res, 404, { message: 'Not found' });
}

async function getUserFromRequest(req) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  const session = verifyToken(token);

  if (!session) {
    return null;
  }

  return findUserById(session.userId);
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
  };
}

function buildLeadInput(body, fallbackSource) {
  return {
    name: String(body.name || '').trim(),
    company: String(body.company || '').trim(),
    email: String(body.email || '').trim().toLowerCase(),
    phone: String(body.phone || '').trim(),
    source: String(body.source || fallbackSource).trim(),
    status: 'new',
    budget: Number(body.budget || 0),
    message: String(body.message || '').trim(),
  };
}

function sanitizeIncomingPayload(body) {
  return {
    name: String(body.name || '').trim(),
    company: String(body.company || '').trim(),
    email: String(body.email || '').trim().toLowerCase(),
    phone: String(body.phone || '').trim(),
    budget: Number(body.budget || 0),
    message: String(body.message || '').trim(),
  };
}

function validateLeadBody(body) {
  const email = String(body.email || '').trim().toLowerCase();
  const budget = Number(body.budget || 0);

  if (!String(body.name || '').trim()) {
    return 'Lead name is required';
  }

  if (!email || !isValidEmail(email)) {
    return 'Valid lead email is required';
  }

  if (!String(body.phone || '').trim()) {
    return 'Lead phone is required';
  }

  if (!Number.isFinite(budget) || budget < 0) {
    return 'Lead budget must be a positive number';
  }

  return null;
}

function validateLeadUpdateBody(body) {
  if (body.email !== undefined && !isValidEmail(String(body.email).trim().toLowerCase())) {
    return 'Valid lead email is required';
  }

  if (body.budget !== undefined) {
    const budget = Number(body.budget || 0);

    if (!Number.isFinite(budget) || budget < 0) {
      return 'Lead budget must be a positive number';
    }
  }

  return null;
}

function validateWebhookBody(body) {
  if (!String(body.name || '').trim() || !String(body.url || '').trim()) {
    return 'Name and URL are required';
  }

  try {
    const url = new URL(String(body.url).trim());

    if (!['http:', 'https:'].includes(url.protocol)) {
      return 'Webhook URL must use http or https';
    }
  } catch {
    return 'Valid webhook URL is required';
  }

  return null;
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email));
}

function pickLeadFields(body) {
  const fields = {};
  const allowedFields = ['name', 'company', 'email', 'phone', 'source', 'status', 'budget', 'message'];

  for (const field of allowedFields) {
    if (body[field] !== undefined) {
      if (field === 'budget') {
        fields[field] = Number(body[field] || 0);
      } else if (field === 'email') {
        fields[field] = String(body[field]).trim().toLowerCase();
      } else {
        fields[field] = String(body[field]).trim();
      }
    }
  }

  return fields;
}

function findLeads(searchParams) {
  const query = String(searchParams.get('search') || '').toLowerCase();
  const status = searchParams.get('status') || 'all';
  const sort = searchParams.get('sort') || 'newest';

  return queryLeads({ query, status, sort });
}

async function buildDashboard() {
  const dashboard = await getDashboard();
  const statusCounts = new Map(dashboard.groupedStatuses.map((item) => [item.status, item._count.status]));
  const byStatus = Object.keys(statusLabels).map((status) => ({
    status,
    label: statusLabels[status],
    count: statusCounts.get(status) || 0,
  }));

  return {
    totalLeads: dashboard.totalLeads,
    newLeads: dashboard.newLeads,
    wonLeads: dashboard.wonLeads,
    totalBudget: dashboard.totalBudget,
    byStatus,
    latestLeads: dashboard.latestLeads,
  };
}

async function sendWebhookNotifications(lead) {
  const activeWebhooks = await listActiveWebhooks();

  for (const webhook of activeWebhooks) {
    const log = {
      webhookId: webhook.id,
      leadId: lead.id,
      url: webhook.url,
      status: 'pending',
    };

    try {
      const response = await fetch(webhook.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: 'lead.created', lead }),
      });

      log.status = response.ok ? 'success' : 'failed';
      log.statusCode = response.status;
    } catch (error) {
      log.status = 'failed';
      log.error = error.message;
    }

    await createWebhookLog(log);
  }
}

async function readBody(req) {
  const chunks = [];

  for await (const chunk of req) {
    chunks.push(chunk);
  }

  if (!chunks.length) {
    return {};
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new ApiError(400, 'Invalid JSON body');
  }
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

async function serveStatic(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const safePath = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
  const filePath = path.join(publicDir, safePath);
  const relativePath = path.relative(publicDir, filePath);

  if (relativePath.startsWith('..') || path.isAbsolute(relativePath)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  try {
    const file = await fs.readFile(filePath);
    const extension = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': contentTypes[extension] || 'text/plain; charset=utf-8' });
    res.end(file);
  } catch {
    const fallback = await fs.readFile(path.join(publicDir, 'index.html'));
    res.writeHead(200, { 'Content-Type': contentTypes['.html'] });
    res.end(fallback);
  }
}
