import asyncio
from dataclasses import dataclass
import json
import os
import re
from typing import Callable, List, Awaitable, TypeVar
import httpx

from app.schemas import ExplainMistakeRequest, ExplainMistakeResponse

T = TypeVar("T")


@dataclass(frozen=True, slots=True)
class CostRecord:
    """Immutable LLM spend record (cost-aware-llm-pipeline skill)."""
    model: str
    input_chars: int
    output_chars: int
    estimated_cost_usd: float


@dataclass(frozen=True, slots=True)
class CostTracker:
    """Immutable cumulative budget tracker; add() returns a new instance."""
    budget_limit_usd: float = 2.00
    records: tuple[CostRecord, ...] = ()

    def add(self, record: CostRecord) -> "CostTracker":
        return CostTracker(budget_limit_usd=self.budget_limit_usd, records=(*self.records, record))

    @property
    def total_cost_usd(self) -> float:
        return round(sum(r.estimated_cost_usd for r in self.records), 6)

    @property
    def over_budget(self) -> bool:
        return self.total_cost_usd >= self.budget_limit_usd


_tracker = CostTracker(budget_limit_usd=float(os.getenv("AI_DAILY_BUDGET_USD", "2.00")))


def get_cost_summary() -> dict:
    return {
        "llm_calls": len(_tracker.records),
        "estimated_cost_usd": _tracker.total_cost_usd,
        "budget_limit_usd": _tracker.budget_limit_usd,
        "over_budget": _tracker.over_budget,
    }


def _estimate_cost(model: str, in_chars: int, out_chars: int) -> float:
    # Conservative token estimate (~4 chars/token) for Flash/Mini tiers
    in_tok = max(1, in_chars / 4.0)
    out_tok = max(1, out_chars / 4.0)
    if "gemini" in model:
        return (in_tok * 0.10 + out_tok * 0.40) / 1_000_000
    return (in_tok * 0.15 + out_tok * 0.60) / 1_000_000


async def _call_with_narrow_retry(fn: Callable[[], Awaitable[T]], max_retries: int = 3) -> T:
    """Retry ONLY transient network / 429 / 5xx errors; fail fast on 400/401/403."""
    for attempt in range(max_retries):
        try:
            return await fn()
        except httpx.HTTPStatusError as exc:
            if exc.response.status_code not in (429, 500, 502, 503, 504) or attempt == max_retries - 1:
                raise
        except (httpx.TimeoutException, httpx.ConnectError):
            if attempt == max_retries - 1:
                raise
        await asyncio.sleep(0.5 * (2 ** attempt))
    raise RuntimeError("Unreachable retry loop")


TRAP_NAMES_VI = {
    "HOMOPHONE": "Bẫy đồng âm",
    "WORD_FORM": "Bẫy từ loại",
    "PARAPHRASE": "Bẫy diễn đạt lại (paraphrase)",
    "TENSE_VOICE": "Bẫy thì/thể",
    "PREPOSITION": "Bẫy giới từ",
    "DISTRACTOR_KEYWORD": "Bẫy từ khóa gây nhiễu",
    "SIMILAR_SOUND": "Bẫy âm gần giống",
    "WRONG_SPEAKER": "Bẫy nhầm người nói",
    "NOT_MENTIONED": "Bẫy thông tin không được đề cập",
    "CONJUNCTION": "Bẫy liên từ",
    "VOCAB_COLLOCATION": "Bẫy từ vựng/collocation",
    "GENERAL": "Lỗi đọc hiểu / ngữ pháp tổng hợp",
}

