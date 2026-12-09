# Hosting GrowTern: Vercel (website) + Neon (PostgreSQL data)

The website runs on Vercel in Singapore (`sin1`, set in `vercel.json`). The data are in a Neon PostgreSQL database in AWS Singapore. About 20 minutes the first time. (The Azure SQL alternative is in `docs/DEPLOY_VERCEL_AZURE.md`; use one or the other.)

Before real respondents use it: the research team must approve hosting, and Appendix D needs the sentence of PAPER_REVISION_NOTES R13 naming Vercel and Neon as the providers that store or process the data.

What goes where:

| Setting | `.env.neon` (your computer only) | Vercel |
| --- | --- | --- |
| Owner role `neondb_owner` (`DATABASE_ADMIN_URL`) | yes | **never** |
| App role `growtern_app` (`DATABASE_URL`) | yes | yes |
| `DATA_ENCRYPTION_KEY` | yes | yes |

The website signs in as `growtern_app`, which can only read and write the study tables: it cannot create, change or drop tables, or create roles. The owner is used once, from your computer, to create the tables and that role.

Do **not** add Neon through Vercel's Storage / Marketplace integration: it would give the website the owner role. Create the project on neon.com as below.

## 1. Neon project

1. Go to https://neon.com and sign up (GitHub or Google works; the Free plan needs no credit card).
2. **Create project**:
   - Project name: `growtern`.
   - Postgres version: the default.
   - Cloud provider **AWS**, region **Asia Pacific (Singapore)**.
   - Click **Create**.
3. On the project dashboard, click **Connect**. In the dialog:
   - Branch `production`, database `neondb`, role `neondb_owner`.
   - **Connection pooling: on.**
   - Click **Show password**, then **Copy snippet** of the connection string. It looks like
     `postgresql://neondb_owner:npg_…@ep-…-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require`

The Free plan includes 1 GB of storage and 100 compute hours per month per project, and the database sleeps after 5 minutes without use ([Neon](https://neon.com/faqs/managed-postgres-databases-free-tier)). The study needs a few megabytes.

## 2. Create the tables (on your Mac)

In the `growtern` folder, on `research-alignment`:

```bash
git checkout research-alignment
```
```bash
git pull
```
```bash
npm install
```
```bash
npm run deploy:env -- --neon
```

It asks for the connection string: paste the one you copied and press Enter. It writes `.env.neon` (with the owner) and `.env.vercel` (without it), with a new encryption key and a new password for `growtern_app`. Both files stay out of Git. Then:

```bash
ENV_FILE=.env.neon npm run db:setup
```

On Windows PowerShell: `$env:ENV_FILE=".env.neon"; npm run db:setup`.

It should print `App role growtern_app may read and write the study tables, and cannot change them.` and end with `The app can connect. Rows: {"accounts":0,...}`.

Copy `DATA_ENCRYPTION_KEY` from `.env.neon` into a password manager (`open -e .env.neon` opens it in TextEdit). Without it nobody can read the stored answers, and Neon does not keep a copy.

## 3. Vercel

1. Sign in to https://vercel.com with GitHub. **Add New → Project → Import** `Makie-lab/growtern`. If the repository is not listed, use **Adjust GitHub App Permissions** and allow it.
2. Framework: Next.js (found automatically). Leave the build settings as they are.
3. **Environment Variables**: open `.env.vercel` (`open -e .env.vercel`), copy everything, and paste it into the first Key field. Vercel splits it into 9 variables. The owner is not in this file.
4. **Deploy**. When it finishes you get an address such as `https://growtern-xyz.vercel.app`.
5. **Settings → Git → Production Branch**: `research-alignment`. Every push to it deploys again.
6. Delete `.env.vercel` from your computer. Keep `.env.neon`.

## 4. Check it

1. Open the address. Create an account, give the consent, answer Parts I to IV, submit. The results, the experts and Part V should appear.
2. Optional, from your Mac:

   ```bash
   ENV_FILE=.env.neon BASE_URL=https://growtern-xyz.vercel.app npm run test:http
   ```

   It creates throwaway accounts under `@e2e.test`, checks privacy and the questionnaire flow, and deletes them.
3. Before the study starts, delete the test respondents: `ENV_FILE=.env.neon npm run study:purge -- --pilot`.

## Changing settings later

- Study phase, withdrawal, study mode: Vercel → **Settings → Environment Variables** → edit → **Deployments → ⋯ → Redeploy**. Change the same value in `.env.neon` so the researcher tools agree.
- Researcher tools (`study:check`, `study:export`, `study:cards`, `study:purge`, `account:reset-password -- <e-mail>`) run against the hosted data with `ENV_FILE=.env.neon` in front.
- New app password: delete the `DATABASE_URL` line in `.env.neon`, run `npm run deploy:env -- --neon` and `ENV_FILE=.env.neon npm run db:setup` again, then update `DATABASE_URL` in Vercel and redeploy.
- Never change `DATA_ENCRYPTION_KEY` once real answers are stored.

## Limits to know

- **Sleeping database.** After 5 minutes without use the database sleeps; the next visit wakes it in about a second.
- **Rate limits** are counted per Vercel function instance, so they are looser than on one local server. The account lockout after 5 wrong passwords is stored in the database and still applies.
- **E-mail** is still a placeholder: no e-mails are sent, so there is no password reset by e-mail. A researcher resets a password with `ENV_FILE=.env.neon npm run account:reset-password -- <e-mail>`.
- **Vercel Hobby** is free for non-commercial projects, which covers a thesis.
