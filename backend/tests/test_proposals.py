from concurrent.futures import ThreadPoolExecutor


def test_proposal_conversion_and_cancellation_are_atomic(
    client,
    staff_headers,
    customer_account,
    create_product,
):
    account, customer = customer_account
    product = create_product(stock=5)
    proposal = client.post(
        "/api/v1/proposals",
        headers=staff_headers,
        json={
            "customer_id": customer["id"],
            "items": [{"product_id": product["id"], "qty": 3}],
            "discount": "10.00",
            "send": True,
        },
    )
    assert proposal.status_code == 201
    proposal_data = proposal.json()
    assert proposal_data["status"] == "enviada"

    client_headers = {"Authorization": f"Bearer {account['access_token']}"}
    client_notices = client.get("/api/v1/notices", headers=client_headers)
    assert client_notices.status_code == 200
    assert len(client_notices.json()) == 1
    decision = client.post(
        f"/api/v1/proposals/{proposal_data['id']}/decision",
        headers=client_headers,
        json={"approve": True},
    )
    assert decision.status_code == 200
    assert decision.json()["status"] == "aprovada"
    assert len(client.get("/api/v1/notices", headers=staff_headers).json()) == 1

    converted = client.post(
        f"/api/v1/proposals/{proposal_data['id']}/convert",
        headers=staff_headers,
    )
    assert converted.status_code == 201
    order = converted.json()
    assert order["status"] == "separacao"
    assert order["history"][0]["status"] == "separacao"
    assert client.get("/api/v1/products", headers=staff_headers).json()[0]["stock"] == 2

    cancelled = client.post(
        f"/api/v1/orders/{order['id']}/cancel",
        headers=staff_headers,
    )
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "cancelado"
    assert client.get("/api/v1/products", headers=staff_headers).json()[0]["stock"] == 5
    assert client.get("/api/v1/proposals", headers=staff_headers).json()[0]["status"] == "aprovada"
    reconverted = client.post(
        f"/api/v1/proposals/{proposal_data['id']}/convert",
        headers=staff_headers,
    )
    assert reconverted.status_code == 201
    assert reconverted.json()["id"] != order["id"]
    assert client.get("/api/v1/products", headers=staff_headers).json()[0]["stock"] == 2


def test_failed_conversion_keeps_proposal_and_stock_unchanged(
    client,
    staff_headers,
    customer_account,
    create_product,
):
    account, customer = customer_account
    product = create_product(stock=1)
    proposal = client.post(
        "/api/v1/proposals",
        headers=staff_headers,
        json={
            "customer_id": customer["id"],
            "items": [{"product_id": product["id"], "qty": 2}],
            "send": True,
        },
    ).json()
    client.post(
        f"/api/v1/proposals/{proposal['id']}/decision",
        headers={"Authorization": f"Bearer {account['access_token']}"},
        json={"approve": True},
    )

    response = client.post(
        f"/api/v1/proposals/{proposal['id']}/convert",
        headers=staff_headers,
    )
    assert response.status_code == 409
    assert client.get("/api/v1/products", headers=staff_headers).json()[0]["stock"] == 1
    assert client.get("/api/v1/proposals", headers=staff_headers).json()[0]["status"] == "aprovada"
    assert client.get("/api/v1/orders", headers=staff_headers).json() == []


def test_proposal_editing_is_only_allowed_while_draft(
    client,
    staff_headers,
    customer_account,
    create_product,
):
    _, customer = customer_account
    product = create_product()
    proposal = client.post(
        "/api/v1/proposals",
        headers=staff_headers,
        json={
            "customer_id": customer["id"],
            "items": [{"product_id": product["id"], "qty": 1}],
            "send": True,
        },
    ).json()

    response = client.patch(
        f"/api/v1/proposals/{proposal['id']}",
        headers=staff_headers,
        json={"discount": "5.00"},
    )
    assert response.status_code == 409


def test_concurrent_conversions_cannot_oversell_inventory(
    client,
    staff_headers,
    customer_account,
    create_product,
):
    account, customer = customer_account
    product = create_product(stock=1)
    proposals = []
    for _ in range(2):
        response = client.post(
            "/api/v1/proposals",
            headers=staff_headers,
            json={
                "customer_id": customer["id"],
                "items": [{"product_id": product["id"], "qty": 1}],
                "send": True,
            },
        )
        proposals.append(response.json())
    customer_headers = {"Authorization": f"Bearer {account['access_token']}"}
    for proposal in proposals:
        decision = client.post(
            f"/api/v1/proposals/{proposal['id']}/decision",
            headers=customer_headers,
            json={"approve": True},
        )
        assert decision.status_code == 200

    def convert(proposal_id):
        return client.post(
            f"/api/v1/proposals/{proposal_id}/convert",
            headers=staff_headers,
        ).status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(convert, (proposal["id"] for proposal in proposals)))

    assert sorted(results) == [201, 409]
    assert client.get("/api/v1/products", headers=staff_headers).json()[0]["stock"] == 0
    assert len(client.get("/api/v1/orders", headers=staff_headers).json()) == 1
