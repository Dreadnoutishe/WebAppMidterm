import os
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
