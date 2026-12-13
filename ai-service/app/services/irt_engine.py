import math
from typing import List, Optional

from app.schemas import (
    PlacementAnswerItem,
    PlacementDiagnoseResponse,
    PlacementStepResponse,
    RadarPart,
    RoadmapDay,
    WeaknessItem,
)

PART_LABELS_VI = {
    1: "Tranh tả người/vật",
    2: "Hỏi – Đáp",
    3: "Hội thoại",
    4: "Bài nói",
    5: "Hoàn thành câu",
    6: "Hoàn thành đoạn văn",
    7: "Đọc hiểu",
}

LISTENING_ANCHORS = [
    (0, 5), (5, 5), (15, 50), (30, 110), (50, 215), (65, 290),
    (75, 340), (85, 410), (90, 450), (95, 480), (100, 495),
]
READING_ANCHORS = [
    (0, 5), (10, 5), (20, 30), (30, 70), (50, 170), (60, 235),
    (75, 330), (85, 395), (90, 430), (95, 465), (100, 495),
]


def _interp_score(anchors: List[tuple], pct: float) -> int:
    pct = max(0.0, min(100.0, pct))
    val = float(anchors[-1][1])
    for i in range(1, len(anchors)):
        if pct <= anchors[i][0]:
            p0, s0 = anchors[i - 1]
            p1, s1 = anchors[i]
            val = s0 + (s1 - s0) * (pct - p0) / max(p1 - p0, 1e-9)
            break
    rounded = int(round(val / 5.0) * 5)
    return max(5, min(495, rounded))


def update_theta(theta: float, difficulty: int, is_correct: bool, answered: int) -> PlacementStepResponse:
    """1PL IRT ability update: map difficulty 1..5 to item location b in [-1.5, +1.5]."""
    b = (difficulty - 3) * 0.75
    prob = 1.0 / (1.0 + math.exp(-(theta - b)))
    step_size = 0.85 / (1.0 + 0.12 * answered)
    new_theta = theta + step_size * ((1.0 if is_correct else 0.0) - prob)
    new_theta = max(-2.5, min(2.5, round(new_theta, 4)))
    next_diff = int(round(3.0 + new_theta * 0.9))
    next_diff = max(1, min(5, next_diff))
    return PlacementStepResponse(theta=new_theta, next_difficulty=next_diff)


def _weighted_pct(items: List[PlacementAnswerItem]) -> float:
    if not items:
        return 0.0
    max_w = sum(max(1, i.difficulty) for i in items)
    got_w = sum(max(1, i.difficulty) for i in items if i.is_correct)
    return round(100.0 * got_w / max(max_w, 1), 1)


def _band_label(total: int) -> str:
    if total < 250:
        return "Sơ cấp (<250)"
    if total < 450:
        return "Cơ bản (250–450)"
    if total < 650:
        return "Trung cấp (450–650)"
    if total < 800:
        return "Khá (650–800)"
    return "Giỏi (800+)"


def diagnose_placement(answers: List[PlacementAnswerItem], target_score: Optional[int]) -> PlacementDiagnoseResponse:
    radar: List[RadarPart] = []
    for p in range(1, 8):
        p_items = [a for a in answers if a.part_number == p]
        radar.append(RadarPart(part=p, label=PART_LABELS_VI[p], score=_weighted_pct(p_items)))

    l_items = [a for a in answers if a.part_number <= 4]
    r_items = [a for a in answers if a.part_number >= 5]
    est_l = _interp_score(LISTENING_ANCHORS, _weighted_pct(l_items))
    est_r = _interp_score(READING_ANCHORS, _weighted_pct(r_items))
    est_total = est_l + est_r

    populated = [r for r in radar if any(a.part_number == r.part for a in answers)]
    sorted_parts = sorted(populated or radar, key=lambda r: (r.score, r.part))
    weaknesses: List[WeaknessItem] = []
    for r in sorted_parts[:3]:
        p_items = [a for a in answers if a.part_number == r.part]
        avg_sec = round(sum(a.time_spent_sec for a in p_items) / max(len(p_items), 1))
        reason = f"Độ chính xác có trọng số đạt {r.score:.0f}% ở Part {r.part} ({r.label})"
        if avg_sec > 35 and r.part in (5, 6, 7):
            reason += f", tốc độ trung bình {avg_sec}s/câu còn chậm."
        else:
            reason += " — cần ưu tiên luyện bổ trợ trong Daily Sprint."
        weaknesses.append(WeaknessItem(part=r.part, label=r.label, reason=reason))

    target_note = f" (mục tiêu {target_score})" if target_score else ""
    roadmap: List[RoadmapDay] = []
    for day in range(1, 31):
        w = weaknesses[(day - 1) % len(weaknesses)]
        if day % 7 == 0:
            roadmap.append(
                RoadmapDay(
                    day=day,
                    focus=f"Tổng ôn cuối tuần{target_note}",
                    tasks=[
                        "Làm 1 bài Mini Test 7 Part kiểm tra tiến độ",
                        "Xem lại toàn bộ Sổ tay lỗi sai & AI Mistake Analyzer",
                        "Ôn sạch thẻ Flashcard SRS đến hạn",
                    ],
                )
            )
        else:
            roadmap.append(
                RoadmapDay(
                    day=day,
                    focus=f"Xóa điểm mù Part {w.part} – {w.label}",
                    tasks=[
                        "Hoàn thành Daily Sprint 15 phút",
                        f"Luyện 6–10 câu Part {w.part} chú ý bẫy phổ biến",
                        "Lưu 3–5 từ vựng ngữ cảnh mới vào Flashcard SRS",
                    ],
                )
            )

    return PlacementDiagnoseResponse(
        estimated_listening=est_l,
        estimated_reading=est_r,
        estimated_total=est_total,
        band_label=_band_label(est_total),
        radar_parts=radar,
        top_weaknesses=weaknesses,
        roadmap_30_days=roadmap,
    )
