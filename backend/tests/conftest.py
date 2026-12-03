import os

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.engine import make_url
from sqlalchemy import text

os.environ["ESTOCA_DATABASE_URL"] = os.environ.get(
    "ESTOCA_TEST_DATABASE_URL",
    "postgresql+psycopg://estoca:estoca-local@127.0.0.1:5433/estoca_test",
)
test_database = make_url(os.environ["ESTOCA_DATABASE_URL"]).database
if not test_database or not test_database.endswith("_test"):
    raise RuntimeError("Os testes exigem um banco PostgreSQL com nome terminado em _test.")
os.environ["ESTOCA_SECRET_KEY"] = "test-only-signing-key-with-at-least-32-characters"
os.environ["ESTOCA_BACKEND_CORS_ORIGINS"] = '["http://testserver"]'

from app.auth.security import create_access_token
from app.core.database import Base, SessionLocal, engine
from app.main import app
from app.models.user import User


@pytest.fixture(scope="session")
def client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with TestClient(app) as test_client:
        yield test_client
    Base.metadata.drop_all(bind=engine)


@pytest.fixture(autouse=True)
def clear_test_data(client):
    table_names = ", ".join(f'"{table.name}"' for table in Base.metadata.sorted_tables)
    with engine.begin() as connection:
        connection.execute(text(f"TRUNCATE TABLE {table_names} RESTART IDENTITY CASCADE"))


@pytest.fixture
def staff_headers():
    with SessionLocal() as db:
        user = User(
            email="manager@example.com",
            full_name="Gerente de Teste",
            hashed_password="not-used-in-this-fixture",
            role="gerente",
            is_superuser=True,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        token = create_access_token(user)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def other_staff_headers():
    with SessionLocal() as db:
        user = User(
            email="other@example.com",
            full_name="Outro gerente",
            hashed_password="not-used-in-this-fixture",
            role="gerente",
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        token = create_access_token(user)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def admin_headers():
    with SessionLocal() as db:
        user = User(
            email="root-admin@example.com",
            full_name="Administrador de Teste",
            hashed_password="not-used-in-this-fixture",
            role="admin",
            is_superuser=True,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        token = create_access_token(user)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def customer_account(client, staff_headers):
    registration = client.post(
        "/api/v1/auth/register",
        json={
            "email": "cliente@example.com",
            "password": "senha-segura-123",
            "full_name": "Cliente de Teste",
        },
    )
    assert registration.status_code == 201
    account = registration.json()
    customer = client.post(
        "/api/v1/customers",
        headers=staff_headers,
        json={
            "name": "Cliente de Teste",
            "company": "Distribuidora Teste",
            "email": "cliente@example.com",
            "phone": "",
            "city": "São Paulo",
        },
    )
    assert customer.status_code == 201
    linked = client.post(
        f"/api/v1/customers/{customer.json()['id']}/account-link",
        headers=staff_headers,
        json={"email": "cliente@example.com"},
    )
    assert linked.status_code == 200
    return account, customer.json()


@pytest.fixture
def create_product(client, staff_headers):
    def create(**overrides):
        data = {
            "sku": "PRD-TEST",
            "name": "Produto de Teste",
            "category": "Geral",
            "unit": "un",
            "price": "12.50",
            "stock": 10,
            "min_stock": 2,
        }
        data.update(overrides)
        response = client.post("/api/v1/products", headers=staff_headers, json=data)
        assert response.status_code == 201, response.text
        return response.json()

    return create