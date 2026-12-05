import json

import pytest

from app.services.fedcycle import summarize_csv, research_reply
from app.services.gyn_dataset import NOT_AVAILABLE
from app.core.config import settings
from app.api.routes_chat import make_reply


def csv_bytes():
    return (b'ClientID,CycleNumber,LengthofCycle,LengthofMenses,EstimatedDayofOvulation,Medvitexplain\n'
            b'private-id,1,20,4,14,private-medication\n'
            b'private-id,1,30,,NA,other-private-information\n'
            b'private-id-2,2,bad,5,12,private-information\n')


def test_summary_is_aggregate_and_counts_missing_and_duplicates():
    summary = summarize_csv(csv_bytes()).model_dump()
    assert summary == {'rows': 3, 'unique_client_ids': 2, 'missing_client_ids': 0,
                       'duplicate_client_cycle_rows': 1, 'cycle_length_numeric_rows': 2,
                       'cycle_length_missing_or_invalid': 1, 'cycle_length_mean_days': 25.0,
                       'menses_length_missing': 1, 'estimated_ovulation_missing': 1}
    assert 'private' not in json.dumps(summary)


def test_csv_validates_headers_rows_and_limits():
    with pytest.raises(ValueError): summarize_csv(b'ClientID,other\n1,2\n')
    with pytest.raises(ValueError): summarize_csv(b'ClientID,CycleNumber,LengthofCycle,LengthofMenses,EstimatedDayofOvulation\n1,1,30\n')
    with pytest.raises(ValueError): summarize_csv(b'x' * 5_000_001)
    with pytest.raises(ValueError): summarize_csv(b'\xff')


def test_research_reply_only_answers_specific_overview_questions(tmp_path, monkeypatch):
    path = tmp_path / 'aggregate.json'
    path.write_text(summarize_csv(csv_bytes()).model_dump_json())
    monkeypatch.setattr(settings, 'fedcycle_summary_path', str(path))
    result = make_reply('What is the FedCycle dataset?')
    assert result.engine == 'research_dataset' and '3 cycle rows' in result.reply
    assert '25.00 days' in result.reply and 'not a population norm' in result.reply
    assert 'private' not in result.reply
    for question in ('Does FedCycle mean I have PCOS?', 'Using FedCycle recommend medication',
                     'What is the FedCycle dataset? I have chest pain', 'Write Python code for FedCycle'):
        result = make_reply(question)
        assert result.engine != 'research_dataset'
    assert make_reply('What is the FedCycle dataset? I have chest pain').engine == 'safety'
    assert make_reply('Does FedCycle mean I have PCOS?').reply == NOT_AVAILABLE


def test_missing_or_invalid_summary_fails_safely(tmp_path, monkeypatch):
    path = tmp_path / 'missing.json'
    monkeypatch.setattr(settings, 'fedcycle_summary_path', str(path))
    assert 'not connected' in research_reply('What is the FedCycle dataset?')
    path.write_text('{"rows":1, "secret":"should-not-be-exposed"}')
    assert 'not connected' in research_reply('What is the FedCycle dataset?')
