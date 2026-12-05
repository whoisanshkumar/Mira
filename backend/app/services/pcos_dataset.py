"""Data-quality summary only, never patient-level PCOS medical advice."""
from __future__ import annotations

import csv
import io
import logging
import re
from decimal import Decimal, InvalidOperation
from pathlib import Path

from pydantic import BaseModel, ConfigDict, Field, ValidationError

from app.core.config import settings

logger = logging.getLogger(__name__)
HEADERS = ("Sl. No", "Patient File No.", "PCOS (Y/N)", "I   beta-HCG(mIU/mL)",
           "II    beta-HCG(mIU/mL)", "AMH(ng/mL)")
LIMIT = 2_000_000
MAX_ROWS = 100_000
MISSING = {"", "na", "n/a", "null", "nan", "."}


class PcosSummary(BaseModel):
    model_config = ConfigDict(extra="forbid")
    rows: int = Field(ge=1, le=MAX_ROWS)
    missing_or_invalid_pcos_label: int = Field(ge=0, le=MAX_ROWS)
    missing_or_invalid_beta_hcg_1: int = Field(ge=0, le=MAX_ROWS)
    missing_or_invalid_beta_hcg_2: int = Field(ge=0, le=MAX_ROWS)
    missing_or_invalid_amh: int = Field(ge=0, le=MAX_ROWS)


def summarize_csv(content: bytes) -> PcosSummary:
    if len(content) > LIMIT:
        raise ValueError("CSV exceeds 2 MB")
    try:
        reader = csv.reader(io.StringIO(content.decode("utf-8-sig"), newline=""), strict=True)
        header = next(reader, [])
        if tuple(x.strip() for x in header) != HEADERS:
            raise ValueError("CSV does not have the expected PCOS dataset columns")
        counts = [0, 0, 0, 0]
        rows = 0
        for row in reader:
            rows += 1
            if len(row) != len(HEADERS) or rows > MAX_ROWS:
                raise ValueError("Malformed row or too many rows")
            for i, value in enumerate(row[2:]):
                value = value.strip()
                try:
                    if value.lower() in MISSING:
                        raise InvalidOperation
                    number = Decimal(value)
                    if not number.is_finite() or (i == 0 and number not in (0, 1)):
                        raise InvalidOperation
                except InvalidOperation:
                    counts[i] += 1
    except (UnicodeError, csv.Error) as exc:
        raise ValueError("Invalid UTF-8 CSV") from exc
    if not rows:
        raise ValueError("CSV has no records")
    return PcosSummary(rows=rows, missing_or_invalid_pcos_label=counts[0],
                       missing_or_invalid_beta_hcg_1=counts[1], missing_or_invalid_beta_hcg_2=counts[2],
                       missing_or_invalid_amh=counts[3])


def load_summary() -> PcosSummary | None:
    if not settings.pcos_summary_path:
        return None
    try:
        with Path(settings.pcos_summary_path).open("rb") as f:
            payload = f.read(32_769)
        if len(payload) > 32_768:
            raise ValueError("summary too large")
        return PcosSummary.model_validate_json(payload)
    except FileNotFoundError:
        return None
    except (OSError, ValueError, ValidationError):
        logger.warning("PCOS research summary unavailable or invalid")
        return None


def research_reply(message: str) -> str | None:
    question = re.compile(r"^\s*(?:what is|what's|summari[sz]e|describe|show)\s+(?:the\s+)?"
                          r"pcos(?:[ _-]+infertility)?[ _-]+(?:dataset|data|summary)\s*[?.!]*\s*$", re.I)
    if not question.fullmatch(message):
        return None
    summary = load_summary()
    if not summary:
        return "The PCOS research dataset summary is not connected in this environment."
    return (f"PCOS research dataset: {summary.rows} rows. "
            f"AMH has {summary.missing_or_invalid_amh} missing or non-numeric values; "
            f"no values were imputed. This is a data-quality summary, not diagnostic guidance "
            "or a prediction of PCOS or infertility. No patient IDs or lab values are displayed. "
            "Provenance, reuse rights and clinical suitability of this file have not been verified.")
