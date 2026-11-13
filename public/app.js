// Praxis web console: vanilla JS single-page app over the /api/v1 REST API.
import { lines, hbars } from './charts.js';

const $view = document.getElementById('view');
const $drawer = document.getElementById('drawer');
const $drawerBody = document.getElementById('drawerBody');
let META = null;
// ?as=<userId> in the page URL picks a persona (handy for demo links); otherwise remember the last one.
let ME = new URLSearchParams(location.search).get('as') || localStorage.getItem('praxis.user') || 'u-marsh';
const askLog = [];

// ---------------- helpers ----------------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function api(path, opts = {}) {
  const res = await fetch(`/api/v1${path}`, {
    method: opts.method || 'GET',
    headers: { 'content-type': 'application/json', 'x-praxis-user': ME },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = res.headers.get('content-type')?.includes('json') ? await res.json() : await res.text();
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}

function toast(msg, kind = '') {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), kind === 'err' ? 4500 : kind === 'warn' ? 6000 : 2800);
}

async function act(fn, ok) {
  try {
    const r = await fn();
    if (ok) toast(typeof ok === 'function' ? ok(r) : ok);
    if (r?.notice) setTimeout(() => toast(r.notice, 'warn'), 400);
    if (r?.notice !== undefined || r?.plan || r?.reply) refreshQuota();
    return r;
  } catch (e) { toast(e.message, 'err'); return null; }
}

const me = () => META.users.find((u) => u.id === ME);
const can = (perm) => { const p = META.permissions[me().role] || []; return p.includes('*') || p.includes(perm); };
const user = (id) => META.users.find((u) => u.id === id);
const school = (id) => META.schools.find((s) => s.id === id) || { name: id, short: id };
const gl = (g) => (g === 0 ? 'K' : String(g));
const money = (n) => `$${Math.round(n || 0).toLocaleString('en-US')}`;
const pctf = (v) => (v == null ? '·' : `${v}%`);
const dt = (iso) => new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const dd = (key) => new Date(`${key}T12:00:00Z`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const ago = (iso) => {
  const s = (Date.now() - Date.parse(iso)) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};
const tier = (t) => `<span class="badge t-${t}">${t}</span>`;
const planB = (p) => (p ? `<span class="badge b-${p}">${p}</span>` : '');
const ellB = (e) => (e ? '<span class="badge b-ELL">ELL</span>' : '');
const st = (s) => `<span class="badge s-${s}">${esc(String(s).replace('_', ' '))}</span>`;
const code = (c) => `<span class="code ${c === '-' ? 'x' : c}" title="${{ P: 'Present', T: 'Tardy', E: 'Excused absence', A: 'Unexcused absence', '-': 'Not taken' }[c] || c}">${c === '-' ? '·' : c}</span>`;
const letterCls = (g) => (g == null ? 'muted' : g >= 80 ? 'good' : g >= 70 ? '' : 'bad');
const scorebar = (v) => `<span class="scorebar"><span style="width:${v}%;background:${v >= 60 ? 'var(--hi)' : v >= 35 ? 'var(--med)' : 'var(--lo)'}"></span></span>`;
const fmtCell = (v, f) => (v == null ? '' : f === 'pct' ? `${v}%` : f === 'money' ? money(v) : esc(v));
const kpi = (label, value, hint = '', cls = '') => `<div class="card kpi"><div class="label">${label}</div><div class="value ${cls}">${value}</div><div class="hint">${hint}</div></div>`;
const studentLink = (s) => `<a href="#/student/${s.id}">${esc(s.name || `${s.first} ${s.last}`)}</a>`;

function hashQuery() {
  const i = location.hash.indexOf('?');
  return Object.fromEntries(new URLSearchParams(i >= 0 ? location.hash.slice(i + 1) : ''));
}
const qs = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v != null)).toString();

