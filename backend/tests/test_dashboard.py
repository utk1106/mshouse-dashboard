import pytest


async def _auth_header(client) -> dict:
    """Helper — set up an owner and return auth header."""
    await client.post("/auth/setup", json={
        "email": "dash_owner@mdsaree.com",
        "password": "Password123!",
        "name": "Dashboard Owner",
    })
    login = await client.post("/auth/login", json={
        "email": "dash_owner@mdsaree.com",
        "password": "Password123!",
    })
    return {"Authorization": f"Bearer {login.json()['access_token']}"}


@pytest.mark.asyncio
async def test_sales_summary_today(client, mock_odoo):
    mock_odoo.call.return_value = [{"amount_total": 42000.0, "__count": 15}]
    headers = await _auth_header(client)

    resp = await client.get("/dashboard/sales?period=today", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data["period"] == "today"
    assert "total_revenue" in data
    assert "order_count" in data
    assert "avg_order_value" in data
    assert "vs_previous" in data


@pytest.mark.asyncio
async def test_sales_summary_requires_auth(client):
    resp = await client.get("/dashboard/sales?period=today")
    assert resp.status_code == 403


@pytest.mark.asyncio
async def test_sales_summary_custom_period(client, mock_odoo):
    mock_odoo.call.return_value = [{"amount_total": 10000.0, "__count": 5}]
    headers = await _auth_header(client)

    resp = await client.get(
        "/dashboard/sales?date_from=2026-12-01&date_to=2026-12-05",
        headers=headers,
    )
    assert resp.status_code == 200
    assert resp.json()["period"] == "custom"


@pytest.mark.asyncio
async def test_sales_summary_missing_params(client, mock_odoo):
    headers = await _auth_header(client)
    resp = await client.get("/dashboard/sales", headers=headers)
    assert resp.status_code == 422


@pytest.mark.asyncio
async def test_top_products(client, mock_odoo):
    mock_odoo.call.return_value = [
        {"product_id": [42, "Banarasi Silk Saree"], "qty": 10.0, "price_subtotal_incl": 50000.0},
        {"product_id": [43, "Cotton Kurti"], "qty": 25.0, "price_subtotal_incl": 20000.0},
    ]
    headers = await _auth_header(client)

    resp = await client.get("/dashboard/products/top?period=month", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["products"]) == 2
    assert data["products"][0]["product_name"] == "Banarasi Silk Saree"
    assert data["products"][0]["revenue_pct"] + data["products"][1]["revenue_pct"] == pytest.approx(100.0, abs=0.2)


@pytest.mark.asyncio
async def test_inventory(client, mock_odoo):
    mock_odoo.call.return_value = [
        {"id": 1, "name": "Silk Saree A", "default_code": "SS-001", "qty_available": 2.0, "uom_id": [1, "Units"]},
        {"id": 2, "name": "Cotton Dupatta", "default_code": None, "qty_available": 0.0, "uom_id": [1, "Units"]},
        {"id": 3, "name": "Lehenga B", "default_code": "LH-002", "qty_available": 15.0, "uom_id": [1, "Units"]},
    ]
    headers = await _auth_header(client)

    resp = await client.get("/dashboard/inventory?low_stock_threshold=5", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_products"] == 3
    assert data["out_of_stock"] == 1  # qty=0
    assert data["low_stock"] == 1    # qty=2, threshold=5
    assert data["in_stock"] == 1     # qty=15


@pytest.mark.asyncio
async def test_salesperson_performance(client, mock_odoo):
    mock_odoo.call.return_value = [
        {"user_id": [5, "Ahmed"], "amount_total": 30000.0, "__count": 10},
        {"user_id": [6, "Fatima"], "amount_total": 20000.0, "__count": 7},
    ]
    headers = await _auth_header(client)

    resp = await client.get("/dashboard/salesperson?period=today", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["salespeople"]) == 2
    assert data["salespeople"][0]["name"] == "Ahmed"
    total_pct = sum(s["revenue_pct"] for s in data["salespeople"])
    assert total_pct == pytest.approx(100.0, abs=0.2)
