import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreStudent } from '../src/ai/risk.js';
import { gradeResponse, findPhrase, numbersIn } from '../src/ai/grader.js';
import { detectAnswerSeeking, matchTopic, tutorLocal, tutorRespond } from '../src/ai/tutor.js';
import { localPlan, suggestStandards, generatePlan } from '../src/ai/lesson.js';
import { parseQuestion } from '../src/ai/insights.js';
import { ASSESSMENTS, STANDARDS } from '../src/content.js';
import { setCompletionOverride } from '../src/llm.js';

const P = 'P'.repeat(30);

test('risk: a steady student scores low with no factors', () => {
  const r = scoreStudent({ codes: P + 'P'.repeat(15), items: Array.from({ length: 10 }, (_, i) => ({ pct: 85, recent: i > 6, course: 'Math 7' })) });
  assert.equal(r.score, 0);
  assert.equal(r.tier, 'low');
  assert.deepEqual(r.factors, []);
});

test('risk: attendance slide + falling grades + missing work is high risk, explained', () => {
  const items = [
    ...Array.from({ length: 6 }, () => ({ pct: 84, recent: false, course: 'Math 7' })),
    { pct: 60, recent: true, course: 'Math 7' }, { pct: null, recent: true, course: 'Math 7' }, { pct: null, recent: true, course: 'ELA 7' },
  ];
  const r = scoreStudent({ codes: P + 'PPAPAPAPPAPPAPP', items, incidents: 1, plan: { type: '504' } });
  assert.equal(r.tier, 'high');
  const keys = r.factors.map((f) => f.key);
  for (const k of ['attendance', 'decline', 'trend', 'missing', 'behavior']) assert.ok(keys.includes(k), `missing factor ${k}`);
  assert.equal(r.score, Math.min(100, r.factors.reduce((a, f) => a + f.points, 0)), 'score is the sum of explained factors');
  assert.ok(r.factors.every((f) => f.detail && f.label));
  assert.ok(r.suggestions.some((s) => /504 case manager/.test(s)), 'plan-aware suggestion');
});

test('risk: not-yet-taken days are ignored', () => {
  const a = scoreStudent({ codes: P + 'P'.repeat(14) + '-', items: [] });
  assert.equal(a.attendanceRate, 100);
});

test('grader: phrase matching respects word boundaries and negation', () => {
  assert.equal(findPhrase('Yes, it is proportional.', 'is proportional'), 'is proportional');
  assert.equal(findPhrase('It is not proportional because', 'proportional because'), null);
  assert.equal(findPhrase('The rate stays constant', 'rate'), 'rate');
  assert.equal(findPhrase('separate', 'rate'), null);
  assert.deepEqual(numbersIn('$1,250 and 2.5 and -3'), [1250, 2.5, -3]);
});

test('grader: rubric scores strong, partial and blank responses with evidence', () => {
  const q = ASSESSMENTS[0].questions[0];
  const strong = gradeResponse(q, '12 cups. The ratio is 3 to 2, so 8 is 4 times 2 and I multiply 3 by 4.');
  assert.equal(strong.score, 4);
  assert.ok(strong.criteria[0].evidence.includes('12'));
  assert.ok(strong.confidence >= 0.9);
  const partial = gradeResponse(q, '12 cups of flour');
  assert.equal(partial.score, 2);
  const wrong = gradeResponse(q, '13 cups, add 5');
  assert.equal(wrong.score, 0);
  assert.match(wrong.criteria[0].note, /Expected 12/);
  const blank = gradeResponse(q, '');
  assert.equal(blank.score, 0);
  assert.ok(blank.flags.includes('blank'));
});

test('grader: essay length criterion and low-confidence flag', () => {
  const q = ASSESSMENTS[1].questions[0];
  const good = gradeResponse(q, ASSESSMENTS[1].questions[0].modelAnswer);
  assert.equal(good.score, q.points);
  const thin = gradeResponse(q, 'The theme is responsibility.');
  assert.ok(thin.score < 4);
  assert.ok(thin.flags.includes('needs_review') || thin.confidence < 0.8);
});

