/*
  Supabase only (run after 001_schema.sql when the system is hosted).

  The app connects from its server with the database connection string, never from the
  browser, so no Supabase API role needs any access:
  - row-level security is turned on for every table with NO policies, so the `anon` and
    `authenticated` roles (Supabase's public API keys) can read or change nothing;
  - the schema is not granted to those roles, and it is not in Supabase's exposed schemas.
*/
alter table growtern.schema_info      enable row level security;
alter table growtern.accounts         enable row level security;
alter table growtern.sessions         enable row level security;
alter table growtern.responses        enable row level security;
alter table growtern.respondent_links enable row level security;
alter table growtern.expert_requests  enable row level security;

revoke all on schema growtern from anon, authenticated;
revoke all on all tables in schema growtern from anon, authenticated;
alter default privileges in schema growtern revoke all on tables from anon, authenticated;
