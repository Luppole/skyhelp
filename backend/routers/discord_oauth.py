"""
Discord OAuth 2.0 integration.

Flow:
  1.  GET /auth/discord/initiate, with the Supabase access token in the Authorization header
        → returns the Discord OAuth URL for the frontend to redirect to.
          Its state names the signed-in user and carries a signature, so that nobody can
          link a Discord account to someone else.
  2.  Discord redirects the user to:
        GET /auth/discord/callback?code=…&state=…
        → exchanges code for Discord user info, upserts into
          discord_connections via Supabase REST API (service role),
          then redirects the browser to FRONTEND_URL/account?discord=connected.

Required env vars:
  DISCORD_CLIENT_ID      — your Discord application client ID
  DISCORD_CLIENT_SECRET  — your Discord application client secret
  DISCORD_REDIRECT_URI   — full callback URL, e.g. https://yourdomain.com/auth/discord/callback
                           (must match what's registered in Discord dev portal)

Optional:
  FRONTEND_URL           — where to redirect after OAuth  (default: http://localhost:5173)
  SUPABASE_URL           — fallback from VITE_SUPABASE_URL
  SUPABASE_SERVICE_ROLE_KEY
"""
import base64
import hashlib
import hmac
import os
import time
from urllib.parse import urlencode

import httpx
from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse, RedirectResponse
from starlette.requests import Request

from ..utils.supabase_auth import current_user_id, supabase_config

router = APIRouter(prefix="/auth/discord", tags=["discord"])

DISCORD_CLIENT_ID     = os.environ.get("DISCORD_CLIENT_ID", "")
DISCORD_CLIENT_SECRET = os.environ.get("DISCORD_CLIENT_SECRET", "")
FRONTEND_URL          = os.environ.get("FRONTEND_URL", "http://localhost:5173").rstrip("/")
STATE_LIFETIME        = 600  # seconds


def _signature(payload: str) -> str:
    _, key = supabase_config()
    return hmac.new(key.encode(), f"discord-state:{payload}".encode(), hashlib.sha256).hexdigest()


def sign_state(user_id: str) -> str:
    payload = f"{user_id}:{int(time.time()) + STATE_LIFETIME}"
    return base64.urlsafe_b64encode(f"{payload}:{_signature(payload)}".encode()).decode()


def read_state(state: str) -> str | None:
    """Return the user id in a state that we signed, or None when it is forged or too old."""
    try:
        payload, signature = base64.urlsafe_b64decode(state).decode().rsplit(":", 1)
        user_id, expires = payload.rsplit(":", 1)
        valid = hmac.compare_digest(signature, _signature(payload)) and int(expires) > time.time()
    except (ValueError, TypeError):
        return None
    return user_id if valid else None


def _redirect_uri(request: Request) -> str:
    """Return the Discord callback URL."""
    forced = os.environ.get("DISCORD_REDIRECT_URI", "")
    if forced:
        return forced
    scheme = "https" if request.headers.get("x-forwarded-proto") == "https" else request.url.scheme
    return f"{scheme}://{request.url.netloc}/auth/discord/callback"


# ── Initiate ─────────────────────────────────────────────────────────────────

@router.get("/initiate")
async def initiate(request: Request, user_id: str = Depends(current_user_id)):
    """Return the Discord OAuth URL for the signed-in user."""
    if not DISCORD_CLIENT_ID:
        return JSONResponse({"error": "DISCORD_CLIENT_ID not configured"}, status_code=501)

    redirect_uri = _redirect_uri(request)
    url = "https://discord.com/api/oauth2/authorize?" + urlencode({
        "client_id":     DISCORD_CLIENT_ID,
        "redirect_uri":  redirect_uri,
        "response_type": "code",
        "scope":         "identify",
        "state":         sign_state(user_id),
    })
    return JSONResponse({"url": url, "redirect_uri": redirect_uri})


# ── Callback ─────────────────────────────────────────────────────────────────

@router.get("/callback")
async def callback(
    request: Request,
    code:  str = "",
    state: str = "",
    error: str = "",
):
    """Exchange Discord authorization code → user info → Supabase upsert."""
    if error or not code:
        # The error comes from the URL, so do not repeat it back.
        reason = "access_denied" if error == "access_denied" else "missing_code"
        return RedirectResponse(f"{FRONTEND_URL}/account?discord_error={reason}")

    supabase_uid = read_state(state)
    if not supabase_uid:
        return RedirectResponse(f"{FRONTEND_URL}/account?discord_error=invalid_state")
    supabase_url, service_key = supabase_config()

    redirect_uri = _redirect_uri(request)

    async with httpx.AsyncClient(timeout=10) as client:
        # 1. Exchange code for Discord access token
        token_res = await client.post(
            "https://discord.com/api/oauth2/token",
            data={
                "client_id":     DISCORD_CLIENT_ID,
                "client_secret": DISCORD_CLIENT_SECRET,
                "grant_type":    "authorization_code",
                "code":          code,
                "redirect_uri":  redirect_uri,
            },
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        )
        if not token_res.is_success:
            return RedirectResponse(
                f"{FRONTEND_URL}/account?discord_error=token_exchange_failed"
            )

        access_token = token_res.json().get("access_token", "")

        # 2. Fetch Discord user identity
        user_res = await client.get(
            "https://discord.com/api/users/@me",
            headers={"Authorization": f"Bearer {access_token}"},
        )
        if not user_res.is_success:
            return RedirectResponse(
                f"{FRONTEND_URL}/account?discord_error=user_fetch_failed"
            )

        discord_user = user_res.json()

        # 3. Upsert into Supabase discord_connections (service-role bypass RLS)
        saved = await client.post(
            f"{supabase_url}/rest/v1/discord_connections",
            params={"on_conflict": "user_id"},
            headers={
                "apikey":        service_key,
                "Authorization": f"Bearer {service_key}",
                "Content-Type":  "application/json",
                "Prefer":        "resolution=merge-duplicates,return=minimal",
            },
            json={
                "user_id":          supabase_uid,
                "discord_id":       discord_user.get("id", ""),
                "discord_username": discord_user.get("username", ""),
                "discord_avatar":   discord_user.get("avatar", ""),
            },
        )
        if not saved.is_success:
            return RedirectResponse(f"{FRONTEND_URL}/account?discord_error=save_failed")

    return RedirectResponse(f"{FRONTEND_URL}/account?discord=connected")
