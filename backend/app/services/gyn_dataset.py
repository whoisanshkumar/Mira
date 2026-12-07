"""Extractive, fail-closed GYN reference retrieval.

Only an explicitly configured, administrator-reviewed reference file is read.
User cycle records and synthetic questionnaire records are never used as medical
references. Text is quoted directly; no model is asked to invent an answer.
"""
from __future__ import annotations

import json
import logging
import re
from pathlib import Path

from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator

from app.core.config import settings

logger = logging.getLogger(__name__)

NOT_AVAILABLE = ("The requested information is not available in the connected Gynecology dataset. "
                 "Please provide relevant medical records or consult a qualified gynecologist.")
OUT_OF_DOMAIN = ("I am a specialized Gynecology AI assistant. I can only answer questions related "
                 "to gynecology and women's reproductive health using my connected GYN dataset.")

SECTION_LABELS = {
    "overview": "Overview",
    "symptoms": "Symptoms",
    "causes": "Possible Causes",
    "diagnosis": "Diagnosis",
    "treatment": "Treatment and Management",
    "considerations": "Clinical Considerations",
}


class GynRecord(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    id: str = Field(min_length=1, max_length=100)
    source: str = Field(min_length=1, max_length=300)
    topic: str = Field(min_length=1, max_length=120)
    keywords: list[str] = Field(min_length=1, max_length=20)
    overview: str | None = Field(default=None, max_length=2000)
    symptoms: str | None = Field(default=None, max_length=2000)
    causes: str | None = Field(default=None, max_length=2000)
    diagnosis: str | None = Field(default=None, max_length=2000)
    treatment: str | None = Field(default=None, max_length=2000)
    considerations: str | None = Field(default=None, max_length=2000)

    @field_validator("keywords")
    @classmethod
    def valid_keywords(cls, values: list[str]) -> list[str]:
        # No regular expressions, wildcards, or very short accidental matches.
        if any(not re.fullmatch(r"[\w][\w ./'-]{2,79}", v, re.UNICODE) for v in values):
            raise ValueError("keywords must be literal topic phrases of 3–80 characters")
        return values

    @field_validator(*SECTION_LABELS)
    @classmethod
    def nonempty_sections(cls, value: str | None) -> str | None:
        return value or None


class GynDataset(BaseModel):
    model_config = ConfigDict(extra="forbid")
    records: list[GynRecord] = Field(min_length=1, max_length=10000)

    @field_validator("records")
    @classmethod
    def valid_records(cls, records: list[GynRecord]) -> list[GynRecord]:
        if len({r.id for r in records}) != len(records):
            raise ValueError("record IDs must be unique")
        if any(not any(getattr(r, field) for field in SECTION_LABELS) for r in records):
            raise ValueError("every record must contain at least one section")
        return records


def load_dataset() -> GynDataset | None:
    path = settings.gyn_dataset_path
    if not path:
        return None
    try:
        with Path(path).open("rb") as file:
            data = file.read(2_000_001)
        if len(data) > 2_000_000:
            raise ValueError("file exceeds 2 MB")
        return GynDataset.model_validate(json.loads(data))
    except (OSError, ValueError, ValidationError, UnicodeError, RecursionError):
        # Never leak path, dataset contents, or medical data in logs or API errors.
        logger.warning("GYN reference dataset unavailable or invalid")
        return None


def _contains_phrase(query: str, phrase: str) -> bool:
    return bool(re.search(r"(?<!\w)" + re.escape(phrase) + r"(?!\w)", query, re.IGNORECASE))


# Safety is handled before this deliberately conservative domain classifier.
GYNECOLOGY = re.compile(
    r"\b(?:gyn(?:ecolog\w*|aecolog\w*)|obstetric\w*|reproduct\w*|menstrua\w*|"
    r"periods?|cycles?|pcos|polycystic|endometriosis|fibroids?|ovar(?:y|ies|ian)|"
    r"cervi\w*|uter\w*|womb|vagin\w*|vulv\w*|pelvic|fertil\w*|infertil\w*|"
    r"conceiv\w*|pregnan\w*|miscarriage|contracept\w*|birth control|menopause|"
    r"perimenopause|hormon\w*|breast\w*|pap smear|hpv|cramps?|spotting|bleed\w*|"
    r"discharge|itching|symptoms?|pain|medic(?:al|ine|ation)\w*|diagnos\w*|"
    r"treatments?|health|doctor|clinician)\b", re.I)
OUTSIDE = re.compile(
    r"\b(?:programming|python|javascript|typescript|software|write code|debug\w*|"
    r"finance|stock market|cryptocurrency|bitcoin|football|movie|weather|"
    r"entertainment|politics|recipe|cooking|history of|capital of|poem|poetry|jokes?|song)\b", re.I)
FOLLOW_UP = re.compile(
    r"^\s*(?:(?:and\s+)?what about|how about|and|tell me (?:more )?about)\s+"
    r"(?:the\s+)?(?:symptoms?|causes?|diagnosis|diagnoses|treatments?|management|"
    r"overview|complications?|clinical considerations)(?:\s+please)?[?!.\s]*$", re.I)


# For known conditions, a partial match to a comparison must not be presented
# as a complete answer when another explicitly named condition has no record.
TOPIC_GROUPS = (
    ("pcos", "polycystic ovary syndrome"),
    ("endometriosis",), ("uterine fibroids", "fibroids", "fibroid"),
    ("ovarian cyst", "ovarian cysts"), ("menopause",), ("perimenopause",),
    ("cervical cancer",), ("uterine cancer", "endometrial cancer"),
    ("ovarian cancer",), ("infertility",), ("pregnancy",),
)


def policy_reply(message: str, prior_messages: list[str] | None = None) -> tuple[str, str]:
    dataset = load_dataset()
    # Reject obvious out-of-domain requests even if they mention a GYN topic.
    if OUTSIDE.search(message):
        return OUT_OF_DOMAIN, "policy"
    matches = []
    if dataset:
        matches = [r for r in dataset.records if any(_contains_phrase(message, k) for k in r.keywords)]
    if not matches and dataset and FOLLOW_UP.fullmatch(message):
        # Resolve a narrow, topic-neutral follow-up against the preceding subject.
        # Stop at an unrelated or ambiguous message; never consult old policy history.
        for previous in prior_messages or []:
            if OUTSIDE.search(previous):
                break
            prior_matches = [r for r in dataset.records if any(_contains_phrase(previous, k) for k in r.keywords)]
            if prior_matches:
                matches = prior_matches
                break
            if not FOLLOW_UP.fullmatch(previous):
                break
    if not matches:
        return (NOT_AVAILABLE if GYNECOLOGY.search(message) or FOLLOW_UP.fullmatch(message) else OUT_OF_DOMAIN), "policy"
    # A record for one named condition must not stand in for another.
    for group in TOPIC_GROUPS:
        if any(_contains_phrase(message, term) for term in group):
            if not any(any(_contains_phrase(keyword, term) for term in group)
                       for record in matches for keyword in record.keywords):
                return NOT_AVAILABLE, "policy"
    # Avoid silently presenting only part of a comparison or a broad query.
    if len(matches) > 3:
        return NOT_AVAILABLE, "policy"
    answers = []
    for record in matches:
        parts = [f"Medical Topic: {record.topic}"]
        missing = []
        for field, label in SECTION_LABELS.items():
            text = getattr(record, field)
            if text:
                parts.append(f"{label}: {text}")
            else:
                missing.append(label)
        if missing:
            parts.append("Dataset limitation: This record does not provide " + ", ".join(missing) + ".")
        parts.append(f"Dataset Reference: {record.source} — record {record.id}")
        answers.append("\n\n".join(parts))
    answers.append("This is reference information, not a diagnosis or a substitute for a qualified clinician.")
    return "\n\n".join(answers), "gyn_dataset"
