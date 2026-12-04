/*
  GrowTern study database: Microsoft SQL Server (local runs).
  Tested on SQL Server 2022 Express. Run by `npm run db:setup`, which also creates the
  database and the least-privilege login of the app. Safe to run again.

  Privacy design (Appendix D, "Who has access"):
  - accounts holds the account details (name, e-mail, password hash).
  - responses holds the answers and results, keyed by a random UUID, encrypted by the app
    (AES-256-GCM; the key is in .env, never in the database).
  - respondent_links is the only link between the two.
  The same tables exist for Supabase PostgreSQL in database/postgres/001_schema.sql.
*/
IF SCHEMA_ID(N'growtern') IS NULL EXEC(N'CREATE SCHEMA growtern');
GO

IF OBJECT_ID(N'growtern.schema_info', N'U') IS NULL
CREATE TABLE growtern.schema_info (
  version     INT          NOT NULL,
  applied_at  DATETIME2(3) NOT NULL,
  CONSTRAINT pk_schema_info PRIMARY KEY (version)
);
GO

IF OBJECT_ID(N'growtern.accounts', N'U') IS NULL
CREATE TABLE growtern.accounts (
  account_id     UNIQUEIDENTIFIER NOT NULL,
  email          NVARCHAR(254)    NOT NULL,
  full_name      NVARCHAR(100)    NOT NULL,
  password_hash  NVARCHAR(255)    NOT NULL,
  failed_logins  INT              NOT NULL CONSTRAINT df_accounts_failed_logins DEFAULT (0),
  locked_until   DATETIME2(3)     NULL,
  last_login_at  DATETIME2(3)     NULL,
  created_at     DATETIME2(3)     NOT NULL,
  updated_at     DATETIME2(3)     NOT NULL,
  CONSTRAINT pk_accounts PRIMARY KEY (account_id),
  CONSTRAINT uq_accounts_email UNIQUE (email),
  CONSTRAINT ck_accounts_email CHECK (email LIKE N'%_@_%._%'),
  CONSTRAINT ck_accounts_full_name CHECK (LEN(full_name) >= 1),
  CONSTRAINT ck_accounts_failed_logins CHECK (failed_logins >= 0)
);
GO

IF OBJECT_ID(N'growtern.sessions', N'U') IS NULL
CREATE TABLE growtern.sessions (
  token_hash  CHAR(64)         NOT NULL,
  account_id  UNIQUEIDENTIFIER NOT NULL,
  created_at  DATETIME2(3)     NOT NULL,
  expires_at  DATETIME2(3)     NOT NULL,
  CONSTRAINT pk_sessions PRIMARY KEY (token_hash),
  CONSTRAINT fk_sessions_account FOREIGN KEY (account_id) REFERENCES growtern.accounts (account_id) ON DELETE CASCADE,
  CONSTRAINT ck_sessions_expiry CHECK (expires_at > created_at)
);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'ix_sessions_account' AND object_id = OBJECT_ID(N'growtern.sessions'))
CREATE INDEX ix_sessions_account ON growtern.sessions (account_id);
GO

