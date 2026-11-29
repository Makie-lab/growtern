# Running GrowTern on your own computer

The system runs on one computer: the website (Next.js) and the database (Microsoft SQL Server Express). By default only that computer can open it, at http://localhost:3000.

It was tested on SQL Server 2022 Express and SQL Server 2025 Express (Linux builds), with Node.js 22.

| You have | Database | Go to |
| --- | --- | --- |
| Windows 10 or 11 | SQL Server 2022 or 2025 Express, installed directly | [Windows](#windows) |
| Mac (Apple silicon or Intel) | SQL Server 2025 Express in Docker Desktop | [Mac](#mac) |
| Linux (x86-64) | SQL Server in Docker, or installed directly | [Mac](#mac) (same steps) |

## Windows

### 1. Install Node.js

Install the **LTS** version (22 or newer) from https://nodejs.org. Accept the defaults.

### 2. Install SQL Server Express

1. Download SQL Server 2022 or 2025 **Express** from https://www.microsoft.com/sql-server/sql-server-downloads and run it.
2. Choose **Custom** (not Basic), then **New SQL Server stand-alone installation**.
3. On **Database Engine Configuration**, choose **Mixed Mode (SQL Server authentication and Windows authentication)** and set a strong password for the `sa` account. Write it down; you need it once in step 4.
4. Finish the installation with the other defaults. The instance is usually named `SQLEXPRESS`.

Then turn on network access on this computer:

1. Open **SQL Server Configuration Manager** (search for "SQLServerManager16.msc" for 2022, or "SQLServerManager17.msc" for 2025).
2. Open **SQL Server Network Configuration → Protocols for SQLEXPRESS** and set **TCP/IP** to **Enabled**.
3. Open the properties of **TCP/IP → IP Addresses**. Under **IPAll**, clear **TCP Dynamic Ports** and set **TCP Port** to `1433`.
4. Open **SQL Server Services**, right-click **SQL Server (SQLEXPRESS)** and choose **Restart**.

Keep Windows Firewall on and do not open port 1433: the website connects from the same computer.

If SQL Server was already installed with **Basic** (Windows authentication only): open SQL Server Management Studio, right-click the server → **Properties → Security**, choose **SQL Server and Windows Authentication mode**, then under **Security → Logins** set a password for `sa` and enable it, and restart the service.

### 3. Get the project

Unzip the GrowTern folder (or `git clone https://github.com/Makie-lab/growtern.git` and `git checkout research-alignment`). Open **PowerShell** in that folder and run:

```powershell
npm ci
npm run setup:env
```

`setup:env` creates the file `.env` with a new data encryption key and a password for the app's own database login.

### 4. Tell the system the `sa` password

Open `.env` in Notepad and fill in the line:

```
MSSQL_ADMIN_PASSWORD=the sa password from step 2
```

Avoid the characters `$`, `#`, quotes and spaces in passwords written in `.env`.

### 5. Create the database and start the system

```powershell
npm run db:setup
npm run build
npm start
```

Open http://localhost:3000. Stop the system with Ctrl+C; start it again later with `npm start` (no need to repeat the other steps).

## Mac

SQL Server does not run on macOS directly. It runs in a Linux container in Docker Desktop.

- **Apple silicon (M1 to M4):** the container runs through Apple's Rosetta 2 translation. Microsoft does not officially support this, but SQL Server 2025 (Cumulative Update 1 or later) works on current macOS versions; the compose file uses the latest 2025 image. Apple has said Rosetta 2 stays available through macOS 27.
- **Intel Mac or Linux:** the container runs natively.

### 1. Install the tools

1. Node.js **LTS** (22 or newer) from https://nodejs.org.
2. Docker Desktop from https://www.docker.com/products/docker-desktop. On Apple silicon, open **Settings → General** and make sure **Use Rosetta for x86_64/amd64 emulation on Apple Silicon** is on.

### 2. Get the project and create `.env`

Open **Terminal** in the GrowTern folder:

```bash
npm ci
npm run setup:env
```

Open `.env` and choose the SQL Server administrator password yourself:

```
MSSQL_ADMIN_PASSWORD=a strong password: at least 8 characters with upper- and lower-case letters, digits and a symbol
```

Avoid `$`, `#`, quotes and spaces.

### 3. Start SQL Server

```bash
docker compose up -d
```

The first start downloads the image (more than 1 GB) and takes a few minutes. `docker compose logs sqlserver` shows "SQL Server is now ready for client connections" when it is ready. The database files stay in the Docker volume `growtern-sql`; `docker compose down` stops SQL Server and keeps them.

### 4. Create the database and start the system

```bash
npm run db:setup
npm run build
npm start
```

Open http://localhost:3000. Next time: open Docker Desktop, run `docker compose up -d`, then `npm start`.

## After the first start

- Run `npm run study:check`. During the pilot it warns about the provisional model and the unchecked resources; that is expected.
- **Back up the encryption key.** Copy the `DATA_ENCRYPTION_KEY` line of `.env` into a password manager. Without it, nobody can read the stored answers, including you.
- **Back up the database** with SQL Server's own backup (for example in SQL Server Management Studio, **Tasks → Back Up**). A backup holds the names and e-mail addresses in clear and the answers encrypted, so store it as carefully as the key, and never in the same place as the key.

## Letting pilot testers use another device

`npm start` answers only on this computer. For testers on their own devices, use `npm run start:lan` instead and open `http://<this computer's IP address>:3000` on their devices.

The connection is plain HTTP, so anyone on the same network could read what is typed, including passwords. Use this only on a private network you control (for example a phone hotspot used only by the testers), never on campus or public Wi-Fi. Otherwise, let testers use this computer one after another.

## Problems

| Message | What to do |
| --- | --- |
| `Login failed for user 'sa'` | Wrong `MSSQL_ADMIN_PASSWORD`, or SQL Server authentication is off (Windows step 2, Mixed Mode). |
| `Failed to connect to 127.0.0.1:1433` | SQL Server is not running, TCP/IP is off, or the port is not 1433 (Windows step 2). On a Mac: `docker compose up -d`. |
| `DATA_ENCRYPTION_KEY is missing` | Run `npm run setup:env`. If the data were already collected, restore the key from your backup instead: a new key cannot read old answers. |
| `The study is not open yet: the posting-based weight model has not been installed` | `STUDY_PHASE=main` needs the final model (`npm run model:build`). |
| `Port 3000 is in use` | `npm start -- -p 3001`, then open http://localhost:3001. |
| Changes in `.env` have no effect | Stop the system (Ctrl+C) and start it again. A new `model.json` also needs `npm run build`. |
