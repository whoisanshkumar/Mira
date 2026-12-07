from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError

from app.main import app


def test_ready_checks_db_without_exposing_connection_string():
    with TestClient(app) as client:
        response = client.get('/api/ready')
        assert response.status_code == 200
        assert response.json() == {'status': 'ok', 'database': 'sqlite'}


def test_ready_returns_503_when_db_unavailable():
    with TestClient(app) as client:
        with patch('app.main.engine.connect', side_effect=OperationalError('hidden', {}, Exception('secret detail'))):
            response = client.get('/api/ready')
        assert response.status_code == 503
        assert response.json() == {'detail': 'Database unavailable'}


def test_legacy_profile_columns_are_initialized():
    from sqlalchemy import create_engine, text
    from app.db.session import ensure_schema
    engine = create_engine('sqlite:///:memory:')
    with engine.begin() as conn:
        conn.execute(text('CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT)'))
        conn.execute(text('CREATE TABLE chat_messages (id INTEGER PRIMARY KEY, content TEXT)'))
        conn.execute(text("INSERT INTO users (name) VALUES ('legacy user')"))
    ensure_schema(engine)
    with engine.connect() as conn:
        row = conn.execute(text('SELECT age, allergies, conditions, medications FROM users')).one()
    assert row[0] is None and row[1:] == ('[]', '[]', '[]')
    with engine.connect() as conn:
        assert 'policy_version' in [row[1] for row in conn.execute(text('PRAGMA table_info(chat_messages)'))]
    # The migration is safe to run again.
    ensure_schema(engine)
