// Praxis core service: data store, school calendar, RBAC + FERPA-style access
// scoping, academics, attendance, finance, admissions, communications, the
// five AI families with quota metering, compliance reports and an audit trail.
import fs from 'node:fs';
import path from 'node:path';
import { HttpError, schoolDay, schoolDaysBetween, addDays, dayTs, round, pct, mean, gradeLabel, letter, toCsv, money, DAY } from './util.js';
import { NETWORK, SCHOOLS, USERS, DEFAULT_SETTINGS, generate, fillCode, nextSchoolDay, schoolForGrade } from './seed.js';
import { STANDARDS, SUBJECTS } from './content.js';
import { scoreStudent, RECENT_DAYS } from './ai/risk.js';
import { gradeSubmission, gradeResponse } from './ai/grader.js';
import { tutorLocal, tutorRespond } from './ai/tutor.js';
import { generatePlan, suggestStandards, localPlan } from './ai/lesson.js';
import { ask as askInstitution, SUGGESTED as INSIGHT_SUGGESTIONS } from './ai/insights.js';
import { buildReport, REPORT_TYPES, renderReportHtml } from './reports.js';
import { llmConfigured } from './llm.js';

export { HttpError };

const DB_VERSION = 1;

export const PERMISSIONS = {
  admin: ['*'],
  teacher: ['students.read', 'grades.read', 'attendance.take', 'grades.edit', 'lesson.plan', 'grading.review', 'risk.view', 'intervention.manage', 'tutor.logs', 'comms.send', 'insights.ask', 'conference.manage'],
  counselor: ['students.read', 'grades.read', 'risk.view', 'intervention.manage', 'plans.manage', 'insights.ask', 'comms.send', 'tutor.logs', 'reports.run', 'lesson.plan'],
  finance: ['students.directory', 'finance.view', 'finance.edit', 'finance.remind', 'insights.ask', 'reports.run', 'admissions.manage', 'comms.send'],
  parent: ['portal'],
  student: ['tutor.use', 'portal.student'],
};
const FINANCE_METRICS = ['tuition', 'admissions', 'enrollment'];
const AI_FEATURES = { lesson: 'Lesson planner', risk: 'At-risk prediction', tutor: 'AI tutor', grading: 'Auto-grading', insights: 'Ask your institution' };
const STAGES = ['inquiry', 'applied', 'interview', 'offered', 'enrolled', 'declined'];
const CODES = ['P', 'T', 'E', 'A'];

const stripPrivate = (k, v) => (k.startsWith('_') ? undefined : v);

