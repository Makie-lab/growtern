# Putting the system online for free: Vercel (web app) + Azure SQL Database (Microsoft SQL)

## Is it free?

| Part | Service | Cost | Limits that matter |
|---|---|---|---|
| Database | **Azure SQL Database, free offer** (Microsoft SQL, same T-SQL as the local system) | Free for the life of the subscription | Per month: 100,000 vCore-seconds of compute, 32 GB data, 32 GB backups. Pauses after about an hour without use; the first visit after that waits up to a minute. With **auto-pause** (the script's setting), it stops for the rest of the month if the free compute runs out, and never bills you. |
| Web app | **Vercel Hobby plan**, Container Runtime (beta) | Free | Personal, non-commercial projects (a thesis qualifies). The container sleeps after 5 minutes without visitors; the next visit starts it again. |
| Azure account | **Azure for Students** (sign up with your PUP school e-mail at azure.microsoft.com/free/students) | Free, **no credit card** | Includes US$100 credit for 12 months; the database uses the free offer, not the credit. A normal Azure free account asks for a card for identity checks but the free offer still costs nothing. |
| Vercel account | Sign up with GitHub at vercel.com | Free | — |

Other free databases (Supabase, Neon) are PostgreSQL. The system is written in Microsoft T-SQL, so Azure SQL is the
only free option that runs it unchanged. MongoDB, Firebase and others would need the whole database layer rewritten.

## Why the earlier Vercel deployments failed, and what changed

| Earlier problem | Now |
|---|---|
| The Vercel project `growtern` builds Next.js; this branch has no Next.js app, so every build failed. | `Dockerfile.vercel` makes Vercel use its **Container Runtime**, which builds the same Docker image as the Mac setup. The script creates a **new** Vercel project (`bsit-career-pathway`) and leaves the old Next.js site alone. |
| Vercel cannot run the database container or Docker Compose. | The database runs on Azure SQL Database. The script creates it and installs the tables, procedures and views from your Mac. |
| Vercel runs several short-lived copies of the app; PHP sessions stored as files would sign users out between pages. | Sessions are stored in the database (`web_sessions`, procedures `sp_session_*`, only a hash of the cookie). Tested with two app copies: a sign-in on one copy is valid on the other, and a sign-out on one ends it on both. |
| A paused free database refuses the first connection. | The app retries for up to a minute while Azure wakes the database up. |

## One-command setup (on your Mac)

Requirements: Docker Desktop running (you have it), internet, an Azure account (above), a Vercel account.

1. Open **Terminal** and go to the project folder, e.g. `cd ~/Documents/bsit-career-pathway`.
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
   5. builds the app image and installs the database on Azure (asks whether to load the demo data);
   6. opens a browser to sign in to **Vercel**, creates the project `bsit-career-pathway`, stores the database
      settings as encrypted Vercel environment variables;
   7. deploys and prints the public address, e.g. `https://bsit-career-pathway.vercel.app`.
4. Passwords are generated randomly and kept in `.env.online` in the folder (private; not committed, not uploaded).

After code changes, redeploy the app only: `./setup-online.sh --app-only`.

Show the online database during the defense: VS Code → SQL Server (mssql) → server
`careerpath-xxxxxx.database.windows.net`, SQL login `cpadmin`, password `AZ_ADMIN_PASSWORD` from `.env.online`,
database `careerpath`, **Encrypt: Mandatory, Trust server certificate: No**.

## Security notes

- **Firewall:** Vercel's free plan has no fixed outgoing IP addresses, so the Azure firewall must accept all
  addresses. Protection then rests on the passwords (random, 30+ characters), TLS on every connection (Azure refuses
  unencrypted logins), and the web app's own login `careerpath_app`, which can only run the procedures and read the
  views. Remove the rule `vercel-any` in the Azure portal when you stop using Vercel.
- **Admin password** (`AZ_ADMIN_PASSWORD`) never goes to Vercel; only the restricted app password does.
- **Demo logins:** before real respondents use the online site, run `EXEC careerpath.sp_purge_demo_data;` in VS Code
  connected to Azure, then create your own researcher account:
  `docker run --rm -e DB_HOST=<server>.database.windows.net -e DB_NAME=careerpath -e DB_USER=careerpath_app -e DB_PASSWORD='<APP_DB_PASSWORD>' -e DB_ENCRYPT=yes -e DB_TRUST_CERT=no -it careerpath-app:local php bin/create-researcher.php you@example.com "Your Name"`.
- **Data Privacy Act:** if real responses are stored online, name Microsoft Azure (database) and Vercel (web app) as
  processors in the consent form (`PAPER_REVISIONS.md`, revision C1).

## Troubleshooting

| What you see | Cause and fix |
|---|---|
| The first visit is slow (30–60 s) | Normal: the Vercel container and the paused free database are starting. Open the site a few minutes before presenting. |
| "Login timeout" / "database is not currently available" after a minute | The database is still waking up or was paused for the month (free compute used up). Azure portal → database → Overview shows the status and the free amount left. |
| "Cannot open server … requested by the login. Client with IP address … is not allowed" | Firewall: Azure portal → SQL server → Networking → add your IP, or re-run `./setup-online.sh`. |
| Vercel build error | `npx vercel inspect <deployment-url> --logs`. Container Runtime is in beta; if it is unavailable on your account, deploy the same image to Render instead (`render.yaml`, free plan). |
| Vercel still builds the old Next.js app | You are in the old project. Run `./setup-online.sh --app-only`, which links this folder to the `bsit-career-pathway` project. |
| "The database is not on the free offer" | The script stopped to avoid charges. In the Azure portal, delete that database and run the script again, or apply the free offer under Compute + storage. |

## What was tested and what was not

Tested (November 27, 2026, x86-64): the Vercel image built from `Dockerfile.vercel`; installation with
`--no-create-db` into a database created beforehand (as in Azure); two app copies sharing sessions; sign-in, sign-out
and strict session ids; the smoke test, scoring engine (20/20), statistics (11/11) and permission checks (9/9) on the
Azure SQL Database engine (local container) and SQL Server 2022.

Not tested: the real Azure and Vercel accounts (no credentials in the test environment), and `setup-online.sh`
end to end. Its commands follow Microsoft's free-tier CLI documentation and the Vercel CLI; it asks before creating
anything and checks the free offer after creating the database.