TRAP_TIPS_VI = {
    "HOMOPHONE": "Khi nghe Part 1–2, cảnh giác cao độ với phương án lặp lại âm gần giống từ trong câu hỏi (vd: copy/coffee, right/write) vì 85% đó là bẫy.",
    "WORD_FORM": "Nhìn ngay từ đứng trước và sau chỗ trống trong Part 5–6 để xác định chức năng ngữ pháp (N/V/Adj/Adv) trước khi dịch nghĩa.",
    "PARAPHRASE": "Đáp án đúng ở Part 3, 4, 7 thường dùng từ đồng nghĩa thay cho từ xuất hiện trực tiếp trong đoạn băng hoặc bài đọc.",
    "TENSE_VOICE": "Xác định trạng ngữ chỉ thời gian và xét xem chủ ngữ là người thực hiện hay đối tượng chịu tác động (chủ động vs bị động).",
    "PREPOSITION": "Học theo cụm giới từ cố định (collocation) như: in charge of, comply with, prior to, eligible for.",
    "DISTRACTOR_KEYWORD": "Không chọn phương án chỉ vì thấy từ trùng khớp y hệt với từ khóa nghe được; hãy nghe trọn ý cả câu.",
    "SIMILAR_SOUND": "Phân biệt cặp từ phát âm gần giống (vd: shipping/shopping, aboard/abroad) dựa vào ngữ cảnh câu.",
    "WRONG_SPEAKER": "Đọc kỹ câu hỏi xem hỏi người đàn ông (man) hay phụ nữ (woman), tránh lấy thông tin của người còn lại.",
    "NOT_MENTIONED": "Với câu NOT/TRUE trong Part 7, đối chiếu từng phương án với bài đọc; phương án suy diễn quá đà thường là sai.",
    "CONJUNCTION": "Kiểm tra xem sau chỗ trống là một mệnh đề (S+V) hay cụm danh từ (N/V-ing) để loại nhanh liên từ hoặc giới từ sai cấu trúc.",
    "VOCAB_COLLOCATION": "Chú ý kết hợp từ tự nhiên trong ngữ cảnh công sở (vd: meet a deadline, submit a proposal, conduct an inspection).",
}


def _opt_text(options: List[str], letter: str) -> str:
    if not letter:
        return ""
    idx = ord(letter.strip().upper()[0]) - ord("A")
    return options[idx] if 0 <= idx < len(options) else ""


def _extract_keywords(req: ExplainMistakeRequest, chosen_text: str, correct_text: str) -> List[str]:
    evidence: List[str] = []
    if correct_text:
        evidence.append(f"Đáp án đúng ({req.correct_option}): {correct_text}")
    if chosen_text:
        evidence.append(f"Phương án bẫy ({req.chosen_option}): {chosen_text}")
    if req.passage_or_transcript:
        words = [w for w in re.findall(r"[A-Za-z]{4,}", req.passage_or_transcript) if w.lower() not in {"that", "this", "with", "from", "have", "will", "been", "they", "your", "there"}]
        for w in words:
            if w.lower() in correct_text.lower() or w.lower() in chosen_text.lower():
                if w not in evidence and len(evidence) < 4:
                    evidence.append(f"Từ khóa liên quan: {w}")
    return evidence[:4]


