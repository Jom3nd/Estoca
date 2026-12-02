def test_stock_is_nonnegative_and_minimum_alert_rearms_after_recovery(
    client,
    staff_headers,
    create_product,
):
    product = create_product(stock=5, min_stock=3)
    movement_url = "/api/v1/stock/movements"
    headers = staff_headers

    first = client.post(
        movement_url,
        headers=headers,
        json={"product_id": product["id"], "type": "saida", "qty": 2},
    )
    assert first.status_code == 201
    alerts = client.get("/api/v1/stock/minimum-alerts", headers=headers)
    assert len(alerts.json()) == 1

    below_zero = client.post(
        movement_url,
        headers=headers,
        json={"product_id": product["id"], "type": "saida", "qty": 4},
    )
    assert below_zero.status_code == 409
    assert client.get("/api/v1/products", headers=headers).json()[0]["stock"] == 3

    client.post(
        movement_url,
        headers=headers,
        json={"product_id": product["id"], "type": "entrada", "qty": 1},
    )
    client.post(
        movement_url,
        headers=headers,
        json={"product_id": product["id"], "type": "saida", "qty": 2},
    )
    alerts = client.get("/api/v1/stock/minimum-alerts", headers=headers)
    assert len(alerts.json()) == 2


def test_customer_cannot_create_inventory_movement(client, customer_account, create_product):
    account, _ = customer_account
    response = client.post(
        "/api/v1/stock/movements",
        headers={"Authorization": f"Bearer {account['access_token']}"},
        json={"product_id": 1, "type": "entrada", "qty": 1},
    )
    assert response.status_code == 403