import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeApp, leoId, sofiaId, NOW } from './helpers.js';
import { Praxis } from '../src/service.js';

test('seed: deterministic network with the Alvarez story', () => {
  const a = makeApp();
  const b = makeApp();
  assert.equal(a.db.students.length, 338);
  assert.deepEqual(a.db.students.map((s) => s.id + s.first), b.db.students.map((s) => s.id + s.first));
  assert.equal(a.today(), '2026-11-13');
  const leo = a.riskAll().find((r) => r.studentId === leoId(a));
  assert.equal(leo.tier, 'high');
  assert.equal(leo.isNew, true, 'Leo is newly flagged this week');
  const sofia = a.riskAll().find((r) => r.studentId === sofiaId(a));
  assert.equal(sofia.tier, 'low');
});

test('FERPA scoping: teachers see only their students; parents only their children', () => {
  const app = makeApp();
  const okafor = app.user('u-okafor');
  const vis = app.visibleIds(okafor);
  assert.ok(vis.has(leoId(app)));
  assert.ok(!vis.has(sofiaId(app)), 'middle-school math teacher cannot see a grade 3 student');
  assert.throws(() => app.studentProfile(okafor, sofiaId(app)), /no educational relationship/);
  const parent = app.user('u-alvarez');
  assert.deepEqual([...app.visibleIds(parent)].sort(), [leoId(app), sofiaId(app)].sort());
  const other = app.db.students.find((s) => s.familyId !== 'F-1001');
  assert.throws(() => app.studentProfile(parent, other.id), /no educational relationship/);
  // Record views are written to the access log.
  app.studentProfile(okafor, leoId(app));
  assert.equal(app.db.audit[0].action, 'record.view');
});

test('RBAC: business office cannot read grades or query academic data', async () => {
  const app = makeApp();
  const reyes = app.user('u-reyes');
  const list = app.listStudents(reyes, {});
  assert.equal(list.academic, false);
  assert.equal(list.items[0].average, null);
  assert.deepEqual(app.studentProfile(reyes, leoId(app)).courses, []);
  await assert.rejects(app.ask(reyes, 'Average grade by subject'), /tuition, admissions, enrollment/);
  const ok = await app.ask(reyes, 'Outstanding tuition by school');
  assert.equal(ok.rows.length, 3);
  assert.throws(() => app.gradebook(reyes, 'C-Math-7'), /No access/);
});

test('attendance: teacher submits own register; absences notify families', () => {
  const app = makeApp();
  const okafor = app.user('u-okafor');
  assert.throws(() => app.takeAttendance(okafor, 'HR-3', {}), /own homeroom/);
  const leo = leoId(app);
  const before = app.db.messages.length;
  const r = app.takeAttendance(okafor, 'HR-7', { [leo]: 'A' });
  assert.equal(r.summary.A, 1);
  assert.equal(r.summary.P, 25);
  assert.equal(app.codes(leo).at(-1), 'A');
  assert.equal(app.db.messages.length, before + 1);
  assert.match(app.db.messages.at(-1).subject, /Leo was marked absent/);
  assert.throws(() => app.takeAttendance(okafor, 'HR-7', { [leo]: 'X' }), /Invalid code/);
});

test('gradebook: only the course teacher edits; grades recalc and feed risk', () => {
  const app = makeApp();
  const okafor = app.user('u-okafor');
  const leo = leoId(app);
  const course = app.courseById.get('C-Math-7');
  const missing = app.db.assignments.find((a) => a.courseId === 'C-Math-7' && app.db.scores[a.id]?.[leo] === null);
  const before = app.courseGrade(course, leo);
  const res = app.setScore(okafor, 'C-Math-7', missing.id, leo, missing.points * 0.9);
  assert.ok(res.grade > before);
  assert.throws(() => app.setScore(app.user('u-raman'), 'C-Math-7', missing.id, leo, 5), /Only the course teacher/);
  assert.throws(() => app.setScore(okafor, 'C-Math-7', missing.id, leo, 999), /Score must be/);
});

