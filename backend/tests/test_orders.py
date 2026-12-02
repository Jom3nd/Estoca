def test_only_separation_orders_can_be_cancelled(
    client,
    staff_headers,
    customer_account,
    create_product,
):
    account, customer = customer_account
    product = create_product(stock=4)
    proposal = client.post(
        "/api/v1/proposals",
        headers=staff_headers,
        json={
            "customer_id": customer["id"],
            "items": [{"product_id": product["id"], "qty": 1}],
            "send": True,
        },
    ).json()
    client.post(
        f"/api/v1/proposals/{proposal['id']}/decision",
        headers={"Authorization": f"Bearer {account['access_token']}"},
        json={"approve": True},
    )
    order = client.post(
        f"/api/v1/proposals/{proposal['id']}/convert",
        headers=staff_headers,
    ).json()
    advanced = client.post(
        f"/api/v1/orders/{order['id']}/advance",
        headers=staff_headers,
    )
    assert advanced.status_code == 200
    assert advanced.json()["status"] == "enviado"
    assert client.post(
        f"/api/v1/orders/{order['id']}/cancel",
        headers=staff_headers,
    ).status_code == 409