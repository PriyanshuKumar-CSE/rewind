# REWIND --- Project Master Specification

> **Document purpose:** This is the source-of-truth project brief and
> execution contract for Claude Code. Read it before making
> architectural or implementation decisions. Keep it updated as
> decisions are made.
>
> **Product:** Rewind\
> **Category:** Personal Academic Intelligence System\
> **Initial audience:** Individual college/university students\
> **Frontend:** Next.js + TypeScript + Tailwind CSS + shadcn/ui\
> **Frontend hosting:** Vercel\
> **AI approach:** Algorithm-first hybrid; optional LLM integrations,
> never mandatory\
> **Repository:** `rewind` --- public GitHub repository

------------------------------------------------------------------------

## 0. Current build context (overrides later sections where they conflict)

-   **Hackathon build, zero budget.** Only free tiers: Vercel Hobby,
    Supabase Free, and processing in the student's browser. No paid APIs,
    no always-on workers.
-   **Architecture decided:** see
    `docs/architecture/decisions/0001-zero-cost-architecture.md`. One
    Next.js app on Vercel; Supabase for Postgres (full-text search +
    pgvector), Auth and private Storage with row-level security; PDF
    extraction, embeddings and (later) OCR run in the browser. No
    Python service.
-   **Demo priority:** the end-to-end loop beats breadth. Build in this
    order and stop adding scope once the loop works: (1) sign in and
    subjects, (2) upload with in-browser extraction, (3) syllabus topics
    and hybrid search, (4) PYQ question extraction, review and
    analytics, (5) a simple study plan. OCR, the assistant and the
    practice paper generator are stretch goals.
-   **Status (2026-12-19):** steps 1–5 are built and deployed, plus OCR
    for scans and photos, a Today dashboard (§3.13) and a phone tab bar.
    The study planner's design is in
    `docs/architecture/decisions/0004-study-planner.md`. Remaining stretch
    goals: the assistant (§3.9) and the practice paper generator (§3.10).

------------------------------------------------------------------------

## 1. Mission and product definition

### 1.1 One-line description

**Rewind turns a student's scattered academic resources and examination
history into connected, searchable knowledge, useful exam insights, and
realistic personalised study plans.**

### 1.2 Product vision

Students accumulate lecture notes, PDFs, screenshots, links,
assignments, previous-year question papers (PYQs), syllabus documents
and useful explanations across many folders and applications. They later
struggle to find the right material, understand how it connects to their
syllabus, identify what deserves attention for exams, and estimate how
much time they need to study.

Rewind brings these workflows into one personal academic workspace. It
should help a student:

1.  Collect and organise academic resources.
2.  Find information by meaning or remembered context, not only by
    filename.
3.  Connect resources to subjects, units, topics and concepts.
4.  Analyse historical question papers and see evidence-backed
    examination patterns.
5.  Understand their study workload and plan realistically.
6.  Track progress and return to relevant resources while studying.

### 1.3 The two original ideas being unified

**Rewind / Academic Memory** - Centralised library for PDFs, documents,
images, screenshots, notes, links and other learning resources. -
Contextual/natural-language resource search. - Automatic organisation by
subject, topic, project or theme. - Connections between resources and
concepts. - Syllabus breakdown. - Topic-wise study-time estimation and
planning.

**AI Academic Companion / Exam Intelligence** - Upload and process
previous-year question papers. - Extract question text, year, marks,
section and question number. - Group questions that assess similar
concepts despite wording differences. - Map questions to syllabus topics
and units. - Analyse topic frequency, recency and marks distribution. -
Explain study priorities with traceable evidence. - Generate clearly
labelled practice papers. - Answer questions using the student's
uploaded sources, with citations where supported.

These are not separate applications. They are capabilities built on one
shared academic knowledge model.

### 1.4 Product principles

-   **Evidence over confident guesses:** show source documents,
    page/question references, sample sizes and uncertainty.
-   **Useful without an LLM:** core search, organisation, analytics and
    planning must work without a generative model or paid AI API.
-   **Student-controlled:** users can correct extracted information,
    mappings, estimates and plans.
-   **One connected system:** a topic should link to its notes,
    resources, PYQs, analytics and progress.
-   **Transparent intelligence:** explain why a result or recommendation
    appears.
-   **Progressive complexity:** ship a small reliable workflow before
    expanding.
-   **Privacy by default:** personal academic files are private to the
    owner unless sharing is explicitly implemented and chosen.
-   **Deployable, maintainable software:** prefer simple architecture,
    managed services and documented deployment over infrastructure that
    is difficult to operate.

------------------------------------------------------------------------

## 2. Users, scope and non-goals

### 2.1 Initial user

An individual undergraduate or university student preparing for semester
examinations and managing resources across multiple subjects.

### 2.2 Primary user jobs

-   "Find the notes/PDF where I studied this concept."
-   "Show me everything I have saved about this topic."
-   "Break my syllabus into subjects, units and topics."
-   "Show how this topic appeared in my uploaded PYQs."
-   "Find questions similar to this one."
-   "Show the evidence behind this topic's priority."
-   "How much of my syllabus remains?"
-   "Help me plan my remaining study time."
-   "Create a practice paper from selected topics and marks
    constraints."

### 2.3 Not in the initial scope

