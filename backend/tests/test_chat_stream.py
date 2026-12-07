import json
import os
import tempfile

import pytest
from fastapi.testclient import TestClient

# Isolate the integration tests from the developer's database and provider keys.
_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_db.close()
os.environ["DATABASE_URL"] = "sqlite:///" + _db.name
os.environ["OPENAI_API_KEY"] = ""
os.environ["ANTHROPIC_API_KEY"] = ""

from app.main import app
from app.api import routes_chat
from app.core.config import settings
from app.services import llm


@pytest.fixture
def client():
    with TestClient(app) as client:
        login = client.post("/api/auth/login", json={"email": "demo@mira.app", "password": "mira1234"})
        client.headers["Authorization"] = "Bearer " + login.json()["access_token"]
        client.cookies.clear()
        yield client


def events(response):
    result = []
    for frame in response.text.strip().split("\n\n"):
        lines = frame.splitlines()
        result.append((lines[0][7:], json.loads(lines[1][6:])))
    return result










def test_blank_and_disabled_stream_are_not_saved(client, monkeypatch):
    before = client.get("/api/chat/history").json()
    assert client.post("/api/chat/stream", json={"message": "   "}).status_code == 422
    monkeypatch.setattr(settings, "chat_stream_enabled", False)
    assert client.post("/api/chat/stream", json={"message": "Hello"}).status_code == 404
    assert client.get("/api/chat/history").json() == before




def test_unfinished_protocol_tag_is_not_displayed():
    assert llm.parse_tags("[EMOTION: EMPATHETIC] Hello [ACTION: FIND_")[0] == "Hello"


def test_preview_token_header_is_authenticated_and_rejects_invalid_tokens(client):
    token = client.headers.pop("Authorization").removeprefix("Bearer ")
    assert client.get("/api/chat/history").status_code == 401
    assert client.get("/api/chat/history", headers={"X-Mira-Token": "invalid"}).status_code == 401
    assert client.get("/api/chat/history", headers={"X-Mira-Token": token}).status_code == 200
    response = client.post("/api/chat/stream", headers={"X-Mira-Token": token}, json={"message": "Hello"})
    assert response.status_code == 200
    assert events(response)[-1][0] == "done"




def test_import_requires_auth_and_is_idempotent(client):
    from uuid import uuid4
    email = f'test-{uuid4().hex}@example.com'
    reg = client.post('/api/auth/register', json={'name': 'Import test', 'email': email, 'password': 'password123'})
    token = reg.json()['access_token']
    headers = {'Authorization': f'Bearer {token}'}
    csv = 'Start Date,End Date,Cycle Length (Days),Period Duration (Days),Predicted Next Start Date\n2024-01-01,2024-01-03,,3,2024-02-01\n2024-02-01,,,,\n'
    preview = client.post('/api/cycle/import/preview', headers=headers, json={'csv_text': csv})
    assert preview.status_code == 200 and preview.json()['period_days'] == 4
    first = client.post('/api/cycle/import', headers=headers, json={'csv_text': csv})
    assert first.status_code == 200 and first.json()['added'] == 4
    second = client.post('/api/cycle/import', headers=headers, json={'csv_text': csv})
    assert second.json()['added'] == 0 and second.json()['unchanged'] == 4
    logs = client.get('/api/cycle/logs', headers=headers).json()
    assert len(logs) == 4
    assert {row['logged_on'] for row in logs} == {'2024-01-01', '2024-01-02', '2024-01-03', '2024-02-01'}
    ctx = client.get('/api/cycle/context', headers=headers).json()
    assert ctx['context']['recorded_period_starts'] == 2
    assert ctx['context']['last_recorded_period_start'] == '2024-02-01'
    assert client.post('/api/cycle/import', headers=headers, json={'csv_text': 'start_date,end_date,source\n2024-01-01,2024-01-05,simulated\n'}).status_code == 422


def test_invalid_csv_import_does_not_save(client):
    before = client.get('/api/cycle/logs').json()
    invalid = 'Start Date,End Date\n2024-01-01,2024-01-04\n2024-01-01,2024-01-04\n'
    assert client.post('/api/cycle/import', json={'csv_text': invalid}).status_code == 422
    assert client.get('/api/cycle/logs').json() == before














def test_preferred_provider_order(monkeypatch):
    monkeypatch.setattr(settings, 'openai_api_key', 'test-openai')
    monkeypatch.setattr(settings, 'anthropic_api_key', 'test-anthropic')
    monkeypatch.setattr(settings, 'llm_provider', 'anthropic')
    assert llm.active_engine() == 'anthropic'
    assert llm.provider_candidates(llm.active_engine()) == ['anthropic', 'openai']


