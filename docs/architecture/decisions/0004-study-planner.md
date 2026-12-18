# ADR 0004 — Study planner: transparent estimates and a greedy schedule

- **Status:** Accepted
- **Date:** 2026-12-19

## Context

Students need to know what to study each day so that every syllabus topic
is covered before its exam (PROJECT.md §3.11, §3.12). The budget is zero
(ADR 0001), so there is no solver service and no paid model. A student has
to be able to see why a topic is estimated at the time it is, and the plan
must never silently undo changes they made by hand.

## Decision

### Estimates (`src/lib/planner/estimate.ts`)

A topic's time is a sum of plain parts, each shown to the student:

- 45 min to learn a topic;
- plus 6 min per page of the student's own material that covers it
  (topic coverage from ADR 0003), at most 60 min;
- plus up to 30 min of practice, scaled by the topic's past-paper study
  priority, only once there is enough evidence (3+ papers);
- times 1.5 / 1 / 0.5 for "new to me" / "know some" / "confident".

It is shown as a range (±25%). The student's own number replaces it. Time
still needed is the estimate less time studied in done sessions; a done
topic needs none.

### Schedule (`src/lib/planner/schedule.ts`)

A pure, deterministic function from today's date, weekday capacity, days
off, exam dates, tasks and booked sessions to sessions and outcomes:

1. Booked sessions (done today or later, or moved by the student) use up
   their day and count towards their topic or revision.
2. Subjects are planned in exam order. Each holds back revision (20% of
   all its topics' time, 30–240 min) on the two days before the exam.
3. Topics are chosen most important first (priority, then syllabus order)
   until the free time before the exam is used.
4. Chosen topics are placed in syllabus order from today, in blocks of at
   most 90 min and at least 20 min.
5. Topics that don't fit are reported per subject, least asked first, and
   shown to the student with ways to fix it.

The plan is saved through `replace_planned_sessions`, which deletes only
future, automatically planned, not-moved sessions in one transaction. Done,
skipped and moved sessions are never overwritten.

The page recomputes the plan on every view and compares it with the saved
one. It suggests "Update plan" when they differ instead of rewriting the plan
behind the student's back. Changing exam dates or study time re-plans
straight away, as the student asked for that change.

### Dates

Plans are about calendar days, not instants. Dates are `YYYY-MM-DD`
strings. "Today" is computed in the student's time zone, which the browser
reports in a `tz` cookie (default `Asia/Kolkata`).

## Consequences

- The scheduler is greedy, not optimal. It is predictable, fast enough to
  run on every page view, and easy to explain. An earlier exam can take
  days a later one would have liked; the outcomes make that visible.
- Revision is based on all of a subject's topics, so finishing topics
  doesn't reshuffle the plan.
- No learning from actual study durations yet. Time studied is recorded per
  session, so it can be added later with a visible explanation (§3.11).
