"""Application settings loaded from environment variables."""

import secrets
from pathlib import Path

from pydantic import Field, PostgresDsn, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


def _dotenv_encoding() -> str:
    env_file = Path(".env")
    if not env_file.is_file():
        return "utf-8"
    with env_file.open("rb") as source:
        prefix = source.read(2)
    return "utf-16" if prefix in (b"\xff\xfe", b"\xfe\xff") else "utf-8-sig"


class Settings(BaseSettings):
    database_url: PostgresDsn = "postgresql+psycopg://estoca:estoca@127.0.0.1:5432/estoca"
    secret_key: SecretStr = Field(default_factory=lambda: secrets.token_urlsafe(48))
    access_token_expire_minutes: int = Field(default=30, gt=0)
    refresh_token_expire_days: int = Field(default=7, gt=0)
    algorithm: str = "HS256"
    backend_cors_origins: list[str] = Field(default_factory=lambda: ["http://localhost:5173"])

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding=_dotenv_encoding(),
        env_prefix="ESTOCA_",
    )

    @field_validator("secret_key")
    @classmethod
    def validate_secret_key(cls, value: SecretStr) -> SecretStr:
        if len(value.get_secret_value()) < 32:
            raise ValueError("ESTOCA_SECRET_KEY precisa ter ao menos 32 caracteres.")
        return value

    def get_sqlalchemy_url(self) -> str:
        return str(self.database_url)


settings = Settings()
