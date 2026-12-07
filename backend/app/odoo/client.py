import logging
from typing import Any

import httpx
from fastapi import Request

from app.odoo.exceptions import OdooAuthError, OdooConnectionError, OdooError

logger = logging.getLogger(__name__)

_JSONRPC = "/jsonrpc"


class OdooClient:
    """
    Async JSON-RPC client for Odoo 18.

    Uses /jsonrpc with service='object' + execute_kw.
    Authentication: common.authenticate(db, login, api_key) → uid on startup.
    """

    def __init__(self, base_url: str, api_key: str, db: str, login: str = "admin") -> None:
        self._base_url = base_url.rstrip("/")
        self._api_key = api_key
        self._db = db
        self._login = login
        self._uid: int | None = None
        self._client: httpx.AsyncClient | None = None

    async def start(self) -> None:
        self._client = httpx.AsyncClient(
            base_url=self._base_url,
            headers={"Content-Type": "application/json"},
            timeout=httpx.Timeout(connect=5.0, read=30.0, write=10.0, pool=5.0),
            limits=httpx.Limits(max_connections=10, max_keepalive_connections=5),
        )
        self._uid = await self._authenticate()
        logger.info("Odoo authenticated — uid=%s db=%s", self._uid, self._db)

    async def close(self) -> None:
        if self._client:
            await self._client.aclose()

    async def _authenticate(self) -> int:
        """Call common.authenticate to get a numeric UID from the API key."""
        payload = {
            "jsonrpc": "2.0",
            "method": "call",
            "id": 1,
            "params": {
                "service": "common",
                "method": "authenticate",
                "args": [self._db, self._login, self._api_key, {}],
            },
        }
        try:
            resp = await self._client.post(_JSONRPC, json=payload)
        except httpx.ConnectError as exc:
            raise OdooConnectionError(f"Cannot connect to Odoo: {exc}") from exc
        except httpx.TimeoutException as exc:
            raise OdooConnectionError(f"Odoo auth timed out: {exc}") from exc

        data = resp.json()
        if "error" in data:
            raise OdooAuthError(f"Odoo auth error: {data['error'].get('message')}")

        uid = data.get("result")
        if not uid:
            raise OdooAuthError(
                "Odoo authentication failed — check ODOO_LOGIN and ODOO_API_KEY"
            )
        return int(uid)

    async def call(
        self,
        model: str,
        method: str,
        args: list[Any],
        kwargs: dict[str, Any] | None = None,
    ) -> Any:
        """
        Call model.method(*args, **kwargs) via execute_kw.
        Returns the JSON-RPC `result` field directly.
        """
        if self._client is None or self._uid is None:
            raise OdooConnectionError("OdooClient not started — call start() first")

        payload = {
            "jsonrpc": "2.0",
            "method": "call",
            "id": 1,
            "params": {
                "service": "object",
                "method": "execute_kw",
                "args": [
                    self._db,
                    self._uid,
                    self._api_key,
                    model,
                    method,
                    args,
                    kwargs or {},
                ],
            },
        }

        try:
            resp = await self._client.post(_JSONRPC, json=payload)
        except httpx.ConnectError as exc:
            raise OdooConnectionError(f"Cannot connect to Odoo: {exc}") from exc
        except httpx.TimeoutException as exc:
            raise OdooConnectionError(f"Odoo request timed out: {exc}") from exc

        if not resp.is_success:
            raise OdooConnectionError(f"Odoo HTTP {resp.status_code}: {resp.text[:200]}")

        data = resp.json()

        if "error" in data:
            err = data["error"]
            message = err.get("data", {}).get("message") or err.get("message", "unknown error")
            logger.warning("Odoo RPC error — %s.%s: %s", model, method, message)
            raise OdooError(message, code=err.get("code"))

        return data["result"]


def get_odoo(request: Request) -> OdooClient:
    """FastAPI dependency — injects the shared OdooClient from app state."""
    return request.app.state.odoo
