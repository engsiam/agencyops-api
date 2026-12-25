import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { randomUUID } from 'crypto';
import { models } from './models/schemas';

export type Role = 'admin' | 'manager' | 'member' | 'client';
export type Collection = 'users' | 'clients' | 'projects' | 'tasks';
export type Doc = Record<string, any>;

export interface Store {
  mode: 'mongodb' | 'in-memory';
  list(c: Collection): Promise<Doc[]>;
  get(c: Collection, id: string): Promise<Doc | null>;
  find(c: Collection, pred: (d: Doc) => boolean): Promise<Doc | null>;
  create(c: Collection, data: Doc): Promise<Doc>;
  update(c: Collection, id: string, patch: Doc): Promise<Doc | null>;
  remove(c: Collection, id: string): Promise<boolean>;
}

const now = () => new Date().toISOString();

class MemoryStore implements Store {
  mode = 'in-memory' as const;
  private data: Record<Collection, Map<string, Doc>> = {
    users: new Map(), clients: new Map(), projects: new Map(), tasks: new Map(),
  };
  async list(c: Collection) { return [...this.data[c].values()]; }
  async get(c: Collection, id: string) { return this.data[c].get(id) ?? null; }
  async find(c: Collection, pred: (d: Doc) => boolean) {
    return (await this.list(c)).find(pred) ?? null;
  }
  async create(c: Collection, data: Doc) {
    const doc = { id: randomUUID(), ...data, createdAt: now(), updatedAt: now() };
    this.data[c].set(doc.id, doc);
    return doc;
  }
  async update(c: Collection, id: string, patch: Doc) {
    const cur = this.data[c].get(id);
    if (!cur) return null;
    const doc = { ...cur, ...patch, id, updatedAt: now() };
    this.data[c].set(id, doc);
    return doc;
  }
  async remove(c: Collection, id: string) { return this.data[c].delete(id); }
}

class MongoStore implements Store {
  mode = 'mongodb' as const;
  private clean = (d: any): Doc | null => {
    if (!d) return null;
    const { _id, __v, ...rest } = d.toObject ? d.toObject() : d;
    return rest;
  };
  async list(c: Collection) { return (await models[c].find().lean()).map((d: any) => this.clean(d)!); }
  async get(c: Collection, id: string) { return this.clean(await models[c].findOne({ id })); }
  async find(c: Collection, pred: (d: Doc) => boolean) {
    return (await this.list(c)).find(pred) ?? null;
  }
  async create(c: Collection, data: Doc) {
    const doc = { id: randomUUID(), ...data, createdAt: now(), updatedAt: now() };
    await models[c].create(doc);
    return doc;
  }
  async update(c: Collection, id: string, patch: Doc) {
    return this.clean(
      await models[c].findOneAndUpdate({ id }, { ...patch, updatedAt: now() }, { new: true }),
    );
  }
  async remove(c: Collection, id: string) {
    const r = await models[c].deleteOne({ id });
    return r.deletedCount > 0;
  }
}

let store: Store | null = null;

export async function getStore(): Promise<Store> {
  if (store) return store;
  const uri = process.env.MONGODB_URI;
  if (uri) {
    await mongoose.connect(uri);
    store = new MongoStore();
  } else {
    store = new MemoryStore();
  }
  await seed(store);
  return store;
}

/** Test helper: fresh seeded in-memory store. */
export async function freshMemoryStore(): Promise<Store> {
  const s = new MemoryStore();
  await seed(s);
  store = s;
  return s;
}

async function seed(s: Store) {
  if ((await s.list('users')).length > 0) return;
  const hash = (pw: string) => bcrypt.hashSync(pw, 10);
  const admin = await s.create('users', {
    name: 'Demo Admin', email: 'admin@agencyops.dev', passwordHash: hash('Admin@123'),
    role: 'admin', clientId: null,
  });
  const manager = await s.create('users', {
    name: 'Demo Manager', email: 'manager@agencyops.dev', passwordHash: hash('Manager@123'),
    role: 'manager', clientId: null,
  });
  const member = await s.create('users', {
    name: 'Demo Member', email: 'member@agencyops.dev', passwordHash: hash('Member@123'),
    role: 'member', clientId: null,
  });
  const c1 = await s.create('clients', {
    name: 'Ayesha Rahman', company: 'Rahman Retail', email: 'ayesha@rahmanretail.example',
    phone: '+8801700000001', status: 'active',
  });
  const c2 = await s.create('clients', {
    name: 'Tanvir Hasan', company: 'Hasan Logistics', email: 'tanvir@hasanlogistics.example',
    phone: '+8801700000002', status: 'lead',
  });
  await s.create('users', {
    name: 'Ayesha Rahman', email: 'client@agencyops.dev', passwordHash: hash('Client@123'),
    role: 'client', clientId: c1.id,
  });
  const p1 = await s.create('projects', {
    title: 'E-commerce storefront rebuild', clientId: c1.id,
    description: 'Next.js storefront with online payment and order tracking.',
    status: 'in-progress', budget: 4500, deadline: '2027-02-15',
  });
  await s.create('projects', {
    title: 'Fleet tracking dashboard', clientId: c2.id,
    description: 'Live vehicle map, trip history and driver reports.',
    status: 'discovery', budget: 6000, deadline: '2027-03-01',
  });
  await s.create('tasks', {
    title: 'Design checkout flow', projectId: p1.id, assigneeId: member.id,
    status: 'in-progress', priority: 'high', dueDate: '2027-01-10',
  });
  await s.create('tasks', {
    title: 'Set up payment gateway sandbox', projectId: p1.id, assigneeId: manager.id,
    status: 'todo', priority: 'urgent', dueDate: '2027-01-12',
  });
  await s.create('tasks', {
    title: 'Product catalogue import', projectId: p1.id, assigneeId: member.id,
    status: 'done', priority: 'medium', dueDate: '2027-01-05',
  });
  void admin;
}
