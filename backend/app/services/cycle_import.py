"""Normalize cycle tracking CSVs. Import never infers unreported period days."""
import csv
import io
import random
from datetime import date, timedelta

MAX_CSV_CHARS = 1_000_000
MAX_ROWS = 3000
MAX_PERIOD_DAYS = 31  # data-quality limit, not a medical threshold
MAX_IMPORT_DAYS = 5000

ALIASES = {
    "start_date": "Start Date", "end_date": "End Date",
    "cycle_length_days": "Cycle Length (Days)",
    "period_duration_days": "Period Duration (Days)",
    "predicted_next_start_date": "Predicted Next Start Date",
}


def normalize_csv(content: str, today: date | None = None) -> dict:
    today = today or date.today()
    if len(content) > MAX_CSV_CHARS:
        raise ValueError("CSV is too large (maximum 1 MB).")
    reader = csv.DictReader(io.StringIO(content.lstrip("\ufeff")))
    fields = reader.fieldnames or []
    if len(fields) != len(set(fields)):
        raise ValueError("Duplicate column names are not supported.")
    normalized = "start_date" in fields
    if not normalized and "Start Date" not in fields:
        raise ValueError("CSV must contain a Start Date column.")
    get = lambda row, name: (row.get(name if normalized else ALIASES[name]) or "").strip()
    rows, errors, seen = [], [], set()
    try:
        for line, row in enumerate(reader, 2):
            if line > MAX_ROWS + 1:
                raise ValueError("CSV has too many rows (maximum 3,000).")
            if not any(v for v in row.values() if v):
                continue
            if normalized and (row.get("source") or "").strip().lower() == "simulated":
                raise ValueError("Simulated records cannot be imported into a health history.")
            try:
                start = date.fromisoformat(get(row, "start_date"))
                end_raw = get(row, "end_date")
                end = date.fromisoformat(end_raw) if end_raw else None
                predicted_raw = get(row, "predicted_next_start_date")
                predicted = date.fromisoformat(predicted_raw) if predicted_raw else None
                if start > today or (end and end > today):
                    raise ValueError("future period dates")
                if end and (end < start or (end - start).days + 1 > MAX_PERIOD_DAYS):
                    raise ValueError("invalid period date range")
                for field in ("cycle_length_days", "period_duration_days"):
                    val = ((row.get("reported_" + field) or "").strip() if normalized else get(row, field))
                    if val and (not val.replace('.', '', 1).isdigit() or float(val) <= 0):
                        raise ValueError("invalid duration")
                if start in seen:
                    raise ValueError("duplicate start date")
                seen.add(start)
                rows.append({"start_date": start.isoformat(), "end_date": end.isoformat() if end else "",
                    "reported_cycle_length_days": get(row, "cycle_length_days") if not normalized else (row.get("reported_cycle_length_days") or "").strip(),
                    "reported_period_duration_days": get(row, "period_duration_days") if not normalized else (row.get("reported_period_duration_days") or "").strip(),
                    "predicted_next_start_date": predicted.isoformat() if predicted else "",
                    "source": "observed", "warnings": []})
            except (ValueError, TypeError) as exc:
                errors.append({"row": line, "reason": str(exc)})
    except csv.Error as exc:
        raise ValueError("Invalid CSV format.") from exc
    rows.sort(key=lambda r: r["start_date"])
    previous = None
    previous_end = None
    for row in rows:
        start = date.fromisoformat(row["start_date"])
        end = date.fromisoformat(row["end_date"]) if row["end_date"] else None
        row["days_since_previous_start"] = (start - previous).days if previous else None
        row["observed_period_days"] = (end - start).days + 1 if end else None
        if not end:
            row["warnings"].append("End date missing; only the start day can be imported.")
        if previous_end and start <= previous_end:
            row["warnings"].append("Overlaps the previous period; review before import.")
        if row["days_since_previous_start"] and row["days_since_previous_start"] > 45:
            row["warnings"].append("Long gap between starts; a period may be missing.")
        if row["reported_period_duration_days"] and end:
            if float(row["reported_period_duration_days"]) != row["observed_period_days"]:
                row["warnings"].append("Reported duration differs from the date range.")
        if row["reported_cycle_length_days"] and previous:
            if float(row["reported_cycle_length_days"]) != row["days_since_previous_start"]:
                row["warnings"].append("Reported cycle length differs from the start-date interval.")
        previous, previous_end = start, end or start
    day_count = len(period_days(rows))
    if day_count > MAX_IMPORT_DAYS:
        raise ValueError("CSV contains too many period days (maximum 5,000).")
    return {"rows": rows, "errors": errors, "rows_received": len(rows) + len(errors),
            "warnings_count": sum(bool(r["warnings"]) for r in rows),
            "period_days": day_count}


def period_days(rows: list[dict]) -> set[date]:
    days = set()
    for row in rows:
        start = date.fromisoformat(row["start_date"])
        end = date.fromisoformat(row["end_date"]) if row["end_date"] else start
        days.update(start + timedelta(days=i) for i in range((end-start).days + 1))
    return days


def write_clean_csv(result: dict) -> str:
    fields = ["start_date", "end_date", "reported_cycle_length_days", "reported_period_duration_days",
              "days_since_previous_start", "observed_period_days", "predicted_next_start_date", "source", "warnings"]
    buf = io.StringIO(newline="")
    writer = csv.DictWriter(buf, fieldnames=fields)
    writer.writeheader()
    for row in result["rows"]:
        writer.writerow({**row, "warnings": " | ".join(row["warnings"])})
    return buf.getvalue()


def simulated_csv(count: int = 24, seed: int = 42) -> str:
    """Fictional examples for testing only; not fitted to real data or clinically validated."""
    rng = random.Random(seed)
    start = date(2021, 1, 1)
    buf = io.StringIO(newline="")
    writer = csv.DictWriter(buf, fieldnames=["start_date", "end_date", "source"])
    writer.writeheader()
    for _ in range(count):
        end = start + timedelta(days=rng.randint(3, 6))
        writer.writerow({"start_date": start.isoformat(), "end_date": end.isoformat(), "source": "simulated"})
        start += timedelta(days=rng.randint(25, 32))
    return buf.getvalue()
