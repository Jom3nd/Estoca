def test_summary_reports_decimal_stock_value_and_health(
    client,
    staff_headers,
    create_product,
):
    create_product(stock=4, price="12.50")

    report = client.get("/api/v1/reports/summary", headers=staff_headers)
    assert report.status_code == 200
    assert report.json() == {
        "product_count": 1,
        "total_stock_units": 4,
        "stock_value": "50.00",
        "low_stock_count": 0,
        "open_proposal_count": 0,
        "active_order_count": 0,
    }
    assert client.get("/api/v1/health/ready").status_code == 200
