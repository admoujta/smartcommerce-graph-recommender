import os
from dataclasses import dataclass, field
from pathlib import Path
from urllib.parse import quote_plus

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[2]


@dataclass(frozen=True)
class Settings:
    mongo_uri: str | None = field(repr=False)
    mongo_database: str
    neo4j_uri: str | None = field(repr=False)
    neo4j_user: str
    neo4j_password: str | None = field(repr=False)
    neo4j_database: str
    cors_origins: tuple[str, ...]
    shop_database: str | None = None
    secure_session_cookie: bool = False

    @classmethod
    def from_env(cls) -> "Settings":
        load_dotenv(ROOT / ".env")
        mongo_uri = os.getenv("MONGO_URI")
        host = os.getenv("MONGO_HOST")
        if host:
            user, password = os.getenv("MONGO_USERNAME"), os.getenv("MONGO_PASSWORD")
            mongo_uri = (
                f"mongodb://{quote_plus(user)}:{quote_plus(password)}@{host}/?authSource=admin"
                if user and password
                else None
            )
        return cls(
            mongo_uri=mongo_uri,
            shop_database=os.getenv("SHOP_MONGO_DATABASE") or None,
            secure_session_cookie=os.getenv("SESSION_COOKIE_SECURE", "").lower() == "true",
            mongo_database=os.getenv("MONGO_DATABASE", "smartcommerce"),
            neo4j_uri=os.getenv("NEO4J_URI"),
            neo4j_user=os.getenv("NEO4J_USERNAME", "neo4j"),
            neo4j_password=os.getenv("NEO4J_PASSWORD"),
            neo4j_database=os.getenv("NEO4J_DATABASE", "neo4j"),
            cors_origins=tuple(
                origin.strip()
                for origin in os.getenv(
                    "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
                ).split(",")
                if origin.strip()
            ),
        )
