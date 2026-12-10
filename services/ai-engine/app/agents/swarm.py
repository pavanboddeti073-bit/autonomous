from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, TypedDict
from uuid import uuid4

from langgraph.graph import END, START, StateGraph


class SwarmState(TypedDict, total=False):
    workflow_id: str
    incident: dict[str, Any]
    supply_requests: list[dict[str, Any]]
    suppliers: list[dict[str, Any]]
    products: list[dict[str, Any]]
    vehicles: list[dict[str, Any]]
    road_conditions: list[dict[str, Any]]
    volunteers: list[dict[str, Any]]
    allocation_summary: dict[str, Any]
    route_candidates: list[dict[str, Any]]
    live_weather: dict[str, Any]
    agent_runs: list[dict[str, Any]]
    requires_human_approval: bool
    final_recommendation: dict[str, Any]


def _make_record(
    agent_id: str,
    status: str,
    input_summary: str,
    output: dict[str, Any],
    evidence_refs: list[str],
    confidence: float | None = None,
    uncertainty_note: str | None = None,
    errors: list[str] | None = None,
) -> dict[str, Any]:
    return {
        "agentId": agent_id,
        "taskId": f"{agent_id}-{uuid4().hex[:8]}",
        "status": status,
        "inputSummary": input_summary,
        "output": output,
        "evidenceRefs": evidence_refs,
        "confidence": confidence,
        "uncertaintyNote": uncertainty_note,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "errors": errors or [],
    }


def extract_multilingual_intake(text: str, language: str = "en") -> dict[str, Any]:
    lower = text.lower()
    category = "other"
    if "flood" in lower or "వరద" in text or "बाढ़" in text:
        category = "flood"
    elif "water" in lower or "నీరు" in text or "पानी" in text:
        category = "drinking_water_shortage"
    elif "food" in lower or "ఆహారం" in text or "खाना" in text:
        category = "food_shortage"
    elif "medical" in lower or "వైద్యం" in text or "दवा" in text:
        category = "medical_emergency"
    elif "road" in lower or "రోడ్డు" in text or "सड़क" in text:
        category = "road_blockage"

    return {
        "category": category,
        "detectedLanguage": language,
        "extractedResources": {
            "waterNeeded": "water" in lower or "నీరు" in text or "पानी" in text,
            "foodNeeded": "food" in lower or "ఆహారం" in text or "खाना" in text,
            "medicalNeeded": "medical" in lower or "వైద్యం" in text or "दवा" in text,
        },
        "recommendedUrgency": "high" if category in {"flood", "medical_emergency"} else "medium",
        "uncertaintyNote": "AI urgency estimate is a recommendation, not an official emergency severity classification.",
    }


def emergency_intake_node(state: SwarmState) -> SwarmState:
    inc = state.get("incident", {})
    intake = extract_multilingual_intake(
        inc.get("description", ""),
        inc.get("originalLanguage", "en"),
    )
    record = _make_record(
        agent_id="emergency_intake",
        status="completed",
        input_summary=inc.get("title", "Incident intake"),
        output={
            "category": inc.get("category", intake["category"]),
            "affectedPeople": inc.get("affectedPeopleCount"),
            "resources": {
                "water": inc.get("waterRequirementUnits", 0),
                "food": inc.get("foodRequirementUnits", 0),
                "medical": inc.get("medicalRequirementUnits", 0),
            },
        },
        evidence_refs=[str(inc.get("id", "unknown"))],
        confidence=0.9,
    )
    return {"agent_runs": [*state.get("agent_runs", []), record]}


def triage_node(state: SwarmState) -> SwarmState:
    inc = state.get("incident", {})
    affected = int(inc.get("affectedPeopleCount") or 0)
    rec_urgency = "critical" if affected >= 1000 else "high" if affected >= 300 else "medium"
    record = _make_record(
        agent_id="triage",
        status="completed",
        input_summary=f"Triage for {affected} affected people",
        output={
            "recommendedUrgency": rec_urgency,
            "officialSeverityIssued": False,
            "recommendVerification": True,
        },
        evidence_refs=[str(inc.get("id", "unknown"))],
        confidence=0.84,
        uncertainty_note="AI triage is advisory only; human coordinator must verify severity.",
    )
    return {"agent_runs": [*state.get("agent_runs", []), record]}


