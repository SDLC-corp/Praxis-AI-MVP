// Deterministic demo data for "Harborview Academies", a fictional three-school
// K-12 network. Every date is generated relative to "today" so the demo always
// looks current. Names and organizations are fictional.
import { rng, pick, between, clamp, schoolDaysBack, addDays, isWeekday, round } from './util.js';
import { SUBJECTS, ASSESSMENTS } from './content.js';

export const NETWORK = { name: 'Harborview Academies', short: 'Harborview', edition: 'Praxis School', term: 'Fall term', year: '2026-27' };

export const SCHOOLS = [
  { id: 'sch-elem', name: 'Harborview Elementary', short: 'Elementary', grades: [0, 1, 2, 3, 4, 5], color: '#2f6fed', annualTuition: 14200 },
  { id: 'sch-ms', name: 'Harborview Middle', short: 'Middle', grades: [6, 7, 8], color: '#8b4fe0', annualTuition: 16800 },
  { id: 'sch-hs', name: 'Harborview High', short: 'High', grades: [9, 10, 11, 12], color: '#e07a2f', annualTuition: 19500 },
];
export const schoolForGrade = (g) => SCHOOLS.find((s) => s.grades.includes(g));

const COURSE_NAMES = {
  Math: { 9: 'Algebra I', 10: 'Geometry', 11: 'Algebra II', 12: 'Pre-Calculus' },
  ELA: { 9: 'English 9', 10: 'English 10', 11: 'English 11', 12: 'English 12' },
  Science: { 9: 'Biology', 10: 'Chemistry', 11: 'Physics', 12: 'Environmental Science' },
  'Social Studies': { 9: 'World History', 10: 'U.S. History', 11: 'Government', 12: 'Economics' },
};
export function courseName(subject, grade) {
  if (grade >= 9) return COURSE_NAMES[subject][grade];
  if (grade === 0) return `Kindergarten ${subject}`;
  return `${subject} ${grade}`;
}

// Demo personas (shown in the "Viewing as" switcher) plus the rest of the staff.
export const USERS = [
  { id: 'u-marsh', name: 'Dr. Elena Marsh', role: 'admin', title: 'Head of Schools', demo: true },
  { id: 'u-okafor', name: 'David Okafor', role: 'teacher', title: 'Math teacher · Harborview Middle', schoolId: 'sch-ms', subject: 'Math', homeroom: 7, demo: true },
  { id: 'u-raman', name: 'Priya Raman', role: 'teacher', title: 'Grade 3 teacher · Harborview Elementary', schoolId: 'sch-elem', homeroom: 3, demo: true },
  { id: 'u-cole', name: 'Hannah Cole', role: 'counselor', title: 'Counselor & 504 coordinator', demo: true },
  { id: 'u-reyes', name: 'Tomás Reyes', role: 'finance', title: 'Business office manager', demo: true },
  { id: 'u-alvarez', name: 'Maria Alvarez', role: 'parent', title: 'Parent · Alvarez family', familyId: 'F-1001', demo: true },
  { id: 'u-leo', name: 'Leo Alvarez', role: 'student', title: 'Student · Grade 7', studentId: 'S-1002', demo: true },
  // Elementary homeroom teachers teach all core subjects for their grade.
  { id: 'u-lin', name: 'Grace Lin', role: 'teacher', title: 'Kindergarten teacher', schoolId: 'sch-elem', homeroom: 0 },
  { id: 'u-ortiz', name: 'Samuel Ortiz', role: 'teacher', title: 'Grade 1 teacher', schoolId: 'sch-elem', homeroom: 1 },
  { id: 'u-haddad', name: 'Nadia Haddad', role: 'teacher', title: 'Grade 2 teacher', schoolId: 'sch-elem', homeroom: 2 },
  { id: 'u-fletcher', name: 'Owen Fletcher', role: 'teacher', title: 'Grade 4 teacher', schoolId: 'sch-elem', homeroom: 4 },
  { id: 'u-brooks', name: 'Julia Brooks', role: 'teacher', title: 'Grade 5 teacher', schoolId: 'sch-elem', homeroom: 5 },
  // Middle and high school teachers are subject specialists.
  { id: 'u-kim', name: 'Rachel Kim', role: 'teacher', title: 'ELA teacher · Harborview Middle', schoolId: 'sch-ms', subject: 'ELA', homeroom: 6 },
  { id: 'u-bell', name: 'Marcus Bell', role: 'teacher', title: 'Science teacher · Harborview Middle', schoolId: 'sch-ms', subject: 'Science', homeroom: 8 },
  { id: 'u-desai', name: 'Anita Desai', role: 'teacher', title: 'Social Studies teacher · Harborview Middle', schoolId: 'sch-ms', subject: 'Social Studies' },
  { id: 'u-hughes', name: 'Victor Hughes', role: 'teacher', title: 'Math teacher · Harborview High', schoolId: 'sch-hs', subject: 'Math', homeroom: 9 },
  { id: 'u-chen', name: 'Laura Chen', role: 'teacher', title: 'English teacher · Harborview High', schoolId: 'sch-hs', subject: 'ELA', homeroom: 10 },
  { id: 'u-moore', name: 'Daniel Moore', role: 'teacher', title: 'Science teacher · Harborview High', schoolId: 'sch-hs', subject: 'Science', homeroom: 11 },
  { id: 'u-noor', name: 'Fatima Noor', role: 'teacher', title: 'Social Studies teacher · Harborview High', schoolId: 'sch-hs', subject: 'Social Studies', homeroom: 12 },
];

