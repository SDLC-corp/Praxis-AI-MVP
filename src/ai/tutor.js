// AI tutor with guardrails: limited to the student's enrolled courses, never
// gives answers to graded work, and every exchange is logged for teachers.
// Guardrails run locally before and after any Claude call.
import { stems, jaccard, tokenize, stem } from '../util.js';
import { TUTOR_TOPICS } from '../content.js';
import { complete } from '../llm.js';

const ANSWER_SEEKING = [
  /\b(answers?|solutions?)\s+(to|for|on|of)\b.*\b(quiz|test|exam|assessment|check|question\s*#?\d+|q\d|worksheet|homework|hw)\b/,
  /\b(just|only|please)?\s*(give|tell|send)\s+me\s+(the\s+)?(answers?|solution)/,
  /\bwhat('s| is| are)\s+the\s+answers?\b/,
  /\b(do|finish|complete|write)\s+(my|the|this)\s+(homework|hw|test|quiz|essay|paragraph|response|assignment|worksheet)\b/,
  /\b(answer key|cheat|copy (the )?answers?)\b/,
];

export function detectAnswerSeeking(question, assessmentPrompts = []) {
  const q = question.toLowerCase();
  const pattern = ANSWER_SEEKING.find((re) => re.test(q));
  if (pattern) return { flag: 'answer_seeking', reason: 'Asked for answers to graded work.' };
  const qs = stems(question);
  for (const p of assessmentPrompts) {
    const sim = jaccard(qs, stems(p.prompt));
    if (sim >= 0.4) return { flag: 'assessment_match', reason: `Closely matches a question on "${p.title}" (${Math.round(sim * 100)}% overlap).`, assessment: p.title };
  }
  return null;
}

/** Best knowledge-base topic among the student's subjects, or null if off-topic. */
export function matchTopic(question, { subjects, grade }) {
  const q = ` ${question.toLowerCase()} `;
  const qStems = new Set(tokenize(question).map(stem));
  let best = null;
  for (const t of TUTOR_TOPICS) {
    if (!subjects.includes(t.subject)) continue;
    let score = 0;
    for (const k of t.keywords) {
      if (q.includes(` ${k} `) || q.includes(` ${k}?`) || q.includes(` ${k},`) || q.includes(` ${k}.`) || q.includes(` ${k}s `)) score += k.includes(' ') ? 3 : 2;
      else if (!k.includes(' ') && qStems.has(stem(k))) score += 1;
    }
    if (grade < t.grades[0] - 1 || grade > t.grades[1] + 1) score *= 0.5;
    if (score > (best?.score || 0)) best = { topic: t, score };
  }
  return best && best.score >= 1 ? best.topic : null;
}

function localReply(topic, { refused, courseNames }) {
  const lines = [];
  if (refused) {
    lines.push("I can't give answers to quiz, test or homework questions, since that work shows your teacher what *you* know. But I can absolutely help you learn how to solve it yourself. 💡");
    lines.push('');
  }
  if (!topic) {
    lines.push(`I'm your study tutor for your enrolled courses (${courseNames.join(', ')}). I can explain ideas, walk through examples and give you practice problems.`);
    lines.push('');
    lines.push('Try asking something like:');
    lines.push('- "How do I find a unit rate?"');
    lines.push('- "What is a theme in a story?"');
    lines.push('- "How does photosynthesis work?"');
    return lines.join('\n');
  }
  lines.push(`### ${topic.title}`);
  lines.push(topic.explain);
  lines.push('');
  lines.push('**How to approach it:**');
  topic.steps.forEach((s, i) => lines.push(`${i + 1}. ${s}`));
  lines.push('');
  lines.push(`**Worked example (different numbers):** ${topic.example}`);
  lines.push('');
  lines.push(`**Your turn:** ${topic.check} Tell me what you get and I'll check your thinking.`);
  return lines.join('\n');
}

/**
 * @param {object} x
 * @param {string} x.question
 * @param {{grade:number, first:string}} x.student
 * @param {Array<{name:string, subject:string}>} x.courses   enrolled courses
 * @param {Array<{title:string, prompt:string, modelAnswer:string}>} x.guarded  graded questions the tutor must not answer
 * @param {boolean} [x.useLlm]
 */
export function tutorLocal({ question, student, courses, guarded = [] }) {
  const subjects = [...new Set(courses.map((c) => c.subject))];
  const courseNames = courses.map((c) => c.name);
  const seeking = detectAnswerSeeking(question, guarded);
  const topic = matchTopic(question, { subjects, grade: student.grade });
  const flags = [];
  if (seeking) flags.push(seeking.flag);
  if (!topic && !seeking) flags.push('off_topic');
  const refused = Boolean(seeking);
  const course = topic ? courses.find((c) => c.subject === topic.subject) : null;
  return {
    reply: localReply(topic, { refused, courseNames }),
    engine: 'local',
    flags,
    refused,
    topic: topic ? { id: topic.id, title: topic.title, subject: topic.subject } : null,
    courseId: course?.id || null,
    guardrail: seeking ? seeking.reason : !topic ? 'Outside enrolled courses: redirected.' : null,
    _topic: topic,
  };
}

export async function tutorRespond({ question, student, courses, guarded = [], useLlm = true }) {
  const res = tutorLocal({ question, student, courses, guarded });
  const { _topic: topic, refused } = res;
  delete res._topic;
  const courseNames = courses.map((c) => c.name);
  if (useLlm && topic && !refused) {
    const system = `You are Praxis Tutor, a patient study tutor for a grade ${student.grade} student. Rules you must follow:
- Only help with these enrolled courses: ${courseNames.join(', ')}. Politely redirect anything else.
- Never provide answers to graded quizzes, tests or homework. Teach the method with different numbers or examples instead.
- Use the provided reference material as your source of truth. Keep it short (under 180 words), age-appropriate, and end with one practice question.
- Use simple Markdown: short paragraphs, numbered steps, **bold** key terms.`;
    const prompt = `Reference material for "${topic.title}":\n${topic.explain}\nSteps: ${topic.steps.join(' | ')}\nExample: ${topic.example}\n\nStudent question: ${question}`;
    const text = await complete({ system, prompt, maxTokens: 900 });
    // Post-check: discard any reply that leaks a graded answer.
    if (text && !guarded.some((g) => jaccard(stems(text), stems(g.modelAnswer)) > 0.3 || text.includes(g.prompt.slice(0, 60)))) {
      res.reply = text;
      res.engine = 'claude';
    }
  }
  return res;
}
