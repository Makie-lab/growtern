# Choosing the database: local Microsoft SQL, hosted Microsoft SQL (Azure), or hosted PostgreSQL (Supabase)

Facts checked on November 27, 2026. The database layer of this system (GrowTern's Next.js UI on Microsoft SQL) is
written in Microsoft T-SQL, so options 1 and 2 run it unchanged; option 3 would need a PostgreSQL rewrite.

## The three options

1. **Local Microsoft SQL in Docker on the MacBook Air M2.** SQL Server 2022 (Rosetta; the default, it worked on your
   M2) or the Azure SQL Database container (native ARM64). The data stay on the researchers' Mac.
2. **Hosted Microsoft SQL: Azure SQL Database, free tier.** The cloud version of the local Azure SQL Database
   container, run by Microsoft. The Next.js app runs on Vercel.
3. **Hosted PostgreSQL: Supabase, free plan.** A PostgreSQL database run by Supabase.

## Comparison

| Criterion | 1. Local (Docker on the Mac) | 2. Azure SQL Database (hosted MS SQL) | 3. Supabase (hosted PostgreSQL) |
|---|---|---|---|
| Fits the rubric's T-SQL procedures, views, constraints | Yes, this repository | Yes, same scripts (tested on the same engine locally) | Needs a PL/pgSQL version; the old one (tag `dual-engine-postgresql` in the PHP repository) lacks the later fixes |
| Works during the defense without internet | **Yes** | No | No |
| Respondents can answer from their own phones and homes | No (only on the same Wi-Fi, `APP_BIND=0.0.0.0`) | **Yes** (with the Next.js app on Vercel) | **Yes** (with the app online) |
| Cost | Free | Free: 100,000 vCore-seconds, 32 GB data and 32 GB backup per database per month, up to 10 databases per subscription | Free: 2 projects, 500 MB database each |
| Main catch | The Mac must be on for respondents to reach it; emulation (SQL Server 2022) or a preview engine (Azure SQL container) | Needs an Azure account; when the monthly free compute runs out the database pauses until next month (or you choose to pay); serverless auto-pause means a slow first query after an idle hour | Free projects **pause after one week of inactivity**; the T-SQL code does not run there |
| Encryption at rest and in transit | Yes: TDE (on by default in the Azure SQL container, set up by the installer for SQL Server 2022) and TLS | Yes: TDE on by default, TLS required | Yes: encryption at rest, TLS |
| Backups | Your job: CSV exports from the system; `BACKUP DATABASE` works on SQL Server 2022 only (the Azure SQL container does not support BACKUP) | Automatic (point-in-time restore) | Free plan has no automatic backups |
| Data Privacy Act (RA 10173) | No third-party processor: data never leave the researchers' device | Microsoft is a personal information processor: disclose it in the consent (paper revision C1) | Supabase is a processor: disclose it the same way |
| Setup effort | Docker Desktop + double-click (docs/MAC_SETUP.md) | `./setup-online.sh` (Azure + Vercel, about 20 minutes) | Supabase dashboard + web host + port the code |
| Who controls uptime | You | Microsoft (SLA) | Supabase |

## Recommendation

- **Defense presentation:** option 1, local Microsoft SQL on the M2 (SQL Server 2022, the default of `setup-mac.sh`). It needs no
  internet on the day, shows the same T-SQL that the paper and rubric describe, and keeps demo data off the cloud.
- **Real data collection (50+ graduates answering online):** option 2, Azure SQL Database free tier with the Next.js
  app on Vercel (`./setup-online.sh`, `docs/ONLINE_SETUP.md`). It runs the same T-SQL as option 1, so nothing in the
  code changes; only the connection settings do. The script installs the schema on Azure and deploys the app.
- **Supabase** only if the group decides to switch the whole system to PostgreSQL. It would undo the rubric work in
  T-SQL and the free project can pause between phases, so it is not recommended for this study.

Whatever you choose, state it in Chapter 3 with the wording of paper revision A1 (`docs/PAPER_REVISIONS.md`), and,
for options 2 and 3, add the processor sentence of revision C1 to the consent form.

Sources: Microsoft Learn, *Azure SQL Database free tier* and *Free offer FAQ*; Microsoft Learn, *Build with Azure SQL
Database container* (public preview, native linux/arm64); Azure SQL Database container FAQ (BACKUP/RESTORE not
included); Supabase, *Pricing & Fees* (free projects paused after 1 week of inactivity, 2 active projects).
