import fs from 'node:fs';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import type {
  AllocationRecommendation,
  ApprovalRequest,
  ChatMessage,
  CommunityPost,
  Conversation,
  Delivery,
  EmergencyIncident,
  IncidentStatusHistoryEntry,
  NotificationItem,
  PostComment,
  RoadCondition,
  Supplier,
  SupplierProduct,
  SupplyRequest,
  UserProfile,
  UserRole,
  Vehicle,
  VolunteerProfile,
  WorkflowRun,
} from '@resqswarm/shared-types';
import { env } from '../config/env.js';

export interface StoredUser extends UserProfile {
  passwordHash: string;
}

export interface RoleVerificationRecord {
  id: string;
  userId: string;
  email: string;
  fullName: string;
  requestedRole: UserRole;
  status: 'pending' | 'verified' | 'rejected';
  evidenceSummary: string;
  reviewedBy?: string;
  reviewNote?: string;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  actorId: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface StockReservationRecord {
  id: string;
  productId: string;
  supplyRequestId: string;
  quantity: number;
  status: 'reserved' | 'dispatched' | 'released' | 'delivered';
  reservedBy: string;
  createdAt: string;
}

class Mutex {
  private queue: (() => void)[] = [];
  private locked = false;

  async runExclusive<T>(fn: () => Promise<T> | T): Promise<T> {
    await this.acquire();
    try {
      return await fn();
    } finally {
      this.release();
    }
  }

  private acquire(): Promise<void> {
    if (!this.locked) {
      this.locked = true;
      return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      this.queue.push(resolve);
    });
  }

  private release(): void {
    const next = this.queue.shift();
    if (next) {
      next();
    } else {
      this.locked = false;
    }
  }
}

export class DataStore {
  public supabase: SupabaseClient | null = null;
  public users = new Map<string, StoredUser>();
  public roleVerifications: RoleVerificationRecord[] = [];
  public posts: CommunityPost[] = [];
  public postLikes = new Map<string, Set<string>>();
  public comments: PostComment[] = [];
  public incidents: EmergencyIncident[] = [];
  public incidentHistory: IncidentStatusHistoryEntry[] = [];
  public volunteers: VolunteerProfile[] = [];
  public conversations: Conversation[] = [];
  public messages: ChatMessage[] = [];
  public suppliers: Supplier[] = [];
  public products: SupplierProduct[] = [];
  public reservations: StockReservationRecord[] = [];
  public supplyRequests: SupplyRequest[] = [];
  public allocations: AllocationRecommendation[] = [];
  public vehicles: Vehicle[] = [];
  public deliveries: Delivery[] = [];
  public roadConditions: RoadCondition[] = [];
  public notifications: NotificationItem[] = [];
  public workflows: WorkflowRun[] = [];
  public approvals: ApprovalRequest[] = [];
  public auditLogs: AuditLogRecord[] = [];

  private productLocks = new Map<string, Mutex>();