Do not build these unless explicitly approved later: - A social network
or student feed. - University ERP, attendance or fee management. -
Teacher surveillance or predictions about an individual teacher's
exam. - Leaked-paper or "sure-shot question" claims. - Automated
assignment cheating. - Live classroom/video conferencing. - AI
lecture/video generation. - A complex autonomous agent that takes
actions without user confirmation. - Multi-tenant institutional
administration. - Mobile applications before the web experience is
validated.

### 2.4 Important distinction

Historical PYQ frequency is a study signal, **not a prediction or
guarantee** of future exam questions. Clearly label historical evidence,
generated practice content and unverified student feedback.

------------------------------------------------------------------------

## 3. Product modules and functional requirements

Build the modules as parts of one application sharing a common data
model.

### 3.1 User account and academic workspace

-   Sign up, sign in, sign out and account recovery through a supported
    authentication provider.
-   Each user has a private workspace.
-   Workspace can contain academic year/semester, institution
    (optional), programme (optional) and subjects.
-   Users can create, rename, archive and delete subjects and semesters.
-   Support a useful first-run onboarding flow without forcing users to
    fill in unnecessary profile fields.
-   Enforce ownership and access control on every user-owned record and
    file.

### 3.2 Resource library and ingestion

Support a staged file/resource pipeline.

**Initial resource types** - PDF files. - DOCX and TXT documents where
extraction is reliable. - Images and screenshots. - Web
links/bookmarks. - Manually created notes. - PYQ documents. - Syllabus
documents.

**Resource actions** - Upload, view, rename, tag, move between subjects,
archive and delete. - Store metadata: owner, title, type, size, upload
time, source, subject, semester, processing status and user tags. - Show
processing status and useful errors. - Detect duplicate uploads where
practical using content hashes. - Preserve the original file and
extracted text separately. - Allow users to correct title, subject and
topic associations. - Do not silently discard unsupported or failed
files.

**Processing pipeline** 1. Validate file type and size. 2. Store the
original in private object storage. 3. Create a resource/database
record. 4. Queue or run extraction appropriate to the file type. 5.
Extract text and page-level structure where possible. 6. Store extracted
text and source locations. 7. Split content into traceable chunks. 8.
Generate embeddings if the selected embedding model is available. 9.
Index for search. 10. Mark the resource as processed, partially
processed or failed.

OCR should be an optional processing path for image-based/scanned
documents. Keep OCR results distinguishable from native PDF text and
allow corrections.

### 3.3 Academic structure and syllabus engine

Represent the syllabus as a hierarchy:

`Workspace → Academic period → Subject → Unit → Topic → Subtopic`

Requirements: - Upload or enter a syllabus. - Extract units and topics
where possible. - Show extracted structure for user review before
treating it as authoritative. - Support manual creation, editing,
merging and reordering of units/topics. - Permit a question or resource
to map to multiple topics when appropriate. - Retain the source location
for extracted syllabus items when available. - Track topic familiarity
and completion separately from document processing status.

Do not assume every university syllabus follows the same format.

### 3.4 Academic Memory and contextual search

This is the resource rediscovery engine.

Requirements: - Search by title, filename, tags and exact text. - Add
semantic search so users can describe what they remember without knowing
the filename. - Support filters: subject, unit, topic, file type, date
and resource type. - Return relevant passages/snippets and the source
resource. - Open the source at a page or location when technically
supported. - Rank results transparently and avoid returning unrelated
results just because a semantic score is high. - Support a fallback
keyword search if embeddings are unavailable. - Keep user data isolated;
never search across users' private resources.

Example query: "The screenshot where I saved the explanation of lossless
decomposition."

The system should return likely matches and show why they matched
(topic, text match or semantic relevance) rather than inventing a
definitive answer.

### 3.5 Knowledge connections

Create a lightweight, explainable relationship layer.

Possible node types: - Subject - Unit - Topic - Subtopic - Resource -
Document chunk - PYQ question - Study session

Possible relationship types: - `BELONGS_TO` - `COVERS` - `RELATED_TO` -
`SIMILAR_TO` - `ASKED_IN` - `REFERENCES` - `PREREQUISITE_OF` (only when
explicitly defined or sufficiently validated) - `STUDIED_IN`

Requirements: - Start with relational tables and explicit edges; do not
introduce a graph database prematurely. - Display topic-related
resources and questions. - Explain the origin of a relationship (manual
mapping, syllabus mapping, similarity score or user confirmation). -
Allow users to correct or remove incorrect relationships. - Avoid
presenting weak semantic similarity as a factual prerequisite.

### 3.6 PYQ ingestion and question extraction

PYQs are a specialised resource type.

Extract, where available: - Subject/paper - Exam year/session -
Section - Question number and sub-question - Question text - Marks -
Page number - Optional question type (short answer, long answer, MCQ,
numerical, etc.)

Requirements: - Handle digital PDFs first. - Add OCR for scanned papers
after the digital-PDF flow is reliable. - Preserve the original paper
and page reference. - Show extracted questions in a review screen. -
Allow correction of question text, marks, year and question
boundaries. - Keep uncertain fields visibly uncertain. - Support
multiple questions in one section and subparts. - Never invent missing
marks, years or question text.

### 3.7 Question similarity and topic mapping

-   Detect questions testing similar concepts even when wording differs.
-   Use a combination of normalised text, lexical similarity and
    semantic embeddings.
-   Cluster or suggest related questions; do not automatically merge
    records without review.
