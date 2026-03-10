"""
Tests for JWT authentication: token creation, refresh, and the /api/auth/ endpoints.
"""

import pytest
from datetime import timedelta, datetime, timezone
from unittest.mock import patch

import jwt

from src.modules.core.auth import (
    JWTAuth,
    create_token_pair,
    refresh_access_token,
    SECRET,
    ALGORITHM,
)
from src.modules.core.models import Shop, ShopMembership, User


# ===========================================================================
# Token Creation Tests
# ===========================================================================
@pytest.mark.django_db
class TestCreateTokenPair:
    def test_returns_access_and_refresh(self, user):
        tokens = create_token_pair(user)
        assert "access" in tokens
        assert "refresh" in tokens

    def test_access_token_contains_user_id(self, user):
        tokens = create_token_pair(user)
        payload = jwt.decode(tokens["access"], SECRET, algorithms=[ALGORITHM])
        assert payload["user_id"] == user.id
        assert payload["type"] == "access"

    def test_refresh_token_contains_user_id(self, user):
        tokens = create_token_pair(user)
        payload = jwt.decode(tokens["refresh"], SECRET, algorithms=[ALGORITHM])
        assert payload["user_id"] == user.id
        assert payload["type"] == "refresh"

    def test_access_token_has_expiry(self, user):
        tokens = create_token_pair(user)
        payload = jwt.decode(tokens["access"], SECRET, algorithms=[ALGORITHM])
        assert "exp" in payload

    def test_refresh_token_has_expiry(self, user):
        tokens = create_token_pair(user)
        payload = jwt.decode(tokens["refresh"], SECRET, algorithms=[ALGORITHM])
        assert "exp" in payload


# ===========================================================================
# Refresh Token Tests
# ===========================================================================
@pytest.mark.django_db
class TestRefreshAccessToken:
    def test_refresh_returns_new_access(self, user):
        tokens = create_token_pair(user)
        new_access = refresh_access_token(tokens["refresh"])
        payload = jwt.decode(new_access, SECRET, algorithms=[ALGORITHM])
        assert payload["user_id"] == user.id
        assert payload["type"] == "access"

    def test_refresh_with_access_token_raises(self, user):
        tokens = create_token_pair(user)
        with pytest.raises(ValueError, match="not a refresh token"):
            refresh_access_token(tokens["access"])

    def test_refresh_with_expired_token_raises(self, user):
        # Manually create an expired refresh token
        payload = {
            "user_id": user.id,
            "type": "refresh",
            "iat": datetime.now(timezone.utc) - timedelta(days=8),
            "exp": datetime.now(timezone.utc) - timedelta(days=1),
        }
        expired_token = jwt.encode(payload, SECRET, algorithm=ALGORITHM)
        with pytest.raises(ValueError, match="expired"):
            refresh_access_token(expired_token)

    def test_refresh_with_invalid_token_raises(self):
        with pytest.raises(ValueError, match="Invalid"):
            refresh_access_token("garbage.token.here")

    def test_refresh_for_inactive_user_raises(self, user):
        tokens = create_token_pair(user)
        user.is_active = False
        user.save()
        with pytest.raises(ValueError, match="not found or inactive"):
            refresh_access_token(tokens["refresh"])

    def test_refresh_for_deleted_user_raises(self, user):
        tokens = create_token_pair(user)
        user.delete()
        with pytest.raises(ValueError, match="not found or inactive"):
            refresh_access_token(tokens["refresh"])


# ===========================================================================
# JWTAuth Authenticator Tests
# ===========================================================================
@pytest.mark.django_db
class TestJWTAuth:
    def test_valid_access_token_returns_user(self, user, rf):
        tokens = create_token_pair(user)
        auth = JWTAuth()
        request = rf.get("/")
        result = auth.authenticate(request, tokens["access"])
        assert result is not None
        assert result.id == user.id

    def test_expired_access_token_returns_none(self, user, rf):
        payload = {
            "user_id": user.id,
            "type": "access",
            "iat": datetime.now(timezone.utc) - timedelta(hours=1),
            "exp": datetime.now(timezone.utc) - timedelta(minutes=1),
        }
        expired_token = jwt.encode(payload, SECRET, algorithm=ALGORITHM)
        auth = JWTAuth()
        request = rf.get("/")
        assert auth.authenticate(request, expired_token) is None

    def test_refresh_token_rejected_as_access(self, user, rf):
        tokens = create_token_pair(user)
        auth = JWTAuth()
        request = rf.get("/")
        assert auth.authenticate(request, tokens["refresh"]) is None

    def test_invalid_token_returns_none(self, rf):
        auth = JWTAuth()
        request = rf.get("/")
        assert auth.authenticate(request, "bad.token.value") is None

    def test_inactive_user_returns_none(self, user, rf):
        tokens = create_token_pair(user)
        user.is_active = False
        user.save()
        auth = JWTAuth()
        request = rf.get("/")
        assert auth.authenticate(request, tokens["access"]) is None


