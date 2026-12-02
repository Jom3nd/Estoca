def test_public_registration_creates_client_and_rejects_staff_role(client):
    forbidden = client.post(
        "/api/v1/auth/register",
        json={
            "email": "manager@example.com",
            "password": "senha-segura-123",
            "full_name": "Gerente Inválido",
            "role": "gerente",
        },
    )
    assert forbidden.status_code == 403

    registered = client.post(
        "/api/v1/auth/register",
        json={
            "email": "cliente@example.com",
            "password": "senha-segura-123",
            "full_name": "Cliente",
        },
    )
    assert registered.status_code == 201
    credentials = registered.json()
    assert credentials["user"]["role"] == "cliente"
    assert client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {credentials['access_token']}"},
    ).status_code == 200
    assert client.get("/api/v1/products").status_code == 401


def test_refresh_rotates_and_revokes_the_previous_token(client):
    registered = client.post(
        "/api/v1/auth/register",
        json={
            "email": "rotate@example.com",
            "password": "senha-segura-123",
            "full_name": "Cliente",
        },
    ).json()
    refreshed = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": registered["refresh_token"]},
    )

    assert refreshed.status_code == 200
    assert refreshed.json()["refresh_token"] != registered["refresh_token"]
    rejected = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": registered["refresh_token"]},
    )
    assert rejected.status_code == 401