-   Map questions to one or more syllabus topics.
-   Show confidence or match strength and allow manual correction.
-   Keep the original question wording.
-   Evaluate similarity on a manually labelled test set before relying
    on it for analytics.

### 3.8 Exam Intelligence and analytics

For each subject/topic, calculate and display: - Number of papers
analysed. - Number of times a topic appeared. - Years in which it
appeared. - Marks distribution, only when marks are known. - Question
formats observed, only when classification is supported. - Recent
appearances. - Similar/repeated question groups. - Links to original
paper, page and question.

**Priority scoring** - Use an explainable, configurable score based on
historical frequency, recency, marks weight and syllabus coverage. -
Display the component factors and the number of papers in the sample. -
Avoid false precision and do not call the score a probability of
appearing in the next exam. - If there are too few papers or incomplete
extraction, show "insufficient evidence" rather than a misleading
high/low priority. - Allow students to choose a study-priority view
without treating it as an exam prediction.

### 3.9 Source-grounded academic assistant

Provide a conversational interface only if it adds value to the core
workflow.

-   Retrieve relevant chunks from the user's own resources.
-   Display citations to resource, page and question where available.
-   Clearly say when the uploaded material does not contain enough
    evidence.
-   Separate source facts from generated explanations or general
    knowledge.
-   If an LLM provider is configured, call it through a provider-neutral
    adapter.
-   If no LLM is configured, keep search, filters, analytics and direct
    retrieval functional. A deterministic "search and explain retrieved
    matches" experience is preferable to a broken chatbot.
-   Do not send private files to external providers without clear user
    disclosure and appropriate configuration/consent.
-   Never expose API keys to the browser.

### 3.10 Practice paper generator

-   Select subject, units/topics, total marks, duration and question
    formats.
-   Select from existing PYQs or create clearly labelled generated
    practice questions only when a capable generation provider is
    configured.
-   Support a PYQ-only mode that assembles existing questions according
    to user constraints.
-   Show source/year for historical questions.
-   Label generated questions as generated practice material.
-   Do not imply that generated or selected questions will appear in an
    actual exam.

### 3.11 Learning-time estimator

Estimate topic/unit workload using available signals: - Number and
length of relevant resources. - Number of concepts/subtopics. - Topic
complexity (initially user-adjustable or rule-based). - Student's
self-reported familiarity. - Desired depth of preparation. - Optional
actual time spent from study sessions.

Requirements: - Estimates must be ranges or approximate values, not
guarantees. - Let users override estimates. - Learn from actual study
duration only with transparent user-facing behaviour. - Clearly
distinguish estimated time from time actually spent. - Do not claim that
document length alone measures learning difficulty.

### 3.12 Personalised study planner and progress

-   Inputs: exam date, available study hours, study days, topics,
    familiarity, target completion and priority.
-   Generate a feasible schedule.
-   Respect user-defined unavailable periods and daily capacity.
-   Allow manual rescheduling.
-   Track planned, in-progress, completed and deferred work.
-   Recalculate remaining workload when progress or availability
    changes.
-   Include revision sessions and buffer time where appropriate.
-   Explain scheduling trade-offs when the workload cannot fit the
    available time.
-   Never silently overwrite a user's manually edited plan.

### 3.13 Dashboard

The dashboard should provide a calm overview, not a wall of charts: -
Current subjects/semesters. - Recently added resources. - Continue
studying / recent topics. - Upcoming exams and study-plan status. -
Syllabus completion. - Topic priorities with evidence. - Recent search
and useful rediscoveries, if enabled. - Clear empty states for a new
user.

------------------------------------------------------------------------

## 4. User journeys and primary screens

Design the experience around these journeys.

### Journey A --- New student

1.  Create account.
2.  Create academic workspace.
3.  Add semester and subject.
4.  Upload syllabus and resources.
5.  Review extracted units/topics.
6.  Land on the subject overview.

### Journey B --- Find saved information

1.  Open global search.
2.  Describe the remembered concept/resource.
3.  Review ranked results and snippets.
4.  Filter by subject/type/topic.
5.  Open the original resource and relevant location.

### Journey C --- Analyse a subject's PYQs

1.  Open subject.
2.  Upload several years of PYQs.
3.  Review extracted papers/questions.
4.  Correct uncertain extraction.
5.  Review suggested topic mappings and similarity groups.
6.  Open exam analytics.
7.  Inspect the original questions behind every metric.

### Journey D --- Plan for an exam

1.  Add exam date and available study time.
2.  Review syllabus topics and familiarity.
3.  Review approximate topic durations.
4.  Generate a schedule.
5.  Adjust and confirm.
6.  Track progress and recalculate when necessary.

### Primary navigation proposal

-   Dashboard
-   My Subjects
-   Resource Library
-   Search
-   Exam Intelligence
-   Study Planner
-   Settings

Subject detail should contain tabs or sections for Overview, Topics,
Resources, PYQs, Insights and Progress.

------------------------------------------------------------------------

## 5. UX and visual design requirements

The interface must feel like a polished, focused academic workspace.
Avoid generic AI-dashboard styling.

### 5.1 Visual direction

-   Clean, calm, modern and content-first.
-   Strong typography hierarchy and consistent spacing.
-   Neutral surfaces with one restrained accent colour.
-   Use colour to communicate state, not as decoration.
-   Prefer clear cards, tables, side panels and readable document
    previews.
