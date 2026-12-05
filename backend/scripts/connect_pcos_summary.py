"""Prepare a private aggregate-quality summary; do not store patient records."""
import argparse
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.core.config import settings
from app.services.pcos_dataset import LIMIT, summarize_csv


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('csv_path', type=Path)
    args = parser.parse_args()
    if not settings.pcos_summary_path:
        parser.error('Set PCOS_SUMMARY_PATH to a private local file')
    with args.csv_path.open('rb') as f:
        summary = summarize_csv(f.read(LIMIT + 1))
    path = Path(settings.pcos_summary_path)
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, 'w', encoding='utf-8') as f:
        f.write(summary.model_dump_json(indent=2) + '\n')
    print(f'Wrote data-quality summary of {summary.rows} rows to {path}')


if __name__ == '__main__':
    main()