const FIRST = ['Ava', 'Liam', 'Mia', 'Noah', 'Zoe', 'Ethan', 'Aria', 'Lucas', 'Chloe', 'Mateo', 'Layla', 'Elijah', 'Nora', 'Omar', 'Isla', 'Kai', 'Amara', 'Jonah', 'Priya', 'Diego', 'Hana', 'Caleb', 'Leila', 'Owen', 'Ruby', 'Yusuf', 'Ella', 'Theo', 'Sana', 'Miles', 'Iris', 'Jayden', 'Maya', 'Arjun', 'Grace', 'Felix', 'Lucia', 'Ezra', 'Naomi', 'Rafael', 'Ivy', 'Samir', 'Clara', 'Malik', 'Elena', 'Hugo', 'Aiko', 'Wesley', 'Nia', 'Tariq', 'Stella', 'Ben', 'Freya', 'Dev', 'June', 'Andre', 'Lena', 'Kofi', 'Rosa', 'Max'];
const LAST = ['Nguyen', 'Patel', 'Johnson', 'Garcia', 'Kim', 'Okoro', 'Smith', 'Rossi', 'Haddad', 'Williams', 'Chen', 'Brown', 'Martinez', 'Singh', 'Davis', 'Lopez', 'Cohen', 'Wilson', 'Tanaka', 'Moreau', 'Anderson', 'Ali', 'Thompson', 'Reyes', 'Murphy', 'Park', 'Hughes', 'Novak', 'Bennett', 'Mensah', 'Clarke', 'Romero', 'Shah', 'Foster', 'Ibrahim', 'Walsh', 'Duarte', 'Sato', 'Price', 'Kowalski', 'Ortega', 'Hassan', 'Fischer', 'Baker', 'Ahmed', 'Lindqvist', 'Gomez', 'Turner', 'Das', 'Sullivan'];
const GUARDIAN_FIRST = ['Sarah', 'Michael', 'Aisha', 'James', 'Mei', 'Carlos', 'Fatima', 'Robert', 'Ana', 'Kwame', 'Laura', 'Vikram', 'Emily', 'Hiro', 'Grace', 'Ahmed', 'Rachel', 'Daniel', 'Sofia', 'Peter'];

