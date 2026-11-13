// "Ask your institution": natural-language questions → a structured query
// spec → results computed from institutional records. The language model (if
// any) only translates the question into the spec; every number comes from
// the local executor, so answers are always traceable to records.
import { gradeLabel, round, pct, money, mean } from '../util.js';
import { complete, parseJson } from '../llm.js';

export const METRICS = ['attendance', 'absences', 'chronic', 'grades', 'missing', 'risk', 'tuition', 'admissions', 'plans', 'enrollment'];
export const GROUPS = ['school', 'grade', 'subject', 'course', 'teacher', 'stage', 'week', 'student', 'family', 'type'];

export const SUGGESTED = [
  'Attendance rate by school this month',
  'Which grade 7 students have more than 3 absences in the last 3 weeks?',
  'Chronic absenteeism by school this term',
  'Average grade by subject at the high school',
  'Students failing math in grade 9',
  'High-risk students at Harborview Middle',
  'Outstanding tuition by school',
  'Which families are overdue on tuition?',
  'Admissions pipeline by stage',
  'IEP and 504 plans by school',
  'Missing assignments by course in grade 7',
  'Enrollment by grade',
];

const SCHOOL_RE = [[/\belementary\b|\belem\b/, 'sch-elem'], [/\bmiddle\b/, 'sch-ms'], [/\bhigh school\b|\bharborview high\b|\bat (the )?high\b|\bhs\b/, 'sch-hs']];
const SUBJECT_RE = [[/\bmath\b|algebra|geometry|calculus/, 'Math'], [/\bela\b|english|reading|writing/, 'ELA'], [/science|biology|chemistry|physics/, 'Science'], [/social studies|history|government|economics|civics/, 'Social Studies']];

