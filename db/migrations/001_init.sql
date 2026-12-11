-- Growtern To-Be schema (ADD §5, §8.2, §10.1).
-- One central PostgreSQL database. Runs unchanged on PostgreSQL 17+ and on PGlite.
-- All timestamps are UTC (timestamptz); Asia/Manila is used only for display.

-- ── Identity and access ───────────────────────────────────────────────────

CREATE TABLE accounts (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email                  TEXT NOT NULL UNIQUE CHECK (email = lower(email) AND length(email) <= 200),
  password_hash          TEXT,                       -- NULL for migrated accounts until they are claimed
  full_name              TEXT CHECK (length(full_name) <= 80),
  role                   TEXT NOT NULL DEFAULT 'learner'
                         CHECK (role IN ('learner', 'expert', 'reviewer', 'admin')),
  user_type              TEXT NOT NULL DEFAULT 'student'
                         CHECK (user_type IN ('student', 'graduate', 'employee', 'freelancer', 'job_seeker')),
  school_or_company      TEXT CHECK (length(school_or_company) <= 120),
  city                   TEXT CHECK (length(city) <= 120),
  email_verified_at      TIMESTAMPTZ,
  privacy_notice_version TEXT,
  privacy_consent_at     TIMESTAMPTZ,
  legacy_unclaimed       BOOLEAN NOT NULL DEFAULT false, -- imported from the prototype JSON; owner must re-verify
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash  TEXT NOT NULL UNIQUE,                  -- SHA-256 of the cookie token; the raw token is never stored
  account_id  UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  expires_at  TIMESTAMPTZ NOT NULL,
  revoked_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX sessions_account_idx ON sessions (account_id);

CREATE TABLE email_verification_tokens (
  token_hash  TEXT PRIMARY KEY,
  account_id  UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  expires_at  TIMESTAMPTZ NOT NULL,
  used_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── Assessment content (versioned, immutable once published) ──────────────

CREATE TABLE pathways (
  id    TEXT PRIMARY KEY,
  name  TEXT NOT NULL
);

CREATE TABLE competencies (
  id          TEXT PRIMARY KEY,
  pathway_id  TEXT NOT NULL REFERENCES pathways(id),
  name        TEXT NOT NULL
);

CREATE TABLE assessment_versions (
  id            SERIAL PRIMARY KEY,
  pathway_id    TEXT NOT NULL REFERENCES pathways(id),
  version       INTEGER NOT NULL CHECK (version > 0),
  status        TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'retired')),
  content_hash  TEXT NOT NULL,
  question_count INTEGER NOT NULL CHECK (question_count = 50),
  created_by    UUID REFERENCES accounts(id),
  approved_by   UUID REFERENCES accounts(id),
  published_at  TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (pathway_id, version)
);
CREATE UNIQUE INDEX assessment_versions_one_published ON assessment_versions (pathway_id) WHERE status = 'published';

CREATE TABLE assessment_questions (
  assessment_version_id INTEGER NOT NULL REFERENCES assessment_versions(id),
  question_id    TEXT NOT NULL,
  position       INTEGER NOT NULL,
  competency_id  TEXT NOT NULL REFERENCES competencies(id),
  difficulty     INTEGER NOT NULL CHECK (difficulty BETWEEN 1 AND 3),
  prompt         TEXT NOT NULL,
  options        JSONB NOT NULL,
  answer_index   INTEGER NOT NULL CHECK (answer_index >= 0),
  PRIMARY KEY (assessment_version_id, question_id)
);

CREATE TABLE scoring_models (
  id                 SERIAL PRIMARY KEY,
  pathway_id         TEXT NOT NULL REFERENCES pathways(id),
  version            INTEGER NOT NULL CHECK (version > 0),
  status             TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'retired')),
  algorithm_version  TEXT NOT NULL,
  model              JSONB NOT NULL,                 -- matrices, weights, CR per matrix, career weights
  max_consistency_ratio NUMERIC(6,4) NOT NULL,
  created_by         UUID REFERENCES accounts(id),
  approved_by        UUID REFERENCES accounts(id),
  published_at       TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (pathway_id, version),
  -- ADD §4.6 / ADR-09: a model can only be published when every matrix has CR < 0.10.
  CHECK (status <> 'published' OR max_consistency_ratio < 0.10)
);
CREATE UNIQUE INDEX scoring_models_one_published ON scoring_models (pathway_id) WHERE status = 'published';

-- Published content cannot be edited in place (ADD §5.2, §7.7 model integrity).
CREATE FUNCTION forbid_published_change() RETURNS trigger AS $$
BEGIN
  IF OLD.status IN ('published', 'retired') THEN
    IF TG_OP = 'DELETE' THEN
      RAISE EXCEPTION 'published versions cannot be deleted';
    END IF;
    IF NEW.status = 'retired' AND OLD.status = 'published'
       AND (to_jsonb(NEW) - 'status') = (to_jsonb(OLD) - 'status') THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'published versions are immutable';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER scoring_models_immutable BEFORE UPDATE OR DELETE ON scoring_models
  FOR EACH ROW EXECUTE FUNCTION forbid_published_change();
