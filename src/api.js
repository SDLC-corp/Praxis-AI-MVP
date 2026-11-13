// Versioned REST API (/api/v1). Identity comes from the X-Praxis-User header
// (demo SSO stand-in); writes can require an API key; per-client rate limit.
import { HttpError } from './util.js';
import { llmStatus } from './llm.js';

const route = (method, pattern, handler) => {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/\./g, '\\.').replace(/:(\w+)/g, (_, k) => (keys.push(k), '([^/]+?)')) + '/?$');
  return { method, re, keys, handler };
};

export function buildRoutes(app) {
  const r = (method, pattern, handler, { open = false } = {}) =>
    route(method, pattern, (ctx) => {
      const id = ctx.req.headers['x-praxis-user'] || ctx.query.as || 'u-marsh';
      const u = open ? null : app.user(id);
      return handler({ ...ctx, u });
    });
  const csv = (text, name) => ({ __raw: text, type: 'text/csv', filename: name });

  return [
    r('GET', '/api/v1/health', async () => ({ status: 'ok', product: 'Praxis AI MVP', version: '0.1.0', time: new Date().toISOString(), students: app.db.students.length, ai: await llmStatus() }), { open: true }),
    r('GET', '/api/v1/meta', async ({ u }) => ({ ...app.meta(u), ai: await llmStatus(), aiUsage: app.aiUsage() })),
    r('GET', '/api/v1/dashboard', ({ u }) => app.dashboard(u)),

    // Students, plans, attendance, gradebook
    r('GET', '/api/v1/students', ({ u, query }) => app.listStudents(u, query)),
    r('GET', '/api/v1/students/:id', ({ u, params }) => app.studentProfile(u, params.id)),
    r('PUT', '/api/v1/students/:id/plan', ({ u, params, body }) => app.updatePlan(u, params.id, body)),
    r('GET', '/api/v1/plans', ({ u }) => app.plansOverview(u)),
    r('GET', '/api/v1/attendance', ({ u }) => app.attendanceOverview(u)),
    r('GET', '/api/v1/attendance/:hr', ({ u, params }) => app.register(u, params.hr)),
    r('POST', '/api/v1/attendance/:hr', ({ u, params, body }) => app.takeAttendance(u, params.hr, body?.marks)),
    r('GET', '/api/v1/gradebook/:course', ({ u, params }) => app.gradebook(u, params.course)),
    r('PUT', '/api/v1/gradebook/:course/scores', ({ u, params, body }) => app.setScore(u, params.course, body.assignmentId, body.studentId, body.value)),
    r('POST', '/api/v1/gradebook/:course/assignments', ({ u, params, body }) => [201, app.addAssignment(u, params.course, body)]),

    // AI: lesson planner
    r('GET', '/api/v1/standards', ({ query }) => app.standards(query)),
    r('GET', '/api/v1/lessons', ({ u }) => app.lessonPlans(u)),
    r('POST', '/api/v1/lessons', async ({ u, body }) => [201, await app.planLesson(u, body)]),

    // AI: at-risk prediction & interventions
    r('GET', '/api/v1/risk', ({ u, query }) => app.riskBoard(u, query)),
    r('POST', '/api/v1/risk/refresh', ({ u }) => app.refreshRisk(u)),
    r('POST', '/api/v1/interventions', ({ u, body }) => [201, app.createIntervention(u, body)]),
    r('PATCH', '/api/v1/interventions/:id', ({ u, params, body }) => app.updateIntervention(u, params.id, body)),

    // AI: auto-grading
    r('GET', '/api/v1/assessments', ({ u }) => app.assessmentsFor(u)),
    r('GET', '/api/v1/assessments/:id', ({ u, params }) => app.assessment(u, params.id)),
    r('POST', '/api/v1/assessments/:id/grade', ({ u, params }) => app.regrade(u, params.id)),
    r('POST', '/api/v1/assessments/:id/approve-confident', ({ u, params }) => app.approveConfident(u, params.id)),
    r('POST', '/api/v1/assessments/:id/try', ({ u, params, body }) => app.gradeSample(u, params.id, body)),
    r('POST', '/api/v1/assessments/:id/submissions/:sid/review', ({ u, params, body }) => app.reviewSubmission(u, params.id, params.sid, body)),

    // AI: tutor
    r('POST', '/api/v1/tutor', async ({ u, body }) => app.tutorAsk(u, body)),
    r('GET', '/api/v1/tutor/logs', ({ u, query }) => app.tutorLogs(u, query)),

    // AI: ask your institution
    r('POST', '/api/v1/insights', async ({ u, body }) => app.ask(u, body?.question)),
    r('GET', '/api/v1/insights/export.csv', async ({ u, query }) => csv(await app.insightsCsv(u, query.q), 'praxis-insights.csv')),

    // Admissions
    r('GET', '/api/v1/admissions', ({ u }) => app.admissions(u)),
    r('POST', '/api/v1/admissions', ({ u, body }) => [201, app.addApplicant(u, body)]),
    r('POST', '/api/v1/admissions/:id/stage', ({ u, params, body }) => app.moveApplicant(u, params.id, body?.stage)),

    // Finance
    r('GET', '/api/v1/finance', ({ u, query }) => app.finance(u, query)),
    r('GET', '/api/v1/finance/invoices.csv', ({ u }) => csv(app.invoicesCsv(u), 'praxis-invoices.csv')),
    r('POST', '/api/v1/finance/invoices/:id/payments', ({ u, params, body }) => [201, app.recordPayment(u, params.id, body)]),
    r('POST', '/api/v1/finance/reminders', ({ u, body }) => app.sendReminders(u, body)),

    // Communications, portal, conferences
    r('GET', '/api/v1/announcements', ({ u }) => app.announcementsFor(u)),
    r('POST', '/api/v1/announcements', ({ u, body }) => [201, app.postAnnouncement(u, body)]),
    r('GET', '/api/v1/messages', ({ u, query }) => app.messagesFor(u, query)),
    r('POST', '/api/v1/messages', ({ u, body }) => [201, app.sendMessage(u, body)]),
    r('POST', '/api/v1/messages/:id/read', ({ u, params }) => app.markRead(u, params.id)),
    r('GET', '/api/v1/portal', ({ u }) => app.portal(u)),
    r('GET', '/api/v1/me/student', ({ u }) => app.studentHome(u)),
    r('GET', '/api/v1/conferences', ({ u }) => app.conferences(u)),
    r('POST', '/api/v1/conferences/:id/book', ({ u, params, body }) => app.bookSlot(u, params.id, body)),
    r('POST', '/api/v1/conferences/:id/cancel', ({ u, params }) => app.cancelSlot(u, params.id)),

    // Compliance reports
    r('GET', '/api/v1/reports/:type.html', ({ u, params, query }) => ({ __raw: app.reportHtml(u, params.type, query), type: 'text/html' })),
    r('GET', '/api/v1/reports/:type.csv', ({ u, params, query }) => csv(app.reportCsv(u, params.type, query), `praxis-${params.type}.csv`)),
    r('GET', '/api/v1/reports/:type', ({ u, params, query }) => app.report(u, params.type, query)),

    // Settings & governance
    r('GET', '/api/v1/ai/usage', () => app.aiUsage()),
    r('PATCH', '/api/v1/settings', ({ u, body }) => app.updateSettings(u, body)),
    r('GET', '/api/v1/audit', ({ u, query }) => app.auditLog(u, query)),
    r('POST', '/api/v1/admin/reset', ({ u }) => { app.require(u, 'settings.edit'); return app.reset(); }),
  ];
}

