"""
Push notification subscription management + background alert checker.

Required env vars:
  VAPID_PRIVATE_KEY   — base64url VAPID private key
  VAPID_PUBLIC_KEY    — base64url VAPID public key
  VAPID_EMAIL         — mailto:you@example.com  (for VAPID subject)
  SUPABASE_URL        — Supabase project URL
  SUPABASE_SERVICE_ROLE_KEY — Supabase service role key (to read/write push subs & alerts)
"""

import asyncio
import json
import logging
import os
from datetime import datetime, timezone

import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from ..utils.supabase_auth import current_user_id

log = logging.getLogger(__name__)
router = APIRouter(prefix="/push", tags=["push"])

# ── Helpers ──────────────────────────────────────────────────────────────────

def _supabase_headers() -> dict:
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    return {"apikey": key, "Authorization": f"Bearer {key}", "Content-Type": "application/json"}

def _supabase_url() -> str:
    return os.environ.get("SUPABASE_URL", "").rstrip("/")

def _vapid_configured() -> bool:
    return bool(
        os.environ.get("VAPID_PRIVATE_KEY")
        and os.environ.get("VAPID_PUBLIC_KEY")
        and os.environ.get("VAPID_EMAIL")
    )

# ── Schemas ───────────────────────────────────────────────────────────────────

class SubscribeRequest(BaseModel):
    subscription: dict   # PushSubscription JSON (endpoint + keys)

class UnsubscribeRequest(BaseModel):
    endpoint: str

# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.post("/subscribe")
async def push_subscribe(req: SubscribeRequest, user_id: str = Depends(current_user_id)):
    """Store a push subscription of the signed-in user."""
    base = _supabase_url()
    if not base:
        raise HTTPException(503, "Supabase not configured")

    endpoint = req.subscription.get("endpoint", "")
    if not str(endpoint).startswith("https://"):
        raise HTTPException(400, "Missing subscription endpoint")

    async with httpx.AsyncClient(timeout=10) as client:
        r = await client.post(
            f"{base}/rest/v1/push_subscriptions",
            headers={**_supabase_headers(), "Prefer": "resolution=merge-duplicates"},
            json={
                "user_id":      user_id,
                "endpoint":     endpoint,
                "subscription": req.subscription,
                "updated_at":   datetime.now(timezone.utc).isoformat(),
            },
        )
    if r.status_code not in (200, 201):
        log.warning("push subscribe error %s: %s", r.status_code, r.text[:200])
        raise HTTPException(502, "Could not save the subscription")
    return {"ok": True}


@router.post("/unsubscribe")
async def push_unsubscribe(req: UnsubscribeRequest, user_id: str = Depends(current_user_id)):
    """Remove a push subscription of the signed-in user."""
    base = _supabase_url()
    if not base:
        return {"ok": True}

    async with httpx.AsyncClient(timeout=10) as client:
        await client.delete(
            f"{base}/rest/v1/push_subscriptions",
            headers=_supabase_headers(),
            params={"user_id": f"eq.{user_id}", "endpoint": f"eq.{req.endpoint}"},
        )
    return {"ok": True}


@router.get("/vapid-public-key")
async def vapid_public_key():
    """Return the VAPID public key so the frontend can subscribe."""
    key = os.environ.get("VAPID_PUBLIC_KEY", "")
    return {"key": key, "configured": bool(key)}


# ── Background alert checker ──────────────────────────────────────────────────

async def run_alert_checker():
    """
    Background loop: every 60 s, fetch bazaar prices, then for every push
    subscription check whether the user's saved alerts have triggered.
    """

    while True:
        try:
            await _check_all_alerts()
        except Exception as exc:
            log.warning("alert checker error: %s", exc)
        await asyncio.sleep(60)