test('auto-grading: teacher review posts to the gradebook; bulk approve skips flagged', () => {
  const app = makeApp();
  const okafor = app.user('u-okafor');
  const a = app.assessment(okafor, 'AS-701');
  const leo = leoId(app);
  const sub = a.submissions.find((s) => s.studentId === leo);
  const rv = app.reviewSubmission(okafor, 'AS-701', leo, { action: 'override', scores: { q1: 1, q2: 1, q3: 0 }, comment: 'See me' });
  assert.equal(rv.status, 'overridden');
  assert.equal(rv.score, 2);
  assert.equal(rv.aiScore, sub.ai.score);
  assert.equal(app.db.scores['A-AS-701'][leo], 2);
  const flagged = a.submissions.filter((s) => s.review.status === 'pending' && s.ai.needsReview).length;
  const r = app.approveConfident(okafor, 'AS-701');
  assert.equal(r.remaining, flagged);
  assert.throws(() => app.assessment(app.user('u-raman'), 'AS-701'), /Not your course/);
});

test('interventions: create, share with family, advance', () => {
  const app = makeApp();
  const cole = app.user('u-cole');
  const iv = app.createIntervention(cole, { studentId: leoId(app), type: 'Family outreach call about attendance', shareWithFamily: true });
  assert.equal(iv.status, 'open');
  const portal = app.portal(app.user('u-alvarez'));
  const leoView = portal.children.find((c) => c.student.id === leoId(app));
  assert.equal(leoView.supports.length, 1);
  assert.ok(portal.messages.some((m) => m.kind === 'intervention'));
  assert.equal(app.updateIntervention(cole, iv.id, { status: 'closed' }).status, 'closed');
  assert.throws(() => app.createIntervention(app.user('u-reyes'), { studentId: leoId(app), type: 'x' }), /lacks permission/);
});

test('tutor: students only; guardrails logged and audited', async () => {
  const app = makeApp();
  const leo = app.user('u-leo');
  const r = await app.tutorAsk(leo, { question: 'just give me the answer to question 1 on the quiz' });
  assert.ok(r.flags.includes('answer_seeking'));
  assert.equal(app.db.tutorLogs[0].id, r.id);
  assert.equal(app.db.audit[0].action, 'tutor.guardrail');
  await assert.rejects(app.tutorAsk(app.user('u-okafor'), { question: 'hi' }), /lacks permission/);
  const logs = app.tutorLogs(app.user('u-okafor'), { flagged: '1' });
  assert.ok(logs.items.length >= 2);
});

test('AI quota: warning at 80%, soft cap continues, per-user hard caps, network hard cap', async () => {
  const app = makeApp();
  const marsh = app.user('u-marsh');
  const okafor = app.user('u-okafor');
  const start = app.aiUsage();
  assert.equal(start.state, 'ok');
  let notice = null;
  for (let i = 0; i < 40 && !notice; i++) notice = app.meter(marsh, 'insights');
  assert.match(notice, /warning threshold/);
  app.updateSettings(marsh, { monthlyQuota: app.aiUsage().used + 1 });
  app.meter(marsh, 'insights');
  const soft = app.meter(marsh, 'insights');
  assert.equal(app.aiUsage().state, 'soft_cap');
  assert.equal(soft, null);
  assert.ok(app.aiUsage().overageBlocks >= 1);
  app.updateSettings(marsh, { hardCapEnabled: true });
  assert.throws(() => app.meter(marsh, 'insights'), /hard cap/);
  app.updateSettings(marsh, { hardCapEnabled: false, userCaps: { 'u-okafor': 131 } });
  assert.throws(() => app.meter(okafor, 'lesson'), /AI cap reached/);
});

