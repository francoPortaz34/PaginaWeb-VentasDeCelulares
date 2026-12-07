from contextlib import contextmanager

from tests.test_auth import client  # noqa: F401 - fixture


def test_health_checks_the_database(client):  # noqa: F811
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


class BrokenPool:
    @contextmanager
    def connection(self, timeout=None):
        raise TimeoutError("sin conexión")
        yield


def test_health_fails_when_the_database_is_down(client):  # noqa: F811
    client.app.state.pool = BrokenPool()

    response = client.get("/api/health")

    assert response.status_code == 503
    assert response.json() == {"status": "error"}
