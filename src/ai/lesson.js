// Lesson planner: builds a standards-aligned plan from grade, subject, topic
// and standard. The local engine uses subject-specific instructional
// templates; Claude (optional) writes richer activities in the same schema,
// and the result is validated before use.
import { STANDARDS, standardFits } from '../content.js';
import { stems, jaccard, tokenize, gradeLabel } from '../util.js';
import { complete, parseJson } from '../llm.js';

export function suggestStandards({ grade, subject, topic = '' }) {
  const t = stems(topic);
  return STANDARDS.filter((s) => s.subject === subject)
    .map((s) => {
      const fit = standardFits(s, grade) ? 4 : Math.abs(grade - s.grades[0]) <= 1 || Math.abs(grade - s.grades[1]) <= 1 ? 1 : 0;
      const kw = topic ? jaccard(t, stems(`${s.keywords.join(' ')} ${s.text}`)) * 6 + s.keywords.filter((k) => topic.toLowerCase().includes(k)).length * 1.5 : 0;
      return { ...s, relevance: Math.round((fit + kw) * 100) / 100 };
    })
    .filter((s) => s.relevance > 0)
    .sort((a, b) => b.relevance - a.relevance)
    .slice(0, 6);
}

const SPLIT = [0.1, 0.2, 0.25, 0.3, 0.15];

const TEMPLATES = {
  Math: (t, young) => [
    ['Warm-up', young ? `Number talk: students share quick strategies for a ${t} picture problem using fingers, counters or drawings.` : `Number talk: one problem on the board related to ${t}; students solve mentally and share two different strategies.`],
    ['Direct instruction', `Model ${t} with a worked example, thinking aloud. Highlight the key vocabulary and one common mistake to avoid.`],
    ['Guided practice', young ? `Partners use manipulatives to solve three ${t} problems while the teacher circulates and asks "How do you know?"` : `Partners solve three scaffolded ${t} problems (easy → medium → stretch) on whiteboards; teacher checks each step.`],
    ['Independent practice', `Students complete a short practice set on ${t}, including one real-world word problem and one "find the error" item.`],
    ['Exit ticket', `Two quick questions on ${t}: one procedural, one explain-your-thinking.`],
  ],
  ELA: (t, young) => [
    ['Warm-up', young ? `Read-aloud hook: a short picture book passage connected to ${t}; students turn and talk.` : `Quick-write (3 min): respond to a prompt connected to ${t}.`],
    ['Mini-lesson', `Model ${t} with a mentor text: think aloud, annotate, and build an anchor chart together.`],
    ['Guided practice', `Small groups read a short passage and practice ${t} using a graphic organizer; each group reports one finding.`],
    ['Independent work', young ? `Students draw and write one or two sentences showing ${t} in their own reading book.` : `Students write a paragraph applying ${t} to the class text, citing at least one piece of evidence.`],
    ['Share & exit ticket', `Two volunteers share; everyone completes a one-sentence exit ticket on ${t}.`],
  ],
  Science: (t, young) => [
    ['Phenomenon hook', `Show a short video or demo that raises a question about ${t}; students record what they notice and wonder.`],
    ['Explore', young ? `Hands-on centers: students observe and sort examples related to ${t}.` : `Lab or simulation: groups collect data that reveals how ${t} works and record it in a data table.`],
    ['Explain', `Groups build a claim–evidence–reasoning (CER) explanation of ${t} from their data; teacher introduces the formal vocabulary.`],
    ['Elaborate', `Apply ${t} to a new real-world scenario; groups compare predictions.`],
    ['Exit ticket', `Draw-and-label or 2-sentence explanation of ${t}.`],
  ],
  'Social Studies': (t, young) => [
    ['Source hook', `Display an image or primary source connected to ${t}; students use "See, Think, Wonder".`],
    ['Mini-lecture', `Short, visual overview of ${t} with a timeline or concept map.`],
    ['Document jigsaw', young ? `Small groups explore picture cards about ${t} and tell the class one thing they learned.` : `Groups analyze different sources on ${t} (who made it, when, why) and teach their source to a new group.`],
    ['Discussion', `Structured academic discussion: "Why does ${t} matter today?" using sentence stems.`],
    ['Exit ticket', `One-paragraph response connecting ${t} to evidence from today's sources.`],
  ],
};

const VERBS = { remember: ['identify', 'define'], apply: ['apply', 'solve', 'use'], analyze: ['explain', 'compare', 'analyze'] };

