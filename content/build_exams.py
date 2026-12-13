# -*- coding: utf-8 -*-
"""Build validated ToeicPulse exam JSON packs from Python data modules."""
from pathlib import Path
import json
import sys

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))

import exam_data_01
import exam_data_02
import exam_lib


def normalize_exam(exam: dict) -> dict:
    for part in exam.get("parts", []):
        for grp in part.get("groups", []):
            if grp.get("transcript") is None:
                grp["transcript"] = []
    return exam


def main() -> None:
    out_dir = ROOT / "exams"
    out_dir.mkdir(parents=True, exist_ok=True)

    specs = [
        ("exam-01-mini-7parts.json", exam_data_01.build()),
        ("exam-02-business-full.json", exam_data_02.build()),
    ]

    for filename, exam in specs:
        errs, part_counts = exam_lib.validate(exam)
        if errs:
            raise SystemExit(f"Validation failed for {filename}: {errs}")
        normalized = normalize_exam(exam)
        dest = out_dir / filename
        dest.write_text(json.dumps(normalized, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"Wrote {dest.name}: {sum(part_counts.values())} questions, parts={part_counts}")


if __name__ == "__main__":
    main()
