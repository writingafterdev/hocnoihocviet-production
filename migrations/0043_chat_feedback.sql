-- Trò chiện: an admin's reply to a buyer's feedback carries that feedback (a JSON copy of the three answers), shown above the message. Adds a column only.
alter table "chat_message" add column "feedback" text;
-- Replies already sent from the feedback list: an admin's message that opens the private chat of someone who had left feedback, since the day replying became possible (24/12/2026, Vietnam). Only fills the new column.
update "chat_message" set "feedback" = (select json_object('good', f."good", 'stuck', f."stuck", 'want', f."want") from "trial_feedback" f where f."userId" = "chat_message"."threadId")
where "channel" = 'dm' and "userId" != "threadId" and "replyTo" is null and "deletedAt" is null and "at" >= 1798045200000
  and exists (select 1 from "trial_feedback" f where f."userId" = "chat_message"."threadId" and f."createdAt" < "chat_message"."at")
  and not exists (select 1 from "chat_message" e where e."channel" = 'dm' and e."threadId" = "chat_message"."threadId" and e."at" < "chat_message"."at");
