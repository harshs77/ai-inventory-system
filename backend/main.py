from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from database import connect_db, close_db
from routes import products, alerts, sales, predictions
from routes import buyers, expiry
import os

@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect_db()
    print("✅ Connected to MongoDB")
    yield
    await close_db()
    print("❌ Disconnected from MongoDB")


app = FastAPI(
    title="NexusFlow API",
    description="Inventory Intelligence Backend",
    version="2.0.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Routes ───────────────────────────────────────────────────────────────────
app.include_router(products.router,    prefix="/api/products",    tags=["Products"])
app.include_router(alerts.router,      prefix="/api/alerts",      tags=["Alerts"])
app.include_router(sales.router,       prefix="/api/sales",       tags=["Sales"])
app.include_router(predictions.router, prefix="/api/predictions", tags=["Predictions"])
app.include_router(buyers.router,      prefix="/api/buyers",      tags=["Buyers"])
app.include_router(expiry.router,      prefix="/api/expiry",      tags=["Expiry"])

origins = ["http://localhost:5173"]
frontend_url = os.getenv("FRONTEND_URL")
if frontend_url:
    origins.append(frontend_url.rstrip("/"))

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
async def root():
    return {"message": "NexusFlow API is running 🚀"}


@app.get("/health")
async def health():
    return {"status": "ok"}

