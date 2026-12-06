-- The moment a student agreed to the Terms and the Privacy Policy (Luật Bảo vệ dữ liệu cá nhân asks for proof of consent).
-- One row per student; `version` is the policy date they agreed to.
create table "consent" (
  "userId" text primary key references "user"("id") on delete cascade,
  "version" text not null,
  "acceptedAt" integer not null
);