def test_account_backend_workflows_and_ownership(client):
    from uuid import uuid4
    def account():
        res = client.post('/api/auth/register', json={'name': 'API Test', 'email': f'{uuid4().hex}@example.com', 'password': 'password123'})
        assert res.status_code == 201
        return {'Authorization': 'Bearer ' + res.json()['access_token']}
    a, b = account(), account()
    assert client.get('/api/auth/me', headers={'Authorization': 'Bearer invalid'}).status_code == 401
    assert client.patch('/api/auth/me', headers=a, json={'age': 25}).json()['age'] == 25
    assert client.patch('/api/auth/me', headers=a, json={'age': None}).json()['age'] is None
    log = client.post('/api/cycle/logs', headers=a, json={'logged_on': '2024-03-01', 'is_period': True, 'symptoms': ['cramps']})
    assert log.status_code == 201
    client.post('/api/cycle/logs', headers=a, json={'logged_on': '2024-03-01', 'notes': 'test'})
    logs = client.get('/api/cycle/logs', headers=a).json()
    assert len(logs) == 1 and logs[0]['symptoms'] == ['cramps'] and logs[0]['notes'] == 'test'
    client.delete('/api/cycle/logs/' + str(logs[0]['id']), headers=b)
    assert len(client.get('/api/cycle/logs', headers=a).json()) == 1
    assert not client.get('/api/cycle/logs', headers=b).json()
    contact = client.post('/api/sos/contacts', headers=a, json={'name':'Example', 'phone': '12345678'}).json()
    client.delete('/api/sos/contacts/' + str(contact['id']), headers=b)
    assert len(client.get('/api/sos/contacts', headers=a).json()) == 1
    alert = client.post('/api/sos', headers=a, json={'kind':'panic'})
    assert alert.status_code == 201 and alert.json()['delivery'] == 'not_sent'
    assert client.patch('/api/sos/alerts/' + str(alert.json()['id']) + '/resolve', headers=b).status_code == 404
    assert client.patch('/api/sos/alerts/' + str(alert.json()['id']) + '/resolve', headers=a).json()['status'] == 'resolved'
    assert client.post('/api/sos', headers=a, json={'audio_recorded':True}).status_code == 422
    booking = client.post('/api/consultations', headers=a, json={'doctor_name':'Example', 'scheduled_at':'2027-01-01T12:00:00Z'})
    assert booking.status_code == 201 and booking.json()['status'] == 'demo'
    offset_booking = client.post('/api/consultations', headers=a, json={'doctor_name':'Example', 'scheduled_at':'2027-01-01T17:30:00+05:30'})
    assert offset_booking.json()['scheduled_at'] == '2027-01-01T12:00:00Z'
    assert client.post('/api/consultations', headers=a, json={'doctor_name':'Example', 'scheduled_at':'2027-01-01T12:00:00'}).status_code == 422
    assert not client.get('/api/consultations', headers=b).json()
    assert all(not reel['verified'] for reel in client.get('/api/reels', headers=a).json())
    assert all(not clinic['verified'] for clinic in client.get('/api/clinics', headers=a).json())
    assert client.get('/api/clinics?lat=100&lng=1', headers=a).status_code == 422
    assert client.post('/api/chat', headers=a, json={'message': 'hello'}).status_code == 200
    assert len(client.get('/api/chat/history', headers=a).json()) == 2
    assert client.get('/api/chat/history', headers=b).json() == []


def test_dataset_missing_fails_closed_on_both_endpoints(client, monkeypatch):
    from app.services.gyn_dataset import NOT_AVAILABLE, OUT_OF_DOMAIN
    monkeypatch.setattr(settings, 'gyn_dataset_path', None)
    # Even if keys exist or the legacy sharing flag is sent, providers are never used.
    monkeypatch.setattr(settings, 'openai_api_key', 'not-a-real-key')
    monkeypatch.setattr(settings, 'anthropic_api_key', 'not-a-real-key')
    async def forbidden(*args, **kwargs):
        raise AssertionError('An external provider must not be called')
    monkeypatch.setattr(llm, 'call_openai', forbidden)
    monkeypatch.setattr(llm, 'call_anthropic', forbidden)
    for path in ('/api/chat', '/api/chat/stream'):
        for question, expected in [('What is PCOS?', NOT_AVAILABLE), ('How do I invest in the stock market?', OUT_OF_DOMAIN),
                                   ('What are my period records?', NOT_AVAILABLE)]:
            res = client.post(path, json={'message': question, 'share_cycle_history': True})
            result = events(res)[-1][1] if path.endswith('stream') else res.json()
            assert result['reply'] == expected and result['engine'] == 'policy'
            assert result['context_used'] == {}
    status = client.get('/api/datasets/gyn/status').json()
    assert status == {'available': False, 'mode': 'extractive', 'records': 0}


