-- "Tổng hợp những thứ cần nhớ" (on the congrats card) can be saved to the profile: one summary per essay (id = prompt + when
-- the essay's first grading was made), so saving twice only refreshes it.
create table if not exists recap_saved (
  userId text not null references "user"(id) on delete cascade,
  id text not null,
  promptId text not null,
  prompt text not null,
  things text not null,
  at integer not null,
  primary key (userId, id)
);
create index if not exists recap_saved_at on recap_saved (userId, at);
