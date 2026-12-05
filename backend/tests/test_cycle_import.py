from datetime import date, timedelta
from types import SimpleNamespace

import pytest

from app.services.cycle import last_period_start, predict, context_summary
from app.services.cycle_import import normalize_csv, period_days, simulated_csv, write_clean_csv

CSV = '''Start Date,End Date,Cycle Length (Days),Period Duration (Days),Predicted Next Start Date
2024-02-02,,32.0,,2024-03-05
2024-01-01,2024-01-05,,5.0,
2024-04-01,2024-04-05,59.0,5.0,2024-04-30
'''


def test_clean_sort_and_missing_dates():
    r = normalize_csv(CSV, today=date(2025, 1, 1))
    assert len(r['rows']) == 3 and not r['errors']
    assert r['rows'][0]['start_date'] == '2024-01-01'
    assert r['rows'][1]['observed_period_days'] is None
    assert r['rows'][1]['days_since_previous_start'] == 32
    assert r['rows'][2]['days_since_previous_start'] == 59
    assert r['warnings_count'] == 2
    assert len(period_days(r['rows'])) == 11
    cleaned = normalize_csv(write_clean_csv(r), today=date(2025, 1, 1))
    assert cleaned['period_days'] == 11
    assert cleaned['rows'][2]['reported_cycle_length_days'] == '59.0'


def test_bad_rows_and_simulation():
    data = 'Start Date,End Date\n2024-01-01,2024-01-03\n2024-01-01,2024-01-05\n2024-02-01,2024-01-31\n'
    result = normalize_csv(data, today=date(2025, 1, 1))
    assert len(result['rows']) == 1 and len(result['errors']) == 2
    assert simulated_csv() == simulated_csv() and 'simulated' in simulated_csv()
    with pytest.raises(ValueError, match='Simulated'):
        normalize_csv(simulated_csv())
    with pytest.raises(ValueError, match='Start Date'):
        normalize_csv('question,answer\na,b')
    with pytest.raises(ValueError, match='large'):
        normalize_csv('x' * 1_000_001)


def test_history_and_stale_predictions():
    today = date.today()
    old = today - timedelta(days=150)
    logs = [SimpleNamespace(logged_on=old, is_period=True, symptoms=[], mood=None, notes=None)]
    assert last_period_start(logs) == old
    assert predict(old)['has_data'] is False
    assert predict(today + timedelta(days=1))['has_data'] is False
    ctx = context_summary(predict(old), [], 'Test', logs)
    assert ctx['last_recorded_period_start'] == old.isoformat()
    assert ctx['recorded_period_starts'] == 1