def test_emergency_guidance_has_priority_over_dataset_and_domain(client, monkeypatch):
    monkeypatch.setattr(settings, 'gyn_dataset_path', None)
    for path in ('/api/chat', '/api/chat/stream'):
        for question in ('I have chest pain; what is Python?', 'I want to kill myself', 'I feel unsafe right now'):
            res = client.post(path, json={'message': question})
            data = events(res)[-1][1] if path.endswith('stream') else res.json()
            assert data['engine'] == 'safety' and '112' in data['reply']
            assert data['action']['type'] == 'TRIGGER_SOS_OVERLAY'


def test_extractive_dataset_records_match_and_keep_source_and_limits(client, monkeypatch, tmp_path):
    from app.services.gyn_dataset import NOT_AVAILABLE, OUT_OF_DOMAIN
    path = tmp_path / 'reference.json'
    # Fictional test-only text, not medical data or clinical evidence.
    data = {'records': [{'id': 'test-01', 'source': 'Fictional test document', 'topic': 'Example PCOS',
                         'keywords': ['pcos', 'polycystic ovary syndrome'],
                         'overview': 'Example text for a test, not medical advice.',
                         'symptoms': 'Example symptom.'}]}
    path.write_text(json.dumps(data))
    monkeypatch.setattr(settings, 'gyn_dataset_path', str(path))
    for endpoint in ('/api/chat', '/api/chat/stream'):
        response = client.post(endpoint, json={'message': 'What is PCOS?'})
        answer = events(response)[-1][1] if endpoint.endswith('stream') else response.json()
        assert answer['engine'] == 'gyn_dataset'
        for value in ('Example PCOS', 'Example text for a test, not medical advice.', 'Example symptom.',
                      'Dataset limitation:', 'Possible Causes', 'Fictional test document', 'test-01'):
            assert value in answer['reply']
        assert 'not a diagnosis' in answer['reply']
        for question, expected in [('Explain endometriosis', NOT_AVAILABLE),
                                   ('Write Python code about PCOS', OUT_OF_DOMAIN),
                                   ('What is pcosaurus?', OUT_OF_DOMAIN)]:
            res = client.post(endpoint, json={'message': question})
            result = events(res)[-1][1] if endpoint.endswith('stream') else res.json()
            assert result['reply'] == expected
    assert client.get('/api/datasets/gyn/status').json()['available'] is True


def test_invalid_or_unreadable_reference_never_falls_back_to_synthetic(client, monkeypatch, tmp_path):
    from app.services.gyn_dataset import NOT_AVAILABLE
    path = tmp_path / 'bad.json'
    path.write_text(json.dumps({'records': [{'id': '1', 'topic': 'PCOS', 'keywords':['pcos'], 'overview':'Not trusted'}]}))
    monkeypatch.setattr(settings, 'gyn_dataset_path', str(path))
    assert client.get('/api/datasets/gyn/status').json()['available'] is False
    assert client.post('/api/chat', json={'message':'What is PCOS?'}).json()['reply'] == NOT_AVAILABLE
    path.unlink()
    assert client.post('/api/chat', json={'message':'What is PCOS?'}).json()['reply'] == NOT_AVAILABLE


def test_chat_does_not_display_pre_policy_history(client):
    from app.db.session import SessionLocal
    from app.models import ChatMessage, User
    from sqlalchemy import select
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == 'demo@mira.app'))
        db.add(ChatMessage(user_id=user.id, role='assistant', content='Old ungrounded reply'))
        db.commit()
    assert all(m['content'] != 'Old ungrounded reply' for m in client.get('/api/chat/history').json())


def test_followup_uses_only_current_users_prior_topic(client, monkeypatch, tmp_path):
    from app.services.gyn_dataset import NOT_AVAILABLE, OUT_OF_DOMAIN
    from uuid import uuid4
    path = tmp_path / 'gyn.json'
    path.write_text(json.dumps({'records':[{'id':'1', 'source':'test', 'topic':'PCOS',
        'keywords':['pcos'], 'symptoms':'Fictional test text.'}]}))
    monkeypatch.setattr(settings, 'gyn_dataset_path', str(path))
    def new_account():
        account = client.post('/api/auth/register', json={'name':'Example', 'email':f'{uuid4().hex}@example.com', 'password':'password123'}).json()
        return {'Authorization': 'Bearer ' + account['access_token']}
    a, b = new_account(), new_account()
    assert client.post('/api/chat', headers=a, json={'message':'What is PCOS?'}).json()['engine'] == 'gyn_dataset'
    assert 'Fictional test text.' in client.post('/api/chat', headers=a, json={'message':'What about symptoms?'}).json()['reply']
    assert client.post('/api/chat', headers=b, json={'message':'What about symptoms?'}).json()['reply'] == NOT_AVAILABLE
    assert client.post('/api/chat', headers=a, json={'message':'Explain Python'}).json()['reply'] == OUT_OF_DOMAIN
    assert client.post('/api/chat', headers=a, json={'message':'What about symptoms?'}).json()['reply'] == NOT_AVAILABLE