def deterministic_explain(req: ExplainMistakeRequest) -> ExplainMistakeResponse:
    trap_type = req.trap_tags[0] if req.trap_tags else (req.skill_tag or "GENERAL")
    if trap_type not in TRAP_NAMES_VI:
        trap_type = "GENERAL"
    trap_name_vi = TRAP_NAMES_VI[trap_type]

    chosen_text = _opt_text(req.options, req.chosen_option)
    correct_text = _opt_text(req.options, req.correct_option)

    if not req.chosen_option:
        why_wrong_vi = (
            f"Bạn đã bỏ trống câu Part {req.part_number} này. "
            "Trong phòng thi TOEIC thật không bị trừ điểm câu sai, nên luôn chọn phương án hợp lý nhất trước khi hết giờ."
        )
    else:
        part_context = {
            1: "Trong Part 1 (Tranh tả người/vật)",
            2: "Trong Part 2 (Hỏi – Đáp)",
            3: "Trong Part 3 (Hội thoại)",
            4: "Trong Part 4 (Bài nói ngắn)",
            5: "Trong Part 5 (Hoàn thành câu)",
            6: "Trong Part 6 (Hoàn thành đoạn văn)",
            7: "Trong Part 7 (Đọc hiểu)",
        }.get(req.part_number, f"Ở Part {req.part_number}")

        trap_reason = {
            "HOMOPHONE": f"phương án ({req.chosen_option}) \"{chosen_text}\" dùng từ đồng âm/gần âm với từ khóa để đánh lạc hướng thính giác.",
            "SIMILAR_SOUND": f"phương án ({req.chosen_option}) \"{chosen_text}\" có phát âm tương tự từ gốc trong audio nhưng sai nghĩa ngữ cảnh.",
            "WORD_FORM": f"phương án ({req.chosen_option}) \"{chosen_text}\" sai từ loại cần điền vào vị trí trống (nhầm giữa danh từ, động từ, tính từ hoặc trạng từ).",
            "PARAPHRASE": f"phương án ({req.chosen_option}) \"{chosen_text}\" lặp lại từ ngữ bề mặt nhưng không khớp ý được diễn đạt lại (paraphrase) ở đáp án đúng.",
            "TENSE_VOICE": f"phương án ({req.chosen_option}) \"{chosen_text}\" sai thì động từ hoặc nhầm giữa câu chủ động và bị động.",
            "PREPOSITION": f"phương án ({req.chosen_option}) \"{chosen_text}\" sai giới từ đi kèm theo cấu trúc cố định hoặc mốc thời gian/nơi chốn.",
            "DISTRACTOR_KEYWORD": f"phương án ({req.chosen_option}) \"{chosen_text}\" mượn từ khóa có trong bài nhưng trả lời sai trọng tâm câu hỏi.",
            "WRONG_SPEAKER": f"phương án ({req.chosen_option}) \"{chosen_text}\" phản ánh thông tin của người nói còn lại hoặc ý bị bác bỏ trong hội thoại.",
            "NOT_MENTIONED": f"phương án ({req.chosen_option}) \"{chosen_text}\" chứa chi tiết không hề được xác nhận trong đoạn văn.",
            "CONJUNCTION": f"phương án ({req.chosen_option}) \"{chosen_text}\" sai quan hệ logic hoặc sai cấu trúc sau từ nối (mệnh đề vs cụm danh từ).",
            "VOCAB_COLLOCATION": f"phương án ({req.chosen_option}) \"{chosen_text}\" không phù hợp về mặt ngữ nghĩa công sở hoặc kết hợp từ.",
        }.get(trap_type, f"phương án ({req.chosen_option}) \"{chosen_text}\" là lựa chọn gây nhiễu chưa đáp ứng đúng yêu cầu của câu hỏi.")

        why_wrong_vi = f"{part_context}, {trap_reason}"

    correct_reasoning_vi = f"Đáp án đúng là ({req.correct_option}) \"{correct_text}\". {req.explanation_base}".strip()
    pro_tip_vi = TRAP_TIPS_VI.get(
        trap_type,
        "Đọc kỹ từ khóa hỏi (Wh-word / chủ ngữ) và loại trừ tối thiểu 2 phương án sai rõ rệt trước khi chốt đáp án.",
    )

    return ExplainMistakeResponse(
        trap_type=trap_type,
        trap_name_vi=trap_name_vi,
        why_wrong_vi=why_wrong_vi,
        keyword_evidence=_extract_keywords(req, chosen_text, correct_text),
        correct_reasoning_vi=correct_reasoning_vi,
        pro_tip_vi=pro_tip_vi,
        model_used="toeicpulse-rules-v1",
    )


