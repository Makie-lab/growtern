-- Least-privilege database roles (ADD §5.2 module permissions, §7.2, §8.4).
-- Applies only when the roles exist (created by db/docker/init-roles.sh in Docker Compose).
-- On PGlite, or a server without these roles, this migration does nothing.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'growtern_app') THEN
    GRANT USAGE ON SCHEMA public TO growtern_app;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO growtern_app;
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO growtern_app;
    -- The audit trail is append-only for the application.
    REVOKE UPDATE, DELETE ON access_audit FROM growtern_app;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO growtern_app;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO growtern_app;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'growtern_worker') THEN
    -- The notification worker sees delivery data and only the contact fields it needs.
    GRANT USAGE ON SCHEMA public TO growtern_worker;
    GRANT SELECT ON outbox_events TO growtern_worker;
    GRANT SELECT, INSERT ON consumer_receipts TO growtern_worker;
    GRANT SELECT, INSERT, UPDATE ON notification_jobs TO growtern_worker;
    GRANT INSERT ON email_verification_tokens TO growtern_worker;
    GRANT SELECT, INSERT ON local_mailbox TO growtern_worker;
    GRANT SELECT (id, email, full_name) ON accounts TO growtern_worker;
    GRANT SELECT (id, account_id, name) ON experts TO growtern_worker;
    GRANT SELECT (id, learner_id, expert_id) ON expert_requests TO growtern_worker;
    GRANT SELECT (id, account_id) ON assessment_attempts TO growtern_worker;
  END IF;
END
$$;
