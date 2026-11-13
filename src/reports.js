// Compliance and leadership reports: generated straight from live records in
// milliseconds (the product page cites state reports dropping from 5 working
// days to 22 minutes). Each report renders as JSON, printable HTML or CSV.
import { round, pct, mean, gradeLabel, htmlEscape, money, dayTs, DAY } from './util.js';

export const REPORT_TYPES = [
  { id: 'state-attendance', title: 'State attendance & chronic absenteeism', audience: 'State education agency', desc: 'ADA/ADM, attendance rate and chronic absenteeism by school and grade, with a student-ID roster for submission.' },
  { id: 'plans', title: 'IEP & 504 compliance', audience: 'Special education / OCR', desc: 'Plan counts by school and every plan review date, flagged overdue or due within 30 days.' },
  { id: 'risk-brief', title: 'Weekly at-risk brief', audience: 'Leadership & counselors', desc: 'Students flagged by the early-warning model, new flags this week, top factors and open interventions.' },
  { id: 'academic', title: 'Academic progress by course', audience: 'Academic leadership', desc: 'Course averages, grade distribution and missing work for every course.' },
  { id: 'finance-aging', title: 'Tuition receivables aging', audience: 'Business office / board', desc: 'Billed, collected and outstanding by school with 30/60/60+ day aging.' },
];

const C = (key, label, fmt) => ({ key, label, fmt });

