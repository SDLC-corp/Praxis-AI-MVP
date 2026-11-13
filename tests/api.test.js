import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { makeApp, leoId } from './helpers.js';
import { createApiHandler } from '../src/api.js';

async function withServer(opts, fn) {
  const app = makeApp();
  const handler = createApiHandler(app, opts);
  const server = http.createServer((req, res) => handler(req, res, new URL(req.url, 'http://x')));
  await new Promise((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}/api/v1`;
  try { await fn(base, app); } finally { server.close(); }
}

const as = (user) => ({ headers: { 'x-praxis-user': user } });
const post = (body, user = 'u-marsh', method = 'POST') => ({ method, headers: { 'content-type': 'application/json', 'x-praxis-user': user }, body: JSON.stringify(body) });

test('REST API: read endpoints and role-specific homes', () =>
  withServer({ apiKey: '' }, async (base, app) => {
    const h = await (await fetch(`${base}/health`)).json();
    assert.equal(h.status, 'ok');
    assert.equal(h.students, 338);
    const meta = await (await fetch(`${base}/meta`)).json();
    assert.equal(meta.schools.length, 3);
    assert.equal(meta.users.filter((u) => u.demo).length, 7);
    const dash = await (await fetch(`${base}/dashboard`)).json();
    assert.equal(dash.kind, 'leadership');
    assert.ok(dash.alerts.length > 0);
    const t = await (await fetch(`${base}/dashboard`, as('u-okafor'))).json();
    assert.equal(t.kind, 'teacher');
    const portal = await (await fetch(`${base}/portal`, as('u-alvarez'))).json();
    assert.equal(portal.children.length, 2);
    const leo = await (await fetch(`${base}/students/${leoId(app)}`, as('u-cole'))).json();
    assert.equal(leo.risk.tier, 'high');
    const csv = await fetch(`${base}/finance/invoices.csv?as=u-reyes&download=1`);
    assert.match(csv.headers.get('content-type'), /text\/csv/);
    assert.match(csv.headers.get('content-disposition'), /attachment/);
    const html = await fetch(`${base}/reports/state-attendance.html`);
    assert.match(await html.text(), /ADA/);
  }));

test('REST API: AI endpoints', () =>
  withServer({ apiKey: '' }, async (base) => {
    const lp = await fetch(`${base}/lessons`, post({ grade: 7, subject: 'Math', topic: 'unit rates' }, 'u-okafor'));
    assert.equal(lp.status, 201);
    const { plan } = await lp.json();
    assert.equal(plan.standards[0].code, '7.RP.A.2');
    const ins = await (await fetch(`${base}/insights`, post({ question: 'Attendance rate by school this month' }))).json();
    assert.equal(ins.spec.metric, 'attendance');
    assert.equal(ins.rows.length, 3);
    const exp = await (await fetch(`${base}/insights/export.csv?q=${encodeURIComponent('Enrollment by grade')}`)).text();
    assert.equal(exp.split('\n').length, 14);
    const tutor = await (await fetch(`${base}/tutor`, post({ question: 'How does photosynthesis work?' }, 'u-leo'))).json();
    assert.equal(tutor.topic, 'Photosynthesis');
    assert.deepEqual(tutor.flags, []);
    const tryG = await (await fetch(`${base}/assessments/AS-701/try`, post({ questionId: 'q2', text: 'Yes, $15 per hour both times, constant rate' }, 'u-okafor'))).json();
    assert.equal(tryG.result.score, 4);
    const risk = await (await fetch(`${base}/risk/refresh`, post({}, 'u-cole'))).json();
    assert.ok(risk.run.high > 0);
  }));

test('REST API: authorization, validation and API key', async () => {
  await withServer({ apiKey: '' }, async (base) => {
    assert.equal((await fetch(`${base}/finance`, as('u-okafor'))).status, 403);
    assert.equal((await fetch(`${base}/portal`, as('u-marsh'))).status, 403);
    assert.equal((await fetch(`${base}/meta`, as('u-nobody'))).status, 401);
    assert.equal((await fetch(`${base}/lessons`, post({ grade: 99, subject: 'Math', topic: 'x' }, 'u-okafor'))).status, 400);
    assert.equal((await fetch(`${base}/nope`)).status, 404);
    const bad = await fetch(`${base}/insights`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{oops' });
    assert.equal(bad.status, 400);
  });
  await withServer({ apiKey: 'secret' }, async (base) => {
    assert.equal((await fetch(`${base}/risk/refresh`, post({}, 'u-cole'))).status, 401);
    assert.equal((await fetch(`${base}/risk/refresh`, { ...post({}, 'u-cole'), headers: { ...post({}, 'u-cole').headers, 'x-api-key': 'secret' } })).status, 200);
    assert.equal((await fetch(`${base}/dashboard`)).status, 200, 'reads do not need the key');
  });
});