-   Use charts only when they help answer a real question.
-   Avoid excessive gradients, glassmorphism, glowing borders, oversized
    headings and decorative animations.
-   Avoid emoji as interface icons; use one consistent icon family.
-   Keep layouts responsive for desktop, tablet and mobile.

### 5.2 Interaction requirements

-   Clear loading, empty, success, warning and error states.
-   Skeletons for meaningful loading states.
-   Toasts for short action feedback; persistent errors should remain
    visible.
-   Confirm destructive actions.
-   Support keyboard navigation and visible focus.
-   Accessible labels, contrast and semantic HTML.
-   Useful hover/focus states, but do not hide essential actions behind
    hover.
-   Forms should validate inline and explain how to fix errors.
-   Preserve user work during recoverable failures.
-   Do not use fake buttons or non-functional UI.
-   Every visible control must have a real action or be clearly disabled
    with an explanation.

### 5.3 Design system

Before building pages: 1. Define design tokens for colour, spacing,
typography, radius, shadows and breakpoints. 2. Define reusable button,
input, select, dialog, dropdown, table, card, badge, tooltip and
navigation components. 3. Use shadcn/ui components where appropriate,
customise them consistently and avoid copying components repeatedly. 4.
Establish responsive page layouts and component variants. 5. Document
interaction patterns.

### 5.4 Accessibility

Target WCAG 2.2 AA where practical: - Keyboard-accessible navigation and
dialogs. - Focus management. - Sufficient contrast. - Labels and error
descriptions for inputs. - Screen-reader-friendly status
announcements. - Respect reduced-motion preferences.

------------------------------------------------------------------------

## 6. Technical architecture and stack decision

### 6.1 Required frontend stack

-   Next.js using the current stable App Router.
-   TypeScript in strict mode.
-   Tailwind CSS.
-   shadcn/ui for accessible, reusable primitives.
-   A consistent icon library such as Lucide.
-   React Hook Form + Zod where forms benefit from them.
-   TanStack Query only where server-state complexity justifies it.
-   Framer Motion only for restrained, purposeful motion; CSS
    transitions are preferred for simple interactions.

Use current stable, mutually compatible versions at implementation time.
Do not blindly copy outdated setup commands.

### 6.2 Backend architecture is intentionally an engineering decision

The project owner has chosen "let Claude propose the backend". **Do not
interpret this as permission to choose a fashionable or unnecessarily
complex stack.**

Before implementation: 1. Compare at least two viable architectures. 2.
Consider Vercel deployment constraints, Python NLP/OCR needs, file
processing, background jobs, cost, operational complexity and
maintainability. 3. Record the decision and trade-offs in
`docs/architecture/decisions/`. 4. Prefer the simplest architecture that
can be deployed and operated reliably by the project owner.

Architectural options to evaluate: - **Option A --- TypeScript-first:**
Next.js application and server-side routes/actions on Vercel, managed
PostgreSQL/auth/storage, and external managed processing only when
needed. - **Option B --- Hybrid:** Next.js on Vercel plus a Python
FastAPI processing service deployed on a compatible platform, with
managed PostgreSQL and object storage. - **Option C --- Managed backend
platform:** Next.js on Vercel plus a managed backend such as Supabase
for database, authentication, storage and supported server functions;
use a separate worker/service for Python-only workloads if needed.

Likely direction: a Vercel-hosted Next.js frontend, managed
PostgreSQL/auth/object storage, and a small Python service only if
measured requirements justify it. Keep the final choice documented.

### 6.3 Vercel deployment requirement

The frontend **must be deployable to Vercel**.

-   Use Vercel-compatible Next.js features.
-   Do not assume long-running OCR, large file parsing, model downloads
    or background ML jobs can safely run inside a Vercel request.
-   Move long-running processing to a queue/worker or separately
    deployed service.
-   Keep secrets in Vercel/project environment settings, never in source
    code.
-   Provide `.env.example` with placeholder names only.
-   Include build, lint, type-check and test commands.
-   Add deployment documentation and a Vercel configuration only when
    required.
-   Verify the production build locally before deployment.
-   Configure preview deployments and production environment separately.
-   Confirm external service costs and ask the owner before creating
    paid resources.
-   Claude Code may prepare and execute deployment steps when
    authenticated and authorised, but must not claim a deployment
    succeeded until it verifies the resulting deployment URL/build
    status.

### 6.4 Data services

Evaluate managed PostgreSQL, authentication and private file storage.
Supabase is a reasonable candidate, not a mandatory decision.

Requirements: - Relational schema with migrations. - Ownership checks at
the database/API boundary. - Private buckets for user files. - Signed
URLs or equivalent controlled access. - Backups and deletion behaviour
documented. - Avoid storing large binary files directly in database
rows. - Avoid adding Redis, a vector database or a graph database until
there is a demonstrated need.

### 6.5 AI and model architecture --- hybrid, algorithm-first

The product may use optional generative AI, but must not depend on it
for core operation.

**Core, non-generative capabilities** - PDF/text extraction. - OCR. -
Keyword and full-text search. - Embedding-based semantic retrieval. -
Question similarity and clustering. - Topic classification/mapping. -
Frequency and marks analytics. - Priority scoring. - Knowledge
relationships. - Study-time estimation. - Constraint-based study
scheduling.

**Optional AI capabilities** - LLM-generated explanations grounded in
retrieved sources. - Generated practice questions. - Natural-language
query interpretation where deterministic parsing is insufficient.

