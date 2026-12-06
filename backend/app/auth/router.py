from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from passlib.context import CryptContext
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import get_current_owner
from app.auth.jwt import create_access_token, create_refresh_token, hash_token
from app.auth.models import OwnerUser, RefreshToken
from app.auth.schemas import (
    AccessTokenResponse,
    LoginRequest,
    OwnerResponse,
    RefreshRequest,
    SetupRequest,
    TokenResponse,
)
from app.database import get_db

router = APIRouter()
_pwd = CryptContext(schemes=["bcrypt"], deprecated="auto")


@router.post("/setup", response_model=OwnerResponse, status_code=status.HTTP_201_CREATED)
async def setup(body: SetupRequest, db: AsyncSession = Depends(get_db)):
    """Create the first owner account. Fails if any owner already exists."""
    count = await db.scalar(select(func.count()).select_from(OwnerUser))
    if count and count > 0:
        raise HTTPException(status.HTTP_409_CONFLICT, "Owner account already exists")

    owner = OwnerUser(
        email=body.email,
        name=body.name,
        hashed_password=_pwd.hash(body.password),
    )
    db.add(owner)
    await db.commit()
    await db.refresh(owner)
    return owner


@router.post("/login", response_model=TokenResponse)
async def login(body: LoginRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(OwnerUser).where(OwnerUser.email == body.email))
    owner = result.scalar_one_or_none()

    if owner is None or not _pwd.verify(body.password, owner.hashed_password):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid email or password")
    if not owner.is_active:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Account disabled")

    raw_refresh, expires_at = create_refresh_token()
    db.add(RefreshToken(
        owner_id=owner.id,
        token_hash=hash_token(raw_refresh),
        expires_at=expires_at,
    ))
    await db.commit()

    return TokenResponse(
        access_token=create_access_token(owner.id),
        refresh_token=raw_refresh,
    )


@router.post("/refresh", response_model=AccessTokenResponse)
async def refresh(body: RefreshRequest, db: AsyncSession = Depends(get_db)):
    token_hash = hash_token(body.refresh_token)
    result = await db.execute(
        select(RefreshToken).where(
            RefreshToken.token_hash == token_hash,
            RefreshToken.revoked_at.is_(None),
            RefreshToken.expires_at > datetime.now(timezone.utc),
        )
    )
    token = result.scalar_one_or_none()
    if token is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired refresh token")

    return AccessTokenResponse(access_token=create_access_token(token.owner_id))


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(
    body: RefreshRequest,
    db: AsyncSession = Depends(get_db),
    _owner: OwnerUser = Depends(get_current_owner),
):
    token_hash = hash_token(body.refresh_token)
    result = await db.execute(
        select(RefreshToken).where(RefreshToken.token_hash == token_hash)
    )
    token = result.scalar_one_or_none()
    if token:
        token.revoked_at = datetime.now(timezone.utc)
        await db.commit()


@router.get("/me", response_model=OwnerResponse)
async def me(owner: OwnerUser = Depends(get_current_owner)):
    return owner
