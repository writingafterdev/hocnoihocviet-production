-- Trò chiện: a message can answer another one (the id of that message). Adds a column only.
alter table "chat_message" add column "replyTo" text;
