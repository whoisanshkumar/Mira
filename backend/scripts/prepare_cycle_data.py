"""Create cleaned and fictional CSVs without modifying the original.

Usage (from repository root):
    backend/.venv/bin/python backend/scripts/prepare_cycle_data.py INPUT.csv private-data
"""
import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.services.cycle_import import normalize_csv, simulated_csv, write_clean_csv

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("input", type=Path)
parser.add_argument("output_directory", type=Path)
args = parser.parse_args()
result = normalize_csv(args.input.read_text(encoding="utf-8-sig"))
args.output_directory.mkdir(parents=True, exist_ok=True)
(args.output_directory / "cleaned_cycle_data.csv").write_text(write_clean_csv(result), encoding="utf-8")
(args.output_directory / "simulated_cycle_data.csv").write_text(simulated_csv(), encoding="utf-8")
report = {"rows_received": result["rows_received"], "valid_rows": len(result["rows"]),
          "invalid_rows": len(result["errors"]), "records_with_warnings": result["warnings_count"],
          "observed_period_days": result["period_days"], "errors": result["errors"],
          "simulation": "24 fictional records, independently generated with seed 42; not clinical data"}
(args.output_directory / "cleaning_report.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
print(json.dumps(report, indent=2))
