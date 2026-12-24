-- What a student sends to be checked, kept as sent: every mạch ý at "Kiểm tra" (passed or not) and every paragraph sent for comments, with
-- what the AI answered. Read by the owner in Quản trị → Học viên. Essays stay in "attempt".
create table if not exists "submission" (
  "id" integer primary key autoincrement,
  "userId" text not null references "user" ("id") on delete cascade,
  "at" integer not null,
  "kind" text not null,
  "ref" text not null,
  "data" text not null
);
create index if not exists "submission_user" on "submission" ("userId", "at");
