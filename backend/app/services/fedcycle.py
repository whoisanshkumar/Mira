"""Privacy-preserving descriptive summary of a FedCycle-format dataset.

No participant rows, IDs, demographics, or free-text medical fields are saved.
The file is observational data, not clinical guidance or a prediction model.
"""
from __future__ import annotations

import csv
import io
import json
import logging
import re
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from pathlib import Path

from pydantic import BaseModel, ConfigDict, Field, ValidationError

from app.core.config import settings

logger = logging.getLogger(__name__)
REQUIRED = {"ClientID", "CycleNumber", "LengthofCycle", "LengthofMenses", "EstimatedDayofOvulation"}
MISSING = {"", "na", "n/a", "null", "nan", "."}
MAX_BYTES = 5_000_000
MAX_ROWS = 100_000


class FedCycleSummary(BaseModel):
    model_config = ConfigDict(extra="forbid")
    rows: int = Field(ge=1, le=MAX_ROWS)
    unique_client_ids: int = Field(ge=0, le=MAX_ROWS)
    missing_client_ids: int = Field(ge=0, le=MAX_ROWS)
    duplicate_client_cycle_rows: int = Field(ge=0, le=MAX_ROWS)
    cycle_length_numeric_rows: int = Field(ge=0, le=MAX_ROWS)
    cycle_length_missing_or_invalid: int = Field(ge=0, le=MAX_ROWS)
    cycle_length_mean_days: float | None = Field(default=None, ge=1, le=366, allow_inf_nan=False)
    menses_length_missing: int = Field(ge=0, le=MAX_ROWS)
    estimated_ovulation_missing: int = Field(ge=0, le=MAX_ROWS)


def _missing(value: str) -> bool:
    return value.strip().lower() in MISSING


def summarize_csv(content: bytes) -> FedCycleSummary:
    if len(content) > MAX_BYTES:
        raise ValueError("CSV exceeds the 5 MB limit")
    try:
        text = content.decode("utf-8-sig")
        reader = csv.DictReader(io.StringIO(text, newline=""), strict=True)
        headers = reader.fieldnames or []
        if len(headers) != len(set(headers)) or not REQUIRED.issubset(headers):
            raise ValueError("CSV is missing required FedCycle columns or has duplicate headers")
        clients, keys = set(), set()
        rows = missing_ids = duplicates = missing_menses = missing_ovulation = invalid_length = 0
        lengths: list[Decimal] = []
        for row in reader:
            rows += 1
            if rows > MAX_ROWS or None in row or any(v is None for v in row.values()):
                raise ValueError("CSV contains too many rows or a malformed row")
            client, cycle = row["ClientID"].strip(), row["CycleNumber"].strip()
            if _missing(client):
                missing_ids += 1
            else:
                clients.add(client)
                if not _missing(cycle):
                    key = (client, cycle)
                    if key in keys:
                        duplicates += 1
                    keys.add(key)
            missing_menses += _missing(row["LengthofMenses"])
            missing_ovulation += _missing(row["EstimatedDayofOvulation"])
            try:
                value = Decimal(row["LengthofCycle"].strip())
                if not value.is_finite() or value < 1 or value > 366:
                    raise InvalidOperation
                lengths.append(value)
            except (InvalidOperation, ValueError):
                invalid_length += 1
    except (UnicodeError, csv.Error) as exc:
        raise ValueError("Invalid UTF-8 CSV") from exc
    if not rows:
        raise ValueError("CSV has no data rows")
    mean = float((sum(lengths) / len(lengths)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)) if lengths else None
    return FedCycleSummary(rows=rows, unique_client_ids=len(clients), missing_client_ids=missing_ids,
                           duplicate_client_cycle_rows=duplicates, cycle_length_numeric_rows=len(lengths),
                           cycle_length_missing_or_invalid=invalid_length, cycle_length_mean_days=mean,
                           menses_length_missing=missing_menses, estimated_ovulation_missing=missing_ovulation)


def load_summary() -> FedCycleSummary | None:
    if not settings.fedcycle_summary_path:
        return None
    try:
        with Path(settings.fedcycle_summary_path).open("rb") as file:
            data = file.read(32_769)
        if len(data) > 32_768:
            raise ValueError("summary exceeds 32 KB")
        return FedCycleSummary.model_validate_json(data)
    except FileNotFoundError:
        return None
    except (OSError, ValueError, ValidationError):
        logger.warning("FedCycle summary unavailable or invalid")
        return None


# Only explicitly named dataset-overview requests, not treatment, personal questions,
# or general health questions, may bypass the no-medical-reference response.
OVERVIEW = re.compile(
    r"^\s*(?:(?:what is|what's|describe|summari[sz]e|show|explain)\s+(?:the\s+)?"
    r"fedcycle(?:\s+(?:dataset|data|summary))?|"
    r"how many (?:rows|records|cycles|participants|client ids) (?:are )?(?:in|does) "
    r"(?:the )?fedcycle(?: dataset| data)?(?: have)?)\s*[?.!]*\s*$", re.I)


def research_reply(message: str) -> str | None:
    if not OVERVIEW.fullmatch(message):
        return None
    summary = load_summary()
    if not summary:
        return "The FedCycle dataset summary is not connected in this environment."
    mean = (f" The cycle-row average recorded length is {summary.cycle_length_mean_days:.2f} days "
            f"across {summary.cycle_length_numeric_rows} numeric rows." if summary.cycle_length_mean_days is not None else "")
    return (f"FedCycle research dataset summary: {summary.rows} cycle rows and {summary.unique_client_ids} "
            f"distinct non-empty client IDs; {summary.duplicate_client_cycle_rows} rows repeat a client/cycle key."
            f"{mean} {summary.estimated_ovulation_missing} rows have no estimated ovulation day recorded. "
            "Multiple rows can belong to one person; this is a dataset-level description, not a population "
            "norm, diagnosis, prediction, treatment advice or contraception. Origin and reuse rights of the "
            "uploaded copy have not been verified. No individual records are exposed.")