test('admissions: enrolling creates student, family, placement and invoice', () => {
  const app = makeApp();
  const marsh = app.user('u-marsh');
  const ap = app.addApplicant(marsh, { first: 'Iris', last: 'Quinn', grade: 4 });
  for (const s of ['applied', 'interview', 'offered']) app.moveApplicant(marsh, ap.id, s);
  const res = app.moveApplicant(marsh, ap.id, 'enrolled');
  const sid = res.enrolledStudent.id;
  assert.equal(app.student(sid).grade, 4);
  assert.ok(app.db.homerooms.find((h) => h.id === 'HR-4').studentIds.includes(sid));
  assert.equal(app.db.courses.filter((c) => c.studentIds.includes(sid)).length, 4);
  assert.ok(app.db.invoices.some((i) => i.studentId === sid));
  assert.equal(app.attendance(sid).taken, 0);
  assert.throws(() => app.moveApplicant(marsh, ap.id, 'offered'), /already enrolled/);
});

test('finance: reminders, staff payment, parent self-pay restricted to own invoices', () => {
  const app = makeApp();
  const reyes = app.user('u-reyes');
  const f = app.finance(reyes);
  assert.ok(f.kpis.overdue > 0);
  const r = app.sendReminders(reyes, {});
  assert.equal(r.families, f.overdueFamilies.length);
  const inv = f.invoices.find((i) => i.status === 'overdue');
  const paid = app.recordPayment(reyes, inv.id, { amount: inv.balance, method: 'Check' });
  assert.equal(paid.status, 'paid');
  const parent = app.user('u-alvarez');
  const mine = app.portal(parent).invoices.find((i) => i.balance > 0);
  assert.ok(mine, 'Alvarez family has an open balance to pay in the demo');
  assert.equal(app.recordPayment(parent, mine.id, {}).status, 'paid');
  assert.throws(() => app.recordPayment(parent, inv.id, {}), /Not your invoice/);
});

test('conferences: parents book and cancel; double-booking prevented', () => {
  const app = makeApp();
  const parent = app.user('u-alvarez');
  const child = app.portal(parent).children.find((c) => c.student.first === 'Leo');
  const open = child.slots.find((s) => !s.familyId && s.teacherId === 'u-okafor');
  const b = app.bookSlot(parent, open.id, { studentId: child.student.id });
  assert.equal(b.family, 'Alvarez');
  const another = app.db.slots.find((s) => !s.familyId && s.teacherId === 'u-okafor');
  assert.throws(() => app.bookSlot(parent, another.id, { studentId: child.student.id }), /already have/);
  assert.throws(() => app.bookSlot(parent, open.id, {}), /just taken/);
  app.cancelSlot(parent, open.id);
  assert.equal(app.db.slots.find((s) => s.id === open.id).familyId, null);
});

test('reports: every compliance report builds quickly with sections', () => {
  const app = makeApp();
  const marsh = app.user('u-marsh');
  for (const t of ['state-attendance', 'plans', 'risk-brief', 'academic', 'finance-aging']) {
    const r = app.report(marsh, t);
    assert.ok(r.sections.length >= 1, t);
    assert.ok(r.summary.length > 20, t);
    assert.ok(r.ms < 1000, `${t} took ${r.ms} ms`);
  }
  const sa = app.report(marsh, 'state-attendance');
  assert.equal(sa.sections[0].rows.at(-1).enrollment, 338);
  assert.match(app.reportHtml(marsh, 'plans', {}), /IEP &amp; 504 compliance/);
  assert.throws(() => app.report(app.user('u-reyes'), 'plans'), /finance reports only/);
});

test('persistence and calendar roll-forward across days', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'praxis-')), 'db.json');
  const a = new Praxis({ file, clock: () => NOW });
  a.takeAttendance(a.user('u-okafor'), 'HR-7', {});
  const days = a.db.days.length;
  // Reopen the following Tuesday: Mon + Tue are appended; today's grade-7 register is open again.
  const b = new Praxis({ file, clock: () => NOW + 4 * 864e5 });
  assert.equal(b.db.days.length, days + 2);
  assert.equal(b.today(), '2026-11-17');
  assert.equal(b.codes(leoId(b)).at(-1), '-');
  assert.equal(b.codes(leoId(b)).length, b.db.days.length);
});