# ===========================================================================
# API Endpoint Tests
# ===========================================================================
@pytest.mark.django_db
class TestLoginEndpoint:
    def test_login_success(self, client, user):
        response = client.post(
            "/api/auth/login",
            data={"shop_code": user.shop.code, "username": "testuser", "password": "testpass123"},
            content_type="application/json",
        )
        assert response.status_code == 200
        data = response.json()
        assert "access" in data
        assert "refresh" in data

    def test_login_wrong_password(self, client, user):
        response = client.post(
            "/api/auth/login",
            data={"shop_code": user.shop.code, "username": "testuser", "password": "wrongpass"},
            content_type="application/json",
        )
        assert response.status_code == 401

    def test_login_nonexistent_user(self, client, shop):
        response = client.post(
            "/api/auth/login",
            data={"shop_code": shop.code, "username": "nobody", "password": "nope"},
            content_type="application/json",
        )
        assert response.status_code == 401

    def test_login_invalid_shop_code(self, client):
        response = client.post(
            "/api/auth/login",
            data={"shop_code": "XXXXXX", "username": "testuser", "password": "testpass123"},
            content_type="application/json",
        )
        assert response.status_code == 401

    def test_same_username_different_shops(self, client, user, other_shop):
        """Two shops can have users with the same username."""
        from src.modules.core.models import ShopMembership
        user2 = User.objects.create_user(username="testuser", password="otherpass", shop=other_shop)
        ShopMembership.objects.create(user=user2, shop=other_shop, role="cashier")

        # Login to shop 1
        r1 = client.post("/api/auth/login", data={"shop_code": user.shop.code, "username": "testuser", "password": "testpass123"}, content_type="application/json")
        assert r1.status_code == 200

        # Login to shop 2 with same username but different password
        r2 = client.post("/api/auth/login", data={"shop_code": other_shop.code, "username": "testuser", "password": "otherpass"}, content_type="application/json")
        assert r2.status_code == 200

        # Wrong password for shop 2
        r3 = client.post("/api/auth/login", data={"shop_code": other_shop.code, "username": "testuser", "password": "testpass123"}, content_type="application/json")
        assert r3.status_code == 401


@pytest.mark.django_db
class TestRefreshEndpoint:
    def test_refresh_success(self, client, user):
        # Login first
        login_resp = client.post(
            "/api/auth/login",
            data={"shop_code": user.shop.code, "username": "testuser", "password": "testpass123"},
            content_type="application/json",
        )
        refresh_token = login_resp.json()["refresh"]

        # Refresh
        response = client.post(
            "/api/auth/refresh",
            data={"refresh": refresh_token},
            content_type="application/json",
        )
        assert response.status_code == 200
        assert "access" in response.json()

    def test_refresh_with_invalid_token(self, client):
        response = client.post(
            "/api/auth/refresh",
            data={"refresh": "invalid.token.here"},
            content_type="application/json",
        )
        assert response.status_code == 401


@pytest.mark.django_db
class TestMeEndpoint:
    def test_me_authenticated(self, client, user):
        # Login
        login_resp = client.post(
            "/api/auth/login",
            data={"shop_code": user.shop.code, "username": "testuser", "password": "testpass123"},
            content_type="application/json",
        )
        access_token = login_resp.json()["access"]

        # Call /me with Bearer token
        response = client.get(
            "/api/auth/me",
            HTTP_AUTHORIZATION=f"Bearer {access_token}",
        )
        assert response.status_code == 200
        data = response.json()
        assert data["username"] == "testuser"
        assert data["shop_id"] == user.shop.id
        assert data["shop_name"] == "Test Shop"

    def test_me_no_token(self, client):
        response = client.get("/api/auth/me")
        assert response.status_code == 401

    def test_me_invalid_token(self, client):
        response = client.get(
            "/api/auth/me",
            HTTP_AUTHORIZATION="Bearer invalid.token.here",
        )
        assert response.status_code == 401


