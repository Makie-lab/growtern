# Running GrowTern on your own computer

The system runs on one computer: the website (Next.js) and the database (Microsoft SQL Server Express). By default only that computer can open it, at http://localhost:3000.

It was tested on SQL Server 2022 Express and SQL Server 2025 Express (Linux builds), with Node.js 22 and 26.

| You have | Database | Go to |
| --- | --- | --- |
| Windows 10 or 11 | SQL Server 2025 Express in Docker Desktop (easiest) | [WINDOWS_SETUP.md](WINDOWS_SETUP.md) |
| Windows 10 or 11 | SQL Server 2022 or 2025 Express, installed directly | [Windows](#windows) |
| Mac (Apple silicon or Intel) | SQL Server 2025 Express in Docker Desktop | [Mac](#mac) |
| Linux (x86-64) | SQL Server in Docker, or installed directly | [Mac](#mac) (same steps) |

## Windows

The easiest way is Docker Desktop with the double-click files: see [WINDOWS_SETUP.md](WINDOWS_SETUP.md). The steps below install SQL Server Express directly instead, without Docker Desktop.

### 1. Install Node.js

Install the **LTS** version (22 or newer) from https://nodejs.org. Accept the defaults.

### 2. Install SQL Server Express

1. Download SQL Server 2022 or 2025 **Express** from https://www.microsoft.com/sql-server/sql-server-downloads and run it.
2. Choose **Custom** (not Basic), then **New SQL Server stand-alone installation**.
3. On **Database Engine Configuration**, choose **Mixed Mode (SQL Server authentication and Windows authentication)** and set a strong password for the `sa` account. Write it down; the setup asks for it once in step 3.
4. Finish the installation with the other defaults. The instance is usually named `SQLEXPRESS`.

Then turn on network access on this computer:

1. Open **SQL Server Configuration Manager** (search for "SQLServerManager16.msc" for 2022, or "SQLServerManager17.msc" for 2025).
2. Open **SQL Server Network Configuration → Protocols for SQLEXPRESS** and set **TCP/IP** to **Enabled**.
3. Open the properties of **TCP/IP → IP Addresses**. Under **IPAll**, clear **TCP Dynamic Ports** and set **TCP Port** to `1433`.
4. Open **SQL Server Services**, right-click **SQL Server (SQLEXPRESS)** and choose **Restart**.

Keep Windows Firewall on and do not open port 1433: the website connects from the same computer.

If SQL Server was already installed with **Basic** (Windows authentication only): open SQL Server Management Studio, right-click the server → **Properties → Security**, choose **SQL Server and Windows Authentication mode**, then under **Security → Logins** set a password for `sa` and enable it, and restart the service.

### 3. Set up GrowTern

1. Unblock the GrowTern zip file and extract it to `C:\`, as [WINDOWS_SETUP.md, step 3](WINDOWS_SETUP.md#step-3-extract-the-growtern-folder) describes. Or clone it: `git clone https://github.com/Makie-lab/growtern.git`, then `git checkout research-alignment`.
2. Double-click `1-Setup.cmd` in the GrowTern folder. It finds SQL Server on port 1433 and asks once for the `sa` password from step 2. Then it creates the database, the tables and the website's own login, and builds the website.
3. Next time, double-click `2-Start-GrowTern.cmd` and open http://localhost:3000.

In Command Prompt (not PowerShell, see [Typing commands](WINDOWS_SETUP.md#typing-commands)), the same steps are `npm ci`, `npm run setup:local` and `npm run start:local`.

## Mac

SQL Server does not run on macOS directly. It runs in a Linux container in Docker Desktop.

- **Apple silicon (M1 to M4):** the container runs through Apple's Rosetta 2 translation. Microsoft does not officially support this, but SQL Server 2025 (Cumulative Update 1 or later) works on current macOS versions; the compose file uses the latest 2025 image. Apple has said Rosetta 2 stays available through macOS 27.
- **Intel Mac or Linux:** the container runs natively.

### 1. Install the tools

1. Node.js **LTS** (22 or newer) from https://nodejs.org.
2. Docker Desktop from https://www.docker.com/products/docker-desktop. On Apple silicon, open **Settings → General** and make sure **Use Rosetta for x86_64/amd64 emulation on Apple Silicon** is on.

### 2. Set up GrowTern

Open **Terminal** in the GrowTern folder and run:

```bash
npm ci
npm run setup:local
```

`setup:local` goes through six steps and says what each one does:

1. It creates `.env` with a new encryption key and a password for the website's own database login.
2. It opens Docker Desktop if it is closed.
3. It asks for the SQL Server administrator (`sa`) password. Press Enter to create a strong one, which it saves in `.env`.
4. It starts SQL Server. The first start downloads more than 1 GB.
5. It creates the database, the tables and the website's login.
6. It builds the website, then offers to start it.

Back up the lines `DATA_ENCRYPTION_KEY=...` and `MSSQL_ADMIN_PASSWORD=...` of `.env`, as the setup reminds you.

### 3. Start and stop

```bash
npm run start:local                     # the study, http://localhost:3000
npm run start:local -- --placeholder    # the placeholder data, http://localhost:3001
```

It opens Docker Desktop and SQL Server when they are not running, then the browser. Stop it with Ctrl+C. SQL Server's data stay in the Docker volume `growtern-study_growtern-sql`. `docker compose down` stops SQL Server and keeps them.

**Moving from an older GrowTern folder.** Before this version, the Docker data were named after the folder. Now every GrowTern folder uses the same name, `growtern-study`. The first setup with this version therefore starts with an empty database. It offers to stop the older folder's SQL Server container, which keeps its data but is no longer used. If the older folder already holds study responses, keep using that folder for them.

The step-by-step commands still work instead of `setup:local`: `npm run setup:env`, set `MSSQL_ADMIN_PASSWORD` in `.env`, `docker compose up -d`, `npm run db:setup`, `npm run build`, `npm start`.

## After the first start

- Run `npm run study:check`. During the pilot it warns about the provisional model and the unchecked resources; that is expected.
- **Back up the encryption key.** Copy the `DATA_ENCRYPTION_KEY` line of `.env` into a password manager. Without it, nobody can read the stored answers, including you.
- **Back up the database** with SQL Server's own backup (for example in SQL Server Management Studio, **Tasks → Back Up**). A backup holds the names and e-mail addresses in clear and the answers encrypted, so store it as carefully as the key, and never in the same place as the key.

## Letting pilot testers use another device

`npm start` and `npm run start:local` answer only on this computer. For testers on their own devices, use `npm run start:lan` instead and open `http://<this computer's IP address>:3000` on their devices. On Windows, allow Node.js on **private networks** when Windows Firewall asks.

The connection is plain HTTP, so anyone on the same network could read what is typed, including passwords. Use this only on a private network you control (for example a phone hotspot used only by the testers), never on campus or public Wi-Fi. Otherwise, let testers use this computer one after another.

## Changing the database passwords

GrowTern uses two SQL Server logins. Both passwords are in `.env`:

| Setting in `.env` | Login | Used by |
| --- | --- | --- |
| `MSSQL_ADMIN_PASSWORD` | `sa`, the administrator | the setup and the researcher commands |
| `MSSQL_PASSWORD` | `growtern_app` | the website, which may only read and write the study tables |

Close the GrowTern windows first (or stop `npm run start:local` with Ctrl+C). A new password needs 8 to 64 characters with capital letters, small letters and digits. These symbols are allowed: `! @ % ^ * _ + - = . , : ? ~`. Avoid `$`, `#`, quotes and spaces.

**The website's login (`MSSQL_PASSWORD`):** put the new password in `.env` and run the setup again (`1-Setup.cmd`, or `npm run setup:local`). The setup sets the new password in SQL Server.

**The administrator, with SQL Server in Docker Desktop:** put the new password in `.env` and run the setup again. It reports that SQL Server does not accept the administrator password in `.env`. Choose **2**: SQL Server then uses the new password, and all data are kept. This also works when nobody knows the old password any more.

**The administrator, with SQL Server installed directly:** change the password in SQL Server first. In SQL Server Management Studio, open **Security → Logins**, right-click `sa`, choose **Properties** and type the new password twice. Then put the same password in `.env`. You can also empty the line `MSSQL_ADMIN_PASSWORD=` and run the setup, which then asks for the password. If nobody knows the old password, follow Microsoft's guide [Connect to SQL Server when system administrators are locked out](https://learn.microsoft.com/sql/database-engine/configure-windows/connect-to-sql-server-when-system-administrators-are-locked-out).

Never change `DATA_ENCRYPTION_KEY`. It is not a password: a new key cannot read the answers already stored.

## Problems

On Windows, see also the list in [WINDOWS_SETUP.md](WINDOWS_SETUP.md#problems).

| Message | What to do |
| --- | --- |
| `Login failed for user 'sa'` | Wrong `MSSQL_ADMIN_PASSWORD`, or SQL Server authentication is off (Windows step 2, Mixed Mode). See [Changing the database passwords](#changing-the-database-passwords). |
| `Failed to connect to 127.0.0.1:1433` | SQL Server is not running, TCP/IP is off, or the port is not 1433 (Windows step 2). With Docker Desktop: `npm run start:local` starts it. |
| `Port 1433 is used by ...` | Another SQL Server holds the port: an older GrowTern container (let the setup stop it) or a SQL Server installed on this computer (stop it, or let GrowTern use it as in [Windows](#windows)). |
| `DATA_ENCRYPTION_KEY is missing` | Run `npm run setup:env`. If the data were already collected, restore the key from your backup instead: a new key cannot read old answers. |
| `The study is not open yet: the posting-based weight model has not been installed` | `STUDY_PHASE=main` needs the final model (`npm run model:build`). |
| `Port 3000 is in use` | GrowTern may already run in another window. Otherwise: `npm start -- -p 3002`, then open http://localhost:3002 (3001 is for the placeholder data). |
| Changes in `.env` have no effect | Stop the system (Ctrl+C) and start it again. A new `model.json` also needs `npm run build`. |
