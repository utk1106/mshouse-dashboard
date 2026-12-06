import logging
from typing import Any

import httpx
from fastapi import Request

from app.odoo.exceptions import OdooAuthError, OdooConnectionError, OdooError

logger = logging.getLogger(__name__)

_CALL_KW = "/web/dataset/call_kw"


class OdooClient:
    """
    Async JSON-RPC 2.0 client for Odoo /web/dataset/call_kw.

    Uses Bearer token (API key) authentication.  The httpx.AsyncClient is
    created once at startup and shared across all requests — connection pooling
    is handled by httpx internally.
    """

    def __init__(self, base_url: str, api_key: str, db: str) -> None:
        self._base_url = base_url.rstrip("/")
        self._api_key = api_key
        self._db = db
        self._client: httpx.AsyncClient | None = None

    async def start(self) -> None:
        self._client = httpx.AsyncClient(
            base_url=self._base_url,
            headers={
                "Authorization": f"Bearer {self._api_key}",
                "Content-Type": "application/json",
                "X-Odoo-Database": self._db,
            },
            timeout=httpx.Timeout(connect=5.0, read=30.0, write=10.0, pool=5.0),
            limits=httpx.Limits(max_connections=10, max_keepalive_connections=5),
        )

    async def close(self) -> None:
        if self._client:
            await self._client.aclose()

    async def call(
        self,
        model: str,
        method: str,
        args: list[Any],
        kwargs: dict[str, Any] | None = None,
    ) -> Any:
        """
        Call model.method(*args, **kwargs) on the Odoo server.
        Returns the JSON-RPC `result` field directly.
        Raises OdooError subclasses on failure.
        """
        if self._client is None:
            raise OdooConnectionError("OdooClient not started — call start() first")

        payload = {
            "jsonrpc": "2.0",
            "method": "call",
            "id": 1,
            "params": {
                "model": model,
                "method": method,
                "args": args,
                "kwargs": kwargs or {},
            },
        }

        try:
            resp = await self._client.post(_CALL_KW, json=payload)
        except httpx.ConnectError as exc:
            raise OdooConnectionError(f"Cannot connect to Odoo: {exc}") from exc
        except httpx.TimeoutException as exc:
            raise OdooConnectionError(f"Odoo request timed out: {exc}") from exc

        if resp.status_code == 401:
            raise OdooAuthError("Odoo rejected the API key — check /api/prod/odoo_api_key in SSM")

        if not resp.is_success:
            raise OdooConnectionError(f"Odoo HTTP {resp.status_code}: {resp.text[:200]}")

        data = resp.json()

        if "error" in data:
            err = data["error"]
            code = err.get("code")
            message = err.get("data", {}).get("message") or err.get("message", "unknown error")
            logger.warning("Odoo RPC error %s — %s.%s: %s", code, model, method, message)
            raise OdooError(message, code=code)

        return data["result"]


def get_odoo(request: Request) -> OdooClient:
    """FastAPI dependency — injects the shared OdooClient from app state."""
    return request.app.state.odoo