test('tutor: answer-seeking and assessment-matching requests are refused', () => {
  const guarded = ASSESSMENTS[0].questions.map((q) => ({ title: 'Quiz', prompt: q.prompt, modelAnswer: q.modelAnswer }));
  assert.equal(detectAnswerSeeking('just give me the answer', guarded).flag, 'answer_seeking');
  assert.equal(detectAnswerSeeking("what's the answer to question 2 on the quiz", guarded).flag, 'answer_seeking');
  assert.equal(detectAnswerSeeking('A recipe uses 3 cups of flour for every 2 cups of sugar how many cups of flour for 8 cups of sugar', guarded).flag, 'assessment_match');
  assert.equal(detectAnswerSeeking('how do I find a unit rate?', guarded), null);
});

test('tutor: topic matching is limited to enrolled subjects; off-topic is redirected', () => {
  const courses = [{ id: 'C-Math-7', name: 'Math 7', subject: 'Math' }];
  assert.equal(matchTopic('how do I find a unit rate', { subjects: ['Math'], grade: 7 }).id, 't-ratio');
  assert.equal(matchTopic('how does photosynthesis work', { subjects: ['Math'], grade: 7 }), null);
  const r = tutorLocal({ question: 'who won the game last night', student: { grade: 7 }, courses });
  assert.deepEqual(r.flags, ['off_topic']);
  assert.match(r.reply, /enrolled courses/);
  const ok = tutorLocal({ question: 'Can you explain slope?', student: { grade: 8 }, courses });
  assert.equal(ok.topic.id, 't-slope');
  assert.equal(ok.refused, false);
});

test('tutor: a Claude reply that leaks a graded answer is discarded', async () => {
  const guarded = [{ title: 'Quiz', prompt: ASSESSMENTS[0].questions[2].prompt, modelAnswer: ASSESSMENTS[0].questions[2].modelAnswer }];
  const courses = [{ id: 'C-Math-7', name: 'Math 7', subject: 'Math' }];
  setCompletionOverride(async () => ASSESSMENTS[0].questions[2].modelAnswer);
  const leak = await tutorRespond({ question: 'what is a constant of proportionality', student: { grade: 7 }, courses, guarded });
  assert.equal(leak.engine, 'local');
  setCompletionOverride(async () => 'A **unit rate** tells you how much for one. Try: 6 apples cost $3; what is the price per apple?');
  const good = await tutorRespond({ question: 'what is a unit rate', student: { grade: 7 }, courses, guarded });
  assert.equal(good.engine, 'claude');
  setCompletionOverride(null);
});

test('lesson planner: standards suggestion and complete local plan', () => {
  const s = suggestStandards({ grade: 7, subject: 'Math', topic: 'proportional relationships' });
  assert.equal(s[0].code, '7.RP.A.2');
  const plan = localPlan({ grade: 7, subject: 'Math', topic: 'unit rates', standard: STANDARDS.find((x) => x.code === '7.RP.A.2'), minutes: 50, classProfile: { iep: 3, ell: 2, accommodations: ['Extended time'] } });
  assert.equal(plan.agenda.reduce((a, x) => a + x.minutes, 0), 50);
  assert.equal(plan.standards[0].code, '7.RP.A.2');
  assert.equal(plan.objectives.length, 3);
  assert.deepEqual(plan.differentiation.accommodations, ['Extended time']);
  assert.match(plan.differentiation.ell, /2 English learner/);
});

test('lesson planner: invalid Claude JSON falls back to the local template', async () => {
  setCompletionOverride(async () => 'not json');
  const r = await generatePlan({ grade: 3, subject: 'ELA', topic: 'central message', standard: null, minutes: 45 });
  assert.equal(r.engine, 'local-template');
  setCompletionOverride(null);
});

test('insights: parser extracts metric, grouping, filters and window', () => {
  const a = parseQuestion('Which grade 7 students have more than 3 absences in the last 3 weeks?');
  assert.equal(a.metric, 'absences');
  assert.equal(a.list, true);
  assert.equal(a.filters.grade, 7);
  assert.deepEqual(a.filters.threshold, { op: 'gt', value: 3 });
  assert.equal(a.window.days, 15);
  const b = parseQuestion('High-risk students at Harborview Middle');
  assert.equal(b.metric, 'risk');
  assert.equal(b.filters.tier, 'high');
  assert.equal(b.filters.schoolId, 'sch-ms');
  const c = parseQuestion('Average grade by subject at the high school');
  assert.equal(c.metric, 'grades');
  assert.equal(c.groupBy, 'subject');
  assert.equal(c.filters.schoolId, 'sch-hs');
  assert.equal(parseQuestion('Students failing math in grade 9').filters.threshold.value, 60);
  assert.equal(parseQuestion('what is the meaning of life').metric, null);
});
