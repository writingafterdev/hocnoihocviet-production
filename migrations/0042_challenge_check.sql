-- One row per Kiểm tra on a box of the Thử thách (no text of the student's, only how it went), to see where students get stuck. Only adds a table.
create table if not exists challenge_check (
  id integer primary key autoincrement,
  userId text not null,
  at integer not null,
  box text not null,
  first integer not null default 0,
  ms integer not null,
  notes integer not null default 0,
  types text not null default '',
  passed integer not null default 0,
  error text
);
create index if not exists challenge_check_at on challenge_check (at);