Implementation rules: - Provider-neutral interfaces/adapters. - No hard
dependency on one vendor. - No API keys in frontend bundles. - Clear
fallback when a provider is unavailable. - Track usage and costs if
external inference is enabled. - Disclose when data is sent to an
external model provider. - Do not send data to an external provider by
default without the necessary user-facing disclosure/configuration. -
Never make an external LLM necessary for upload, search, PYQ analytics
or planning.

### 6.6 Model and algorithm selection

Do not choose models solely because they are popular. Benchmark
candidate approaches against a small labelled dataset.

Potential starting approaches: - Keyword search: PostgreSQL full-text
search. - Semantic retrieval: a compact sentence-embedding model with a
local or hosted inference option. - Similarity: cosine similarity plus
lexical features and threshold calibration. - Clustering:
hierarchical/agglomerative clustering or another method selected after
evaluation. - Classification: rules/keyword baselines first, then a
compact classifier if needed. - Analytics: deterministic SQL/Python
calculations. - Planning: constraint-based scheduling before
reinforcement learning or complex optimisation.

Keep model loading and inference out of the Vercel frontend runtime when
they exceed its practical constraints.

------------------------------------------------------------------------

## 7. Data model --- initial entities

Claude Code must refine this schema after choosing the backend, but
preserve the concepts and relationships.

  -----------------------------------------------------------------------
  Entity                              Purpose / key fields
  ----------------------------------- -----------------------------------
  User                                Authentication identity

  Workspace                           Owner, name, preferences

  AcademicPeriod                      Workspace, year, semester, dates

  Subject                             Workspace/period, name, code,
                                      description

  Unit                                Subject, title, order, source

  Topic                               Unit/subject, title, description,
                                      parent topic

  Resource                            Owner/workspace, type, title,
                                      storage key, status, metadata

  ResourceChunk                       Resource, extracted text,
                                      page/location, embedding reference

  ResourceTopic                       Resource/topic mapping and
                                      origin/confidence

  SyllabusDocument                    Resource and parsing/review status

  PYQPaper                            Subject, year/session, paper
                                      resource, metadata

  PYQQuestion                         Paper, number, text, marks, page,
                                      section, extraction confidence

  QuestionTopic                       Question/topic mapping and review
                                      status

  QuestionSimilarity                  Question pair/group, score, method,
                                      review status

  KnowledgeEdge                       Source node, relation, target node,
                                      provenance/confidence

  TopicEstimate                       Topic, estimated duration/range,
                                      basis, user override

  StudyPlan                           Workspace, subject, exam date,
                                      available time, status

  StudyTask                           Plan, topic, scheduled date,
                                      duration, status

  StudySession                        Topic/task, actual duration, notes

  UserPreference                      User/workspace settings
  -----------------------------------------------------------------------

All user-owned records must have an explicit ownership path and
appropriate database/API access policies. Add indexes and unique
constraints based on actual query patterns.

------------------------------------------------------------------------

## 8. API and module boundaries

Define clear service boundaries even if the application ships as a
modular monolith.

Suggested domains: - `auth` - `workspaces` - `subjects` - `resources` -
`document_processing` - `syllabus` - `topics` - `search` - `pyq` -
`exam_analytics` - `knowledge` - `study_estimation` - `study_plans` -
`assistant` (optional)

Use typed request/response schemas, consistent error formats, input
validation and pagination. Avoid exposing database internals directly to
the frontend.

Document important API contracts. Keep business logic out of UI
components and route handlers.

------------------------------------------------------------------------

## 9. Code quality and engineering standards

**The project must not become a pile of generated code.** Claude Code
should work like a careful senior engineer: inspect existing code,
understand the architecture, make the smallest coherent change, test it
and document it.

### 9.1 General rules

-   TypeScript strict mode; avoid `any`. If unavoidable, isolate it and
    explain why.
-   Python type hints for public functions and service boundaries.
-   Small, cohesive modules with clear responsibilities.
-   Reuse shared components and utilities; do not duplicate logic.
-   Avoid giant components, giant service files and circular
    dependencies.
-   Keep business logic separate from UI, persistence and external
    providers.
-   Use dependency injection or explicit interfaces where it improves
    testability.
-   Validate untrusted input at system boundaries.
-   Handle errors deliberately; never swallow exceptions silently.
-   Use structured logging without secrets or private document contents.
-   Use descriptive names and consistent formatting.
-   Add comments for non-obvious reasoning, not to narrate obvious code.
-   Avoid premature abstractions, speculative features and unnecessary
    design patterns.
-   Avoid unnecessary dependencies; justify each significant dependency.
-   Do not create mock data that can be mistaken for production data.
-   Do not leave dead code, unused imports, TODO piles or placeholder
    controls.
-   Do not rewrite unrelated files during a focused task.
-   Never claim a feature is complete without implementation and
    verification.

### 9.2 Frontend quality

-   Prefer server components by default; use client components only for
    genuine interactivity.
-   Keep components focused and reasonably small.
-   Extract repeated patterns into shared components only when reuse is
    real.
-   Keep forms schema-validated.
-   Handle loading, empty, error and success states.
-   Avoid layout shifts and unbounded lists.
-   Use accessible semantic HTML.
-   Keep data fetching and mutation logic out of presentation-only
    components.
-   Avoid excessive global state; use local state or server state
    appropriately.
