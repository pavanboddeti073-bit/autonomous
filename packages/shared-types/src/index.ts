export type UserRole =
  | 'citizen'
  | 'volunteer'
  | 'supplier'
  | 'shop_owner'
  | 'driver'
  | 'village_officer'
  | 'emergency_coordinator'
  | 'official'
  | 'admin';

export type VerificationStatus = 'unverified' | 'pending' | 'verified' | 'rejected';

export type AccountStatus = 'active' | 'suspended' | 'pending_verification';

export type PostCategory =
  | 'emergency'
  | 'help_needed'
  | 'food_availability'
  | 'water_availability'
  | 'medical_assistance'
  | 'road_conditions'
  | 'network_issues'
  | 'volunteer_activity'
  | 'general';

export type EmergencyCategory =
  | 'flood'
  | 'cyclone'
  | 'earthquake'
  | 'fire'
  | 'medical_emergency'
  | 'food_shortage'
  | 'drinking_water_shortage'
  | 'road_blockage'
  | 'network_disruption'
  | 'missing_assistance'
  | 'other';

export type IncidentStatus =
  | 'submitted'
  | 'pending_verification'
  | 'verified'
  | 'assigned'
  | 'assistance_in_progress'
  | 'resolved'
  | 'closed'
  | 'rejected';

export type InventoryStatus =
  | 'available'
  | 'low_stock'
  | 'out_of_stock'
  | 'temporarily_unavailable';

export type StockTrustLevel =
  | 'supplier_reported'
  | 'verified'
  | 'reserved'
  | 'dispatched'
  | 'delivered';

export type VehicleStatus =
  | 'available'
  | 'assigned'
  | 'loading'
  | 'in_transit'
  | 'delayed'
  | 'maintenance'
  | 'completed';

export type DeliveryStatus =
  | 'pending_approval'
  | 'approved'
  | 'loading'
  | 'in_transit'
  | 'delayed'
  | 'delivered'
  | 'cancelled';

export type RoadConditionStatus = 'open' | 'caution' | 'flooded' | 'closed' | 'unknown';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'adjusted';

export type AgentId =
  | 'emergency_intake'
  | 'triage'
  | 'community_assistance'
  | 'weather_monitoring'
  | 'supplier_discovery'
  | 'resource_allocation'
  | 'route_optimisation'
  | 'fleet_management'
  | 'delivery_coordination'
  | 'notification'
  | 'central_coordinator';

