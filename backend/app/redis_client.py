"""Redis client for refresh token storage and rate limiting."""

import os
import redis as redis_lib


def get_redis():
    """Get a Redis connection using URL from environment or defaults."""
    url = os.getenv("REDIS_URL", "redis://localhost:6379/0")
    r = redis_lib.from_url(url, decode_responses=True)
    return r


redis = get_redis()