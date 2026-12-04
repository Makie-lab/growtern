/*
  GrowTern study database: PostgreSQL (Supabase when hosted).
  The same tables, keys and checks as database/mssql/001_schema.sql. Safe to run again.
  On Supabase, also run 002_supabase_security.sql (row-level security, no public access).

  Privacy design (Appendix D, "Who has access"):
  - accounts holds the account details (name, e-mail, password hash).
  - responses holds the answers and results, keyed by a random UUID, encrypted by the app
    (AES-256-GCM; the key is in the app's environment, never in the database).
  - respondent_links is the only link between the two.
*/
create schema if not exists growtern;

create table if not exists growtern.schema_info (
  version     integer     not null,
  applied_at  timestamptz not null,
  constraint pk_schema_info primary key (version)
);

create table if not exists growtern.accounts (
  account_id     uuid         not null,
  email          varchar(254) not null,
  full_name      varchar(100) not null,
  password_hash  varchar(255) not null,
  failed_logins  integer      not null default 0,
  locked_until   timestamptz  null,
  last_login_at  timestamptz  null,
  created_at     timestamptz  not null,
  updated_at     timestamptz  not null,
  constraint pk_accounts primary key (account_id),
  constraint uq_accounts_email unique (email),
  constraint ck_accounts_email check (email = lower(email) and email like '%_@_%._%'),
  constraint ck_accounts_full_name check (length(trim(full_name)) >= 1),
  constraint ck_accounts_failed_logins check (failed_logins >= 0)
);

create table if not exists growtern.sessions (
  token_hash  char(64)    not null,
  account_id  uuid        not null,
  created_at  timestamptz not null,
  expires_at  timestamptz not null,
  constraint pk_sessions primary key (token_hash),
  constraint fk_sessions_account foreign key (account_id) references growtern.accounts (account_id) on delete cascade,
  constraint ck_sessions_expiry check (expires_at > created_at)
);
create index if not exists ix_sessions_account on growtern.sessions (account_id);

-- Part timestamps keep the numbering of the first Appendix D draft (renumbered in November 2026):
-- part1_saved_at = Part I (profile, saved with the account), part4_saved_at = Part II (grades),
-- part3_saved_at = Part III (self-ratings). part2_saved_at (the removed Challenges and Strategies) stays empty.
create table if not exists growtern.responses (
  respondent_id          uuid        not null,
  phase                  varchar(10) not null,
  status                 varchar(12) not null,
  consent_version        varchar(40) not null,
  consented_at           timestamptz not null,
  eligibility_confirmed  boolean     not null,
  participation_consent  boolean     not null,
  expert_review_consent  boolean     not null,
  part1_saved_at         timestamptz null,
  part2_saved_at         timestamptz null,
  part3_saved_at         timestamptz null,
  part4_saved_at         timestamptz null,
  submitted_at           timestamptz null,
  results_viewed_at      timestamptz null,
  usability_saved_at     timestamptz null,
  model_version          varchar(80) null,
  model_checksum         char(64)    null,
  answers_enc            text        not null,
  results_enc            text        null,
  created_at             timestamptz not null,
  updated_at             timestamptz not null,
  constraint pk_responses primary key (respondent_id),
  constraint ck_responses_phase check (phase in ('pilot', 'main')),
  constraint ck_responses_status check (status in ('in_progress', 'submitted', 'completed')),
  constraint ck_responses_consent check (eligibility_confirmed and participation_consent),
  constraint ck_responses_submitted check (
    status = 'in_progress'
    or (submitted_at is not null and results_enc is not null and model_checksum is not null and model_version is not null)
  ),
  constraint ck_responses_completed check (status <> 'completed' or usability_saved_at is not null),
  constraint ck_responses_usability check (usability_saved_at is null or results_viewed_at is not null)
);

create table if not exists growtern.respondent_links (
  account_id     uuid        not null,
  respondent_id  uuid        not null,
  created_at     timestamptz not null,
  constraint pk_respondent_links primary key (account_id),
  constraint uq_respondent_links_respondent unique (respondent_id),
  constraint fk_respondent_links_account foreign key (account_id) references growtern.accounts (account_id) on delete cascade,
  constraint fk_respondent_links_response foreign key (respondent_id) references growtern.responses (respondent_id) on delete cascade
);

create table if not exists growtern.expert_requests (
  request_id      uuid          not null,
  account_id      uuid          not null,
  expert_id       varchar(64)   not null,
  preferred_mode  varchar(16)   not null,
  message         varchar(2000) not null,
  status          varchar(16)   not null default 'pending',
  created_at      timestamptz   not null,
  constraint pk_expert_requests primary key (request_id),
  constraint fk_expert_requests_account foreign key (account_id) references growtern.accounts (account_id) on delete cascade,
  constraint ck_expert_requests_mode check (preferred_mode in ('Online', 'In-person')),
  constraint ck_expert_requests_status check (status in ('pending', 'answered', 'closed'))
);
create index if not exists ix_expert_requests_account on growtern.expert_requests (account_id);

insert into growtern.schema_info (version, applied_at) values (1, now()) on conflict (version) do nothing;
