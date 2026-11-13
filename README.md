<div align="center">

<img src="public/favicon.svg" width="80" alt="Praxis AI school management system logo" />

# Praxis AI: Open-Source School Management System & AI Student Information System

**The operating system for every school.** An AI-powered **school ERP** for K-12 in one Node.js app: admissions, attendance, gradebook, IEP & 504, tuition, parent portal and state compliance reporting.

Praxis is an open-source **school management system (SMS)** and **student information system (SIS)** with five explainable **AI in education** features: an **AI lesson plan generator**, **at-risk student prediction** (an early warning system), a guardrailed **AI tutor for students**, rubric-based **AI auto-grading** and natural-language **school analytics**. It runs with **zero dependencies** and needs no API key. **Claude (Anthropic)** is optional.

[![Node.js ≥20](https://img.shields.io/badge/node-%3E%3D20-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![Runtime dependencies: 0](https://img.shields.io/badge/runtime%20dependencies-0-2563eb)](package.json)
[![Tests: 29 passing](https://img.shields.io/badge/tests-29%20passing-0f9d58)](tests)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-ff69b4)](#contributing)
[![Claude AI](https://img.shields.io/badge/AI-Claude%20(optional)-d97757)](#ai-with-claude-optional)

[Quick start](#quick-start) · [Features](#features) · [AI features](#ai-features-for-schools) · [Screenshots](#screenshots) · [Demo](#5-minute-guided-demo) · [REST API](#rest-api) · [FAQ](#faq) · [Product page](https://sdlccorp.com/products/praxis-ai/)

<br/>

<img src="docs/images/overview.png" width="900" alt="Praxis school management system dashboard showing attendance by school, at-risk students, tuition collection and AI usage" />

</div>

---

## Table of contents

- [Why Praxis?](#why-praxis)
- [Features](#features)
- [AI features for schools](#ai-features-for-schools)
- [Screenshots](#screenshots)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [AI with Claude (optional)](#ai-with-claude-optional)
- [Demo personas and role-based access](#demo-personas-and-role-based-access)
- [5-minute guided demo](#5-minute-guided-demo)
- [Who is it for?](#who-is-it-for)
- [REST API](#rest-api)
- [Architecture](#architecture)
- [Testing](#testing)
- [MVP vs. the full platform](#mvp-vs-the-full-platform)
- [FAQ](#faq)
- [Contributing](#contributing)
- [License](#license)

## Why Praxis?

Most schools juggle a **student information system**, an **LMS**, a separate **gradebook**, a **school accounting** package, a **parent communication app** and spreadsheets for **state reporting**. Data gets re-keyed, and warning signs slip through the gaps.

Praxis puts every school workflow on **one data model**:

- A teacher takes **attendance on a phone**, and the family of an absent student is notified instantly.
- A missing assignment in the **gradebook** feeds the **student early warning system** the same week.
- A counselor's **intervention plan** appears in the **parent portal**.
- A **state attendance report** (ADA/ADM, chronic absenteeism) for every school is built in milliseconds.

It is also easy to run, inspect and extend:

- **Zero runtime dependencies.** No database, build step or `npm install`. Just `npm start`.
- **Explainable AI.** Risk scores are sums of named factors, auto-grades cite the words that earned each point, and analytics show how the question was interpreted.
- **Safe generative AI.** The AI tutor's guardrails run in code, before and after any model call. The model never computes your numbers.
- **Privacy by design.** FERPA-style data scoping, role-based access control and an access log of every student-record view.

## Features

### Student information system (SIS)
- Student directory with filters by school, grade, IEP/504 plan and risk tier
- Complete **student records**: courses, grades, term attendance calendar, behavior notes, family and guardians, IEP/504 plan, invoices, interventions
- **FERPA-style access**: teachers see only the students they teach; parents see only their own children

### Attendance management
- **Mobile attendance register** (present, tardy, excused, unexcused) with "mark all present"
- **Automatic absence notifications** to parents
- Register status for every homeroom, weekly attendance trends, **chronic absenteeism** tracking

### Online gradebook
- Weighted categories (homework, quizzes, tests, projects), inline editing, `M` for missing work
- Live course grades and letter grades, accommodation indicators, AI-graded assessment columns

### Special education: IEP & 504 plan management
- IEP and Section 504 plan roster, accommodations and case managers
- Review dates flagged **overdue** or **due within 30 days**
- Accommodations surface automatically in attendance, gradebooks, AI grading and AI lesson plans

### Admissions & enrollment management
- Kanban **admissions pipeline**: inquiry → applied → interview → offered → enrolled
- **One-click enrollment**: creates the student record, family portal access, homeroom and course placement, first invoice and welcome message

### Tuition & fee management (school billing)
- Invoicing, sibling discounts, payments, **accounts receivable aging** (30/60/60+ days)
- Overdue families, **bulk tuition reminders**, CSV export

### Parent portal & school communication
- **One parent login for every child**: grades, missing work, upcoming assignments, attendance, accommodations
- **Parent–teacher conference booking**, online tuition payment, messages and announcements

### Compliance & state reporting
- **State attendance report** (ADA, ADM, attendance rate, chronic absenteeism roster)
- **IEP & 504 compliance report**, weekly **at-risk brief**, academic progress by course, tuition aging
- Generated in milliseconds as JSON, **printable HTML** or **CSV**

### Governance & security
- Role-based access control (admin, teacher, counselor, business office, parent, student)
- Audit trail and access log, AI usage quotas with per-teacher caps, optional API key and rate limiting

## AI features for schools

Praxis ships the five "AI families" from the [product page](https://sdlccorp.com/products/praxis-ai/). Each works **offline with a transparent local engine**, and **Claude** can be switched on.

| AI feature | What it does | How it stays trustworthy |
|---|---|---|
| **AI lesson plan generator** | Builds standards-aligned lesson plans (**Common Core, NGSS, C3**) from grade, subject and topic: objectives, timed agenda, differentiation, exit tickets | Adapts to the class's real IEP/504 accommodations and English learners; Claude output is schema-validated |
| **At-risk student prediction** | Weekly **early warning system** from attendance, grade trends, missing work and behavior | The score is the sum of named factors with evidence; flags show week-over-week change and suggested interventions |
| **AI tutor for students** | Explains concepts with worked examples and practice questions | Limited to enrolled courses, **refuses to give answers to graded work**, logs every chat for teachers, discards replies that leak answers |
| **AI auto-grading** | Rubric-based grading of short answers and essays | Every point cites its evidence, low-confidence results are flagged, and **teachers approve or override** before anything reaches the gradebook |
| **Ask your institution** | Natural-language **school data analytics**: "Which grade 7 students have more than 3 absences?" | Shows its interpretation; returns tables, charts and CSV; numbers always come from records; answers are scoped to the asker's role |

**AI quota management** mirrors the product: a warning at 80%, a soft cap at 100% (nothing breaks; overage is billed in 1,000-action blocks), an optional hard cap and per-teacher caps.

## Screenshots

### Explainable at-risk prediction for every student
<img src="docs/images/student-risk.png" width="860" alt="Student record with an explainable at-risk score, attendance calendar and suggested interventions" />

### AI lesson plan generator aligned to Common Core
<img src="docs/images/lesson-planner.png" width="860" alt="AI lesson plan generator producing a standards-aligned grade 7 math lesson with differentiation" />

### AI auto-grading with teacher review
<img src="docs/images/auto-grading.png" width="860" alt="AI auto-grading review queue with scores, confidence levels and low-confidence flags" />

### AI tutor with academic-integrity guardrails
<img src="docs/images/ai-tutor.png" width="860" alt="AI tutor explaining unit rates and refusing to give quiz answers" />

### Natural-language school analytics
<img src="docs/images/ask-praxis.png" width="860" alt="Ask Praxis natural-language analytics listing students with more than 3 absences" />

### Early warning board, teacher dashboard and parent portal
<img src="docs/images/at-risk.png" width="860" alt="At-risk student early warning board with risk scores and weekly changes" />
<img src="docs/images/teacher-day.png" width="860" alt="Teacher dashboard with homeroom attendance, courses, grading queue and at-risk students" />
<img src="docs/images/parent-portal.png" width="860" alt="Parent portal with grades, attendance, conference booking and tuition for each child" />

## Quick start

```bash
git clone https://github.com/SDLC-corp/Praxis-AI-MVP.git
cd Praxis-AI-MVP
npm start            # → http://localhost:3000
```

Requires **Node.js 20+**. No database or install step. Data persists to `data/db.json`. `npm run reset` restores the demo seed.

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | HTTP port |
| `PRAXIS_DATA` | `data/db.json` | Persistence file |
| `PRAXIS_API_KEY` | *(unset)* | If set, write requests need `X-API-Key` |
| `ANTHROPIC_API_KEY` | *(unset)* | Enables Claude (after `npm install`) |
| `PRAXIS_MODEL` | `claude-opus-5-5` | Claude model id |
| `PRAXIS_LLM` | *(unset)* | `off` forces the local engines |

## AI with Claude (optional)

```bash
npm install                      # installs the optional @anthropic-ai/sdk
ANTHROPIC_API_KEY=sk-ant-... npm start
```

With a key, Claude writes lesson plans (validated against the plan schema), tutor replies (grounded on the curriculum knowledge base; discarded if they leak a graded answer) and interprets unusual analytics questions (validated against an allow-list). Any failure falls back to the local engine. The top bar shows which engine is active.

## Demo personas and role-based access

The demo network ("Harborview Academies") is fictional: 3 schools, 338 students, 247 families and a 45-day term generated relative to **today**. Switch persona with **Viewing as**, or deep-link with `?as=<id>`.

| Persona | Role | Sees |
|---|---|---|
| Dr. Elena Marsh (`u-marsh`) | Head of Schools (admin) | Network dashboard, everything, settings & audit |
| David Okafor (`u-okafor`) | Middle-school math teacher | My day, attendance, gradebooks, AI grading, lesson planner |
| Priya Raman (`u-raman`) | Grade 3 teacher | Elementary homeroom and courses |
| Hannah Cole (`u-cole`) | Counselor & 504 coordinator | At-risk board, interventions, IEP/504, tutor logs, reports |
| Tomás Reyes (`u-reyes`) | Business office | Tuition, admissions, directory (no grades) |
| Maria Alvarez (`u-alvarez`) | Parent of two | Family portal |
| Leo Alvarez (`u-leo`) | Grade 7 student | My classes, AI tutor |

## 5-minute guided demo

The story: **Leo Alvarez (Grade 7)** has started slipping this week; his sister **Sofia (Grade 3)** is thriving.

1. **Head of Schools dashboard.** Alerts show open registers, newly high-risk students, IEP reviews due, overdue tuition and the AI grading queue. Ask Praxis: *"Which grade 7 students have more than 3 absences in the last 3 weeks?"*
2. **Counselor, At-risk.** Leo is at the top with a **NEW** badge (low risk last week, 75 now), and every point is explained. Create a *Family outreach call* intervention shared with the family.
3. **Teacher.** Take the Grade 7 register and mark Leo absent: the family is notified. Review AI grades on the *Proportional relationships check*, override one and bulk-approve the confident ones.
4. **Teacher, Lesson planner.** Generate *"proportional relationships in tables"*, aligned to **7.RP.A.2** with the class's accommodations.
5. **Student, AI tutor.** Ask *"How do I find a unit rate?"*, then *"Just give me the answer to question 1 on the quiz"*. The second request is refused, flagged and logged.
6. **Parent portal.** See Leo's absence, missing work and support plan; book a conference; pay the open invoice.
7. **Compliance reports.** Generate the state attendance report in milliseconds; check the AI quota (now past 80%) and the access log.

## Who is it for?

- **K-12 schools and districts** evaluating a modern **school management software** or **SIS replacement**
- **Private and independent schools** that need admissions, tuition billing and a parent portal in one place
- **EdTech developers** looking for an open-source reference for **AI in education**, LLM guardrails and explainable ML
- **Counselors and student-success teams** exploring **early warning systems** and MTSS interventions
- **Teachers** curious about AI lesson planning and AI-assisted grading with a human in the loop

## REST API

All endpoints live under `/api/v1`. Identity comes from `X-Praxis-User` (a stand-in for SSO; `?as=<id>` also works for GET links).

| Method & path | Purpose |
|---|---|
| `GET /health`, `GET /meta`, `GET /dashboard` | Status, reference data, role-specific home |
| `GET /students`, `GET /students/:id`, `PUT /students/:id/plan` | Student information system, IEP/504 plans |
| `GET /attendance`, `GET/POST /attendance/:homeroom` | Attendance registers |
| `GET /gradebook/:course`, `PUT /gradebook/:course/scores`, `POST /gradebook/:course/assignments` | Gradebook |
| `GET /standards`, `GET/POST /lessons` | AI lesson planner |
| `GET /risk`, `POST /risk/refresh`, `POST /interventions`, `PATCH /interventions/:id` | At-risk prediction & interventions |
| `GET /assessments[/:id]`, `POST /assessments/:id/grade`, `POST /assessments/:id/approve-confident`, `POST /assessments/:id/try`, `POST /assessments/:id/submissions/:sid/review` | AI auto-grading |
| `POST /tutor`, `GET /tutor/logs` | AI tutor |
| `POST /insights`, `GET /insights/export.csv?q=` | Natural-language analytics |
| `GET/POST /admissions`, `POST /admissions/:id/stage` | Admissions & enrollment |
| `GET /finance`, `GET /finance/invoices.csv`, `POST /finance/invoices/:id/payments`, `POST /finance/reminders` | Tuition & fees |
| `GET /portal`, `GET /me/student`, `GET/POST /messages`, `GET/POST /announcements`, `POST /conferences/:id/book` | Parent portal & communication |
| `GET /reports/:type[.html\|.csv]` | Compliance reports |
| `GET /ai/usage`, `PATCH /settings`, `GET /audit`, `POST /admin/reset` | AI quota, settings, audit |

```bash
curl -s -X POST localhost:3000/api/v1/insights -H 'content-type: application/json' \
  -H 'x-praxis-user: u-marsh' -d '{"question":"Chronic absenteeism by school this term"}'
```

## Architecture

```
server.js            HTTP server: REST API + static single-page app
src/
  service.js         Data store, RBAC & FERPA scoping, workflows, AI metering, audit log
  api.js             Routes, identity header, API key, rate limiting
  seed.js            Deterministic demo school network
  content.js         Standards library (Common Core, NGSS, C3), tutor knowledge base, rubrics
  reports.js         Compliance reports → JSON / HTML / CSV
  llm.js             Optional Claude client with local fallback
  ai/                lesson.js · risk.js · grader.js · tutor.js · insights.js
public/              Vanilla JavaScript SPA, SVG charts (no framework, no build)
tests/               node:test suites
```

**Design principles:** explainability first; the language model never owns the numbers; guardrails live outside the model; the demo data is always relative to today.

## Testing

```bash
npm test     # 29 tests, about a second, no network
```

The tests cover the risk model, rubric grader, tutor guardrails, lesson planner fallback, analytics parser, FERPA scoping and RBAC, attendance notifications, grade review, interventions, AI quota caps, enrollment, payments, conference booking, reports, persistence and the REST API.

## MVP vs. the full platform

| Capability | This open-source MVP | Full Praxis platform by SDLC Corp |
|---|---|---|
| Editions | **Praxis School** (K-12) | School, **College** (credit hours, GPA, accreditation, IPEDS/Clery), **Tutor** (test prep, SAT/ACT/AP banks, AI-proctored practice), **Learn** (LMS with SCORM, xAPI, LTI 1.3, certificates) |
| Modules | SIS, attendance, gradebook, IEP & 504, admissions, tuition, parent portal, communications, compliance | 24 modules incl. transportation and bus tracking, library, health office, cafeteria, finance & GL, payroll, HRMS, live classes, college & career, alumni |
| Hosting | Single Node.js process + JSON file | US-region AWS/Azure, single-tenant clusters, GovCloud / Azure Government |
| Identity | Persona switcher | SSO via Clever, ClassLink, Google Workspace for Education, Microsoft 365 |
| Integrations | REST API | Migration from PowerSchool, Infinite Campus, Skyward, Veracross, Blackbaud, FACTS, Canvas, Schoology; Naviance, Common App, Parchment, Stripe, QuickBooks, ADP, Zoom, Turnitin; GraphQL, webhooks |
| Compliance | FERPA-style scoping, access log | FERPA, COPPA, CCPA, SOC 2 Type II, ISO 27001, WCAG 2.2 AA, Section 508 |
| Standards & languages | Common Core, NGSS, C3 sample; English | Common Core, NGSS, AP, IB, all 50 states; 16 languages |

## FAQ

**What is Praxis AI?**
Praxis is an AI-powered education management platform: a school management system, student information system and parent portal in one, with built-in AI for lesson planning, early warning, tutoring, grading and analytics. This repository is a runnable open-source MVP of it.

**Is this an open-source alternative to PowerSchool or Infinite Campus?**
It is an MVP that demonstrates the same core SIS workflows (students, attendance, grades, IEP/504, reporting) plus AI features. It is not a drop-in production replacement; the full platform supports migration from those systems.

**Does the AI tutor help students cheat?**
No. It is limited to enrolled courses, detects requests for answers to graded work (including questions copied from a quiz), coaches instead of answering, and logs every conversation for teachers.

**How does the at-risk prediction work?**
It adds points from six explained factors: recent attendance, attendance decline, achievement, grade trend, missing work and behavior notes. Every flag shows its evidence, and staff decide the intervention.

**Can AI grade essays fairly?**
Praxis grades against a rubric, shows the evidence for every point, flags low-confidence results and requires teacher approval before any score is recorded.

**Is student data protected?**
The MVP demonstrates FERPA-style scoping (staff see only students they serve), role-based permissions, restricted exports and an access log. The data is entirely fictional.

**Do I need an OpenAI or Anthropic API key?**
No. All features work offline. An Anthropic key optionally enables Claude.

**What tech stack does it use?**
Node.js 20+, vanilla JavaScript and SVG, with no frameworks, database or build tools.

## Contributing

Issues and pull requests are welcome. Ideas: period attendance and scheduling, more state report formats, additional standards frameworks, translations, LTI 1.3 integration, an SQLite storage adapter. Run `npm test` before opening a PR.

## License

[MIT](LICENSE) © SDLC Corp. Learn more about the full product at **[sdlccorp.com/products/praxis-ai](https://sdlccorp.com/products/praxis-ai/)**.

<sub>Keywords: school management system, student information system, SIS, school ERP, K-12 software, AI in education, AI lesson planner, AI tutor, AI grading, auto-grading, early warning system, at-risk students, attendance management, gradebook, IEP software, 504 plan, parent portal, admissions software, tuition management, FERPA, edtech, Node.js, Claude, Anthropic.</sub>
