-- Thử thách 4 ngày, 8 mạch ý: one run per student. The 8 statements and the sample essay are dealt at random when the student
-- joins (deck = JSON array of statement ids). A box counts as done when the student has a drill_attempt for it from startedAt on.
-- Adds a table only.
create table "challenge_run" (
  "userId" text primary key,
  "startedAt" integer not null,
  "deck" text not null,
  "sampleId" text not null,
  "copyDoneAt" integer,
  "paragraph" text,
  "paraDoneAt" integer,
  "threadsUrl" text,
  "threadsStatus" text,
  "threadsAt" integer,
  "reviewedAt" integer,
  "giftDays" integer,
  "giftOpenedAt" integer
);
create index "challenge_run_threads" on "challenge_run" ("threadsStatus", "threadsAt");