async def _check_all_alerts():
    from ..utils.hypixel import get_bazaar

    if not _vapid_configured():
        return
    base = _supabase_url()
    if not base:
        return

    # 1. Fetch bazaar prices
    bz_raw = await get_bazaar()
    price_map: dict[str, dict] = {}
    for item_id, product in bz_raw.get("products", {}).items():
        qs = product.get("quick_status", {})
        price_map[item_id] = {
            # Hypixel's sellPrice is the highest buy order, and buyPrice is the lowest sell offer.
            "buy":  float(qs.get("sellPrice", 0)),
            "sell": float(qs.get("buyPrice", 0)),
        }

    # 2. Fetch all push subscriptions
    async with httpx.AsyncClient(timeout=15) as client:
        r = await client.get(
            f"{base}/rest/v1/push_subscriptions",
            headers={**_supabase_headers(), "Prefer": "return=representation"},
            params={"select": "user_id,subscription"},
        )
        if r.status_code != 200:
            return
        subscriptions = r.json()

    # 3. Check each user's alerts once, and notify all of their devices
    devices: dict[str, list[dict]] = {}
    for row in subscriptions:
        devices.setdefault(row["user_id"], []).append(row["subscription"])
    async with httpx.AsyncClient(timeout=15) as client:
        for user_id, user_devices in devices.items():
            await _check_user_alerts(client, base, user_id, user_devices, price_map)


def check_alerts(alerts: list[dict], price_map: dict) -> tuple[list[dict], list[dict], bool]:
    """
    Compare alerts with current prices.

    Returns the updated alerts, the payloads to send, and whether anything changed.
    An alert fires once, and again only after the price has gone back.
    """
    updated, payloads, changed = [], [], False
    for alert in alerts:
        item_id   = alert.get("itemId", "")
        direction = alert.get("direction", "below")
        target    = float(alert.get("targetPrice") or 0)
        kind      = "sell" if alert.get("priceType") == "sell" else "buy"
        current   = price_map.get(item_id, {}).get(kind, 0)
        if current <= 0:  # nobody offers it now
            updated.append(alert)
            continue

        triggered = current <= target if direction == "below" else current >= target
        if triggered != bool(alert.get("triggered")):
            changed = True
            alert = {**alert, "triggered": triggered}
            if triggered:
                payloads.append({
                    "title": f"🔔 {alert.get('itemName', item_id)} alert triggered!",
                    "body":  (
                        f"Price {'dropped below' if direction == 'below' else 'rose above'} "
                        f"{target:,.0f} coins (now {current:,.0f})"
                    ),
                    "url":   "/alerts",
                    "tag":   f"alert-{item_id}",
                })
        updated.append(alert)
    return updated, payloads, changed


async def _check_user_alerts(client, base: str, user_id: str, devices: list[dict], price_map: dict):
    query = {"user_id": f"eq.{user_id}", "key": "eq.price_alerts"}
    r = await client.get(
        f"{base}/rest/v1/user_data",
        headers=_supabase_headers(),
        params={**query, "select": "data"},
    )
    if r.status_code != 200 or not r.json():
        return
    alerts = r.json()[0].get("data", [])
    if not isinstance(alerts, list):
        return

    updated, payloads, changed = check_alerts(alerts, price_map)
    if not changed:
        return
    # Save first. If this fails, sending would repeat the notification every minute.
    r = await client.patch(
        f"{base}/rest/v1/user_data",
        headers=_supabase_headers(),
        params=query,
        json={"data": updated},
    )
    if not r.is_success:
        log.warning("could not save alerts: %s", r.status_code)
        return
    for payload in payloads:
        for subscription in devices:
            await asyncio.to_thread(_send_push_sync, subscription, payload)


def _send_push_sync(subscription: dict, payload: dict) -> bool:
    try:
        from pywebpush import webpush
        webpush(
            subscription_info=subscription,
            data=json.dumps(payload),
            vapid_private_key=os.environ.get("VAPID_PRIVATE_KEY", ""),
            vapid_claims={"sub": os.environ.get("VAPID_EMAIL", "mailto:admin@skyhelper.gg")},
        )
        return True
    except Exception as exc:
        log.debug("push sync send failed: %s", exc)
        return False