export function localPlan({ grade, subject, topic, standard, minutes = 50, classProfile = {} }) {
  const young = grade <= 2;
  const t = topic.trim() || standard?.keywords?.[0] || subject;
  const steps = (TEMPLATES[subject] || TEMPLATES.Math)(t, young);
  let used = 0;
  const agenda = steps.map(([phase, activity], i) => {
    const m = i === steps.length - 1 ? minutes - used : Math.max(3, Math.round(minutes * SPLIT[i]));
    used += m;
    return { phase, minutes: m, activity };
  });
  const topicTerms = t.split(/\s+/).length <= 3 ? [t.toLowerCase()] : tokenize(t).filter((w) => w.length > 3);
  const vocab = [...new Set([...topicTerms, ...(standard?.keywords || []).slice(0, 5)])].slice(0, 6);
  const std = standard ? standard.text.replace(/\.$/, '').replace(/^\w/, (c) => c.toLowerCase()) : `understand ${t}`;
  const objectives = [
    `Students will ${VERBS.remember[0]} the key ideas and vocabulary of ${t}.`,
    `Students will ${young ? 'use' : VERBS.apply[0]} ${t} to ${subject === 'Math' ? 'solve problems' : 'complete a task'} aligned to the standard: ${std}.`,
    `Students will ${VERBS.analyze[0]} their reasoning ${young ? 'out loud to a partner' : 'in writing, using precise vocabulary'}.`,
  ];
  const acc = classProfile.accommodations || [];
  return {
    title: `${t.replace(/^\w/, (c) => c.toUpperCase())}: Grade ${gradeLabel(grade)} ${subject}`,
    grade, subject, topic: t, minutes,
    standards: standard ? [{ code: standard.code, framework: standard.framework, text: standard.text }] : [],
    objectives,
    vocabulary: vocab,
    materials: subject === 'Science' ? ['Demo / simulation link', 'Lab sheet & data table', 'CER graphic organizer', 'Exit tickets'] : subject === 'Math' ? [young ? 'Counters / base-ten blocks' : 'Mini whiteboards', 'Practice set (3 levels)', 'Exit tickets'] : ['Mentor text / sources', 'Graphic organizer', 'Sentence stems', 'Exit tickets'],
    agenda,
    differentiation: {
      support: `Provide a worked example card and a partially completed organizer${classProfile.iep ? `; ${classProfile.iep} student(s) with IEP/504 plans in this class` : ''}.`,
      accommodations: acc.length ? acc : ['No IEP/504 accommodations recorded for this class.'],
      ell: classProfile.ell ? `${classProfile.ell} English learner(s): pre-teach vocabulary with visuals and offer sentence frames (e.g., "I know ___ because ___").` : 'Offer sentence frames and a visual vocabulary wall.',
      extension: `Challenge task: students create their own ${t} problem or question and trade with a partner.`,
    },
    assessment: {
      formative: 'Cold-call and whiteboard checks during guided practice; circulate with a checklist.',
      exitTicket: agenda.at(-1).activity,
      successCriteria: [`I can explain ${t} in my own words.`, `I can ${subject === 'Math' ? 'solve a problem' : 'use evidence'} involving ${t}.`],
    },
    homework: young ? `Share one thing you learned about ${t} with your family.` : `Five practice items on ${t} plus one reflection question: "What was the hardest step and why?"`,
  };
}

const REQUIRED = ['title', 'objectives', 'agenda', 'differentiation', 'assessment'];

/** Generate a plan, using Claude when available and falling back to the local engine. */
export async function generatePlan(input, { useLlm = true } = {}) {
  const base = localPlan(input);
  if (!useLlm) return { plan: base, engine: 'local-template' };
  const system = 'You are an expert instructional coach. You write practical, standards-aligned K-12 lesson plans. Reply with JSON only.';
  const prompt = `Write a ${input.minutes}-minute lesson plan for Grade ${gradeLabel(input.grade)} ${input.subject} on "${base.topic}".
Standard: ${input.standard ? `${input.standard.code}: ${input.standard.text}` : 'none selected'}.
Class profile: ${input.classProfile?.size || 25} students, ${input.classProfile?.iep || 0} with IEP/504 plans (accommodations: ${(input.classProfile?.accommodations || []).join('; ') || 'none'}), ${input.classProfile?.ell || 0} English learners.
Return JSON with exactly these keys, matching this example's shape (agenda minutes must sum to ${input.minutes}):
${JSON.stringify({ title: base.title, objectives: base.objectives, vocabulary: base.vocabulary, materials: base.materials, agenda: base.agenda, differentiation: base.differentiation, assessment: base.assessment, homework: base.homework })}`;
  const parsed = parseJson(await complete({ system, prompt, maxTokens: 3000 }));
  const ok = parsed && REQUIRED.every((k) => parsed[k]) && Array.isArray(parsed.agenda) && parsed.agenda.every((a) => a.phase && a.activity && Number.isFinite(a.minutes));
  if (!ok) return { plan: base, engine: 'local-template' };
  return { plan: { ...base, ...parsed, grade: input.grade, subject: input.subject, minutes: input.minutes, standards: base.standards }, engine: 'claude' };
}