export class Praxis {
  constructor({ file = null, clock = null, seed = 11 } = {}) {
    this.file = file;
    this.clock = clock;
    this.seed = seed;
    let loaded = null;
    if (file && fs.existsSync(file)) {
      try { loaded = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { loaded = null; }
    }
    if (loaded?.version === DB_VERSION) {
      this.db = loaded;
      this.index();
      this.ensureCalendar();
    } else {
      this.reset();
    }
  }

  now() { return this.clock ? this.clock() : Date.now(); }
  today() { return this.db.days.at(-1); }

  // ---------------- persistence ----------------
  save() {
    this._cache = new Map();
    if (!this.file) return;
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.db, stripPrivate));
    fs.renameSync(tmp, this.file);
  }

  index() {
    const d = this.db;
    this._cache = new Map();
    this.studentById = new Map(d.students.map((s) => [s.id, s]));
    this.userById = new Map(d.users.map((u) => [u.id, u]));
    this.familyById = new Map(d.families.map((f) => [f.id, f]));
    this.courseById = new Map(d.courses.map((c) => [c.id, c]));
    this.assignmentById = new Map(d.assignments.map((a) => [a.id, a]));
    this.dayIdx = new Map(d.days.map((k, i) => [k, i]));
    this.coursesByStudent = new Map();
    for (const c of d.courses) for (const sid of c.studentIds) {
      if (!this.coursesByStudent.has(sid)) this.coursesByStudent.set(sid, []);
      this.coursesByStudent.get(sid).push(c);
    }
    this.assignmentsByCourse = new Map();
    for (const a of d.assignments) {
      if (!this.assignmentsByCourse.has(a.courseId)) this.assignmentsByCourse.set(a.courseId, []);
      this.assignmentsByCourse.get(a.courseId).push(a);
    }
  }

  reset() {
    const today = schoolDay(this.now());
    const g = generate({ today, seed: this.seed });
    this.db = {
      version: DB_VERSION,
      network: NETWORK,
      schools: SCHOOLS,
      users: USERS,
      ...g,
      interventions: [],
      lessonPlans: [],
      tutorLogs: [],
      messages: [],
      settings: structuredClone(DEFAULT_SETTINGS),
      riskRuns: [],
      audit: [],
      seq: { intervention: 300, lesson: 40, tutor: 0, message: 0, audit: 0, applicant: 3000, student: 2001, family: 2001, invoice: 9001, announcement: 10, assignment: 9000 },
    };
    this.index();
    // Assessments become gradebook columns; the AI grades them overnight, pending teacher review.
    for (const as of this.db.assessments) {
      this.addAssessmentColumn(as);
      for (const sub of as.submissions) sub.ai = { ...gradeSubmission(as, sub.answers), gradedAt: `${as.due}T23:40:00.000Z` };
    }
    this.seedStory();
    this.index();
    this.audit('system', 'demo.reset', 'network', 'Demo data generated');
    this.save();
    return { ok: true, students: this.db.students.length, today };
  }

  seedStory() {
    const d = this.db;
    const leo = d.students.find((s) => s.first === 'Leo' && s.last === 'Alvarez');
    const sofia = d.students.find((s) => s.first === 'Sofia' && s.last === 'Alvarez');
    // Tutor history for Leo, including one guarded and one off-topic request.
    const qs = [
      ['How do I find a unit rate?', -6],
      ["what's the answer to question 2 on the proportional relationships check", -2],
      ['who won the game last night', -1],
    ];
    for (const [q, off] of qs) this.logTutor(leo, q, tutorLocal({ question: q, student: leo, courses: this.coursesByStudent.get(leo.id), guarded: this.guardedFor(leo.id) }), `${addDays(this.today(), off)}T19:12:00.000Z`);
    // A sample saved lesson plan.
    const std = STANDARDS.find((s) => s.code === '7.RP.A.2');
    d.lessonPlans.push({ id: `LP-${++d.seq.lesson}`, ...localPlan({ grade: 7, subject: 'Math', topic: 'unit rates', standard: std, minutes: 50, classProfile: this.classProfile(this.courseById.get('C-Math-7')) }), createdBy: 'u-okafor', createdAt: `${addDays(this.today(), -8)}T21:00:00.000Z`, engine: 'local-template' });
    // An intervention already in progress for another high-risk student.
    const other = this.riskAll().find((r) => r.tier === 'high' && r.studentId !== leo.id);
    if (other) d.interventions.push({ id: `IN-${++d.seq.intervention}`, studentId: other.studentId, type: 'Counselor check-in this week', owner: 'u-cole', status: 'in_progress', notes: 'Met with student Tuesday; follow-up scheduled with family.', createdAt: `${addDays(this.today(), -4)}T14:00:00.000Z`, createdBy: 'u-cole', factor: other.factors[0]?.key, sharedWithFamily: false });
    d.messages.push({ id: `MSG-${++d.seq.message}`, familyId: sofia.familyId, studentId: sofia.id, from: 'u-raman', subject: 'Sofia\'s fractions work', body: 'Sofia did a wonderful job on her fractions quiz this week. She explained her thinking clearly to the class!', at: `${addDays(this.today(), -2)}T20:15:00.000Z`, kind: 'note', read: false });
  }

  /** Append school days that passed while the server was stopped. */
  ensureCalendar() {
    const today = schoolDay(this.now());
    const last = this.db.days.at(-1);
    if (today <= last) return;
    const added = schoolDaysBetween(last, today);
    for (const s of this.db.students) {
      let codes = this.db.attendance[s.id] || '';
      codes = codes.replace(/-$/, fillCode(`${s.id}${last}`));
      for (const k of added) codes += k === today && (s.grade === 3 || s.grade === 7) ? '-' : fillCode(`${s.id}${k}`);
      this.db.attendance[s.id] = codes;
    }
    this.db.days.push(...added);
    this.index();
    this.save();
  }

  // ---------------- RBAC & scoping ----------------
  user(id) {
    const u = this.userById.get(id);
    if (!u) throw new HttpError(401, `Unknown user ${id}`);
    return u;
  }
  can(u, perm) { const p = PERMISSIONS[u.role] || []; return p.includes('*') || p.includes(perm); }
  require(u, perm) { if (!this.can(u, perm)) throw new HttpError(403, `${u.name} (${u.role}) lacks permission: ${perm}`); }

  teacherCourses(u) { return this.db.courses.filter((c) => c.teacherId === u.id); }
  teacherHomerooms(u) { return this.db.homerooms.filter((h) => h.teacherId === u.id); }

  /** FERPA "legitimate educational interest": who can see which student records. */
  visibleIds(u) {
    const key = `vis:${u.id}`;
    if (this._cache.has(key)) return this._cache.get(key);
    let ids;
    if (['admin', 'counselor', 'finance'].includes(u.role)) ids = new Set(this.db.students.map((s) => s.id));
    else if (u.role === 'teacher') ids = new Set([...this.teacherCourses(u).flatMap((c) => c.studentIds), ...this.teacherHomerooms(u).flatMap((h) => h.studentIds)]);
    else if (u.role === 'parent') ids = new Set(this.familyById.get(u.familyId)?.studentIds || []);
    else if (u.role === 'student') ids = new Set([u.studentId]);
    else ids = new Set();
    this._cache.set(key, ids);
    return ids;
  }
  canSee(u, sid) { return this.visibleIds(u).has(sid); }
  student(id) {
    const s = this.studentById.get(id);
    if (!s) throw new HttpError(404, `Student ${id} not found`);
    return s;
  }
  studentFor(u, id) {
    const s = this.student(id);
    if (!this.canSee(u, id)) throw new HttpError(403, `${u.name} has no educational relationship with ${s.first} ${s.last}`);
    return s;
  }

  audit(actor, action, target, detail = '') {
    this.db.audit.unshift({ id: `AU-${++this.db.seq.audit}`, at: new Date(this.now()).toISOString(), actor, action, target, detail });
    if (this.db.audit.length > 1500) this.db.audit.length = 1500;
  }

  meta(u) {
    return {
      network: this.db.network,
      today: this.today(),
      schools: this.db.schools,
      subjects: SUBJECTS,
      users: this.db.users.map(({ id, name, role, title, demo, schoolId, familyId, studentId }) => ({ id, name, role, title, demo: Boolean(demo), schoolId, familyId, studentId })),
      me: u.id,
      permissions: PERMISSIONS,
      homerooms: this.db.homerooms.map(({ id, name, grade, schoolId, teacherId }) => ({ id, name, grade, schoolId, teacherId })),
      courses: this.db.courses.map(({ id, name, subject, grade, schoolId, teacherId }) => ({ id, name, subject, grade, schoolId, teacherId })),
      aiFeatures: AI_FEATURES,
      insightSuggestions: INSIGHT_SUGGESTIONS,
      reportTypes: REPORT_TYPES,
      stages: STAGES,
    };
  }

  // ---------------- attendance & grades primitives ----------------
  codes(sid) { return this.db.attendance[sid] || ''; }

  /** Attendance summary over the last `n` school days (999 = whole term). */
  attendance(s, n = 999) {
    const codes = [...this.codes(typeof s === 'string' ? s : s.id)].slice(-Math.min(n, this.db.days.length)).filter((c) => c !== '-');
    const absences = codes.filter((c) => c === 'A' || c === 'E').length;
    const unexcused = codes.filter((c) => c === 'A').length;
    const tardies = codes.filter((c) => c === 'T').length;
    return { taken: codes.length, present: codes.length - absences, absences, unexcused, tardies, rate: codes.length ? pct(codes.length - absences, codes.length) : 100 };
  }

  attendanceByWeek(students, n = 45) {
    const days = this.db.days.slice(-n);
    const off = this.db.days.length - days.length;
    const weeks = new Map();
    days.forEach((k, i) => {
      const dow = new Date(dayTs(k)).getUTCDay();
      const wk = addDays(k, -(dow - 1));
      const w = weeks.get(wk) || { week: wk, taken: 0, absences: 0, tardies: 0 };
      for (const s of students) {
        const c = this.codes(s.id)[off + i];
        if (!c || c === '-') continue;
        w.taken++;
        if (c === 'A' || c === 'E') w.absences++;
        if (c === 'T') w.tardies++;
      }
      weeks.set(wk, w);
    });
    return [...weeks.values()].map((w) => ({ ...w, rate: w.taken ? pct(w.taken - w.absences, w.taken) : null })).filter((w) => w.taken);
  }

  /** Weighted course grade %, missing work = 0, ungraded (undefined) skipped. */
  courseGrade(c, sid, asOf = null) {
    let num = 0;
    let den = 0;
    for (const a of this.assignmentsByCourse.get(c.id) || []) {
      if (asOf && a.due > asOf) continue;
      const sc = this.db.scores[a.id]?.[sid];
      if (sc === undefined) continue;
      num += ((sc ?? 0) / a.points) * a.weight;
      den += a.weight;
    }
    return den ? round((num / den) * 100, 1) : null;
  }

  /** Graded items for the risk model, as of a school-day index. */
  riskItems(sid, asOfIdx) {
    const out = [];
    for (const c of this.coursesByStudent.get(sid) || []) {
      for (const a of this.assignmentsByCourse.get(c.id) || []) {
        const di = this.dayIdx.get(a.due);
        if (di == null || di > asOfIdx) continue;
        const sc = this.db.scores[a.id]?.[sid];
        if (sc === undefined) continue;
        out.push({ pct: sc == null ? null : (sc / a.points) * 100, recent: di > asOfIdx - RECENT_DAYS, course: c.name });
      }
    }
    return out;
  }

  missingFor(sid, n, courses = null) {
    const fromIdx = this.db.days.length - n;
    let count = 0;
    for (const c of courses || this.coursesByStudent.get(sid) || []) {
      if (!c.studentIds.includes(sid)) continue;
      for (const a of this.assignmentsByCourse.get(c.id) || []) {
        const di = this.dayIdx.get(a.due);
        if (di == null || di < fromIdx) continue;
        if (this.db.scores[a.id]?.[sid] === null) count++;
      }
    }
    return count;
  }

  riskFor(sid, asOfIdx = this.db.days.length - 1) {
    const s = this.student(sid);
    const from = this.db.days[Math.max(0, asOfIdx - RECENT_DAYS + 1)];
    const to = this.db.days[asOfIdx];
    const incidents = this.db.incidents.filter((i) => i.studentId === sid && i.date >= from && i.date <= to).length;
    return { studentId: sid, ...scoreStudent({ codes: this.codes(sid).slice(0, asOfIdx + 1), items: this.riskItems(sid, asOfIdx), incidents, plan: s.plan, thresholds: this.db.settings.riskThresholds }) };
  }

  /** Risk for every student this week, with last week's score for comparison. */
  riskAll() {
    if (this._cache.has('risk')) return this._cache.get('risk');
    const last = this.db.days.length - 1;
    const res = this.db.students.map((s) => {
      const now = this.riskFor(s.id, last);
      const prev = this.riskFor(s.id, last - 5);
      return { ...now, prevScore: prev.score, prevTier: prev.tier, isNew: now.tier === 'high' && prev.tier !== 'high' };
    });
    this._cache.set('risk', res);
    return res;
  }
  riskMap() {
    if (!this._cache.has('riskMap')) this._cache.set('riskMap', new Map(this.riskAll().map((r) => [r.studentId, r])));
    return this._cache.get('riskMap');
  }

  invoiceView(i) {
    const paid = round(i.payments.reduce((a, p) => a + p.amount, 0), 2);
    const balance = round(i.amount - paid, 2);
    const today = this.today();
    const overdue = balance > 0.009 && i.due < today;
    const daysOverdue = overdue ? Math.round((dayTs(today) - dayTs(i.due)) / DAY) : 0;
    const status = balance <= 0.009 ? 'paid' : overdue ? 'overdue' : paid > 0 ? 'partial' : 'open';
    return { ...i, paid, balance, overdue, daysOverdue, status };
  }
  invoices() { return this.db.invoices.map((i) => this.invoiceView(i)); }

  classProfile(c) {
    const st = c.studentIds.map((id) => this.studentById.get(id));
    const withPlan = st.filter((s) => s.plan);
    return { size: st.length, iep: withPlan.length, ell: st.filter((s) => s.ell).length, accommodations: [...new Set(withPlan.flatMap((s) => s.plan.accommodations))].slice(0, 6) };
  }

  userName(id) { return this.userById.get(id)?.name || id; }
  sName(id) { return this.db.schools.find((s) => s.id === id)?.short || id; }
  brief(s) { return { id: s.id, name: `${s.first} ${s.last}`, first: s.first, last: s.last, grade: s.grade, gradeLabel: gradeLabel(s.grade), schoolId: s.schoolId, plan: s.plan?.type || null, ell: s.ell }; }

  // ---------------- AI quota ----------------
  aiUsage() {
    const a = this.db.settings.ai;
    const used = Object.values(a.usage).reduce((x, y) => x + y, 0);
    const ratio = used / a.monthlyQuota;
    const overage = Math.max(0, used - a.monthlyQuota);
    return {
      quota: a.monthlyQuota, used, pct: round(ratio * 100, 1), warnAt: a.warnAt * 100,
      state: ratio >= 1 ? (a.hardCapEnabled ? 'capped' : 'soft_cap') : ratio >= a.warnAt ? 'warning' : 'ok',
      overage, overageBlocks: Math.ceil(overage / a.overageBlock), overageBlock: a.overageBlock, hardCapEnabled: a.hardCapEnabled,
      byFeature: Object.entries(a.usage).map(([k, v]) => ({ key: k, label: AI_FEATURES[k], used: v })),
      byUser: Object.entries(a.userUsage).map(([id, v]) => ({ userId: id, name: this.userName(id), used: v, cap: a.userCaps[id] ?? null })).sort((x, y) => y.used - x.used),
      userCaps: a.userCaps,
    };
  }

  /** Meter AI actions. Per-user caps are hard; the network quota is a soft cap unless hardCapEnabled. */
  meter(u, feature, n = 1) {
    const a = this.db.settings.ai;
    const cap = a.userCaps[u.id];
    const mine = a.userUsage[u.id] || 0;
    if (cap != null && mine + n > cap) throw new HttpError(429, `AI cap reached: ${u.name} has used ${mine} of ${cap} AI actions this month. An admin can raise the cap in Settings.`);
    const before = this.aiUsage();
    if (before.state === 'capped') throw new HttpError(429, 'The network AI quota is used up and the hard cap is on. An admin can raise the quota or switch to the soft cap in Settings.');
    a.usage[feature] = (a.usage[feature] || 0) + n;
    a.userUsage[u.id] = mine + n;
    const after = this.aiUsage();
    let notice = null;
    if (before.state === 'ok' && after.state === 'warning') notice = `AI quota at ${after.pct}%: the ${after.warnAt}% warning threshold was crossed. Admins have been notified.`;
    if (before.state !== 'soft_cap' && after.state === 'soft_cap') notice = 'AI quota reached 100%. Nothing breaks: usage continues as overage, billed in 1,000-action blocks.';
    if (notice) this.audit('system', 'ai.quota', 'network', notice);
    return notice;
  }

  // ---------------- dashboards ----------------
  dashboard(u) {
    if (u.role === 'teacher') return this.teacherHome(u);
    const students = this.db.students;
    const today = this.today();
    const todayCodes = students.map((s) => this.codes(s.id).at(-1));
    const takenToday = todayCodes.filter((c) => c !== '-');
    const risk = this.riskAll();
    const inv = this.invoices();
    const pendingRegisters = this.db.homerooms.filter((h) => h.studentIds.some((id) => this.codes(id).at(-1) === '-')).map((h) => ({ id: h.id, name: h.name, teacher: this.userName(h.teacherId), school: this.sName(h.schoolId) }));
    const reviewsSoon = students.filter((s) => s.plan && s.plan.reviewDate <= addDays(today, 30));
    const schools = this.db.schools.map((sch) => {
      const st = students.filter((s) => s.schoolId === sch.id);
      const att = st.reduce((a, s) => { const x = this.attendance(s, 21); return { p: a.p + x.present, t: a.t + x.taken }; }, { p: 0, t: 0 });
      const grades = this.db.courses.filter((c) => c.schoolId === sch.id).flatMap((c) => c.studentIds.map((sid) => this.courseGrade(c, sid))).filter((g) => g != null);
      const sinv = inv.filter((i) => this.studentById.get(i.studentId)?.schoolId === sch.id);
      return {
        id: sch.id, name: sch.name, color: sch.color, students: st.length, attendance: pct(att.p, att.t),
        average: round(mean(grades), 1), highRisk: risk.filter((r) => r.tier === 'high' && this.studentById.get(r.studentId).schoolId === sch.id).length,
        overdue: round(sinv.filter((i) => i.overdue).reduce((a, i) => a + i.balance, 0), 0), plans: st.filter((s) => s.plan).length,
      };
    });
    const trend = this.db.schools.map((sch) => ({ name: sch.short, color: sch.color, points: this.attendanceByWeek(students.filter((s) => s.schoolId === sch.id), 45).map((w) => ({ t: dayTs(w.week), value: w.rate })) }));
    const billed = inv.reduce((a, i) => a + i.amount, 0);
    const collected = inv.reduce((a, i) => a + i.paid, 0);
    const overdue = inv.filter((i) => i.overdue);
    const att30 = students.reduce((a, s) => { const x = this.attendance(s, 21); return { p: a.p + x.present, t: a.t + x.taken }; }, { p: 0, t: 0 });
    const ai = this.aiUsage();
    const alerts = [];
    if (pendingRegisters.length) alerts.push({ level: 'warn', text: `${pendingRegisters.length} homeroom register${pendingRegisters.length > 1 ? 's' : ''} not yet submitted today`, href: '#/attendance' });
    const newHigh = risk.filter((r) => r.isNew).length;
    if (newHigh) alerts.push({ level: 'crit', text: `${newHigh} student${newHigh > 1 ? 's' : ''} newly flagged high-risk this week`, href: '#/risk' });
    if (reviewsSoon.length) alerts.push({ level: 'info', text: `${reviewsSoon.length} IEP/504 reviews due within 30 days`, href: '#/plans' });
    if (overdue.length) alerts.push({ level: 'warn', text: `${new Set(overdue.map((i) => i.familyId)).size} families overdue on tuition (${money(overdue.reduce((a, i) => a + i.balance, 0))})`, href: '#/finance' });
    const pendingGrading = this.db.assessments.reduce((a, as) => a + as.submissions.filter((s) => s.review.status === 'pending').length, 0);
    if (pendingGrading) alerts.push({ level: 'info', text: `${pendingGrading} AI-graded responses awaiting teacher review`, href: '#/grading' });
    if (ai.state !== 'ok') alerts.push({ level: ai.state === 'warning' ? 'warn' : 'crit', text: `AI quota at ${ai.pct}% (${ai.state.replace('_', ' ')})`, href: '#/settings' });
    return {
      kind: 'leadership',
      kpis: {
        students: students.length, families: this.db.families.length,
        attendanceToday: takenToday.length ? pct(takenToday.filter((c) => c === 'P' || c === 'T').length, takenToday.length) : null,
        registersTaken: pct(takenToday.length, students.length, 0),
        attendance30: pct(att30.p, att30.t),
        highRisk: risk.filter((r) => r.tier === 'high').length, mediumRisk: risk.filter((r) => r.tier === 'medium').length, newHigh,
        billed: round(billed, 0), collected: round(collected, 0), collectedPct: pct(collected, billed), overdue: round(overdue.reduce((a, i) => a + i.balance, 0), 0),
        applicants: this.db.applicants.filter((a) => !['enrolled', 'declined'].includes(a.stage)).length,
        chronic: students.filter((s) => this.attendance(s).rate <= 100 - this.db.settings.chronicAbsence * 100).length,
      },
      schools, trend, alerts, ai, pendingRegisters,
      activity: this.db.audit.filter((a) => a.action !== 'record.view').slice(0, 8).map((a) => ({ ...a, actorName: this.userName(a.actor) })),
    };
  }

  teacherHome(u) {
    const courses = this.teacherCourses(u).map((c) => {
      const grades = c.studentIds.map((sid) => this.courseGrade(c, sid)).filter((g) => g != null);
      return { id: c.id, name: c.name, students: c.studentIds.length, average: round(mean(grades), 1), below70: grades.filter((g) => g < 70).length, missing: c.studentIds.reduce((a, sid) => a + this.missingFor(sid, RECENT_DAYS, [c]), 0) };
    });
    const homerooms = this.teacherHomerooms(u).map((h) => ({ id: h.id, name: h.name, submitted: !h.studentIds.some((id) => this.codes(id).at(-1) === '-'), students: h.studentIds.length }));
    const vis = this.visibleIds(u);
    const atRisk = this.riskAll().filter((r) => vis.has(r.studentId) && r.tier !== 'low').sort((a, b) => b.score - a.score).slice(0, 8).map((r) => ({ ...r, student: this.brief(this.studentById.get(r.studentId)) }));
    const myCourseIds = new Set(this.teacherCourses(u).map((c) => c.id));
    const grading = this.db.assessments.filter((a) => myCourseIds.has(a.courseId)).map((a) => ({ id: a.id, title: a.title, course: this.courseById.get(a.courseId).name, pending: a.submissions.filter((s) => s.review.status === 'pending').length, flagged: a.submissions.filter((s) => s.review.status === 'pending' && s.ai?.needsReview).length }));
    const conferences = this.db.slots.filter((s) => s.teacherId === u.id && s.familyId).map((s) => this.slotView(s));
    const flaggedChats = this.db.tutorLogs.filter((l) => l.flags.length && (myCourseIds.has(l.courseId) || vis.has(l.studentId))).length;
    return { kind: 'teacher', courses, homerooms, atRisk, grading, conferences, flaggedChats, ai: this.aiUsage(), myAi: { used: this.db.settings.ai.userUsage[u.id] || 0, cap: this.db.settings.ai.userCaps[u.id] ?? null }, plans: this.db.lessonPlans.filter((p) => p.createdBy === u.id).length };
  }

  // ---------------- students ----------------
  listStudents(u, q = {}) {
    if (!this.can(u, 'students.read') && !this.can(u, 'students.directory')) throw new HttpError(403, 'No access to the student directory');
    const vis = this.visibleIds(u);
    const showAcademic = this.can(u, 'grades.read');
    const risk = showAcademic ? this.riskMap() : null;
    const text = (q.q || '').toLowerCase().trim();
    let rows = this.db.students.filter((s) => vis.has(s.id)
      && (!q.schoolId || s.schoolId === q.schoolId)
      && (q.grade == null || q.grade === '' || s.grade === Number(q.grade))
      && (!q.plan || (q.plan === 'any' ? s.plan : s.plan?.type === q.plan))
      && (!q.ell || s.ell)
      && (!text || `${s.first} ${s.last} ${s.id}`.toLowerCase().includes(text)));
    if (q.tier && risk) rows = rows.filter((s) => risk.get(s.id).tier === q.tier);
    const items = rows.map((s) => {
      const r = risk?.get(s.id);
      const courses = this.coursesByStudent.get(s.id) || [];
      return {
        ...this.brief(s), school: this.sName(s.schoolId), family: this.familyById.get(s.familyId)?.name,
        attendance: this.attendance(s).rate,
        average: showAcademic ? round(mean(courses.map((c) => this.courseGrade(c, s.id)).filter((g) => g != null)), 1) : null,
        risk: r ? { score: r.score, tier: r.tier } : null,
      };
    });
    return { total: items.length, items: items.slice(0, Number(q.limit) || 500), academic: showAcademic };
  }

  studentProfile(u, id) {
    const s = this.studentFor(u, id);
    const academic = this.can(u, 'grades.read') || ['parent', 'student'].includes(u.role);
    const fam = this.familyById.get(s.familyId);
    const days = this.db.days;
    const codes = this.codes(s.id);
    const courses = (this.coursesByStudent.get(s.id) || []).map((c) => {
      const asg = (this.assignmentsByCourse.get(c.id) || []).map((a) => ({ id: a.id, title: a.title, type: a.type, due: a.due, points: a.points, score: this.db.scores[a.id]?.[s.id], future: a.due > this.today() }));
      const g = this.courseGrade(c, s.id);
      return { id: c.id, name: c.name, subject: c.subject, teacher: this.userName(c.teacherId), teacherId: c.teacherId, grade: g, letter: letter(g), missing: asg.filter((a) => a.score === null).length, assignments: asg };
    });
    const r = this.riskMap().get(s.id);
    if (!['parent', 'student'].includes(u.role)) this.audit(u.id, 'record.view', s.id, `Viewed ${s.first} ${s.last}'s record`);
    const out = {
      student: { ...this.brief(s), school: this.db.schools.find((x) => x.id === s.schoolId).name, enrolledAt: s.enrolledAt, homeroom: this.db.homerooms.find((h) => h.id === s.homeroomId).name, homeroomTeacher: this.userName(this.db.homerooms.find((h) => h.id === s.homeroomId).teacherId), plan: s.plan, ell: s.ell },
      family: { id: fam.id, name: fam.name, guardians: fam.guardians, siblings: fam.studentIds.filter((x) => x !== s.id).map((x) => this.brief(this.studentById.get(x))) },
      attendance: { term: this.attendance(s), recent: this.attendance(s, RECENT_DAYS), calendar: days.map((d, i) => ({ date: d, code: codes[i] || '-' })) },
      courses: academic ? courses : [],
      academic,
    };
    if (this.can(u, 'risk.view') && r) {
      out.risk = r;
      out.interventions = this.db.interventions.filter((i) => i.studentId === s.id).map((i) => this.interventionView(i));
      out.incidents = this.db.incidents.filter((i) => i.studentId === s.id);
      out.tutor = this.db.tutorLogs.filter((l) => l.studentId === s.id).length;
    }
    if (this.can(u, 'finance.view') || u.role === 'parent') out.invoices = this.invoices().filter((i) => i.studentId === s.id);
    return out;
  }

  updatePlan(u, id, body) {
    this.require(u, 'plans.manage');
    const s = this.student(id);
    if (body.type === null) s.plan = null;
    else {
      if (!['IEP', '504'].includes(body.type)) throw new HttpError(400, 'type must be IEP, 504 or null');
      s.plan = { type: body.type, accommodations: (body.accommodations || []).map(String).filter(Boolean).slice(0, 12), caseManager: body.caseManager || u.name, reviewDate: body.reviewDate || addDays(this.today(), 365), goals: Number(body.goals) || 0 };
    }
    this.audit(u.id, 'plan.update', s.id, s.plan ? `${s.plan.type} plan updated` : 'Plan removed');
    this.save();
    return s.plan;
  }

  plansOverview(u) {
    if (!this.can(u, 'plans.manage') && !this.can(u, 'students.read')) throw new HttpError(403, 'No access to IEP/504 plans');
    const vis = this.visibleIds(u);
    const today = this.today();
    const items = this.db.students.filter((s) => s.plan && vis.has(s.id)).map((s) => ({ ...this.brief(s), school: this.sName(s.schoolId), plan: s.plan, daysUntilReview: Math.round((dayTs(s.plan.reviewDate) - dayTs(today)) / DAY) })).sort((a, b) => a.plan.reviewDate.localeCompare(b.plan.reviewDate));
    return { items, iep: items.filter((i) => i.plan.type === 'IEP').length, s504: items.filter((i) => i.plan.type === '504').length, overdue: items.filter((i) => i.daysUntilReview < 0).length, soon: items.filter((i) => i.daysUntilReview >= 0 && i.daysUntilReview <= 30).length };
  }

  // ---------------- attendance ----------------
  attendanceOverview(u) {
    const hrs = u.role === 'teacher' ? this.teacherHomerooms(u) : this.db.homerooms;
    if (!hrs.length && !this.can(u, 'students.read')) throw new HttpError(403, 'No access to attendance');
    const rows = hrs.map((h) => {
      const today = h.studentIds.map((id) => this.codes(id).at(-1));
      const term = h.studentIds.reduce((a, id) => { const x = this.attendance(id); return { p: a.p + x.present, t: a.t + x.taken }; }, { p: 0, t: 0 });
      return { id: h.id, name: h.name, school: this.sName(h.schoolId), teacher: this.userName(h.teacherId), teacherId: h.teacherId, students: h.studentIds.length, submitted: !today.includes('-'), present: today.filter((c) => c === 'P' || c === 'T').length, absent: today.filter((c) => c === 'A' || c === 'E').length, termRate: pct(term.p, term.t) };
    });
    const vis = [...this.visibleIds(u)].map((id) => this.studentById.get(id));
    return { today: this.today(), homerooms: rows, trend: this.attendanceByWeek(vis, 45) };
  }

  register(u, hrId) {
    const h = this.db.homerooms.find((x) => x.id === hrId);
    if (!h) throw new HttpError(404, 'Homeroom not found');
    if (!(u.role === 'admin' || h.teacherId === u.id || this.can(u, 'students.read'))) throw new HttpError(403, 'Not your homeroom');
    return {
      homeroom: { id: h.id, name: h.name, teacher: this.userName(h.teacherId), canTake: u.role === 'admin' || h.teacherId === u.id },
      date: this.today(),
      recentDates: this.db.days.slice(-5),
      students: h.studentIds.map((id) => {
        const s = this.studentById.get(id);
        const c = this.codes(id);
        return { ...this.brief(s), today: c.at(-1), recent: c.slice(-5).split(''), accommodations: s.plan?.accommodations || [], termRate: this.attendance(s).rate };
      }).sort((a, b) => a.last.localeCompare(b.last)),
    };
  }

  takeAttendance(u, hrId, marks = {}) {
    this.require(u, u.role === 'admin' ? '*' : 'attendance.take');
    const h = this.db.homerooms.find((x) => x.id === hrId);
    if (!h) throw new HttpError(404, 'Homeroom not found');
    if (u.role !== 'admin' && h.teacherId !== u.id) throw new HttpError(403, 'You can only take attendance for your own homeroom');
    const summary = { P: 0, T: 0, E: 0, A: 0 };
    const notified = [];
    for (const sid of h.studentIds) {
      const code = marks[sid] || 'P';
      if (!CODES.includes(code)) throw new HttpError(400, `Invalid code ${code} (use P, T, E or A)`);
      const cur = this.codes(sid);
      this.db.attendance[sid] = cur.slice(0, -1) + code;
      summary[code]++;
      if (code === 'A') {
        const s = this.studentById.get(sid);
        this.db.messages.push({ id: `MSG-${++this.db.seq.message}`, familyId: s.familyId, studentId: sid, from: 'system', subject: `${s.first} was marked absent today`, body: `${s.first} was marked absent from ${h.name} on ${this.today()}. If this is an excused absence, please reply or call the front office.`, at: new Date(this.now()).toISOString(), kind: 'absence', read: false });
        notified.push(s.first + ' ' + s.last);
      }
    }
    this.audit(u.id, 'attendance.submit', h.id, `${h.name}: ${summary.P} present, ${summary.T} tardy, ${summary.E} excused, ${summary.A} unexcused`);
    this.save();
    return { ok: true, summary, notified };
  }

  // ---------------- gradebook ----------------
  gradebook(u, courseId) {
    const c = this.courseById.get(courseId);
    if (!c) throw new HttpError(404, 'Course not found');
    const own = c.teacherId === u.id || u.role === 'admin';
    if (!own && !this.can(u, 'grades.read')) throw new HttpError(403, 'No access to this gradebook');
    if (u.role === 'teacher' && !own) throw new HttpError(403, 'You can only open gradebooks for courses you teach');
    const asg = (this.assignmentsByCourse.get(c.id) || []).slice().sort((a, b) => a.due.localeCompare(b.due));
    const rows = c.studentIds.map((sid) => {
      const s = this.studentById.get(sid);
      const g = this.courseGrade(c, sid);
      return { ...this.brief(s), accommodations: s.plan?.accommodations || [], scores: Object.fromEntries(asg.map((a) => [a.id, this.db.scores[a.id]?.[sid]])), grade: g, letter: letter(g) };
    }).sort((a, b) => a.last.localeCompare(b.last));
    return { course: { id: c.id, name: c.name, subject: c.subject, grade: c.grade, teacher: this.userName(c.teacherId), canEdit: own }, assignments: asg, rows, today: this.today(), average: round(mean(rows.map((r) => r.grade).filter((g) => g != null)), 1) };
  }

  setScore(u, courseId, assignmentId, studentId, value) {
    const c = this.courseById.get(courseId);
    const a = this.assignmentById.get(assignmentId);
    if (!c || !a || a.courseId !== c.id) throw new HttpError(404, 'Assignment not found in course');
    if (!(u.role === 'admin' || (this.can(u, 'grades.edit') && c.teacherId === u.id))) throw new HttpError(403, 'Only the course teacher can edit grades');
    if (!c.studentIds.includes(studentId)) throw new HttpError(400, 'Student not in course');
    this.db.scores[a.id] ??= {};
    if (value === '' || value === undefined) delete this.db.scores[a.id][studentId];
    else if (value === null || value === 'missing') this.db.scores[a.id][studentId] = null;
    else {
      const n = Number(value);
      if (!Number.isFinite(n) || n < 0 || n > a.points * 1.2) throw new HttpError(400, `Score must be between 0 and ${a.points}`);
      this.db.scores[a.id][studentId] = round(n, 1);
    }
    this.audit(u.id, 'grade.update', `${a.id}/${studentId}`, `${a.title}: ${value === null ? 'missing' : value}`);
    this.save();
    return { ok: true, grade: this.courseGrade(c, studentId) };
  }

  addAssignment(u, courseId, body) {
    const c = this.courseById.get(courseId);
    if (!c) throw new HttpError(404, 'Course not found');
    if (!(u.role === 'admin' || c.teacherId === u.id)) throw new HttpError(403, 'Only the course teacher can add assignments');
    const title = String(body.title || '').trim();
    if (!title) throw new HttpError(400, 'title is required');
    const a = { id: `A-${++this.db.seq.assignment}`, courseId: c.id, title, type: body.type || 'Homework', points: Number(body.points) || 20, due: body.due || nextSchoolDay(this.today(), 2), weight: Number(body.weight) || 1 };
    this.db.assignments.push(a);
    this.index();
    this.audit(u.id, 'assignment.create', a.id, `${c.name}: ${title}`);
    this.save();
    return a;
  }

  addAssessmentColumn(as) {
    const max = as.questions.reduce((a, q) => a + q.points, 0);
    const a = { id: `A-${as.id}`, courseId: as.courseId, title: as.title, type: 'Quiz (AI-graded)', points: max, due: as.due, weight: 2, assessmentId: as.id };
    if (!this.db.assignments.some((x) => x.id === a.id)) this.db.assignments.push(a);
    this.db.scores[a.id] ??= {};
    this.index();
  }

  // ---------------- AI: lesson planner ----------------
  standards(q = {}) {
    const grade = q.grade === undefined || q.grade === '' ? null : Number(q.grade);
    if (q.topic && grade != null && q.subject) return suggestStandards({ grade, subject: q.subject, topic: q.topic });
    return STANDARDS.filter((s) => (!q.subject || s.subject === q.subject) && (grade == null || (grade >= s.grades[0] - 1 && grade <= s.grades[1] + 1)));
  }

  async planLesson(u, body = {}) {
    this.require(u, 'lesson.plan');
    const grade = Number(body.grade);
    if (!Number.isInteger(grade) || grade < 0 || grade > 12) throw new HttpError(400, 'grade must be 0-12 (0 = K)');
    if (!SUBJECTS.includes(body.subject)) throw new HttpError(400, `subject must be one of ${SUBJECTS.join(', ')}`);
    const topic = String(body.topic || '').trim().slice(0, 120);
    if (!topic) throw new HttpError(400, 'topic is required');
    let standard = body.standard ? STANDARDS.find((s) => s.code === body.standard) : null;
    if (!standard) standard = suggestStandards({ grade, subject: body.subject, topic })[0] || null;
    const course = body.courseId ? this.courseById.get(body.courseId) : this.db.courses.find((c) => c.grade === grade && c.subject === body.subject);
    const minutes = Math.min(120, Math.max(20, Number(body.minutes) || 50));
    const notice = this.meter(u, 'lesson');
    const { plan, engine } = await generatePlan({ grade, subject: body.subject, topic, standard, minutes, classProfile: course ? this.classProfile(course) : {} }, { useLlm: llmConfigured() });
    const saved = { id: `LP-${++this.db.seq.lesson}`, ...plan, courseId: course?.id || null, createdBy: u.id, createdAt: new Date(this.now()).toISOString(), engine };
    this.db.lessonPlans.unshift(saved);
    this.audit(u.id, 'ai.lesson', saved.id, `${saved.title} (${standard?.code || 'no standard'})`);
    this.save();
    return { plan: saved, notice };
  }

  lessonPlans(u) {
    this.require(u, 'lesson.plan');
    return this.db.lessonPlans.filter((p) => u.role !== 'teacher' || p.createdBy === u.id).map((p) => ({ ...p, author: this.userName(p.createdBy) }));
  }

  // ---------------- AI: at-risk ----------------
  riskBoard(u, q = {}) {
    this.require(u, 'risk.view');
    const vis = this.visibleIds(u);
    const all = this.riskAll().filter((r) => vis.has(r.studentId));
    const items = all.filter((r) => {
      const s = this.studentById.get(r.studentId);
      return (!q.schoolId || s.schoolId === q.schoolId) && (q.grade == null || q.grade === '' || s.grade === Number(q.grade)) && (q.tier ? r.tier === q.tier : r.tier !== 'low');
    }).sort((a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0) || b.score - a.score).map((r) => {
      const s = this.studentById.get(r.studentId);
      const iv = this.db.interventions.filter((i) => i.studentId === s.id && i.status !== 'closed');
      return { ...r, student: { ...this.brief(s), school: this.sName(s.schoolId) }, delta: r.score - r.prevScore, openInterventions: iv.length };
    });
    return {
      counts: { high: all.filter((r) => r.tier === 'high').length, medium: all.filter((r) => r.tier === 'medium').length, low: all.filter((r) => r.tier === 'low').length, newHigh: all.filter((r) => r.isNew).length },
      items, weekOf: this.db.days.at(-5) || this.today(), lastRun: this.db.riskRuns[0] || null, thresholds: this.db.settings.riskThresholds,
      interventions: this.db.interventions.filter((i) => vis.has(i.studentId)).map((i) => this.interventionView(i)),
    };
  }

  refreshRisk(u) {
    this.require(u, 'risk.view');
    const notice = this.meter(u, 'risk');
    this._cache.delete('risk'); this._cache.delete('riskMap');
    const all = this.riskAll();
    const run = { at: new Date(this.now()).toISOString(), by: u.id, high: all.filter((r) => r.tier === 'high').length, medium: all.filter((r) => r.tier === 'medium').length, students: all.length };
    this.db.riskRuns.unshift(run);
    this.audit(u.id, 'ai.risk', 'network', `Weekly at-risk refresh: ${run.high} high, ${run.medium} medium`);
    this.save();
    return { run, notice };
  }

  interventionView(i) { return { ...i, ownerName: this.userName(i.owner), student: this.brief(this.studentById.get(i.studentId)) }; }

  createIntervention(u, body = {}) {
    this.require(u, 'intervention.manage');
    const s = this.studentFor(u, body.studentId);
    const type = String(body.type || '').trim();
    if (!type) throw new HttpError(400, 'type is required');
    const iv = { id: `IN-${++this.db.seq.intervention}`, studentId: s.id, type, owner: body.owner && this.userById.has(body.owner) ? body.owner : u.id, status: 'open', notes: String(body.notes || '').slice(0, 2000), createdAt: new Date(this.now()).toISOString(), createdBy: u.id, factor: body.factor || null, sharedWithFamily: Boolean(body.shareWithFamily), dueDate: body.dueDate || nextSchoolDay(this.today(), 5) };
    this.db.interventions.unshift(iv);
    if (iv.sharedWithFamily) {
      this.db.messages.push({ id: `MSG-${++this.db.seq.message}`, familyId: s.familyId, studentId: s.id, from: u.id, subject: `Support plan for ${s.first}: ${type}`, body: body.familyMessage || `We've noticed ${s.first} could use some extra support and have started a plan: ${type}. We'd love to partner with you. Please book a conference slot or reply to this message.`, at: iv.createdAt, kind: 'intervention', read: false });
    }
    this.audit(u.id, 'intervention.create', s.id, `${type}${iv.sharedWithFamily ? ' (family notified)' : ''}`);
    this.save();
    return this.interventionView(iv);
  }

  updateIntervention(u, id, body = {}) {
    this.require(u, 'intervention.manage');
    const iv = this.db.interventions.find((i) => i.id === id);
    if (!iv) throw new HttpError(404, 'Intervention not found');
    this.studentFor(u, iv.studentId);
    if (body.status) {
      if (!['open', 'in_progress', 'closed'].includes(body.status)) throw new HttpError(400, 'status must be open, in_progress or closed');
      iv.status = body.status;
    }
    if (body.notes != null) iv.notes = String(body.notes).slice(0, 2000);
    if (body.outcome) iv.outcome = String(body.outcome).slice(0, 500);
    this.audit(u.id, 'intervention.update', iv.id, `${iv.type} → ${iv.status}`);
    this.save();
    return this.interventionView(iv);
  }

  // ---------------- AI: auto-grading ----------------
  assessmentsFor(u) {
    this.require(u, 'grading.review');
    const mine = this.db.assessments.filter((a) => u.role !== 'teacher' || this.courseById.get(a.courseId).teacherId === u.id);
    return mine.map((a) => ({
      id: a.id, title: a.title, course: this.courseById.get(a.courseId).name, courseId: a.courseId, standard: a.standard, due: a.due, questions: a.questions.length,
      submissions: a.submissions.length, pending: a.submissions.filter((s) => s.review.status === 'pending').length,
      flagged: a.submissions.filter((s) => s.review.status === 'pending' && s.ai?.needsReview).length,
      approved: a.submissions.filter((s) => s.review.status !== 'pending').length,
      avgAi: round(mean(a.submissions.filter((s) => s.ai).map((s) => s.ai.pct)), 1),
    }));
  }

  assessmentFor(u, id) {
    this.require(u, 'grading.review');
    const a = this.db.assessments.find((x) => x.id === id);
    if (!a) throw new HttpError(404, 'Assessment not found');
    const c = this.courseById.get(a.courseId);
    if (u.role === 'teacher' && c.teacherId !== u.id) throw new HttpError(403, 'Not your course');
    return a;
  }

  assessment(u, id) {
    const a = this.assessmentFor(u, id);
    return {
      ...a, course: this.courseById.get(a.courseId).name,
      submissions: a.submissions.map((s) => ({ ...s, student: this.brief(this.studentById.get(s.studentId)), accommodations: this.studentById.get(s.studentId).plan?.accommodations || [] }))
        .sort((x, y) => (x.review.status === 'pending' ? 0 : 1) - (y.review.status === 'pending' ? 0 : 1) || (y.ai?.needsReview ? 1 : 0) - (x.ai?.needsReview ? 1 : 0) || x.student.last.localeCompare(y.student.last)),
    };
  }

  regrade(u, id) {
    const a = this.assessmentFor(u, id);
    const pending = a.submissions.filter((s) => s.review.status === 'pending');
    const notice = this.meter(u, 'grading', pending.length);
    for (const s of pending) s.ai = { ...gradeSubmission(a, s.answers), gradedAt: new Date(this.now()).toISOString() };
    this.audit(u.id, 'ai.grading', a.id, `Re-graded ${pending.length} pending responses`);
    this.save();
    return { graded: pending.length, notice };
  }

  reviewSubmission(u, id, studentId, body = {}) {
    const a = this.assessmentFor(u, id);
    const sub = a.submissions.find((s) => s.studentId === studentId);
    if (!sub) throw new HttpError(404, 'Submission not found');
    const max = a.questions.reduce((x, q) => x + q.points, 0);
    let score;
    if (body.action === 'approve') score = sub.ai.score;
    else if (body.action === 'override') {
      const per = body.scores || {};
      score = 0;
      for (const q of a.questions) {
        const v = per[q.id] != null ? Number(per[q.id]) : sub.ai.questions.find((x) => x.questionId === q.id).score;
        if (!Number.isFinite(v) || v < 0 || v > q.points) throw new HttpError(400, `Score for ${q.id} must be 0-${q.points}`);
        score += v;
      }
    } else throw new HttpError(400, 'action must be approve or override');
    sub.review = { status: body.action === 'approve' ? 'approved' : 'overridden', score: round(score, 1), by: u.id, at: new Date(this.now()).toISOString(), comment: String(body.comment || '').slice(0, 500), aiScore: sub.ai.score };
    this.db.scores[`A-${a.id}`][studentId] = round(score, 1);
    this.audit(u.id, `grading.${sub.review.status}`, `${a.id}/${studentId}`, `${score}/${max}${body.action === 'override' ? ` (AI suggested ${sub.ai.score})` : ''}`);
    this.save();
    return sub.review;
  }

  approveConfident(u, id) {
    const a = this.assessmentFor(u, id);
    let n = 0;
    for (const s of a.submissions) {
      if (s.review.status !== 'pending' || s.ai.needsReview) continue;
      s.review = { status: 'approved', score: s.ai.score, by: u.id, at: new Date(this.now()).toISOString(), comment: 'Bulk-approved (high confidence)', aiScore: s.ai.score };
      this.db.scores[`A-${a.id}`][s.studentId] = s.ai.score;
      n++;
    }
    this.audit(u.id, 'grading.bulk_approve', a.id, `Approved ${n} high-confidence AI grades`);
    this.save();
    return { approved: n, remaining: a.submissions.filter((s) => s.review.status === 'pending').length };
  }

  gradeSample(u, id, body = {}) {
    const a = this.assessmentFor(u, id);
    const q = a.questions.find((x) => x.id === body.questionId) || a.questions[0];
    const notice = this.meter(u, 'grading');
    return { result: gradeResponse(q, String(body.text || '').slice(0, 4000)), notice };
  }

  // ---------------- AI: tutor ----------------
  guardedFor(sid) {
    const courseIds = new Set((this.coursesByStudent.get(sid) || []).map((c) => c.id));
    return this.db.assessments.filter((a) => courseIds.has(a.courseId)).flatMap((a) => a.questions.map((q) => ({ title: a.title, prompt: q.prompt, modelAnswer: q.modelAnswer })));
  }

  logTutor(s, question, res, at) {
    const log = { id: `TL-${++this.db.seq.tutor}`, studentId: s.id, courseId: res.courseId, at: at || new Date(this.now()).toISOString(), question, reply: res.reply, flags: res.flags, topic: res.topic?.title || null, engine: res.engine, guardrail: res.guardrail };
    this.db.tutorLogs.unshift(log);
    return log;
  }

  async tutorAsk(u, body = {}) {
    this.require(u, 'tutor.use');
    const s = this.student(u.studentId);
    const question = String(body.question || '').trim().slice(0, 1000);
    if (!question) throw new HttpError(400, 'question is required');
    const notice = this.meter(u, 'tutor');
    const res = await tutorRespond({ question, student: s, courses: this.coursesByStudent.get(s.id), guarded: this.guardedFor(s.id), useLlm: llmConfigured() });
    const log = this.logTutor(s, question, res);
    if (res.flags.includes('answer_seeking') || res.flags.includes('assessment_match')) this.audit(u.id, 'tutor.guardrail', s.id, res.guardrail);
    this.save();
    return { ...log, notice };
  }

  tutorLogs(u, q = {}) {
    if (u.role === 'student') return { items: this.db.tutorLogs.filter((l) => l.studentId === u.studentId).slice(0, 50) };
    this.require(u, 'tutor.logs');
    const vis = this.visibleIds(u);
    const myCourses = u.role === 'teacher' ? new Set(this.teacherCourses(u).map((c) => c.id)) : null;
    const items = this.db.tutorLogs.filter((l) => vis.has(l.studentId) && (!myCourses || !l.courseId || myCourses.has(l.courseId)) && (!q.flagged || l.flags.length)).slice(0, 200).map((l) => ({ ...l, student: this.brief(this.studentById.get(l.studentId)), course: l.courseId ? this.courseById.get(l.courseId)?.name : null }));
    return { items, flagged: items.filter((l) => l.flags.length).length };
  }

  // ---------------- AI: ask your institution ----------------
  insightsData(u) {
    const vis = this.visibleIds(u);
    const self = this;
    return {
      today: this.today(), schools: this.db.schools, courses: this.db.courses.filter((c) => c.studentIds.some((id) => vis.has(id))).map((c) => ({ ...c, studentIds: c.studentIds.filter((id) => vis.has(id)) })),
      applicants: this.db.applicants, chronicPct: this.db.settings.chronicAbsence,
      students: () => this.db.students.filter((s) => vis.has(s.id)),
      student: (id) => this.studentById.get(id),
      family: (id) => this.familyById.get(id),
      userName: (id) => this.userName(id),
      attendance: (s, n) => this.attendance(s, n),
      attendanceByWeek: (st, n) => this.attendanceByWeek(st, n),
      courseGrade: (c, sid) => this.courseGrade(c, sid),
      missingFor: (sid, n, courses) => this.missingFor(sid, n, courses),
      risk: () => this.riskAll().filter((r) => vis.has(r.studentId)),
      invoices: () => self.invoices().filter((i) => vis.has(i.studentId)),
    };
  }

  async ask(u, question) {
    this.require(u, 'insights.ask');
    const q = String(question || '').trim().slice(0, 500);
    if (!q) throw new HttpError(400, 'question is required');
    const notice = this.meter(u, 'insights');
    const res = await askInstitution(q, this.insightsData(u), { useLlm: llmConfigured() });
    if (res.spec.metric && u.role === 'finance' && !FINANCE_METRICS.includes(res.spec.metric)) throw new HttpError(403, `The business office role can query ${FINANCE_METRICS.join(', ')} only. Student academic records are restricted.`);
    if (res.spec.metric && ['tuition'].includes(res.spec.metric) && !this.can(u, 'finance.view')) throw new HttpError(403, 'Tuition data is restricted to the business office and administrators.');
    this.audit(u.id, 'ai.insights', 'query', q);
    this.save();
    return { question: q, ...res, notice };
  }

  async insightsCsv(u, question) {
    this.require(u, 'insights.ask');
    const res = await askInstitution(String(question || ''), this.insightsData(u), { useLlm: false });
    if (res.spec.metric && u.role === 'finance' && !FINANCE_METRICS.includes(res.spec.metric)) throw new HttpError(403, 'Restricted');
    this.audit(u.id, 'export.csv', 'insights', question);
    this.save();
    return toCsv(res.columns || [], res.rows || []);
  }

  // ---------------- admissions ----------------
  admissions(u) {
    this.require(u, 'admissions.manage');
    return { stages: STAGES, items: this.db.applicants.map((a) => ({ ...a, school: this.sName(a.schoolId), gradeLabel: gradeLabel(a.grade) })) };
  }

  addApplicant(u, body = {}) {
    this.require(u, 'admissions.manage');
    const grade = Number(body.grade);
    if (!body.first || !body.last || !Number.isInteger(grade) || grade < 0 || grade > 12) throw new HttpError(400, 'first, last and grade (0-12) are required');
    const a = { id: `AP-${++this.db.seq.applicant}`, first: String(body.first), last: String(body.last), grade, schoolId: schoolForGrade(grade).id, stage: 'inquiry', guardian: String(body.guardian || `Guardian ${body.last}`), email: String(body.email || `family.${String(body.last).toLowerCase()}@example.com`), source: body.source || 'Website', createdAt: this.today(), entryTerm: body.entryTerm || 'Fall 2027', notes: String(body.notes || ''), history: [] };
    this.db.applicants.unshift(a);
    this.audit(u.id, 'admissions.create', a.id, `${a.first} ${a.last} (grade ${gradeLabel(grade)})`);
    this.save();
    return a;
  }

  moveApplicant(u, id, stage) {
    this.require(u, 'admissions.manage');
    const a = this.db.applicants.find((x) => x.id === id);
    if (!a) throw new HttpError(404, 'Applicant not found');
    if (!STAGES.includes(stage)) throw new HttpError(400, `stage must be one of ${STAGES.join(', ')}`);
    if (a.stage === 'enrolled') throw new HttpError(409, 'Applicant is already enrolled');
    if (stage === 'enrolled') return this.enrollApplicant(u, a);
    a.history.push({ from: a.stage, to: stage, at: new Date(this.now()).toISOString(), by: u.id });
    a.stage = stage;
    this.audit(u.id, 'admissions.stage', a.id, `${a.first} ${a.last} → ${stage}`);
    this.save();
    return a;
  }

  /** One click from offer to student record: family, homeroom, courses and first invoice. */
  enrollApplicant(u, a) {
    const d = this.db;
    const fam = { id: `F-${++d.seq.family}`, name: a.last, guardians: [{ name: a.guardian, relation: 'Parent', email: a.email, phone: '(555) 010-0000' }], studentIds: [] };
    const s = { id: `S-${++d.seq.student}`, first: a.first, last: a.last, grade: a.grade, schoolId: a.schoolId, familyId: fam.id, ell: false, plan: null, enrolledAt: this.today(), status: 'active', homeroomId: `HR-${a.grade}` };
    fam.studentIds.push(s.id);
    d.families.push(fam);
    d.students.push(s);
    // New students start with no attendance history: mark prior term days as not enrolled ('-').
    d.attendance[s.id] = '-'.repeat(d.days.length);
    d.homerooms.find((h) => h.id === s.homeroomId).studentIds.push(s.id);
    for (const c of d.courses.filter((x) => x.grade === a.grade)) c.studentIds.push(s.id);
    const sch = SCHOOLS.find((x) => x.id === s.schoolId);
    const amount = round(sch.annualTuition / 2, 0) + 500;
    d.invoices.push({ id: `INV-${++d.seq.invoice}`, familyId: fam.id, studentId: s.id, title: `Enrollment & Term 2 · ${s.first}`, lines: [{ desc: 'Winter term tuition (50%)', amount: amount - 500 }, { desc: 'Enrollment deposit', amount: 500 }], amount, issued: this.today(), due: addDays(this.today(), 21), payments: [], reminders: [] });
    d.messages.push({ id: `MSG-${++d.seq.message}`, familyId: fam.id, studentId: s.id, from: u.id, subject: `Welcome to ${sch.name}!`, body: `We're delighted to welcome ${s.first} to ${sch.name}. Your parent portal is ready, and the first invoice is available.`, at: new Date(this.now()).toISOString(), kind: 'note', read: false });
    a.history.push({ from: a.stage, to: 'enrolled', at: new Date(this.now()).toISOString(), by: u.id });
    a.stage = 'enrolled';
    a.studentId = s.id;
    this.index();
    this.audit(u.id, 'admissions.enroll', s.id, `${s.first} ${s.last} enrolled in grade ${gradeLabel(s.grade)} at ${sch.name}`);
    this.save();
    return { ...a, enrolledStudent: this.brief(s) };
  }

  // ---------------- finance ----------------
  finance(u, q = {}) {
    if (!this.can(u, 'finance.view')) throw new HttpError(403, 'Finance is restricted to the business office and administrators');
    const inv = this.invoices();
    const billed = inv.reduce((a, i) => a + i.amount, 0);
    const collected = inv.reduce((a, i) => a + i.paid, 0);
    const aging = { current: 0, d1_30: 0, d31_60: 0, d60: 0 };
    for (const i of inv) {
      if (i.balance <= 0) continue;
      if (!i.overdue) aging.current += i.balance;
      else if (i.daysOverdue <= 30) aging.d1_30 += i.balance;
      else if (i.daysOverdue <= 60) aging.d31_60 += i.balance;
      else aging.d60 += i.balance;
    }
    const byFamily = new Map();
    for (const i of inv.filter((x) => x.overdue)) {
      const f = byFamily.get(i.familyId) || { familyId: i.familyId, family: this.familyById.get(i.familyId).name, guardian: this.familyById.get(i.familyId).guardians[0].name, balance: 0, invoices: [], daysOverdue: 0, lastReminder: null };
      f.balance += i.balance; f.invoices.push(i.id); f.daysOverdue = Math.max(f.daysOverdue, i.daysOverdue);
      const lr = i.reminders.at(-1); if (lr && (!f.lastReminder || lr > f.lastReminder)) f.lastReminder = lr;
      byFamily.set(i.familyId, f);
    }
    const text = (q.q || '').toLowerCase();
    const list = inv.filter((i) => (!q.status || i.status === q.status) && (!text || `${i.id} ${i.title} ${this.familyById.get(i.familyId).name}`.toLowerCase().includes(text)))
      .sort((a, b) => b.daysOverdue - a.daysOverdue || b.balance - a.balance).slice(0, 200)
      .map((i) => ({ ...i, family: this.familyById.get(i.familyId).name, student: this.brief(this.studentById.get(i.studentId)) }));
    return {
      kpis: { billed: round(billed, 0), collected: round(collected, 0), outstanding: round(billed - collected, 0), collectedPct: pct(collected, billed), overdue: round(aging.d1_30 + aging.d31_60 + aging.d60, 0), overdueFamilies: byFamily.size },
      aging: Object.fromEntries(Object.entries(aging).map(([k, v]) => [k, round(v, 0)])),
      overdueFamilies: [...byFamily.values()].sort((a, b) => b.balance - a.balance),
      invoices: list,
      payments: inv.flatMap((i) => i.payments.map((p) => ({ ...p, invoiceId: i.id, family: this.familyById.get(i.familyId).name }))).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12),
    };
  }

  recordPayment(u, invoiceId, body = {}) {
    const raw = this.db.invoices.find((i) => i.id === invoiceId);
    if (!raw) throw new HttpError(404, 'Invoice not found');
    const isParent = u.role === 'parent';
    if (isParent) { if (raw.familyId !== u.familyId) throw new HttpError(403, 'Not your invoice'); }
    else this.require(u, 'finance.edit');
    const v = this.invoiceView(raw);
    const amount = round(Number(body.amount ?? v.balance), 2);
    if (!(amount > 0) || amount > v.balance + 0.01) throw new HttpError(400, `Amount must be between 0 and the balance (${money(v.balance)})`);
    raw.payments.push({ amount, date: this.today(), method: isParent ? 'Card (online, demo)' : body.method || 'Check' });
    this.audit(u.id, 'finance.payment', raw.id, `${money(amount)} via ${raw.payments.at(-1).method}`);
    this.save();
    return this.invoiceView(raw);
  }

  sendReminders(u, body = {}) {
    this.require(u, 'finance.remind');
    const targets = this.invoices().filter((i) => i.overdue && (!body.invoiceIds || body.invoiceIds.includes(i.id)));
    const byFam = new Map();
    for (const i of targets) { if (!byFam.has(i.familyId)) byFam.set(i.familyId, []); byFam.get(i.familyId).push(i); }
    for (const [fid, list] of byFam) {
      const total = list.reduce((a, i) => a + i.balance, 0);
      const fam = this.familyById.get(fid);
      this.db.messages.push({ id: `MSG-${++this.db.seq.message}`, familyId: fid, studentId: list[0].studentId, from: u.id, subject: `Tuition reminder: ${money(total)} past due`, body: `Dear ${fam.guardians[0].name}, our records show ${money(total)} past due (${list.map((i) => i.id).join(', ')}). You can pay online in the parent portal or contact the business office to set up a payment plan.`, at: new Date(this.now()).toISOString(), kind: 'reminder', read: false });
      for (const i of list) this.db.invoices.find((x) => x.id === i.id).reminders.push(this.today());
    }
    this.audit(u.id, 'finance.reminders', 'families', `Sent ${byFam.size} tuition reminders`);
    this.save();
    return { families: byFam.size, invoices: targets.length };
  }

  invoicesCsv(u) {
    if (!this.can(u, 'finance.view')) throw new HttpError(403, 'Restricted');
    const cols = ['id', 'family', 'student', 'title', 'issued', 'due', 'amount', 'paid', 'balance', 'status', 'daysOverdue'].map((k) => ({ key: k, label: k }));
    this.audit(u.id, 'export.csv', 'invoices', 'Invoice export');
    this.save();
    return toCsv(cols, this.invoices().map((i) => ({ ...i, family: this.familyById.get(i.familyId).name, student: `${this.studentById.get(i.studentId).first} ${this.studentById.get(i.studentId).last}` })));
  }

  // ---------------- communications, portal, conferences ----------------
  announcementsFor(u) {
    let scope = null;
    if (u.role === 'parent') scope = new Set(this.familyById.get(u.familyId).studentIds.map((id) => this.studentById.get(id).schoolId));
    if (u.role === 'student') scope = new Set([this.studentById.get(u.studentId).schoolId]);
    if (u.role === 'teacher') scope = new Set([u.schoolId]);
    return this.db.announcements.filter((a) => a.audience === 'all' || !scope || scope.has(a.audience)).sort((a, b) => b.at.localeCompare(a.at)).map((a) => ({ ...a, byName: this.userName(a.by), audienceName: a.audience === 'all' ? 'All families' : this.db.schools.find((s) => s.id === a.audience)?.name }));
  }

  postAnnouncement(u, body = {}) {
    this.require(u, 'comms.send');
    const title = String(body.title || '').trim();
    if (!title) throw new HttpError(400, 'title is required');
    const audience = body.audience === 'all' || this.db.schools.some((s) => s.id === body.audience) ? body.audience : 'all';
    const a = { id: `N-${++this.db.seq.announcement}`, title, body: String(body.body || '').slice(0, 4000), audience, by: u.id, at: new Date(this.now()).toISOString() };
    this.db.announcements.unshift(a);
    this.audit(u.id, 'comms.announcement', a.id, title);
    this.save();
    return a;
  }

  messagesFor(u, q = {}) {
    if (u.role === 'parent') return this.db.messages.filter((m) => m.familyId === u.familyId).sort((a, b) => b.at.localeCompare(a.at)).map((m) => this.msgView(m));
    this.require(u, 'comms.send');
    const vis = this.visibleIds(u);
    return this.db.messages.filter((m) => vis.has(m.studentId) && (!q.kind || m.kind === q.kind)).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 100).map((m) => this.msgView(m));
  }
  msgView(m) { return { ...m, fromName: m.from === 'system' ? 'Praxis (automated)' : this.userName(m.from), family: this.familyById.get(m.familyId)?.name, student: m.studentId ? this.brief(this.studentById.get(m.studentId)) : null }; }

  sendMessage(u, body = {}) {
    this.require(u, 'comms.send');
    const s = this.studentFor(u, body.studentId);
    const subject = String(body.subject || '').trim();
    if (!subject) throw new HttpError(400, 'subject is required');
    const m = { id: `MSG-${++this.db.seq.message}`, familyId: s.familyId, studentId: s.id, from: u.id, subject, body: String(body.body || '').slice(0, 4000), at: new Date(this.now()).toISOString(), kind: 'note', read: false };
    this.db.messages.push(m);
    this.audit(u.id, 'comms.message', s.familyId, subject);
    this.save();
    return this.msgView(m);
  }

  slotView(s) {
    const st = s.studentId ? this.studentById.get(s.studentId) : null;
    return { ...s, teacher: this.userName(s.teacherId), family: s.familyId ? this.familyById.get(s.familyId)?.name : null, student: st ? this.brief(st) : null };
  }

  bookSlot(u, slotId, body = {}) {
    if (u.role !== 'parent') throw new HttpError(403, 'Only guardians book conference slots');
    const slot = this.db.slots.find((s) => s.id === slotId);
    if (!slot) throw new HttpError(404, 'Slot not found');
    if (slot.familyId) throw new HttpError(409, 'That slot was just taken. Please pick another.');
    const fam = this.familyById.get(u.familyId);
    const sid = body.studentId || fam.studentIds[0];
    if (!fam.studentIds.includes(sid)) throw new HttpError(403, 'Not your child');
    if (this.db.slots.some((s) => s.familyId === fam.id && s.teacherId === slot.teacherId && s.studentId === sid)) throw new HttpError(409, 'You already have a conference with this teacher');
    slot.familyId = fam.id;
    slot.studentId = sid;
    slot.bookedAt = new Date(this.now()).toISOString();
    this.audit(u.id, 'conference.book', slot.id, `${fam.name} family with ${this.userName(slot.teacherId)}`);
    this.save();
    return this.slotView(slot);
  }

  cancelSlot(u, slotId) {
    const slot = this.db.slots.find((s) => s.id === slotId);
    if (!slot) throw new HttpError(404, 'Slot not found');
    if (!(u.role === 'admin' || slot.teacherId === u.id || (u.role === 'parent' && slot.familyId === u.familyId))) throw new HttpError(403, 'Not your booking');
    slot.familyId = null; slot.studentId = null; slot.bookedAt = null;
    this.audit(u.id, 'conference.cancel', slot.id, 'Booking cancelled');
    this.save();
    return this.slotView(slot);
  }

  conferences(u) {
    if (u.role === 'teacher') return { slots: this.db.slots.filter((s) => s.teacherId === u.id).map((s) => this.slotView(s)) };
    if (u.role === 'admin') return { slots: this.db.slots.map((s) => this.slotView(s)) };
    throw new HttpError(403, 'No access');
  }

  /** One login, every child: grades, attendance, bus/tuition, messages and conference booking. */
  portal(u) {
    if (u.role !== 'parent') throw new HttpError(403, 'The parent portal is for guardians');
    const fam = this.familyById.get(u.familyId);
    const children = fam.studentIds.map((sid) => {
      const p = this.studentProfile(u, sid);
      const teacherIds = new Set(p.courses.map((c) => c.teacherId).concat(this.db.homerooms.find((h) => h.id === this.studentById.get(sid).homeroomId).teacherId));
      return {
        ...p,
        upcoming: p.courses.flatMap((c) => c.assignments.filter((a) => a.future).map((a) => ({ ...a, course: c.name }))).sort((a, b) => a.due.localeCompare(b.due)),
        missing: p.courses.flatMap((c) => c.assignments.filter((a) => a.score === null).map((a) => ({ ...a, course: c.name }))),
        supports: this.db.interventions.filter((i) => i.studentId === sid && i.sharedWithFamily).map((i) => ({ type: i.type, status: i.status, createdAt: i.createdAt, owner: this.userName(i.owner) })),
        slots: this.db.slots.filter((s) => teacherIds.has(s.teacherId) && (!s.familyId || s.familyId === fam.id)).map((s) => this.slotView(s)),
      };
    });
    const inv = this.invoices().filter((i) => i.familyId === fam.id);
    return { family: { id: fam.id, name: fam.name, guardians: fam.guardians }, children, invoices: inv, balance: round(inv.reduce((a, i) => a + i.balance, 0), 2), messages: this.messagesFor(u), announcements: this.announcementsFor(u) };
  }

  markRead(u, id) {
    const m = this.db.messages.find((x) => x.id === id);
    if (!m || (u.role === 'parent' && m.familyId !== u.familyId)) throw new HttpError(404, 'Message not found');
    m.read = true;
    this.save();
    return { ok: true };
  }

  studentHome(u) {
    if (u.role !== 'student') throw new HttpError(403, 'Student view only');
    const p = this.studentProfile(u, u.studentId);
    return { ...p, upcoming: p.courses.flatMap((c) => c.assignments.filter((a) => a.future).map((a) => ({ ...a, course: c.name }))), tutor: this.db.tutorLogs.filter((l) => l.studentId === u.studentId).slice(0, 20), announcements: this.announcementsFor(u) };
  }

  // ---------------- compliance reports ----------------
  report(u, type, q = {}) {
    this.require(u, 'reports.run');
    if (u.role === 'finance' && type !== 'finance-aging') throw new HttpError(403, 'The business office can run finance reports only');
    const t0 = performance.now();
    const rep = buildReport(type, this, q);
    rep.ms = round(performance.now() - t0, 1);
    rep.generatedBy = u.name;
    this.audit(u.id, 'report.run', type, `${rep.title} (${rep.ms} ms)`);
    this.save();
    return rep;
  }
  reportHtml(u, type, q) { return renderReportHtml(this.report(u, type, q), this.db.network); }
  reportCsv(u, type, q) { const r = this.report(u, type, q); const s = r.sections[Number(q.section) || 0]; return toCsv(s.columns, s.rows); }

  // ---------------- settings & audit ----------------
  updateSettings(u, body = {}) {
    this.require(u, 'settings.edit');
    const a = this.db.settings.ai;
    if (body.monthlyQuota != null) { const n = Number(body.monthlyQuota); if (!(n >= 100)) throw new HttpError(400, 'monthlyQuota must be ≥ 100'); a.monthlyQuota = Math.round(n); }
    if (body.hardCapEnabled != null) a.hardCapEnabled = Boolean(body.hardCapEnabled);
    if (body.userCaps) for (const [id, cap] of Object.entries(body.userCaps)) {
      if (!this.userById.has(id)) continue;
      if (cap === null || cap === '') delete a.userCaps[id];
      else a.userCaps[id] = Math.max(0, Math.round(Number(cap)) || 0);
    }
    if (body.riskThresholds) {
      const { high, medium } = body.riskThresholds;
      if (!(high > medium && medium > 0 && high <= 100)) throw new HttpError(400, 'Require 0 < medium < high ≤ 100');
      this.db.settings.riskThresholds = { high: Number(high), medium: Number(medium) };
    }
    this.audit(u.id, 'settings.update', 'settings', JSON.stringify(body).slice(0, 200));
    this.save();
    return { ai: this.aiUsage(), riskThresholds: this.db.settings.riskThresholds };
  }

  auditLog(u, q = {}) {
    this.require(u, 'audit.view');
    const items = this.db.audit.filter((a) => (!q.action || a.action.startsWith(q.action)) && (!q.actor || a.actor === q.actor)).slice(0, Number(q.limit) || 200).map((a) => ({ ...a, actorName: a.actor === 'system' ? 'System' : this.userName(a.actor) }));
    return { items };
  }
}
