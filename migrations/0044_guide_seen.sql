-- First-time guides (src/features/guide): which ones a student has already been shown, so each shows by itself once per account.
create table if not exists "guide_seen" (
  "userId" text not null references "user" ("id") on delete cascade,
  "id" text not null,
  "at" integer not null,
  primary key ("userId", "id")
);
