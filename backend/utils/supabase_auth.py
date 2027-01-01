"""Finds out which Supabase user sent a request."""
import os

import httpx
from fastapi import HTTPException, Request


def supabase_config() -> tuple[str, str]:
    """Return the project URL and the service role key, or answer 503 when they are not set."""
    url = (os.environ.get("SUPABASE_URL") or os.environ.get("VITE_SUPABASE_URL", "")).rstrip("/")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    if not url or not key:
        raise HTTPException(503, "Supabase is not configured")
    return url, key


async def current_user_id(request: Request) -> str:
    """Return the id of the signed-in user, checked by Supabase."""
    authorization = request.headers.get("authorization", "")
    if not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Sign in first")
    url, key = supabase_config()
    async with httpx.AsyncClient(timeout=10) as client:
        r = await client.get(
            f"{url}/auth/v1/user",
            headers={"apikey": key, "Authorization": authorization},
        )
    user_id = r.json().get("id") if r.is_success else None
    if not user_id:
        raise HTTPException(401, "Your session has expired. Sign in again")
    return user_id
