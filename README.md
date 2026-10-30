# Mars Mission Control

A containerized university midterm project: a FastAPI REST backend, PostgreSQL database, and optional Mars-themed dashboard. Manage exploration, mining, and delivery missions while tracking colony energy and credits.

## Quick start on Windows

Install Docker Desktop (Linux containers, WSL 2 backend) and Postman. Start Docker Desktop and wait until its engine is running. Python, PostgreSQL, Node.js, and Nginx do not need separate host installations.

Extract the ZIP, open the `mars-mission-control` folder in VS Code, and open PowerShell there. This folder contains `compose.yaml`.

```powershell
docker compose up
```

The first run downloads images and builds the backend/frontend. Wait for backend application startup to complete and frontend to start. Keep this terminal open; use a second terminal for other commands.

- Dashboard: http://localhost:8090
- Swagger API documentation: http://localhost:8000/docs
- API health: http://localhost:8000/health
- OpenAPI JSON: http://localhost:8000/openapi.json

The ZIP includes `.env`. After cloning from GitHub instead, run `Copy-Item .env.example .env` before starting. Both configuration files contain local demonstration credentials only.

To rebuild after changing source code:

```powershell
docker compose up --build
```

For a detached start: `docker compose up -d --build`. To stop and remove containers while keeping data: `docker compose down`. Normal restarts never reset colony resources or delete missions.

## Project structure

- `app/main.py`: application setup, startup table creation, initial colony, error mapping.
- `app/config.py`: database environment configuration.
- `app/database.py`: SQLAlchemy engine, base, and per-request database sessions.
- `app/models.py`: PostgreSQL tables and database constraints.
- `app/schemas.py`: input validation and response schemas.
- `app/routers/`: mission, colony, and health endpoints.
- `app/services/mission_service.py`: transactional database operations and row locks.
- `app/services/policy.py`: small, independently testable business rules.
- `frontend/`: HTML/CSS/JavaScript dashboard served by Nginx. No npm build is needed.
- `tests/`: independent rule tests and live API integration checks.
- `postman/`: exported collection and local environment.

## Architecture

The browser sends same-origin requests to `/api/...` on Nginx. Nginx forwards them to `backend:8000`, removing `/api`. Postman connects directly to `localhost:8000`. The backend connects to PostgreSQL at `db:5432` over the `mars_network` Compose bridge network.

| Service | Image source | Host access |
| --- | --- | --- |
| frontend | `frontend/Dockerfile`, Nginx | `localhost:8080` |
| backend | Root `Dockerfile`, Python/FastAPI | `localhost:8000` |
| db | Official `postgres:17-alpine` image | Internal network only; use `docker compose exec db psql` |

Two Dockerfiles build our two services. PostgreSQL uses a prebuilt image. One Compose file starts all three. A database health check gates backend startup; a backend health check gates frontend startup. Database rows live in the named `postgres_data` volume. Actual Docker volume/network names are prefixed by the Compose project name.

## Business rules

The colony is initialized once with 100 energy and 0 credits. Each mission starts planned. Launch spends its energy cost and moves it to active. Complete moves active to completed and awards its credits once. Cancel applies only to planned missions and changes no resources. Only planned missions may be edited or deleted. Solar recharge explicitly simulates collecting energy; it is not an automatic timer or an external weather integration. Storage capacity is 1000.

Actions lock the colony row and then the mission row within one PostgreSQL transaction. This serializes shared resource updates and prevents concurrent double spending and duplicate rewards. Errors roll back the transaction. Reads use normal database sessions. `policy.py` defines the rules; `mission_service.py` applies them to locked rows.

This is a local, single-colony classroom simulation without authentication, real spacecraft control, or real-time telemetry. Rewards and mission costs are entered by the operator. Table creation is automatic for first startup; `create_all` does not migrate existing schemas.

## Automated verification on your computer

With containers running, open a second PowerShell terminal in the project folder:

```powershell
docker compose ps
docker compose exec backend python -m unittest tests.test_policy -v
docker compose exec backend python tests/smoke_test.py
```

The live smoke test checks CRUD, validation, cancellation, insufficient energy, and simultaneous duplicate launches/completions. It leaves completed and cancelled evidence, spends 1 energy, and earns 5 credits; it recharges 1 first only when empty. Do not interact with the app during the test.

### Persistence check

Create a mission and note its ID. Then run:

```powershell
docker compose down
docker compose up -d
```

Wait until the backend is healthy, then GET the same mission in Postman or open the dashboard. It should still exist, with unchanged colony balances. `down` keeps the named volume.

## Inspect database and logs

```powershell
docker compose logs --tail=60 backend
docker compose logs --tail=60 db
docker compose exec db psql -U mars_user -d mars_db
```

Inside psql:

```sql
SELECT id, title, status, energy_cost, reward_credits FROM missions ORDER BY id;
SELECT * FROM colony;
```

Type `\q` to exit. Changing `.env` credentials after the database has been initialized does not automatically change the existing PostgreSQL user/password.


