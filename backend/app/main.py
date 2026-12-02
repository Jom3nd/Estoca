"""FastAPI application entry point."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.auth.router import router as auth_router
from app.core.config import settings
from app.core.database import Base, engine
from app.core.exceptions import DomainError
from app.models import Customer, Movement, Notice, Order, OrderItem, OrderStatusHistory, Product, Proposal, ProposalItem, User
from app.routers import customers, health, notices, orders, products, proposals, reports, stock


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="Estoca API",
    version="1.0.0",
    description="API de gestão de estoque, clientes, propostas e pedidos.",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.backend_cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept", "Origin"],
)


@app.exception_handler(DomainError)
async def domain_error_handler(_: Request, exc: DomainError):
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})


app.include_router(auth_router, prefix="/api/v1")
for api_router in (
    customers.router,
    health.router,
    notices.router,
    orders.router,
    products.router,
    proposals.router,
    reports.router,
    stock.router,
):
    app.include_router(api_router, prefix="/api/v1")


@app.get("/", include_in_schema=False)
def root():
    return {"message": "Estoca API está rodando", "version": app.version}


@app.get("/health", include_in_schema=False)
def health_check():
    return {"status": "ok", "service": "Estoca API"}
