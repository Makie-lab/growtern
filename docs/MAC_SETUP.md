# Running the system on a MacBook Air M2 (step by step, no experience needed)

macOS cannot install Microsoft SQL Server directly, so the database runs inside **Docker Desktop**, a free app that
runs small Linux "containers" on your Mac. The project already contains everything Docker needs; you only install
Docker once and then start the system with a double-click.

**Which Microsoft SQL engine runs on the M2?**

| | Azure SQL Database container (default) | SQL Server 2022 container (fallback) |
|---|---|---|
| Runs on the M2 | Natively (ARM64 build), no emulation | Through Rosetta 2 emulation (x86-64 only) |
| Language | Microsoft T-SQL, same scripts | Microsoft T-SQL, same scripts |
| Encryption at rest | On automatically (TDE) | Turned on by the installer (TDE, AES-256) |
| Status | Public preview, free, announced November 2026 | Generally available; Microsoft does not support it under emulation |
| Same engine as the online copy | Yes (Azure SQL Database free tier) | No (online copy would still be Azure SQL) |
| Start it | `Start-System.command` | `./setup-mac.sh --sqlserver` |

Both pass the same automated tests (see `docs/Verification_Report.pdf`). Use the default unless your panel insists on
the product named "SQL Server 2022", or the preview gives you trouble.

---

## Part A. One-time preparation (about 20 minutes)

### A1. Check your Mac
1. Click the Apple menu  → **About This Mac**. It should say **Chip: Apple M2** and macOS 14 (Sonoma) or newer.
2. Keep at least **10 GB of free disk space** (Apple menu → System Settings → General → Storage).
3. A MacBook Air M2 with 8 GB of memory works; close other heavy apps (games, video editors) while presenting.

### A2. Install Docker Desktop
1. Open **https://docs.docker.com/desktop/setup/install/mac-install/** in Safari or Chrome.
2. Click **Docker Desktop for Mac with Apple silicon** (not the Intel one). A file `Docker.dmg` downloads.
3. Open `Docker.dmg` and drag the **Docker** whale icon into the **Applications** folder.
4. Open **Applications → Docker**. Click **Open** if macOS asks whether you trust it, then **Accept** the terms.
   Docker Desktop is free for students and personal use. You can **skip** signing in.
5. Wait until the bottom-left of the Docker window says **Engine running** (a green dot). The whale icon also appears
   in the menu bar at the top of the screen.

### A3. Adjust two Docker settings
Open Docker Desktop → the gear icon **Settings**:
1. **Resources → Memory**: set at least **4 GB** (on an 8 GB Mac use exactly 4 GB). Click **Apply & restart**.
2. **General → Use Rosetta for x86_64/amd64 emulation on Apple Silicon**: leave it **on** (needed only for the SQL
   Server 2022 fallback; harmless otherwise).

### A4. Get the project
Either download the ZIP of the repository from GitHub (green **Code** button → **Download ZIP**) or use the
`bsit-career-pathway.zip` file you were given. Double-click the ZIP; move the `bsit-career-pathway` folder into
**Documents**.

---

## Part B. Start the system

1. Open the `bsit-career-pathway` folder in Finder.
2. **Right-click** `Start-System.command` → **Open** → **Open** (only the first time; macOS asks because the file came
   from the internet. Afterwards a double-click is enough).
3. A Terminal window opens and shows six steps. The **first start downloads about 2.5 GB** and installs the database:
   allow 5 to 15 minutes. Later starts take under a minute.
4. When it says **Ready**, your browser opens **http://localhost:8080**.

| Who | Sign in with |
|---|---|
| Researcher (demo) | `researcher@demo.local` / `Researcher!2026` |
| Demo respondents | `demo001@demo.local` … `demo060@demo.local` / `demo1234` |

The window also prints the database password (`SA_PASSWORD`, stored in the hidden file `.env` in the folder). Keep
it private.

**Stop** the system with `Stop-System.command`; your data stay. **Start** again with `Start-System.command`.
**Reset** to a fresh demo database with `Reset-Data.command` (asks you to type DELETE).

Terminal alternative (same result): `cd ~/Documents/bsit-career-pathway && ./setup-mac.sh`.

---

## Part C. Show the T-SQL during the defense

The system itself has a **Database** page (sign in as the researcher, menu **Database**) with tabs for the
constraints, relationships and ERD, the data dictionary, the stored procedures with their source code, the views,
the triggers and the security settings. To also run SQL live:

