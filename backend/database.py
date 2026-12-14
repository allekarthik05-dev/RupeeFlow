
import os
from urllib.parse import parse_qs, urlencode, urlparse, urlunparse

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base


# Load environment variables
load_dotenv()

# Read database URL
DATABASE_URL = os.getenv("DATABASE_URL")

if not DATABASE_URL:
    raise RuntimeError(
        "DATABASE_URL is missing from the .env file."
    )


def _prepare_engine_config(raw_url: str) -> tuple[str, dict]:
    """Normalize MySQL URLs and convert ssl-mode query params for PyMySQL."""
    normalized = (
        f"mysql+pymysql://{raw_url[len('mysql://'):]}"
        if raw_url.startswith("mysql://")
        else raw_url
    )

    parsed = urlparse(normalized)
    query_params = parse_qs(parsed.query, keep_blank_values=True)
    connect_args: dict = {}

    if parsed.scheme.startswith("mysql+pymysql"):
        ssl_mode_values = query_params.pop("ssl-mode", None) or query_params.pop("ssl_mode", None)
        if ssl_mode_values:
            connect_args["ssl"] = {"ssl_mode": ssl_mode_values[-1]}

    clean_query = urlencode(query_params, doseq=True)
    clean_url = urlunparse(parsed._replace(query=clean_query))
    return clean_url, connect_args


ENGINE_URL, CONNECT_ARGS = _prepare_engine_config(DATABASE_URL)

# Create database engine
engine = create_engine(
    ENGINE_URL,
    connect_args=CONNECT_ARGS,
    pool_pre_ping=True,
    pool_recycle=280,
)

# Create database sessions
SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine
)

# Base class for database models
Base = declarative_base()
