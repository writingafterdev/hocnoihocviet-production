-- Pro bought through PayOS: one row per payment link. status: 'pending' → 'paid' (set once, by the webhook or the check on return).
create table if not exists pro_order (
  orderCode integer primary key,
  userId text not null references "user"(id) on delete cascade,
  plan text not null,
  amount integer not null,
  status text not null default 'pending',
  createdAt integer not null,
  paidAt integer
);
create index if not exists pro_order_user on pro_order (userId);
