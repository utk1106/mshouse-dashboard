from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.jwt import decode_access_token
from app.auth.models import OwnerUser
from app.database import get_db

_bearer = HTTPBearer()


async def get_current_owner(
    credentials: HTTPAuthorizationCredentials = Depends(_bearer),
    db: AsyncSession = Depends(get_db),
) -> OwnerUser:
    exc = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired token",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        owner_id = decode_access_token(credentials.credentials)
    except JWTError:
        raise exc

    result = await db.execute(select(OwnerUser).where(OwnerUser.id == owner_id))
    owner = result.scalar_one_or_none()
    if owner is None or not owner.is_active:
        raise exc
    return owner
