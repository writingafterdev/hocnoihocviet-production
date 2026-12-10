-- First-run onboarding (avatar, name, target band, what the student finds hard) and the tour that follows it.
-- A row exists once the student has started: `doneAt` is when they finished the questions, `tourAt` when the tour was closed.
create table if not exists onboarding (
  userId text primary key references "user"(id) on delete cascade,
  hard text,
  doneAt integer,
  tourAt integer
);
