import json

import pytest

from app.api.routes_chat import make_reply
from app.core.config import settings
from app.services.gyn_dataset import NOT_AVAILABLE
from app.services.pcos_dataset import load_summary, research_reply, summarize_csv


def example():
    return (b'Sl. No,Patient File No.,PCOS (Y/N),I   beta-HCG(mIU/mL),II    beta-HCG(mIU/mL),AMH(ng/mL)\n'
            b'1,secret-patient-id,1,1,2,bad\n'
            b'2,secret-patient-id-2,0,3,,4\n')


def test_private_summary_and_data_quality():
    result = summarize_csv(example()).model_dump()
    assert result == {'rows': 2, 'missing_or_invalid_pcos_label': 0,
                      'missing_or_invalid_beta_hcg_1': 0, 'missing_or_invalid_beta_hcg_2': 1,
                      'missing_or_invalid_amh': 1}
    assert 'secret' not in json.dumps(result)


def test_rejects_bad_csv():
    for csv in (b'wrong,headers\n1,2', example() + b'broken,row\n', b'\xff', b'x' * 2_000_001):
        with pytest.raises(ValueError):
            summarize_csv(csv)


def test_chat_only_overview_and_fails_closed(tmp_path, monkeypatch):
    path = tmp_path / 'summary.json'
    monkeypatch.setattr(settings, 'pcos_summary_path', str(path))
    assert load_summary() is None
    assert 'not connected' in research_reply('What is the PCOS dataset?')
    path.write_text(summarize_csv(example()).model_dump_json())
    reply = make_reply('What is the PCOS infertility dataset?')
    assert reply.engine == 'research_dataset'
    assert '2 rows' in reply.reply and 'not diagnostic' in reply.reply
    assert 'secret' not in reply.reply
    assert make_reply('Does the PCOS dataset mean I have PCOS?').reply == NOT_AVAILABLE
    assert make_reply('What is the PCOS dataset? I have chest pain').engine == 'safety'
    path.write_text('{"rows": 2, "patient": "secret"}')
    assert load_summary() is None
