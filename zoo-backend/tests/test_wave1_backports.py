"""Tests for Wave 1 selective non-security backports (7ad4031, f21d857)."""
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest
from redis.exceptions import ConnectionError as RedisConnectionError

from app.core import policia
from app.core.config import Settings


def test_is_account_locked_handles_naive_utc_future_and_past():
    future_naive = (datetime.now(timezone.utc) + timedelta(minutes=15)).replace(tzinfo=None)
    past_naive = (datetime.now(timezone.utc) - timedelta(minutes=15)).replace(tzinfo=None)

    assert policia.is_account_locked(SimpleNamespace(locked_until=future_naive)) is True
    assert policia.is_account_locked(SimpleNamespace(locked_until=past_naive)) is False
    assert policia.is_account_locked(SimpleNamespace(locked_until=None)) is False


def test_policia_redis_helpers_resilient_to_connection_error():
    import asyncio

    cache = MagicMock()
    pipe = MagicMock()
    pipe.__aenter__ = AsyncMock(side_effect=RedisConnectionError("Redis down"))
    pipe.__aexit__ = AsyncMock(return_value=False)
    cache.pipeline.return_value = pipe
    cache.get = AsyncMock(side_effect=RedisConnectionError("Redis down"))
    cache.delete = AsyncMock(side_effect=RedisConnectionError("Redis down"))

    async def run():
        await policia.increment_login_failure("user@example.com", cache=cache)
        failures = await policia.get_login_failures("user@example.com", cache=cache)
        await policia.clear_login_failures("user@example.com", cache=cache)
        return failures

    assert asyncio.run(run()) == 0


def test_assemble_cors_origins_supports_json_array_and_csv():
    json_origins = '["https://zoo.example.com", "http://localhost:4200"]'
    csv_origins = "https://a.example.com, http://localhost:4200"

    assert Settings.assemble_cors_origins(json_origins) == [
        "https://zoo.example.com",
        "http://localhost:4200",
    ]
    assert Settings.assemble_cors_origins(csv_origins) == [
        "https://a.example.com",
        "http://localhost:4200",
    ]
