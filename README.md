# Mars Mission Control · HW4

I extended my midterm project into a full-stack Mars colony simulator. I can register outposts and equipment, plan expeditions, and dispatch them against each outpost’s energy reserve. Operators sign in to a shared workspace. The public overview shows the current primary colony’s energy and credits.

## How I run it

I start Docker Desktop in Linux-container mode and open PowerShell in this folder. On a fresh checkout, I copy the example environment file. For an existing Docker volume, I keep the `.env` that was used to initialize PostgreSQL.

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
docker compose up -d --build --wait
docker compose ps
```

I open the [dashboard](http://localhost:8090), choose **Create an account**, and register a username and a password of at least 10 characters. I use [Swagger](http://localhost:8000/docs) for direct API calls and [Health](http://localhost:8000/health) for the public health check. The `WEB_PORT` and `API_PORT` settings in `.env` control the two host ports.

| Service | What I run | How I reach it |
| --- | --- | --- |
| `frontend` | Nginx serving the HTML, CSS, and JavaScript | `localhost:8090` |
| `backend` | FastAPI, SQLAlchemy, and the JWT checks | `localhost:8000` |
| `db` | PostgreSQL 17 with a named `postgres_data` volume | `db:5432` inside Compose |

The browser uses `/api/...` on the frontend origin. Nginx removes `/api` and forwards the request to `backend:8000`. Compose waits for the database before starting FastAPI and waits for a successful API health check before starting Nginx. I use `docker compose down` to stop the stack and keep its data.

## What I modelled

| Relationship | How I use it | Fresh seed |
| --- | --- | --- |
| Colony → resource ledger, one-to-one | Each outpost has one energy and credit balance. The ledger is created and removed with its colony. | 10 colonies, 10 ledgers |
| Colony → missions and fleet assets, one-to-many | I plan each mission and register each piece of equipment at a specific outpost. | 14 missions, 23 fleet assets |
| Missions ↔ fleet assets, many-to-many | I can assign several assets to a plan and reuse an asset across different missions. | 17 assignments |
| Operator accounts | I reserved 10 roster usernames in the seed. I register a new account for the demo. | 10 operator records |

On startup, I create and seed a fresh database once. The midterm upgrade adds automatic IDs for new colonies, moves the original colony balances into a ledger, and links the existing missions to that colony. I keep the original mission IDs, statuses, and timestamps.

## How I run missions

I select an outpost in **Mission operations**, create a plan, and assign equipment from that outpost if needed. I can edit, cancel, or delete a planned mission. Launch requires enough energy and ready equipment. It debits the outpost’s energy and marks the assigned assets as deployed. Completion releases the equipment and awards credits exactly once. I can add solar energy up to the 1,000 EU capacity.

I manage equipment in **Fleet registry** and outposts in **Colonies**. I send a fleet asset to maintenance once it is free. I keep completed and cancelled missions in the archive and protect their equipment links. I can remove an unassigned asset and close an empty colony. The backend locks the colony row before changing missions, assets, or balances, so two concurrent launches cannot spend the same energy or dispatch the same equipment.

## How I protect access

I hash passwords with Argon2id. Signup and login return a signed, one-hour JWT. The frontend stores it in `sessionStorage` and sends `Authorization: Bearer <token>` on protected requests. The API checks the HS256 signature, expiry, issuer, audience, and the operator’s token version. When I change my password, the backend increments that version and returns a fresh token for the current session.

I protect `/operations`, `/fleet`, `/colonies`, and `/profile` in the browser. On reload, I verify the session with `/auth/me` before loading the workspace. Opening a protected route as a guest sends me to sign in and returns me to the requested route afterward. Profile shows my username, operator ID, and registration date. I can update my username, change my password, or delete my account. The UI gives feedback for loading, invalid input, expired sessions, and conflicts such as an already-deployed asset.

I can set `JWT_SECRET` in `.env` to a private random value of at least 32 bytes to keep signed sessions valid across backend restarts. With the example’s blank setting, the single backend process creates a random key at startup, and I sign in again after it restarts.

| API area | Routes I use | Access |
| --- | --- | --- |
| Public report | `GET /health`, `GET /colony` | Public |
| Session | `POST /auth/signup`, `POST /auth/login` | Public account entry points |
| Profile | `GET /auth/me`, `PATCH /auth/me`, `PATCH /auth/me/password`, `DELETE /auth/me` | Bearer JWT |
| Colony, mission, and fleet CRUD | `GET` and `POST` on `/colonies`, `/missions`, and `/fleet`. `GET`, `PUT`, `PATCH`, and `DELETE` on the corresponding `/{id}` routes. | Bearer JWT |
| Operations | `POST /colonies/{id}/recharge` and `POST /missions/{id}/launch`, `/complete`, or `/cancel` | Bearer JWT |

## How I use Postman

For my existing Postman mission collection, I set `operator_username` and `operator_password` as local values in **Mars Local**. The first request signs in and supplies the bearer token for the mission requests that follow.
