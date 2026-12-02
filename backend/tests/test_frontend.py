import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.frontend import mount_frontend


@pytest.fixture
def client(tmp_path):
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text("<html>spa</html>")
    (dist / "assets" / "app.js").write_text("console.log(1)")
    (tmp_path / "secret.txt").write_text("no")

    app = FastAPI()
    mount_frontend(app, dist)
    return TestClient(app)


def test_serves_static_file(client):
    assert client.get("/assets/app.js").text == "console.log(1)"


def test_unknown_route_falls_back_to_index(client):
    assert client.get("/stock").text == "<html>spa</html>"


def test_does_not_serve_files_outside_dist(client):
    assert client.get("/..%2Fsecret.txt").text == "<html>spa</html>"


def test_unknown_api_route_returns_404(client):
    assert client.get("/api/missing").status_code == 404