CREATE TRIGGER assessment_versions_immutable BEFORE UPDATE OR DELETE ON assessment_versions
  FOR EACH ROW EXECUTE FUNCTION forbid_published_change();

CREATE FUNCTION forbid_question_change() RETURNS trigger AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM assessment_versions v
             WHERE v.id = OLD.assessment_version_id AND v.status <> 'draft') THEN
    RAISE EXCEPTION 'questions of a published version are immutable';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER assessment_questions_immutable BEFORE UPDATE OR DELETE ON assessment_questions
  FOR EACH ROW EXECUTE FUNCTION forbid_question_change();

-- ── Learner assessment ────────────────────────────────────────────────────

CREATE TABLE assessment_attempts (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id        UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  state             TEXT NOT NULL DEFAULT 'draft' CHECK (state IN ('draft', 'submitted')),
  revision          INTEGER NOT NULL DEFAULT 0 CHECK (revision >= 0),
  pathway_key       TEXT NOT NULL,                   -- sorted, comma-joined pathway ids
  flagged           JSONB NOT NULL DEFAULT '[]',
  started_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  submitted_at      TIMESTAMPTZ,
  duration_seconds  INTEGER CHECK (duration_seconds >= 0),
  overall_score     NUMERIC(5,1) CHECK (overall_score BETWEEN 0 AND 100),
  career_id         TEXT,
  career_title      TEXT,
  result            JSONB,
  legacy            BOOLEAN NOT NULL DEFAULT false,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((state = 'submitted') = (result IS NOT NULL AND submitted_at IS NOT NULL))
);
CREATE INDEX attempts_account_submitted_idx ON assessment_attempts (account_id, submitted_at DESC);
-- At most one open draft per learner and pathway selection.
CREATE UNIQUE INDEX attempts_one_draft_idx ON assessment_attempts (account_id, pathway_key) WHERE state = 'draft';

CREATE TABLE attempt_pathways (
  attempt_id             UUID NOT NULL REFERENCES assessment_attempts(id) ON DELETE CASCADE,
  pathway_id             TEXT NOT NULL REFERENCES pathways(id),
  assessment_version_id  INTEGER NOT NULL REFERENCES assessment_versions(id),
  scoring_model_id       INTEGER NOT NULL REFERENCES scoring_models(id),
  PRIMARY KEY (attempt_id, pathway_id),
  UNIQUE (attempt_id, assessment_version_id)
);

CREATE TABLE attempt_answers (
  attempt_id             UUID NOT NULL,
  assessment_version_id  INTEGER NOT NULL,
  question_id            TEXT NOT NULL,
  selected_option        INTEGER NOT NULL CHECK (selected_option >= 0),
  PRIMARY KEY (attempt_id, question_id),
  FOREIGN KEY (attempt_id, assessment_version_id)
    REFERENCES attempt_pathways (attempt_id, assessment_version_id) ON DELETE CASCADE,
  FOREIGN KEY (assessment_version_id, question_id)
    REFERENCES assessment_questions (assessment_version_id, question_id)
);

CREATE TABLE idempotency_keys (
  account_id     UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  operation      TEXT NOT NULL,
  key            TEXT NOT NULL CHECK (length(key) BETWEEN 1 AND 128),
  request_hash   TEXT NOT NULL,
  status_code    INTEGER NOT NULL,
  response       JSONB NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, operation, key)
);

-- ── Guidance: experts, consultations, sharing, resources ──────────────────

