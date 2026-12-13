import os
from dotenv import load_dotenv
from fastapi import FastAPI

from app.schemas import (
    ExplainMistakeRequest,
    ExplainMistakeResponse,
    PlacementDiagnoseRequest,
    PlacementDiagnoseResponse,
    PlacementStepRequest,
    PlacementStepResponse,
    VocabLookupRequest,
    VocabLookupResponse,
)
from app.services.irt_engine import diagnose_placement, update_theta
from app.services.mistake_analyzer import analyze_mistake, get_cost_summary
from app.services.vocab_helper import lookup_vocab

load_dotenv()

app = FastAPI(title="ToeicPulse AI Sidecar", version="1.0.0")


@app.get("/health")
def health():
    llm = "local"
    if os.getenv("GEMINI_API_KEY", "").strip():
        llm = "gemini"
    elif os.getenv("OPENAI_API_KEY", "").strip():
        llm = "openai"
    return {"status": "ok", "llm": llm, "cost": get_cost_summary()}


@app.post("/ai/explain-mistake", response_model=ExplainMistakeResponse)
async def explain_mistake(req: ExplainMistakeRequest):
    return await analyze_mistake(req)


@app.post("/ai/placement/next-step", response_model=PlacementStepResponse)
def placement_next_step(req: PlacementStepRequest):
    return update_theta(req.theta, req.difficulty, req.is_correct, req.answered)


@app.post("/ai/placement/diagnose", response_model=PlacementDiagnoseResponse)
def placement_diagnose(req: PlacementDiagnoseRequest):
    return diagnose_placement(req.answers, req.target_score)


@app.post("/ai/vocab/lookup", response_model=VocabLookupResponse)
async def vocab_lookup(req: VocabLookupRequest):
    return await lookup_vocab(req.word, req.context)
