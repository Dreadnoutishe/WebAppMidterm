import os
from secrets import token_urlsafe

from sqlalchemy import URL

# URL.create handles special characters in passwords correctly.
DATABASE_URL = URL.create(
    "postgresql+psycopg",
    username=os.getenv("POSTGRES_USER", "mars_user"),
    password=os.getenv("POSTGRES_PASSWORD", "mars_local_password"),
    host=os.getenv("DB_HOST", "db"),
    port=int(os.getenv("DB_PORT", "5432")),
    database=os.getenv("POSTGRES_DB", "mars_db"),
)

JWT_SECRET = os.getenv("JWT_SECRET") or token_urlsafe(48)
if len(JWT_SECRET.encode()) < 32:
    raise ValueError("JWT_SECRET must contain at least 32 bytes.")

JWT_TTL_MINUTES = 60
