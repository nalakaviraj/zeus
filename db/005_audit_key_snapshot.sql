-- Audit events retain the key ID even after Better Auth removes an expired key.
-- 001 was already applied locally, so this correction is append-only.
alter table audit_events drop constraint audit_events_actor_key_id_fkey;