/** Token bucket per client: `limit` requests per minute. */
export function rateLimiter(limit = 600) {
  const buckets = new Map();
  return (key) => {
    const now = Date.now();
    const b = buckets.get(key) || { tokens: limit, at: now };
    b.tokens = Math.min(limit, b.tokens + ((now - b.at) / 60000) * limit);
    b.at = now;
    buckets.set(key, b);
    if (b.tokens < 1) return false;
    b.tokens -= 1;
    return true;
  };
}

export function createApiHandler(app, { apiKey = process.env.PRAXIS_API_KEY, rateLimit = 600 } = {}) {
  const routes = buildRoutes(app);
  const allow = rateLimiter(rateLimit);

  return async function handle(req, res, url) {
    const send = (status, data, type = 'application/json', filename = null) => {
      const headers = { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
      if (filename) headers['content-disposition'] = `attachment; filename="${filename}"`;
      res.writeHead(status, headers);
      res.end(type === 'application/json' ? JSON.stringify(data) : data);
    };
    if (!allow(req.socket.remoteAddress || 'local')) return send(429, { error: 'Rate limit exceeded' });
    if (apiKey && req.method !== 'GET' && req.headers['x-api-key'] !== apiKey) return send(401, { error: 'Missing or invalid X-API-Key' });

    let match = null;
    for (const rt of routes) {
      if (rt.method !== req.method) continue;
      const m = url.pathname.match(rt.re);
      if (m) { match = { rt, m }; break; }
    }
    if (!match) return send(404, { error: `No route for ${req.method} ${url.pathname}` });

    try {
      let body = {};
      if (['POST', 'PATCH', 'PUT'].includes(req.method)) {
        const chunks = [];
        let size = 0;
        for await (const c of req) {
          size += c.length;
          if (size > 1e6) throw new HttpError(413, 'Payload too large');
          chunks.push(c);
        }
        const raw = Buffer.concat(chunks).toString('utf8');
        body = raw ? JSON.parse(raw) : {};
      }
      const params = Object.fromEntries(match.rt.keys.map((k, i) => [k, decodeURIComponent(match.m[i + 1])]));
      const result = await match.rt.handler({ req, params, query: Object.fromEntries(url.searchParams), body: body || {} });
      if (result?.__raw !== undefined) return send(200, result.__raw, result.type, url.searchParams.get('download') ? result.filename : null);
      if (Array.isArray(result) && typeof result[0] === 'number' && result.length === 2) return send(result[0], result[1]);
      return send(200, result);
    } catch (e) {
      if (e instanceof SyntaxError) return send(400, { error: 'Invalid JSON body' });
      if (!e.status) console.error(e);
      return send(e.status || 500, { error: e.status ? e.message : 'Internal server error' });
    }
  };
}
