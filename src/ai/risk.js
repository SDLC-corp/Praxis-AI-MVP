// At-risk prediction: an explainable, additive early-warning score (0-100).
// Each factor contributes points with a plain-language reason, so counselors
// can see exactly why a student was flagged, and nothing is a black box.
import { clamp, round, mean } from '../util.js';

export const RECENT_DAYS = 15; // three school weeks

export const FACTOR_LABELS = {
  attendance: 'Recent attendance',
  decline: 'Attendance decline',
  achievement: 'Low achievement',
  trend: 'Falling grades',
  missing: 'Missing work',
  behavior: 'Behavior notes',
};

const INTERVENTIONS = {
  attendance: ['Family outreach call about attendance', 'Attendance improvement plan'],
  decline: ['Counselor check-in this week'],
  achievement: ['Small-group tutoring (Tier 2)', 'Teacher–family conference'],
  trend: ['Progress check with course teacher'],
  missing: ['Missing-work recovery plan', 'Weekly assignment tracker shared with family'],
  behavior: ['Mentor / behavior check-in'],
};

/**
 * @param {object} x
 * @param {string} x.codes      attendance codes up to and including the as-of day ('P','T','E','A','-')
 * @param {Array<{pct:number|null, recent:boolean, course:string}>} x.items graded work (pct null = missing)
 * @param {number} x.incidents  behavior notes in the recent window
 * @param {object|null} x.plan  IEP/504 plan
 * @param {{high:number, medium:number}} x.thresholds
 */
export function scoreStudent({ codes, items, incidents = 0, plan = null, thresholds = { high: 60, medium: 35 } }) {
  const factors = [];
  const taken = [...codes].filter((c) => c !== '-');
  const recent = taken.slice(-RECENT_DAYS);
  const earlier = taken.slice(0, -RECENT_DAYS);
  const absent = (arr) => arr.filter((c) => c === 'A' || c === 'E').length;
  const recentRate = recent.length ? 1 - absent(recent) / recent.length : 1;
  const earlierAbs = earlier.length ? absent(earlier) / earlier.length : 0;
  const recentAbs = recent.length ? absent(recent) / recent.length : 0;

  if (recentRate < 0.95) {
    factors.push({ key: 'attendance', points: clamp(round((0.95 - recentRate) * 200, 0), 1, 30), detail: `Attended ${round(recentRate * 100, 0)}% of the last ${recent.length} school days (${absent(recent)} absences).` });
  }
  if (recentAbs - earlierAbs > 0.08) {
    factors.push({ key: 'decline', points: clamp(round((recentAbs - earlierAbs) * 50, 0), 3, 10), detail: `Absence rate rose from ${round(earlierAbs * 100, 0)}% earlier in the term to ${round(recentAbs * 100, 0)}% in the last three weeks.` });
  }

  const graded = items.map((i) => (i.pct == null ? 0 : i.pct));
  const avg = mean(graded);
  if (items.length && avg < 78) {
    factors.push({ key: 'achievement', points: clamp(round((78 - avg) * 1.5, 0), 1, 25), detail: `Graded work this term averages ${round(avg, 0)}% (missing work counts as zero).` });
  }
  const recentItems = items.filter((i) => i.recent);
  const olderItems = items.filter((i) => !i.recent);
  if (recentItems.length && olderItems.length) {
    const rNow = mean(recentItems.map((i) => i.pct ?? 0));
    const rBefore = mean(olderItems.map((i) => i.pct ?? 0));
    const drop = rBefore - rNow;
    if (drop > 6) {
      const worst = worstCourse(items);
      factors.push({ key: 'trend', points: clamp(round((drop - 6) * 0.8, 0), 1, 15), detail: `Recent work averages ${round(rNow, 0)}%, down from ${round(rBefore, 0)}%${worst ? `; steepest drop in ${worst}` : ''}.` });
    }
  }
  const missing = recentItems.filter((i) => i.pct == null);
  if (missing.length) {
    factors.push({ key: 'missing', points: clamp(missing.length * 5, 5, 15), detail: `${missing.length} missing assignment${missing.length > 1 ? 's' : ''} in the last three weeks (${[...new Set(missing.map((m) => m.course))].join(', ')}).` });
  }
  if (incidents) {
    factors.push({ key: 'behavior', points: clamp(incidents * 5, 5, 10), detail: `${incidents} behavior note${incidents > 1 ? 's' : ''} logged in the last three weeks.` });
  }

  for (const f of factors) f.label = FACTOR_LABELS[f.key];
  factors.sort((a, b) => b.points - a.points);
  const score = clamp(factors.reduce((s, f) => s + f.points, 0), 0, 100);
  const tier = score >= thresholds.high ? 'high' : score >= thresholds.medium ? 'medium' : 'low';

  const suggestions = [];
  for (const f of factors.slice(0, 3)) for (const s of INTERVENTIONS[f.key]) if (!suggestions.includes(s)) suggestions.push(s);
  const top = suggestions.slice(0, plan && tier !== 'low' ? 3 : 4);
  if (plan && tier !== 'low') top.push(`Notify ${plan.type} case manager to confirm accommodations are being applied`);

  return { score, tier, factors, suggestions: top, attendanceRate: round(recentRate * 100, 1), average: items.length ? round(avg, 1) : null };
}

function worstCourse(items) {
  const by = new Map();
  for (const i of items) {
    if (!by.has(i.course)) by.set(i.course, { r: [], o: [] });
    by.get(i.course)[i.recent ? 'r' : 'o'].push(i.pct ?? 0);
  }
  let worst = null;
  let drop = 8;
  for (const [c, v] of by) {
    if (!v.r.length || !v.o.length) continue;
    const d = mean(v.o) - mean(v.r);
    if (d > drop) { drop = d; worst = c; }
  }
  return worst;
}
