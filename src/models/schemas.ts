import mongoose, { Schema } from 'mongoose';

/**
 * Mongoose models — the production persistence layer.
 * When MONGODB_URI is set the API stores every entity through these models.
 * The public live demo runs without a database account, so it falls back to
 * a seeded in-memory store behind the same repository interface (see store.ts).
 * The document shape is identical in both modes.
 */
const base = {
  id: { type: String, required: true, unique: true, index: true },
  createdAt: { type: String, required: true },
  updatedAt: { type: String, required: true },
};

export const UserModel =
  mongoose.models.User ||
  mongoose.model(
    'User',
    new Schema({
      ...base,
      name: { type: String, required: true },
      email: { type: String, required: true, unique: true, lowercase: true },
      passwordHash: { type: String, required: true },
      role: { type: String, enum: ['admin', 'manager', 'member', 'client'], required: true },
      clientId: { type: String, default: null },
    }),
  );

export const ClientModel =
  mongoose.models.Client ||
  mongoose.model(
    'Client',
    new Schema({
      ...base,
      name: { type: String, required: true },
      company: String,
      email: { type: String, required: true },
      phone: String,
      status: { type: String, enum: ['lead', 'active', 'paused', 'archived'], default: 'lead' },
    }),
  );

export const ProjectModel =
  mongoose.models.Project ||
  mongoose.model(
    'Project',
    new Schema({
      ...base,
      title: { type: String, required: true },
      clientId: { type: String, required: true, index: true },
      description: String,
      status: {
        type: String,
        enum: ['discovery', 'in-progress', 'review', 'delivered', 'maintenance'],
        default: 'discovery',
      },
      budget: Number,
      deadline: String,
    }),
  );

export const TaskModel =
  mongoose.models.Task ||
  mongoose.model(
    'Task',
    new Schema({
      ...base,
      title: { type: String, required: true },
      projectId: { type: String, required: true, index: true },
      assigneeId: { type: String, default: null },
      status: { type: String, enum: ['todo', 'in-progress', 'review', 'done'], default: 'todo' },
      priority: { type: String, enum: ['low', 'medium', 'high', 'urgent'], default: 'medium' },
      dueDate: String,
    }),
  );

export const models: Record<string, mongoose.Model<any>> = {
  users: UserModel,
  clients: ClientModel,
  projects: ProjectModel,
  tasks: TaskModel,
};