export interface GeoPoint {
  lat: number;
  lng: number;
  accuracyMeters?: number;
  label?: string;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  requestedRole?: UserRole;
  verificationStatus: VerificationStatus;
  accountStatus: AccountStatus;
  avatarUrl?: string;
  locationLabel?: string;
  coordinates?: GeoPoint;
  preferredLanguage: 'en' | 'te' | 'hi';
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CommunityPost {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  category: PostCategory;
  title: string;
  content: string;
  approximateLocation?: string;
  coordinates?: GeoPoint;
  mediaUrls: string[];
  isEmergency: boolean;
  verificationStatus: VerificationStatus;
  responseStatus?: string;
  likesCount: number;
  commentsCount: number;
  flaggedCount: number;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PostComment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  content: string;
  createdAt: string;
}

export interface IncidentStatusHistoryEntry {
  id: string;
  incidentId: string;
  fromStatus?: IncidentStatus;
  toStatus: IncidentStatus;
  changedBy: string;
  reason?: string;
  createdAt: string;
}

export interface EmergencyIncident {
  id: string;
  reporterId: string;
  title: string;
  description: string;
  originalLanguage?: 'en' | 'te' | 'hi';
  translatedDescription?: string;
  category: EmergencyCategory;
  status: IncidentStatus;
  affectedPeopleCount?: number;
  waterRequirementUnits?: number;
  foodRequirementUnits?: number;
  medicalRequirementUnits?: number;
  otherSupplies?: string;
  locationLabel: string;
  coordinates?: GeoPoint;
  contactPreference: 'in_app' | 'phone_verified_only' | 'none';
  mediaUrls: string[];
  aiRecommendedUrgency?: 'low' | 'medium' | 'high' | 'critical';
  aiConfidence?: number;
  rejectionReason?: string;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface VolunteerProfile {
  id: string;
  userId: string;
  fullName: string;
  verified: boolean;
  serviceArea: string;
  coordinates?: GeoPoint;
  skills: string[];
  available: boolean;
  preferredCategories: EmergencyCategory[];
  isDemo?: boolean;
}

export interface Supplier {
  id: string;
  ownerId: string;
  businessName: string;
  category: string;
  verified: boolean;
  locationLabel: string;
  coordinates: GeoPoint;
  operatingStatus: 'open' | 'limited' | 'closed';
  deliveryCapable: boolean;
  serviceRadiusKm: number;
  isDemo?: boolean;
  createdAt: string;
}

export interface SupplierProduct {
  id: string;
  supplierId: string;
  supplierName?: string;
  name: string;
  category: 'water' | 'food' | 'medical' | 'essential_goods' | 'other';
  description: string;
  availableQuantity: number;
  reservedQuantity: number;
  unit: string;
  price?: number;
  trustLevel: StockTrustLevel;
  status: InventoryStatus;
  isDemo?: boolean;
  updatedAt: string;
}

export interface SupplyRequest {
  id: string;
  incidentId?: string;
  requestedBy: string;
  villageName: string;
  coordinates: GeoPoint;
  affectedPopulation: number;
  priorityScore: number;
  priorityLevel: 'low' | 'medium' | 'high' | 'critical';
  waterRequired: number;
  foodRequired: number;
  medicalRequired: number;
  status: 'pending' | 'allocated' | 'approved' | 'dispatched' | 'fulfilled';
  isDemo?: boolean;
  createdAt: string;
}

export interface AllocationRecommendation {
  requestId: string;
  villageName: string;
  supplierId: string;
  supplierName: string;
  productId: string;
  category: 'water' | 'food' | 'medical';
  requestedQty: number;
  allocatedQty: number;
  unmetQty: number;
  explanation: string;
  approvalStatus: ApprovalStatus;
}

export interface Vehicle {
  id: string;
  registrationId: string;
  vehicleType: 'truck' | 'van' | 'pickup' | 'boat' | 'ambulance';
  capacityUnits: number;
  maxWeightKg: number;
  status: VehicleStatus;
  driverId?: string;
  driverName?: string;
  currentLocation?: GeoPoint;
  locationSimulated: boolean;
  isDemo?: boolean;
}

export interface RoadCondition {
  id: string;
  segmentName: string;
  status: RoadConditionStatus;
  verified: boolean;
  hazardType?: string;
  coordinates: GeoPoint;
  reportedAt: string;
  freshnessMinutes: number;
  isDemo?: boolean;
}

export interface RouteCandidate {
  id: string;
  name: string;
  distanceKm: number;
  estimatedMinutes: number;
  roadSegments: string[];
  costBreakdown: {
    distanceCost: number;
    travelTimeCost: number;
    verifiedHazardPenalty: number;
    closurePenalty: number;
    vehicleConstraintPenalty: number;
    uncertaintyPenalty: number;
    totalCost: number;
  };
  feasible: boolean;
  rejectedReason?: string;
  uncertaintyWarning?: string;
  recommended: boolean;
  waypoints: [number, number][];
}

export interface Delivery {
  id: string;
  supplyRequestId: string;
  supplierId: string;
  vehicleId: string;
  driverId?: string;
  routeId: string;
  status: DeliveryStatus;
  approvedBy?: string;
  items: { category: string; quantity: number; unit: string }[];
  destinationLabel: string;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Conversation {
  id: string;
  title: string;
  type: 'direct' | 'group' | 'emergency_room' | 'volunteer_room' | 'supplier_room';
  incidentId?: string;
  memberIds: string[];
  lastMessageAt?: string;
  unreadCount?: number;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  content: string;
  attachmentUrl?: string;
  deliveryState: 'sent' | 'delivered' | 'read';
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  type:
    | 'emergency'
    | 'volunteer'
    | 'supplier'
    | 'inventory'
    | 'allocation'
    | 'delivery'
    | 'chat'
    | 'official';
  title: string;
  message: string;
  read: boolean;
  priority: 'normal' | 'high' | 'urgent';
  link?: string;
  createdAt: string;
}

export interface AgentExecutionRecord {
  agentId: AgentId;
  taskId: string;
  status: 'completed' | 'needs_approval' | 'warning' | 'failed';
  inputSummary: string;
  output: Record<string, unknown>;
  evidenceRefs: string[];
  confidence?: number;
  uncertaintyNote?: string;
  timestamp: string;
  errors: string[];
}

export interface WorkflowRun {
  id: string;
  incidentId?: string;
  triggerType: string;
  status: 'running' | 'awaiting_approval' | 'completed' | 'failed';
  agentRuns: AgentExecutionRecord[];
  approvalRequestId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApprovalRequest {
  id: string;
  workflowId: string;
  actionType: 'supply_reservation' | 'vehicle_dispatch' | 'route_selection' | 'official_alert';
  title: string;
  summary: string;
  payload: Record<string, unknown>;
  status: ApprovalStatus;
  reviewedBy?: string;
  reviewNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    isDemoMode?: boolean;
  };
}