1. Install **Visual Studio Code** (https://code.visualstudio.com, Apple silicon build).
2. In VS Code open **Extensions** (the four-squares icon), search **SQL Server (mssql)** by Microsoft, click **Install**.
   (Azure Data Studio was retired in February 2026; SSMS runs only on Windows. DBeaver Community also works.)
3. Click the new **SQL Server** icon → **Add Connection** and fill in:

   | Field | Value |
   |---|---|
   | Server name | `localhost,1433` |
   | Authentication type | SQL Login |
   | User name | `sa` |
   | Password | the `SA_PASSWORD` printed by Start-System (or open `.env` with TextEdit) |
   | Database | `careerpath` |
   | Encrypt / Trust server certificate | Mandatory / **Yes** (the local container uses a self-signed certificate) |

4. Right-click the connection → **New Query**, paste a statement, press **Run** (or ⌘⇧E).

```sql
SELECT * FROM careerpath.vw_dd_summary ORDER BY seq;                -- counts of constraints, procedures, views
SELECT * FROM careerpath.vw_model_consistency;                       -- CR per pathway (Section 3.6.4)
EXEC sp_helptext 'careerpath.sp_submit_assessment';                  -- the scoring engine's source
SELECT * FROM careerpath.vw_dd_relationships ORDER BY parent_table;  -- one-to-one, one-to-many, recursive
INSERT INTO careerpath.job_postings (posting_ref, pathway_id, portal_id, title, title_keyword, entry_rule,
       employer_name, access_date, saved_file)
VALUES ('X-1', 1, 1, 'Senior Developer', 'software developer', 'fresh_graduate', 'X', CAST(GETDATE() AS DATE), 'x.pdf');
                                                                     -- rejected by CHECK chk_job_postings_title
SELECT * FROM careerpath.vw_accuracy_summary;                        -- Ho1
SELECT * FROM careerpath.vw_friedman;                                -- Ho2
SELECT * FROM careerpath.vw_sus_summary;                             -- Ho3 with Shapiro-Wilk
SELECT name, is_encrypted FROM sys.databases;                        -- encryption at rest (TDE) = 1
```

On the Azure SQL Database engine, connect straight to the `careerpath` database; `USE careerpath` is not allowed there.

---

## Part D. Before the defense day

- [ ] Start the system once on the presentation Mac the day before; the first start needs the internet.
- [ ] Sign in as the researcher and open every menu page once.
- [ ] Open VS Code and run the statements of Part C.
- [ ] Keep the Mac plugged in; turn off sleep (System Settings → Lock Screen → "Turn display off" → Never) during the defense.
- [ ] The defense itself needs no internet after the first start.

---

## Part E. Troubleshooting

| What you see | What to do |
|---|---|
| "Docker Desktop is not installed" | Do Part A2. If Docker is installed but not found, open it once from Applications. |
| "Docker Desktop did not start" | Open Docker from Applications, accept the terms, wait for **Engine running**, start again. |
| "Port is already allocated" / 8080 in use | Open `.env` in TextEdit, change `APP_PORT=8080` to `APP_PORT=8090`, start again, open http://localhost:8090. Same for `DB_HOST_PORT`. |
| The `mssql` container keeps restarting | In Terminal: `docker compose logs --tail 60 mssql`. A memory message → give Docker 4 GB (Part A3). With `--sqlserver`, check that Rosetta is on, and never use the SQL Server **2025** image on a Mac (it crashes under Rosetta). |
| "The database installer failed" | `docker compose logs installer` shows the SQL error. `Reset-Data.command` then `Start-System.command` reinstalls from scratch. |
| Slow first start | Normal: Docker downloads the database engine (about 2.2 GB) and builds the PHP image once. |
| Other phones or laptops must open the app (same Wi-Fi) | In `.env` set `APP_BIND=0.0.0.0`, start again, and give them `http://<your Mac's IP>:8080` (System Settings → Wi-Fi → Details → IP address). |
| You want SQL Server 2022 instead | `./setup-mac.sh --sqlserver` (adds `COMPOSE_FILE=docker-compose.yml:compose.sqlserver.yml` to `.env`). Run `Reset-Data.command` first if you already have a database. |

Engine notes: the Azure SQL Database container image is `mcr.microsoft.com/mssql/azure-sql-db-server:latest`
(Microsoft documents native `linux/arm64`, 2 CPU cores, 4 GB for the runtime, 10 GB disk). SQL Server 2022 is
`mcr.microsoft.com/mssql/server:2022-latest`, published for `linux/amd64` only.
