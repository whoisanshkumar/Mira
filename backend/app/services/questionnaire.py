"""Normalize a synthetic questionnaire for a separate demo dataset.

Questionnaire responses are untrusted data, not clinical facts or model prompts.
"""
import csv
import io
import re
from collections import Counter
from datetime import datetime

FIELDS = [
    "timestamp", "age_group", "age_at_first_period", "cycle_regularity", "average_cycle_length",
    "last_period_start", "last_period_duration", "physical_changes", "premenstrual_changes",
    "midcycle_changes", "frequency_cramps", "frequency_back_pain", "frequency_bloating",
    "frequency_breast_tenderness", "frequency_headaches", "frequency_fatigue", "frequency_acne",
    "frequency_digestive_changes", "diagnosed_conditions", "cycle_emotional_change",
    "emotional_experiences", "stronger_emotional_reactions", "confidence_social_effects",
    "sleep_concentration_energy", "cravings_appetite", "lifestyle_factors",
    "frequency_missed_periods", "frequency_excess_hair", "frequency_persistent_acne",
    "frequency_weight_changes", "frequency_hair_fall", "frequency_severe_pain",
    "frequency_unusual_fatigue", "tracking_comfort", "desired_insights",
]
EXPECTED_PREFIXES = ["Timestamp", "Q1.", "Q2.", "Q3.", "Q4.", "Q5.", "Q5 (Continued).", "Q6.", "Q7.", "Q8."] + ["Q9."] * 8 + [f"Q{i}." for i in range(10, 18)] + ["Q18."] * 7 + ["Q19.", "Q20."]
# Matching the full questions prevents silently assigning values to wrong fields
# if a CSV has swapped question columns (especially the Q9/Q18 matrices).
EXPECTED_MATRIX = ["Abdominal cramps", "Lower back pain", "Bloating", "Breast tenderness", "Headaches", "Fatigue", "Acne", "Digestive changes", "Delayed or missed periods", "Excessive facial or body hair growth", "Persistent acne", "Unexplained weight changes", "Excessive hair fall", "Severe menstrual pain", "Unusual fatigue"]
MAX_BYTES = 2_000_000
MAX_ROWS = 5000


def normalize(content: str) -> tuple[list[dict], dict]:
    if len(content.encode("utf-8")) > MAX_BYTES:
        raise ValueError("CSV is too large (maximum 2 MB).")
    reader = csv.DictReader(io.StringIO(content.lstrip("\ufeff")))
    headers = reader.fieldnames or []
    if len(headers) != len(FIELDS) or len(set(headers)) != len(headers):
        raise ValueError("Expected the original 35-column questionnaire format.")
    if any(not col.startswith(prefix) for col, prefix in zip(headers, EXPECTED_PREFIXES)):
        raise ValueError("Questionnaire columns are missing or out of order.")
    matrix_headers = headers[10:18] + headers[26:33]
    if any(f"[{name}]" not in col for col, name in zip(matrix_headers, EXPECTED_MATRIX)):
        raise ValueError("Questionnaire matrix columns are missing or out of order.")
    rows, chronology_flags, missing_q8 = [], 0, 0
    try:
        for line, row in enumerate(reader, 2):
            if line > MAX_ROWS + 1:
                raise ValueError("Too many questionnaire rows.")
            if None in row or any(value is None for value in row.values()):
                raise ValueError(f"Row {line} has the wrong number of columns.")
            values = {key: row[col].strip() for key, col in zip(FIELDS, headers)}
            try:
                timestamp = datetime.strptime(values["timestamp"], "%d/%m/%Y %H:%M:%S") if values["timestamp"] else None
                period = datetime.strptime(values["last_period_start"], "%d/%m/%Y").date() if values["last_period_start"] else None
            except ValueError as exc:
                raise ValueError(f"Row {line} contains an invalid date.") from exc
            if timestamp and period and period > timestamp.date():
                chronology_flags += 1
            if not values["midcycle_changes"]:
                missing_q8 += 1
            values["timestamp"] = timestamp.isoformat(sep=" ") if timestamp else ""
            values["last_period_start"] = period.isoformat() if period else ""
            rows.append(values)
    except csv.Error as exc:
        raise ValueError("Invalid questionnaire CSV.") from exc
    if not rows:
        raise ValueError("Questionnaire is empty.")
    return rows, {"rows": len(rows), "midcycle_changes_missing": missing_q8,
                  "period_after_submission": chronology_flags}


def summary(rows: list[dict], quality: dict) -> dict:
    # Aggregates are for a demonstration only; no individual row is returned.
    counts = Counter(r["tracking_comfort"] or "Not answered" for r in rows)
    return {"dataset_type": "synthetic", "rows": len(rows), "quality": quality,
            "tracking_comfort": [{"label": label, "count": count} for label, count in counts.most_common()]}


def export_csv(rows: list[dict]) -> str:
    out = io.StringIO(newline="")
    fields = ["source"] + FIELDS
    writer = csv.DictWriter(out, fieldnames=fields)
    writer.writeheader()
    for row in rows:
        # Spreadsheet programs can execute formula-like text; neutralize on export.
        safe = {key: ("'" + value if value and re.match(r"^[\s]*[=+@\-\t\r]", value) else value)
                for key, value in row.items()}
        writer.writerow({"source": "synthetic", **safe})
    return out.getvalue()
