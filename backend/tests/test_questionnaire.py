import csv
import io

import pytest
from fastapi.testclient import TestClient

from app.api.routes_datasets import DATASET_KEY
from app.db.session import SessionLocal
from app.main import app
from app.models import SyntheticQuestionnaireDataset
from app.services.questionnaire import EXPECTED_MATRIX, EXPECTED_PREFIXES, export_csv, normalize, summary


def sample_csv():
    headers = [f'{prefix} Example' for prefix in EXPECTED_PREFIXES]
    for index, name in zip(list(range(10, 18)) + list(range(26, 33)), EXPECTED_MATRIX):
        headers[index] += f' [{name}]'
    values = ['example'] * 35
    values[0] = '25/11/2026 09:54:00'
    values[5] = '23/11/2026'
    values[9] = ''
    values[33] = 'Maybe, depending on privacy and data security.'
    values[34] = '=untrusted()'
    output = io.StringIO(newline='')
    writer = csv.writer(output)
    writer.writerow(headers)
    writer.writerow(values)
    return output.getvalue()


def test_normalize_missing_dates_and_safe_export():
    rows, quality = normalize(sample_csv())
    assert len(rows) == 1
    assert rows[0]['timestamp'] == '2026-11-25 09:54:00'
    assert rows[0]['last_period_start'] == '2026-11-23'
    assert rows[0]['midcycle_changes'] == ''
    assert quality['midcycle_changes_missing'] == 1
    assert quality['period_after_submission'] == 0
    assert summary(rows, quality)['dataset_type'] == 'synthetic'
    assert "'=untrusted()" in export_csv(rows)
    assert rows[0]['desired_insights'] == '=untrusted()'  # export does not mutate raw data


def test_reject_invalid_or_swapped_input():
    with pytest.raises(ValueError, match='35-column'):
        normalize('foo,bar\n1,2\n')
    with pytest.raises(ValueError, match='invalid date'):
        normalize(sample_csv().replace('23/11/2026', '30/02/2026'))
    with pytest.raises(ValueError, match='matrix'):
        normalize(sample_csv().replace('[Abdominal cramps]', '[Unknown symptom]'))


def test_api_exposes_only_aggregates():
    rows, quality = normalize(sample_csv())
    with TestClient(app) as client:
        assert client.get('/api/datasets/synthetic-questionnaire').status_code == 401
        login = client.post('/api/auth/login', json={'email': 'demo@mira.app', 'password': 'mira1234'})
        client.headers['Authorization'] = 'Bearer ' + login.json()['access_token']
        assert client.get('/api/datasets/synthetic-questionnaire').json()['available'] is False
        with SessionLocal() as db:
            db.add(SyntheticQuestionnaireDataset(dataset_key=DATASET_KEY, source_sha256='a' * 64,
                                                records=rows, summary=summary(rows, quality)))
            db.commit()
        try:
            response = client.get('/api/datasets/synthetic-questionnaire')
            data = response.json()
            assert response.status_code == 200 and data['available'] and data['rows'] == 1
            assert 'records' not in data and 'desired_insights' not in str(data)
            assert '=untrusted()' not in str(data)
        finally:
            with SessionLocal() as db:
                db.delete(db.get(SyntheticQuestionnaireDataset, DATASET_KEY))
                db.commit()
