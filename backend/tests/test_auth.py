def test_public_registration_creates_client_and_rejects_privileged_roles(client):
    for role in ("gerente", "admin"):
        forbidden = client.post(
            "/api/v1/auth/register",
            json={
                "email": f"{role}@example.com",
                "password": "senha-segura-123",
                "full_name": "Conta privilegiada",
                "role": role,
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


def test_only_admin_can_manage_users(client, staff_headers, admin_headers):
    for headers in (None, staff_headers):
        forbidden = client.post(
            "/api/v1/auth/users",
            headers=headers,
            json={
                "email": "blocked@example.com",
                "password": "senha-segura-123",
                "full_name": "Sem permissão",
                "role": "vendedor",
            },
        )
        assert forbidden.status_code in {401, 403}

    for role in ("admin", "gerente", "vendedor", "cliente"):
        response = client.post(
            "/api/v1/auth/users",
            headers=admin_headers,
            json={
                "email": f"{role}@example.com",
                "password": "senha-segura-123",
                "full_name": f"Usuário {role}",
                "role": role,
            },
        )
        assert response.status_code == 201
        assert response.json()["role"] == role

    admin_login = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@example.com", "password": "senha-segura-123"},
    )
    assert admin_login.status_code == 200
    assert admin_login.json()["user"]["role"] == "admin"

    listed = client.get("/api/v1/auth/users", headers=admin_headers)
    assert listed.status_code == 200
    assert all("hashed_password" not in user for user in listed.json())

    manager_list = client.get("/api/v1/auth/users", headers=staff_headers)
    assert manager_list.status_code == 403
    assert client.get("/api/v1/products", headers=admin_headers).status_code == 403
    assert client.get("/api/v1/notices", headers=admin_headers).status_code == 403

    duplicate = client.post(
        "/api/v1/auth/users",
        headers=admin_headers,
        json={
            "email": "gerente@example.com",
            "password": "senha-segura-123",
            "full_name": "Duplicado",
            "role": "gerente",
        },
    )
    assert duplicate.status_code == 409


def test_admin_can_update_and_delete_users_but_not_own_account(client, admin_headers):
    current_user = client.get("/api/v1/auth/me", headers=admin_headers).json()
    self_delete = client.delete(
        f"/api/v1/auth/users/{current_user['id']}",
        headers=admin_headers,
    )
    assert self_delete.status_code == 409

    self_demotion = client.patch(
        f"/api/v1/auth/users/{current_user['id']}",
        headers=admin_headers,
        json={
            "email": current_user["email"],
            "full_name": current_user["full_name"],
            "role": "gerente",
        },
    )
    assert self_demotion.status_code == 409

    created = client.post(
        "/api/v1/auth/users",
        headers=admin_headers,
        json={
            "email": "edit@example.com",
            "password": "senha-segura-123",
            "full_name": "Pessoa antiga",
            "role": "vendedor",
        },
    )
    assert created.status_code == 201
    user_id = created.json()["id"]

    updated = client.patch(
        f"/api/v1/auth/users/{user_id}",
        headers=admin_headers,
        json={
            "email": "updated@example.com",
            "full_name": "Pessoa atualizada",
            "role": "cliente",
            "password": "senha-nova-segura-123",
        },
    )
    assert updated.status_code == 200
    assert updated.json()["email"] == "updated@example.com"
    assert updated.json()["role"] == "cliente"

    login = client.post(
        "/api/v1/auth/login",
        json={"email": "updated@example.com", "password": "senha-nova-segura-123"},
    )
    assert login.status_code == 200

    deleted = client.delete(f"/api/v1/auth/users/{user_id}", headers=admin_headers)
    assert deleted.status_code == 204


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
