-- How many AI calls inside Thử thách / Dùng thử were let through without counting against the allowance (capped per run, so it can't be farmed).
alter table "challenge_run" add column "aiUses" integer not null default 0;