/** Deterministic parser. Returns a spec, or { metric: null } if unsupported. */
export function parseQuestion(question) {
  const q = ` ${String(question).toLowerCase().replace(/[?!]/g, ' ')} `;
  const spec = { metric: null, groupBy: null, list: false, filters: {}, window: null };

  if (/at[- ]?risk|\brisk\b|early warning/.test(q)) spec.metric = 'risk';
  else if (/chronic/.test(q)) spec.metric = 'chronic';
  else if (/tuition|balance|\bowe|outstanding|overdue|invoice|unpaid|payment|collected|revenue|receivable/.test(q)) spec.metric = 'tuition';
  else if (/applicant|admission|inquir|pipeline|prospective/.test(q)) spec.metric = 'admissions';
  else if (/\biep\b|\b504\b|special ed|accommodation|sped/.test(q)) spec.metric = 'plans';
  else if (/missing (work|assignment)|missing/.test(q)) spec.metric = 'missing';
  else if (/absen|absent|missed (school|days|class)/.test(q)) spec.metric = 'absences';
  else if (/attendance|tard|present/.test(q)) spec.metric = 'attendance';
  else if (/enrol|how many students|student count|headcount|number of students|class size/.test(q)) spec.metric = 'enrollment';
  else if (/grade[s]? (average|avg)|average|\bavg\b|gpa|score|failing|passing|performance|achievement|grades\b|marks/.test(q) || SUBJECT_RE.some(([re]) => re.test(q))) spec.metric = 'grades';

  if (/\b(by|per|each|across) school/.test(q)) spec.groupBy = 'school';
  else if (/\b(by|per|each) grade( level)?\b/.test(q)) spec.groupBy = 'grade';
  else if (/\b(by|per|each) subject/.test(q)) spec.groupBy = 'subject';
  else if (/\b(by|per|each) (course|class)/.test(q)) spec.groupBy = 'course';
  else if (/\b(by|per|each) teacher/.test(q)) spec.groupBy = 'teacher';
  else if (/\b(by|per) stage|pipeline|funnel/.test(q)) spec.groupBy = 'stage';
  else if (/\b(by|per|each) (week|day)|trend|over time|weekly/.test(q)) spec.groupBy = 'week';
  else if (/\b(by|per) (type|plan)/.test(q)) spec.groupBy = 'type';
  if (/\bwhich\b|\bwho\b|\blist\b|\bnames?\b|show me (the )?(students|families)|students (with|who|failing)|families (with|who)/.test(q)) spec.list = true;

  for (const [re, id] of SCHOOL_RE) if (re.test(q.replace(/high[- ]risk/g, ''))) { spec.filters.schoolId = id; break; }
  const g = q.match(/\bgrade (\d{1,2})\b|\b(\d{1,2})(st|nd|rd|th)[- ]grade|\b(\d{1,2})(st|nd|rd|th) graders?/);
  if (g) spec.filters.grade = Number(g[1] || g[2] || g[4]);
  else if (/kindergarten/.test(q)) spec.filters.grade = 0;
  for (const [re, s] of SUBJECT_RE) if (re.test(q)) { spec.filters.subject = s; break; }
  const gt = q.match(/(more than|over|above|greater than|at least|>=?)\s*\$?(\d+(\.\d+)?)/);
  const lt = q.match(/(less than|under|below|fewer than|<)\s*\$?(\d+(\.\d+)?)/);
  if (gt) spec.filters.threshold = { op: gt[1] === 'at least' || gt[1] === '>=' ? 'gte' : 'gt', value: Number(gt[2]) };
  else if (lt) spec.filters.threshold = { op: 'lt', value: Number(lt[2]) };
  if (/failing/.test(q)) { spec.filters.threshold = { op: 'lt', value: 60 }; spec.list = true; }
  if (/high[- ]risk/.test(q)) spec.filters.tier = 'high';
  else if (/medium[- ]risk|moderate/.test(q)) spec.filters.tier = 'medium';
  if (/overdue|late|delinquent/.test(q)) spec.filters.overdue = true;
  if (/upcoming|due for review|review/.test(q)) spec.filters.reviews = true;

  const n = q.match(/last (\d+) (school )?days/);
  const w = q.match(/last (\d+) weeks/);
  if (/\btoday\b/.test(q)) spec.window = { days: 1, label: 'today' };
  else if (n) spec.window = { days: Number(n[1]), label: `last ${n[1]} school days` };
  else if (w) spec.window = { days: Number(w[1]) * 5, label: `last ${w[1]} weeks` };
  else if (/this week|past week|last week/.test(q)) spec.window = { days: 5, label: 'this week' };
  else if (/this month|past month|last month|30 days/.test(q)) spec.window = { days: 21, label: 'last 30 days' };
  else if (/this term|term|semester|this year|year to date|ytd/.test(q)) spec.window = { days: 999, label: 'this term' };
  return spec;
}

export function describeSpec(spec, d) {
  if (!spec.metric) return 'Not recognized';
  const parts = [`metric: ${spec.metric}`];
  if (spec.list) parts.push('as a list of records');
  else if (spec.groupBy) parts.push(`grouped by ${spec.groupBy}`);
  const f = spec.filters || {};
  if (f.schoolId) parts.push(`school = ${d.schools.find((s) => s.id === f.schoolId)?.name}`);
  if (f.grade != null) parts.push(`grade = ${gradeLabel(f.grade)}`);
  if (f.subject) parts.push(`subject = ${f.subject}`);
  if (f.threshold) parts.push(`${{ gt: '>', gte: '≥', lt: '<' }[f.threshold.op]} ${f.threshold.value}`);
  if (f.tier) parts.push(`risk tier = ${f.tier}`);
  if (f.overdue) parts.push('overdue only');
  if (spec.window) parts.push(`window: ${spec.window.label}`);
  return parts.join(' · ');
}

const cmp = (t, v) => !t || (t.op === 'gt' ? v > t.value : t.op === 'gte' ? v >= t.value : v < t.value);
const sname = (d, id) => d.schools.find((s) => s.id === id)?.short || id;
const studentRow = (d, s) => ({ studentId: s.id, student: `${s.first} ${s.last}`, grade: gradeLabel(s.grade), school: sname(d, s.schoolId) });
const STUDENT_COLS = [{ key: 'student', label: 'Student', link: 'studentId' }, { key: 'grade', label: 'Grade' }, { key: 'school', label: 'School' }];

function keyOf(d, s, by) {
  if (by === 'school') return sname(d, s.schoolId);
  if (by === 'grade') return `Grade ${gradeLabel(s.grade)}`;
  return 'All students';
}

