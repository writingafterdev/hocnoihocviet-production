-- "Dùng thử cùng mình": the shorter run for people who bought the macro document (3 boxes, Chép mẫu, one paragraph, a feedback form, then a gift).
-- `trial` marks such a run; `feedbackDoneAt` is when they said they sent the form (it opens the gift). Only adds columns.
alter table "challenge_run" add column "trial" integer not null default 0;
alter table "challenge_run" add column "feedbackDoneAt" integer;
