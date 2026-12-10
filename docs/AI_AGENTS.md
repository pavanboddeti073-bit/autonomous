# Multi-Agent AI Swarm (`services/ai-engine`)

Implemented as a LangGraph `StateGraph` with 11 specialized agents:
1. `emergency_intake`: Multilingual extraction (English, Telugu, Hindi).
2. `triage`: Advisory urgency estimation (never issues official severity).
3. `community_assistance`: Privacy-safe volunteer eligibility matching.
4. `weather_monitoring`: Configured weather advisory tracking with uncertainty notes.
5. `supplier_discovery`: Scans open regional suppliers and inventory freshness.
6. `resource_allocation`: Validates deterministic allocation against confirmed stock.
7. `route_optimisation`: Evaluates candidate routes; hard-rejects closed roads; warns on unknown segments.
8. `fleet_management`: Checks available vehicles and capacity constraints.
9. `delivery_coordination`: Prepares dispatch plan gated on human approval.
10. `notification`: Prepares coordinator alerts without unverified public broadcasts.
11. `central_coordinator`: Aggregates all agent records and enforces `requiresHumanApproval = True`.
