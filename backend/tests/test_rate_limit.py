import pytest
from fastapi.testclient import TestClient

from app.core.guardrails import limiter
from app.main import app

# A PII query is rejected with 400 before any AI or database work, but it still counts
# toward the rate limit, so it is a free way to test the limiter.
PII_BODY = {"query": "Renew CNIC 17301-1234567-1"}


@pytest.fixture(autouse=True)
def fresh_limiter():
    limiter.reset()
    yield
    limiter.reset()


def _post(client, **headers):
    return client.post("/api/query", json=PII_BODY, headers=headers).status_code


def test_16th_request_from_one_visitor_gets_429():
    client = TestClient(app)
    codes = [_post(client, **{"X-Forwarded-For": "10.1.1.1"}) for _ in range(16)]
    assert codes[:15] == [400] * 15
    assert codes[15] == 429


def test_different_visitors_behind_the_same_proxy_have_their_own_limit():
    client = TestClient(app)
    for _ in range(16):
        _post(client, **{"X-Forwarded-For": "10.1.1.1"})
    # Same proxy address (testclient), different visitor address in the header.
    assert _post(client, **{"X-Forwarded-For": "10.2.2.2"}) == 400


def test_cloudflare_header_is_used_before_x_forwarded_for():
    client = TestClient(app)
    for _ in range(16):
        _post(client, **{"CF-Connecting-IP": "10.3.3.3", "X-Forwarded-For": "10.4.4.4"})
    assert _post(client, **{"CF-Connecting-IP": "10.3.3.3", "X-Forwarded-For": "10.5.5.5"}) == 429
    assert _post(client, **{"CF-Connecting-IP": "10.6.6.6", "X-Forwarded-For": "10.4.4.4"}) == 400