-- Part timestamps keep the numbering of the first Appendix D draft (renumbered in November 2026):
-- part1_saved_at = Part I (profile, saved with the account), part4_saved_at = Part II (grades),
-- part3_saved_at = Part III (self-ratings). part2_saved_at (the removed Challenges and Strategies) stays empty.
IF OBJECT_ID(N'growtern.responses', N'U') IS NULL
CREATE TABLE growtern.responses (
  respondent_id          UNIQUEIDENTIFIER NOT NULL,
  phase                  NVARCHAR(10)     NOT NULL,
  status                 NVARCHAR(12)     NOT NULL,
  consent_version        NVARCHAR(40)     NOT NULL,
  consented_at           DATETIME2(3)     NOT NULL,
  eligibility_confirmed  BIT              NOT NULL,
  participation_consent  BIT              NOT NULL,
  expert_review_consent  BIT              NOT NULL,
  part1_saved_at         DATETIME2(3)     NULL,
  part2_saved_at         DATETIME2(3)     NULL,
  part3_saved_at         DATETIME2(3)     NULL,
  part4_saved_at         DATETIME2(3)     NULL,
  submitted_at           DATETIME2(3)     NULL,
  results_viewed_at      DATETIME2(3)     NULL,
  usability_saved_at     DATETIME2(3)     NULL,
  model_version          NVARCHAR(80)     NULL,
  model_checksum         CHAR(64)         NULL,
  answers_enc            NVARCHAR(MAX)    NOT NULL,
  results_enc            NVARCHAR(MAX)    NULL,
  created_at             DATETIME2(3)     NOT NULL,
  updated_at             DATETIME2(3)     NOT NULL,
  CONSTRAINT pk_responses PRIMARY KEY (respondent_id),
  CONSTRAINT ck_responses_phase CHECK (phase IN (N'pilot', N'main')),
  CONSTRAINT ck_responses_status CHECK (status IN (N'in_progress', N'submitted', N'completed')),
  CONSTRAINT ck_responses_consent CHECK (eligibility_confirmed = 1 AND participation_consent = 1),
  CONSTRAINT ck_responses_submitted CHECK (
    status = N'in_progress'
    OR (submitted_at IS NOT NULL AND results_enc IS NOT NULL AND model_checksum IS NOT NULL AND model_version IS NOT NULL)
  ),
  CONSTRAINT ck_responses_completed CHECK (status <> N'completed' OR usability_saved_at IS NOT NULL),
  CONSTRAINT ck_responses_usability CHECK (usability_saved_at IS NULL OR results_viewed_at IS NOT NULL)
);
GO

IF OBJECT_ID(N'growtern.respondent_links', N'U') IS NULL
CREATE TABLE growtern.respondent_links (
  account_id     UNIQUEIDENTIFIER NOT NULL,
  respondent_id  UNIQUEIDENTIFIER NOT NULL,
  created_at     DATETIME2(3)     NOT NULL,
  CONSTRAINT pk_respondent_links PRIMARY KEY (account_id),
  CONSTRAINT uq_respondent_links_respondent UNIQUE (respondent_id),
  CONSTRAINT fk_respondent_links_account FOREIGN KEY (account_id) REFERENCES growtern.accounts (account_id) ON DELETE CASCADE,
  CONSTRAINT fk_respondent_links_response FOREIGN KEY (respondent_id) REFERENCES growtern.responses (respondent_id) ON DELETE CASCADE
);
GO

IF OBJECT_ID(N'growtern.expert_requests', N'U') IS NULL
CREATE TABLE growtern.expert_requests (
  request_id      UNIQUEIDENTIFIER NOT NULL,
  account_id      UNIQUEIDENTIFIER NOT NULL,
  expert_id       NVARCHAR(64)     NOT NULL,
  preferred_mode  NVARCHAR(16)     NOT NULL,
  message         NVARCHAR(2000)   NOT NULL,
  status          NVARCHAR(16)     NOT NULL CONSTRAINT df_expert_requests_status DEFAULT (N'pending'),
  created_at      DATETIME2(3)     NOT NULL,
  CONSTRAINT pk_expert_requests PRIMARY KEY (request_id),
  CONSTRAINT fk_expert_requests_account FOREIGN KEY (account_id) REFERENCES growtern.accounts (account_id) ON DELETE CASCADE,
  CONSTRAINT ck_expert_requests_mode CHECK (preferred_mode IN (N'Online', N'In-person')),
  CONSTRAINT ck_expert_requests_status CHECK (status IN (N'pending', N'answered', N'closed'))
);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'ix_expert_requests_account' AND object_id = OBJECT_ID(N'growtern.expert_requests'))
CREATE INDEX ix_expert_requests_account ON growtern.expert_requests (account_id);
GO

IF NOT EXISTS (SELECT 1 FROM growtern.schema_info WHERE version = 1)
INSERT INTO growtern.schema_info (version, applied_at) VALUES (1, SYSUTCDATETIME());
GO
