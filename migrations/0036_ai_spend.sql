-- What each account's Muse (OpenRouter) calls cost per day, in dollars: the hidden money meter of Chấm bài and of Pro. Only adds a table.
create table if not exists ai_spend (
  userId text not null,
  day text not null,
  usd real not null default 0,
  primary key (userId, day)
);
