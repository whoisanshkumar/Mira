"""Create a local summary without persisting the sensitive source rows."""
import argparse
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.core.config import settings
from app.services.fedcycle import MAX_BYTES, summarize_csv


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv_path", type=Path)
    args = parser.parse_args()
    if not settings.fedcycle_summary_path:
        parser.error("Set FEDCYCLE_SUMMARY_PATH to a private local path")
    with args.csv_path.open("rb") as f:
        data = f.read(MAX_BYTES + 1)
    summary = summarize_csv(data)
    output = Path(settings.fedcycle_summary_path)
    output.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    # Never expose the source's client IDs or sensitive columns through this file.
    fd = os.open(output, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(summary.model_dump_json(indent=2) + "\n")
    print(f"Saved aggregate summary ({summary.rows} rows) to {output}")


if __name__ == "__main__":
    main()
