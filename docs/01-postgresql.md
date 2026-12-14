# AssetOps learning journal · Phase 1
## Run PostgreSQL with Docker Compose on Windows

**Verified on 14 December 2026** — The local PowerShell run passed. Docker created the auriseg-assetops_pgdata volume and default network. The auriseg-assetops-db-1 container reported healthy. PostgreSQL 17.12 accepted a TCP login inside the container as assetops_local to assetops. The probe inserted one row, updated it, read back verified, deleted one row and rolled back. No application tables were created. The Windows TCP check reached 127.0.0.1:5432. Spring Boot JDBC connectivity and persistence across restarts remain untested.

### 1. Locate the project and check Docker

Open Docker Desktop from the Windows Start menu in your normal Windows account. Wait for the engine to say it is running. Open PowerShell in the Auriseg-AssetOps folder containing compose.yaml. In File Explorer you can type powershell into that folder's address bar and press Enter.

These are the commands used to obtain the project and inspect the engine. The clone is already done. Only use the first two commands for a new checkout from a parent folder.

```powershell
git clone https://github.com/JLalithKumar/Auriseg-AssetOps.git
Set-Location Auriseg-AssetOps
git remote -v
docker context show
docker version
docker compose version
docker ps
```

- git clone downloads the project and sets origin to the remote URL. The original repository was empty. These new files remain local until committed and pushed.
- Set-Location changes the current folder. git remote -v shows the fetch and push destinations.
- docker context show identifies the engine selected by the CLI. This machine selected desktop-linux.
- docker version should show both Client and Server. The client sends requests to the engine, which manages images, containers and storage.
- docker compose version checks the plugin that interprets compose.yaml. docker ps asks the engine for running containers. An empty list is fine.
- The command docker desktop start --timeout 60 asks Docker Desktop to start and waits up to 60 seconds. If it times out, check the Desktop window for a startup or WSL error. If docker ps reports permission denied, retry in a normal PowerShell window under the same Windows account that runs Docker Desktop. If the error persists there, collect the exact docker version error and Desktop diagnostics before changing permissions. Keep existing volumes intact.

### 2. Start and verify with one command

From the project folder run

```powershell
.\Start-Database.ps1
```

The script works from its own directory and returns to your original directory afterward. The steps below explain what it does. You only need to run the script once per startup. A first pull may take several minutes.

**Local configuration.** On the first run, the script reads .env.example, generates 32 random bytes with a cryptographic random number generator and writes them as 64 hexadecimal characters to POSTGRES_PASSWORD in .env. It preserves an existing .env. The local file has already been created here. Never include it in a commit, screenshot or chat. A different checkout gets its own password.

```powershell
git check-ignore .env
git status --short --ignored
docker compose config --quiet
docker compose config --images
```

The first command should print .env. The second marks ignored files with !! and untracked files with ??. The third checks YAML and variable substitution without printing secrets. Success is silent. The last command prints postgres:17. Avoid sharing full rendered configuration because it can contain the password.

### 3. Read compose.yaml

| Setting | Purpose |
| --- | --- |
| name | Groups project resources under auriseg-assetops. |
| services.db | Defines a database service named db. |
| image | postgres:17 selects PostgreSQL major version 17. Docker downloads the image when missing. A container is a running instance of the image. |
| environment | Compose supplies the database name, initialization user and password from .env. Required values produce an error if missing. |
| ports | 127.0.0.1:5432:5432 routes local Windows port 5432 to PostgreSQL port 5432 inside the container. The loopback address limits access to this computer. |
| volumes | pgdata stores PostgreSQL 17 data outside the replaceable container at /var/lib/postgresql/data. Persistent storage still needs separate backups for important data. |
| healthcheck | pg_isready checks whether PostgreSQL accepts connections. Double dollar signs defer variable expansion to the shell inside the container. The check runs every 3 seconds, with a 3-second timeout, a 10-second startup grace period and 20 retries. |

The image initializes credentials on an empty data volume. Editing .env later will not change an existing database password. Keep the original file. The initialization account has elevated database privileges. Use it for local setup only. Plan a separate limited application role when implementing Spring Boot.

### 4. Start the service and inspect it

```powershell
docker compose up -d --wait --wait-timeout 120 db
docker compose ps
docker compose port db 5432
```

- up creates or reconciles the service, network and named volume. The db argument selects PostgreSQL. The -d option leaves it running in the background.
- --wait waits for the health check, with a 120-second limit. A running process can still be initializing.
- ps should show db as healthy. port shows the Windows endpoint, normally 127.0.0.1:5432. If occupied, change POSTGRES_PORT in .env to 5433 and rerun the script. Keep the internal port unchanged.

### 5. Understand the verification test

The script uses docker compose exec -T db to run a command in the existing container. The -T option lets PowerShell pipe SQL through standard input. The container shell passes the password to psql via PGPASSWORD. The -h option selects TCP inside the container, -U chooses the user, -d selects the database, -X skips custom startup files and ON_ERROR_STOP stops at the first SQL error.

```sql
SELECT current_database(), current_user, version();
BEGIN;
CREATE TEMP TABLE probe (id integer PRIMARY KEY, label text);
INSERT INTO probe VALUES (1, 'connected');
UPDATE probe SET label = 'verified' WHERE id = 1;
SELECT * FROM probe;
DELETE FROM probe WHERE id = 1;
ROLLBACK;
```

The first query confirms database, identity and server version. BEGIN opens a transaction. The temporary table has a unique identifier. INSERT creates a row, UPDATE changes it, SELECT reads it and DELETE removes it. ROLLBACK undoes the transaction, including table creation. This checks CRUD without leaving assessment data behind.

The final PowerShell TCP check opens the published Windows port and closes the socket. SQL authentication is tested inside the container. A later Spring Boot connection will verify the whole JDBC path.

**Success criteria** — Look for healthy, assetops, assetops_local, a row containing verified, ROLLBACK and the final message Database checks passed. Host endpoint 127.0.0.1:5432. The local run produced all of these results.

### 6. Explore and manage the database

```powershell
docker compose exec db psql -U assetops_local -d assetops
```

This opens an interactive PostgreSQL terminal using the default local settings. Inside psql, enter each line separately.

```sql
\conninfo
\dt
SELECT current_timestamp;
\q
```

The commands show connection information, list tables, read server time and quit. An empty table list is expected before Flyway migrations.

| PowerShell command | When to use it |
| --- | --- |
| docker compose logs --tail 50 db | Read recent server messages after a failure. |
| docker compose stop db | Stop PostgreSQL while keeping its container and data. |
| docker compose start db | Restart the existing stopped container. |
| docker compose down | Remove the project container and network while retaining the named volume. |
| .\Start-Database.ps1 | Recreate or restart the database and rerun the checks. |

Avoid the volume removal flag on down because it deletes stored data.

### 7. Connect the next phase

Spring Boot running on Windows will use jdbc:postgresql://127.0.0.1:5432/assetops with the configured host port. If the backend later joins this Compose network, use db as the host and 5432 as the internal port. Spring Boot needs its own configuration for credentials. Compose only supplies variables to the configured service.

**Review questions** — Why can Compose validation pass while docker ps fails? Why does pg_isready need a separate SQL test? Where does the data live after container replacement? Why would a backend container use db instead of localhost?
