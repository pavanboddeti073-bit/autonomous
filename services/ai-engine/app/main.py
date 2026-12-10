from typing import Any
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel

from .agents.swarm import extract_multilingual_intake, swarm_graph
from .config import settings
from .llm_provider import get_llm_provider

app = FastAPI(title="ResQSwarm AI Engine", version="1.0.0")


def _verify_internal_secret(x_internal_secret: str | None) -> None:
    if settings.AI_SERVICE_SECRET and x_internal_secret != settings.AI_SERVICE_SECRET:
        raise HTTPException(status_code=401, detail="Invalid internal service secret")


class ChatRequest(BaseModel):
    message: str
    language: str = "en"
    userRole: str = "citizen"
    context: dict[str, Any] = {}


class IntakeRequest(BaseModel):
    text: str
    language: str = "en"


class WorkflowRunRequest(BaseModel):
    incident: dict[str, Any]
    supplyRequests: list[dict[str, Any]] = []
    suppliers: list[dict[str, Any]] = []
    products: list[dict[str, Any]] = []
    vehicles: list[dict[str, Any]] = []
    roadConditions: list[dict[str, Any]] = []
    volunteers: list[dict[str, Any]] = []
    allocationSummary: dict[str, Any] = {}
    routeCandidates: list[dict[str, Any]] = []
    liveWeather: dict[str, Any] = {}


@app.get("/health")
def health():
    _, provider_name = get_llm_provider()
    return {
        "status": "ok",
        "service": "resqswarm-ai-engine",
        "provider": provider_name,
    }


@app.post("/api/ai/chat")
def ai_chat(req: ChatRequest, x_internal_secret: str | None = Header(default=None)):
    _verify_internal_secret(x_internal_secret)
    provider, provider_name = get_llm_provider()
    system_prompt = (
        "You are ResQSwarm Emergency Assistant. Distinguish verified facts from unverified reports. "
        "Never invent phone numbers. Never claim help was dispatched. Never claim unknown roads are safe. "
        f"Current context: {req.context}"
    )
    reply = provider.generate_text(system_prompt, req.message)
    return {
        "reply": reply,
        "provider": provider_name,
        "disclaimer": "Advisory only. Not an official emergency dispatch confirmation.",
        "suggestedActions": [
            {"label": "Report Emergency", "href": "/emergency/report"},
            {"label": "View Live Risk Map", "href": "/map"},
        ],
    }


@app.post("/api/ai/intake")
def ai_intake(req: IntakeRequest, x_internal_secret: str | None = Header(default=None)):
    _verify_internal_secret(x_internal_secret)
    return extract_multilingual_intake(req.text, req.language)


@app.post("/api/ai/workflow/run")
def run_workflow(req: WorkflowRunRequest, x_internal_secret: str | None = Header(default=None)):
    _verify_internal_secret(x_internal_secret)
    result = swarm_graph.invoke(
        {
            "incident": req.incident,
            "supply_requests": req.supplyRequests,
            "suppliers": req.suppliers,
            "products": req.products,
            "vehicles": req.vehicles,
            "road_conditions": req.roadConditions,
            "volunteers": req.volunteers,
            "allocation_summary": req.allocationSummary,
            "route_candidates": req.routeCandidates,
            "live_weather": req.liveWeather,
            "agent_runs": [],
        }
    )
    return {
        "agentRuns": result.get("agent_runs", []),
        "requiresHumanApproval": result.get("requires_human_approval", True),
        "finalRecommendation": result.get("final_recommendation", {}),
    }