def _build_prompt(req: ExplainMistakeRequest) -> str:
    opts = "\n".join(f"{chr(65+i)}. {o}" for i, o in enumerate(req.options))
    return (
        "Bạn là chuyên gia luyện thi TOEIC 990. Phân tích lỗi sai của học viên bằng tiếng Việt ngắn gọn, sắc bén.\n"
        f"Part: {req.part_number}\n"
        f"Câu hỏi: {req.content}\n"
        f"Các lựa chọn:\n{opts}\n"
        f"Đáp án đúng: {req.correct_option}\n"
        f"Học viên chọn: {req.chosen_option or 'Bỏ trống'}\n"
        f"Ngữ cảnh/Transcript: {req.passage_or_transcript[:1200]}\n"
        f"Gợi ý nền: {req.explanation_base}\n"
        f"Tag kỹ năng/bẫy gợi ý: {req.skill_tag}, {req.trap_tags}\n\n"
        "Trả về DUY NHẤT JSON hợp lệ gồm các khóa:\n"
        "trap_type (một trong HOMOPHONE, WORD_FORM, PARAPHRASE, TENSE_VOICE, PREPOSITION, DISTRACTOR_KEYWORD, "
        "SIMILAR_SOUND, WRONG_SPEAKER, NOT_MENTIONED, CONJUNCTION, VOCAB_COLLOCATION),\n"
        "trap_name_vi, why_wrong_vi, keyword_evidence (mảng chuỗi <= 4 phần tử), correct_reasoning_vi, pro_tip_vi."
    )


async def _call_gemini(req: ExplainMistakeRequest, api_key: str) -> ExplainMistakeResponse:
    global _tracker
    prompt = _build_prompt(req)
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={api_key}"
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"responseMimeType": "application/json", "temperature": 0.2},
    }

    async def _send():
        async with httpx.AsyncClient(timeout=15.0) as client:
            r = await client.post(url, json=payload)
            r.raise_for_status()
            return r.json()

    data = await _call_with_narrow_retry(_send)
    text = data["candidates"][0]["content"]["parts"][0]["text"]
    _tracker = _tracker.add(CostRecord("gemini-2.0-flash", len(prompt), len(text), _estimate_cost("gemini-2.0-flash", len(prompt), len(text))))
    parsed = json.loads(text)
    return ExplainMistakeResponse(
        trap_type=parsed.get("trap_type", "GENERAL"),
        trap_name_vi=parsed.get("trap_name_vi", TRAP_NAMES_VI.get(parsed.get("trap_type", ""), "Bẫy TOEIC")),
        why_wrong_vi=parsed["why_wrong_vi"],
        keyword_evidence=list(parsed.get("keyword_evidence", [])),
        correct_reasoning_vi=parsed["correct_reasoning_vi"],
        pro_tip_vi=parsed["pro_tip_vi"],
        model_used="gemini-2.0-flash",
    )


async def _call_openai(req: ExplainMistakeRequest, api_key: str) -> ExplainMistakeResponse:
    global _tracker
    prompt = _build_prompt(req)
    payload = {
        "model": "gpt-4o-mini",
        "response_format": {"type": "json_object"},
        "temperature": 0.2,
        "messages": [{"role": "user", "content": prompt}],
    }

    async def _send():
        async with httpx.AsyncClient(timeout=15.0) as client:
            r = await client.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {api_key}"},
                json=payload,
            )
            r.raise_for_status()
            return r.json()

    data = await _call_with_narrow_retry(_send)
    text = data["choices"][0]["message"]["content"]
    _tracker = _tracker.add(CostRecord("gpt-4o-mini", len(prompt), len(text), _estimate_cost("gpt-4o-mini", len(prompt), len(text))))
    parsed = json.loads(text)
    return ExplainMistakeResponse(
        trap_type=parsed.get("trap_type", "GENERAL"),
        trap_name_vi=parsed.get("trap_name_vi", TRAP_NAMES_VI.get(parsed.get("trap_type", ""), "Bẫy TOEIC")),
        why_wrong_vi=parsed["why_wrong_vi"],
        keyword_evidence=list(parsed.get("keyword_evidence", [])),
        correct_reasoning_vi=parsed["correct_reasoning_vi"],
        pro_tip_vi=parsed["pro_tip_vi"],
        model_used="gpt-4o-mini",
    )


async def analyze_mistake(req: ExplainMistakeRequest) -> ExplainMistakeResponse:
    if _tracker.over_budget:
        return deterministic_explain(req)

    gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
    openai_key = os.getenv("OPENAI_API_KEY", "").strip()
    if gemini_key:
        try:
            return await _call_gemini(req, gemini_key)
        except Exception:
            pass
    if openai_key:
        try:
            return await _call_openai(req, openai_key)
        except Exception:
            pass
    return deterministic_explain(req)
