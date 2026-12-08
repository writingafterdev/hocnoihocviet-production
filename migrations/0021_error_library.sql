-- Thư viện lỗi: the fixes a student saved from "Lần sau" under a Task 2 grading. One row per error type per grading
-- (id = grading + type), so saving twice changes nothing. n = how many comments of that type the grading had.
create table if not exists error_library (
  userId text not null references "user"(id) on delete cascade,
  id text not null,
  kind text not null,
  crit text not null,
  n integer not null,
  bad text not null,
  good text not null,
  at integer not null,
  primary key (userId, id)
);
create index if not exists error_library_at on error_library (userId, at);
