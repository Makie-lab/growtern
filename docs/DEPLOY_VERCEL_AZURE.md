# Hosting GrowTern: Vercel (website) + Azure SQL Database (data)

The website runs on Vercel in Singapore (`sin1`, set in `vercel.json`). The data are in an Azure SQL Database in Southeast Asia (Singapore), the same SQL Server the local version uses. About 45 minutes the first time. (The Neon PostgreSQL alternative, quicker to set up, is in `docs/DEPLOY_VERCEL_NEON.md`; use one or the other.)

Before real respondents use it: the research team must approve hosting, and Appendix D needs the sentence of PAPER_REVISION_NOTES R13 naming Vercel and Microsoft Azure as the providers that store or process the data.

What goes where:

| Setting | `.env.azure` (your computer only) | Vercel |
| --- | --- | --- |
| Azure SQL administrator (`MSSQL_ADMIN_*`) | yes | **never** |
| App user `growtern_app` and its password | yes | yes |
| `DATA_ENCRYPTION_KEY` | yes | yes |

The website signs in as `growtern_app`, which can only read and write the study tables. The administrator is used once, from your computer, to create the tables.

## 1. Azure SQL Database

1. Sign in to https://portal.azure.com. Search **Azure SQL**, choose **SQL databases → Create**.
2. If the page shows **"Want to try Azure SQL Database for free?" → Apply offer**, apply it. The free offer gives each database 100,000 vCore seconds of compute and 32 GB of data per month ([Microsoft](https://learn.microsoft.com/en-us/azure/azure-sql/database/free-offer)). Under **Behavior when free limit reached**, choose **Auto-pause the database until next month** so it can never bill you.
3. **Basics**
   - Resource group: **Create new** → `growtern`.
   - Database name: `growtern`.
   - Server: **Create new**. Server name, for example `growtern-sql` (it must be unique in Azure; write it down). Location: **(Asia Pacific) Southeast Asia**.
   - Authentication: **Use SQL authentication**. Admin login, for example `growternadmin`, and a long password. Save both in a password manager.
   - Without the free offer: **Configure database → General Purpose → Serverless**, 1 vCore max, auto-pause after 1 hour. Check the cost estimate on the right before you create.
   - Backup storage redundancy: **Locally-redundant**.
4. **Networking**
   - Connectivity method: **Public endpoint**.
   - **Add current client IP address: Yes** (your computer, for step 2).
   - Allow Azure services: **No** (it does not cover Vercel).
   - Minimum TLS version: **1.2**.
5. **Review + create → Create**. Wait until it says "Your deployment is complete".
6. Vercel has no fixed IP addresses on its Hobby and Pro plans, so the database must accept connections from any address. Open the **server** (`growtern-sql`) → **Security → Networking → Firewall rules → Add a firewall rule**: name `vercel`, start `0.0.0.0`, end `255.255.255.255` → **Save**. Every connection is still encrypted and needs the app user's password.

## 2. Create the tables (on your Mac)

In the `growtern` folder, on the branch you deploy:

```bash
npm install
npm run deploy:env -- --server growtern-sql --admin growternadmin
```

This writes `.env.azure` and `.env.vercel` with a new encryption key and a new app password (both files stay out of Git). Open `.env.azure` in a text editor and fill in `MSSQL_ADMIN_PASSWORD`. Then:

```bash
ENV_FILE=.env.azure npm run db:setup
```

On Windows PowerShell: `$env:ENV_FILE=".env.azure"; npm run db:setup`.

It should end with `The app can connect. Rows: {"accounts":0,...}`. If it says the firewall blocks this computer, add your IP again on the server's Networking page (your home IP may have changed).

Copy `DATA_ENCRYPTION_KEY` from `.env.azure` into your password manager. Without it nobody can read the stored answers, and Azure does not keep a copy.

## 3. Vercel

1. Sign in to https://vercel.com with GitHub. **Add New → Project → Import** `Makie-lab/growtern`. If the repository is not listed, use **Adjust GitHub App Permissions** and allow it.
2. Framework: Next.js (found automatically). Leave the build settings as they are.
3. **Environment Variables**: open `.env.vercel`, copy everything, and paste it into the first Key field. Vercel splits it into the 14 variables. No administrator values are in this file.
4. **Deploy**. When it finishes you get an address such as `https://growtern-xyz.vercel.app`.
5. **Settings → Git → Production Branch**: the branch to publish (for example `research-alignment`). Every push to it deploys again.
6. Delete `.env.vercel` from your computer. Keep `.env.azure`.

## 4. Check it

1. Open the address. Create an account, give the consent, answer Parts I to IV, submit. The results, the experts and Part V should appear.
2. Optional, from your Mac (your IP must be in the Azure firewall):

   ```bash
   ENV_FILE=.env.azure BASE_URL=https://growtern-xyz.vercel.app npm run test:http
   ```

   It creates throwaway accounts under `@e2e.test`, checks privacy and the questionnaire flow, and deletes them.
3. Before the study starts, delete the test respondents: `ENV_FILE=.env.azure npm run study:purge -- --pilot`.

## Changing settings later

- Study phase, withdrawal, study mode: Vercel → **Settings → Environment Variables** → edit → **Deployments → ⋯ → Redeploy**. Change the same value in `.env.azure` so the researcher tools agree.
- Researcher tools (`study:check`, `study:export`, `study:cards`, `study:purge`) run against the hosted data with `ENV_FILE=.env.azure` in front.
- Never change `DATA_ENCRYPTION_KEY` once real answers are stored.

## Limits to know

- **First visit after a pause.** A paused serverless database takes up to a minute to wake up. The first page may fail once; reload it. To avoid this during data collection, set auto-pause to **Disabled** (this uses the free allowance faster).
- **Rate limits** are counted per Vercel function instance, so they are looser than on one local server. The account lockout after 5 wrong passwords is stored in the database and still applies.
- **E-mail** is still a placeholder: no e-mails are sent, so there is no password reset by e-mail. A researcher resets a password with `ENV_FILE=.env.azure npm run account:reset-password -- <e-mail>`.
- **Vercel Hobby** is free for non-commercial projects, which covers a thesis.
