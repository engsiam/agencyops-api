const ok = (desc: string) => ({ description: desc });
const path = (summary: string, extra: any = {}) => ({ summary, security: [{ bearerAuth: [] }], responses: { 200: ok('OK'), 401: ok('Unauthorized'), 403: ok('Forbidden'), 404: ok('Not found') }, ...extra });

export const openapi = {
  openapi: '3.0.3',
  info: {
    title: 'AgencyOps API',
    version: '1.0.0',
    description:
      'Agency client, project & task management backend. Node.js + Express + TypeScript + MongoDB (Mongoose). ' +
      'Demo accounts: admin@agencyops.dev / Admin@123 · manager@agencyops.dev / Manager@123 · member@agencyops.dev / Member@123 · client@agencyops.dev / Client@123. ' +
      'Built by Md. Shohrab Hossain, INFINISOFT TECHNOLOGY.',
  },
  servers: [{ url: '/' }],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
  },
  paths: {
    '/api/health': { get: { summary: 'Health check', responses: { 200: ok('OK') } } },
    '/api/auth/login': {
      post: {
        summary: 'Login — returns access + refresh JWT',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['email', 'password'], properties: { email: { type: 'string', example: 'admin@agencyops.dev' }, password: { type: 'string', example: 'Admin@123' } } } } } },
        responses: { 200: ok('Tokens'), 401: ok('Invalid credentials') },
      },
    },
    '/api/auth/refresh': { post: { summary: 'Refresh access token', responses: { 200: ok('Tokens'), 401: ok('Invalid refresh token') } } },
    '/api/auth/me': { get: path('Current user') },
    '/api/dashboard/stats': { get: path('Dashboard counts by status') },
    '/api/clients': {
      get: path('List clients (pagination, search, filter, sort)'),
      post: path('Create client (admin/manager)'),
    },
    '/api/clients/{id}': {
      get: path('Get client'), patch: path('Update client (admin/manager)'), delete: path('Delete client (admin)'),
    },
    '/api/projects': {
      get: path('List projects (client role sees only own)'),
      post: path('Create project (admin/manager)'),
    },
    '/api/projects/{id}': {
      get: path('Get project'), patch: path('Update project (admin/manager)'), delete: path('Delete project (admin)'),
    },
    '/api/tasks': {
      get: path('List tasks (filter by project/status/assignee)'),
      post: path('Create task (admin/manager)'),
    },
    '/api/tasks/{id}': {
      get: path('Get task'),
      patch: path('Update task (admin/manager, or member updating own task status)'),
      delete: path('Delete task (admin/manager)'),
    },
    '/api/users': { get: path('List users (admin only)') },
  },
};
