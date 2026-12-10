import { z } from 'zod';

export const geoPointSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracyMeters: z.number().nonnegative().optional(),
  label: z.string().max(200).optional(),
});

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  fullName: z.string().min(2).max(120),
  requestedRole: z
    .enum([
      'citizen',
      'volunteer',
      'supplier',
      'shop_owner',
      'driver',
      'village_officer',
      'emergency_coordinator',
      'official',
    ])
    .default('citizen'),
  preferredLanguage: z.enum(['en', 'te', 'hi']).default('en'),
  locationLabel: z.string().max(200).optional(),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const createPostSchema = z.object({
  category: z.enum([
    'emergency',
    'help_needed',
    'food_availability',
    'water_availability',
    'medical_assistance',
    'road_conditions',
    'network_issues',
    'volunteer_activity',
    'general',
  ]),
  title: z.string().min(3).max(160),
  content: z.string().min(5).max(3000),
  approximateLocation: z.string().max(200).optional(),
  coordinates: geoPointSchema.optional(),
  mediaUrls: z.array(z.string().url()).max(5).default([]),
  isEmergency: z.boolean().default(false),
});

export const createIncidentSchema = z.object({
  title: z.string().min(3).max(180),
  description: z.string().min(5).max(4000),
  originalLanguage: z.enum(['en', 'te', 'hi']).default('en'),
  category: z.enum([
    'flood',
    'cyclone',
    'earthquake',
    'fire',
    'medical_emergency',
    'food_shortage',
    'drinking_water_shortage',
    'road_blockage',
    'network_disruption',
    'missing_assistance',
    'other',
  ]),
  affectedPeopleCount: z.number().int().nonnegative().max(1000000).optional(),
  waterRequirementUnits: z.number().int().nonnegative().optional(),
  foodRequirementUnits: z.number().int().nonnegative().optional(),
  medicalRequirementUnits: z.number().int().nonnegative().optional(),
  otherSupplies: z.string().max(500).optional(),
  locationLabel: z.string().min(2).max(240),
  coordinates: geoPointSchema.optional(),
  contactPreference: z.enum(['in_app', 'phone_verified_only', 'none']).default('in_app'),
  mediaUrls: z.array(z.string().url()).max(5).default([]),
});

export const updateIncidentStatusSchema = z.object({
  status: z.enum([
    'submitted',
    'pending_verification',
    'verified',
    'assigned',
    'assistance_in_progress',
    'resolved',
    'closed',
    'rejected',
  ]),
  reason: z.string().max(500).optional(),
});

export const createSupplierProductSchema = z.object({
  name: z.string().min(2).max(140),
  category: z.enum(['water', 'food', 'medical', 'essential_goods', 'other']),
  description: z.string().max(500).default(''),
  availableQuantity: z.number().int().nonnegative(),
  unit: z.string().min(1).max(40),
  price: z.number().nonnegative().optional(),
});

export const reserveStockSchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().positive(),
  supplyRequestId: z.string().min(1),
});

export const createSupplyRequestSchema = z.object({
  incidentId: z.string().optional(),
  villageName: z.string().min(2).max(160),
  coordinates: geoPointSchema,
  affectedPopulation: z.number().int().positive(),
  waterRequired: z.number().int().nonnegative().default(0),
  foodRequired: z.number().int().nonnegative().default(0),
  medicalRequired: z.number().int().nonnegative().default(0),
  vulnerablePopulationCount: z.number().int().nonnegative().default(0),
});

export const evaluateRoutesSchema = z.object({
  origin: geoPointSchema,
  destination: geoPointSchema,
  vehicleType: z.enum(['truck', 'van', 'pickup', 'boat', 'ambulance']).default('truck'),
  requiredCapacityUnits: z.number().int().positive().default(100),
});

export const sendMessageSchema = z.object({
  content: z.string().min(1).max(3000),
  attachmentUrl: z.string().url().optional(),
});

export const approvalDecisionSchema = z.object({
  decision: z.enum(['approved', 'rejected', 'adjusted']),
  note: z.string().max(600).optional(),
});