-   Ensure responsive behaviour at common breakpoints.
-   Test critical flows, not just component snapshots.

### 9.3 Backend quality

-   Use service/repository boundaries where they clarify
    responsibilities.
-   Keep route/controller functions thin.
-   Validate file uploads, MIME type, extension, size and ownership.
-   Use safe file names and non-public storage paths.
-   Add timeouts, retries and idempotency where processing jobs require
    them.
-   Make document processing resumable and status-driven.
-   Prevent duplicate processing where practical.
-   Use migrations; do not rely on manual production schema edits.
-   Add rate limits to sensitive or expensive endpoints.

### 9.4 Testing requirements

-   Unit tests for business logic and scoring.
-   Integration tests for database and API boundaries.
-   Tests for ownership/permission isolation.
-   Tests for file validation and processing failure paths.
-   Tests for extraction and question parsing using representative
    fixtures.
-   Evaluation tests for search ranking and question similarity.
-   End-to-end tests for sign-up/onboarding, upload, search, PYQ
    analysis and study planning.
-   Run lint, type-check, tests and production build before marking work
    complete.

### 9.5 Definition of done

A task is complete only when: 1. The requested behaviour is implemented.
2. UI states and errors are handled. 3. Validation and access control
are present where relevant. 4. Tests are added or the reason they are
not applicable is documented. 5. Lint/type-check/tests/build pass for
the affected project. 6. No secrets or private data are committed. 7.
Documentation is updated when architecture, setup or behaviour changes.
8. The actual result is summarised accurately.

------------------------------------------------------------------------

## 10. Claude Code workflow and useful skills

Claude Code is the development tool, not part of the product identity.

### 10.1 Before using skills

-   Inspect available Claude Code skills and project instructions.
-   Use only skills that are installed, trusted and relevant.
-   Read each skill's instructions before invoking it.
-   Do not install random skill packs or execute unreviewed scripts.
-   If a requested skill is unavailable, follow the standards in this
    document instead.
-   Keep project-specific rules in this file and concise local
    instructions in `CLAUDE.md` if useful. Do not duplicate this entire
    specification in several places.

### 10.2 Useful skill categories to use

Look for maintained skills or equivalent workflows for: - Frontend
design and high-quality UI implementation. - Next.js and React best
practices. - Accessibility and responsive design review. - Clean code
and refactoring. - Test-driven development. - Systematic debugging. -
Code review and security review. - Database schema and migration
review. - Vercel deployment and production readiness. - Documentation
and API contract generation.

Potential skill names/repositories may change. Verify the source,
maintainer, permissions and instructions before installing. Do not
assume a skill exists or blindly install one based on its name.

### 10.3 Working loop

For every meaningful feature: 1. Inspect the repository and current
implementation. 2. Read this specification and relevant architecture
decisions. 3. State the intended change and acceptance criteria. 4.
Identify affected modules and data contracts. 5. Implement the smallest
coherent vertical slice. 6. Add/update tests. 7. Run lint, type-check,
relevant tests and build. 8. Review the diff for duplication,
complexity, security and regressions. 9. Update documentation. 10.
Report what changed, what was tested and what remains.

Do not generate the entire application in one enormous pass. Work
incrementally and keep the repository runnable.

------------------------------------------------------------------------

## 11. GitHub repository and identity rules

### 11.1 Repository creation

Create a **new public GitHub repository named `rewind`** if it does not
already exist in the authenticated owner/account.

Before creating it: - Check `gh auth status`. - Check whether the
repository already exists. - Confirm the GitHub account/organisation and
local Git identity. - Do not create a duplicate or push to an unrelated
repository. - If authentication or identity is missing/ambiguous, stop
and ask the owner for the required action.

Initial repository should include: - `README.md` - `PROJECT.md` (this
specification) - `LICENSE` (ask owner to choose a licence before adding
one; do not invent their choice) - `.gitignore` - `.env.example` -
`CONTRIBUTING.md` - `docs/` - Application source and tests as
implementation begins.

### 11.2 No AI attribution in GitHub identity

-   Do not add `Co-authored-by` trailers, "Generated with ..." lines,
    bot attribution or similar AI attribution to commits, pull requests
    or release notes.
-   Keep AI tool names out of the product name, UI and README branding.
-   Do not configure Claude as a Git author or committer.
-   Do not falsify or impersonate a human identity. Use the project
    owner's already configured Git author identity.
-   Before committing, inspect `git config user.name` and
    `git config user.email`. If missing or incorrect, ask the owner to
    configure them; do not invent an identity.
-   Do not rewrite existing commit history to conceal authorship.
-   Keep tool-specific local configuration out of the public repository
    if it is personal or contains secrets.
-   Never commit access tokens, API keys, private keys, `.env` files,
    credentials, personal documents or uploaded student resources.

### 11.3 Commit conventions

Use concise, meaningful conventional commit messages, for example: -
`feat: add academic workspace setup` -
`feat: implement resource upload flow` -
`fix: enforce resource ownership checks` -
`test: cover question similarity ranking` -
`docs: document deployment setup`

Commit only after relevant checks pass. Do not create empty or
misleading commits.

------------------------------------------------------------------------

## 12. Deployment and operations

### 12.1 Deployment objective

The project should be deployable by Claude Code with the owner's
authenticated accounts and explicit approval for external side effects
or paid services.

**Vercel is the required frontend deployment platform.** Other services
may be selected for database, storage, background processing or Python
workloads based on the architecture decision.

