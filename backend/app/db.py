from collections.abc import Iterator

import psycopg
from fastapi import Request
from psycopg_pool import ConnectionPool


def create_pool(database_url: str) -> ConnectionPool:
    return ConnectionPool(database_url, min_size=1, max_size=5, open=True)


def get_connection(request: Request) -> Iterator[psycopg.Connection]:
    """Dependencia de FastAPI: una conexión del pool, en una transacción por request."""
    pool: ConnectionPool = request.app.state.pool
    with pool.connection() as conn:
        yield conn
