-- Which badge a Pro student shows next to their name on the profile: 'verified' (the blue tick) or null for the PRO label. Adds a column only.
alter table "profile_look" add column "badge" text;
