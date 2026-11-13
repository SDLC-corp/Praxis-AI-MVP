// Rubric-based auto-grading for short answers and paragraph responses.
// Every point awarded links to the exact phrase or number that earned it, and
// low-confidence results are flagged for the teacher. Teachers approve or
// override every score before it reaches the gradebook.
import { words, round } from '../util.js';

const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Find a phrase in text; word-bounded for alphanumerics, ignoring negated uses ("not proportional"). */
export function findPhrase(text, phrase) {
  const t = text.toLowerCase();
  const p = phrase.toLowerCase();
  const re = /^[a-z0-9]/.test(p) && /[a-z0-9]$/.test(p) ? new RegExp(`(^|[^a-z0-9])${escRe(p)}(?=[^a-z0-9]|$)`, 'g') : new RegExp(escRe(p), 'g');
  let m;
  while ((m = re.exec(t))) {
    const start = m.index + (m[1] ? m[1].length : 0);
    const before = t.slice(Math.max(0, start - 10), start);
    if (/\b(not|isn't|isnt|never|no)\s+$/.test(before)) continue;
    return text.slice(start, start + p.length);
  }
  return null;
}

export function numbersIn(text) {
  return (String(text).replace(/,(?=\d{3})/g, '').match(/-?\d+(\.\d+)?/g) || []).map(Number);
}

function gradeCriterion(c, text) {
  if (!text.trim()) return { earned: 0, evidence: [], partial: false, note: 'No response.' };
  if (c.type === 'number') {
    const nums = numbersIn(text);
    const hit = nums.find((n) => Math.abs(n - c.value) <= (c.tolerance || 0));
    return hit != null
      ? { earned: c.points, evidence: [String(hit)], partial: false, note: `Found the expected value ${c.value}.` }
      : { earned: 0, evidence: [], partial: false, note: nums.length ? `Expected ${c.value}; found ${nums.slice(0, 4).join(', ')}.` : `Expected ${c.value}; no number given.` };
  }
  if (c.type === 'length') {
    const w = words(text).length;
    const s = String(text).split(/[.!?]+["')\]]*(?:\s|$)/).filter((x) => x.trim().split(/\s+/).length >= 3).length;
    const full = w >= c.minWords && s >= c.minSentences;
    const half = w >= c.minWords / 2 && s >= Math.ceil(c.minSentences / 2);
    return { earned: full ? c.points : half ? c.points / 2 : 0, evidence: [`${w} words`, `${s} sentences`], partial: !full && half, note: full ? 'Meets length and structure expectations.' : `Expected ${c.minWords}+ words in ${c.minSentences}+ sentences.` };
  }
  // concepts: each concept is a list of acceptable phrases
  const evidence = [];
  let hits = 0;
  for (const alts of c.concepts) {
    const found = alts.map((a) => findPhrase(text, a)).find(Boolean);
    if (found) { hits++; evidence.push(found); }
  }
  const frac = hits / c.concepts.length;
  const earned = round(Math.round(c.points * frac * 2) / 2, 1);
  return { earned, evidence, partial: frac > 0 && frac < 1, note: `${hits} of ${c.concepts.length} expected idea${c.concepts.length > 1 ? 's' : ''} present.` };
}

/** Grade one response against one question's rubric. */
export function gradeResponse(question, text = '') {
  const t = String(text || '');
  const criteria = question.rubric.map((c) => ({ id: c.id, criterion: c.criterion, points: c.points, ...gradeCriterion(c, t) }));
  const score = round(criteria.reduce((s, c) => s + c.earned, 0), 1);
  const flags = [];
  const wc = words(t).length;
  let confidence = 0.92;
  if (!t.trim()) { flags.push('blank'); confidence = 0.99; }
  else {
    confidence -= 0.12 * criteria.filter((c) => c.partial).length;
    if (wc < 4) { confidence -= 0.15; flags.push('very_short'); }
    if (question.essay && wc < 25) confidence -= 0.1;
    if (criteria.some((c) => c.earned === 0) && criteria.some((c) => c.earned === c.points)) confidence -= 0.05;
  }
  confidence = round(Math.max(0.35, confidence), 2);
  if (confidence < 0.7) flags.push('needs_review');
  return { questionId: question.id, score, max: question.points, criteria, confidence, flags };
}

/** Grade a whole submission: answers = { [questionId]: text }. */
export function gradeSubmission(assessment, answers) {
  const questions = assessment.questions.map((q) => gradeResponse(q, answers[q.id]));
  const score = round(questions.reduce((s, q) => s + q.score, 0), 1);
  const max = questions.reduce((s, q) => s + q.max, 0);
  const confidence = round(Math.min(...questions.map((q) => q.confidence)), 2);
  return { score, max, pct: round((score / max) * 100, 1), confidence, needsReview: questions.some((q) => q.flags.includes('needs_review')), questions, gradedAt: null, engine: 'local-rubric' };
}
