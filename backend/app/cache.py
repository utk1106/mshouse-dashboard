import asyncio
import time
from collections.abc import Awaitable, Callable
from functools import wraps
from typing import Any


class TTLCache:
    """
    Simple in-memory TTL cache safe for async use.
    Keys are arbitrary hashable values; values are (result, expires_at).
    """

    def __init__(self) -> None:
        self._store: dict[Any, tuple[Any, float]] = {}
        self._lock = asyncio.Lock()

    async def get(self, key: Any) -> tuple[bool, Any]:
        async with self._lock:
            entry = self._store.get(key)
            if entry is None:
                return False, None
            value, expires_at = entry
            if time.monotonic() > expires_at:
                del self._store[key]
                return False, None
            return True, value

    async def set(self, key: Any, value: Any, ttl: int) -> None:
        async with self._lock:
            self._store[key] = (value, time.monotonic() + ttl)

    async def invalidate(self, key: Any) -> None:
        async with self._lock:
            self._store.pop(key, None)


# Module-level singleton — shared across all requests within a process.
cache = TTLCache()


def cached(ttl: int, key_fn: Callable[..., Any] | None = None):
    """
    Decorator for async functions. Caches the return value for `ttl` seconds.
    `key_fn(*args, **kwargs)` builds the cache key; defaults to (func.__name__, args, frozenset(kwargs.items())).
    """

    def decorator(func: Callable[..., Awaitable[Any]]):
        @wraps(func)
        async def wrapper(*args: Any, **kwargs: Any) -> Any:
            if key_fn is not None:
                key = key_fn(*args, **kwargs)
            else:
                key = (func.__name__, args, frozenset(kwargs.items()))

            hit, value = await cache.get(key)
            if hit:
                return value

            result = await func(*args, **kwargs)
            await cache.set(key, result, ttl)
            return result

        return wrapper

    return decorator