def test_comparison_missing_one_condition_abstains(client, monkeypatch, tmp_path):
    from app.services.gyn_dataset import NOT_AVAILABLE
    path = tmp_path / 'partial.json'
    path.write_text(json.dumps({'records': [{'id': '1', 'topic': 'PCOS', 'source':'test',
        'keywords': ['pcos'], 'overview': 'Fictional test text.'}]}))
    monkeypatch.setattr(settings, 'gyn_dataset_path', str(path))
    assert client.post('/api/chat', json={'message':'Compare PCOS and endometriosis'}).json()['reply'] == NOT_AVAILABLE


def test_fedcycle_authenticated_aggregate_and_both_chat_endpoints(client, monkeypatch, tmp_path):
    from app.services.fedcycle import summarize_csv
    sample = (b'ClientID,CycleNumber,LengthofCycle,LengthofMenses,EstimatedDayofOvulation,Notes\n'
              b'confidential-id,1,28,4,,confidential-note\n')
    summary = summarize_csv(sample)
    path = tmp_path / 'summary.json'
    path.write_text(summary.model_dump_json())
    monkeypatch.setattr(settings, 'fedcycle_summary_path', str(path))
    token = client.headers.pop('Authorization')
    assert client.get('/api/datasets/fedcycle-summary').status_code == 401
    client.headers['Authorization'] = token
    response = client.get('/api/datasets/fedcycle-summary')
    assert response.status_code == 200 and response.json()['rows'] == 1
    assert 'confidential' not in response.text
    for path in ('/api/chat', '/api/chat/stream'):
        response = client.post(path, json={'message': 'What is the FedCycle dataset?'})
        reply = events(response)[-1][1] if path.endswith('stream') else response.json()
        assert reply['engine'] == 'research_dataset' and '1 cycle rows' in reply['reply']
        assert 'confidential' not in str(reply)


def test_browser_cookie_auth_rejects_cross_origin_mutations(client):
    client.headers.pop('Authorization', None)
    login = client.post('/api/auth/login', headers={'Origin':'http://testserver'}, json={'email':'demo@mira.app','password':'mira1234'})
    assert login.status_code == 200
    assert 'HttpOnly' in login.headers['set-cookie'] and 'SameSite=strict' in login.headers['set-cookie']
    assert client.get('/api/chat/history').status_code == 200
    assert client.post('/api/chat', json={'message':'What is PCOS?'}).status_code == 403
    assert client.post('/api/chat', headers={'Origin':'https://evil.example'}, json={'message':'What is PCOS?'}).status_code == 403
    assert client.post('/api/chat', headers={'Origin':'http://testserver'}, json={'message':'What is PCOS?'}).status_code == 200
    client.cookies.clear()
    assert client.get('/api/chat/history').status_code == 401
    cross_login = client.post('/api/auth/login', headers={'Origin':'https://evil.example'}, json={'email':'demo@mira.app','password':'mira1234'})
    assert 'set-cookie' not in cross_login.headers


def test_opt_in_preview_relay_requires_token_and_preserves_ownership(client, monkeypatch):
    from uuid import uuid4
    bearer = client.headers.pop('Authorization').removeprefix('Bearer ')
    client.cookies.clear()
    payload = {'method': 'GET', 'path': '/chat/history', 'body': None, 'token': bearer}
    assert client.post('/api/_preview-relay', json=payload).status_code == 404
    monkeypatch.setattr(settings, 'preview_body_auth_enabled', True)
    assert client.post('/api/_preview-relay', json={**payload, 'token': 'invalid'}).status_code == 401
    assert client.post('/api/_preview-relay', json={**payload, 'path': '/_preview-relay'}).status_code == 400
    assert client.post('/api/_preview-relay', json={**payload, 'path': '/auth/login'}).status_code == 400
    assert client.post('/api/_preview-relay', json=payload).status_code == 200
    response = client.post('/api/_preview-relay', json={'method': 'POST', 'path': '/chat/stream',
        'body': {'message': 'What is PCOS?'}, 'token': bearer})
    assert response.status_code == 200 and response.headers['content-type'].startswith('text/event-stream')
    assert events(response)[-1][0] == 'done'
    reg = client.post('/api/auth/register', json={'name': 'Other', 'email': f'{uuid4().hex}@example.com', 'password': 'password123'})
    client.cookies.clear()
    other = reg.json()['access_token']
    history = client.post('/api/_preview-relay', json={**payload, 'token': other})
    assert history.status_code == 200 and history.json() == []