/** Execute a spec against the data provider `d` (see service.insightsData()). */
export function executeSpec(spec, d) {
  const f = spec.filters || {};
  const students = d.students().filter((s) => (!f.schoolId || s.schoolId === f.schoolId) && (f.grade == null || s.grade === f.grade));
  const win = spec.window?.days || null;

  switch (spec.metric) {
    case 'attendance': {
      const by = spec.groupBy === 'week' ? 'week' : spec.groupBy === 'grade' ? 'grade' : f.grade != null ? 'grade' : 'school';
      const days = win || 21;
      if (by === 'week') {
        const rows = d.attendanceByWeek(students, days === 999 ? 45 : Math.max(days, 10)).map((w) => ({ group: `Week of ${w.week}`, rate: w.rate, absences: w.absences, tardies: w.tardies }));
        return { columns: [{ key: 'group', label: 'Week' }, { key: 'rate', label: 'Attendance %', fmt: 'pct' }, { key: 'absences', label: 'Absences' }, { key: 'tardies', label: 'Tardies' }], rows, chart: { label: 'group', value: 'rate', fmt: 'pct', kind: 'line' }, answer: `Weekly attendance ranged from ${Math.min(...rows.map((r) => r.rate))}% to ${Math.max(...rows.map((r) => r.rate))}%; latest week ${rows.at(-1)?.rate}%.` };
      }
      const groups = new Map();
      for (const s of students) {
        const k = keyOf(d, s, by);
        const a = d.attendance(s, days);
        const g = groups.get(k) || { group: k, students: 0, taken: 0, present: 0, absences: 0, tardies: 0 };
        g.students++; g.taken += a.taken; g.present += a.present; g.absences += a.absences; g.tardies += a.tardies;
        groups.set(k, g);
      }
      const rows = [...groups.values()].map((g) => ({ ...g, rate: pct(g.present, g.taken) }));
      const all = rows.reduce((a, r) => ({ p: a.p + r.present, t: a.t + r.taken }), { p: 0, t: 0 });
      const low = [...rows].sort((a, b) => a.rate - b.rate)[0];
      return { columns: [{ key: 'group', label: by === 'grade' ? 'Grade' : 'School' }, { key: 'students', label: 'Students' }, { key: 'rate', label: 'Attendance %', fmt: 'pct' }, { key: 'absences', label: 'Absences' }, { key: 'tardies', label: 'Tardies' }], rows, chart: { label: 'group', value: 'rate', fmt: 'pct' }, answer: `Attendance is **${pct(all.p, all.t)}%** across ${students.length} students (${spec.window?.label || 'last 30 days'}). Lowest: **${low?.group}** at ${low?.rate}%.` };
    }
    case 'absences': {
      const days = win || 15;
      const t = f.threshold || { op: 'gt', value: 3 };
      const rows = students.map((s) => ({ ...studentRow(d, s), ...d.attendance(s, days) })).filter((r) => cmp(t, r.absences)).sort((a, b) => b.absences - a.absences);
      if (spec.groupBy && !spec.list) {
        const m = new Map();
        for (const r of students.map((s) => ({ s, a: d.attendance(s, days) }))) { const k = keyOf(d, r.s, spec.groupBy); m.set(k, (m.get(k) || 0) + r.a.absences); }
        const gr = [...m].map(([group, absences]) => ({ group, absences }));
        return { columns: [{ key: 'group', label: spec.groupBy }, { key: 'absences', label: 'Total absences' }], rows: gr, chart: { label: 'group', value: 'absences' }, answer: `${gr.reduce((a, r) => a + r.absences, 0)} absences recorded (${spec.window?.label || 'last 3 weeks'}).` };
      }
      return { columns: [...STUDENT_COLS, { key: 'absences', label: 'Absences' }, { key: 'unexcused', label: 'Unexcused' }, { key: 'tardies', label: 'Tardies' }, { key: 'rate', label: 'Attendance %', fmt: 'pct' }], rows, answer: `**${rows.length}** student${rows.length === 1 ? '' : 's'} with ${{ gt: 'more than', gte: 'at least', lt: 'fewer than' }[t.op]} ${t.value} absences (${spec.window?.label || 'last 3 weeks'}).` };
    }
    case 'chronic': {
      const days = win || 999;
      const rows = students.map((s) => ({ ...studentRow(d, s), ...d.attendance(s, days) })).map((r) => ({ ...r, missedPct: round(100 - r.rate, 1) })).filter((r) => r.missedPct >= d.chronicPct * 100);
      if (spec.list) return { columns: [...STUDENT_COLS, { key: 'absences', label: 'Absences' }, { key: 'missedPct', label: '% days missed', fmt: 'pct' }], rows: rows.sort((a, b) => b.missedPct - a.missedPct), answer: `**${rows.length}** students are chronically absent (missed ≥${d.chronicPct * 100}% of days, ${spec.window?.label || 'this term'}).` };
      const by = spec.groupBy || 'school';
      const m = new Map();
      for (const s of students) { const k = keyOf(d, s, by); const g = m.get(k) || { group: k, students: 0, chronic: 0 }; g.students++; m.set(k, g); }
      for (const r of rows) m.get(keyOf(d, students.find((s) => s.id === r.studentId), by)).chronic++;
      const gr = [...m.values()].map((g) => ({ ...g, rate: pct(g.chronic, g.students) }));
      return { columns: [{ key: 'group', label: by }, { key: 'students', label: 'Students' }, { key: 'chronic', label: 'Chronically absent' }, { key: 'rate', label: '% of students', fmt: 'pct' }], rows: gr, chart: { label: 'group', value: 'rate', fmt: 'pct' }, answer: `**${rows.length}** of ${students.length} students (${pct(rows.length, students.length)}%) are chronically absent this term.` };
    }
    case 'grades': {
      const courses = d.courses.filter((c) => (!f.schoolId || c.schoolId === f.schoolId) && (f.grade == null || c.grade === f.grade) && (!f.subject || c.subject === f.subject));
      if (spec.list || f.threshold) {
        const t = f.threshold || { op: 'lt', value: 70 };
        const rows = [];
        for (const c of courses) for (const sid of c.studentIds) {
          const g = d.courseGrade(c, sid);
          if (g != null && cmp(t, g)) rows.push({ ...studentRow(d, d.student(sid)), course: c.name, gradePct: g });
        }
        rows.sort((a, b) => a.gradePct - b.gradePct);
        return { columns: [...STUDENT_COLS, { key: 'course', label: 'Course' }, { key: 'gradePct', label: 'Grade %', fmt: 'pct' }], rows, answer: `**${rows.length}** course enrollment${rows.length === 1 ? '' : 's'} with a grade ${{ gt: 'above', gte: 'of at least', lt: 'below' }[t.op]} ${t.value}%.` };
      }
      const by = spec.groupBy || (f.subject ? 'grade' : 'subject');
      const m = new Map();
      for (const c of courses) {
        const k = by === 'subject' ? c.subject : by === 'school' ? sname(d, c.schoolId) : by === 'course' ? c.name : by === 'teacher' ? d.userName(c.teacherId) : `Grade ${gradeLabel(c.grade)}`;
        const arr = m.get(k) || [];
        for (const sid of c.studentIds) { const g = d.courseGrade(c, sid); if (g != null) arr.push(g); }
        m.set(k, arr);
      }
      const rows = [...m].map(([group, arr]) => ({ group, average: round(mean(arr), 1), below70: arr.filter((x) => x < 70).length, n: arr.length }));
      const overall = round(mean([...m.values()].flat()), 1);
      const low = [...rows].sort((a, b) => a.average - b.average)[0];
      return { columns: [{ key: 'group', label: by }, { key: 'average', label: 'Average %', fmt: 'pct' }, { key: 'below70', label: 'Grades below 70%' }, { key: 'n', label: 'Course grades' }], rows, chart: { label: 'group', value: 'average', fmt: 'pct' }, answer: `Average course grade is **${overall}%**. Lowest ${by}: **${low?.group}** (${low?.average}%).` };
    }
    case 'missing': {
      const courses = d.courses.filter((c) => (!f.schoolId || c.schoolId === f.schoolId) && (f.grade == null || c.grade === f.grade) && (!f.subject || c.subject === f.subject));
      const days = win || 15;
      if (spec.list) {
        const rows = [];
        for (const s of students) { const n = d.missingFor(s.id, days, courses); if (n) rows.push({ ...studentRow(d, s), missing: n }); }
        rows.sort((a, b) => b.missing - a.missing);
        return { columns: [...STUDENT_COLS, { key: 'missing', label: 'Missing assignments' }], rows, answer: `**${rows.length}** students have missing work (${spec.window?.label || 'last 3 weeks'}).` };
      }
      const rows = courses.map((c) => ({ group: c.name, teacher: d.userName(c.teacherId), missing: c.studentIds.reduce((a, sid) => a + d.missingFor(sid, days, [c]), 0) })).filter((r) => r.missing).sort((a, b) => b.missing - a.missing).slice(0, 15);
      return { columns: [{ key: 'group', label: 'Course' }, { key: 'teacher', label: 'Teacher' }, { key: 'missing', label: 'Missing assignments' }], rows, chart: { label: 'group', value: 'missing' }, answer: `${rows.reduce((a, r) => a + r.missing, 0)} missing assignments across ${rows.length} courses (${spec.window?.label || 'last 3 weeks'}).` };
    }
    case 'risk': {
      const ids = new Set(students.map((s) => s.id));
      const all = d.risk().filter((r) => ids.has(r.studentId));
      if (spec.groupBy && !spec.list) {
        const m = new Map();
        for (const r of all) { const k = keyOf(d, d.student(r.studentId), spec.groupBy); const g = m.get(k) || { group: k, high: 0, medium: 0, low: 0 }; g[r.tier]++; m.set(k, g); }
        const rows = [...m.values()];
        return { columns: [{ key: 'group', label: spec.groupBy }, { key: 'high', label: 'High risk' }, { key: 'medium', label: 'Medium' }, { key: 'low', label: 'Low' }], rows, chart: { label: 'group', value: 'high' }, answer: `${all.filter((r) => r.tier === 'high').length} high-risk and ${all.filter((r) => r.tier === 'medium').length} medium-risk students.` };
      }
      const rows = all.filter((r) => (f.tier ? r.tier === f.tier : r.tier !== 'low')).sort((a, b) => b.score - a.score).map((r) => ({ ...studentRow(d, d.student(r.studentId)), score: r.score, tier: r.tier, top: r.factors[0]?.label || '' }));
      return { columns: [...STUDENT_COLS, { key: 'score', label: 'Risk score' }, { key: 'tier', label: 'Tier' }, { key: 'top', label: 'Top factor' }], rows, answer: `**${rows.length}** ${f.tier ? `${f.tier}-risk` : 'high- or medium-risk'} students${f.schoolId ? ` at ${d.schools.find((s) => s.id === f.schoolId).name}` : ''}${f.grade != null ? ` in grade ${gradeLabel(f.grade)}` : ''}.` };
    }
    case 'tuition': {
      const inv = d.invoices().filter((i) => { const s = d.student(i.studentId); return (!f.schoolId || s.schoolId === f.schoolId) && (f.grade == null || s.grade === f.grade); });
      if (spec.list || f.overdue) {
        const fam = new Map();
        for (const i of inv.filter((x) => x.overdue)) {
          const g = fam.get(i.familyId) || { familyId: i.familyId, family: `${d.family(i.familyId).name} family`, balance: 0, daysOverdue: 0, invoices: 0 };
          g.balance += i.balance; g.invoices++; g.daysOverdue = Math.max(g.daysOverdue, i.daysOverdue);
          fam.set(i.familyId, g);
        }
        const rows = [...fam.values()].filter((r) => cmp(f.threshold, r.balance)).sort((a, b) => b.balance - a.balance);
        return { columns: [{ key: 'family', label: 'Family' }, { key: 'invoices', label: 'Overdue invoices' }, { key: 'balance', label: 'Overdue balance', fmt: 'money' }, { key: 'daysOverdue', label: 'Days overdue' }], rows, answer: `**${rows.length}** families are overdue, totalling **${money(rows.reduce((a, r) => a + r.balance, 0))}**.` };
      }
      const by = spec.groupBy === 'grade' ? 'grade' : 'school';
      const m = new Map();
      for (const i of inv) {
        const k = keyOf(d, d.student(i.studentId), by);
        const g = m.get(k) || { group: k, billed: 0, collected: 0, outstanding: 0, overdue: 0 };
        g.billed += i.amount; g.collected += i.paid; g.outstanding += i.balance; if (i.overdue) g.overdue += i.balance;
        m.set(k, g);
      }
      const rows = [...m.values()].map((g) => ({ ...g, collectedPct: pct(g.collected, g.billed) }));
      const tot = rows.reduce((a, r) => ({ o: a.o + r.outstanding, v: a.v + r.overdue }), { o: 0, v: 0 });
      return { columns: [{ key: 'group', label: by }, { key: 'billed', label: 'Billed', fmt: 'money' }, { key: 'collected', label: 'Collected', fmt: 'money' }, { key: 'outstanding', label: 'Outstanding', fmt: 'money' }, { key: 'overdue', label: 'Overdue', fmt: 'money' }, { key: 'collectedPct', label: 'Collected %', fmt: 'pct' }], rows, chart: { label: 'group', value: 'outstanding', fmt: 'money' }, answer: `**${money(tot.o)}** outstanding, of which **${money(tot.v)}** is overdue.` };
    }
    case 'admissions': {
      const apps = d.applicants.filter((a) => (!f.schoolId || a.schoolId === f.schoolId) && (f.grade == null || a.grade === f.grade));
      if (spec.list) return { columns: [{ key: 'name', label: 'Applicant' }, { key: 'grade', label: 'Grade' }, { key: 'school', label: 'School' }, { key: 'stage', label: 'Stage' }, { key: 'source', label: 'Source' }], rows: apps.map((a) => ({ name: `${a.first} ${a.last}`, grade: gradeLabel(a.grade), school: sname(d, a.schoolId), stage: a.stage, source: a.source })), answer: `${apps.length} applicants.` };
      const by = spec.groupBy === 'school' ? 'school' : 'stage';
      const order = ['inquiry', 'applied', 'interview', 'offered', 'enrolled', 'declined'];
      const m = new Map(by === 'stage' ? order.map((s) => [s, 0]) : []);
      for (const a of apps) { const k = by === 'stage' ? a.stage : sname(d, a.schoolId); m.set(k, (m.get(k) || 0) + 1); }
      const rows = [...m].map(([group, count]) => ({ group, count }));
      const offered = apps.filter((a) => ['offered', 'enrolled', 'declined'].includes(a.stage)).length;
      return { columns: [{ key: 'group', label: by }, { key: 'count', label: 'Applicants' }], rows, chart: { label: 'group', value: 'count' }, answer: `**${apps.length}** applicants in the pipeline; ${offered} have received offers and ${apps.filter((a) => a.stage === 'enrolled').length} enrolled.` };
    }
    case 'plans': {
      const withPlan = students.filter((s) => s.plan);
      if (f.reviews || spec.list) {
        const rows = withPlan.map((s) => ({ ...studentRow(d, s), type: s.plan.type, reviewDate: s.plan.reviewDate, daysUntil: Math.round((Date.parse(s.plan.reviewDate) - Date.parse(d.today)) / 864e5) })).filter((r) => !f.reviews || r.daysUntil <= 45).sort((a, b) => a.reviewDate.localeCompare(b.reviewDate));
        return { columns: [...STUDENT_COLS, { key: 'type', label: 'Plan' }, { key: 'reviewDate', label: 'Review date' }, { key: 'daysUntil', label: 'Days until review' }], rows, answer: `${rows.length} plan${rows.length === 1 ? '' : 's'}${f.reviews ? ' with reviews due in the next 45 days (or overdue)' : ''}.` };
      }
      const by = spec.groupBy === 'grade' ? 'grade' : 'school';
      const m = new Map();
      for (const s of students) { const k = keyOf(d, s, by); const g = m.get(k) || { group: k, students: 0, IEP: 0, '504': 0 }; g.students++; if (s.plan) g[s.plan.type]++; m.set(k, g); }
      const rows = [...m.values()].map((g) => ({ ...g, share: pct(g.IEP + g['504'], g.students) }));
      return { columns: [{ key: 'group', label: by }, { key: 'students', label: 'Students' }, { key: 'IEP', label: 'IEP' }, { key: '504', label: '504' }, { key: 'share', label: '% with a plan', fmt: 'pct' }], rows, chart: { label: 'group', value: 'share', fmt: 'pct' }, answer: `**${withPlan.filter((s) => s.plan.type === 'IEP').length}** students have IEPs and **${withPlan.filter((s) => s.plan.type === '504').length}** have 504 plans.` };
    }
    case 'enrollment': {
      const by = spec.groupBy === 'school' ? 'school' : 'grade';
      const m = new Map();
      for (const s of students) { const k = keyOf(d, s, by); m.set(k, (m.get(k) || 0) + 1); }
      const rows = [...m].map(([group, count]) => ({ group, count }));
      return { columns: [{ key: 'group', label: by }, { key: 'count', label: 'Students' }], rows, chart: { label: 'group', value: 'count' }, answer: `**${students.length}** students enrolled${f.schoolId ? ` at ${d.schools.find((s) => s.id === f.schoolId).name}` : ' across the network'}.` };
    }
    default:
      return null;
  }
}