export function buildReport(type, svc, q = {}) {
  const d = svc.db;
  const meta = REPORT_TYPES.find((r) => r.id === type);
  if (!meta) throw Object.assign(new Error(`Unknown report ${type}`), { status: 404 });
  const base = { type, title: meta.title, audience: meta.audience, generatedAt: new Date(svc.now()).toISOString(), period: `${d.days[0]} to ${svc.today()}`, network: d.network.name };
  const students = d.students;

  if (type === 'state-attendance') {
    const daysInSession = d.days.length;
    const per = (list) => {
      let present = 0, member = 0, chronic = 0;
      for (const s of list) {
        const a = svc.attendance(s);
        present += a.present; member += a.taken;
        if (a.taken && 100 - a.rate >= d.settings.chronicAbsence * 100) chronic++;
      }
      return { enrollment: list.length, adm: round(member / daysInSession, 1), ada: round(present / daysInSession, 1), rate: pct(present, member), chronic, chronicPct: pct(chronic, list.length) };
    };
    const bySchool = d.schools.map((sch) => ({ school: sch.name, days: daysInSession, ...per(students.filter((s) => s.schoolId === sch.id)) }));
    const tot = per(students);
    bySchool.push({ school: 'Network total', days: daysInSession, ...tot });
    const byGrade = [...Array(13).keys()].map((g) => ({ grade: gradeLabel(g), ...per(students.filter((s) => s.grade === g)) }));
    const roster = students.map((s) => ({ s, a: svc.attendance(s) })).filter(({ a }) => a.taken && 100 - a.rate >= d.settings.chronicAbsence * 100)
      .map(({ s, a }) => ({ studentId: s.id, grade: gradeLabel(s.grade), school: svc.sName(s.schoolId), daysEnrolled: a.taken, absences: a.absences, unexcused: a.unexcused, missedPct: round(100 - a.rate, 1) })).sort((x, y) => y.missedPct - x.missedPct);
    return {
      ...base,
      summary: `${tot.enrollment} students, ${daysInSession} days in session. Network attendance rate ${tot.rate}% (ADA ${tot.ada} / ADM ${tot.adm}). ${tot.chronic} students (${tot.chronicPct}%) chronically absent (missed ≥${d.settings.chronicAbsence * 100}% of enrolled days).`,
      sections: [
        { heading: 'Summary by school', columns: [C('school', 'School'), C('days', 'Days in session'), C('enrollment', 'Enrollment'), C('adm', 'ADM'), C('ada', 'ADA'), C('rate', 'Attendance %', 'pct'), C('chronic', 'Chronically absent'), C('chronicPct', 'Chronic %', 'pct')], rows: bySchool },
        { heading: 'By grade', columns: [C('grade', 'Grade'), C('enrollment', 'Enrollment'), C('ada', 'ADA'), C('rate', 'Attendance %', 'pct'), C('chronic', 'Chronically absent'), C('chronicPct', 'Chronic %', 'pct')], rows: byGrade },
        { heading: 'Chronic absenteeism roster (student IDs only)', columns: [C('studentId', 'Student ID'), C('grade', 'Grade'), C('school', 'School'), C('daysEnrolled', 'Days enrolled'), C('absences', 'Absences'), C('unexcused', 'Unexcused'), C('missedPct', '% missed', 'pct')], rows: roster },
      ],
    };
  }

  if (type === 'plans') {
    const today = svc.today();
    const items = students.filter((s) => s.plan).map((s) => {
      const days = Math.round((dayTs(s.plan.reviewDate) - dayTs(today)) / DAY);
      return { studentId: s.id, name: `${s.first} ${s.last}`, grade: gradeLabel(s.grade), school: svc.sName(s.schoolId), type: s.plan.type, accommodations: s.plan.accommodations.length, caseManager: s.plan.caseManager, reviewDate: s.plan.reviewDate, status: days < 0 ? 'OVERDUE' : days <= 30 ? 'Due ≤30 days' : 'Compliant' };
    }).sort((a, b) => a.reviewDate.localeCompare(b.reviewDate));
    const bySchool = d.schools.map((sch) => {
      const l = items.filter((i) => i.school === sch.short);
      return { school: sch.name, iep: l.filter((i) => i.type === 'IEP').length, s504: l.filter((i) => i.type === '504').length, overdue: l.filter((i) => i.status === 'OVERDUE').length, soon: l.filter((i) => i.status === 'Due ≤30 days').length };
    });
    return {
      ...base,
      summary: `${items.filter((i) => i.type === 'IEP').length} IEPs and ${items.filter((i) => i.type === '504').length} Section 504 plans. ${items.filter((i) => i.status === 'OVERDUE').length} reviews overdue; ${items.filter((i) => i.status === 'Due ≤30 days').length} due within 30 days.`,
      sections: [
        { heading: 'Plans by school', columns: [C('school', 'School'), C('iep', 'IEP'), C('s504', '504'), C('overdue', 'Overdue reviews'), C('soon', 'Due ≤30 days')], rows: bySchool },
        { heading: 'Plan roster', columns: [C('studentId', 'Student ID'), C('name', 'Student'), C('grade', 'Grade'), C('school', 'School'), C('type', 'Plan'), C('accommodations', 'Accommodations'), C('caseManager', 'Case manager'), C('reviewDate', 'Review date'), C('status', 'Status')], rows: items },
      ],
    };
  }

  if (type === 'risk-brief') {
    const risk = svc.riskAll();
    const flagged = risk.filter((r) => r.tier !== 'low').sort((a, b) => b.score - a.score);
    const rows = flagged.slice(0, 40).map((r) => {
      const s = svc.studentById.get(r.studentId);
      return { name: `${s.first} ${s.last}`, grade: gradeLabel(s.grade), school: svc.sName(s.schoolId), score: r.score, tier: r.tier, change: r.score - r.prevScore, factors: r.factors.slice(0, 2).map((f) => f.label).join(', '), interventions: d.interventions.filter((i) => i.studentId === s.id && i.status !== 'closed').length };
    });
    const bySchool = d.schools.map((sch) => ({ school: sch.name, high: risk.filter((r) => r.tier === 'high' && svc.studentById.get(r.studentId).schoolId === sch.id).length, medium: risk.filter((r) => r.tier === 'medium' && svc.studentById.get(r.studentId).schoolId === sch.id).length, newHigh: risk.filter((r) => r.isNew && svc.studentById.get(r.studentId).schoolId === sch.id).length }));
    const noPlan = rows.filter((r) => r.tier === 'high' && !r.interventions).length;
    return {
      ...base,
      summary: `${risk.filter((r) => r.tier === 'high').length} high-risk and ${risk.filter((r) => r.tier === 'medium').length} medium-risk students; ${risk.filter((r) => r.isNew).length} newly high-risk this week. ${noPlan} high-risk students have no open intervention.`,
      sections: [
        { heading: 'By school', columns: [C('school', 'School'), C('high', 'High'), C('medium', 'Medium'), C('newHigh', 'New high this week')], rows: bySchool },
        { heading: 'Flagged students', columns: [C('name', 'Student'), C('grade', 'Grade'), C('school', 'School'), C('score', 'Score'), C('tier', 'Tier'), C('change', 'Δ vs last week'), C('factors', 'Top factors'), C('interventions', 'Open interventions')], rows },
      ],
    };
  }

  if (type === 'academic') {
    const rows = d.courses.map((c) => {
      const g = c.studentIds.map((sid) => svc.courseGrade(c, sid)).filter((x) => x != null);
      return { course: c.name, grade: gradeLabel(c.grade), school: svc.sName(c.schoolId), teacher: svc.userName(c.teacherId), students: c.studentIds.length, average: round(mean(g), 1), A: g.filter((x) => x >= 90).length, B: g.filter((x) => x >= 80 && x < 90).length, C: g.filter((x) => x >= 70 && x < 80).length, DF: g.filter((x) => x < 70).length, missing: c.studentIds.reduce((a, sid) => a + svc.missingFor(sid, 45, [c]), 0) };
    });
    const all = rows.reduce((a, r) => a + r.average * r.students, 0) / rows.reduce((a, r) => a + r.students, 0);
    return {
      ...base,
      summary: `${rows.length} courses. Network average ${round(all, 1)}%. ${rows.reduce((a, r) => a + r.DF, 0)} course grades below 70%; ${rows.reduce((a, r) => a + r.missing, 0)} missing assignments this term.`,
      sections: [{ heading: 'Courses', columns: [C('course', 'Course'), C('school', 'School'), C('teacher', 'Teacher'), C('students', 'Students'), C('average', 'Average %', 'pct'), C('A', 'A'), C('B', 'B'), C('C', 'C'), C('DF', 'D/F'), C('missing', 'Missing')], rows }],
    };
  }

  // finance-aging
  const inv = svc.invoices();
  const bySchool = d.schools.map((sch) => {
    const l = inv.filter((i) => svc.studentById.get(i.studentId).schoolId === sch.id);
    const age = (lo, hi) => round(l.filter((i) => i.overdue && i.daysOverdue >= lo && i.daysOverdue <= hi).reduce((a, i) => a + i.balance, 0), 0);
    return { school: sch.name, billed: round(l.reduce((a, i) => a + i.amount, 0), 0), collected: round(l.reduce((a, i) => a + i.paid, 0), 0), current: round(l.filter((i) => !i.overdue).reduce((a, i) => a + i.balance, 0), 0), d30: age(1, 30), d60: age(31, 60), d60p: age(61, 9999) };
  });
  const tot = bySchool.reduce((a, r) => ({ billed: a.billed + r.billed, collected: a.collected + r.collected, overdue: a.overdue + r.d30 + r.d60 + r.d60p }), { billed: 0, collected: 0, overdue: 0 });
  const fam = new Map();
  for (const i of inv.filter((x) => x.overdue)) { const f = fam.get(i.familyId) || { family: svc.familyById.get(i.familyId).name, balance: 0, daysOverdue: 0, reminders: 0 }; f.balance += i.balance; f.daysOverdue = Math.max(f.daysOverdue, i.daysOverdue); f.reminders += i.reminders.length; fam.set(i.familyId, f); }
  return {
    ...base,
    summary: `Billed ${money(tot.billed)}, collected ${money(tot.collected)} (${pct(tot.collected, tot.billed)}%). Overdue ${money(tot.overdue)} across ${fam.size} families.`,
    sections: [
      { heading: 'Aging by school', columns: [C('school', 'School'), C('billed', 'Billed', 'money'), C('collected', 'Collected', 'money'), C('current', 'Current (not due)', 'money'), C('d30', '1–30 days', 'money'), C('d60', '31–60 days', 'money'), C('d60p', '60+ days', 'money')], rows: bySchool },
      { heading: 'Overdue families', columns: [C('family', 'Family'), C('balance', 'Overdue', 'money'), C('daysOverdue', 'Days overdue'), C('reminders', 'Reminders sent')], rows: [...fam.values()].sort((a, b) => b.balance - a.balance).map((f) => ({ ...f, balance: round(f.balance, 0) })) },
    ],
  };
}