  constructor() {
    if (env.isSupabaseConfigured) {
      this.supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
        auth: { persistSession: false },
      });
    }
    this.seedDemoData();
    this.loadFromDisk();
  }

  private get dbFilePath(): string {
    const baseDir = process.env.VERCEL ? '/tmp' : process.cwd();
    return path.resolve(baseDir, 'data', 'resqswarm-db.json');
  }

  public persist(): void {
    if (env.NODE_ENV === 'test') return;
    try {
      const dir = path.dirname(this.dbFilePath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const snapshot = {
        users: Array.from(this.users.entries()),
        roleVerifications: this.roleVerifications,
        posts: this.posts,
        comments: this.comments,
        incidents: this.incidents,
        incidentHistory: this.incidentHistory,
        volunteers: this.volunteers,
        conversations: this.conversations,
        messages: this.messages,
        suppliers: this.suppliers,
        products: this.products,
        reservations: this.reservations,
        supplyRequests: this.supplyRequests,
        allocations: this.allocations,
        vehicles: this.vehicles,
        deliveries: this.deliveries,
        roadConditions: this.roadConditions,
        notifications: this.notifications,
        workflows: this.workflows,
        approvals: this.approvals,
        auditLogs: this.auditLogs,
      };
      fs.writeFileSync(this.dbFilePath, JSON.stringify(snapshot, null, 2), 'utf-8');
    } catch {
      // ignore non-fatal disk write error
    }
  }

  private loadFromDisk(): void {
    if (env.NODE_ENV === 'test') return;
    try {
      if (!fs.existsSync(this.dbFilePath)) return;
      const raw = fs.readFileSync(this.dbFilePath, 'utf-8');
      const data = JSON.parse(raw);
      if (Array.isArray(data.users)) this.users = new Map(data.users);
      if (Array.isArray(data.roleVerifications)) this.roleVerifications = data.roleVerifications;
      if (Array.isArray(data.posts)) this.posts = data.posts;
      if (Array.isArray(data.comments)) this.comments = data.comments;
      if (Array.isArray(data.incidents)) this.incidents = data.incidents;
      if (Array.isArray(data.incidentHistory)) this.incidentHistory = data.incidentHistory;
      if (Array.isArray(data.volunteers)) this.volunteers = data.volunteers;
      if (Array.isArray(data.conversations)) this.conversations = data.conversations;
      if (Array.isArray(data.messages)) this.messages = data.messages;
      if (Array.isArray(data.suppliers)) this.suppliers = data.suppliers;
      if (Array.isArray(data.products)) this.products = data.products;
      if (Array.isArray(data.reservations)) this.reservations = data.reservations;
      if (Array.isArray(data.supplyRequests)) this.supplyRequests = data.supplyRequests;
      if (Array.isArray(data.allocations)) this.allocations = data.allocations;
      if (Array.isArray(data.vehicles)) this.vehicles = data.vehicles;
      if (Array.isArray(data.deliveries)) this.deliveries = data.deliveries;
      if (Array.isArray(data.roadConditions)) this.roadConditions = data.roadConditions;
      if (Array.isArray(data.notifications)) this.notifications = data.notifications;
      if (Array.isArray(data.workflows)) this.workflows = data.workflows;
      if (Array.isArray(data.approvals)) this.approvals = data.approvals;
      if (Array.isArray(data.auditLogs)) this.auditLogs = data.auditLogs;
    } catch {
      // ignore corrupt disk snapshot and keep seed
    }
  }

  public getProductLock(productId: string): Mutex {
    let lock = this.productLocks.get(productId);
    if (!lock) {
      lock = new Mutex();
      this.productLocks.set(productId, lock);
    }
    return lock;
  }

  public async reserveStock(params: {
    productId: string;
    supplyRequestId: string;
    quantity: number;
    reservedBy: string;
  }): Promise<StockReservationRecord> {
    if (params.quantity <= 0) {
      throw new Error('Reservation quantity must be positive');
    }
    const lock = this.getProductLock(params.productId);
    return lock.runExclusive(() => {
      const product = this.products.find((p) => p.id === params.productId);
      if (!product) {
        throw new Error(`Product ${params.productId} not found`);
      }
      if (product.availableQuantity < params.quantity) {
        throw new Error(
          `Insufficient stock: requested ${params.quantity}, available ${product.availableQuantity}`
        );
      }

      product.availableQuantity -= params.quantity;
      product.reservedQuantity += params.quantity;
      product.trustLevel = 'reserved';
      product.status =
        product.availableQuantity === 0
          ? 'out_of_stock'
          : product.availableQuantity < 25
          ? 'low_stock'
          : 'available';
      product.updatedAt = new Date().toISOString();

      const reservation: StockReservationRecord = {
        id: uuidv4(),
        productId: params.productId,
        supplyRequestId: params.supplyRequestId,
        quantity: params.quantity,
        status: 'reserved',
        reservedBy: params.reservedBy,
        createdAt: new Date().toISOString(),
      };
      this.reservations.push(reservation);
      this.addAuditLog(
        params.reservedBy,
        'STOCK_RESERVED',
        'supplier_product',
        params.productId,
        { quantity: params.quantity, supplyRequestId: params.supplyRequestId }
      );
      return reservation;
    });
  }

  public addAuditLog(
    actorId: string,
    action: string,
    resourceType: string,
    resourceId?: string,
    metadata: Record<string, unknown> = {}
  ): void {
    this.auditLogs.unshift({
      id: uuidv4(),
      actorId,
      action,
      resourceType,
      resourceId,
      metadata,
      createdAt: new Date().toISOString(),
    });
    this.persist();
  }

  public addNotification(
    userId: string,
    type: NotificationItem['type'],
    title: string,
    message: string,
    priority: NotificationItem['priority'] = 'normal',
    link?: string
  ): NotificationItem {
    const item: NotificationItem = {
      id: uuidv4(),
      userId,
      type,
      title,
      message,
      read: false,
      priority,
      link,
      createdAt: new Date().toISOString(),
    };
    this.notifications.unshift(item);
    return item;
  }

  private seedDemoData(): void {
    const now = new Date().toISOString();
    const demoPassHash = bcrypt.hashSync('DemoPass123!', 8);

    const demoUsers: StoredUser[] = [
      {
        id: '11111111-1111-1111-1111-111111111101',
        email: 'citizen.demo@resqswarm.local',
        fullName: 'Ramesh Kumar (DEMO DATA)',
        role: 'citizen',
        verificationStatus: 'verified',
        accountStatus: 'active',
        locationLabel: 'Village A - Flood Zone',
        coordinates: { lat: 17.2473, lng: 80.1514 },
        preferredLanguage: 'te',
        isDemo: true,
        createdAt: now,
        updatedAt: now,
        passwordHash: demoPassHash,
      },
      {
        id: '11111111-1111-1111-1111-111111111102',
        email: 'volunteer.demo@resqswarm.local',
        fullName: 'Ananya Reddy (DEMO DATA)',
        role: 'volunteer',
        verificationStatus: 'verified',
        accountStatus: 'active',
        locationLabel: 'Khammam Relief Hub',
        coordinates: { lat: 17.255, lng: 80.165 },
        preferredLanguage: 'te',
        isDemo: true,
        createdAt: now,
        updatedAt: now,
        passwordHash: demoPassHash,
      },
      {
        id: '11111111-1111-1111-1111-111111111103',
        email: 'supplier.demo@resqswarm.local',
        fullName: 'Godavari Depot Manager (DEMO DATA)',
        role: 'supplier',
        verificationStatus: 'verified',
        accountStatus: 'active',
        locationLabel: 'Depot A',
        coordinates: { lat: 17.22, lng: 80.11 },
        preferredLanguage: 'en',
        isDemo: true,
        createdAt: now,
        updatedAt: now,
        passwordHash: demoPassHash,
      },
      {
        id: '11111111-1111-1111-1111-111111111104',
        email: 'official.demo@resqswarm.local',
        fullName: 'District Emergency Coordinator (DEMO DATA)',
        role: 'official',
        verificationStatus: 'verified',
        accountStatus: 'active',
        locationLabel: 'District EOC',
        coordinates: { lat: 17.24, lng: 80.14 },
        preferredLanguage: 'en',
        isDemo: true,
        createdAt: now,
        updatedAt: now,
        passwordHash: demoPassHash,
      },
      {
        id: '11111111-1111-1111-1111-111111111105',
        email: 'driver.demo@resqswarm.local',
        fullName: 'Suresh Babu (DEMO DATA)',
        role: 'driver',
        verificationStatus: 'verified',
        accountStatus: 'active',
        locationLabel: 'Fleet Depot 1',
        coordinates: { lat: 17.225, lng: 80.115 },
        preferredLanguage: 'te',
        isDemo: true,
        createdAt: now,
        updatedAt: now,
        passwordHash: demoPassHash,
      },
      {
        id: '11111111-1111-1111-1111-111111111106',
        email: 'admin.demo@resqswarm.local',
        fullName: 'Platform Administrator (DEMO DATA)',
        role: 'admin',
        verificationStatus: 'verified',
        accountStatus: 'active',
        locationLabel: 'Command Center',
        preferredLanguage: 'en',
        isDemo: true,
        createdAt: now,
        updatedAt: now,
        passwordHash: demoPassHash,
      },
    ];

    for (const u of demoUsers) {
      this.users.set(u.id, u);
    }

    // Seed Incidents for Villages A, B, C (Section 30)
    this.incidents = [
      {
        id: '22222222-2222-2222-2222-222222222201',
        reporterId: '11111111-1111-1111-1111-111111111101',
        title: '[DEMO DATA] Village A Severe Flood & Drinking Water Shortage',
        description:
          'Floodwaters entered low-lying homes in Village A. 1,200 residents need drinking water, food packets, and medical kits.',
        originalLanguage: 'en',
        category: 'flood',
        status: 'verified',
        affectedPeopleCount: 1200,
        waterRequirementUnits: 500,
        foodRequirementUnits: 300,
        medicalRequirementUnits: 50,
        locationLabel: 'Village A (DEMO DATA)',
        coordinates: { lat: 17.2473, lng: 80.1514, label: 'Village A' },
        contactPreference: 'in_app',
        mediaUrls: [],
        aiRecommendedUrgency: 'critical',
        aiConfidence: 0.91,
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: '22222222-2222-2222-2222-222222222202',
        reporterId: '11111111-1111-1111-1111-111111111101',
        title: '[DEMO DATA] Village B Flooded Access & Supply Request',
        description:
          'Village B cut off by rising river water. 800 residents require water, food packets, and medical supplies.',
        originalLanguage: 'en',
        category: 'flood',
        status: 'verified',
        affectedPeopleCount: 800,
        waterRequirementUnits: 300,
        foodRequirementUnits: 200,
        medicalRequirementUnits: 30,
        locationLabel: 'Village B (DEMO DATA)',
        coordinates: { lat: 17.29, lng: 80.21, label: 'Village B' },
        contactPreference: 'in_app',
        mediaUrls: [],
        aiRecommendedUrgency: 'high',
        aiConfidence: 0.87,
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: '22222222-2222-2222-2222-222222222203',
        reporterId: '11111111-1111-1111-1111-111111111101',
        title: '[DEMO DATA] Village C Flood Relief Request',
        description:
          '600 residents in Village C shelter require drinking water, food packets, and first-aid medical kits.',
        originalLanguage: 'en',
        category: 'flood',
        status: 'verified',
        affectedPeopleCount: 600,
        waterRequirementUnits: 400,
        foodRequirementUnits: 250,
        medicalRequirementUnits: 20,
        locationLabel: 'Village C (DEMO DATA)',
        coordinates: { lat: 17.21, lng: 80.265, label: 'Village C' },
        contactPreference: 'in_app',
        mediaUrls: [],
        aiRecommendedUrgency: 'high',
        aiConfidence: 0.84,
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      },
    ];

    // Seed Suppliers A, B, C (Section 30)
    this.suppliers = [
      {
        id: '33333333-3333-3333-3333-333333333301',
        ownerId: '11111111-1111-1111-1111-111111111103',
        businessName: 'Supplier A - Godavari Relief Depot (DEMO DATA)',
        category: 'Relief materials',
        verified: true,
        locationLabel: 'Depot A (DEMO DATA)',
        coordinates: { lat: 17.22, lng: 80.11 },
        operatingStatus: 'open',
        deliveryCapable: true,
        serviceRadiusKm: 50,
        isDemo: true,
        createdAt: now,
      },
      {
        id: '33333333-3333-3333-3333-333333333302',
        ownerId: '11111111-1111-1111-1111-111111111103',
        businessName: 'Supplier B - Krishna Valley Stores (DEMO DATA)',
        category: 'Grocery',
        verified: true,
        locationLabel: 'Depot B (DEMO DATA)',
        coordinates: { lat: 17.32, lng: 80.18 },
        operatingStatus: 'open',
        deliveryCapable: true,
        serviceRadiusKm: 45,
        isDemo: true,
        createdAt: now,
      },
      {
        id: '33333333-3333-3333-3333-333333333303',
        ownerId: '11111111-1111-1111-1111-111111111103',
        businessName: 'Supplier C - Regional Medical & Water Hub (DEMO DATA)',
        category: 'Medical supplies',
        verified: true,
        locationLabel: 'Depot C (DEMO DATA)',
        coordinates: { lat: 17.26, lng: 80.29 },
        operatingStatus: 'open',
        deliveryCapable: true,
        serviceRadiusKm: 60,
        isDemo: true,
        createdAt: now,
      },
    ];

    // Seed Exact Products from Section 30
    this.products = [
      {
        id: '44444444-4444-4444-4444-444444444401',
        supplierId: '33333333-3333-3333-3333-333333333301',
        supplierName: 'Supplier A - Godavari Relief Depot (DEMO DATA)',
        name: 'Drinking Water Cans (DEMO DATA)',
        category: 'water',
        description: '20L sealed drinking water units',
        availableQuantity: 500,
        reservedQuantity: 0,
        unit: 'units',
        trustLevel: 'verified',
        status: 'available',
        isDemo: true,
        updatedAt: now,
      },
      {
        id: '44444444-4444-4444-4444-444444444402',
        supplierId: '33333333-3333-3333-3333-333333333301',
        supplierName: 'Supplier A - Godavari Relief Depot (DEMO DATA)',
        name: 'Emergency Food Packets (DEMO DATA)',
        category: 'food',
        description: 'Ready-to-eat meal packets',
        availableQuantity: 200,
        reservedQuantity: 0,
        unit: 'packets',
        trustLevel: 'verified',
        status: 'available',
        isDemo: true,
        updatedAt: now,
      },
      {
        id: '44444444-4444-4444-4444-444444444403',
        supplierId: '33333333-3333-3333-3333-333333333301',
        supplierName: 'Supplier A - Godavari Relief Depot (DEMO DATA)',
        name: 'First-Aid Medical Kits (DEMO DATA)',
        category: 'medical',
        description: 'Standard flood relief medical kits',
        availableQuantity: 30,
        reservedQuantity: 0,
        unit: 'kits',
        trustLevel: 'verified',
        status: 'available',
        isDemo: true,
        updatedAt: now,
      },
      {
        id: '44444444-4444-4444-4444-444444444404',
        supplierId: '33333333-3333-3333-3333-333333333302',
        supplierName: 'Supplier B - Krishna Valley Stores (DEMO DATA)',
        name: 'Drinking Water Cans (DEMO DATA)',
        category: 'water',
        description: '20L sealed drinking water units',
        availableQuantity: 400,
        reservedQuantity: 0,
        unit: 'units',
        trustLevel: 'verified',
        status: 'available',
        isDemo: true,
        updatedAt: now,
      },
      {
        id: '44444444-4444-4444-4444-444444444405',
        supplierId: '33333333-3333-3333-3333-333333333302',
        supplierName: 'Supplier B - Krishna Valley Stores (DEMO DATA)',
        name: 'Emergency Food Packets (DEMO DATA)',
        category: 'food',
        description: 'Ready-to-eat meal packets',
        availableQuantity: 300,
        reservedQuantity: 0,
        unit: 'packets',
        trustLevel: 'verified',
        status: 'available',
        isDemo: true,
        updatedAt: now,
      },
      {
        id: '44444444-4444-4444-4444-444444444406',
        supplierId: '33333333-3333-3333-3333-333333333302',
        supplierName: 'Supplier B - Krishna Valley Stores (DEMO DATA)',
        name: 'First-Aid Medical Kits (DEMO DATA)',
        category: 'medical',
        description: 'Standard flood relief medical kits',
        availableQuantity: 50,
        reservedQuantity: 0,
        unit: 'kits',
        trustLevel: 'verified',
        status: 'available',
        isDemo: true,
        updatedAt: now,
      },
      {
        id: '44444444-4444-4444-4444-444444444407',
        supplierId: '33333333-3333-3333-3333-333333333303',
        supplierName: 'Supplier C - Regional Medical & Water Hub (DEMO DATA)',
        name: 'Drinking Water Cans (DEMO DATA)',
        category: 'water',
        description: '20L sealed drinking water units',
        availableQuantity: 500,
        reservedQuantity: 0,
        unit: 'units',
        trustLevel: 'verified',
        status: 'available',
        isDemo: true,
        updatedAt: now,
      },
      {
        id: '44444444-4444-4444-4444-444444444408',
        supplierId: '33333333-3333-3333-3333-333333333303',
        supplierName: 'Supplier C - Regional Medical & Water Hub (DEMO DATA)',
        name: 'Emergency Food Packets (DEMO DATA)',
        category: 'food',
        description: 'Ready-to-eat meal packets',
        availableQuantity: 400,
        reservedQuantity: 0,
        unit: 'packets',
        trustLevel: 'verified',
        status: 'available',
        isDemo: true,
        updatedAt: now,
      },
      {
        id: '44444444-4444-4444-4444-444444444409',
        supplierId: '33333333-3333-3333-3333-333333333303',
        supplierName: 'Supplier C - Regional Medical & Water Hub (DEMO DATA)',
        name: 'First-Aid Medical Kits (DEMO DATA)',
        category: 'medical',
        description: 'Standard flood relief medical kits',
        availableQuantity: 50,
        reservedQuantity: 0,
        unit: 'kits',
        trustLevel: 'verified',
        status: 'available',
        isDemo: true,
        updatedAt: now,
      },
    ];

    // Supply Requests for Villages A, B, C
    this.supplyRequests = [
      {
        id: '77777777-7777-7777-7777-777777777701',
        incidentId: '22222222-2222-2222-2222-222222222201',
        requestedBy: '11111111-1111-1111-1111-111111111104',
        villageName: 'Village A (DEMO DATA)',
        coordinates: { lat: 17.2473, lng: 80.1514 },
        affectedPopulation: 1200,
        priorityScore: 86.5,
        priorityLevel: 'critical',
        waterRequired: 500,
        foodRequired: 300,
        medicalRequired: 50,
        status: 'pending',
        isDemo: true,
        createdAt: now,
      },
      {
        id: '77777777-7777-7777-7777-777777777702',
        incidentId: '22222222-2222-2222-2222-222222222202',
        requestedBy: '11111111-1111-1111-1111-111111111104',
        villageName: 'Village B (DEMO DATA)',
        coordinates: { lat: 17.29, lng: 80.21 },
        affectedPopulation: 800,
        priorityScore: 62.4,
        priorityLevel: 'high',
        waterRequired: 300,
        foodRequired: 200,
        medicalRequired: 30,
        status: 'pending',
        isDemo: true,
        createdAt: now,
      },
      {
        id: '77777777-7777-7777-7777-777777777703',
        incidentId: '22222222-2222-2222-2222-222222222203',
        requestedBy: '11111111-1111-1111-1111-111111111104',
        villageName: 'Village C (DEMO DATA)',
        coordinates: { lat: 17.21, lng: 80.265 },
        affectedPopulation: 600,
        priorityScore: 53.2,
        priorityLevel: 'high',
        waterRequired: 400,
        foodRequired: 250,
        medicalRequired: 20,
        status: 'pending',
        isDemo: true,
        createdAt: now,
      },
    ];

    // Road Conditions
    this.roadConditions = [
      {
        id: '55555555-5555-5555-5555-555555555501',
        segmentName: 'NH-365A Bridge Approach (Route A)',
        status: 'closed',
        verified: true,
        hazardType: 'flood_submersion',
        coordinates: { lat: 17.235, lng: 80.132 },
        reportedAt: now,
        freshnessMinutes: 12,
        isDemo: true,
      },
      {
        id: '55555555-5555-5555-5555-555555555502',
        segmentName: 'Bypass Ring Road (Route B)',
        status: 'unknown',
        verified: false,
        coordinates: { lat: 17.265, lng: 80.145 },
        reportedAt: now,
        freshnessMinutes: 140,
        isDemo: true,
      },
    ];

    // Vehicles
    this.vehicles = [
      {
        id: '66666666-6666-6666-6666-666666666601',
        registrationId: 'TS-04-DEMO-101',
        vehicleType: 'truck',
        capacityUnits: 600,
        maxWeightKg: 5000,
        status: 'available',
        driverId: '11111111-1111-1111-1111-111111111105',
        driverName: 'Suresh Babu (DEMO DATA)',
        currentLocation: { lat: 17.22, lng: 80.11 },
        locationSimulated: true,
        isDemo: true,
      },
      {
        id: '66666666-6666-6666-6666-666666666602',
        registrationId: 'TS-04-DEMO-202',
        vehicleType: 'van',
        capacityUnits: 250,
        maxWeightKg: 1800,
        status: 'available',
        locationSimulated: true,
        isDemo: true,
      },
      {
        id: '66666666-6666-6666-6666-666666666603',
        registrationId: 'TS-04-DEMO-303',
        vehicleType: 'boat',
        capacityUnits: 150,
        maxWeightKg: 1200,
        status: 'available',
        locationSimulated: true,
        isDemo: true,
      },
    ];

    // Community Posts
    this.posts = [
      {
        id: '88888888-8888-8888-8888-888888888801',
        authorId: '11111111-1111-1111-1111-111111111104',
        authorName: 'District Emergency Coordinator (DEMO DATA)',
        authorRole: 'official',
        category: 'road_conditions',
        title: '[DEMO DATA] NH-365A Bridge Approach Closed Due to Floodwaters',
        content:
          'Confirmed road closure on NH-365A Bridge Approach. Delivery vehicles and citizens must avoid this corridor until further notice.',
        approximateLocation: 'NH-365A Corridor',
        coordinates: { lat: 17.235, lng: 80.132 },
        mediaUrls: [],
        isEmergency: true,
        verificationStatus: 'verified',
        responseStatus: 'Route Advisory Active',
        likesCount: 24,
        commentsCount: 2,
        flaggedCount: 0,
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: '88888888-8888-8888-8888-888888888802',
        authorId: '11111111-1111-1111-1111-111111111102',
        authorName: 'Ananya Reddy (DEMO DATA)',
        authorRole: 'volunteer',
        category: 'water_availability',
        title: '[DEMO DATA] Drinking Water Distribution Camp at Khammam High School',
        content:
          'Volunteers have set up clean drinking water distribution for families displaced from Village A. Bring clean containers if possible.',
        approximateLocation: 'Khammam Relief Hub',
        coordinates: { lat: 17.255, lng: 80.165 },
        mediaUrls: [],
        isEmergency: false,
        verificationStatus: 'verified',
        responseStatus: 'Active',
        likesCount: 18,
        commentsCount: 0,
        flaggedCount: 0,
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      },
    ];

    // Volunteers
    this.volunteers = [
      {
        id: '99999999-9999-9999-9999-999999999901',
        userId: '11111111-1111-1111-1111-111111111102',
        fullName: 'Ananya Reddy (DEMO DATA)',
        verified: true,
        serviceArea: 'Khammam & Village A/B',
        coordinates: { lat: 17.255, lng: 80.165 },
        skills: ['Water distribution', 'Food distribution', 'Translation (Telugu/English)'],
        available: true,
        preferredCategories: ['flood', 'drinking_water_shortage', 'food_shortage'],
        isDemo: true,
      },
    ];

    // Conversations
    this.conversations = [
      {
        id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
        title: 'Flood Response Coordination Room (DEMO DATA)',
        type: 'emergency_room',
        incidentId: '22222222-2222-2222-2222-222222222201',
        memberIds: [
          '11111111-1111-1111-1111-111111111101',
          '11111111-1111-1111-1111-111111111102',
          '11111111-1111-1111-1111-111111111103',
          '11111111-1111-1111-1111-111111111104',
          '11111111-1111-1111-1111-111111111105',
        ],
        lastMessageAt: now,
      },
    ];

    this.messages = [
      {
        id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
        conversationId: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
        senderId: '11111111-1111-1111-1111-111111111104',
        senderName: 'District Emergency Coordinator (DEMO DATA)',
        content:
          '[DEMO DATA] Emergency coordination room active for Village A, B, and C flood response. Please verify road conditions before dispatch.',
        deliveryState: 'read',
        createdAt: now,
      },
    ];

    // Initial Approval Request
    this.approvals = [
      {
        id: 'cccccccc-cccc-cccc-cccc-cccccccccccc',
        workflowId: 'dddddddd-dddd-dddd-dddd-dddddddddddd',
        actionType: 'supply_reservation',
        title: '[DEMO DATA] Approve Village A Water & Food Allocation (Supplier A)',
        summary:
          'Reserve 500 water units and 200 food packets from Supplier A for Village A, routed via Bypass Ring Road (Route B) with uncertainty warning.',
        payload: {
          supplyRequestId: '77777777-7777-7777-7777-777777777701',
          supplierId: '33333333-3333-3333-3333-333333333301',
          vehicleId: '66666666-6666-6666-6666-666666666601',
          routeId: 'route-b-bypass',
        },
        status: 'pending',
        createdAt: now,
        updatedAt: now,
      },
    ];

    // Initial Workflow Run
    this.workflows = [
      {
        id: 'dddddddd-dddd-dddd-dddd-dddddddddddd',
        incidentId: '22222222-2222-2222-2222-222222222201',
        triggerType: 'demo_flood_scenario',
        status: 'awaiting_approval',
        approvalRequestId: 'cccccccc-cccc-cccc-cccc-cccccccccccc',
        agentRuns: [
          {
            agentId: 'emergency_intake',
            taskId: 'task-intake-demo',
            status: 'completed',
            inputSummary: 'Village A flood report (1,200 affected)',
            output: { category: 'flood', water: 500, food: 300, medical: 50 },
            evidenceRefs: ['22222222-2222-2222-2222-222222222201'],
            confidence: 0.91,
            timestamp: now,
            errors: [],
          },
          {
            agentId: 'route_optimisation',
            taskId: 'task-route-demo',
            status: 'warning',
            inputSummary: 'Evaluate Depot A to Village A routes',
            output: {
              recommendedRoute: 'route-b-bypass',
              rejectedRoute: 'route-a-direct',
              reason: 'NH-365A Bridge Approach confirmed closed',
            },
            evidenceRefs: ['55555555-5555-5555-5555-555555555501'],
            uncertaintyNote: 'Bypass Ring Road condition is UNKNOWN; operator review required.',
            timestamp: now,
            errors: [],
          },
        ],
        createdAt: now,
        updatedAt: now,
      },
    ];
  }
}

export const store = new DataStore();
