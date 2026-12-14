-- Trò chiện: the group chat and the private messages to the admin. Adds a table only.
-- channel 'group' = everyone; 'dm' = a student writing to the admin (threadId is that student's id, the admin's replies share it).
-- tag (set by the admin): 'idea' | 'bug' | 'thanks'. Ideas and bugs make a card on the admin board; status is its column.
create table if not exists "chat_message" (
  "id" text not null primary key,
  "channel" text not null,
  "threadId" text,
  "userId" text not null,
  "body" text not null,
  "at" integer not null,
  "tag" text,
  "status" text not null default 'new',
  "deletedAt" integer
);
create index if not exists "chat_message_channel_idx" on "chat_message" ("channel", "threadId", "at");
create index if not exists "chat_message_user_idx" on "chat_message" ("userId", "at");
create index if not exists "chat_message_tag_idx" on "chat_message" ("tag", "status");
