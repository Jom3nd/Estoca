import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    database_url: str = os.getenv(
        "DATABASE_URL",
        "postgresql+psycopg://estoca:estoca@localhost:5432/estoca",
    )
    cors_origins: tuple[str, ...] = tuple(
        os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:8080").split(",")
    )
    debug_sql: bool = os.getenv("DEBUG_SQL", "0") == "1"


settings = Settings()