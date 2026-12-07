import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.odoo.client import OdooClient

logging.basicConfig(level=settings.log_level.upper())
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    odoo = OdooClient(
        base_url=settings.odoo_base_url,
        api_key=settings.odoo_api_key,
        db=settings.odoo_db,
        login=settings.odoo_login,
    )
    await odoo.start()
    app.state.odoo = odoo
    logger.info("Odoo client started — %s", settings.odoo_base_url)

    yield

    await odoo.close()
    logger.info("Odoo client closed")


app = FastAPI(
    title="Mohammadi Saree House — Dashboard API",
    version="1.0.0",
    docs_url="/docs" if settings.environment == "development" else None,
    redoc_url=None,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],          # tightened per-platform by the mobile app build
    allow_credentials=True,
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)

from app.auth.router import router as auth_router          # noqa: E402
from app.dashboard.router import router as dashboard_router  # noqa: E402

app.include_router(auth_router, prefix="/auth", tags=["auth"])
app.include_router(dashboard_router, prefix="/dashboard", tags=["dashboard"])


@app.get("/health", include_in_schema=False)
async def health():
    return {"status": "ok"}