function validSpec(x) {
  if (!x || !METRICS.includes(x.metric)) return null;
  const spec = { metric: x.metric, groupBy: GROUPS.includes(x.groupBy) ? x.groupBy : null, list: Boolean(x.list), filters: {}, window: null };
  const f = x.filters || {};
  if (['sch-elem', 'sch-ms', 'sch-hs'].includes(f.schoolId)) spec.filters.schoolId = f.schoolId;
  if (Number.isInteger(f.grade) && f.grade >= 0 && f.grade <= 12) spec.filters.grade = f.grade;
  if (['Math', 'ELA', 'Science', 'Social Studies'].includes(f.subject)) spec.filters.subject = f.subject;
  if (f.threshold && ['gt', 'gte', 'lt'].includes(f.threshold.op) && Number.isFinite(f.threshold.value)) spec.filters.threshold = f.threshold;
  if (['high', 'medium'].includes(f.tier)) spec.filters.tier = f.tier;
  if (f.overdue) spec.filters.overdue = true;
  if (f.reviews) spec.filters.reviews = true;
  if (x.window && Number.isFinite(x.window.days)) spec.window = { days: x.window.days, label: String(x.window.label || `last ${x.window.days} school days`) };
  return spec;
}

/** Answer a question: local parse first; Claude refines the spec only if the local parser fails. */
export async function ask(question, d, { useLlm = true } = {}) {
  let spec = parseQuestion(question);
  let engine = 'local-parser';
  if (!spec.metric && useLlm) {
    const text = await complete({
      system: 'You translate questions about a K-12 school network into a JSON query spec. Reply with JSON only.',
      prompt: `Allowed metric: ${METRICS.join(', ')}. groupBy: ${GROUPS.join(', ')} or null. filters: schoolId (sch-elem, sch-ms, sch-hs), grade (0-12, 0=K), subject (Math, ELA, Science, Social Studies), threshold {op: gt|gte|lt, value}, tier (high|medium), overdue (bool), reviews (bool). window {days, label} in school days (999 = whole term) or null. list (bool) = return individual records.\nQuestion: ${question}\nJSON:`,
      maxTokens: 500,
    });
    const v = validSpec(parseJson(text));
    if (v) { spec = v; engine = 'claude-parser'; }
  }
  if (!spec.metric) {
    return { spec, engine, interpretation: 'Not recognized', answer: "I couldn't map that question to your records yet. Try one of the suggested questions: attendance, absences, chronic absenteeism, grades, missing work, at-risk students, tuition, admissions, IEP/504 plans or enrollment.", columns: [], rows: [], suggestions: SUGGESTED.slice(0, 6) };
  }
  const t0 = performance.now();
  const res = executeSpec(spec, d);
  return { spec, engine, interpretation: describeSpec(spec, d), ...res, ms: round(performance.now() - t0, 1), rowCount: res.rows.length };
}
