def test_product_creation_records_initial_stock(client, staff_headers, create_product):
    product = create_product(stock=6)

    assert product["stock"] == 6
    movements = client.get("/api/v1/stock/movements", headers=staff_headers)
    assert movements.status_code == 200
    assert [
        (movement["type"], movement["qty"], movement["note"])
        for movement in movements.json()
    ] == [("entrada", 6, "Saldo inicial")]


def test_duplicate_sku_and_cross_owner_product_are_rejected(
    client,
    staff_headers,
    other_staff_headers,
    create_product,
):
    product = create_product()
    duplicate = client.post(
        "/api/v1/products",
        headers=staff_headers,
        json={
            "sku": product["sku"].lower(),
            "name": "Outro produto",
            "category": "Geral",
            "unit": "un",
            "price": "1.00",
        },
    )
    assert duplicate.status_code == 409

    assert client.patch(
        f"/api/v1/products/{product['id']}",
        headers=other_staff_headers,
        json={"name": "Acesso indevido"},
    ).status_code == 404


def test_product_update_cannot_bypass_stock_movements_or_duplicate_sku(
    client,
    staff_headers,
    create_product,
):
    first = create_product(sku="PRD-ONE", stock=4)
    second = create_product(sku="PRD-TWO", stock=1)
    forbidden_stock_edit = client.patch(
        f"/api/v1/products/{first['id']}",
        headers=staff_headers,
        json={"stock": 99},
    )
    assert forbidden_stock_edit.status_code == 422

    duplicate_sku = client.patch(
        f"/api/v1/products/{second['id']}",
        headers=staff_headers,
        json={"sku": first["sku"]},
    )
    assert duplicate_sku.status_code == 409
    stocks = {item["id"]: item["stock"] for item in client.get(
        "/api/v1/products", headers=staff_headers
    ).json()}
    assert stocks == {first["id"]: 4, second["id"]: 1}


def test_product_used_by_active_proposal_cannot_be_deleted(
    client,
    staff_headers,
    customer_account,
    create_product,
):
    product = create_product()
    _, customer = customer_account
    proposal = client.post(
        "/api/v1/proposals",
        headers=staff_headers,
        json={
            "customer_id": customer["id"],
            "items": [{"product_id": product["id"], "qty": 1}],
        },
    )
    assert proposal.status_code == 201
    deletion = client.delete(
        f"/api/v1/products/{product['id']}",
        headers=staff_headers,
    )
    assert deletion.status_code == 409


def test_customer_with_proposals_is_deactivated_not_removed(
    client,
    staff_headers,
    customer_account,
    create_product,
):
    account, customer = customer_account
    product = create_product()
    proposal = client.post(
        "/api/v1/proposals",
        headers=staff_headers,
        json={
            "customer_id": customer["id"],
            "items": [{"product_id": product["id"], "qty": 1}],
        },
    )
    assert proposal.status_code == 201

    deletion = client.delete(
        f"/api/v1/customers/{customer['id']}",
        headers=staff_headers,
    )
    assert deletion.status_code == 204
    assert client.get("/api/v1/customers", headers=staff_headers).json() == []
    visible_proposals = client.get(
        "/api/v1/proposals",
        headers={"Authorization": f"Bearer {account['access_token']}"},
    )
    assert [item["id"] for item in visible_proposals.json()] == [proposal.json()["id"]]