/** Minimal Markdown → HTML (bold, italics, lists, headings, paragraphs). */
function md(text) {
  const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>');
  const L = String(text).split('\n');
  let html = '';
  for (let i = 0; i < L.length;) {
    const l = L[i];
    if (/^\s*[-*] /.test(l)) { html += '<ul>'; while (i < L.length && /^\s*[-*] /.test(L[i])) html += `<li>${inline(L[i++].replace(/^\s*[-*] /, ''))}</li>`; html += '</ul>'; continue; }
    if (/^\s*\d+\. /.test(l)) { html += '<ol>'; while (i < L.length && /^\s*\d+\. /.test(L[i])) html += `<li>${inline(L[i++].replace(/^\s*\d+\. /, ''))}</li>`; html += '</ol>'; continue; }
    if (/^#{1,4} /.test(l)) { html += `<h3>${inline(l.replace(/^#+ /, ''))}</h3>`; i++; continue; }
    if (l.trim()) html += `<p>${inline(l)}</p>`;
    i++;
  }
  return html;
}

function dataTable(columns, rows, { onRow = null, empty = 'No rows' } = {}) {
  if (!rows.length) return `<div class="empty">${empty}</div>`;
  return `<div class="table-wrap"><table><thead><tr>${columns.map((c) => `<th>${esc(c.label)}</th>`).join('')}</tr></thead><tbody>${rows.map((r, i) => `<tr ${onRow ? `class="click" data-i="${i}"` : ''}>${columns.map((c) => `<td>${c.link && r[c.link] ? `<a href="#/student/${r[c.link]}">${fmtCell(r[c.key], c.fmt)}</a>` : c.key === 'tier' ? tier(r[c.key]) : fmtCell(r[c.key], c.fmt)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

// ---------------- drawer ----------------
function openDrawer(html) { $drawerBody.innerHTML = html; $drawer.hidden = false; $drawer.querySelector('.drawer-panel').scrollTop = 0; }
function closeDrawer() { $drawer.hidden = true; }
$drawer.addEventListener('click', (e) => { if (e.target === $drawer || e.target.closest('.drawer-close')) closeDrawer(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDrawer(); });

// ---------------- navigation ----------------
const NAV = [
  { sep: 'Overview' },
  { id: 'home', icon: '⌂', label: 'Home', show: () => !['parent', 'student', 'finance'].includes(me().role) },
  { id: 'portal', icon: '⌂', label: 'Family portal', show: () => me().role === 'parent' },
  { id: 'me', icon: '⌂', label: 'My classes', show: () => me().role === 'student' },
  { id: 'ask', icon: '✦', label: 'Ask Praxis', ai: true, show: () => can('insights.ask') },
  { sep: 'Academics', show: () => can('students.read') || can('students.directory') },
  { id: 'students', icon: '☰', label: 'Students', show: () => can('students.read') || can('students.directory') },
  { id: 'attendance', icon: '✓', label: 'Attendance', show: () => can('attendance.take') || me().role === 'admin' || me().role === 'counselor' },
  { id: 'gradebook', icon: '▦', label: 'Gradebook', show: () => can('grades.edit') || me().role === 'admin' || me().role === 'counselor' },
  { id: 'plans', icon: '◈', label: 'IEP & 504', show: () => can('plans.manage') || me().role === 'teacher' },
  { sep: 'AI', show: () => can('lesson.plan') || can('risk.view') || can('tutor.use') || can('tutor.logs') },
  { id: 'lessons', icon: '✎', label: 'Lesson planner', ai: true, show: () => can('lesson.plan') },
  { id: 'risk', icon: '⚑', label: 'At-risk', ai: true, show: () => can('risk.view'), count: 'riskCount' },
  { id: 'grading', icon: '✔', label: 'Auto-grading', ai: true, show: () => can('grading.review') },
  { id: 'tutor', icon: '◎', label: 'AI tutor', ai: true, show: () => can('tutor.use') || can('tutor.logs') },
  { sep: 'Operations', show: () => can('admissions.manage') || can('finance.view') || can('comms.send') },
  { id: 'admissions', icon: '➜', label: 'Admissions', show: () => can('admissions.manage') },
  { id: 'finance', icon: '$', label: 'Tuition & fees', show: () => can('finance.view') },
  { id: 'comms', icon: '✉', label: 'Communications', show: () => can('comms.send') },
  { sep: 'Governance', show: () => can('reports.run') || me().role === 'admin' },
  { id: 'reports', icon: '▤', label: 'Compliance reports', show: () => can('reports.run') },
  { id: 'settings', icon: '⚙', label: 'Settings & audit', show: () => me().role === 'admin' },
];

function renderNav() {
  let html = '';
  for (const n of NAV) {
    if (n.show && !n.show()) continue;
    if (n.sep) { html += `<div class="sep">${n.sep}</div>`; continue; }
    html += `<a href="#/${n.id}" data-nav="${n.id}"><span class="ni">${n.icon}</span> ${n.label}${n.count ? ` <span class="count" id="${n.count}"></span>` : n.ai ? ' <span class="ai-tag">AI</span>' : ''}</a>`;
  }
  document.getElementById('navLinks').innerHTML = html;
  document.getElementById('sideFoot').innerHTML = `${esc(META.network.name)}<br>${esc(META.network.edition)} · ${esc(META.network.year)}<br>${new Date(`${META.today}T12:00:00Z`).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}`;
  document.getElementById('searchForm').style.display = can('students.read') || can('students.directory') ? '' : 'none';
}

function homeRoute() { const r = me().role; return r === 'parent' ? 'portal' : r === 'student' ? 'me' : r === 'finance' ? 'finance' : 'home'; }

async function refreshQuota() {
  try {
    const u = await api('/ai/usage');
    const el = document.getElementById('quotaPill');
    el.className = `quota-pill ${u.state}`;
    el.textContent = `AI quota ${u.pct}%`;
    el.title = `${u.used.toLocaleString()} of ${u.quota.toLocaleString()} AI actions this month (${u.state.replace('_', ' ')})`;
    el.style.display = ['parent', 'student'].includes(me().role) ? 'none' : '';
  } catch { /* ignore */ }
}

async function boot() {
  META = await api('/meta');
  if (!META.users.find((u) => u.id === ME)) ME = 'u-marsh';
  const sel = document.getElementById('userSelect');
  sel.innerHTML = META.users.filter((u) => u.demo).map((u) => `<option value="${u.id}" ${u.id === ME ? 'selected' : ''}>${esc(u.name)} · ${esc(u.title)}</option>`).join('');
  document.getElementById('aiBadge').textContent = META.ai.enabled ? `AI: Claude (${META.ai.model})` : 'AI: local engines';
  renderNav();
  refreshQuota();
  router();
}

document.getElementById('userSelect').addEventListener('change', (e) => {
  ME = e.target.value;
  localStorage.setItem('praxis.user', ME);
  renderNav();
  refreshQuota();
  location.hash = `#/${homeRoute()}`;
  router();
});
document.getElementById('searchForm').addEventListener('submit', (e) => {
  e.preventDefault();
  location.hash = `#/students?${qs({ q: document.getElementById('searchInput').value })}`;
});

const ROUTES = {
  home: viewHome, portal: viewPortal, me: viewStudentHome, ask: viewAsk, students: viewStudents, student: viewStudent,
  attendance: viewAttendance, register: viewRegister, gradebook: viewGradebook, plans: viewPlans, lessons: viewLessons,
  risk: viewRisk, grading: viewGrading, assessment: viewAssessment, tutor: viewTutor, admissions: viewAdmissions,
  finance: viewFinance, comms: viewComms, reports: viewReports, settings: viewSettings,
};

async function router() {
  if (!META) return;
  const path = location.hash.replace(/^#\/?/, '').split('?')[0] || homeRoute();
  const [name, arg] = path.split('/');
  document.querySelectorAll('nav.side a').forEach((a) => a.classList.toggle('active', a.dataset.nav === name || (name === 'student' && a.dataset.nav === 'students') || (name === 'register' && a.dataset.nav === 'attendance') || (name === 'assessment' && a.dataset.nav === 'grading')));
  const fn = ROUTES[name] || ROUTES[homeRoute()];
  $view.innerHTML = '<div class="empty">Loading…</div>';
  try { await fn(arg); } catch (e) { $view.innerHTML = `<div class="card empty">⚠ ${esc(e.message)}</div>`; }
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', router);

// ---------------- Home (leadership) ----------------
async function viewHome() {
  const d = await api('/dashboard');
  if (d.kind === 'teacher') return viewTeacherHome(d);
  const k = d.kpis;
  const first = me().name.replace(/^Dr\. /, '').split(' ')[0];
  const rc = document.getElementById('riskCount'); if (rc) rc.textContent = k.newHigh || '';
  $view.innerHTML = `
    <header class="top"><div><h1>Good ${new Date().getHours() < 12 ? 'morning' : 'afternoon'}, ${esc(first)}</h1><div class="sub">${esc(META.network.name)} · ${META.schools.length} schools · ${dd(META.today)}</div></div>
      <div class="row"><a class="btn" href="#/ask">✦ Ask Praxis</a><a class="btn primary" href="#/reports">Run state report</a></div></header>
    <div class="alert-strip">${d.alerts.map((a) => `<div class="alert-item a-${a.level}"><span>${a.level === 'crit' ? '⚠' : a.level === 'warn' ? '●' : 'ℹ'}</span><span>${esc(a.text)}</span><a href="${a.href}">Open →</a></div>`).join('')}</div>
    <div class="grid kpis">
      ${kpi('Students', k.students.toLocaleString(), `${k.families} families · ${k.applicants} applicants in pipeline`)}
      ${kpi('Attendance today', pctf(k.attendanceToday), `${k.registersTaken}% of registers submitted`)}
      ${kpi('Attendance · 30 days', pctf(k.attendance30), `${k.chronic} chronically absent this term`)}
      ${kpi('At-risk students', `<span class="bad">${k.highRisk}</span> <span class="small muted">high</span> · ${k.mediumRisk} <span class="small muted">med</span>`, `${k.newHigh} newly high-risk this week`)}
      ${kpi('Tuition collected', pctf(k.collectedPct), `${money(k.collected)} of ${money(k.billed)}`)}
      ${kpi('Overdue tuition', money(k.overdue), 'across all schools', 'bad')}
    </div>
    <div class="grid two" style="margin-top:14px">
      <div class="card"><div class="card-h"><h2>Weekly attendance by school</h2><span class="muted small">this term</span></div>${lines(d.trend, { format: (v) => `${Math.round(v)}%`, min: 85, height: 210 })}</div>
      <div class="card ai"><div class="card-h"><h2>AI at work this month</h2><a class="small" href="#/settings">Quota →</a></div>
        <div class="meter ${d.ai.state}"><span style="width:${Math.min(100, d.ai.pct)}%"></span><i class="tick" style="left:${d.ai.warnAt}%"></i></div>
        <div class="row spread small" style="margin:6px 0 10px"><span><b>${d.ai.used.toLocaleString()}</b> of ${d.ai.quota.toLocaleString()} actions (${d.ai.pct}%)</span><span class="muted">warns at ${d.ai.warnAt}%</span></div>
        ${hbars(d.ai.byFeature.map((f) => ({ label: f.label, value: f.used, color: 'var(--teal)' })))}
      </div>
    </div>
    <div class="grid two" style="margin-top:14px">
      <div class="card flush"><div class="card-h"><h2>Schools</h2></div>
        <table><thead><tr><th>School</th><th>Students</th><th>Attendance · 30d</th><th>Avg grade</th><th>High-risk</th><th>IEP/504</th><th>Overdue</th></tr></thead><tbody>
        ${d.schools.map((s) => `<tr class="click" data-href="#/students?schoolId=${s.id}"><td><b style="color:${s.color}">●</b> ${esc(s.name)}</td><td>${s.students}</td><td>${s.attendance}%</td><td>${s.average}%</td><td class="${s.highRisk ? 'bad' : ''}">${s.highRisk}</td><td>${s.plans}</td><td>${money(s.overdue)}</td></tr>`).join('')}
        </tbody></table></div>
      <div class="card"><div class="card-h"><h2>Recent activity</h2><a class="small" href="#/settings">Audit log →</a></div>
        <ul class="timeline">${d.activity.map((a) => `<li><b>${esc(a.actorName)}</b> ${esc(a.detail || a.action)} <span class="muted small">· ${ago(a.at)}</span></li>`).join('') || '<li class="muted">No activity yet.</li>'}</ul></div>
    </div>`;
  $view.querySelectorAll('tr[data-href]').forEach((tr) => tr.addEventListener('click', () => { location.hash = tr.dataset.href; }));
}

function viewTeacherHome(d) {
  const hr = d.homerooms[0];
  const rc = document.getElementById('riskCount'); if (rc) rc.textContent = d.atRisk.filter((r) => r.tier === 'high').length || '';
  $view.innerHTML = `
    <header class="top"><div><h1>My day</h1><div class="sub">${esc(me().title)} · ${dd(META.today)}</div></div>
      <div class="row"><a class="btn teal" href="#/lessons">✎ Plan a lesson</a>${hr ? `<a class="btn primary" href="#/register/${hr.id}">Take attendance</a>` : ''}</div></header>
    ${hr && !hr.submitted ? `<div class="alert-strip"><div class="alert-item a-warn"><span>●</span><span>${esc(hr.name)} register not yet submitted today</span><a href="#/register/${hr.id}">Take attendance →</a></div></div>` : ''}
    <div class="grid kpis">
      ${kpi('Homeroom today', hr ? (hr.submitted ? '<span class="good">Submitted</span>' : '<span class="warn">Open</span>') : '·', hr ? esc(hr.name) : 'No homeroom')}
      ${kpi('AI grading queue', d.grading.reduce((a, g) => a + g.pending, 0), `${d.grading.reduce((a, g) => a + g.flagged, 0)} flagged for a closer look`)}
      ${kpi('Students at risk', d.atRisk.length, `${d.atRisk.filter((r) => r.tier === 'high').length} high · in my classes`)}
      ${kpi('Flagged tutor chats', d.flaggedChats, 'guardrails triggered')}
      ${kpi('My AI actions', d.myAi.used, d.myAi.cap ? `cap ${d.myAi.cap} / month` : 'no personal cap')}
    </div>
    <div class="grid two" style="margin-top:14px">
      <div class="stack">
        <div class="card flush"><div class="card-h"><h2>My courses</h2></div><table><thead><tr><th>Course</th><th>Students</th><th>Average</th><th>Below 70%</th><th>Missing (3 wks)</th></tr></thead><tbody>
          ${d.courses.map((c) => `<tr class="click" data-href="#/gradebook/${c.id}"><td><b>${esc(c.name)}</b></td><td>${c.students}</td><td>${c.average}%</td><td class="${c.below70 ? 'bad' : ''}">${c.below70}</td><td class="${c.missing ? 'warn' : ''}">${c.missing}</td></tr>`).join('')}</tbody></table></div>
        <div class="card"><div class="card-h"><h2>AI grading queue</h2><a class="small" href="#/grading">All →</a></div>
          ${d.grading.map((g) => `<div class="row spread" style="padding:6px 0"><div><b>${esc(g.title)}</b> <span class="muted small">· ${esc(g.course)}</span></div><div class="row"><span class="badge s-pending">${g.pending} to review</span>${g.flagged ? `<span class="badge s-partial">${g.flagged} flagged</span>` : ''}<a class="btn small" href="#/assessment/${g.id}">Review</a></div></div>`).join('') || '<div class="muted">Nothing to review.</div>'}</div>
      </div>
      <div class="stack">
        <div class="card"><div class="card-h"><h2>At-risk in my classes</h2><a class="small" href="#/risk">Board →</a></div>
          ${d.atRisk.map((r) => `<div class="row spread" style="padding:5px 0;border-bottom:1px solid var(--line)"><span>${studentLink(r.student)} <span class="muted small">Gr ${r.student.gradeLabel}</span></span><span>${tier(r.tier)} <span class="small muted">${r.score}</span></span></div>`).join('') || '<div class="muted">No flagged students.</div>'}</div>
        <div class="card"><div class="card-h"><h2>Conferences booked</h2></div>${d.conferences.map((c) => `<div class="small" style="padding:4px 0">${dt(c.start)} · <b>${esc(c.family)}</b> family (${esc(c.student?.first || '')}) · ${c.mode}</div>`).join('') || '<div class="muted small">No bookings yet.</div>'}</div>
      </div>
    </div>`;
  $view.querySelectorAll('tr[data-href]').forEach((tr) => tr.addEventListener('click', () => { location.hash = tr.dataset.href; }));
}

// ---------------- Students ----------------
async function viewStudents() {
  const q = hashQuery();
  const d = await api(`/students?${qs(q)}`);
  const sel = (name, opts, v) => `<select data-f="${name}"><option value="">${opts[0][1]}</option>${opts.slice(1).map(([k, l]) => `<option value="${k}" ${String(v ?? '') === String(k) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  $view.innerHTML = `
    <header class="top"><div><h1>Students</h1><div class="sub">${d.total} student${d.total === 1 ? '' : 's'} you have an educational relationship with${d.academic ? '' : ' · directory view (academic records hidden for your role)'}</div></div></header>
    <div class="row" style="margin-bottom:12px">
      <input data-f="q" placeholder="Name or ID" value="${esc(q.q || '')}" />
      ${sel('schoolId', [['', 'All schools'], ...META.schools.map((s) => [s.id, s.name])], q.schoolId)}
      ${sel('grade', [['', 'All grades'], ...[...Array(13).keys()].map((g) => [g, `Grade ${gl(g)}`])], q.grade)}
      ${sel('plan', [['', 'Any plan'], ['any', 'IEP or 504'], ['IEP', 'IEP'], ['504', '504']], q.plan)}
      ${d.academic ? sel('tier', [['', 'Any risk'], ['high', 'High risk'], ['medium', 'Medium risk']], q.tier) : ''}
    </div>
    <div class="card flush"><div class="table-wrap"><table><thead><tr><th>Student</th><th>ID</th><th>Grade</th><th>School</th><th>Attendance</th>${d.academic ? '<th>Average</th><th>Risk</th>' : ''}<th>Supports</th></tr></thead><tbody>
      ${d.items.map((s) => `<tr class="click" data-id="${s.id}"><td><b>${esc(s.name)}</b></td><td class="muted small">${s.id}</td><td>${s.gradeLabel}</td><td>${esc(s.school)}</td><td class="${s.attendance < 90 ? 'bad' : ''}">${s.attendance}%</td>${d.academic ? `<td class="${letterCls(s.average)}">${s.average ?? '·'}%</td><td>${s.risk ? `${tier(s.risk.tier)} <span class="small muted">${s.risk.score}</span>` : ''}</td>` : ''}<td>${planB(s.plan)} ${ellB(s.ell)}</td></tr>`).join('') || `<tr><td colspan="8" class="empty">No matching students.</td></tr>`}
    </tbody></table></div></div>`;
  const apply = () => {
    const f = {};
    $view.querySelectorAll('[data-f]').forEach((el) => { f[el.dataset.f] = el.value; });
    location.hash = `#/students?${qs(f)}`;
  };
  $view.querySelectorAll('select[data-f]').forEach((el) => el.addEventListener('change', apply));
  $view.querySelector('input[data-f]').addEventListener('keydown', (e) => { if (e.key === 'Enter') apply(); });
  $view.querySelectorAll('tr[data-id]').forEach((tr) => tr.addEventListener('click', () => { location.hash = `#/student/${tr.dataset.id}`; }));
}

function riskCard(r, s, { canAct = true } = {}) {
  return `<div class="card ai"><div class="card-h"><h2>At-risk prediction</h2><span>${tier(r.tier)} <b style="font-size:18px">${r.score}</b><span class="muted">/100</span></span></div>
    <div class="small muted" style="margin-bottom:6px">Last week: ${r.prevScore} (${r.prevTier})${r.isNew ? ' · <b class="bad">newly high-risk this week</b>' : ''}. The score is the sum of the factors below.</div>
    ${r.factors.map((f) => `<div class="factor"><div class="pts">+${f.points}</div><div><b>${esc(f.label)}</b><div class="small muted">${esc(f.detail)}</div></div></div>`).join('') || '<div class="muted small">No risk factors detected.</div>'}
    ${r.suggestions.length ? `<h3 style="margin-top:12px">Suggested interventions</h3><div class="row">${r.suggestions.map((x) => `<button class="small" ${canAct && can('intervention.manage') ? '' : 'disabled'} data-iv="${esc(x)}" data-sid="${s.id}" data-factor="${r.factors[0]?.key || ''}">＋ ${esc(x)}</button>`).join('')}</div>` : ''}
  </div>`;
}

function bindInterventionButtons(root, after) {
  root.querySelectorAll('[data-iv]').forEach((b) => b.addEventListener('click', () => openIntervention(b.dataset.sid, b.dataset.iv, b.dataset.factor, after)));
}

function openIntervention(studentId, type, factor, after) {
  const staff = META.users.filter((u) => ['teacher', 'counselor', 'admin'].includes(u.role));
  openDrawer(`<h2>New intervention</h2>
    <label>Intervention</label><input id="ivType" style="width:100%" value="${esc(type)}" />
    <label>Owner</label><select id="ivOwner">${staff.map((u) => `<option value="${u.id}" ${u.id === (me().role === 'teacher' ? ME : 'u-cole') ? 'selected' : ''}>${esc(u.name)} · ${esc(u.title)}</option>`).join('')}</select>
    <label>Notes</label><textarea id="ivNotes" placeholder="What will happen, by when, and how we'll know it worked."></textarea>
    <label class="inline" style="margin-top:12px"><input type="checkbox" id="ivShare" checked /> Share with the family (sends a message to the parent portal)</label>
    <div class="row" style="margin-top:16px"><button class="primary" id="ivSave">Create intervention</button><button id="ivCancel">Cancel</button></div>`);
  document.getElementById('ivCancel').onclick = closeDrawer;
  document.getElementById('ivSave').onclick = async () => {
    const r = await act(() => api('/interventions', { method: 'POST', body: { studentId, type: document.getElementById('ivType').value, owner: document.getElementById('ivOwner').value, notes: document.getElementById('ivNotes').value, shareWithFamily: document.getElementById('ivShare').checked, factor } }), (x) => `Intervention created${x.sharedWithFamily ? ' · family notified' : ''}`);
    if (r) { closeDrawer(); after?.(); }
  };
}

async function viewStudent(id) {
  const p = await api(`/students/${id}`);
  const s = p.student;
  const t = p.attendance.term;
  const r = p.risk;
  const avg = p.courses.length ? Math.round(p.courses.filter((c) => c.grade != null).reduce((a, c) => a + c.grade, 0) / Math.max(1, p.courses.filter((c) => c.grade != null).length) * 10) / 10 : null;
  $view.innerHTML = `
    <header class="top"><div class="row"><div class="avatar">${esc(s.first[0] + s.last[0])}</div><div><h1>${esc(s.name)} ${planB(s.plan?.type)} ${ellB(s.ell)}</h1><div class="sub">${s.id} · Grade ${s.gradeLabel} · ${esc(s.school)} · ${esc(s.homeroom)} (${esc(s.homeroomTeacher)}) · enrolled ${s.enrolledAt}</div></div></div>
      <div class="row no-print">${can('comms.send') ? '<button id="msgFam">✉ Message family</button>' : ''}<a class="btn" href="#/students">← Students</a></div></header>
    <div class="grid kpis">
      ${kpi('Attendance · term', `${t.rate}%`, `${t.absences} absences (${t.unexcused} unexcused) · ${t.tardies} tardies`, t.rate < 90 ? 'bad' : '')}
      ${kpi('Attendance · 3 weeks', `${p.attendance.recent.rate}%`, `${p.attendance.recent.absences} absences`, p.attendance.recent.rate < 90 ? 'bad' : '')}
      ${p.academic ? kpi('Average', avg != null ? `${avg}%` : '·', `${p.courses.reduce((a, c) => a + c.missing, 0)} missing assignments`, letterCls(avg)) : ''}
      ${r ? kpi('Risk score', `${r.score}`, `${r.tier} risk · was ${r.prevScore} last week`, r.tier === 'high' ? 'bad' : r.tier === 'medium' ? 'warn' : 'good') : ''}
    </div>
    <div class="grid two" style="margin-top:14px">
      <div class="stack">
        ${p.academic ? `<div class="card flush"><div class="card-h"><h2>Courses</h2></div><table><thead><tr><th>Course</th><th>Teacher</th><th>Grade</th><th>Missing</th><th class="hide-sm">Recent work</th></tr></thead><tbody>
          ${p.courses.map((c) => `<tr><td><b>${esc(c.name)}</b></td><td>${esc(c.teacher)}</td><td class="${letterCls(c.grade)}"><b>${c.letter}</b> ${c.grade ?? '·'}%</td><td class="${c.missing ? 'bad' : ''}">${c.missing}</td><td class="hide-sm small">${c.assignments.filter((a) => !a.future && a.score !== undefined).slice(-4).map((a) => `<span title="${esc(a.title)} · due ${a.due}" class="${a.score === null ? 'bad' : ''}">${a.score === null ? 'M' : Math.round((a.score / a.points) * 100)}</span>`).join(' · ')}</td></tr>`).join('')}</tbody></table></div>` : ''}
        <div class="card"><div class="card-h"><h2>Attendance this term</h2><span class="small muted">${code('P')} present ${code('T')} tardy ${code('E')} excused ${code('A')} unexcused</span></div>
          <div class="cal">${p.attendance.calendar.map((c) => `<span title="${c.date}">${code(c.code)}</span>`).join('')}</div></div>
        ${p.incidents?.length ? `<div class="card"><h2>Behavior notes</h2><ul class="timeline">${p.incidents.map((i) => `<li><b>${esc(i.type)}</b> <span class="muted small">· ${i.date}</span><div class="small">${esc(i.note)}</div></li>`).join('')}</ul></div>` : ''}
        ${p.invoices ? `<div class="card flush"><div class="card-h"><h2>Tuition & fees</h2></div><table><thead><tr><th>Invoice</th><th>Due</th><th>Amount</th><th>Balance</th><th>Status</th></tr></thead><tbody>${p.invoices.map((i) => `<tr><td>${esc(i.title)}</td><td>${i.due}</td><td>${money(i.amount)}</td><td>${money(i.balance)}</td><td>${st(i.status)}</td></tr>`).join('')}</tbody></table></div>` : ''}
      </div>
      <div class="stack">
        ${r ? riskCard(r, s) : ''}
        ${p.interventions ? `<div class="card"><div class="card-h"><h2>Interventions</h2></div>${p.interventions.map((i) => `<div style="padding:6px 0;border-bottom:1px solid var(--line)"><div class="row spread"><b>${esc(i.type)}</b>${st(i.status)}</div><div class="small muted">${esc(i.ownerName)} · ${ago(i.createdAt)}${i.sharedWithFamily ? ' · shared with family' : ''}</div>${i.notes ? `<div class="small">${esc(i.notes)}</div>` : ''}</div>`).join('') || '<div class="muted small">None yet.</div>'}</div>` : ''}
        <div class="card"><div class="card-h"><h2>${s.plan ? `${s.plan.type} plan` : 'IEP / 504'}</h2>${can('plans.manage') ? '<button class="small" id="editPlan">Edit</button>' : ''}</div>
          ${s.plan ? `<div class="small muted">Case manager ${esc(s.plan.caseManager)} · review ${s.plan.reviewDate}</div><ul>${s.plan.accommodations.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>` : '<div class="muted small">No plan on file.</div>'}</div>
        <div class="card"><h2>Family</h2>${p.family.guardians.map((g) => `<div><b>${esc(g.name)}</b> <span class="muted small">· ${esc(g.relation)}</span><div class="small muted">${esc(g.email)} · ${esc(g.phone)}</div></div>`).join('')}
          ${p.family.siblings.length ? `<div class="small" style="margin-top:8px">Siblings: ${p.family.siblings.map((x) => studentLink(x)).join(', ')}</div>` : ''}</div>
        ${p.tutor != null ? `<div class="card small"><b>${p.tutor}</b> AI tutor conversation${p.tutor === 1 ? '' : 's'} logged · <a href="#/tutor">View logs</a></div>` : ''}
      </div>
    </div>`;
  bindInterventionButtons($view, () => viewStudent(id));
  document.getElementById('msgFam')?.addEventListener('click', () => openMessage(s));
  document.getElementById('editPlan')?.addEventListener('click', () => {
    openDrawer(`<h2>Edit plan · ${esc(s.name)}</h2><label>Plan type</label><select id="plType"><option value="">None</option><option ${s.plan?.type === 'IEP' ? 'selected' : ''}>IEP</option><option ${s.plan?.type === '504' ? 'selected' : ''}>504</option></select>
      <label>Accommodations (one per line)</label><textarea id="plAcc">${esc((s.plan?.accommodations || []).join('\n'))}</textarea>
      <label>Review date</label><input type="date" id="plDate" value="${s.plan?.reviewDate || ''}" />
      <div class="row" style="margin-top:14px"><button class="primary" id="plSave">Save plan</button></div>`);
    document.getElementById('plSave').onclick = async () => {
      const type = document.getElementById('plType').value || null;
      const ok = await act(() => api(`/students/${s.id}/plan`, { method: 'PUT', body: { type, accommodations: document.getElementById('plAcc').value.split('\n').map((x) => x.trim()).filter(Boolean), reviewDate: document.getElementById('plDate').value || undefined } }), 'Plan saved');
      if (ok !== null) { closeDrawer(); viewStudent(id); }
    };
  });
}

function openMessage(s) {
  openDrawer(`<h2>Message ${esc(s.name || s.first)}'s family</h2><label>Subject</label><input id="mSub" style="width:100%" />
    <label>Message</label><textarea id="mBody"></textarea><div class="row" style="margin-top:12px"><button class="primary" id="mSend">Send to parent portal</button></div>`);
  document.getElementById('mSend').onclick = async () => {
    const r = await act(() => api('/messages', { method: 'POST', body: { studentId: s.id, subject: document.getElementById('mSub').value, body: document.getElementById('mBody').value } }), 'Message sent');
    if (r) closeDrawer();
  };
}

// ---------------- Attendance ----------------
async function viewAttendance() {
  const d = await api('/attendance');
  if (me().role === 'teacher' && d.homerooms.length === 1 && !d.homerooms[0].submitted) { location.hash = `#/register/${d.homerooms[0].id}`; return; }
  const pending = d.homerooms.filter((h) => !h.submitted);
  $view.innerHTML = `
    <header class="top"><div><h1>Attendance</h1><div class="sub">${dd(d.today)} · ${d.homerooms.length - pending.length} of ${d.homerooms.length} registers submitted</div></div></header>
    <div class="grid two">
      <div class="card flush"><div class="card-h"><h2>Homeroom registers · today</h2></div><table><thead><tr><th>Homeroom</th><th>School</th><th>Teacher</th><th>Status</th><th>Present</th><th>Absent</th><th>Term rate</th></tr></thead><tbody>
        ${d.homerooms.map((h) => `<tr class="click" data-id="${h.id}"><td><b>${esc(h.name)}</b></td><td>${esc(h.school)}</td><td>${esc(h.teacher)}</td><td>${h.submitted ? '<span class="badge s-paid">submitted</span>' : '<span class="badge s-partial">open</span>'}</td><td>${h.submitted ? h.present : '·'}</td><td>${h.submitted ? h.absent : '·'}</td><td>${h.termRate}%</td></tr>`).join('')}</tbody></table></div>
      <div class="card"><h2>Weekly attendance</h2>${lines([{ name: 'Attendance %', color: 'var(--accent)', points: d.trend.map((w) => ({ t: Date.parse(`${w.week}T12:00:00Z`), value: w.rate })) }], { format: (v) => `${Math.round(v)}%`, min: 85 })}
        <div class="explain" style="margin-top:12px">Unexcused absences trigger an automatic message to the family's parent portal the moment a register is submitted.</div></div>
    </div>`;
  $view.querySelectorAll('tr[data-id]').forEach((tr) => tr.addEventListener('click', () => { location.hash = `#/register/${tr.dataset.id}`; }));
}

async function viewRegister(hrId) {
  const d = await api(`/attendance/${hrId}`);
  const marks = Object.fromEntries(d.students.map((s) => [s.id, s.today === '-' ? 'P' : s.today]));
  const submitted = !d.students.some((s) => s.today === '-');
  const render = () => {
    $view.innerHTML = `
      <header class="top"><div><h1>${esc(d.homeroom.name)}</h1><div class="sub">${dd(d.date)} · ${esc(d.homeroom.teacher)} · ${submitted ? 'submitted (you can still correct it)' : 'register open'}</div></div>
        <div class="row">${d.homeroom.canTake ? '<button id="allP">Mark all present</button><button class="primary" id="submit">Submit register</button>' : '<span class="muted small">View only</span>'}<a class="btn" href="#/attendance">←</a></div></header>
      <div class="card flush"><table><thead><tr><th>Student</th><th class="hide-sm">Last 5 days</th><th>Today</th><th class="hide-sm">Term</th></tr></thead><tbody>
        ${d.students.map((s) => `<tr><td><b>${esc(s.name)}</b> ${planB(s.plan)} ${ellB(s.ell)}${s.accommodations.length ? ` <span class="small muted" title="${esc(s.accommodations.join(' · '))}">ⓘ<span class="acc-note"> accommodations</span></span>` : ''}</td>
          <td class="hide-sm"><span class="cal">${s.recent.map(code).join('')}</span></td>
          <td><span class="mark" data-sid="${s.id}">${['P', 'T', 'E', 'A'].map((c) => `<button class="${c} ${marks[s.id] === c ? 'on' : ''}" data-c="${c}" title="${{ P: 'Present', T: 'Tardy', E: 'Excused', A: 'Unexcused' }[c]}" ${d.homeroom.canTake ? '' : 'disabled'}>${c}</button>`).join('')}</span></td>
          <td class="hide-sm ${s.termRate < 90 ? 'bad' : ''}">${s.termRate}%</td></tr>`).join('')}</tbody></table></div>
      <p class="muted small">P present · T tardy · E excused absence · A unexcused absence (family is notified automatically).</p>`;
    $view.querySelectorAll('.mark').forEach((m) => m.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      marks[m.dataset.sid] = b.dataset.c;
      m.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    }));
    document.getElementById('allP')?.addEventListener('click', () => { for (const k in marks) marks[k] = 'P'; render(); });
    document.getElementById('submit')?.addEventListener('click', async () => {
      const r = await act(() => api(`/attendance/${hrId}`, { method: 'POST', body: { marks } }), (x) => `Register saved: ${x.summary.P + x.summary.T} present, ${x.summary.E + x.summary.A} absent${x.notified.length ? ` · ${x.notified.length} famil${x.notified.length > 1 ? 'ies' : 'y'} notified` : ''}`);
      if (r) location.hash = '#/attendance';
    });
  };
  render();
}

// ---------------- Gradebook ----------------
async function viewGradebook(courseId) {
  if (!courseId) {
    const mine = META.courses.filter((c) => me().role !== 'teacher' || c.teacherId === ME);
    if (me().role === 'teacher' && mine.length) { location.hash = `#/gradebook/${mine.find((c) => c.grade === 7)?.id || mine[0].id}`; return; }
    $view.innerHTML = `<header class="top"><div><h1>Gradebook</h1><div class="sub">Choose a course</div></div></header>
      <div class="grid three">${META.schools.map((s) => `<div class="card"><h2>${esc(s.name)}</h2>${mine.filter((c) => c.schoolId === s.id).map((c) => `<a class="chip" href="#/gradebook/${c.id}">${esc(c.name)}</a>`).join('')}</div>`).join('')}</div>`;
    return;
  }
  const d = await api(`/gradebook/${courseId}`);
  const mine = META.courses.filter((c) => c.teacherId === ME);
  $view.innerHTML = `
    <header class="top"><div><h1>${esc(d.course.name)}</h1><div class="sub">${esc(d.course.teacher)} · ${d.rows.length} students · class average ${d.average}% · missing work counts as zero; blank = not yet graded</div></div>
      <div class="row">${mine.length > 1 ? `<select id="crs">${mine.map((c) => `<option value="${c.id}" ${c.id === courseId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>` : ''}${d.course.canEdit ? '<button id="addA">＋ Assignment</button>' : ''}</div></header>
    <div class="card flush"><div class="table-wrap"><table class="gb"><thead><tr><th>Student</th>${d.assignments.map((a) => `<th title="${esc(a.title)}">${esc(a.title)}<small>${a.due.slice(5)} · ${a.points} pts${a.assessmentId ? ' · AI' : ''}</small></th>`).join('')}<th>Grade</th></tr></thead><tbody>
      ${d.rows.map((r) => `<tr><td><a href="#/student/${r.id}">${esc(r.name)}</a> ${planB(r.plan)}${r.accommodations.length ? ` <span title="${esc(r.accommodations.join(' · '))}">ⓘ</span>` : ''}</td>
        ${d.assignments.map((a) => { const v = r.scores[a.id]; const future = a.due > d.today; return `<td>${d.course.canEdit && !future ? `<input data-a="${a.id}" data-s="${r.id}" placeholder="${a.assessmentId ? 'AI' : ''}" title="${a.assessmentId && v === undefined ? 'AI-graded: awaiting teacher review' : ''}" value="${v === null ? 'M' : v ?? ''}" class="${v === null ? 'miss' : ''}" aria-label="${esc(r.name)} ${esc(a.title)}" />` : `<span class="${v === null ? 'miss' : future ? 'future' : ''}">${v === null ? 'M' : v ?? (future ? 'due' : '')}</span>`}</td>`; }).join('')}
        <td class="${letterCls(r.grade)}" data-g="${r.id}"><b>${r.letter}</b> ${r.grade ?? '·'}</td></tr>`).join('')}</tbody></table></div></div>
    <p class="muted small">Type a score, or <b>M</b> for missing. Changes save instantly, recalculate the course grade and feed the at-risk model.</p>`;
  document.getElementById('crs')?.addEventListener('change', (e) => { location.hash = `#/gradebook/${e.target.value}`; });
  $view.querySelectorAll('input[data-a]').forEach((inp) => inp.addEventListener('change', async () => {
    const raw = inp.value.trim();
    const value = /^m$/i.test(raw) ? null : raw === '' ? '' : Number(raw);
    const r = await act(() => api(`/gradebook/${courseId}/scores`, { method: 'PUT', body: { assignmentId: inp.dataset.a, studentId: inp.dataset.s, value } }));
    if (r) { inp.classList.toggle('miss', value === null); const g = $view.querySelector(`[data-g="${inp.dataset.s}"]`); if (g) g.innerHTML = `<b>${r.grade == null ? '-' : r.grade >= 90 ? 'A' : r.grade >= 80 ? 'B' : r.grade >= 70 ? 'C' : r.grade >= 60 ? 'D' : 'F'}</b> ${r.grade ?? '·'}`; toast('Saved'); }
  }));
  document.getElementById('addA')?.addEventListener('click', () => {
    openDrawer(`<h2>New assignment · ${esc(d.course.name)}</h2><label>Title</label><input id="aT" style="width:100%" placeholder="e.g. Homework 5" />
      <div class="form-grid"><div><label>Type</label><select id="aY"><option>Homework</option><option>Quiz</option><option>Unit test</option><option>Lab / Project</option></select></div><div><label>Points</label><input id="aP" type="number" value="20" /></div><div><label>Due</label><input id="aD" type="date" /></div></div>
      <div class="row" style="margin-top:14px"><button class="primary" id="aS">Add</button></div>`);
    document.getElementById('aS').onclick = async () => {
      const y = document.getElementById('aY').value;
      const r = await act(() => api(`/gradebook/${courseId}/assignments`, { method: 'POST', body: { title: document.getElementById('aT').value, type: y, points: Number(document.getElementById('aP').value), due: document.getElementById('aD').value || undefined, weight: y === 'Unit test' ? 3 : y === 'Quiz' ? 2 : 1 } }), 'Assignment added');
      if (r) { closeDrawer(); viewGradebook(courseId); }
    };
  });
}

// ---------------- IEP & 504 ----------------
async function viewPlans() {
  const d = await api('/plans');
  $view.innerHTML = `
    <header class="top"><div><h1>IEP & 504 plans</h1><div class="sub">Accommodations surface automatically in attendance, gradebook, AI grading and lesson planning.</div></div><div class="row">${can('reports.run') ? '<a class="btn" href="#/reports">Compliance report</a>' : ''}</div></header>
    <div class="grid kpis">${kpi('IEPs', d.iep)}${kpi('504 plans', d.s504)}${kpi('Reviews overdue', d.overdue, '', d.overdue ? 'bad' : 'good')}${kpi('Due within 30 days', d.soon, '', d.soon ? 'warn' : '')}</div>
    <div class="card flush" style="margin-top:14px"><table><thead><tr><th>Student</th><th>Grade</th><th>School</th><th>Plan</th><th>Accommodations</th><th>Review</th></tr></thead><tbody>
      ${d.items.map((s) => `<tr class="click" data-id="${s.id}"><td><b>${esc(s.name)}</b></td><td>${s.gradeLabel}</td><td>${esc(s.school)}</td><td>${planB(s.plan.type)}</td><td class="small">${s.plan.accommodations.map(esc).join(' · ')}</td><td class="${s.daysUntilReview < 0 ? 'bad' : s.daysUntilReview <= 30 ? 'warn' : ''}">${s.plan.reviewDate} <span class="small muted">(${s.daysUntilReview < 0 ? `${-s.daysUntilReview}d overdue` : `in ${s.daysUntilReview}d`})</span></td></tr>`).join('') || '<tr><td colspan="6" class="empty">No plans visible to you.</td></tr>'}</tbody></table></div>`;
  $view.querySelectorAll('tr[data-id]').forEach((tr) => tr.addEventListener('click', () => { location.hash = `#/student/${tr.dataset.id}`; }));
}

// ---------------- AI: Lesson planner ----------------
async function viewLessons() {
  const plans = await api('/lessons');
  const myCourses = META.courses.filter((c) => me().role !== 'teacher' || c.teacherId === ME);
  const def = myCourses.find((c) => c.grade === 7) || myCourses[0];
  $view.innerHTML = `
    <header class="top"><div><h1>Lesson planner <span class="chip teal">AI</span></h1><div class="sub">Grade + standard + topic → a complete plan mapped to Common Core, NGSS or C3, adapted to the IEP/504 and ELL profile of the class.</div></div></header>
    <div class="grid two">
      <div class="stack">
        <div class="card"><div class="form-grid">
          <div><label>Class</label><select id="lpCourse"><option value="">(no class)</option>${myCourses.map((c) => `<option value="${c.id}" ${c.id === def?.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
          <div><label>Grade</label><select id="lpGrade">${[...Array(13).keys()].map((g) => `<option value="${g}" ${g === (def?.grade ?? 7) ? 'selected' : ''}>Grade ${gl(g)}</option>`).join('')}</select></div>
          <div><label>Subject</label><select id="lpSubj">${META.subjects.map((s) => `<option ${s === (def?.subject || 'Math') ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
          <div><label>Minutes</label><input id="lpMin" type="number" value="50" min="20" max="120" /></div></div>
          <label>Topic</label><input id="lpTopic" style="width:100%" placeholder="e.g. unit rates with tables and graphs" value="proportional relationships in tables" />
          <label>Standard</label><select id="lpStd" style="width:100%"></select>
          <div class="row" style="margin-top:14px"><button class="teal" id="lpGo">✦ Generate lesson plan</button><span class="muted small">Uses 1 AI action</span></div>
        </div>
        <div id="lpOut"></div>
      </div>
      <div class="card"><h2>My plan library</h2><div id="lpLib">${plans.map((p) => `<div class="row spread" style="padding:6px 0;border-bottom:1px solid var(--line)"><a href="#" data-plan="${p.id}">${esc(p.title)}</a><span class="small muted">${ago(p.createdAt)}</span></div>`).join('') || '<div class="muted small">No saved plans yet.</div>'}</div></div>
    </div>`;
  const $ = (id) => document.getElementById(id);
  const loadStd = async () => {
    const list = await api(`/standards?${qs({ grade: $('lpGrade').value, subject: $('lpSubj').value, topic: $('lpTopic').value })}`);
    $('lpStd').innerHTML = `<option value="">Auto-select best match</option>${list.map((s, i) => `<option value="${s.code}" ${i === 0 && $('lpTopic').value ? 'selected' : ''}>${s.code} (${s.framework}): ${esc(s.text)}</option>`).join('')}`;
  };
  $('lpCourse').addEventListener('change', () => { const c = META.courses.find((x) => x.id === $('lpCourse').value); if (c) { $('lpGrade').value = c.grade; $('lpSubj').value = c.subject; } loadStd(); });
  ['lpGrade', 'lpSubj'].forEach((id) => $(id).addEventListener('change', loadStd));
  $('lpTopic').addEventListener('change', loadStd);
  await loadStd();
  $('lpGo').addEventListener('click', async () => {
    $('lpGo').disabled = true;
    $('lpOut').innerHTML = '<div class="card thinking muted">Generating a standards-aligned plan…</div>';
    const r = await act(() => api('/lessons', { method: 'POST', body: { courseId: $('lpCourse').value || undefined, grade: Number($('lpGrade').value), subject: $('lpSubj').value, topic: $('lpTopic').value, standard: $('lpStd').value || undefined, minutes: Number($('lpMin').value) } }), 'Lesson plan saved to your library');
    $('lpGo').disabled = false;
    $('lpOut').innerHTML = r ? planHtml(r.plan) : '';
    if (r) viewLessonsLib();
  });
  const bindLib = () => $view.querySelectorAll('[data-plan]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); const p = plans.find((x) => x.id === a.dataset.plan); if (p) $('lpOut').innerHTML = planHtml(p); }));
  const viewLessonsLib = async () => { const ps = await api('/lessons'); plans.splice(0, plans.length, ...ps); $('lpLib').innerHTML = ps.map((p) => `<div class="row spread" style="padding:6px 0;border-bottom:1px solid var(--line)"><a href="#" data-plan="${p.id}">${esc(p.title)}</a><span class="small muted">${ago(p.createdAt)}</span></div>`).join(''); bindLib(); };
  bindLib();
  if (plans[0]) $('lpOut').innerHTML = planHtml(plans[0]);
}

function planHtml(p) {
  const d = p.differentiation || {};
  return `<div class="card ai"><div class="card-h"><div><h2 style="font-size:18px">${esc(p.title)}</h2><div class="small muted">${p.minutes} minutes · ${esc(p.engine === 'claude' ? 'written by Claude, validated' : 'local template engine')} · ${p.createdAt ? ago(p.createdAt) : ''}</div></div><button class="small no-print" onclick="window.print()">Print</button></div>
    ${(p.standards || []).map((s) => `<div class="explain" style="margin-bottom:10px"><b>${esc(s.code)}</b> (${esc(s.framework)}): ${esc(s.text)}</div>`).join('')}
    <h3>Objectives</h3><ul>${(p.objectives || []).map((o) => `<li>${esc(o)}</li>`).join('')}</ul>
    <div class="row"><b class="small">Vocabulary:</b> ${(p.vocabulary || []).map((v) => `<span class="chip">${esc(v)}</span>`).join('')}</div>
    <div class="row" style="margin-top:4px"><b class="small">Materials:</b> <span class="small">${(p.materials || []).map(esc).join(' · ')}</span></div>
    <h3 style="margin-top:12px">Agenda</h3><table class="agenda"><tbody>${(p.agenda || []).map((a) => `<tr><td>${a.minutes} min</td><td><b>${esc(a.phase)}</b><div class="small">${esc(a.activity)}</div></td></tr>`).join('')}</tbody></table>
    <h3 style="margin-top:12px">Differentiation</h3>
    <div class="grid half"><div class="explain"><b>Support:</b> ${esc(d.support)}</div><div class="explain"><b>English learners:</b> ${esc(d.ell)}</div>
      <div class="explain"><b>IEP/504 accommodations in this class:</b><ul style="margin:4px 0;padding-left:18px">${(d.accommodations || []).map((a) => `<li>${esc(a)}</li>`).join('')}</ul></div><div class="explain"><b>Extension:</b> ${esc(d.extension)}</div></div>
    <h3 style="margin-top:12px">Assessment</h3><div class="small"><b>Formative:</b> ${esc(p.assessment?.formative)}<br><b>Exit ticket:</b> ${esc(p.assessment?.exitTicket)}<br><b>Success criteria:</b> ${(p.assessment?.successCriteria || []).map(esc).join(' · ')}</div>
    <h3 style="margin-top:12px">Homework</h3><div class="small">${esc(p.homework)}</div></div>`;
}

// ---------------- AI: At-risk ----------------
async function viewRisk() {
  const q = hashQuery();
  const d = await api(`/risk?${qs(q)}`);
  const rc = document.getElementById('riskCount'); if (rc) rc.textContent = d.counts.newHigh || '';
  $view.innerHTML = `
    <header class="top"><div><h1>At-risk prediction <span class="chip teal">AI</span></h1><div class="sub">Weekly early-warning view from attendance, grades, missing work and behavior notes. Every score is explained; staff decide the intervention.</div></div>
      <div class="row"><button id="refresh">↻ Refresh predictions</button></div></header>
    <div class="grid kpis">${kpi('High risk', d.counts.high, `score ≥ ${d.thresholds.high}`, 'bad')}${kpi('Medium risk', d.counts.medium, `score ≥ ${d.thresholds.medium}`, 'warn')}${kpi('Newly high-risk', d.counts.newHigh, 'since last week')}${kpi('Open interventions', d.interventions.filter((i) => i.status !== 'closed').length, `${d.interventions.length} total`)}</div>
    <div class="row" style="margin:14px 0 10px">
      <select data-f="schoolId"><option value="">All schools</option>${META.schools.map((s) => `<option value="${s.id}" ${q.schoolId === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>
      <select data-f="grade"><option value="">All grades</option>${[...Array(13).keys()].map((g) => `<option value="${g}" ${String(q.grade) === String(g) ? 'selected' : ''}>Grade ${gl(g)}</option>`).join('')}</select>
      <select data-f="tier"><option value="">High + medium</option><option value="high" ${q.tier === 'high' ? 'selected' : ''}>High only</option><option value="medium" ${q.tier === 'medium' ? 'selected' : ''}>Medium only</option></select>
      <span class="muted small">${d.lastRun ? `Last refreshed ${ago(d.lastRun.at)}` : 'Computed live from current records'}</span>
    </div>
    <div class="card flush"><div class="table-wrap"><table><thead><tr><th>Student</th><th>Grade</th><th>School</th><th>Score</th><th>Δ week</th><th>Top factors</th><th>Interventions</th></tr></thead><tbody>
      ${d.items.map((r, i) => `<tr class="click" data-i="${i}"><td><b>${esc(r.student.name)}</b> ${planB(r.student.plan)} ${r.isNew ? '<span class="badge t-high">NEW</span>' : ''}</td><td>${r.student.gradeLabel}</td><td>${esc(r.student.school)}</td><td>${tier(r.tier)} <b>${r.score}</b>${scorebar(r.score)}</td><td class="${r.delta > 0 ? 'bad' : r.delta < 0 ? 'good' : 'muted'}">${r.delta > 0 ? '▲' : r.delta < 0 ? '▼' : ''}${Math.abs(r.delta) || '·'}</td><td>${r.factors.slice(0, 2).map((f) => `<span class="chip">${esc(f.label)}</span>`).join('')}</td><td>${r.openInterventions ? `<span class="badge s-in_progress">${r.openInterventions} open</span>` : '<span class="muted small">none</span>'}</td></tr>`).join('') || '<tr><td colspan="7" class="empty">No flagged students.</td></tr>'}</tbody></table></div></div>
    <div class="card flush" style="margin-top:14px"><div class="card-h"><h2>Interventions</h2></div><table><thead><tr><th>Student</th><th>Intervention</th><th>Owner</th><th>Created</th><th>Status</th><th></th></tr></thead><tbody>
      ${d.interventions.map((i) => `<tr><td>${studentLink(i.student)}</td><td>${esc(i.type)}${i.sharedWithFamily ? ' <span class="chip">family notified</span>' : ''}</td><td>${esc(i.ownerName)}</td><td>${ago(i.createdAt)}</td><td>${st(i.status)}</td><td>${can('intervention.manage') && i.status !== 'closed' ? `<button class="small" data-adv="${i.id}" data-to="${i.status === 'open' ? 'in_progress' : 'closed'}">${i.status === 'open' ? 'Start' : 'Close'}</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">No interventions yet. Open a student to create one.</td></tr>'}</tbody></table></div>`;
  $view.querySelectorAll('select[data-f]').forEach((el) => el.addEventListener('change', () => { const f = {}; $view.querySelectorAll('select[data-f]').forEach((x) => { f[x.dataset.f] = x.value; }); location.hash = `#/risk?${qs(f)}`; }));
  document.getElementById('refresh').addEventListener('click', async () => { const r = await act(() => api('/risk/refresh', { method: 'POST' }), (x) => `Predictions refreshed: ${x.run.high} high, ${x.run.medium} medium`); if (r) viewRisk(); });
  $view.querySelectorAll('[data-adv]').forEach((b) => b.addEventListener('click', async () => { if (await act(() => api(`/interventions/${b.dataset.adv}`, { method: 'PATCH', body: { status: b.dataset.to } }), 'Intervention updated')) viewRisk(); }));
  $view.querySelectorAll('tr[data-i]').forEach((tr) => tr.addEventListener('click', () => {
    const r = d.items[Number(tr.dataset.i)];
    openDrawer(`<h2>${esc(r.student.name)}</h2><div class="small muted" style="margin-bottom:10px">Grade ${r.student.gradeLabel} · ${esc(r.student.school)} · <a href="#/student/${r.student.id}">Open full record →</a></div>${riskCard(r, r.student)}`);
    bindInterventionButtons($drawerBody, () => viewRisk());
  }));
}

// ---------------- AI: Auto-grading ----------------
async function viewGrading() {
  const list = await api('/assessments');
  $view.innerHTML = `
    <header class="top"><div><h1>Auto-grading <span class="chip teal">AI</span></h1><div class="sub">Rubric-based grading of short answers and essays. AI suggests, with evidence for every point awarded; teachers approve or override before anything reaches the gradebook.</div></div></header>
    <div class="grid half">${list.map((a) => `<div class="card"><div class="card-h"><div><h2>${esc(a.title)}</h2><div class="small muted">${esc(a.course)} · ${esc(a.standard)} · due ${a.due} · ${a.questions} question${a.questions > 1 ? 's' : ''}</div></div><a class="btn primary small" href="#/assessment/${a.id}">Review</a></div>
      <div class="row"><span class="badge s-pending">${a.pending} pending</span>${a.flagged ? `<span class="badge s-partial">${a.flagged} flagged low-confidence</span>` : ''}<span class="badge s-approved">${a.approved} approved</span><span class="small muted">AI class average ${a.avgAi}%</span></div></div>`).join('') || '<div class="card empty">No assessments for your courses.</div>'}</div>`;
}

async function viewAssessment(id) {
  const a = await api(`/assessments/${id}`);
  const pend = a.submissions.filter((s) => s.review.status === 'pending');
  const confident = pend.filter((s) => !s.ai.needsReview).length;
  const max = a.questions.reduce((x, q) => x + q.points, 0);
  $view.innerHTML = `
    <header class="top"><div><h1>${esc(a.title)}</h1><div class="sub">${esc(a.course)} · ${esc(a.standard)} · ${a.submissions.length} submissions · ${pend.length} pending review</div></div>
      <div class="row"><button id="rerun">↻ Re-run AI grading</button><button class="primary" id="bulk" ${confident ? '' : 'disabled'}>Approve ${confident} high-confidence</button><a class="btn" href="#/grading">←</a></div></header>
    <div class="grid two">
      <div class="card flush"><div class="table-wrap"><table><thead><tr><th>Student</th><th>AI score</th><th>Confidence</th><th>Status</th><th>Final</th></tr></thead><tbody>
        ${a.submissions.map((s, i) => `<tr class="click" data-i="${i}"><td><b>${esc(s.student.name)}</b> ${planB(s.student.plan)}</td><td>${s.ai.score}/${max}</td><td>${s.ai.needsReview ? `<span class="badge s-partial">${Math.round(s.ai.confidence * 100)}% · review</span>` : `<span class="small muted">${Math.round(s.ai.confidence * 100)}%</span>`}</td><td>${st(s.review.status)}</td><td>${s.review.score != null ? `<b>${s.review.score}</b>/${max}` : '·'}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="stack">
        <div class="card"><h2>Questions & rubric</h2>${a.questions.map((q) => `<div style="margin-bottom:12px"><b>${q.id.toUpperCase()} (${q.points} pts):</b> ${esc(q.prompt)}<ul class="small">${q.rubric.map((c) => `<li>${esc(c.criterion)}: ${c.points} pt${c.points > 1 ? 's' : ''}</li>`).join('')}</ul></div>`).join('')}</div>
        <div class="card ai"><h2>Try the grader</h2><select id="tq">${a.questions.map((q) => `<option value="${q.id}">${q.id.toUpperCase()}</option>`).join('')}</select><textarea id="tt" placeholder="Type a sample response to see how the rubric scores it…" style="margin-top:8px"></textarea><button class="teal" id="tg" style="margin-top:8px">Grade sample</button><div id="tr" style="margin-top:10px"></div></div>
      </div>
    </div>`;
  document.getElementById('rerun').onclick = async () => { if (await act(() => api(`/assessments/${id}/grade`, { method: 'POST' }), (r) => `Re-graded ${r.graded} responses`)) viewAssessment(id); };
  document.getElementById('bulk').onclick = async () => { if (await act(() => api(`/assessments/${id}/approve-confident`, { method: 'POST' }), (r) => `Approved ${r.approved}; ${r.remaining} left for your review`)) viewAssessment(id); };
  document.getElementById('tg').onclick = async () => {
    const r = await act(() => api(`/assessments/${id}/try`, { method: 'POST', body: { questionId: document.getElementById('tq').value, text: document.getElementById('tt').value } }));
    if (r) document.getElementById('tr').innerHTML = critHtml(r.result, document.getElementById('tt').value);
  };
  $view.querySelectorAll('tr[data-i]').forEach((tr) => tr.addEventListener('click', () => openSubmission(a, a.submissions[Number(tr.dataset.i)])));
}

function highlight(text, evidence) {
  let h = esc(text);
  for (const e of evidence) if (e && !/^\d+ (words|sentences)$/.test(e)) h = h.replace(new RegExp(esc(e).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), (m) => `<mark>${m}</mark>`);
  return h;
}

function critHtml(q, text) {
  return `<div class="row spread"><b>${q.score} / ${q.max}</b><span class="small muted">confidence ${Math.round(q.confidence * 100)}%${q.flags.length ? ` · ${q.flags.join(', ').replace(/_/g, ' ')}` : ''}</span></div>
    ${text != null ? `<div class="response evidence" style="margin:6px 0">${highlight(text, q.criteria.flatMap((c) => c.evidence)) || '<i class="muted">(blank)</i>'}</div>` : ''}
    ${q.criteria.map((c) => `<div class="crit-row"><div>${esc(c.criterion)}<div class="small muted">${esc(c.note)}${c.evidence.length ? ` Evidence: ${c.evidence.map((e) => `“${esc(e)}”`).join(', ')}` : ''}</div></div><b class="${c.earned === c.points ? 'good' : c.earned ? 'warn' : 'bad'}">${c.earned}/${c.points}</b></div>`).join('')}`;
}

function openSubmission(a, s) {
  openDrawer(`<h2>${esc(s.student.name)}</h2><div class="small muted">Submitted ${dt(s.submittedAt)} · AI graded ${s.ai.gradedAt ? dt(s.ai.gradedAt) : ''} · ${st(s.review.status)}${s.accommodations.length ? ` · accommodations: ${esc(s.accommodations.join(', '))}` : ''}</div>
    ${a.questions.map((q) => { const r = s.ai.questions.find((x) => x.questionId === q.id); return `<div class="card" style="margin-top:12px"><div class="small"><b>${q.id.toUpperCase()}.</b> ${esc(q.prompt)}</div><div style="margin-top:8px">${critHtml(r, s.answers[q.id] || '')}</div>
      <div class="row" style="margin-top:8px"><label class="inline">Teacher score <input type="number" step="0.5" min="0" max="${q.points}" value="${s.review.status === 'overridden' ? '' : r.score}" data-q="${q.id}" style="width:80px" /> / ${q.points}</label></div></div>`; }).join('')}
    <label>Comment to student (optional)</label><textarea id="rvC" style="min-height:60px">${esc(s.review.comment || '')}</textarea>
    <div class="row" style="margin-top:12px"><button class="primary" id="rvA">✓ Approve AI score (${s.ai.score})</button><button id="rvO">Save my scores (override)</button></div>`);
  const send = async (action) => {
    const scores = {};
    $drawerBody.querySelectorAll('input[data-q]').forEach((i) => { scores[i.dataset.q] = Number(i.value); });
    const r = await act(() => api(`/assessments/${a.id}/submissions/${s.studentId}/review`, { method: 'POST', body: { action, scores, comment: document.getElementById('rvC').value } }), (x) => `${x.status === 'approved' ? 'Approved' : 'Override saved'}: ${x.score} posted to the gradebook`);
    if (r) { closeDrawer(); viewAssessment(a.id); }
  };
  document.getElementById('rvA').onclick = () => send('approve');
  document.getElementById('rvO').onclick = () => send('override');
}

// ---------------- AI: Tutor ----------------
async function viewTutor() {
  if (me().role === 'student') return viewTutorChat();
  const q = hashQuery();
  const d = await api(`/tutor/logs?${qs({ flagged: q.flagged })}`);
  $view.innerHTML = `
    <header class="top"><div><h1>AI tutor · conversation logs <span class="chip teal">AI</span></h1><div class="sub">The tutor is limited to enrolled courses, never gives answers to graded work, and logs every chat for teachers.</div></div>
      <div class="seg"><button class="${q.flagged ? '' : 'on'}" data-f="">All</button><button class="${q.flagged ? 'on' : ''}" data-f="1">Guardrail flags (${d.flagged})</button></div></header>
    <div class="card flush"><table><thead><tr><th>When</th><th>Student</th><th>Question</th><th>Topic</th><th>Guardrail</th></tr></thead><tbody>
      ${d.items.map((l, i) => `<tr class="click" data-i="${i}"><td class="small">${dt(l.at)}</td><td>${studentLink(l.student)}</td><td class="wrap-anywhere">${esc(l.question)}</td><td class="small">${esc(l.topic || '·')}</td><td>${l.flags.map((f) => `<span class="badge ${f === 'off_topic' ? '' : 's-overdue'}">${f.replace('_', ' ')}</span>`).join(' ') || '<span class="muted small">none</span>'}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">No conversations yet.</td></tr>'}</tbody></table></div>`;
  $view.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => { location.hash = `#/tutor?${qs({ flagged: b.dataset.f })}`; }));
  $view.querySelectorAll('tr[data-i]').forEach((tr) => tr.addEventListener('click', () => {
    const l = d.items[Number(tr.dataset.i)];
    openDrawer(`<h2>${esc(l.student.name)} · ${dt(l.at)}</h2><div class="chat" style="margin-top:12px"><div class="q-bubble">${esc(l.question)}</div><div class="a-bubble">${l.guardrail ? `<div class="guard">🛡 ${esc(l.guardrail)}</div>` : ''}${md(l.reply)}<div class="small muted">Engine: ${esc(l.engine)}${l.course ? ` · ${esc(l.course)}` : ''}</div></div></div>`);
  }));
}

async function viewTutorChat() {
  const home = await api('/me/student');
  const hist = (await api('/tutor/logs')).items.slice().reverse();
  const bubble = (l) => `<div class="q-bubble">${esc(l.question)}</div><div class="a-bubble">${l.guardrail ? `<div class="guard">🛡 ${esc(l.guardrail)}</div>` : ''}${md(l.reply)}</div>`;
  $view.innerHTML = `
    <header class="top"><div><h1>AI tutor <span class="chip teal">AI</span></h1><div class="sub">Your study helper for ${home.courses.map((c) => esc(c.name)).join(', ')}. It explains and coaches; it won't do graded work for you. Your teachers can see these chats.</div></div></header>
    <div class="chat" id="chat">${hist.map(bubble).join('')}</div>
    <div class="suggest" style="margin:14px 0">${['How do I find a unit rate?', 'Can you explain the constant of proportionality?', 'What is a theme in a story?', 'How does photosynthesis work?', 'Just give me the answer to question 1 on the quiz'].map((s) => `<button>${esc(s)}</button>`).join('')}</div>
    <form class="composer" id="tutorForm"><input id="tutorQ" placeholder="Ask about your classes…" autocomplete="off" /><button class="primary">Ask</button></form>`;
  const chat = document.getElementById('chat');
  const send = async (q) => {
    if (!q.trim()) return;
    chat.insertAdjacentHTML('beforeend', `<div class="q-bubble">${esc(q)}</div><div class="a-bubble thinking muted" id="pending">Thinking…</div>`);
    window.scrollTo(0, document.body.scrollHeight);
    const r = await act(() => api('/tutor', { method: 'POST', body: { question: q } }));
    document.getElementById('pending')?.remove();
    if (r) chat.insertAdjacentHTML('beforeend', `<div class="a-bubble">${r.guardrail ? `<div class="guard">🛡 ${esc(r.guardrail)}</div>` : ''}${md(r.reply)}</div>`);
    window.scrollTo(0, document.body.scrollHeight);
  };
  document.getElementById('tutorForm').addEventListener('submit', (e) => { e.preventDefault(); const i = document.getElementById('tutorQ'); send(i.value); i.value = ''; });
  $view.querySelectorAll('.suggest button').forEach((b) => b.addEventListener('click', () => send(b.textContent)));
  window.scrollTo(0, document.body.scrollHeight);
}

// ---------------- AI: Ask your institution ----------------
async function viewAsk() {
  const suggestions = META.insightSuggestions.filter((s) => me().role !== 'finance' || /tuition|families|admissions|enrollment/i.test(s));
  $view.innerHTML = `
    <header class="top"><div><h1>Ask Praxis <span class="chip teal">AI</span></h1><div class="sub">Ask your institution in plain English. Answers come back as tables, charts and CSV exports, computed directly from your records and scoped to what your role may see.</div></div></header>
    <form class="composer" id="askForm" style="position:static"><input id="askQ" placeholder="e.g. Which grade 7 students have more than 3 absences in the last 3 weeks?" autocomplete="off" /><button class="teal">✦ Ask</button></form>
    <div class="suggest" style="margin:6px 0 16px">${suggestions.map((s) => `<button>${esc(s)}</button>`).join('')}</div>
    <div id="askOut" class="stack">${askLog.map(askHtml).join('')}</div>`;
  const out = document.getElementById('askOut');
  const run = async (q) => {
    if (!q.trim()) return;
    out.insertAdjacentHTML('afterbegin', '<div class="card thinking muted" id="askPending">Reading your records…</div>');
    const r = await act(() => api('/insights', { method: 'POST', body: { question: q } }));
    document.getElementById('askPending')?.remove();
    if (!r) return;
    askLog.unshift(r);
    out.insertAdjacentHTML('afterbegin', askHtml(r));
  };
  document.getElementById('askForm').addEventListener('submit', (e) => { e.preventDefault(); const i = document.getElementById('askQ'); run(i.value); i.value = ''; });
  $view.querySelectorAll('.suggest button').forEach((b) => b.addEventListener('click', () => run(b.textContent)));
  const pre = hashQuery().q;
  if (pre && askLog[0]?.question !== pre) run(pre);
}

function askHtml(r) {
  const ch = r.chart && r.rows.length ? hbars(r.rows.slice(0, 14).map((row) => ({ label: String(row[r.chart.label]), value: Number(row[r.chart.value]) || 0, display: fmtCell(row[r.chart.value], r.chart.fmt), color: 'var(--teal)' })), { max: r.chart.fmt === 'pct' ? 100 : null }) : '';
  return `<div class="card ai"><div class="card-h"><h2>${esc(r.question)}</h2>${r.rows?.length ? `<a class="btn small" href="/api/v1/insights/export.csv?${qs({ q: r.question, as: ME, download: 1 })}">⤓ CSV</a>` : ''}</div>
    <div style="font-size:15px">${md(r.answer)}</div>
    <div class="small muted" style="margin:4px 0 10px">How I read it: <b>${esc(r.interpretation)}</b> · ${esc(r.engine)}${r.ms != null ? ` · ${r.ms} ms` : ''} · ${r.rowCount ?? 0} rows</div>
    ${ch}${r.columns?.length ? `<div style="max-height:360px;overflow:auto;margin-top:8px">${dataTable(r.columns, r.rows)}</div>` : ''}
    ${r.suggestions ? `<div class="suggest">${r.suggestions.map((s) => `<span class="chip">${esc(s)}</span>`).join('')}</div>` : ''}</div>`;
}

// ---------------- Admissions ----------------
async function viewAdmissions() {
  const d = await api('/admissions');
  const LBL = { inquiry: 'Inquiry', applied: 'Applied', interview: 'Interview', offered: 'Offered', enrolled: 'Enrolled', declined: 'Declined' };
  $view.innerHTML = `
    <header class="top"><div><h1>Admissions</h1><div class="sub">Inquiry → application → interview → offer → enrolled. Enrolling creates the student record, family portal login, homeroom and course placement, and first invoice in one step.</div></div><button class="primary" id="addApp">＋ New inquiry</button></header>
    <div class="board">${d.stages.map((s, si) => { const items = d.items.filter((a) => a.stage === s); return `<div class="col"><h3><span>${LBL[s]}</span><span>${items.length}</span></h3>${items.map((a) => `<div class="kcard"><div class="t">${esc(a.first)} ${esc(a.last)}</div><div class="muted">Grade ${a.gradeLabel} · ${esc(a.school)} · ${esc(a.entryTerm)}</div><div class="muted">${esc(a.source)} · since ${a.createdAt}</div>
      ${s === 'enrolled' ? (a.studentId ? `<a class="small" href="#/student/${a.studentId}">Open record →</a>` : '') : s === 'declined' ? '' : `<div class="row" style="margin-top:6px">${si > 0 ? `<button class="small" data-mv="${a.id}" data-to="${d.stages[si - 1]}">←</button>` : ''}${s === 'offered' ? `<button class="small primary" data-mv="${a.id}" data-to="enrolled">Enroll</button>` : `<button class="small" data-mv="${a.id}" data-to="${d.stages[si + 1]}">→ ${LBL[d.stages[si + 1]]}</button>`}<button class="small danger" data-mv="${a.id}" data-to="declined" title="Decline">✕</button></div>`}</div>`).join('')}</div>`; }).join('')}</div>`;
  $view.querySelectorAll('[data-mv]').forEach((b) => b.addEventListener('click', async () => {
    const r = await act(() => api(`/admissions/${b.dataset.mv}/stage`, { method: 'POST', body: { stage: b.dataset.to } }), (x) => (x.enrolledStudent ? `${x.enrolledStudent.name} enrolled: record, homeroom, courses and invoice created` : `Moved to ${x.stage}`));
    if (r) viewAdmissions();
  }));
  document.getElementById('addApp').onclick = () => {
    openDrawer(`<h2>New inquiry</h2><div class="form-grid"><div><label>First name</label><input id="nF" /></div><div><label>Last name</label><input id="nL" /></div><div><label>Entering grade</label><select id="nG">${[...Array(13).keys()].map((g) => `<option value="${g}">Grade ${gl(g)}</option>`).join('')}</select></div><div><label>Source</label><select id="nS"><option>Website</option><option>Open house</option><option>Referral</option><option>Common App</option></select></div></div>
      <label>Guardian</label><input id="nGu" style="width:100%" /><label>Email</label><input id="nE" style="width:100%" /><div class="row" style="margin-top:14px"><button class="primary" id="nSave">Add</button></div>`);
    document.getElementById('nSave').onclick = async () => {
      const r = await act(() => api('/admissions', { method: 'POST', body: { first: document.getElementById('nF').value, last: document.getElementById('nL').value, grade: Number(document.getElementById('nG').value), source: document.getElementById('nS').value, guardian: document.getElementById('nGu').value, email: document.getElementById('nE').value } }), 'Inquiry added');
      if (r) { closeDrawer(); viewAdmissions(); }
    };
  };
}

// ---------------- Finance ----------------
async function viewFinance() {
  const q = hashQuery();
  const d = await api(`/finance?${qs(q)}`);
  const k = d.kpis;
  $view.innerHTML = `
    <header class="top"><div><h1>Tuition & fees</h1><div class="sub">Billing, collections and reminders across ${META.schools.length} schools. Online payments in the full platform run through Stripe; the GL syncs to QuickBooks.</div></div>
      <div class="row">${can('finance.remind') ? `<button class="primary" id="remind" ${d.overdueFamilies.length ? '' : 'disabled'}>✉ Remind ${d.overdueFamilies.length} overdue families</button>` : ''}<a class="btn" href="/api/v1/finance/invoices.csv?${qs({ as: ME, download: 1 })}">⤓ CSV</a></div></header>
    <div class="grid kpis">${kpi('Billed this year', money(k.billed))}${kpi('Collected', money(k.collected), `${k.collectedPct}% of billed`, 'good')}${kpi('Outstanding', money(k.outstanding), 'including not-yet-due')}${kpi('Overdue', money(k.overdue), `${k.overdueFamilies} families`, 'bad')}</div>
    <div class="grid two" style="margin-top:14px">
      <div class="card flush"><div class="card-h"><h2>Overdue families</h2></div><table><thead><tr><th>Family</th><th>Guardian</th><th>Overdue</th><th>Days</th><th>Last reminder</th></tr></thead><tbody>
        ${d.overdueFamilies.slice(0, 12).map((f) => `<tr><td><b>${esc(f.family)}</b></td><td>${esc(f.guardian)}</td><td class="bad">${money(f.balance)}</td><td>${f.daysOverdue}</td><td class="small muted">${f.lastReminder || 'never'}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">No overdue balances 🎉</td></tr>'}</tbody></table></div>
      <div class="stack"><div class="card"><h2>Receivables aging</h2>${hbars([{ label: 'Not yet due', value: d.aging.current, display: money(d.aging.current), color: 'var(--teal)' }, { label: '1–30 days', value: d.aging.d1_30, display: money(d.aging.d1_30), color: 'var(--med)' }, { label: '31–60 days', value: d.aging.d31_60, display: money(d.aging.d31_60), color: '#f97316' }, { label: '60+ days', value: d.aging.d60, display: money(d.aging.d60), color: 'var(--hi)' }])}</div>
        <div class="card"><h2>Recent payments</h2>${d.payments.map((p) => `<div class="row spread small" style="padding:3px 0"><span>${esc(p.family)} · ${esc(p.method)}</span><span><b>${money(p.amount)}</b> <span class="muted">${p.date}</span></span></div>`).join('')}</div></div>
    </div>
    <div class="card flush" style="margin-top:14px"><div class="card-h"><h2>Invoices</h2><div class="row"><input id="fq" placeholder="Search family or invoice" value="${esc(q.q || '')}" /><select id="fs"><option value="">All statuses</option>${['overdue', 'open', 'partial', 'paid'].map((s) => `<option ${q.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div></div>
      <div class="table-wrap"><table><thead><tr><th>Invoice</th><th>Family</th><th>Student</th><th>Description</th><th>Due</th><th>Amount</th><th>Balance</th><th>Status</th><th></th></tr></thead><tbody>
      ${d.invoices.slice(0, 80).map((i) => `<tr><td class="small">${i.id}</td><td>${esc(i.family)}</td><td>${studentLink(i.student)}</td><td class="small">${esc(i.title)}</td><td>${i.due}</td><td>${money(i.amount)}</td><td>${money(i.balance)}</td><td>${st(i.status)}${i.daysOverdue ? ` <span class="small muted">${i.daysOverdue}d</span>` : ''}</td><td>${can('finance.edit') && i.balance > 0 ? `<button class="small" data-pay="${i.id}" data-bal="${i.balance}">Record payment</button>` : ''}</td></tr>`).join('')}</tbody></table></div></div>`;
  const apply = () => { location.hash = `#/finance?${qs({ q: document.getElementById('fq').value, status: document.getElementById('fs').value })}`; };
  document.getElementById('fs').addEventListener('change', apply);
  document.getElementById('fq').addEventListener('keydown', (e) => { if (e.key === 'Enter') apply(); });
  document.getElementById('remind')?.addEventListener('click', async () => { if (await act(() => api('/finance/reminders', { method: 'POST', body: {} }), (r) => `Reminders sent to ${r.families} families (${r.invoices} invoices)`)) viewFinance(); });
  $view.querySelectorAll('[data-pay]').forEach((b) => b.addEventListener('click', () => {
    openDrawer(`<h2>Record payment · ${b.dataset.pay}</h2><label>Amount</label><input id="pA" type="number" value="${b.dataset.bal}" /><label>Method</label><select id="pM"><option>Check</option><option>ACH</option><option>Card</option><option>Cash</option></select><div class="row" style="margin-top:14px"><button class="primary" id="pS">Record</button></div>`);
    document.getElementById('pS').onclick = async () => { if (await act(() => api(`/finance/invoices/${b.dataset.pay}/payments`, { method: 'POST', body: { amount: Number(document.getElementById('pA').value), method: document.getElementById('pM').value } }), 'Payment recorded')) { closeDrawer(); viewFinance(); } };
  }));
}

// ---------------- Communications ----------------
async function viewComms() {
  const [ann, msgs, conf] = await Promise.all([api('/announcements'), api('/messages'), ['teacher', 'admin'].includes(me().role) ? api('/conferences') : Promise.resolve({ slots: [] })]);
  const booked = conf.slots.filter((s) => s.familyId);
  $view.innerHTML = `
    <header class="top"><div><h1>Communications</h1><div class="sub">Announcements, family messages and conference bookings. Every message lands in the parent portal (SMS/email delivery and 16 languages in the full platform).</div></div></header>
    <div class="grid two">
      <div class="stack">
        <div class="card"><h2>Post an announcement</h2><input id="anT" style="width:100%" placeholder="Title" /><textarea id="anB" placeholder="Message" style="margin-top:8px;min-height:70px"></textarea>
          <div class="row" style="margin-top:8px"><select id="anA"><option value="all">All families</option>${META.schools.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select><button class="primary" id="anS">Post</button></div></div>
        <div class="card flush"><div class="card-h"><h2>Messages to families</h2></div><table><thead><tr><th>When</th><th>Family</th><th>Subject</th><th>From</th><th>Type</th></tr></thead><tbody>
          ${msgs.slice(0, 40).map((m) => `<tr><td class="small">${ago(m.at)}</td><td>${esc(m.family)}${m.student ? ` <span class="small muted">(${esc(m.student.first)})</span>` : ''}</td><td>${esc(m.subject)}</td><td class="small">${esc(m.fromName)}</td><td><span class="badge">${esc(m.kind)}</span></td></tr>`).join('') || '<tr><td colspan="5" class="empty">No messages yet.</td></tr>'}</tbody></table></div>
      </div>
      <div class="stack">
        <div class="card"><h2>Announcements</h2><ul class="timeline">${ann.map((a) => `<li><b>${esc(a.title)}</b><div class="small">${esc(a.body)}</div><div class="small muted">${esc(a.byName)} · ${esc(a.audienceName)} · ${ago(a.at)}</div></li>`).join('')}</ul></div>
        ${conf.slots.length ? `<div class="card"><h2>Conference bookings</h2><div class="small muted" style="margin-bottom:6px">${booked.length} booked of ${conf.slots.length} slots</div>${booked.map((s) => `<div class="small" style="padding:3px 0">${dt(s.start)} · ${esc(s.teacher)} · <b>${esc(s.family)}</b> (${esc(s.student?.first || '')}) · ${s.mode}</div>`).join('') || '<div class="muted small">No bookings yet.</div>'}</div>` : ''}
      </div>
    </div>`;
  document.getElementById('anS').onclick = async () => { if (await act(() => api('/announcements', { method: 'POST', body: { title: document.getElementById('anT').value, body: document.getElementById('anB').value, audience: document.getElementById('anA').value } }), 'Announcement posted')) viewComms(); };
}

// ---------------- Reports ----------------
async function viewReports() {
  const types = META.reportTypes.filter((t) => me().role !== 'finance' || t.id === 'finance-aging');
  $view.innerHTML = `
    <header class="top"><div><h1>Compliance reports</h1><div class="sub">Generated in milliseconds from live records, not assembled by hand over days. Printable HTML and CSV for submission.</div></div></header>
    <div class="grid half">${types.map((t) => `<div class="card"><div class="card-h"><h2>${esc(t.title)}</h2><button class="primary small" data-run="${t.id}">Generate</button></div><div class="small muted">${esc(t.desc)}</div><div class="small" style="margin-top:6px">Audience: ${esc(t.audience)}</div></div>`).join('')}</div>
    <div id="repOut" style="margin-top:14px"></div>`;
  $view.querySelectorAll('[data-run]').forEach((b) => b.addEventListener('click', async () => {
    const r = await act(() => api(`/reports/${b.dataset.run}`));
    if (!r) return;
    document.getElementById('repOut').innerHTML = `<div class="card"><div class="card-h"><div><h2 style="font-size:18px">${esc(r.title)}</h2><div class="small muted">${esc(r.period)} · generated in <b>${r.ms} ms</b> · for ${esc(r.audience)}</div></div>
      <div class="row"><a class="btn" target="_blank" href="/api/v1/reports/${r.type}.html?${qs({ as: ME })}">Printable ↗</a><a class="btn" href="/api/v1/reports/${r.type}.csv?${qs({ as: ME, section: r.sections.length - 1, download: 1 })}">⤓ CSV</a></div></div>
      <div class="explain" style="font-size:13.5px">${esc(r.summary)}</div>
      ${r.sections.map((s) => `<h3 style="margin-top:16px">${esc(s.heading)}</h3><div style="max-height:380px;overflow:auto">${dataTable(s.columns, s.rows)}</div>`).join('')}</div>`;
    document.getElementById('repOut').scrollIntoView({ behavior: 'smooth' });
  }));
}

// ---------------- Settings & audit ----------------
async function viewSettings() {
  const [u, audit] = await Promise.all([api('/ai/usage'), api('/audit')]);
  const roles = Object.keys(META.permissions);
  const perms = ['students.read', 'grades.edit', 'attendance.take', 'risk.view', 'plans.manage', 'lesson.plan', 'grading.review', 'tutor.logs', 'tutor.use', 'insights.ask', 'finance.view', 'admissions.manage', 'reports.run', 'portal'];
  const has = (r, p) => META.permissions[r].includes('*') || META.permissions[r].includes(p);
  $view.innerHTML = `
    <header class="top"><div><h1>Settings & audit</h1><div class="sub">AI quota and caps, roles, editions, integrations and the access log.</div></div><button class="danger" id="reset">Reset demo data</button></header>
    <div class="grid two">
      <div class="card ai"><div class="card-h"><h2>AI quota · this month</h2><span class="badge ${u.state === 'ok' ? 's-paid' : u.state === 'warning' ? 's-partial' : 's-overdue'}">${u.state.replace('_', ' ')}</span></div>
        <div class="meter ${u.state}"><span style="width:${Math.min(100, u.pct)}%"></span><i class="tick" style="left:${u.warnAt}%"></i></div>
        <div class="row spread small" style="margin:6px 0 12px"><span><b>${u.used.toLocaleString()}</b> of ${u.quota.toLocaleString()} actions (${u.pct}%)${u.overage ? ` · overage ${u.overage} (${u.overageBlocks} × ${u.overageBlock}-action block)` : ''}</span><span class="muted">warning at ${u.warnAt}% · soft cap at 100%</span></div>
        ${hbars(u.byFeature.map((f) => ({ label: f.label, value: f.used, color: 'var(--teal)' })))}
        <div class="form-grid" style="margin-top:10px"><div><label>Monthly quota</label><input id="sQ" type="number" value="${u.quota}" /></div><div><label>At 100%</label><select id="sH"><option value="0" ${u.hardCapEnabled ? '' : 'selected'}>Soft cap: keep working, bill overage</option><option value="1" ${u.hardCapEnabled ? 'selected' : ''}>Hard cap: block AI actions</option></select></div></div>
        <h3 style="margin-top:14px">Per-user caps (hard)</h3><table><thead><tr><th>User</th><th>Used</th><th>Cap</th></tr></thead><tbody>${u.byUser.map((x) => `<tr><td>${esc(x.name)}</td><td>${x.used}</td><td><input data-cap="${x.userId}" type="number" value="${x.cap ?? ''}" placeholder="none" style="width:90px" /></td></tr>`).join('')}</tbody></table>
        <button class="primary" id="sSave" style="margin-top:10px">Save AI settings</button></div>
      <div class="stack">
        <div class="card"><h2>Editions</h2><div class="small">One platform, four editions:</div><ul class="small"><li><b>Praxis School</b> (K-12): <span class="badge s-paid">active in this MVP</span></li><li><b>Praxis College</b>: credit hours, GPA, accreditation, IPEDS/Clery</li><li><b>Praxis Tutor</b>: cohorts, test banks, AI-proctored practice, session billing</li><li><b>Praxis Learn</b>: LMS with SCORM, xAPI, LTI 1.3, certificates</li></ul></div>
        <div class="card"><h2>Integrations</h2><div class="small muted" style="margin-bottom:6px">Connectors available in the full platform:</div>${['Clever', 'ClassLink', 'Google Workspace for Education', 'Microsoft 365 Education', 'Canvas', 'Schoology', 'PowerSchool (migration)', 'Infinite Campus (migration)', 'Naviance', 'Common App', 'Parchment', 'Stripe', 'QuickBooks', 'ADP', 'Zoom', 'Turnitin'].map((x) => `<span class="chip">${x}</span>`).join('')}<div class="small" style="margin-top:8px">This MVP exposes a documented REST API at <code>/api/v1</code>.</div></div>
        <div class="card"><h2>Compliance</h2>${['FERPA', 'COPPA', 'CCPA', 'SOC 2 Type II', 'ISO 27001', 'WCAG 2.2 AA', 'Section 508'].map((x) => `<span class="chip teal">${x}</span>`).join('')}<div class="small muted" style="margin-top:6px">MVP demonstrates FERPA-style scoping (staff see only students they serve), an access log for record views, and role-restricted exports.</div></div>
      </div>
    </div>
    <div class="card flush" style="margin-top:14px"><div class="card-h"><h2>Roles & permissions</h2></div><div class="table-wrap"><table class="matrix"><thead><tr><th>Permission</th>${roles.map((r) => `<th>${r}</th>`).join('')}</tr></thead><tbody>${perms.map((p) => `<tr><td>${p}</td>${roles.map((r) => `<td>${has(r, p) ? '<span class="ok">●</span>' : '<span class="no">●</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>
    <div class="card flush" style="margin-top:14px"><div class="card-h"><h2>Audit & access log</h2><span class="small muted">includes every student-record view</span></div><div class="table-wrap" style="max-height:420px;overflow:auto"><table><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Target</th><th>Detail</th></tr></thead><tbody>
      ${audit.items.map((a) => `<tr><td class="small">${dt(a.at)}</td><td>${esc(a.actorName)}</td><td><span class="badge">${esc(a.action)}</span></td><td class="small">${esc(a.target)}</td><td class="small wrap-anywhere">${esc(a.detail)}</td></tr>`).join('')}</tbody></table></div></div>`;
  document.getElementById('sSave').onclick = async () => {
    const userCaps = {};
    $view.querySelectorAll('[data-cap]').forEach((i) => { userCaps[i.dataset.cap] = i.value === '' ? null : Number(i.value); });
    if (await act(() => api('/settings', { method: 'PATCH', body: { monthlyQuota: Number(document.getElementById('sQ').value), hardCapEnabled: document.getElementById('sH').value === '1', userCaps } }), 'AI settings saved')) { refreshQuota(); viewSettings(); }
  };
  document.getElementById('reset').onclick = async () => {
    if (!confirm('Reset all demo data to the original seed?')) return;
    if (await act(() => api('/admin/reset', { method: 'POST' }), 'Demo data reset')) { askLog.length = 0; await boot(); }
  };
}

// ---------------- Parent portal ----------------
let portalChild = 0;
async function viewPortal() {
  const p = await api('/portal');
  const c = p.children[Math.min(portalChild, p.children.length - 1)];
  const unread = p.messages.filter((m) => !m.read).length;
  const bookedSlots = c.slots.filter((s) => s.familyId);
  const bySlotTeacher = new Map();
  for (const s of c.slots.filter((x) => !x.familyId)) { if (!bySlotTeacher.has(s.teacher)) bySlotTeacher.set(s.teacher, []); bySlotTeacher.get(s.teacher).push(s); }
  $view.innerHTML = `
    <header class="top"><div><h1>${esc(p.family.name)} family</h1><div class="sub">One login for every child · ${p.children.map((x) => esc(x.student.first)).join(' & ')}</div></div>
      <div class="row">${p.balance > 0 ? `<span>Balance <b>${money(p.balance)}</b></span><button class="primary" id="payAll">Pay now</button>` : '<span class="badge s-paid">All paid</span>'}</div></header>
    <div class="tabs child-tabs">${p.children.map((x, i) => `<button class="${i === portalChild ? 'on' : ''}" data-child="${i}">${esc(x.student.first)} · Grade ${x.student.gradeLabel}</button>`).join('')}</div>
    <div class="grid kpis">
      ${kpi('Attendance · term', `${c.attendance.term.rate}%`, `${c.attendance.term.absences} absences · ${c.attendance.term.tardies} tardies`, c.attendance.term.rate < 90 ? 'bad' : '')}
      ${kpi('Last 3 weeks', `${c.attendance.recent.rate}%`, `${c.attendance.recent.absences} absences`, c.attendance.recent.rate < 90 ? 'bad' : '')}
      ${kpi('Missing work', c.missing.length, c.missing.length ? 'talk with your child about catching up' : 'all caught up', c.missing.length ? 'bad' : 'good')}
      ${kpi('Upcoming', c.upcoming.length, 'assignments due soon')}
    </div>
    <div class="grid two" style="margin-top:14px">
      <div class="stack">
        <div class="card flush"><div class="card-h"><h2>Grades</h2><span class="small muted">${esc(c.student.school)} · homeroom: ${esc(c.student.homeroomTeacher)}</span></div><table><thead><tr><th>Course</th><th>Teacher</th><th>Grade</th><th>Missing</th></tr></thead><tbody>
          ${c.courses.map((x) => `<tr><td><b>${esc(x.name)}</b></td><td>${esc(x.teacher)}</td><td class="${letterCls(x.grade)}"><b>${x.letter}</b> ${x.grade ?? '·'}%</td><td class="${x.missing ? 'bad' : ''}">${x.missing}</td></tr>`).join('')}</tbody></table></div>
        ${c.missing.length ? `<div class="card"><h2>Missing assignments</h2>${c.missing.map((a) => `<div class="small" style="padding:3px 0"><b class="bad">${esc(a.course)}</b> · ${esc(a.title)} (due ${a.due})</div>`).join('')}</div>` : ''}
        <div class="card"><h2>Attendance</h2><div class="cal">${c.attendance.calendar.map((d) => `<span title="${d.date}">${code(d.code)}</span>`).join('')}</div></div>
        ${c.supports.length ? `<div class="card ai"><h2>Support plan shared by school</h2>${c.supports.map((s) => `<div><b>${esc(s.type)}</b> · ${st(s.status)} <span class="small muted">${esc(s.owner)} · ${ago(s.createdAt)}</span></div>`).join('')}</div>` : ''}
        ${c.student.plan ? `<div class="card"><h2>${c.student.plan.type} accommodations</h2><ul>${c.student.plan.accommodations.map((a) => `<li>${esc(a)}</li>`).join('')}</ul></div>` : ''}
      </div>
      <div class="stack">
        <div class="card"><h2>Messages ${unread ? `<span class="count" style="display:inline-block">${unread}</span>` : ''}</h2>${p.messages.slice(0, 8).map((m) => `<div style="padding:7px 0;border-bottom:1px solid var(--line)" class="${m.read ? '' : 'unread'}" data-msg="${m.id}"><div class="row spread"><b>${m.read ? '' : '● '}${esc(m.subject)}</b><span class="small muted">${ago(m.at)}</span></div><div class="small">${esc(m.body)}</div><div class="small muted">${esc(m.fromName)}</div></div>`).join('') || '<div class="muted small">No messages.</div>'}</div>
        <div class="card"><h2>Parent–teacher conferences</h2>
          ${bookedSlots.map((s) => `<div class="row spread small" style="padding:4px 0"><span>✅ <b>${dt(s.start)}</b> with ${esc(s.teacher)} (${s.mode})</span><button class="small" data-cancel="${s.id}">Cancel</button></div>`).join('')}
          ${[...bySlotTeacher].map(([t, slots]) => `<div style="margin-top:8px"><div class="small"><b>${esc(t)}</b></div><div class="row" style="margin-top:4px">${slots.slice(0, 6).map((s) => `<button class="small" data-book="${s.id}" title="${s.mode}">${new Date(s.start).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' })}</button>`).join('')}</div></div>`).join('') || '<div class="muted small">No open slots.</div>'}</div>
        <div class="card flush"><div class="card-h"><h2>Tuition & fees</h2></div><table><tbody>${p.invoices.map((i) => `<tr><td class="small">${esc(i.title)}<div class="muted">due ${i.due}</div></td><td>${money(i.balance)}</td><td>${st(i.status)}</td><td>${i.balance > 0 ? `<button class="small primary" data-pay="${i.id}">Pay</button>` : ''}</td></tr>`).join('')}</tbody></table></div>
        <div class="card"><h2>Announcements</h2><ul class="timeline">${p.announcements.map((a) => `<li><b>${esc(a.title)}</b><div class="small">${esc(a.body)}</div></li>`).join('')}</ul></div>
      </div>
    </div>`;
  $view.querySelectorAll('[data-child]').forEach((b) => b.addEventListener('click', () => { portalChild = Number(b.dataset.child); viewPortal(); }));
  $view.querySelectorAll('[data-book]').forEach((b) => b.addEventListener('click', async () => { if (await act(() => api(`/conferences/${b.dataset.book}/book`, { method: 'POST', body: { studentId: c.student.id } }), (s) => `Booked: ${dt(s.start)} with ${s.teacher}`)) viewPortal(); }));
  $view.querySelectorAll('[data-cancel]').forEach((b) => b.addEventListener('click', async () => { if (await act(() => api(`/conferences/${b.dataset.cancel}/cancel`, { method: 'POST' }), 'Booking cancelled')) viewPortal(); }));
  $view.querySelectorAll('[data-msg]').forEach((el) => el.addEventListener('click', async () => { await api(`/messages/${el.dataset.msg}/read`, { method: 'POST' }).catch(() => {}); el.querySelector('b').textContent = el.querySelector('b').textContent.replace(/^● /, ''); }));
  const pay = async (ids) => {
    for (const id of ids) { const r = await act(() => api(`/finance/invoices/${id}/payments`, { method: 'POST', body: {} })); if (!r) return; }
    toast('Payment received. Thank you! (demo card)');
    viewPortal();
  };
  $view.querySelectorAll('[data-pay]').forEach((b) => b.addEventListener('click', () => pay([b.dataset.pay])));
  document.getElementById('payAll')?.addEventListener('click', () => { if (confirm(`Pay ${money(p.balance)} by card (demo)?`)) pay(p.invoices.filter((i) => i.balance > 0).map((i) => i.id)); });
}

// ---------------- Student home ----------------
async function viewStudentHome() {
  const p = await api('/me/student');
  $view.innerHTML = `
    <header class="top"><div><h1>Hi ${esc(p.student.first)} 👋</h1><div class="sub">Grade ${p.student.gradeLabel} · ${esc(p.student.school)}</div></div><a class="btn teal" href="#/tutor">◎ Ask the AI tutor</a></header>
    <div class="grid two">
      <div class="card flush"><div class="card-h"><h2>My classes</h2></div><table><thead><tr><th>Course</th><th>Teacher</th><th>Grade</th><th>Missing</th></tr></thead><tbody>
        ${p.courses.map((c) => `<tr><td><b>${esc(c.name)}</b></td><td>${esc(c.teacher)}</td><td class="${letterCls(c.grade)}"><b>${c.letter}</b> ${c.grade ?? '·'}%</td><td class="${c.missing ? 'bad' : ''}">${c.missing}</td></tr>`).join('')}</tbody></table></div>
      <div class="stack"><div class="card"><h2>Coming up</h2>${p.upcoming.map((a) => `<div class="small" style="padding:3px 0"><b>${esc(a.course)}</b> · ${esc(a.title)} · due ${dd(a.due)}</div>`).join('') || '<div class="muted small">Nothing due.</div>'}</div>
        <div class="card"><h2>Missing work</h2>${p.courses.flatMap((c) => c.assignments.filter((a) => a.score === null).map((a) => `<div class="small bad" style="padding:3px 0">${esc(c.name)} · ${esc(a.title)} (due ${a.due})</div>`)).join('') || '<div class="good small">All caught up!</div>'}</div>
        <div class="card"><h2>Announcements</h2>${p.announcements.map((a) => `<div class="small" style="padding:3px 0"><b>${esc(a.title)}</b></div>`).join('')}</div></div>
    </div>`;
}

boot().catch((e) => { $view.innerHTML = `<div class="card empty">Failed to load: ${esc(e.message)}</div>`; });
