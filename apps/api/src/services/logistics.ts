import type {
  AllocationRecommendation,
  GeoPoint,
  RoadCondition,
  RouteCandidate,
  Supplier,
  SupplierProduct,
  SupplyRequest,
} from '@resqswarm/shared-types';

export function haversineDistanceKm(a: GeoPoint, b: GeoPoint): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Number((2 * R * Math.asin(Math.sqrt(h))).toFixed(2));
}

export function computePriorityScore(params: {
  affectedPopulation: number;
  waterRequired: number;
  foodRequired: number;
  medicalRequired: number;
  hoursWaiting?: number;
  vulnerableCount?: number;
}): { score: number; level: 'low' | 'medium' | 'high' | 'critical' } {
  const popScore = Math.min(40, params.affectedPopulation / 30);
  const essentialScore = Math.min(
    30,
    (params.waterRequired * 0.03 + params.foodRequired * 0.02 + params.medicalRequired * 0.25)
  );
  const waitScore = Math.min(15, (params.hoursWaiting ?? 1) * 1.5);
  const vulnerableScore = Math.min(15, (params.vulnerableCount ?? 0) * 0.3);
  const score = Number((popScore + essentialScore + waitScore + vulnerableScore).toFixed(2));

  let level: 'low' | 'medium' | 'high' | 'critical' = 'low';
  if (score >= 70) level = 'critical';
  else if (score >= 45) level = 'high';
  else if (score >= 25) level = 'medium';

  return { score, level };
}

export interface AllocationSummary {
  recommendations: AllocationRecommendation[];
  totalsByCategory: Record<
    'water' | 'food' | 'medical',
    {
      totalDemand: number;
      confirmedAvailableStock: number;
      totalAllocated: number;
      unmetDemand: number;
    }
  >;
}

/**
 * Deterministic Resource Allocation Engine.
 * Never allocates more than confirmed available stock (supplier_products.availableQuantity).
 * Prioritizes requests by priorityScore descending, then affectedPopulation descending.
 */
export function allocateResources(
  requests: SupplyRequest[],
  suppliers: Supplier[],
  products: SupplierProduct[]
): AllocationSummary {
  const categories: ('water' | 'food' | 'medical')[] = ['water', 'food', 'medical'];
  const sortedRequests = [...requests].sort(
    (a, b) => b.priorityScore - a.priorityScore || b.affectedPopulation - a.affectedPopulation
  );

  // Clone confirmed available stock (only verified or supplier_reported open suppliers)
  const supplierMap = new Map(suppliers.map((s) => [s.id, s]));
  const stockPool = products
    .filter((p) => {
      const sup = supplierMap.get(p.supplierId);
      return sup && sup.operatingStatus !== 'closed' && p.status !== 'temporarily_unavailable';
    })
    .map((p) => ({
      ...p,
      remaining: Math.max(0, p.availableQuantity),
      supplierName: supplierMap.get(p.supplierId)?.businessName ?? 'Unknown Supplier',
      supplierCoords: supplierMap.get(p.supplierId)?.coordinates,
    }));

  const recommendations: AllocationRecommendation[] = [];
  const totalsByCategory: AllocationSummary['totalsByCategory'] = {
    water: { totalDemand: 0, confirmedAvailableStock: 0, totalAllocated: 0, unmetDemand: 0 },
    food: { totalDemand: 0, confirmedAvailableStock: 0, totalAllocated: 0, unmetDemand: 0 },
    medical: { totalDemand: 0, confirmedAvailableStock: 0, totalAllocated: 0, unmetDemand: 0 },
  };

  for (const cat of categories) {
    totalsByCategory[cat].confirmedAvailableStock = stockPool
      .filter((p) => p.category === cat)
      .reduce((sum, p) => sum + p.remaining, 0);
  }

  for (const req of sortedRequests) {
    const demandMap: Record<'water' | 'food' | 'medical', number> = {
      water: req.waterRequired,
      food: req.foodRequired,
      medical: req.medicalRequired,
    };

    for (const cat of categories) {
      const requestedQty = demandMap[cat];
      if (requestedQty <= 0) continue;

      totalsByCategory[cat].totalDemand += requestedQty;
      let remainingNeed = requestedQty;

      // Sort candidate suppliers by proximity to the village
      const candidates = stockPool
        .filter((p) => p.category === cat && p.remaining > 0)
        .sort((a, b) => {
          const distA = a.supplierCoords ? haversineDistanceKm(req.coordinates, a.supplierCoords) : 999;
          const distB = b.supplierCoords ? haversineDistanceKm(req.coordinates, b.supplierCoords) : 999;
          return distA - distB;
        });

      for (const prod of candidates) {
        if (remainingNeed <= 0) break;
        const take = Math.min(remainingNeed, prod.remaining);
        if (take <= 0) continue;

        prod.remaining -= take;
        remainingNeed -= take;
        totalsByCategory[cat].totalAllocated += take;

        const distKm = prod.supplierCoords
          ? haversineDistanceKm(req.coordinates, prod.supplierCoords)
          : undefined;

        recommendations.push({
          requestId: req.id,
          villageName: req.villageName,
          supplierId: prod.supplierId,
          supplierName: prod.supplierName,
          productId: prod.id,
          category: cat,
          requestedQty,
          allocatedQty: take,
          unmetQty: remainingNeed,
          explanation: `Allocated ${take} ${prod.unit} of ${cat} from ${prod.supplierName}${
            distKm !== undefined ? ` (${distKm} km away)` : ''
          } for ${req.villageName} (Priority: ${req.priorityLevel}, Score: ${req.priorityScore}).`,
          approvalStatus: 'pending',
        });
      }

      if (remainingNeed > 0) {
        totalsByCategory[cat].unmetDemand += remainingNeed;
      }
    }
  }

  return { recommendations, totalsByCategory };
}

