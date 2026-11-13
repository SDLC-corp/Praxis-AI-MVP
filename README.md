<div align="center">

<img src="public/favicon.svg" width="80" alt="Praxis logo" />

# Praxis: AI Education Management Platform (MVP)

**The operating system for every school.**

Praxis brings **admissions, academics, attendance, grading, IEP & 504, tuition, communications and compliance** onto one shared system, with five families of **explainable AI** built in: a standards-aligned **lesson planner**, weekly **at-risk prediction**, a guardrailed **AI tutor**, rubric-based **auto-grading** and **Ask your institution**.

[![Node.js ≥20](https://img.shields.io/badge/node-%3E%3D20-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![Runtime dependencies: 0](https://img.shields.io/badge/runtime%20dependencies-0-2563eb)](package.json)
[![Tests: 29 passing](https://img.shields.io/badge/tests-29%20passing-0f9d58)](tests)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![Claude AI](https://img.shields.io/badge/AI-Claude%20(optional)-d97757)](#ai-with-claude-optional)

[Quick start](#quick-start) · [Features](#features) · [Guided demo](#5-minute-guided-demo) · [AI](#the-five-ai-families) · [REST API](#rest-api) · [Architecture](#architecture) · [MVP vs full platform](#mvp-vs-the-full-platform) · [Product page](https://sdlccorp.com/products/praxis-ai/)

<br/>

<img src="docs/images/overview.png" width="900" alt="Praxis leadership dashboard with alerts, attendance by school, at-risk counts, tuition collection and AI quota usage" />

</div>

---

## Why Praxis?

Schools typically run a student information system, an LMS, a gradebook, a finance package, a parent app and a pile of spreadsheets for state reporting. Praxis puts all of it on one data model, so:

- A teacher submits attendance on a phone, and the family of an absent student is notified instantly.
- A missed assignment in the gradebook feeds the **at-risk model** the same week.
- A counselor's intervention can be **shared with the family** in the parent portal.
- A **state attendance report** for every school is built in milliseconds from live records.

This MVP is a runnable, self-contained demo of that idea:

- **Zero runtime dependencies.** No database, no build step, no `npm install`. Run `npm start` and it works.
- **Works without any API key.** Every AI feature has a local, explainable engine. Add an Anthropic key and Claude takes over the prose, while local guardrails and validation stay on.
- **Realistic seeded data.** A fictional three-school K-12 network ("Harborview Academies", 338 students, 247 families) with a 45-day term generated relative to *today*, so the demo always looks current.
- **Role-based, FERPA-style access.** Seven demo personas each see exactly what their role allows.

## Quick start

```bash
git clone <this repo>
cd "Praxis AI Demo Application"
npm start            # → http://localhost:3000
```

Requires Node.js 20 or newer. Data persists to `data/db.json`; `npm run reset` (or **Settings → Reset demo data**) restores the seed.

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | HTTP port |
| `PRAXIS_DATA` | `data/db.json` | Persistence file |
| `PRAXIS_API_KEY` | *(unset)* | If set, every write request needs `X-API-Key` |
| `ANTHROPIC_API_KEY` | *(unset)* | Enables Claude (after `npm install`) |
| `PRAXIS_MODEL` | `claude-opus-5-5` | Claude model id |
| `PRAXIS_LLM` | *(unset)* | `off` forces the local engines even with a key |

## Demo personas

Switch persona with **Viewing as** in the top bar, or deep-link with `?as=<id>` (e.g. `http://localhost:3000/?as=u-okafor`).

| Persona | Role | What they see |
|---|---|---|
| **Dr. Elena Marsh** (`u-marsh`) | Head of Schools (admin) | Network dashboard, everything, settings, audit log |
| **David Okafor** (`u-okafor`) | Math teacher, Harborview Middle | My day, Grade 7 register, Math 6–8 gradebooks, AI grading, lesson planner |
| **Priya Raman** (`u-raman`) | Grade 3 teacher | Elementary homeroom and courses |
| **Hannah Cole** (`u-cole`) | Counselor & 504 coordinator | At-risk board, interventions, IEP/504 plans, tutor logs, reports |
| **Tomás Reyes** (`u-reyes`) | Business office | Tuition, reminders, admissions, directory only (no grades) |
| **Maria Alvarez** (`u-alvarez`) | Parent of Sofia (Gr 3) and Leo (Gr 7) | Family portal: one login, both children |
| **Leo Alvarez** (`u-leo`) | Student, Grade 7 | My classes and the AI tutor |

## Features

| Area | In this MVP |
|---|---|
| **Leadership dashboard** | Alerts (open registers, new high-risk students, IEP reviews due, overdue tuition, grading queue, AI quota); KPIs; weekly attendance by school; school comparison; activity feed |
| **Students** | Directory with filters (school, grade, plan, risk); full record with courses, term attendance calendar, behavior notes, family, IEP/504 plan, invoices, risk explanation and interventions |
| **Attendance** | Phone-friendly homeroom register (P/T/E/A), "mark all present", automatic absence notice to the family, register status per homeroom, weekly trend |
| **Gradebook** | Weighted categories, inline editing, `M` for missing, live course grade, IEP/504 accommodation indicators, add assignments, AI-graded columns |
| **IEP & 504** | Plan roster, accommodations, case managers, review dates flagged overdue or due ≤30 days; accommodations surface in registers, gradebooks, AI grading and lesson plans |
| **Admissions** | Kanban pipeline (inquiry → applied → interview → offered → enrolled/declined); **one-click enroll** creates the student, family, homeroom and course placement, first invoice and welcome message |
| **Tuition & fees** | Billing, sibling discounts, collections KPIs, 30/60/60+ aging, overdue families, bulk reminders, payment recording, CSV export |
| **Parent portal** | One login for every child: grades, missing and upcoming work, attendance, accommodations, support plans shared by school, messages, **conference booking**, **pay now** |
| **Communications** | Announcements by school, family messages, conference bookings |
| **Compliance reports** | State attendance & chronic absenteeism (ADA/ADM), IEP & 504 compliance, weekly at-risk brief, academic progress by course, receivables aging, each generated in milliseconds as JSON, printable HTML or CSV |
| **Governance** | Role/permission matrix, FERPA-style scoping, access log of every student-record view, AI quota & caps, editions, integrations |

## The five AI families

Matching the five families on the product page. Each works offline with a transparent local engine.

### 1. Teaching: Lesson planner
Grade + subject + topic (+ optional standard) produces a complete plan: objectives, vocabulary, materials, a timed agenda, differentiation and assessment. Standards are auto-suggested from a library of **Common Core, NGSS and C3** standards. Plans adapt to the selected class: the number of IEP/504 students, their actual accommodations, and English learners. Plans are saved to a personal library.

<img src="docs/images/lesson-planner.png" width="820" alt="AI lesson planner form with standards selection and plan library" />

### 2. Operations: At-risk prediction
A weekly early-warning score (0–100) from six factors: recent attendance, attendance decline, achievement, grade trend, missing work and behavior notes. **The score is literally the sum of the explained factors.** Each flag shows its evidence, its change since last week, a **NEW** badge when a student crosses into high risk, and suggested interventions (plan-aware: "Notify the 504 case manager…"). Interventions can be assigned, tracked and shared with the family.

<img src="docs/images/student-risk.png" width="820" alt="Student record with explainable at-risk score: each factor, its points and suggested interventions" />

### 3. Students: AI tutor
Limited to the student's **enrolled courses**. It **never gives answers to graded work**: requests like "just give me the answer to question 1" and questions that closely match an assessment prompt are refused with a coaching response instead. Off-topic chat is redirected. **Every exchange is logged** for teachers, with guardrail flags. When Claude is enabled, the same guardrails run before the call, and any reply that leaks a graded answer is discarded.

<img src="docs/images/ai-tutor.png" width="820" alt="AI tutor chat: explanation with worked example, and a refused request for quiz answers" />

### 4. Assessment: Auto-grading
Rubric-based grading of short answers and essays: expected numbers, concept coverage (with negation handling: "not proportional" ≠ "proportional") and paragraph structure. **Every point awarded links to the phrase that earned it**, and low-confidence results are flagged. Teachers **approve, override or bulk-approve high-confidence grades**; only then does a score reach the gradebook (and the at-risk model). A "Try the grader" sandbox shows the rubric at work.

<img src="docs/images/auto-grading.png" width="820" alt="Auto-grading review queue with AI scores, confidence and flags" />

### 5. Insights: Ask your institution
Plain-English questions become a structured query (metric, grouping, filters, time window) that runs against live records and returns an answer, a chart, a table and a CSV export. The interpretation is always shown ("How I read it: …"). With Claude enabled, the model **only translates the question into the query spec** (validated against an allow-list); **every number comes from the local executor**. Results respect the asker's role: the business office can query tuition, admissions and enrollment, but not grades.

<img src="docs/images/ask-praxis.png" width="820" alt="Ask Praxis answering which grade 7 students have more than 3 absences in the last 3 weeks" />

### AI quota
All AI actions are metered by feature and user, as on the product page: a **warning at 80%**, a **soft cap at 100%** (nothing breaks; usage continues as overage in 1,000-action blocks), optional **hard cap**, and **per-teacher hard caps**. The seed starts at ~79%, so the warning fires during the demo.

## 5-minute guided demo

The seed contains one story: **Leo Alvarez (Grade 7)** has started slipping this week, while his sister **Sofia (Grade 3)** is thriving.

1. **Dr. Marsh: dashboard.** Alerts show open registers, students *newly* flagged high-risk, IEP reviews due, overdue tuition and 52 AI-graded responses waiting. Click **Ask Praxis** → *"Which grade 7 students have more than 3 absences in the last 3 weeks?"*: Leo is on the list, with a CSV export.
2. **Hannah Cole (counselor): At-risk.** Leo sits at the top with a **NEW** badge: low risk last week, 75 now. Open him: every point is explained (73% attendance over 3 weeks, falling Math work, 2 missing assignments, a behavior note). Click **＋ Family outreach call about attendance**, keep "Share with the family" ticked, and create the intervention.
3. **David Okafor (teacher): My day.** Take the Grade 7 register on the **Take attendance** screen and mark Leo **A**: the family is notified automatically. Open **Auto-grading → Proportional relationships check**: review a flagged response (see the highlighted evidence), override a score, then **Approve high-confidence** in bulk. Scores land in the Math 7 gradebook.
4. **Okafor: Lesson planner.** Generate *"proportional relationships in tables"* for Math 7: aligned to **7.RP.A.2**, with this class's actual accommodations and EL supports.
5. **Leo (student): AI tutor.** Ask *"How do I find a unit rate?"* (coached, with a worked example), then *"Just give me the answer to question 1 on the quiz"* (refused, flagged, logged for his teacher).
6. **Maria Alvarez (parent): Family portal.** Switch between Sofia and Leo. Leo's tab shows the absence notice, the missing work and the **support plan shared by school**. Book a conference with Mr. Okafor and **pay** the open Term 2 invoice.
7. **Back to Dr. Marsh: Compliance reports → State attendance & chronic absenteeism.** Generated in a few milliseconds, with a printable version and CSV. Then **Settings & audit**: the AI quota has crossed 80%, and the access log shows every record view from this demo.

## REST API

All endpoints live under `/api/v1`. Identity comes from the `X-Praxis-User` header (a stand-in for SSO via Clever, ClassLink, Google or Microsoft); `?as=<id>` works for GET links. If `PRAXIS_API_KEY` is set, writes need `X-API-Key`. There's a per-client rate limit.

| Method & path | Purpose |
|---|---|
| `GET /health`, `GET /meta`, `GET /dashboard` | Status, reference data, role-specific home |
| `GET /students`, `GET /students/:id`, `PUT /students/:id/plan` | Directory, full record (logged), IEP/504 plan |
| `GET /plans` | IEP & 504 roster |
| `GET /attendance`, `GET/POST /attendance/:homeroom` | Register status, take attendance |
| `GET /gradebook/:course`, `PUT /gradebook/:course/scores`, `POST /gradebook/:course/assignments` | Gradebook |
| `GET /standards`, `GET/POST /lessons` | **AI** lesson planner |
| `GET /risk`, `POST /risk/refresh`, `POST /interventions`, `PATCH /interventions/:id` | **AI** at-risk prediction & interventions |
| `GET /assessments`, `GET /assessments/:id`, `POST /assessments/:id/grade`, `POST /assessments/:id/approve-confident`, `POST /assessments/:id/try`, `POST /assessments/:id/submissions/:sid/review` | **AI** auto-grading & teacher review |
| `POST /tutor`, `GET /tutor/logs` | **AI** tutor & conversation logs |
| `POST /insights`, `GET /insights/export.csv?q=` | **AI** Ask your institution |
| `GET/POST /admissions`, `POST /admissions/:id/stage` | Admissions pipeline & enrollment |
| `GET /finance`, `GET /finance/invoices.csv`, `POST /finance/invoices/:id/payments`, `POST /finance/reminders` | Tuition & fees |
| `GET/POST /announcements`, `GET/POST /messages`, `POST /messages/:id/read` | Communications |
| `GET /portal`, `GET /me/student` | Parent portal, student home |
| `GET /conferences`, `POST /conferences/:id/book`, `POST /conferences/:id/cancel` | Conference slots |
| `GET /reports/:type[.html\|.csv]` | Compliance reports |
| `GET /ai/usage`, `PATCH /settings`, `GET /audit`, `POST /admin/reset` | Quota, settings, audit, reset |

```bash
curl -s -X POST localhost:3000/api/v1/insights -H 'content-type: application/json' \
  -H 'x-praxis-user: u-marsh' -d '{"question":"Chronic absenteeism by school this term"}'
```

## Architecture

```
server.js            HTTP server: REST API + static SPA, calendar roll-forward
src/
  service.js         Data store, RBAC & FERPA scoping, all domain workflows, AI metering, audit
  api.js             Routes, auth header, API key, rate limiting
  seed.js            Deterministic demo network (schools, staff, 338 students, term data)
  content.js         Standards library, tutor knowledge base, assessments & rubrics
  reports.js         Compliance reports → JSON / printable HTML / CSV
  llm.js             Optional Claude client (returns null on any failure → local fallback)
  util.js            RNG, school-calendar dates, stemming, formatting
  ai/
    lesson.js        Standards suggestion + plan templates (+ Claude, schema-validated)
    risk.js          Additive, explainable early-warning score
    grader.js        Rubric grading with evidence and confidence
    tutor.js         Guardrails (answer-seeking, assessment match, scope) + tutoring
    insights.js      NL → query spec → local executor
public/              Vanilla JS single-page app (no framework, no build), SVG charts
tests/               node:test suites: AI engines, service workflows, REST API
```

Design choices:
- **Explainability first.** Risk scores are sums of named factors; grades cite evidence; insights show their interpretation.
- **The model never owns the numbers.** Claude writes prose or translates questions; records, scores and counts are always computed locally.
- **Guardrails outside the model.** Tutor refusal, scope limits and answer-leak checks run in code, before and after any LLM call.
- **Time-relative seed.** The calendar is generated back from today, and days that pass while the server is off are filled in on restart.

## AI with Claude (optional)

```bash
npm install                      # installs the optional @anthropic-ai/sdk
ANTHROPIC_API_KEY=sk-ant-... npm start
```

With a key, Claude writes lesson plans (validated against the plan schema), tutor replies (grounded on the knowledge-base topic; discarded if they leak a graded answer) and interprets unusual questions for Ask Praxis (spec validated against an allow-list). If the call fails, times out or returns something invalid, the local engine answers instead. The badge in the top bar shows which engine is active.

## Testing

```bash
npm test     # 29 tests, ~1 s, no network
```

Covers the risk model, rubric grader (negation, numbers, essays), tutor guardrails and Claude leak-discard, lesson planner fallback, the insights parser, FERPA scoping and RBAC, attendance notifications, gradebook permissions, teacher review → gradebook, interventions → parent portal, quota warning/soft cap/hard caps, admissions enrollment, payments, conference booking, reports, persistence and calendar roll-forward, and the REST layer (auth, validation, API key, CSV).

## MVP vs. the full platform

| Capability | This MVP | Full Praxis platform |
|---|---|---|
| Editions | **Praxis School** (K-12) | School, **College** (credit hours, GPA, accreditation, IPEDS/Clery), **Tutor** (cohorts, test banks, AI-proctored practice, session billing), **Learn** (LMS with SCORM, xAPI, LTI 1.3, DRM video, certificates) |
| Modules | Admissions, academics, gradebook, attendance, assessment, IEP & 504, tuition, communications, parent portal, compliance | 24 modules incl. transportation (bus tracking), library, health office, cafeteria, finance & GL, payroll, HRMS, live classes, college & career, research, alumni |
| Attendance | Daily homeroom register | Period attendance, scheduling (4.1M class periods/month) |
| Data | JSON file, single tenant | US-region AWS/Azure, dedicated single-tenant clusters, GovCloud / Azure Government |
| Identity | Persona header | SSO via Clever, ClassLink, Google, Microsoft 365 |
| Integrations | REST API | SIS/LMS migration (PowerSchool, Infinite Campus, Skyward, Veracross, Blackbaud, FACTS, Canvas, Schoology…), Naviance, Common App, Parchment, Stripe, QuickBooks, ADP, Paylocity, Zoom, Turnitin, webhooks, GraphQL, marketplace |
| Compliance | FERPA-style scoping, access log, role-restricted exports | FERPA, COPPA, CCPA, SOC 2 Type II, ISO 27001, WCAG 2.2 AA, Section 508 |
| Standards & languages | Common Core, NGSS, C3 sample library; English | Common Core, NGSS, AP, IB and all 50 states; 16 languages |
| Messaging | In-portal messages | Email, SMS and push, translated |

## FAQ

**Is the data real?** No. Every school, person and family is fictional and generated deterministically.

**Does it need the internet or an API key?** No. Everything runs locally. Claude is optional.

**Who owns AI-generated content?** On the platform, the institution owns all data and AI output. In this MVP, it's all in `data/db.json`.

**How do I reset?** `npm run reset`, or **Settings & audit → Reset demo data** as Dr. Marsh.

## License

MIT © SDLC Corp. Product page: <https://sdlccorp.com/products/praxis-ai/>.
