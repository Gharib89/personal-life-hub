-- The AI switch and the AI Interaction log (BR-22).
-- AI is off until the User turns it on.

alter table public.preferences
  add column ai_enabled boolean not null default false;