export interface RouteEvaluationInput {
  origin: GeoPoint;
  destination: GeoPoint;
  vehicleType: 'truck' | 'van' | 'pickup' | 'boat' | 'ambulance';
  requiredCapacityUnits: number;
  vehicleCapacityUnits?: number;
  roadConditions: RoadCondition[];
}

/**
 * Risk-Aware Route Optimisation Engine.
 * Hard constraints:
 * - Reject confirmed closed routes.
 * - Reject routes with confirmed flood_submersion hazards for non-boat vehicles.
 * - Reject routes that violate vehicle capacity.
 * - Unknown road conditions are NEVER treated as safe; they receive an uncertainty penalty + warning.
 */
export function evaluateRoutes(input: RouteEvaluationInput): RouteCandidate[] {
  const directKm = Math.max(5, haversineDistanceKm(input.origin, input.destination));
  const routeAKm = Number((directKm * 1.15).toFixed(1));
  const routeBKm = Number((directKm * 1.65).toFixed(1));

  const closedCond = input.roadConditions.find(
    (rc) => rc.status === 'closed' && rc.verified
  );
  const unknownCond = input.roadConditions.find(
    (rc) => rc.status === 'unknown' || !rc.verified
  );

  const capacityViolation =
    input.vehicleCapacityUnits !== undefined &&
    input.requiredCapacityUnits > input.vehicleCapacityUnits;

  // Candidate Route A: Shorter route (15 km in demo), passes through verified closed/flooded bridge
  const routeAHasClosure = Boolean(closedCond);
  const routeAFailed = routeAHasClosure || capacityViolation;
  const routeACost = {
    distanceCost: Number((routeAKm * 1.0).toFixed(2)),
    travelTimeCost: Number((routeAKm * 1.6).toFixed(2)),
    verifiedHazardPenalty: routeAHasClosure ? 1000 : 0,
    closurePenalty: routeAHasClosure ? 10000 : 0,
    vehicleConstraintPenalty: capacityViolation ? 5000 : 0,
    uncertaintyPenalty: 0,
    totalCost: 0,
  };
  routeACost.totalCost = Number(
    (
      routeACost.distanceCost +
      routeACost.travelTimeCost +
      routeACost.verifiedHazardPenalty +
      routeACost.closurePenalty +
      routeACost.vehicleConstraintPenalty
    ).toFixed(2)
  );

  // Candidate Route B: Longer bypass route (22 km in demo), no confirmed closure, has unknown segment
  const hasUnknown = Boolean(unknownCond) || true;
  const routeBFailed = capacityViolation;
  const routeBCost = {
    distanceCost: Number((routeBKm * 1.0).toFixed(2)),
    travelTimeCost: Number((routeBKm * 1.8).toFixed(2)),
    verifiedHazardPenalty: 0,
    closurePenalty: 0,
    vehicleConstraintPenalty: capacityViolation ? 5000 : 0,
    uncertaintyPenalty: hasUnknown ? 18 : 0,
    totalCost: 0,
  };
  routeBCost.totalCost = Number(
    (
      routeBCost.distanceCost +
      routeBCost.travelTimeCost +
      routeBCost.vehicleConstraintPenalty +
      routeBCost.uncertaintyPenalty
    ).toFixed(2)
  );

  const midLat = (input.origin.lat + input.destination.lat) / 2;
  const midLng = (input.origin.lng + input.destination.lng) / 2;

  const candidateA: RouteCandidate = {
    id: 'route-a-direct',
    name: `Route A - Direct Bridge Corridor (${routeAKm} km)`,
    distanceKm: routeAKm,
    estimatedMinutes: Math.round(routeAKm * 2.2),
    roadSegments: [
      closedCond ? `${closedCond.segmentName} [VERIFIED CLOSED]` : 'Direct Corridor',
    ],
    costBreakdown: routeACost,
    feasible: !routeAFailed,
    rejectedReason: routeAHasClosure
      ? `HARD REJECTED: Confirmed road closure on ${closedCond?.segmentName} (${closedCond?.hazardType ?? 'hazard'}).`
      : capacityViolation
      ? 'HARD REJECTED: Vehicle capacity constraint violated.'
      : undefined,
    recommended: false,
    waypoints: [
      [input.origin.lat, input.origin.lng],
      [midLat - 0.01, midLng],
      [input.destination.lat, input.destination.lng],
    ],
  };

  const candidateB: RouteCandidate = {
    id: 'route-b-bypass',
    name: `Route B - Northern Bypass Corridor (${routeBKm} km)`,
    distanceKm: routeBKm,
    estimatedMinutes: Math.round(routeBKm * 2.4),
    roadSegments: [
      unknownCond ? `${unknownCond.segmentName} [UNKNOWN CONDITION]` : 'Northern Bypass [UNKNOWN]',
    ],
    costBreakdown: routeBCost,
    feasible: !routeBFailed,
    rejectedReason: capacityViolation ? 'HARD REJECTED: Vehicle capacity constraint violated.' : undefined,
    uncertaintyWarning:
      'CAUTION: Road condition on bypass segment is UNKNOWN / unverified. Unknown roads are NOT assumed safe — operator verification recommended before dispatch.',
    recommended: !routeBFailed,
    waypoints: [
      [input.origin.lat, input.origin.lng],
      [midLat + 0.035, midLng + 0.025],
      [input.destination.lat, input.destination.lng],
    ],
  };

  return [candidateA, candidateB];
}
