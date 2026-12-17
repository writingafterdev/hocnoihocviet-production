-- What buyers write in the feedback step of "Dùng thử cùng mình" (one answer per person; the admin reads them in the Thử thách tab).
create table if not exists "trial_feedback" (
  "userId" text primary key references "user"("id") on delete cascade,
  "rating" integer not null,
  "good" text not null default '',
  "stuck" text not null default '',
  "want" text not null default '',
  "createdAt" integer not null
);