def community_assistance_node(state: SwarmState) -> SwarmState:
    volunteers = [v for v in state.get("volunteers", []) if v.get("available")]
    record = _make_record(
        agent_id="community_assistance",
        status="completed",
        input_summary=f"Evaluated {len(state.get('volunteers', []))} community volunteers",
        output={"eligibleVolunteerCount": len(volunteers), "privacyProtected": True},
        evidence_refs=[str(v.get("id")) for v in volunteers],
        confidence=0.88,
    )
    return {"agent_runs": [*state.get("agent_runs", []), record]}


def weather_monitoring_node(state: SwarmState) -> SwarmState:
    lw = state.get("live_weather", {})
    connected = bool(lw.get("connected"))
    if connected:
        record = _make_record(
            agent_id="weather_monitoring",
            status="completed",
            input_summary=f"Live Open-Meteo check at ({lw.get('latitude')}, {lw.get('longitude')})",
            output={
                "status": "LIVE",
                "source": lw.get("source", "open-meteo"),
                "temperatureC": lw.get("temperatureC"),
                "rainMm": lw.get("rainMm"),
                "windSpeedKmh": lw.get("windSpeedKmh"),
                "advisory": lw.get("advisory"),
                "fetchedAt": lw.get("fetchedAt"),
            },
            evidence_refs=["open-meteo-live"],
            confidence=0.9,
        )
    else:
        record = _make_record(
            agent_id="weather_monitoring",
            status="warning",
            input_summary="Checked live weather feed",
            output={
                "status": "OFFLINE / NOT CONNECTED",
                "advisory": "External weather provider unreachable; no fabricated forecast used.",
            },
            evidence_refs=[],
            confidence=0.0,
            uncertainty_note="Weather feed is OFFLINE / NOT CONNECTED.",
        )
    return {"agent_runs": [*state.get("agent_runs", []), record]}


def supplier_discovery_node(state: SwarmState) -> SwarmState:
    suppliers = state.get("suppliers", [])
    products = state.get("products", [])
    open_suppliers = [s for s in suppliers if s.get("operatingStatus") != "closed"]
    record = _make_record(
        agent_id="supplier_discovery",
        status="completed",
        input_summary=f"Scanned {len(suppliers)} suppliers and {len(products)} inventory items",
        output={"openSupplierCount": len(open_suppliers), "productCount": len(products)},
        evidence_refs=[str(s.get("id")) for s in open_suppliers],
        confidence=0.95,
    )
    return {"agent_runs": [*state.get("agent_runs", []), record]}


def resource_allocation_node(state: SwarmState) -> SwarmState:
    summary = state.get("allocation_summary", {})
    totals = summary.get("totalsByCategory", {})
    # Enforce deterministic constraint: allocated <= confirmedAvailableStock
    for cat, vals in totals.items():
        if vals.get("totalAllocated", 0) > vals.get("confirmedAvailableStock", 0):
            raise ValueError(f"Constraint violation: allocated {cat} exceeds confirmed stock")

    record = _make_record(
        agent_id="resource_allocation",
        status="completed",
        input_summary=f"Deterministic allocation across {len(state.get('supply_requests', []))} requests",
        output={"totalsByCategory": totals, "constraintCheckPassed": True},
        evidence_refs=[str(r.get("id")) for r in state.get("supply_requests", [])],
        confidence=1.0,
    )
    return {"agent_runs": [*state.get("agent_runs", []), record]}


def route_optimisation_node(state: SwarmState) -> SwarmState:
    candidates = state.get("route_candidates", [])
    feasible = [c for c in candidates if c.get("feasible")]
    rejected = [c for c in candidates if not c.get("feasible")]
    has_uncertainty = any(c.get("uncertaintyWarning") for c in feasible)

    record = _make_record(
        agent_id="route_optimisation",
        status="warning" if has_uncertainty else "completed",
        input_summary=f"Evaluated {len(candidates)} candidate routes",
        output={
            "feasibleRoutes": [c.get("id") for c in feasible],
            "rejectedRoutes": [
                {"id": c.get("id"), "reason": c.get("rejectedReason")} for c in rejected
            ],
        },
        evidence_refs=[str(rc.get("id")) for rc in state.get("road_conditions", [])],
        confidence=0.82,
        uncertainty_note="Unknown road segments are flagged with uncertainty warnings and never assumed safe.",
    )
    return {"agent_runs": [*state.get("agent_runs", []), record]}