CREATE TABLE experts (
  id               TEXT PRIMARY KEY,
  account_id       UUID UNIQUE REFERENCES accounts(id) ON DELETE SET NULL,
  pathway_id       TEXT NOT NULL REFERENCES pathways(id),
  name             TEXT NOT NULL,
  title            TEXT NOT NULL,
  location         TEXT NOT NULL,
  years_experience INTEGER NOT NULL,
  specialties      JSONB NOT NULL,
  credentials      JSONB NOT NULL,
  bio              TEXT NOT NULL,
  languages        JSONB NOT NULL,
  session_modes    JSONB NOT NULL,
  active           BOOLEAN NOT NULL DEFAULT true,
  verified_at      TIMESTAMPTZ,
  verified_by      UUID REFERENCES accounts(id),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE expert_requests (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id      UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  expert_id       TEXT NOT NULL REFERENCES experts(id),
  pathway_id      TEXT NOT NULL REFERENCES pathways(id),
  attempt_id      UUID REFERENCES assessment_attempts(id) ON DELETE SET NULL,
  preferred_mode  TEXT NOT NULL CHECK (preferred_mode IN ('Online', 'In-person')),
  message         TEXT NOT NULL CHECK (length(message) BETWEEN 10 AND 2000),
  state           TEXT NOT NULL DEFAULT 'pending'
                  CHECK (state IN ('pending', 'accepted', 'declined', 'completed', 'cancelled')),
  revision        INTEGER NOT NULL DEFAULT 1,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX expert_requests_expert_idx ON expert_requests (expert_id, state, created_at);
CREATE INDEX expert_requests_learner_idx ON expert_requests (learner_id, created_at DESC);

CREATE TABLE expert_request_transitions (
  id          BIGSERIAL PRIMARY KEY,
  request_id  UUID NOT NULL REFERENCES expert_requests(id) ON DELETE CASCADE,
  from_state  TEXT,
  to_state    TEXT NOT NULL,
  actor_id    UUID REFERENCES accounts(id) ON DELETE SET NULL,
  note        TEXT,
  at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE result_shares (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id   UUID NOT NULL REFERENCES assessment_attempts(id) ON DELETE CASCADE,
  learner_id   UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  expert_id    TEXT NOT NULL REFERENCES experts(id),
  request_id   UUID REFERENCES expert_requests(id) ON DELETE SET NULL,
  granted_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at   TIMESTAMPTZ
);
CREATE INDEX result_shares_attempt_idx ON result_shares (attempt_id, expert_id);

CREATE TABLE learning_resources (
  id           TEXT PRIMARY KEY,
  title        TEXT NOT NULL,
  provider     TEXT NOT NULL,
  url          TEXT NOT NULL CHECK (url LIKE 'https://%'),
  category     TEXT NOT NULL,
  is_free      BOOLEAN NOT NULL,
  status       TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'retired')),
  reviewed_at  TIMESTAMPTZ,
  reviewed_by  UUID REFERENCES accounts(id)
);

CREATE TABLE resource_competencies (
  resource_id    TEXT NOT NULL REFERENCES learning_resources(id) ON DELETE CASCADE,
  competency_id  TEXT NOT NULL REFERENCES competencies(id),
  PRIMARY KEY (resource_id, competency_id)
);
CREATE INDEX resource_competencies_competency_idx ON resource_competencies (competency_id);

-- ── Messaging: transactional outbox, receipts, notification jobs ──────────

CREATE TABLE outbox_events (
  event_id           UUID PRIMARY KEY,
  channel            TEXT NOT NULL,                  -- e.g. assessment.completed.v1
  event_type         TEXT NOT NULL,
  schema_version     INTEGER NOT NULL CHECK (schema_version > 0),
  aggregate_type     TEXT NOT NULL,
  aggregate_id       UUID NOT NULL,
  aggregate_version  INTEGER NOT NULL CHECK (aggregate_version >= 1),
  correlation_id     UUID NOT NULL,
  occurred_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  data               JSONB NOT NULL
);
CREATE INDEX outbox_events_occurred_idx ON outbox_events (occurred_at);

CREATE TABLE consumer_receipts (
  consumer      TEXT NOT NULL,
  event_id      UUID NOT NULL REFERENCES outbox_events(event_id),
  processed_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (consumer, event_id)
);

CREATE TABLE notification_jobs (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id              UUID REFERENCES outbox_events(event_id),
  template              TEXT NOT NULL,
  recipient_account_id  UUID REFERENCES accounts(id) ON DELETE CASCADE,
  recipient_expert_id   TEXT REFERENCES experts(id),
  subject_id            UUID,                         -- attempt / request id the message is about
  state                 TEXT NOT NULL DEFAULT 'pending'
                        CHECK (state IN ('pending', 'processing', 'retry_wait', 'accepted', 'review')),
  attempts              INTEGER NOT NULL DEFAULT 0,
  next_attempt_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  lease_until           TIMESTAMPTZ,
  provider_message_id   TEXT,
  last_error            TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (recipient_account_id IS NOT NULL OR recipient_expert_id IS NOT NULL)
);
CREATE UNIQUE INDEX notification_jobs_dedupe ON notification_jobs
  (event_id, template, COALESCE(recipient_account_id::text, recipient_expert_id)) WHERE event_id IS NOT NULL;
CREATE INDEX notification_jobs_due_idx ON notification_jobs (state, next_attempt_at);

-- Local email provider sink (EMAIL_PROVIDER=local). Stands in for an external vendor.
CREATE TABLE local_mailbox (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key  TEXT NOT NULL UNIQUE,
  to_address       TEXT NOT NULL,
  subject          TEXT NOT NULL,
  html             TEXT NOT NULL,
  received_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── Governance: audit, migration ──────────────────────────────────────────

CREATE TABLE access_audit (
  id             BIGSERIAL PRIMARY KEY,
  actor_id       UUID,
  action         TEXT NOT NULL,
  resource_type  TEXT NOT NULL,
  resource_id    TEXT,
  decision       TEXT NOT NULL CHECK (decision IN ('allow', 'deny')),
  reason         TEXT,
  at             TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX access_audit_at_idx ON access_audit (at DESC);

CREATE TABLE legacy_key_map (
  legacy_type  TEXT NOT NULL,
  legacy_id    TEXT NOT NULL,
  new_id       TEXT NOT NULL,
  batch_id     UUID NOT NULL,
  PRIMARY KEY (legacy_type, legacy_id)
);

CREATE TABLE migration_exceptions (
  id           BIGSERIAL PRIMARY KEY,
  batch_id     UUID NOT NULL,
  legacy_type  TEXT NOT NULL,
  legacy_id    TEXT,
  reason       TEXT NOT NULL,
  payload      JSONB NOT NULL,
  resolved_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
