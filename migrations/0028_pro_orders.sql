-- Pro bought by bank transfer: one row per order. status: 'pending' → 'paid' (set once, by the payment webhook).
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
