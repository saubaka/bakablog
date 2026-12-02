import io
import re

import pytest
from PIL import Image

from app import create_app

PASSWORD = 'correct-horse-battery'


@pytest.fixture()
def app(tmp_path, monkeypatch):
    monkeypatch.setenv('BLOG_DATA', str(tmp_path))
    app = create_app({'TESTING': True, 'SETUP_TOKEN': 'test-token', 'SECRET_KEY': 'x' * 32, 'SAMPLE_POST': False})
    return app


@pytest.fixture()
def client(app):
    return app.test_client()


def csrf_of(client, url='/admin/login'):
    html = client.get(url).get_data(as_text=True)
    m = re.search(r'name="csrf" value="([^"]+)"', html) or re.search(r'name="csrf" content="([^"]+)"', html)
    return m.group(1)


@pytest.fixture()
def admin(client):
    """A logged-in client; returns a helper for API calls with the CSRF header."""
    token = csrf_of(client, '/admin/setup')
    r = client.post('/admin/setup', data={'csrf': token, 'token': 'test-token', 'username': 'sau', 'password': PASSWORD, 'password2': PASSWORD})
    assert r.status_code == 302
    shell = client.get('/admin/').get_data(as_text=True)
    csrf = re.search(r'name="csrf" content="([^"]+)"', shell).group(1)

    class Api:
        def __getattr__(self, method):
            def call(url, json=None, **kw):
                headers = {'X-CSRF-Token': csrf}
                return getattr(client, method)('/admin/api' + url, json=json, headers=headers, **kw)
            return call
    api = Api()
    api.csrf = csrf
    api.client = client
    return api


def png_bytes(w=800, h=500, color=(77, 168, 240)):
    buf = io.BytesIO()
    Image.new('RGB', (w, h), color).save(buf, 'PNG')
    buf.seek(0)
    return buf
