import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient
from app.main import app
from app.services.vocab_helper import TOEIC_VOCAB

client = TestClient(app)


def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["llm"] in ("gemini", "openai", "local")


def test_explain_mistake_deterministic():
    payload = {
        "question_id": 101,
        "part_number": 5,
        "content": "The quarterly budget report must be submitted ______ Friday afternoon.",
        "options": ["during", "by", "until", "since"],
        "correct_option": "B",
        "chosen_option": "C",
        "skill_tag": "PREPOSITION",
        "trap_tags": ["PREPOSITION"],
        "passage_or_transcript": "",
        "explanation_base": "Dùng 'by + mốc thời gian' để chỉ hạn chót hoàn thành.",
    }
    r = client.post("/ai/explain-mistake", json=payload)
    assert r.status_code == 200
    data = r.json()
    assert data["trap_type"] == "PREPOSITION"
    assert data["trap_name_vi"] == "Bẫy giới từ"
    assert "until" in data["why_wrong_vi"]
    assert "by" in data["correct_reasoning_vi"]
    assert len(data["keyword_evidence"]) >= 1
    assert data["model_used"]


def test_placement_next_step_adapts_theta():
    r_up = client.post("/ai/placement/next-step", json={"theta": 0.0, "difficulty": 3, "is_correct": True, "answered": 1, "total": 14})
    assert r_up.status_code == 200
    assert r_up.json()["theta"] > 0.0
    assert r_up.json()["next_difficulty"] >= 3

    r_down = client.post("/ai/placement/next-step", json={"theta": 0.0, "difficulty": 3, "is_correct": False, "answered": 1, "total": 14})
    assert r_down.status_code == 200
    assert r_down.json()["theta"] < 0.0
    assert r_down.json()["next_difficulty"] <= 3


def test_placement_diagnose_radar_and_roadmap():
    answers = [
        {"part_number": 1, "difficulty": 2, "is_correct": True, "time_spent_sec": 12},
        {"part_number": 1, "difficulty": 3, "is_correct": True, "time_spent_sec": 14},
        {"part_number": 2, "difficulty": 2, "is_correct": True, "time_spent_sec": 9},
        {"part_number": 2, "difficulty": 3, "is_correct": False, "time_spent_sec": 11},
        {"part_number": 3, "difficulty": 3, "is_correct": True, "time_spent_sec": 22},
        {"part_number": 4, "difficulty": 3, "is_correct": False, "time_spent_sec": 24},
        {"part_number": 5, "difficulty": 2, "is_correct": False, "time_spent_sec": 42},
        {"part_number": 5, "difficulty": 2, "is_correct": False, "time_spent_sec": 39},
        {"part_number": 6, "difficulty": 3, "is_correct": True, "time_spent_sec": 30},
        {"part_number": 7, "difficulty": 4, "is_correct": False, "time_spent_sec": 75},
    ]
    r = client.post("/ai/placement/diagnose", json={"answers": answers, "target_score": 750})
    assert r.status_code == 200
    d = r.json()
    assert 5 <= d["estimated_listening"] <= 495
    assert 5 <= d["estimated_reading"] <= 495
    assert d["estimated_total"] == d["estimated_listening"] + d["estimated_reading"]
    assert d["estimated_listening"] % 5 == 0
    assert d["estimated_reading"] % 5 == 0
    assert len(d["radar_parts"]) == 7
    assert len(d["top_weaknesses"]) == 3
    assert len(d["roadmap_30_days"]) == 30


def test_vocab_lookup_builtin_and_count():
    assert len(TOEIC_VOCAB) >= 150
    r = client.post("/ai/vocab/lookup", json={"word": "reimburse", "context": "reimburse travel expenses"})
    assert r.status_code == 200
    d = r.json()
    assert d["phonetic"]
    assert "hoàn" in d["meaning_vi"].lower()

    r_unknown = client.post("/ai/vocab/lookup", json={"word": "xyzunknownword"})
    assert r_unknown.status_code == 200
    assert r_unknown.json()["word"] == "xyzunknownword"