const fmt = (v, f) => (v == null ? '' : f === 'pct' ? `${v}%` : f === 'money' ? money(v) : v);

export function renderReportHtml(r, network) {
  const table = (s) => `<h2>${htmlEscape(s.heading)}</h2><table><thead><tr>${s.columns.map((c) => `<th>${htmlEscape(c.label)}</th>`).join('')}</tr></thead><tbody>${s.rows.map((row) => `<tr>${s.columns.map((c) => `<td>${htmlEscape(fmt(row[c.key], c.fmt))}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${s.columns.length}">No rows</td></tr>`}</tbody></table>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${htmlEscape(r.title)}: ${htmlEscape(network.name)}</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1b2333;margin:32px;max-width:1100px}h1{font-size:22px;margin:0}h2{font-size:15px;margin:26px 0 8px}.meta{color:#5d6b82;font-size:13px;margin:4px 0 14px}.sum{background:#eef4ff;border-left:4px solid #1f6feb;padding:10px 14px;border-radius:6px}table{border-collapse:collapse;width:100%;font-size:12.5px}th,td{border-bottom:1px solid #e3e8f0;padding:6px 8px;text-align:left}th{background:#f6f8fb;font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:#5d6b82}.foot{margin-top:28px;color:#8a96a8;font-size:11px}@media print{body{margin:12px}}</style></head>
<body><h1>${htmlEscape(r.title)}</h1><div class="meta">${htmlEscape(network.name)} · ${htmlEscape(r.period)} · Prepared for: ${htmlEscape(r.audience)} · Generated ${htmlEscape(new Date(r.generatedAt).toLocaleString('en-US'))} by ${htmlEscape(r.generatedBy || 'Praxis')} in ${r.ms ?? '?'} ms</div>
<div class="sum">${htmlEscape(r.summary)}</div>${r.sections.map(table).join('')}
<div class="foot">Generated by Praxis (MVP) from live institutional records. Contains education records protected under FERPA. Distribute only to authorized recipients.</div></body></html>`;
}
