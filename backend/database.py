from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv
import os

load_dotenv()

# ── Config ───────────────────────────────────────────────────────────────────
MONGO_URL = os.getenv("MONGO_URL", "mongodb://localhost:27017")
DB_NAME   = os.getenv("DB_NAME", "nexus")

# ── Globals ──────────────────────────────────────────────────────────────────
client: AsyncIOMotorClient = None
db = None


async def connect_db():
    global client, db
    client = AsyncIOMotorClient(MONGO_URL)
    db = client[DB_NAME]
    # Create indexes for fast lookups
    await db.products.create_index("sku", unique=True)
    await db.sales.create_index("recorded_at")
    await db.alerts.create_index("created_at")


async def close_db():
    global client
    if client:
        client.close()


def get_db():
    """Return the active database instance."""
    return db