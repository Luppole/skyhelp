import time

import httpx
import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.routers import discord_oauth
from backend.routers.push import check_alerts

ALERT = {"itemId": "COAL", "itemName": "Coal", "direction": "below", "priceType": "buy", "targetPrice": 10}


@pytest.fixture
def supabase(monkeypatch):
    """A stand-in for Supabase that knows one access token. Returns the requests it got."""
    monkeypatch.setenv("SUPABASE_URL", "https://project.test")
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", "service-key")
    requests = []

    async def handle(_transport, request):
        requests.append(request)
        if request.url.path == "/auth/v1/user":
            if request.headers["authorization"] == "Bearer good":
                return httpx.Response(200, json={"id": "user-1"}, request=request)
            return httpx.Response(401, json={}, request=request)
        return httpx.Response(201, request=request)

    monkeypatch.setattr(httpx.AsyncHTTPTransport, "handle_async_request", handle)
    return requests


# Without "with", the app does not start its background price updates.
client = TestClient(app, follow_redirects=False)


@pytest.mark.parametrize("headers", [{}, {"Authorization": "Bearer bad"}])
@pytest.mark.parametrize(("method", "path", "body"), [
    ("POST", "/push/subscribe", {"subscription": {"endpoint": "https://push.test/1"}}),
    ("POST", "/push/unsubscribe", {"endpoint": "https://push.test/1"}),
])
def test_push_needs_a_signed_in_user(supabase, headers, method, path, body):
    assert client.request(method, path, json=body, headers=headers).status_code == 401
    assert all(request.url.path == "/auth/v1/user" for request in supabase)


def test_push_saves_for_the_user_of_the_token(supabase):
    body = {"user_id": "someone-else", "subscription": {"endpoint": "https://push.test/1"}}
    r = client.post("/push/subscribe", json=body, headers={"Authorization": "Bearer good"})
    assert r.status_code == 200
    assert b'"user-1"' in supabase[-1].content
    assert b"someone-else" not in supabase[-1].content


def test_discord_state_cannot_be_forged_or_reused_later(supabase, monkeypatch):
    state = discord_oauth.sign_state("user-1")
    assert discord_oauth.read_state(state) == "user-1"
    for bad in ("", "user-2", "dXNlci0y", state[:-8] + "AAAAAAA="):
        assert discord_oauth.read_state(bad) is None
    later = time.time() + discord_oauth.STATE_LIFETIME + 1
    monkeypatch.setattr(discord_oauth.time, "time", lambda: later)
    assert discord_oauth.read_state(state) is None


def test_discord_callback_refuses_an_unsigned_state(supabase):
    r = client.get("/auth/discord/callback", params={"code": "x", "state": "dXNlci0y"})
    assert r.headers["location"].endswith("discord_error=invalid_state")
    assert supabase == []


def test_an_alert_fires_once_until_the_price_goes_back():
    low, high = {"COAL": {"buy": 9, "sell": 20}}, {"COAL": {"buy": 11, "sell": 20}}
    alerts, payloads, changed = check_alerts([ALERT], low)
    assert changed
    assert len(payloads) == 1
    assert check_alerts(alerts, low)[1:] == ([], False)
    alerts, payloads, changed = check_alerts(alerts, high)
    assert (payloads, changed) == ([], True)
    assert len(check_alerts(alerts, low)[1]) == 1


def test_an_item_that_nobody_offers_does_not_fire():
    assert check_alerts([ALERT], {"COAL": {"buy": 0, "sell": 0}})[1:] == ([], False)
    assert check_alerts([ALERT], {})[1:] == ([], False)