const ACCOMMODATIONS = {
  IEP: ['Extended time (1.5×) on tests', 'Small-group testing', 'Read-aloud for assessments', 'Chunked assignments', 'Preferential seating', 'Speech-language services 2×/week', 'Graphic organizers provided'],
  '504': ['Extended time (1.5×) on tests', 'Breaks as needed', 'Preferential seating', 'Access to water/snacks (medical)', 'Copy of class notes', 'Reduced homework load'],
};
const PROFILES = [
  ['steady', 0.68], ['high', 0.14], ['academic', 0.08], ['attendance', 0.065], ['disengaging', 0.035],
];
const pickProfile = (r) => { let x = r(); for (const [p, w] of PROFILES) { if ((x -= w) < 0) return p; } return 'steady'; };
const gauss = (r) => (r() + r() + r() + r() - 2) * 1.7; // ≈ N(0,1), bounded

export const TERM_DAYS = 45;
export const PER_GRADE = 26;
const DECLINE_DAYS = 25; // decline profiles change behaviour over the last five weeks

/** Build the full demo dataset relative to `today` (a YYYY-MM-DD school day). */
export function generate({ today, seed = 11 }) {
  const r = rng(seed);
  const days = schoolDaysBack(today, TERM_DAYS);
  const declineFrom = days.length - DECLINE_DAYS;

  // ---- families & students -------------------------------------------------
  const capacity = Object.fromEntries([...Array(13).keys()].map((g) => [g, PER_GRADE]));
  const families = [];
  const students = [];
  let sid = 1001;
  let fid = 1001;
  const addStudent = (fam, grade, first, profile) => {
    capacity[grade]--;
    const s = {
      id: `S-${sid++}`, first, last: fam.name, grade, schoolId: schoolForGrade(grade).id, familyId: fam.id,
      ell: false, plan: null, enrolledAt: addDays(days[0], -between(r, 20, 1500)), status: 'active', _profile: profile, _ability: 0,
    };
    fam.studentIds.push(s.id);
    students.push(s);
    return s;
  };
  const makeFamily = (name, guardianName, plan = 'ontime') => {
    const fam = { id: `F-${fid++}`, name, guardians: [{ name: guardianName, relation: pick(r, ['Mother', 'Father', 'Guardian', 'Parent']), email: `${guardianName.split(' ')[0].toLowerCase()}.${name.toLowerCase()}@example.com`, phone: `(555) 01${between(r, 10, 99)}-${between(r, 1000, 9999)}` }], studentIds: [], _pay: plan };
    families.push(fam);
    return fam;
  };

  // Story family: Maria Alvarez with Sofia (Grade 3, thriving) and Leo (Grade 7, slipping).
  const alv = makeFamily('Alvarez', 'Maria Alvarez');
  alv.guardians[0].relation = 'Mother';
  alv.guardians[0].email = 'maria.alvarez@example.com';
  addStudent(alv, 3, 'Sofia', 'high');
  addStudent(alv, 7, 'Leo', 'steady');

  while (Object.values(capacity).some((c) => c > 0)) {
    const name = pick(r, LAST);
    const x = r();
    const pay = x < 0.86 ? 'ontime' : x < 0.95 ? 'late' : 'delinquent';
    const fam = makeFamily(name, `${pick(r, GUARDIAN_FIRST)} ${name}`, pay);
    const kids = r() < 0.72 ? 1 : r() < 0.85 ? 2 : 3;
    const open = Object.keys(capacity).map(Number).filter((g) => capacity[g] > 0);
    for (let k = 0; k < kids && open.length; k++) {
      const g = open.splice(Math.floor(r() * open.length), 1)[0];
      addStudent(fam, g, pick(r, FIRST), pickProfile(r));
    }
  }
  students.sort((a, b) => a.grade - b.grade || a.last.localeCompare(b.last));

  // ELL, IEP and 504 plans.
  for (const s of students) {
    if (s.first === 'Leo' && s.last === 'Alvarez') continue;
    if (r() < 0.08) s.ell = true;
    const x = r();
    const type = x < 0.1 ? 'IEP' : x < 0.15 ? '504' : null;
    if (type) {
      const acc = [...ACCOMMODATIONS[type]].sort(() => r() - 0.5).slice(0, between(r, 2, 4));
      s.plan = { type, accommodations: acc, caseManager: type === 'IEP' ? 'Hannah Cole' : 'Hannah Cole', reviewDate: addDays(today, between(r, -10, 160)), goals: type === 'IEP' ? between(r, 2, 4) : 0 };
    }
  }

  // ---- homerooms & courses ------------------------------------------------
  const teachers = USERS.filter((u) => u.role === 'teacher');
  const homerooms = [];
  for (let g = 0; g <= 12; g++) {
    const t = teachers.find((u) => u.homeroom === g);
    homerooms.push({ id: `HR-${g}`, grade: g, schoolId: schoolForGrade(g).id, teacherId: t.id, name: g === 0 ? 'Kindergarten homeroom' : `Grade ${g} homeroom`, studentIds: students.filter((s) => s.grade === g).map((s) => s.id) });
  }
  for (const s of students) s.homeroomId = `HR-${s.grade}`;
  const courses = [];
  for (let g = 0; g <= 12; g++) {
    const sch = schoolForGrade(g);
    for (const subject of SUBJECTS) {
      const t = sch.id === 'sch-elem' ? teachers.find((u) => u.homeroom === g) : teachers.find((u) => u.schoolId === sch.id && u.subject === subject);
      courses.push({ id: `C-${subject.replace(/\s/g, '')}-${g}`, key: `${subject}-${g}`, subject, grade: g, schoolId: sch.id, teacherId: t.id, name: courseName(subject, g), studentIds: homerooms[g].studentIds.slice() });
    }
  }

  // ---- per-student behaviour parameters ------------------------------------
  const base = { steady: 82, high: 93, academic: 63, attendance: 79, disengaging: 81 };
  for (const s of students) s._ability = clamp(base[s._profile] + gauss(r) * 5, 45, 99);

  // ---- attendance ----------------------------------------------------------
  // One code per school day: P present, T tardy, E excused absence, A unexcused absence, '-' not yet taken.
  const absenceP = { steady: [0.03, 0.03], high: [0.015, 0.015], academic: [0.05, 0.06], attendance: [0.04, 0.3], disengaging: [0.04, 0.24] };
  const records = {};
  for (const s of students) {
    let codes = '';
    days.forEach((d, i) => {
      const late = i >= declineFrom;
      const pA = absenceP[s._profile][late ? 1 : 0];
      const x = r();
      codes += x < pA ? (r() < 0.4 ? 'E' : 'A') : x < pA + (late && s._profile !== 'steady' ? 0.06 : 0.03) ? 'T' : 'P';
    });
    records[s.id] = codes;
  }
  // Leo: a recent slide that tips him into high risk this week (4 absences in the last 7 days).
  const leo = students.find((s) => s.first === 'Leo' && s.last === 'Alvarez');
  const leoRecent = 'PPPPTPPPEPAAPAA';
  records[leo.id] = records[leo.id].slice(0, days.length - leoRecent.length).replace(/[AET]/g, 'P') + leoRecent;
  // Today's register is still open for the demo teachers' homerooms.
  for (const s of students) if (s.grade === 3 || s.grade === 7) records[s.id] = records[s.id].slice(0, -1) + '-';

  // ---- assignments & scores ------------------------------------------------
  const TYPES = ['Homework', 'Quiz', 'Homework', 'Lab / Project', 'Quiz', 'Homework', 'Unit test'];
  const dueIdx = [3, 9, 15, 21, 27, 33, 40];
  const assignments = [];
  const scores = {};
  let aid = 1;
  const subjOffset = {};
  for (const c of courses) {
    const list = dueIdx.map((di, i) => ({ id: `A-${aid++}`, courseId: c.id, title: `${TYPES[i]} ${Math.floor(i / 2) + 1}`, type: TYPES[i], points: TYPES[i] === 'Unit test' ? 100 : TYPES[i] === 'Quiz' ? 50 : 20, due: days[di], weight: TYPES[i] === 'Unit test' ? 3 : TYPES[i] === 'Quiz' ? 2 : 1 }));
    list.push({ id: `A-${aid++}`, courseId: c.id, title: 'Homework 4', type: 'Homework', points: 20, due: nextSchoolDay(today, 3), weight: 1 });
    assignments.push(...list);
    for (const a of list) {
      const di = days.indexOf(a.due);
      if (di < 0) continue; // future: not yet due
      scores[a.id] = {};
      for (const sidd of c.studentIds) {
        const s = students.find((x) => x.id === sidd);
        const key = `${s.id}:${c.subject}`;
        subjOffset[key] ??= gauss(r) * 4;
        const late = di >= declineFrom;
        let mean = s._ability + subjOffset[key];
        let missP = s._profile === 'academic' ? 0.08 : 0.02;
        if (late && s._profile === 'disengaging') { mean -= 20; missP = 0.3; }
        if (late && s._profile === 'attendance') { mean -= 7; missP = 0.1; }
        if (r() < missP) { scores[a.id][s.id] = null; continue; }
        const pctv = clamp(mean + gauss(r) * 6, 20, 100);
        scores[a.id][s.id] = round((pctv / 100) * a.points, 1);
      }
    }
  }
  // Leo's grades: solid until recently, then Math slides (74% → 66% → missing) and an ELA piece goes missing.
  const set = (a, p, s = leo) => { scores[a.id][s.id] = p == null ? null : round((p / 100) * a.points, 1); };
  const pattern = { Math: [84, 81, 86, 79, 74, 66, null], ELA: [82, 85, 78, 84, 80, 77, null], Science: [80, 83, 79, 85, 81, 78, 76], 'Social Studies': [86, 80, 84, 82, 79, 81, 75] };
  for (const [subj, ps] of Object.entries(pattern)) {
    assignments.filter((a) => a.courseId === `C-${subj.replace(/\s/g, '')}-7` && scores[a.id]).forEach((a, i) => set(a, ps[i]));
  }
  // Sofia is thriving: consistently 88-98% with nothing missing.
  const sofia = students.find((s) => s.first === 'Sofia' && s.last === 'Alvarez');
  assignments.filter((a) => a.courseId.endsWith('-3') && scores[a.id]).forEach((a, i) => set(a, 88 + ((i * 7) % 11), sofia));

  // ---- behaviour notes -----------------------------------------------------
  const incidents = [];
  let iid = 1;
  for (const s of students) {
    const n = s.id === leo.id ? 0 : s._profile === 'disengaging' ? between(r, 1, 2) : r() < 0.04 ? 1 : 0;
    for (let k = 0; k < n; k++) incidents.push({ id: `B-${iid++}`, studentId: s.id, date: days[between(r, declineFrom, days.length - 2)], type: pick(r, ['Off-task / phone use', 'Class disruption', 'Left class without pass', 'Late work pattern']), note: 'Logged by classroom teacher.' });
  }
  incidents.push({ id: `B-${iid++}`, studentId: leo.id, date: days.at(-4), type: 'Off-task / phone use', note: 'Head down most of Math period; phone out twice.' });

  // ---- auto-graded assessments --------------------------------------------
  const assessments = ASSESSMENTS.map((def) => {
    const course = courses.find((c) => c.key === def.courseKey);
    const subs = course.studentIds.map((sidd) => {
      const s = students.find((x) => x.id === sidd);
      const tier = s.id === leo.id ? 'weak' : s._ability >= 88 ? 'strong' : s._ability >= 72 ? (r() < 0.6 ? 'partial' : 'strong') : r() < 0.12 ? 'blank' : (r() < 0.5 ? 'weak' : 'partial');
      const answers = {};
      for (const q of def.questions) {
        const pool = def.responses[q.id].filter(([t]) => t === tier);
        const fallback = def.responses[q.id].filter(([t]) => t !== 'blank');
        answers[q.id] = (pool.length ? pick(r, pool) : pick(r, fallback))[1];
      }
      return { studentId: s.id, answers, submittedAt: `${days[days.length - 1 + def.dueOffset]}T${String(between(r, 14, 21)).padStart(2, '0')}:${String(between(r, 10, 59))}:00.000Z`, ai: null, review: { status: 'pending' } };
    });
    return { id: def.id, courseId: course.id, title: def.title, standard: def.standard, due: days[days.length - 1 + def.dueOffset], status: 'closed', questions: def.questions, submissions: subs };
  });

  // ---- admissions ----------------------------------------------------------
  const STAGES = ['inquiry', 'applied', 'interview', 'offered', 'enrolled', 'declined'];
  const applicants = [];
  const appCounts = [7, 6, 4, 3, 2, 1];
  let apid = 2001;
  STAGES.forEach((stage, i) => {
    for (let k = 0; k < appCounts[i]; k++) {
      const grade = between(r, 0, 12);
      const last = pick(r, LAST);
      applicants.push({
        id: `AP-${apid++}`, first: pick(r, FIRST), last, grade, schoolId: schoolForGrade(grade).id, stage,
        guardian: `${pick(r, GUARDIAN_FIRST)} ${last}`, email: `family.${last.toLowerCase()}@example.com`,
        source: pick(r, grade >= 9 ? ['Website', 'Open house', 'Referral', 'Common App'] : ['Website', 'Open house', 'Referral', 'Sibling']),
        createdAt: addDays(today, -between(r, 2, 70)), entryTerm: pick(r, ['Spring 2027', 'Fall 2027']),
        notes: stage === 'interview' ? 'Interview scheduled with admissions.' : '', history: [],
      });
    }
  });

  // ---- tuition & fees ------------------------------------------------------
  const invoices = [];
  let inv = 5001;
  const t1Issued = addDays(days[0], -14);
  const t1Due = days[6];
  const t2Issued = addDays(today, -10);
  const t2Due = addDays(today, 17);
  for (const fam of families) {
    const kids = students.filter((s) => s.familyId === fam.id).sort((a, b) => b.grade - a.grade);
    kids.forEach((s, idx) => {
      const sch = SCHOOLS.find((x) => x.id === s.schoolId);
      const disc = idx > 0 ? 0.9 : 1;
      const lines = [{ desc: `${NETWORK.term} tuition (50%)`, amount: round((sch.annualTuition / 2) * disc, 0) }];
      if (idx > 0) lines.push({ desc: 'Sibling discount applied (10%)', amount: 0 });
      if (s.grade >= 6) lines.push({ desc: 'Technology fee', amount: 250 });
      if (r() < 0.3) lines.push({ desc: 'Bus transportation', amount: 450 });
      const amount = lines.reduce((a, l) => a + l.amount, 0);
      const pays = [];
      if (fam._pay === 'ontime') pays.push({ amount, date: addDays(t1Due, -between(r, 1, 12)), method: pick(r, ['ACH', 'Card', 'ACH', 'Check']) });
      if (fam._pay === 'late') pays.push({ amount: round(amount * 0.5, 0), date: addDays(t1Due, between(r, 2, 15)), method: 'Card' });
      const plan = fam._pay === 'late' && fam.id.charCodeAt(fam.id.length - 1) % 2 === 0;
      invoices.push({ id: `INV-${inv++}`, familyId: fam.id, studentId: s.id, title: `Term 1 installment · ${s.first}${plan ? ' (payment plan)' : ''}`, lines, amount, issued: t1Issued, due: plan ? days[days.length - 15] : t1Due, payments: pays, reminders: [] });
      // Term 2 installment: issued recently, due soon.
      const amount2 = round((sch.annualTuition / 2) * disc, 0);
      const pays2 = fam._pay === 'ontime' && r() < 0.3 && fam.id !== alv.id ? [{ amount: amount2, date: addDays(today, -between(r, 0, 8)), method: 'ACH' }] : [];
      invoices.push({ id: `INV-${inv++}`, familyId: fam.id, studentId: s.id, title: `Term 2 installment · ${s.first}`, lines: [{ desc: 'Winter term tuition (50%)', amount: amount2 }], amount: amount2, issued: t2Issued, due: t2Due, payments: pays2, reminders: [] });
    });
  }

  // ---- communications & conferences ----------------------------------------
  const announcements = [
    { id: 'N-3', title: 'Parent–teacher conferences open next week', body: 'Book a 15-minute slot with any teacher from the parent portal. Virtual and in-person options available.', audience: 'all', by: 'u-marsh', at: `${addDays(today, -1)}T15:00:00.000Z` },
    { id: 'N-2', title: 'Grade 7 science fair proposals due Friday', body: 'Proposals go to Mr. Bell. Topic ideas are posted in the Science 7 course page.', audience: 'sch-ms', by: 'u-bell', at: `${addDays(today, -3)}T13:30:00.000Z` },
    { id: 'N-1', title: 'Winter term invoices issued', body: 'Term 2 tuition invoices are available in the parent portal. Pay by ACH or card; payment plans available from the business office.', audience: 'all', by: 'u-reyes', at: `${t2Issued}T12:00:00.000Z` },
  ];
  const slots = [];
  let slid = 1;
  for (const tid of ['u-okafor', 'u-raman', 'u-kim']) {
    for (const off of [3, 5]) {
      const d = nextSchoolDay(today, off);
      for (let m = 0; m < 6; m++) {
        const hh = 15 + Math.floor((m * 15) / 60);
        const mm = (m * 15) % 60;
        slots.push({ id: `SL-${slid++}`, teacherId: tid, start: `${d}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`, minutes: 15, mode: m % 3 === 2 ? 'virtual' : 'in person', familyId: null, studentId: null });
      }
    }
  }
  // A couple of slots already taken by other families.
  slots[1].familyId = families[5].id; slots[1].studentId = families[5].studentIds[0];
  slots[8].familyId = families[9].id; slots[8].studentId = families[9].studentIds[0];

  return { days, families, students, homerooms, courses, assignments, scores, attendance: records, incidents, assessments, applicants, invoices, announcements, slots };
}

export function nextSchoolDay(fromKey, n = 1) {
  let k = fromKey;
  let c = 0;
  while (c < n) { k = addDays(k, 1); if (isWeekday(k)) c++; }
  return k;
}

/** Deterministically fill attendance for school days that passed while the server was off. */
export function fillCode(seedStr) {
  let h = 2166136261;
  for (const ch of seedStr) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const x = ((h >>> 0) % 1000) / 1000;
  return x < 0.025 ? 'A' : x < 0.04 ? 'E' : x < 0.07 ? 'T' : 'P';
}

export const DEFAULT_SETTINGS = {
  ai: {
    monthlyQuota: 2500,
    warnAt: 0.8,
    overageBlock: 1000,
    hardCapEnabled: false,
    userCaps: { 'u-okafor': 400, 'u-raman': 400 },
    usage: { lesson: 412, risk: 186, tutor: 1116, grading: 178, insights: 93 },
    userUsage: { 'u-okafor': 131, 'u-raman': 88, 'u-leo': 34 },
  },
  riskThresholds: { high: 60, medium: 35 },
  chronicAbsence: 0.1,
};
