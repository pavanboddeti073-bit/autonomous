from fastapi.testclient import TestClient
from app.main import app
from app.config import settings

client = TestClient(app)
HEADERS = {"X-Internal-Secret": settings.AI_SERVICE_SECRET}


def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_telugu_intake():
    res = client.post(
        "/api/ai/intake",
        headers=HEADERS,
        json={"text": "మా గ్రామంలో వరద నీరు వచ్చింది, తాగునీరు కావాలి", "language": "te"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["category"] == "flood"
    assert data["detectedLanguage"] == "te"


def test_langgraph_11_agent_workflow():
    res = client.post(
        "/api/ai/workflow/run",
        headers=HEADERS,
        json={
            "incident": {
                "id": "inc-1",
                "title": "Village A Flood",
                "description": "Flood in Village A",
                "category": "flood",
                "affectedPeopleCount": 1200,
                "waterRequirementUnits": 500,
            },
            "supplyRequests": [{"id": "sr-1", "villageName": "Village A"}],
            "suppliers": [{"id": "sup-1", "operatingStatus": "open"}],
            "products": [{"id": "prod-1", "category": "water", "availableQuantity": 500}],
            "vehicles": [{"id": "veh-1", "registrationId": "TS-04-DEMO-101", "status": "available"}],
            "roadConditions": [{"id": "rc-1", "status": "closed"}],
            "volunteers": [{"id": "vol-1", "available": True}],
            "allocationSummary": {
                "totalsByCategory": {
                    "water": {"totalDemand": 500, "confirmedAvailableStock": 500, "totalAllocated": 500, "unmetDemand": 0}
                }
            },
            "routeCandidates": [
                {"id": "route-a", "feasible": False, "rejectedReason": "Confirmed closed"},
                {"id": "route-b", "feasible": True, "uncertaintyWarning": "Unknown segment"},
            ],
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["requiresHumanApproval"] is True
    assert len(data["agentRuns"]) == 11
    agent_ids = [a["agentId"] for a in data["agentRuns"]]
    assert "emergency_intake" in agent_ids
    assert "central_coordinator" in agent_ids