### 12.2 Deployment workflow

1.  Inspect available CLI tools and authentication status.
2.  Finalise and document the architecture.
3.  Prepare environment variable names and `.env.example`.
4.  Set up development and production services.
5.  Apply database migrations.
6.  Configure storage buckets and access policies.
7.  Run tests and production build.
8.  Connect the GitHub repository to Vercel or use the Vercel CLI.
9.  Configure environment variables through secure provider settings.
10. Deploy a preview.
11. Verify application routes, authentication, database connectivity and
    critical workflows.
12. Promote/deploy production only with owner approval.
13. Record deployment URL, service locations, required environment
    variables and rollback steps in `docs/deployment/`.

### 12.3 Deployment constraints

-   Do not commit secrets or print them in logs.
-   Do not use a paid service without explaining expected cost and
    receiving approval.
-   Do not claim deployment success until the URL is reachable and key
    checks pass.
-   Do not place long-running OCR or ML processing in a request handler
    that may time out.
-   Use background jobs or a separate worker where necessary.
-   Include health checks and useful error reporting for separately
    deployed services.
-   Provide a documented local development path even after cloud
    deployment.

### 12.4 Environment configuration

Create `.env.example` containing variable names and safe placeholders
only. Document: - What each variable does. - Which service provides
it. - Whether it is required for local development or production. -
Where to configure it securely.

Do not ask the owner to paste secrets into source files or chat when a
secure provider dashboard/CLI flow is available.

------------------------------------------------------------------------

## 13. Privacy, security and responsible use

-   Enforce per-user resource ownership in every query and mutation.
-   Use private object storage by default.
-   Validate uploads and protect against oversized or malformed files.
-   Use secure authentication and session handling.
-   Apply least-privilege access to service credentials.
-   Protect against injection, XSS, CSRF where applicable, SSRF and
    insecure direct object references.
-   Do not expose internal storage paths or service secrets.
-   Avoid logging extracted document text or sensitive user content.
-   Provide resource deletion and define retention/deletion behaviour
    for derived chunks, embeddings and indexes.
-   Clearly disclose optional third-party AI processing.
-   Keep generated practice content labelled as generated.
-   Never claim historical question patterns guarantee future exam
    questions.
-   Do not infer teacher intentions or publish unverified
    teacher-related claims.

------------------------------------------------------------------------

## 14. Evaluation and acceptance criteria

Create a small, manually reviewed evaluation dataset before trusting the
intelligence features.

  -----------------------------------------------------------------------
  Capability                          Initial evaluation
  ----------------------------------- -----------------------------------
  Text extraction                     Character/field accuracy on
                                      representative PDFs

  OCR                                 Word/field accuracy on selected
                                      scanned pages

  Syllabus parsing                    Precision/recall of unit and topic
                                      extraction

  Semantic search                     Precision@5 and Recall@5

  Question similarity                 Precision, recall and F1 on
                                      labelled pairs

  Topic mapping                       Accuracy and human correction rate

  PYQ analytics                       Exact agreement with manually
                                      verified counts/marks

  Source citations                    Percentage of claims linked to
                                      correct source locations

  Time estimation                     Difference between estimate and
                                      actual study time

  Study planning                      Feasibility, schedule conflicts and
                                      completion rate

  Product UX                          Task success, error rate and user
                                      feedback
  -----------------------------------------------------------------------

Do not claim model accuracy without a defined test set, evaluation
procedure and reported sample size.

### MVP acceptance checklist

The first useful MVP should allow one student to: - Create an account
and private workspace. - Create a semester and subject. - Upload a
syllabus, notes and digital PYQ PDFs. - Review extracted syllabus topics
and questions. - Search uploaded resources by keyword and semantic
meaning (with keyword fallback). - Open a topic and see connected
resources. - View PYQ frequency/marks analytics with links to source
questions. - Create a basic study plan using exam date and available
study hours. - Track topic progress. - Use core workflows without a paid
LLM API. - Access the deployed frontend on Vercel.

Only expand beyond this once the end-to-end workflow is reliable.

------------------------------------------------------------------------

## 15. Proposed repository layout

Adapt this after the backend architecture decision. Do not create empty
folders for speculative features.

``` text
rewind/
├── apps/
│   └── web/                  # Next.js application
├── services/
│   └── processing/           # Optional Python processing service
├── packages/
│   └── shared/               # Shared schemas/types if justified
├── docs/
│   ├── architecture/
│   │   └── decisions/
│   ├── product/
│   ├── api/
│   ├── data/
│   ├── testing/
│   └── deployment/
├── scripts/
├── tests/
├── .github/
│   └── workflows/
├── .env.example
├── .gitignore
├── CONTRIBUTING.md
├── PROJECT.md
└── README.md
```

Use a monorepo only if the selected architecture genuinely needs
multiple applications/services. A simpler single-app repository is
acceptable.

**Decided (ADR 0001):** single Next.js app at the repository root
(`src/`), SQL migrations in `supabase/migrations/`, docs in `docs/`. No
`apps/`, `services/` or `packages/` folders.

------------------------------------------------------------------------

## 16. Initial implementation milestones

Implement in vertical slices. Keep the application runnable at each
milestone.

### Milestone 0 --- Repository and architecture

