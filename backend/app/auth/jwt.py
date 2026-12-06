import hashlib
import secrets
from datetime import datetime, timedelta, timezone

from jose import JWTError, jwt

from app.config import settings

_ALGORITHM = settings.jwt_algorithm
_SECRET = settings.jwt_secret


def create_access_token(owner_id: int) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.access_token_expire_minutes)
    return jwt.encode(
        {"sub": str(owner_id), "type": "access", "exp": expire},
        _SECRET,
        algorithm=_ALGORITHM,
    )


def create_refresh_token() -> tuple[str, datetime]:
    """Returns (raw_token, expires_at). Store hash(raw_token) in DB."""
    raw = secrets.token_urlsafe(48)
    expires_at = datetime.now(timezone.utc) + timedelta(days=settings.refresh_token_expire_days)
    return raw, expires_at


def hash_token(raw: str) -> str:
    return hashlib.sha256(raw.encode()).hexdigest()


def decode_access_token(token: str) -> int:
    """Returns owner_id or raises JWTError."""
    payload = jwt.decode(token, _SECRET, algorithms=[_ALGORITHM])
    if payload.get("type") != "access":
        raise JWTError("wrong token type")
    return int(payload["sub"])
