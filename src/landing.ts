export const landingHtml = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>AgencyOps API — Md. Shohrab Hossain · INFINISOFT TECHNOLOGY</title>
<style>
*{box-sizing:border-box}body{margin:0;font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#0b1220;color:#e8edf7}
.wrap{max-width:980px;margin:0 auto;padding:56px 24px 72px}
.badge{display:inline-block;padding:6px 12px;border:1px solid #2b3a5c;border-radius:999px;font-size:13px;color:#9fb4d8}
h1{font-size:52px;line-height:1.05;margin:22px 0 14px;letter-spacing:-.02em}
h1 span{background:linear-gradient(90deg,#ec4899,#a855f7);-webkit-background-clip:text;background-clip:text;color:transparent}
p.lead{font-size:19px;line-height:1.6;color:#b9c6de;max-width:720px}
.cta{display:flex;gap:14px;flex-wrap:wrap;margin:30px 0 44px}
a.btn{padding:13px 22px;border-radius:12px;text-decoration:none;font-weight:600}
a.primary{background:linear-gradient(90deg,#ec4899,#a855f7);color:#fff}
a.ghost{border:1px solid #2b3a5c;color:#e8edf7}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px}
.card{background:#101a2e;border:1px solid #1e2c47;border-radius:16px;padding:22px}
.card h3{margin:0 0 8px;font-size:17px}.card p{margin:0;color:#9fb4d8;line-height:1.55;font-size:15px}
code{background:#0e1830;border:1px solid #1e2c47;padding:2px 7px;border-radius:6px;font-size:13.5px}
pre{background:#0e1830;border:1px solid #1e2c47;border-radius:14px;padding:18px;overflow:auto;font-size:13.5px;line-height:1.6}
footer{margin-top:52px;padding-top:22px;border-top:1px solid #1e2c47;color:#7d90b4;font-size:14px;line-height:1.7}
footer a{color:#c4b5fd;text-decoration:none}
</style></head><body><div class="wrap">
<span class="badge">Node.js · Express · TypeScript · MongoDB (Mongoose) · JWT · RBAC</span>
<h1>AgencyOps <span>API</span></h1>
<p class="lead">A production-shaped backend for a digital agency: clients, projects and tasks behind JWT authentication with refresh tokens, role-based access for admin / manager / member / client, validated REST endpoints, and full OpenAPI documentation.</p>
<div class="cta">
<a class="btn primary" href="/api/docs">Open Swagger docs</a>
<a class="btn ghost" href="/api/health">Health check</a>
<a class="btn ghost" href="https://github.com/engsiam/agencyops-api">GitHub repository</a>
</div>
<div class="grid">
<div class="card"><h3>Auth &amp; RBAC</h3><p>bcrypt password hashing, 15-minute access JWT + 7-day refresh token. Clients only ever see their own projects and tasks.</p></div>
<div class="card"><h3>Clean REST design</h3><p>Pagination, search, filtering and sorting on every list endpoint. One uniform response envelope and error format everywhere.</p></div>
<div class="card"><h3>Validation &amp; security</h3><p>zod schemas on every write, helmet headers, CORS, rate limiting, and no stack traces or password hashes in responses.</p></div>
<div class="card"><h3>MongoDB ready</h3><p>Mongoose models for every entity. Set <code>MONGODB_URI</code> and it persists to MongoDB; the live demo runs a seeded in-memory store so it works with zero setup.</p></div>
<div class="card"><h3>Tested</h3><p>Jest + supertest suite covering auth, RBAC boundaries, CRUD, validation and pagination — run <code>npm test</code>.</p></div>
<div class="card"><h3>Docker</h3><p><code>docker compose up</code> starts the API with MongoDB, exactly like a production deployment.</p></div>
</div>
<h2 style="margin:44px 0 12px">Try it in 30 seconds</h2>
<pre>curl -X POST /api/auth/login -H "Content-Type: application/json" \\
  -d '{"email":"admin@agencyops.dev","password":"Admin@123"}'

curl /api/projects -H "Authorization: Bearer &lt;accessToken&gt;"</pre>
<p style="color:#9fb4d8">Demo accounts — admin@agencyops.dev / Admin@123 · manager@agencyops.dev / Manager@123 · member@agencyops.dev / Member@123 · client@agencyops.dev / Client@123</p>
<footer>
Built by <strong style="color:#e8edf7">Md. Shohrab Hossain</strong> · INFINISOFT TECHNOLOGY · <a href="https://infinisoftech.com">infinisoftech.com</a> · <a href="https://www.linkedin.com/in/md-shohrab-hossain-dev">LinkedIn</a> · <a href="https://github.com/engsiam">GitHub</a><br>
AgencyOps API v1.0.0 · © 2026 Md. Shohrab Hossain
</footer>
</div></body></html>`;
