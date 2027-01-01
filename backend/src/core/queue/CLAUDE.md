# CLAUDE.md — background jobs & queues

Two distinct systems, both wired through the module lifecycle:

**Async work queues** (`src/core/queue/`) — for deferred/retried unit-of-work jobs
(e.g. sending mail, processing file uploads).

- `Queue` is the abstract base (job context, logging, metrics); `DatabaseQueue` runs
  on the Prisma `Job` model. Integration tests swap in a `TestQueue` that runs each
  job on `.add()` (`tests/integration/mocks/mockQueue.ts`).
- Inject `QueueManager` and call `queueManager.create<Payload, Result>('name', options)`
  in a service constructor, then `.process(handler)` to consume and `.add(name, payload, opts)`
  to enqueue. `QueueManager` keeps every queue as a singleton and closes them on shutdown.
- Jobs are delivered **at least once**: one runs again if its worker crashes before
  the outcome is saved, so write handlers to tolerate it. A crash counts as an attempt.
- `.add()` inside `ormTransaction()` joins the transaction:
  the job exists only once it commits.
- Admin queue inspection/retry lives in `src/app/queue/` (`/admin/queues` routes).

**Recurring scheduler** (`src/core/scheduler/JobScheduler.ts`) — for cron-style
recurring tasks (e.g. token cleanup, pruning old job records).

- Wraps `croner`. Modules register jobs in the `registerJobs(scheduler)` hook:
  `scheduler.schedule('job-name', '0 3 * * *', () => resolve(Service).method())`.
- Registration is idempotent (duplicate names ignored); the scheduler owns job
  lifecycle logging and is stopped deterministically on shutdown.
- Every instance schedules every job, but each tick runs on one: the first to
  insert its `scheduled_job_runs` row (`RunClaims` → `DatabaseRunClaims`). Patterns
  have minute resolution — a seconds field would break the tick key.

Both run their handlers inside a job context (`core/context/jobContext.ts`,
AsyncLocalStorage). The logger stamps it on every entry as `job`, including
entries from shared code the job calls. Don't repeat queue/job ids in log messages.
