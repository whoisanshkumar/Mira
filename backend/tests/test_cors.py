import os
import subprocess
import sys


def test_preview_cors_credentials_are_scoped_and_default_is_not_credentialed():
    script = '''
from fastapi.testclient import TestClient
from app.main import app
client = TestClient(app)
r = client.options('/api/auth/login', headers={'Origin': 'https://mira-example.vercel.app', 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type,x-mira-token'})
print(r.status_code, r.headers.get('access-control-allow-origin'), r.headers.get('access-control-allow-credentials'))
r = client.options('/api/auth/login', headers={'Origin': 'https://unrelated.example', 'Access-Control-Request-Method': 'POST'})
print(r.status_code)
'''
    env = {**os.environ, 'DATABASE_URL': 'sqlite:///:memory:',
           'CORS_ORIGINS': 'https://mira-example.vercel.app', 'CORS_ORIGIN_REGEX': ''}
    result = subprocess.run([sys.executable, '-c', script], env=env, capture_output=True, text=True, check=True)
    assert result.stdout.splitlines() == ['200 https://mira-example.vercel.app true', '400']
    env['CORS_ORIGINS'] = '*'
    result = subprocess.run([sys.executable, '-c', script], env=env, capture_output=True, text=True, check=True)
    assert result.stdout.splitlines()[0].endswith('None')
