# GrowTern on Windows

This guide sets GrowTern up on one Windows computer. The website runs at http://localhost:3000, and only that computer can open it. The database is SQL Server 2025 Express, which runs inside Docker Desktop. Three files in the GrowTern folder do the work:

| File | What it does |
| --- | --- |
| `1-Setup.cmd` | Sets everything up. Run it once, and again after an update. It is safe to run again: it keeps the settings and the data. |
| `2-Start-GrowTern.cmd` | Starts GrowTern (the study) and opens it in the browser. |
| `3-Start-Placeholder.cmd` | Starts GrowTern with the made-up placeholder data at http://localhost:3001. These are never study data. |

File Explorer may hide the `.cmd` ending. The files then show as `1-Setup`, `2-Start-GrowTern` and `3-Start-Placeholder`, of type "Windows Command Script".

## What you need

- Windows 11 version 23H2 or newer, or Windows 10 version 22H2, 64-bit (Home or Pro), on an Intel or AMD processor. SQL Server does not run on Windows computers with an ARM processor (for example Snapdragon).
- 8 GB of memory (RAM) or more, and 10 GB of free disk space.
- Internet access during the setup. It downloads a few GB: Docker Desktop, SQL Server and the website's packages.
- Permission to install programs on the computer.

## Step 1. Install Node.js

1. Open https://nodejs.org and download the **LTS** version for Windows (the "Windows Installer (.msi)", 64-bit). GrowTern needs version 22 or newer.
2. Run the installer and keep the default options. Leave "Automatically install the necessary tools" unticked; GrowTern does not need them.

## Step 2. Install Docker Desktop

1. Open https://docs.docker.com/desktop/setup/install/windows-install/ and download **Docker Desktop for Windows - x86_64**.
2. Run the installer and keep the default options: the per-user installation, and **WSL 2** as the backend. If Windows asks to turn on WSL or to restart, allow it.
3. Open **Docker Desktop** from the Start menu and accept the Docker Subscription Service Agreement. Docker Desktop is free for education and personal use. Signing in to a Docker account is optional; you can skip it.
4. Wait until Docker Desktop shows **Engine running** at the bottom left.

Nothing else needs to be done in Docker Desktop. The setup downloads and starts SQL Server itself.

## Step 3. Extract the GrowTern folder

