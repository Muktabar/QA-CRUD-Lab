# QA CRUD Lab — Local PostgreSQL with Docker

This folder contains the local development database configuration.

## 1. Create your local environment file

Open PowerShell in this `docker` folder and run:

```powershell
Copy-Item .env.example .env
```

Open `.env` and replace `CHANGE_ME_TO_A_LONG_RANDOM_PASSWORD` with a strong password.
Keep `.env` private; it is excluded from Git by this folder's `.gitignore`.

## 2. Start PostgreSQL

From this `docker` folder, run:

```powershell
docker compose up -d
```

Check the container:

```powershell
docker compose ps
```

The container should become healthy. PostgreSQL is exposed only on this PC at `127.0.0.1:5432`.

## 3. View logs

```powershell
docker compose logs -f postgres
```

Press `Ctrl+C` to stop following the logs; this does not stop the container.

## 4. Stop PostgreSQL

```powershell
docker compose down
```

This removes the container but keeps the named database volume.

## Important: preserve your data

The database files live in the named Docker volume `qa_crud_lab_postgres_data`, not in the container itself.

- `docker compose down` removes the container but preserves the volume.
- `docker compose up -d` recreates/starts the service and reuses the volume.
- `docker compose down -v` also deletes the volume and its database data. Do not run this unless you intentionally want to erase the local database.

## Configuration notes

- PostgreSQL image: `postgres:17` (major version pinned).
- Database: `qa_crud_lab_dev`.
- User: `qa_crud_admin`.
- Host port: `5432`, bound to localhost only.
- Persistent volume: `qa_crud_lab_postgres_data`.
- Restart policy: `unless-stopped`.

This is a local development database, not the public demo or production database.
