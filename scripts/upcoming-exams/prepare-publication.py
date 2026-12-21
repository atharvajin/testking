"""Prepare an offline, reviewable publication plan. This script never connects or publishes."""
import argparse
import hashlib
import json
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SECTION_NAMES = {
    "qtdi": "Quant & DI", "lr": "Logical Reasoning", "lc": "Language Comprehension",
    "ga": "General Awareness", "ie": "Innovation & Entrepreneurship", "ar": "Abstract Reasoning",
    "qa": "Quantitative Aptitude", "varc": "Verbal Ability & Reading Comprehension",
    "gir": "General Intelligence & Reasoning", "gk": "General Knowledge & Awareness",
    "math": "Elementary Mathematics", "english": "English",
}


def prepare(manifest, drafts):
    banks = manifest["banks"]
    records = drafts["drafts"]
    if len(banks) != 31 or len(records) != 31:
        raise ValueError("Expected exactly the 31 reviewed banks and their current draft records.")
    by_id = {record["bank_id"]: record for record in records}
    if len(by_id) != 31 or len({record["draft_id"] for record in records}) != 31:
        raise ValueError("Duplicate bank or draft identifiers.")
    plan = []
    for bank in banks:
        record = by_id[bank["id"]]
        uuid.UUID(record["draft_id"])
        if record["status"] != "parsed" or record["published"]:
            raise ValueError("Use a fresh pre-publication audit: every bank must still be private and parsed.")
        if (record["exam_slug"], record["difficulty"], record["questions"]) != (bank["exam_slug"], bank["difficulty"], bank["question_count"]):
            raise ValueError("Draft metadata differs from the reviewed bank.")
        digest = hashlib.sha256((ROOT / "data/upcoming-exams" / bank["file"]).read_bytes()).hexdigest()
        if digest != bank["sha256"]:
            raise ValueError("Question file changed after its content review.")
        if bank["mock_type"] == "full_length":
            title = "Original Full-Length Mock 1"
        elif bank["mock_type"] == "sectional_sprint":
            code = bank["id"].split("-sectional-", 1)[1].rsplit("-", 1)[0]
            title = f"{SECTION_NAMES[code]} Sectional 1"
        elif bank["mock_type"] == "daily_practice":
            title = "Daily Sprint " + bank["id"].rsplit("-", 1)[1]
        else:
            raise ValueError("This collection contains original practice only; never publish it as PYQ.")
        details = {key: str(bank[key]) for key in ["exam_slug", "exam_name", "exam_year", "duration_minutes", "correct_mark", "wrong_mark", "mock_type", "difficulty", "question_count"]}
        details.update(id=record["draft_id"], test_slug=bank["id"], test_name=f'{bank["exam_name"]} {bank["exam_year"]} {title}', difficulty_filter="all")
        plan.append({"bank_id": bank["id"], "sha256": digest, "details": details})
    return {"action": "review only; no mocks published", "banks": len(plan), "questions": sum(int(item["details"]["question_count"]) for item in plan), "mocks": plan}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--draft-report", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    report = prepare(json.loads((ROOT / "data/upcoming-exams/manifest.json").read_text(encoding="utf-8")), json.loads(args.draft_report.read_text(encoding="utf-8")))
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f'Prepared {report["banks"]} mock listings / {report["questions"]} questions. No database connection or publication performed.')
