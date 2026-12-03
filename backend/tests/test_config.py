from sqlalchemy.engine import make_url

from app.core.config import Settings


def test_postgres_url_uses_installed_psycopg_driver():
    settings = Settings(database_url="postgresql://user:pass@localhost:5432/estoca")

    assert make_url(settings.get_sqlalchemy_url()).drivername == "postgresql+psycopg"


def test_supabase_url_requires_ssl_by_default():
    settings = Settings(database_url="postgresql://user:pass@db.project.supabase.co:5432/postgres")
    url = make_url(settings.get_sqlalchemy_url())

    assert url.drivername == "postgresql+psycopg"
    assert url.query["sslmode"] == "require"
