import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { Collection, Doc, getStore } from './store';
import { refreshSecret, requireAuth, requireRole, signTokens } from './middleware/auth';
import { openapi } from './openapi';
import { landingHtml } from './landing';

const app = express();
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, max: 600 }));

const ok = (res: Response, data: any, status = 200) =>
  res.status(status).json({ success: true, data });
const fail = (res: Response, status: number, error: string) =>
  res.status(status).json({ success: false, error });

const wrap =
  (fn: (req: Request, res: Response) => Promise<any>) =>
  (req: Request, res: Response, next: NextFunction) =>
    fn(req, res).catch(next);

function parse<T>(schema: z.ZodSchema<T>, body: any, res: Response): T | null {
  const r = schema.safeParse(body);
  if (!r.success) {
    fail(res, 422, r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
    return null;
  }
  return r.data;
}

function paginate(req: Request, items: Doc[], searchFields: string[]) {
  const q = String(req.query.search || '').toLowerCase();
  let out = items;
  if (q) {
    out = out.filter((d) =>
      searchFields.some((f) => String(d[f] ?? '').toLowerCase().includes(q)),
    );
  }
  for (const key of ['status', 'priority', 'clientId', 'projectId', 'assigneeId', 'role']) {
    if (req.query[key]) out = out.filter((d) => String(d[key]) === String(req.query[key]));
  }
  const sort = String(req.query.sort || 'createdAt');
  const dir = sort.startsWith('-') ? -1 : 1;
  const field = sort.replace(/^-/, '');
  out = [...out].sort((a, b) => (String(a[field] ?? '') < String(b[field] ?? '') ? -1 : 1) * dir);
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const total = out.length;
  return {
    items: out.slice((page - 1) * limit, page * limit),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

const publicUser = (u: Doc) => {
  const { passwordHash, ...rest } = u;
  return rest;
};

app.get('/', (_req, res) => res.type('html').send(landingHtml));
// Swagger UI from CDN: swagger-ui-express static assets are not bundled
// into the Vercel serverless function, which left /api/docs blank in prod.
const swaggerHtml = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>AgencyOps API — Swagger Docs</title>
<link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5.17.14/swagger-ui.css">
<style>body{margin:0;background:#fafafa}.topbar{display:none}</style></head>
<body><div id="swagger-ui"></div>
<script src="https://unpkg.com/swagger-ui-dist@5.17.14/swagger-ui-bundle.js"></script>
<script src="https://unpkg.com/swagger-ui-dist@5.17.14/swagger-ui-standalone-preset.js"></script>
<script>window.onload=()=>{window.ui=SwaggerUIBundle({url:'/api/openapi.json',dom_id:'#swagger-ui',deepLinking:true,presets:[SwaggerUIBundle.presets.apis,SwaggerUIStandalonePreset],layout:'StandaloneLayout',persistAuthorization:true});};</script>
</body></html>`;
app.get(['/api/docs', '/api/docs/'], (_req, res) => res.type('html').send(swaggerHtml));
app.get('/api/openapi.json', (_req, res) => res.json(openapi));

app.get('/api/health', wrap(async (_req, res) => {
  const store = await getStore();
  return ok(res, { status: 'ok', service: 'agencyops-api', version: '1.0.0', dataLayer: store.mode, timestamp: new Date().toISOString() });
}));

/* ---------------- Auth ---------------- */
const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });

app.post('/api/auth/login', wrap(async (req, res) => {
  const body = parse(loginSchema, req.body, res);
  if (!body) return;
  const store = await getStore();
  const user = await store.find('users', (u) => u.email === body.email.toLowerCase());
  if (!user || !bcrypt.compareSync(body.password, user.passwordHash)) {
    return fail(res, 401, 'Invalid email or password');
  }
  const tokens = signTokens({ id: user.id, email: user.email, role: user.role, clientId: user.clientId ?? null });
  return ok(res, { ...tokens, user: publicUser(user) });
}));

app.post('/api/auth/refresh', wrap(async (req, res) => {
  const token = String(req.body?.refreshToken || '');
  if (!token) return fail(res, 401, 'Missing refresh token');
  try {
    const p = jwt.verify(token, refreshSecret()) as any;
    return ok(res, signTokens({ id: p.sub, email: p.email, role: p.role, clientId: p.clientId ?? null }));
  } catch {
    return fail(res, 401, 'Invalid or expired refresh token');
  }
}));

app.get('/api/auth/me', requireAuth, wrap(async (req, res) => {
  const store = await getStore();
  const user = await store.get('users', req.user!.id);
  if (!user) return fail(res, 404, 'User not found');
  return ok(res, publicUser(user));
}));

app.get('/api/users', requireAuth, requireRole('admin'), wrap(async (req, res) => {
  const store = await getStore();
  const users = (await store.list('users')).map(publicUser);
  return ok(res, paginate(req, users, ['name', 'email']));
}));

app.get('/api/dashboard/stats', requireAuth, wrap(async (req, res) => {
  const store = await getStore();
  let [clients, projects, tasks] = await Promise.all([
    store.list('clients'), store.list('projects'), store.list('tasks'),
  ]);
  if (req.user!.role === 'client') {
    clients = clients.filter((c) => c.id === req.user!.clientId);
    projects = projects.filter((p) => p.clientId === req.user!.clientId);
    const ids = new Set(projects.map((p) => p.id));
    tasks = tasks.filter((t) => ids.has(t.projectId));
  }
  const byStatus = (items: Doc[]) =>
    items.reduce((acc: Record<string, number>, d) => ((acc[d.status] = (acc[d.status] || 0) + 1), acc), {});
  return ok(res, {
    clients: { total: clients.length, byStatus: byStatus(clients) },
    projects: { total: projects.length, byStatus: byStatus(projects) },
    tasks: { total: tasks.length, byStatus: byStatus(tasks) },
  });
}));

/* ---------------- Generic CRUD with RBAC scoping ---------------- */
interface CrudConfig {
  collection: Collection;
  searchFields: string[];
  createSchema: z.ZodSchema<any>;
  updateSchema: z.ZodSchema<any>;
  /** Return false to hide the document from this user (404). */
  visible?: (req: Request, doc: Doc, store: any) => Promise<boolean>;
  scopeList?: (req: Request, items: Doc[], store: any) => Promise<Doc[]>;
  beforeCreate?: (req: Request, data: Doc, store: any, res: Response) => Promise<Doc | null>;
  memberCanUpdateOwn?: (req: Request, doc: Doc, patch: Doc) => boolean;
}

function crud(base: string, cfg: CrudConfig) {
  app.get(base, requireAuth, wrap(async (req, res) => {
    const store = await getStore();
    let items = await store.list(cfg.collection);
    if (cfg.scopeList) items = await cfg.scopeList(req, items, store);
    return ok(res, paginate(req, items, cfg.searchFields));
  }));

  app.get(`${base}/:id`, requireAuth, wrap(async (req, res) => {
    const store = await getStore();
    const doc = await store.get(cfg.collection, req.params.id);
    if (!doc || (cfg.visible && !(await cfg.visible(req, doc, store)))) {
      return fail(res, 404, 'Not found');
    }
    return ok(res, doc);
  }));

  app.post(base, requireAuth, requireRole('admin', 'manager'), wrap(async (req, res) => {
    const data = parse(cfg.createSchema, req.body, res);
    if (!data) return;
    const store = await getStore();
    let payload: Doc = data;
    if (cfg.beforeCreate) {
      const checked = await cfg.beforeCreate(req, payload, store, res);
      if (!checked) return;
      payload = checked;
    }
    return ok(res, await store.create(cfg.collection, payload), 201);
  }));

  app.patch(`${base}/:id`, requireAuth, wrap(async (req, res) => {
    const patch = parse(cfg.updateSchema, req.body, res);
    if (!patch) return;
    const store = await getStore();
    const doc = await store.get(cfg.collection, req.params.id);
    if (!doc || (cfg.visible && !(await cfg.visible(req, doc, store)))) {
      return fail(res, 404, 'Not found');
    }
    const role = req.user!.role;
    const allowed =
      role === 'admin' || role === 'manager' ||
      (cfg.memberCanUpdateOwn ? cfg.memberCanUpdateOwn(req, doc, patch) : false);
    if (!allowed) return fail(res, 403, 'Forbidden for your role');
    return ok(res, await store.update(cfg.collection, req.params.id, patch));
  }));

  app.delete(`${base}/:id`, requireAuth, wrap(async (req, res) => {
    const role = req.user!.role;
    const allowed = cfg.collection === 'tasks'
      ? role === 'admin' || role === 'manager'
      : role === 'admin';
    if (!allowed) return fail(res, 403, 'Forbidden for your role');
    const store = await getStore();
    const removed = await store.remove(cfg.collection, req.params.id);
    if (!removed) return fail(res, 404, 'Not found');
    return ok(res, { deleted: true, id: req.params.id });
  }));
}

const clientCreate = z.object({
  name: z.string().min(2), company: z.string().optional(),
  email: z.string().email(), phone: z.string().optional(),
  status: z.enum(['lead', 'active', 'paused', 'archived']).default('lead'),
});
crud('/api/clients', {
  collection: 'clients', searchFields: ['name', 'company', 'email'],
  createSchema: clientCreate, updateSchema: clientCreate.partial(),
  scopeList: async (req, items) =>
    req.user!.role === 'client' ? items.filter((c) => c.id === req.user!.clientId) : items,
  visible: async (req, doc) =>
    req.user!.role !== 'client' || doc.id === req.user!.clientId,
});

const projectCreate = z.object({
  title: z.string().min(3), clientId: z.string().min(1),
  description: z.string().optional(),
  status: z.enum(['discovery', 'in-progress', 'review', 'delivered', 'maintenance']).default('discovery'),
  budget: z.number().nonnegative().optional(), deadline: z.string().optional(),
});
crud('/api/projects', {
  collection: 'projects', searchFields: ['title', 'description'],
  createSchema: projectCreate, updateSchema: projectCreate.partial(),
  scopeList: async (req, items) =>
    req.user!.role === 'client' ? items.filter((p) => p.clientId === req.user!.clientId) : items,
  visible: async (req, doc) =>
    req.user!.role !== 'client' || doc.clientId === req.user!.clientId,
  beforeCreate: async (_req, data, store, res) => {
    if (!(await store.get('clients', data.clientId))) {
      fail(res, 422, 'clientId: client does not exist');
      return null;
    }
    return data;
  },
});

const taskCreate = z.object({
  title: z.string().min(3), projectId: z.string().min(1),
  assigneeId: z.string().nullable().optional(),
  status: z.enum(['todo', 'in-progress', 'review', 'done']).default('todo'),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  dueDate: z.string().optional(),
});
const taskVisible = async (req: Request, doc: Doc, store: any) => {
  if (req.user!.role !== 'client') return true;
  const project = await store.get('projects', doc.projectId);
  return !!project && project.clientId === req.user!.clientId;
};
crud('/api/tasks', {
  collection: 'tasks', searchFields: ['title'],
  createSchema: taskCreate, updateSchema: taskCreate.partial(),
  scopeList: async (req, items, store) => {
    if (req.user!.role !== 'client') return items;
    const mine = new Set(
      (await store.list('projects'))
        .filter((p: Doc) => p.clientId === req.user!.clientId)
        .map((p: Doc) => p.id),
    );
    return items.filter((t) => mine.has(t.projectId));
  },
  visible: taskVisible,
  beforeCreate: async (_req, data, store, res) => {
    if (!(await store.get('projects', data.projectId))) {
      fail(res, 422, 'projectId: project does not exist');
      return null;
    }
    return data;
  },
  // A member may move only their own task, and only its status.
  memberCanUpdateOwn: (req, doc, patch) =>
    req.user!.role === 'member' &&
    doc.assigneeId === req.user!.id &&
    Object.keys(patch).every((k) => k === 'status'),
});

app.use((_req, res) => fail(res, 404, 'Route not found'));
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  return fail(res, 500, 'Internal server error');
});

export default app;