def fleet_management_node(state: SwarmState) -> SwarmState:
    available = [v for v in state.get("vehicles", []) if v.get("status") == "available"]
    record = _make_record(
        agent_id="fleet_management",
        status="completed",
        input_summary=f"Checked {len(state.get('vehicles', []))} fleet vehicles",
        output={
            "availableVehicleIds": [v.get("id") for v in available],
            "recommendedVehicle": available[0].get("registrationId") if available else None,
        },
        evidence_refs=[str(v.get("id")) for v in available],
        confidence=0.95,
    )
    return {"agent_runs": [*state.get("agent_runs", []), record]}


def delivery_coordination_node(state: SwarmState) -> SwarmState:
    record = _make_record(
        agent_id="delivery_coordination",
        status="needs_approval",
        input_summary="Prepared delivery dispatch plan awaiting human approval",
        output={"dispatchHeldForHumanApproval": True},
        evidence_refs=[],
        confidence=0.95,
    )
    return {"agent_runs": [*state.get("agent_runs", []), record]}


def notification_node(state: SwarmState) -> SwarmState:
    record = _make_record(
        agent_id="notification",
        status="completed",
        input_summary="Prepared coordinator approval notification (no unverified public broadcast)",
        output={"notifyRoles": ["official", "emergency_coordinator"], "publicAlertSent": False},
        evidence_refs=[],
        confidence=1.0,
    )
    return {"agent_runs": [*state.get("agent_runs", []), record]}


def central_coordinator_node(state: SwarmState) -> SwarmState:
    runs = state.get("agent_runs", [])
    record = _make_record(
        agent_id="central_coordinator",
        status="needs_approval",
        input_summary=f"Coordinated {len(runs)} specialized agents",
        output={
            "requiresHumanApproval": True,
            "agentsCompleted": len(runs),
            "humanApprovalGates": [
                "supply_reservation",
                "vehicle_dispatch",
                "route_selection",
            ],
        },
        evidence_refs=[],
        confidence=0.95,
    )
    return {
        "agent_runs": [*runs, record],
        "requires_human_approval": True,
        "final_recommendation": {
            "requiresHumanApproval": True,
            "totalAgentsExecuted": len(runs) + 1,
        },
    }


def build_swarm_graph():
    graph = StateGraph(SwarmState)
    graph.add_node("emergency_intake", emergency_intake_node)
    graph.add_node("triage", triage_node)
    graph.add_node("community_assistance", community_assistance_node)
    graph.add_node("weather_monitoring", weather_monitoring_node)
    graph.add_node("supplier_discovery", supplier_discovery_node)
    graph.add_node("resource_allocation", resource_allocation_node)
    graph.add_node("route_optimisation", route_optimisation_node)
    graph.add_node("fleet_management", fleet_management_node)
    graph.add_node("delivery_coordination", delivery_coordination_node)
    graph.add_node("notification", notification_node)
    graph.add_node("central_coordinator", central_coordinator_node)

    graph.add_edge(START, "emergency_intake")
    graph.add_edge("emergency_intake", "triage")
    graph.add_edge("triage", "community_assistance")
    graph.add_edge("community_assistance", "weather_monitoring")
    graph.add_edge("weather_monitoring", "supplier_discovery")
    graph.add_edge("supplier_discovery", "resource_allocation")
    graph.add_edge("resource_allocation", "route_optimisation")
    graph.add_edge("route_optimisation", "fleet_management")
    graph.add_edge("fleet_management", "delivery_coordination")
    graph.add_edge("delivery_coordination", "notification")
    graph.add_edge("notification", "central_coordinator")
    graph.add_edge("central_coordinator", END)

    return graph.compile()


swarm_graph = build_swarm_graph()
