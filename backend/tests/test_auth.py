import pytest


@pytest.mark.asyncio
async def test_setup_creates_first_owner(client):
    resp = await client.post("/auth/setup", json={
        "email": "owner@mdsaree.com",
        "password": "StrongPass123!",
        "name": "Mohammed Al-Saree",
    })
    assert resp.status_code == 201
    data = resp.json()
    assert data["email"] == "owner@mdsaree.com"
    assert "id" in data


@pytest.mark.asyncio
async def test_setup_blocked_when_owner_exists(client):
    # First setup
    await client.post("/auth/setup", json={
        "email": "owner2@mdsaree.com",
        "password": "StrongPass123!",
        "name": "Owner",
    })
    # Second attempt should fail
    resp = await client.post("/auth/setup", json={
        "email": "another@mdsaree.com",
        "password": "StrongPass123!",
        "name": "Another",
    })
    assert resp.status_code == 409


@pytest.mark.asyncio
async def test_login_returns_tokens(client):
    await client.post("/auth/setup", json={
        "email": "login_test@mdsaree.com",
        "password": "Password123!",
        "name": "Login Test",
    })
    resp = await client.post("/auth/login", json={
        "email": "login_test@mdsaree.com",
        "password": "Password123!",
    })
    assert resp.status_code == 200
    data = resp.json()
    assert "access_token" in data
    assert "refresh_token" in data
    assert data["token_type"] == "bearer"


@pytest.mark.asyncio
async def test_login_wrong_password(client):
    await client.post("/auth/setup", json={
        "email": "wrong_pw@mdsaree.com",
        "password": "RealPassword1!",
        "name": "Test",
    })
    resp = await client.post("/auth/login", json={
        "email": "wrong_pw@mdsaree.com",
        "password": "WrongPassword",
    })
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_refresh_returns_new_access_token(client):
    await client.post("/auth/setup", json={
        "email": "refresh_test@mdsaree.com",
        "password": "Password123!",
        "name": "Refresh Test",
    })
    login = await client.post("/auth/login", json={
        "email": "refresh_test@mdsaree.com",
        "password": "Password123!",
    })
    tokens = login.json()

    resp = await client.post("/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert resp.status_code == 200
    assert "access_token" in resp.json()


@pytest.mark.asyncio
async def test_me_requires_auth(client):
    resp = await client.get("/auth/me")
    assert resp.status_code == 403


@pytest.mark.asyncio
async def test_me_returns_owner(client):
    await client.post("/auth/setup", json={
        "email": "me_test@mdsaree.com",
        "password": "Password123!",
        "name": "Me Test",
    })
    login = await client.post("/auth/login", json={
        "email": "me_test@mdsaree.com",
        "password": "Password123!",
    })
    access_token = login.json()["access_token"]

    resp = await client.get("/auth/me", headers={"Authorization": f"Bearer {access_token}"})
    assert resp.status_code == 200
    assert resp.json()["email"] == "me_test@mdsaree.com"
