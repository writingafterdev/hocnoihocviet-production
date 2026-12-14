-- Thử thách: how many first Kiểm tra of the student's eight boxes were let through without taking a free-plan use (capped, so the exemption can't be farmed).
alter table "challenge_run" add column "freeChecks" integer not null default 0;