-   Check GitHub authentication and Git identity.
-   Create or verify public repository `rewind`.
-   Add this `PROJECT.md`.
-   Inspect current stable toolchain versions.
-   Compare backend options and record an architecture decision.
-   Establish linting, formatting, type-checking and tests.
-   Create README, environment example and local setup instructions.
-   Create a minimal deployable Next.js shell and verify a Vercel
    preview.

**Exit condition:** clean repository, documented architecture, app
builds and a preview deployment works.

### Milestone 1 --- Workspace foundation

-   Authentication.
-   Private workspace.
-   Academic periods and subjects.
-   Navigation and design system.
-   Empty/loading/error states.

**Exit condition:** user can sign in and create a subject.

### Milestone 2 --- Resource library

-   Private file storage.
-   Upload and metadata.
-   PDF text extraction.
-   Processing statuses.
-   Resource listing, preview and deletion.

**Exit condition:** user can upload and retrieve their own resources
securely.

### Milestone 3 --- Syllabus and academic memory

-   Syllabus structure and review.
-   Topic/resource mapping.
-   Keyword search.
-   Semantic indexing and retrieval.
-   Search result snippets and source links.

**Exit condition:** user can find relevant uploaded material and
navigate to its source.

### Milestone 4 --- PYQ intelligence

-   PYQ paper metadata.
-   Question extraction and review.
-   Similarity suggestions.
-   Topic mapping.
-   Frequency and marks analytics with traceability.

**Exit condition:** analytics match a manually verified sample.

### Milestone 5 --- Learning planner

-   Topic familiarity and progress.
-   Workload estimation.
-   Exam date and availability.
-   Feasible schedule generation.
-   Manual adjustment and progress tracking.

**Exit condition:** student can create, edit and track a realistic study
plan.

### Milestone 6 --- Integration and hardening

-   Unified dashboard.
-   Cross-module topic view.
-   Optional grounded assistant if configured.
-   Accessibility and responsive review.
-   Security review.
-   End-to-end tests.
-   Production deployment and rollback documentation.

**Exit condition:** MVP acceptance checklist passes.

------------------------------------------------------------------------

## 17. Instructions to Claude Code: first session

You are the implementation agent for Rewind. Follow this sequence.

### Step 1 --- Inspect, do not immediately code

-   Inspect the current working directory and available tools.
-   Check whether this directory is already a Git repository.
-   Check GitHub CLI authentication and configured Git author identity.
-   Check whether a `rewind` repository already exists under the
    authenticated account.
-   Check installed runtimes and package managers.
-   Read this complete `PROJECT.md`.
-   Do not overwrite unrelated files or an existing project.

### Step 2 --- Resolve architecture

-   Compare the backend options in Section 6.2.
-   Consider the requirement that the frontend deploy to Vercel and that
    document/ML processing may require a separate worker.
-   Recommend the simplest deployable option and explain
    cost/operational trade-offs.
-   Record the decision in `docs/architecture/decisions/`.
-   Do not introduce paid services without owner approval.

### Step 3 --- Create the public GitHub repository

-   If authenticated and the repository does not exist, create public
    repo `rewind`.
-   If it already exists, inspect it and use it only if it is clearly
    the intended project repository.
-   If the GitHub account/organisation or Git identity is ambiguous,
    stop and ask.
-   Add the initial project files and push using the owner's configured
    Git identity.
-   Follow every Git identity rule in Section 11.

### Step 4 --- Start implementation

-   Complete Milestone 0 first.
-   Establish the design system and application shell.
-   Build a small but polished, functional foundation.
-   Do not fill the dashboard with fake metrics or non-functional
    controls.
-   Do not implement every feature in one pass.
-   After Milestone 0, report the repository URL, architecture decision,
    local run instructions, checks completed and deployment preview URL
    if one was actually created.

### Step 5 --- Continue in controlled increments

For each milestone: - Present a concise plan. - Implement a vertical
slice. - Run relevant checks. - Review the diff. - Update
documentation. - Report completed and remaining work. - Ask for approval
before destructive operations, paid services, production deployment or
actions that affect existing user data.

### Hard constraints

-   Vercel deployment for the frontend.
-   Algorithm-first hybrid intelligence; optional LLM, never mandatory.
-   No secrets in Git.
-   No AI co-author or attribution lines in commits or pull requests.
-   Do not falsify Git authorship.
-   No fake functionality, unsupported claims or unverified metrics.
-   No unnecessary complexity or code generation without review.
-   Preserve a working build throughout development.

------------------------------------------------------------------------

## 18. Open decisions to document, not silently guess

The owner has intentionally delegated backend selection. Other details
may be decided during implementation, but document material decisions: -
Exact database/auth/storage provider. - Whether a separate Python
processing service is needed. - Embedding model and hosting strategy. -
OCR strategy and supported languages. - Maximum upload size and
supported file formats. - Whether optional LLM features are enabled and
which provider is configured. - Licence selection. - Domain name and
production deployment settings.

For each decision, record: - Context/problem. - Options considered. -
Decision. - Trade-offs. - Consequences and migration implications.

------------------------------------------------------------------------

## 19. Final product test

Rewind is succeeding when a student can move through this single
connected loop:

**Collect resources → Organise academic knowledge → Find what they need
→ Understand exam evidence → Decide what to study → Plan and track
learning → Rediscover relevant resources.**

Every module must strengthen this loop. If a proposed feature does not
improve it, defer it.

**Build Rewind as dependable academic infrastructure, not as a
collection of AI gimmicks.**