@pytest.mark.django_db
class TestProtectedEndpointsRequireJWT:
    """Verify that other module endpoints reject unauthenticated requests."""

    def test_catalog_requires_auth(self, client):
        response = client.get("/api/catalog/categories")
        assert response.status_code == 401

    def test_inventory_requires_auth(self, client):
        response = client.get("/api/inventory/emplacements")
        assert response.status_code == 401

    def test_sales_requires_auth(self, client):
        response = client.get("/api/sales/customers")
        assert response.status_code == 401

    def test_achat_requires_auth(self, client):
        response = client.get("/api/achat/suppliers")
        assert response.status_code == 401

    def test_catalog_with_valid_token(self, client, user):
        login_resp = client.post(
            "/api/auth/login",
            data={"shop_code": user.shop.code, "username": "testuser", "password": "testpass123"},
            content_type="application/json",
        )
        access = login_resp.json()["access"]
        response = client.get(
            "/api/catalog/categories",
            HTTP_AUTHORIZATION=f"Bearer {access}",
        )
        assert response.status_code == 200


# ===========================================================================
# Register Endpoint Tests
# ===========================================================================
@pytest.mark.django_db
class TestRegisterEndpoint:
    def test_register_success(self, client):
        response = client.post(
            "/api/auth/register",
            data={
                "username": "newowner",
                "password": "strongpass123",
                "shop_name": "Ma Boutique",
            },
            content_type="application/json",
        )
        assert response.status_code == 201
        data = response.json()
        assert "access" in data
        assert "refresh" in data
        assert "shop_code" in data
        assert len(data["shop_code"]) == 6

        # Verify user + shop were created
        user = User.objects.get(username="newowner")
        membership = ShopMembership.objects.get(user=user)
        assert membership.role == "owner"
        assert user.shop is not None
        assert user.shop.name == "Ma Boutique"
        assert user.shop.slug == "ma-boutique"
        assert user.shop.code == data["shop_code"]

    def test_register_same_username_different_shops(self, client, user):
        """Registration with a username that already exists is allowed (different shop)."""
        response = client.post(
            "/api/auth/register",
            data={
                "username": "testuser",
                "password": "strongpass123",
                "shop_name": "Another Shop",
            },
            content_type="application/json",
        )
        assert response.status_code == 201
        data = response.json()
        assert "shop_code" in data
        # Should be a different shop with its own code
        assert data["shop_code"] != user.shop.code

    def test_register_duplicate_shop_slug_auto_increments(self, client, shop):
        """Two shops with same name get unique slugs."""
        response = client.post(
            "/api/auth/register",
            data={
                "username": "owner2",
                "password": "strongpass123",
                "shop_name": "Test Shop",
            },
            content_type="application/json",
        )
        assert response.status_code == 201
        new_user = User.objects.get(username="owner2")
        assert new_user.shop.slug == "test-shop-1"

    def test_register_returns_valid_jwt(self, client):
        response = client.post(
            "/api/auth/register",
            data={
                "username": "jwtowner",
                "password": "strongpass123",
                "shop_name": "JWT Shop",
            },
            content_type="application/json",
        )
        data = response.json()

        # Verify the access token works on /me
        me_resp = client.get(
            "/api/auth/me",
            HTTP_AUTHORIZATION=f"Bearer {data['access']}",
        )
        assert me_resp.status_code == 200
        assert me_resp.json()["username"] == "jwtowner"
        assert me_resp.json()["shop_name"] == "JWT Shop"

    def test_register_empty_shop_name(self, client):
        response = client.post(
            "/api/auth/register",
            data={
                "username": "emptyshop",
                "password": "strongpass123",
                "shop_name": "   ",
            },
            content_type="application/json",
        )
        assert response.status_code == 400
