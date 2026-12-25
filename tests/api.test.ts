import request from 'supertest';
import app from '../src/app';
import { freshMemoryStore } from '../src/store';

let admin = '', manager = '', member = '', client = '', refresh = '';
let memberId = '';

const login = async (email: string, password: string) => {
  const r = await request(app).post('/api/auth/login').send({ email, password });
  expect(r.status).toBe(200);
  return r.body.data;
};

beforeAll(async () => {
  await freshMemoryStore();
  const a = await login('admin@agencyops.dev', 'Admin@123');
  admin = a.accessToken; refresh = a.refreshToken;
  manager = (await login('manager@agencyops.dev', 'Manager@123')).accessToken;
  const m = await login('member@agencyops.dev', 'Member@123');
  member = m.accessToken; memberId = m.user.id;
  client = (await login('client@agencyops.dev', 'Client@123')).accessToken;
});

const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

describe('health & docs', () => {
  it('health is ok and reports data layer', async () => {
    const r = await request(app).get('/api/health');
    expect(r.status).toBe(200);
    expect(r.body.data.status).toBe('ok');
    expect(r.body.data.dataLayer).toBe('in-memory');
  });
  it('landing page serves INFINISOFT branding', async () => {
    const r = await request(app).get('/');
    expect(r.status).toBe(200);
    expect(r.text).toContain('INFINISOFT TECHNOLOGY');
    expect(r.text).toContain('AgencyOps');
  });
  it('openapi document is served', async () => {
    const r = await request(app).get('/api/openapi.json');
    expect(r.status).toBe(200);
    expect(r.body.info.title).toBe('AgencyOps API');
  });
});

describe('auth', () => {
  it('rejects wrong password', async () => {
    const r = await request(app).post('/api/auth/login')
      .send({ email: 'admin@agencyops.dev', password: 'wrong' });
    expect(r.status).toBe(401);
  });
  it('rejects missing token', async () => {
    expect((await request(app).get('/api/projects')).status).toBe(401);
  });
  it('refresh issues a new access token', async () => {
    const r = await request(app).post('/api/auth/refresh').send({ refreshToken: refresh });
    expect(r.status).toBe(200);
    expect(r.body.data.accessToken).toBeTruthy();
  });
  it('me never leaks password hash', async () => {
    const r = await request(app).get('/api/auth/me').set(auth(admin));
    expect(r.status).toBe(200);
    expect(r.body.data.passwordHash).toBeUndefined();
    expect(r.body.data.role).toBe('admin');
  });
});

describe('clients CRUD + validation', () => {
  let id = '';
  it('manager creates a client', async () => {
    const r = await request(app).post('/api/clients').set(auth(manager))
      .send({ name: 'New Client', company: 'New Co', email: 'new@co.example', status: 'lead' });
    expect(r.status).toBe(201);
    id = r.body.data.id;
  });
  it('invalid email is 422', async () => {
    const r = await request(app).post('/api/clients').set(auth(manager))
      .send({ name: 'Bad', email: 'not-an-email' });
    expect(r.status).toBe(422);
  });
  it('member cannot create clients', async () => {
    const r = await request(app).post('/api/clients').set(auth(member))
      .send({ name: 'Nope', email: 'nope@co.example' });
    expect(r.status).toBe(403);
  });
  it('search + pagination work', async () => {
    const r = await request(app).get('/api/clients?search=rahman&page=1&limit=1').set(auth(admin));
    expect(r.status).toBe(200);
    expect(r.body.data.pagination.total).toBeGreaterThanOrEqual(1);
    expect(r.body.data.items.length).toBe(1);
  });
  it('manager updates, admin deletes', async () => {
    const u = await request(app).patch(`/api/clients/${id}`).set(auth(manager))
      .send({ status: 'active' });
    expect(u.body.data.status).toBe('active');
    expect((await request(app).delete(`/api/clients/${id}`).set(auth(manager))).status).toBe(403);
    expect((await request(app).delete(`/api/clients/${id}`).set(auth(admin))).status).toBe(200);
  });
});

describe('projects & client scoping', () => {
  it('client sees only own projects', async () => {
    const r = await request(app).get('/api/projects').set(auth(client));
    expect(r.status).toBe(200);
    expect(r.body.data.items.length).toBe(1);
    expect(r.body.data.items[0].title).toContain('E-commerce');
  });
  it('client cannot read another client project (404, not leak)', async () => {
    const all = await request(app).get('/api/projects').set(auth(admin));
    const other = all.body.data.items.find((p: any) => p.title.includes('Fleet'));
    const r = await request(app).get(`/api/projects/${other.id}`).set(auth(client));
    expect(r.status).toBe(404);
  });
  it('project with unknown clientId is 422', async () => {
    const r = await request(app).post('/api/projects').set(auth(manager))
      .send({ title: 'Ghost project', clientId: 'does-not-exist' });
    expect(r.status).toBe(422);
  });
  it('filter by status', async () => {
    const r = await request(app).get('/api/projects?status=discovery').set(auth(admin));
    expect(r.body.data.items.every((p: any) => p.status === 'discovery')).toBe(true);
  });
});

describe('tasks & member rules', () => {
  it('member can move own task status', async () => {
    const list = await request(app).get(`/api/tasks?assigneeId=${memberId}`).set(auth(member));
    const task = list.body.data.items[0];
    const r = await request(app).patch(`/api/tasks/${task.id}`).set(auth(member))
      .send({ status: 'review' });
    expect(r.status).toBe(200);
    expect(r.body.data.status).toBe('review');
  });
  it('member cannot edit other fields or others tasks', async () => {
    const list = await request(app).get('/api/tasks').set(auth(admin));
    const others = list.body.data.items.find((t: any) => t.assigneeId !== memberId);
    const r1 = await request(app).patch(`/api/tasks/${others.id}`).set(auth(member))
      .send({ status: 'done' });
    expect(r1.status).toBe(403);
    const mine = list.body.data.items.find((t: any) => t.assigneeId === memberId);
    const r2 = await request(app).patch(`/api/tasks/${mine.id}`).set(auth(member))
      .send({ priority: 'low' });
    expect(r2.status).toBe(403);
  });
  it('task with unknown projectId is 422', async () => {
    const r = await request(app).post('/api/tasks').set(auth(manager))
      .send({ title: 'Ghost task', projectId: 'nope' });
    expect(r.status).toBe(422);
  });
});

describe('dashboard & users', () => {
  it('stats aggregate by status', async () => {
    const r = await request(app).get('/api/dashboard/stats').set(auth(admin));
    expect(r.status).toBe(200);
    expect(r.body.data.projects.total).toBe(2);
    expect(r.body.data.tasks.total).toBe(3);
  });
  it('users list is admin-only', async () => {
    expect((await request(app).get('/api/users').set(auth(manager))).status).toBe(403);
    const r = await request(app).get('/api/users').set(auth(admin));
    expect(r.status).toBe(200);
    expect(r.body.data.items[0].passwordHash).toBeUndefined();
  });
  it('unknown route is a clean 404 envelope', async () => {
    const r = await request(app).get('/api/nope').set(auth(admin));
    expect(r.status).toBe(404);
    expect(r.body.success).toBe(false);
  });
});
