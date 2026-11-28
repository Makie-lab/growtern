# Putting the system online for free: Vercel (web app) + Azure SQL Database (Microsoft SQL)

## Is it free?

| Part | Service | Cost | Limits that matter |
|---|---|---|---|
| Database | **Azure SQL Database, free offer** (Microsoft SQL, same T-SQL as the local system) | Free for the life of the subscription | Per month: 100,000 vCore-seconds of compute, 32 GB data, 32 GB backups. Pauses after about an hour without use; the first visit after that waits up to a minute. With **auto-pause** (the script's setting), it stops for the rest of the month if the free compute runs out, and never bills you. |
| Web app | **Vercel Hobby plan** (Next.js, built natively) | Free | Personal, non-commercial projects (a thesis qualifies). Pages run as serverless functions in Singapore (`vercel.json`, next to the database). |
| Azure account | **Azure for Students** (sign up with your PUP school e-mail at azure.microsoft.com/free/students) | Free, **no credit card** | Includes US$100 credit for 12 months; the database uses the free offer, not the credit. A normal Azure free account asks for a card for identity checks but the free offer still costs nothing. |
| Vercel account | Sign up with GitHub at vercel.com | Free | You already have the `growtern` project. |

Other free databases (Supabase, Neon) are PostgreSQL. The system is written in Microsoft T-SQL, so Azure SQL is the
only free option that runs it unchanged. MongoDB, Firebase and others would need the whole database layer rewritten.

## Why the earlier Vercel deployments failed, and what changed

| Earlier problem | Now |
|---|---|
| The PHP branch had no Next.js app, so the `growtern` project's builds failed. | The system is GrowTern's Next.js app again; Vercel builds it with no extra settings. |
| Vercel cannot run the database container or Docker Compose. | The database runs on Azure SQL Database. The script creates it and installs the tables, procedures and views from your Mac (with the same Docker image the Mac setup uses). |
| Vercel runs many short-lived function instances; sessions kept in memory or files would sign users out between pages. | Sessions are stored in the database (`web_sessions`, procedures `sp_session_*`, only a SHA-256 hash of the cookie). |
| A paused free database refuses the first connection. | The app retries every 10 seconds (`DB_CONNECT_RETRIES`, default 6) while Azure wakes the database up. |
| The old site stored data in a JSON file, which Vercel cannot keep. | Every write goes to Azure SQL through a stored procedure. |

## One-command setup (on your Mac)

Requirements: Docker Desktop running (you have it), internet, an Azure account (above), a Vercel account.

1. Open **Terminal** and go to the project folder: `cd ~/Documents/growtern-thesis`.
2. Run:
   ```bash
   ./setup-online.sh
   ```
3. The script:
   1. installs Node.js and the Azure CLI with Homebrew if they are missing;
   2. opens a browser to sign in to **Azure**; you choose the subscription;
   3. shows exactly what it will create and asks **"Create these Azure resources now?"**:
      resource group `careerpath-rg`, SQL server `careerpath-xxxxxx` (Singapore region), database `careerpath`
      on the **free offer with auto-pause**, and two firewall rules (your Mac's IP, and all IPs for Vercel);
   4. checks that the database really is on the free offer (`useFreeLimit = true`) and stops if not;
   5. builds the app image and installs the database on Azure (asks whether to load the demo data; without demo
      data it offers to create your researcher account);
   6. opens a browser to sign in to **Vercel** and asks for the project name:
      * `growtern` (default): the thesis system replaces the old app at `growtern.vercel.app`;
      * a new name such as `growtern-thesis`: a separate site, the old one stays as it is;
   7. stores the database settings as encrypted Vercel environment variables (`DB_HOST`, `DB_NAME`,
      `DB_USER=careerpath_app`, `DB_PASSWORD`, `DB_ENCRYPT=yes`, `DB_TRUST_CERT=no`, `DB_CONNECT_RETRIES`);
   8. deploys this folder to production and prints the public address.
4. Passwords are generated randomly and kept in `.env.online` in the folder (private; not committed, and
   `.vercelignore` keeps it out of the upload).

After code changes, redeploy the app only: `./setup-online.sh --app-only`.

**Git deployments.** The `growtern` project also deploys automatically when `main` changes. Once the thesis system
is merged into `main` (pull request from `thesis-system`), every push to `main` deploys it with the environment
variables above. Until then, a push to the old `main` would put the old app back on production; use
`./setup-online.sh --app-only` again, or merge first.

Show the online database during the defense: VS Code → SQL Server (mssql) → server
`careerpath-xxxxxx.database.windows.net`, SQL login `cpadmin`, password `AZ_ADMIN_PASSWORD` from `.env.online`,
database `careerpath`, **Encrypt: Mandatory, Trust server certificate: No**.

## Manual setup (Vercel dashboard instead of the script)

1. Create the database as in step 3.3 (Azure portal → SQL databases → Create → "Apply offer" for the free database).
2. Install the schema from your Mac:
   ```bash
   docker build -t growtern-app:local .
   docker run --rm -e DB_HOST=<server>.database.windows.net -e DB_NAME=careerpath \
     -e DB_ADMIN_USER=<admin> -e DB_ADMIN_PASSWORD='<admin password>' \
     -e DB_USER=careerpath_app -e DB_PASSWORD='<choose an app password>' -e DB_ENCRYPT=yes -e DB_TRUST_CERT=no \
     growtern-app:local node scripts/db-install.mjs --no-create-db --if-missing --demo
   ```
3. Vercel dashboard → project → Settings → Environment Variables: add the seven variables of step 3.7
   (Production).
4. Deployments → Redeploy, or merge `thesis-system` into `main`.

## Security notes

- **Firewall:** Vercel's free plan has no fixed outgoing IP addresses, so the Azure firewall must accept all
  addresses. Protection then rests on the passwords (random, 30+ characters), TLS on every connection with the
  server certificate checked (`DB_TRUST_CERT=no`), and the web app's own login `careerpath_app`, which can only run
  the procedures and read the views. Remove the rule `vercel-any` in the Azure portal when you stop using Vercel.
- **Admin password** (`AZ_ADMIN_PASSWORD`) never goes to Vercel; only the restricted app password does.
- **Cookies** are `Secure`, `HttpOnly` and `SameSite=Lax` online (HTTPS); every change also checks the request's origin.
- **Demo logins:** before real respondents use the online site, run `EXEC careerpath.sp_purge_demo_data;` in VS Code
  connected to Azure, then create your own researcher account:
  `docker run --rm -e DB_HOST=<server>.database.windows.net -e DB_NAME=careerpath -e DB_USER=careerpath_app -e DB_PASSWORD='<APP_DB_PASSWORD>' -e DB_ENCRYPT=yes -e DB_TRUST_CERT=no -e RESEARCHER_PASSWORD='<10+ characters>' growtern-app:local node scripts/create-researcher.mjs you@example.com "Your Name"`.
- **Data Privacy Act:** if real responses are stored online, name Microsoft Azure (database) and Vercel (web app) as
  processors in the consent form (`PAPER_REVISIONS.md`, revision C1).

## Troubleshooting

| What you see | Cause and fix |
|---|---|
| The first visit is slow (30–60 s) | Normal: the paused free database is starting. Open the site a few minutes before presenting. |
| "The database could not be reached" after a minute | The database is still waking up or was paused for the month (free compute used up). Azure portal → database → Overview shows the status and the free amount left. Vercel → project → Logs shows the exact error. |
| Log says "Client with IP address … is not allowed to access the server" | Firewall: Azure portal → SQL server → Networking → keep the rule 0.0.0.0–255.255.255.255, or re-run `./setup-online.sh`. |
| Log says "Login failed for user 'careerpath_app'" | `DB_PASSWORD` on Vercel differs from the installed one. Re-run `./setup-online.sh --app-only` (it sets the variables from `.env.online`). |
| Vercel build error | `npx vercel inspect <deployment-url> --logs`. The same `npm run build` works on your Mac: run it there to see the error. |
| Signed out after every click | The site must be opened over `https://` (Vercel always does); do not set `INSECURE_COOKIES` on Vercel. |
| "The database is not on the free offer" | The script stopped to avoid charges. In the Azure portal, delete that database and run the script again, or apply the free offer under Compute + storage. |

## What was tested and what was not

Tested (November 28, 2026, x86-64): `next build` in production mode; the Docker image used by the script;
installation with `--if-missing` twice; the smoke test, scoring engine (20/20), statistics (11/11) and permission
checks (9/9) on the Azure SQL Database engine (local container), and the smoke test on SQL Server 2022. Sessions are
read from the database on every request, so they do not depend on which function instance answers.

Not tested: the real Azure and Vercel accounts (no credentials in the test environment), and `setup-online.sh`
end to end. Its commands follow Microsoft's free-tier CLI documentation and the Vercel CLI; it asks before creating
anything and checks the free offer after creating the database.
