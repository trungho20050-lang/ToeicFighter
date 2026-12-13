from typing import List, Optional
from pydantic import BaseModel, Field


class ExplainMistakeRequest(BaseModel):
    question_id: int
    part_number: int = Field(ge=1, le=7)
    content: str = ""
    options: List[str] = Field(default_factory=list)
    correct_option: str
    chosen_option: str = ""
    skill_tag: str = ""
    trap_tags: List[str] = Field(default_factory=list)
    passage_or_transcript: str = ""
    explanation_base: str = ""


class ExplainMistakeResponse(BaseModel):
    trap_type: str
    trap_name_vi: str
    why_wrong_vi: str
    keyword_evidence: List[str]
    correct_reasoning_vi: str
    pro_tip_vi: str
    model_used: str


class PlacementStepRequest(BaseModel):
    theta: float = 0.0
    difficulty: int = Field(default=3, ge=1, le=5)
    is_correct: bool
    answered: int = Field(default=1, ge=0)
    total: int = Field(default=14, ge=1)


class PlacementStepResponse(BaseModel):
    theta: float
    next_difficulty: int = Field(ge=1, le=5)


class PlacementAnswerItem(BaseModel):
    part_number: int = Field(ge=1, le=7)
    difficulty: int = Field(default=3, ge=1, le=5)
    is_correct: bool
    time_spent_sec: int = 0


class PlacementDiagnoseRequest(BaseModel):
    answers: List[PlacementAnswerItem]
    target_score: Optional[int] = None


class RadarPart(BaseModel):
    part: int
    label: str
    score: float


class WeaknessItem(BaseModel):
    part: int
    label: str
    reason: str


class RoadmapDay(BaseModel):
    day: int
    focus: str
    tasks: List[str]


class PlacementDiagnoseResponse(BaseModel):
    estimated_listening: int
    estimated_reading: int
    estimated_total: int
    band_label: str
    radar_parts: List[RadarPart]
    top_weaknesses: List[WeaknessItem]
    roadmap_30_days: List[RoadmapDay]


class VocabLookupRequest(BaseModel):
    word: str
    context: Optional[str] = None


class VocabLookupResponse(BaseModel):
    word: str
    phonetic: str
    meaning_vi: str
    part_of_speech: str
    example_note_vi: str