1. Right-click the downloaded file `GrowTern-Windows-<version>.zip` and choose **Properties**. If the bottom of the **General** tab shows **Unblock**, tick it and click **OK**. Windows then stops warning about each file in the folder.
2. Right-click the zip file again, choose **Extract All...**, type `C:\` as the destination and click **Extract**. This makes the folder `C:\GrowTern-<version>`.

Do not extract it to the Desktop, Documents or Downloads. OneDrive often syncs those folders, and syncing the many small files of the website's packages slows the setup down or breaks it.

## Step 4. Run the setup

1. Open the folder `C:\GrowTern-<version>` and double-click `1-Setup.cmd`.
2. If Windows shows **Windows protected your PC**, click **More info**, then **Run anyway**. If it shows **Open File - Security Warning**, click **Run**. Both happen when the zip file was not unblocked in step 3.
3. The window first installs the website's packages, which takes a few minutes. Then it goes through six steps and says what each one does. It asks two things:
   - **The SQL Server administrator password.** Press Enter, and the setup creates a strong password and saves it in the file `.env`.
   - **Start GrowTern now? [Y/n]** at the end. Press Enter.
4. The browser opens http://localhost:3000 with the GrowTern sign-in page.
5. Back up two lines of `.env`, as the setup reminds you. Right-click `.env` in the GrowTern folder, choose **Open with** and then **Notepad**. Copy the lines `DATA_ENCRYPTION_KEY=...` and `MSSQL_ADMIN_PASSWORD=...` into a password manager or another safe place. Without the key, nobody can read the stored answers. Never share `.env` and never send it by e-mail.

The first setup takes 10 to 30 minutes, mostly downloads.

## Every day: start and stop

- **Start:** double-click `2-Start-GrowTern.cmd`. It starts Docker Desktop and SQL Server if they are not running yet, then opens http://localhost:3000.
- **Keep the window open** while GrowTern is used. It shows the website's messages.
- **Stop:** close the window, or press Ctrl+C in it. If the window then asks `Terminate batch job (Y/N)?`, type `Y` and press Enter.

SQL Server keeps running in Docker Desktop after the window is closed. To stop it too, right-click the Docker icon next to the clock and choose **Quit Docker Desktop**. The data are kept either way.

Only this computer can open GrowTern. To let pilot testers use their own devices, see [LOCAL_SETUP.md](LOCAL_SETUP.md#letting-pilot-testers-use-another-device).

## Placeholder data

Double-click `3-Start-Placeholder.cmd`. The first time, it creates the placeholder data, which takes about a minute. Then the browser opens http://localhost:3001, and every page shows a "Placeholder data" banner.

Sign in as `respondent01@placeholder.invalid` to `respondent54@placeholder.invalid` with the password `placeholder-pass`. The placeholder data are kept in their own database (`growtern_placeholder`). They never mix with the study's data, and both windows can run at the same time. [placeholder/README.md](placeholder/README.md) explains what the placeholder data contain.

## Where the data are kept

- **Accounts and answers** are in SQL Server, in Docker's volume `growtern-study_growtern-sql`. They stay when you close the windows, quit Docker Desktop, restart the computer or delete the GrowTern folder.
- **The encryption key and the passwords** are in `.env` in the GrowTern folder.

Accounts and answers are deleted if you uninstall Docker Desktop, use **Clean / Purge data** or **Reset to factory defaults** in Docker Desktop's troubleshoot menu, delete the volume in Docker Desktop's **Volumes** list, or type `DELETE` in the setup. Back up the database before any of these (see [After the first start](LOCAL_SETUP.md#after-the-first-start)).

## Using a newer version of GrowTern

1. Close the GrowTern windows.
2. Unblock and extract the new zip file to `C:\` as in step 3. It makes a new folder next to the old one.
3. Copy `.env` from the old folder into the new folder.
4. Double-click `1-Setup.cmd` in the new folder. It uses the same SQL Server and the same data.
5. Use the new folder from now on. Delete the old folder only when the new one works.

If you forget step 3, the new folder gets a new encryption key. The setup then stops before it changes the stored accounts and answers, because the new key cannot read them. Copy the old `.env` and run `1-Setup.cmd` again.

## SQL Server Express instead of Docker Desktop

GrowTern can also use SQL Server 2022 or 2025 Express installed directly on Windows, without Docker Desktop. Install it as [LOCAL_SETUP.md, Windows, step 2](LOCAL_SETUP.md#2-install-sql-server-express) describes: Mixed Mode with an `sa` password, and TCP/IP on port 1433. Then run `1-Setup.cmd`. It finds SQL Server on port 1433 and asks once for its `sa` password.

Only one SQL Server can use port 1433. If Docker Desktop is installed as well, the setup uses the SQL Server that already answers on port 1433.

## Typing commands

The researcher commands in the [README](../README.md#researcher-commands), such as `npm run study:check` or `npm run study:export`, are typed in **Command Prompt**:

1. Open the GrowTern folder in File Explorer, click the address bar, type `cmd` and press Enter. Command Prompt opens in that folder.
2. Type the command, for example `npm run study:check`, and press Enter.

Use Command Prompt, not PowerShell. PowerShell may refuse to run `npm` with the message "running scripts is disabled on this system".

The three files run these commands, which work in Command Prompt too: `npm run setup:local`, `npm run start:local` and `npm run start:local -- --placeholder`.

## Changing the database passwords

Put the new password in `.env`, then run `1-Setup.cmd`. For the administrator password, the setup then asks what to do: choose **2**, and all data are kept. The details, and the rules for passwords, are in [LOCAL_SETUP.md, Changing the database passwords](LOCAL_SETUP.md#changing-the-database-passwords).

## Problems

| What you see | What to do |
| --- | --- |
| **Windows protected your PC**, or **Open File - Security Warning** | Click **More info**, then **Run anyway** (or **Run**). To avoid it, unblock the zip file before extracting it (step 3). |
| "Node.js is not installed, or this window cannot find it" | Install Node.js (step 1). If you installed it just now, restart the computer. |
| "This file has to run from the extracted GrowTern folder" | The file was opened inside the zip file. Extract the zip file first (step 3). |
| "The packages could not be installed", or `npm` errors with `EPERM`, `EBUSY` or `ENOTEMPTY` | Another program holds the files, usually OneDrive or an antivirus scan. Check that the folder is directly in `C:\`, close other windows that show the folder, and run `1-Setup.cmd` again. |
| "Docker Desktop did not start within 4 minutes" | Open Docker Desktop yourself and wait for **Engine running**. If it reports a WSL problem, open Command Prompt as administrator, run `wsl --update` and restart the computer. |
| Docker Desktop says virtualization is not available | Turn on virtualization (Intel VT-x, or AMD-V / SVM) in the computer's BIOS or UEFI settings. The computer maker's support pages explain how. |
| "Docker Desktop is set to Windows containers" | Right-click the Docker icon next to the clock and choose **Switch to Linux containers**. |
| "Port 1433 is used by another Docker container" | An older GrowTern version or another project runs a SQL Server container. Let the setup stop it (its data are kept). |
| "Port 1433 is used by sqlservr.exe" | SQL Server is installed on this computer. Use it instead of Docker Desktop (see above), or stop it: Start menu > **Services** > **SQL Server (SQLEXPRESS)** > **Stop**, and set its startup type to **Manual**. |
| "SQL Server needs at least 2 GB of memory" | Close other programs, quit and reopen Docker Desktop, and run the file again. |
| "SQL Server is running, but it does not accept the administrator password in .env" | The stored data were set up with another password. Choose **2**: SQL Server then uses the password in `.env`, and all data are kept. |
| "...response(s) that the encryption key in .env cannot read" | This folder's `.env` is not the one that stored the answers. Copy `.env` from the old folder (or put your backed-up `DATA_ENCRYPTION_KEY` line into `.env`), then run `1-Setup.cmd` again. |
| "Port 3000 is already in use by node.exe" | GrowTern is already running in another window. Use that window, or close it first. |
| The browser says "This site can't be reached" | The GrowTern window was closed. Double-click `2-Start-GrowTern.cmd`. The address is http://localhost:3000, with `http`, not `https`. |
| Windows Firewall asks whether Node.js may use networks | Click **Cancel**. GrowTern needs no network access while only this computer uses it. Allow **private networks** only when pilot testers use their own devices (`npm run start:lan`). |
