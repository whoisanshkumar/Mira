"""Validate and connect the supplied *synthetic* questionnaire to the configured DB.

Run from backend: .venv/bin/python scripts/connect_synthetic_questionnaire.py INPUT.csv ../private-data --confirm-synthetic
The default DB is local SQLite. DATABASE_URL determines any external destination.
"""
import argparse
import hashlib
import json
import sys
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.api.routes_datasets import DATASET_KEY
from app.db.session import Base, SessionLocal, engine, ensure_schema
from app.models import SyntheticQuestionnaireDataset
from app.services.questionnaire import export_csv, normalize, summary

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("input", type=Path)
parser.add_argument("output_directory", type=Path)
parser.add_argument("--confirm-synthetic", action="store_true", required=True,
                    help="Confirm this file is fictional, not real participant data")
args = parser.parse_args()
raw = args.input.read_bytes()
rows, quality = normalize(raw.decode("utf-8-sig"))
sha = hashlib.sha256(raw).hexdigest()
aggregates = summary(rows, quality)
args.output_directory.mkdir(parents=True, exist_ok=True)
(args.output_directory / "cleaned_synthetic_questionnaire.csv").write_text(export_csv(rows), encoding="utf-8")
(args.output_directory / "synthetic_questionnaire_report.json").write_text(json.dumps(aggregates, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
Base.metadata.create_all(bind=engine)
ensure_schema(engine)
with SessionLocal() as db:
    entry = db.get(SyntheticQuestionnaireDataset, DATASET_KEY)
    if entry is None:
        entry = SyntheticQuestionnaireDataset(dataset_key=DATASET_KEY)
        db.add(entry)
    entry.source_sha256 = sha
    entry.records = rows
    entry.summary = aggregates
    entry.updated_at = datetime.utcnow()
    db.commit()
print(f"Connected {len(rows)} synthetic rows. Missing Q8: {quality['midcycle_changes_missing']}; period after submission: {quality['period_after_submission']}.")
