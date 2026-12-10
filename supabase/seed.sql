-- ResQSwarm Hackathon Demonstration Seed Data
-- ALL RECORDS BELOW ARE CLEARLY LABELLED AS DEMO DATA (is_demo = TRUE).

-- Demo Profiles
INSERT INTO profiles (id, email, full_name, location_label, preferred_language, is_demo) VALUES
  ('11111111-1111-1111-1111-111111111101', 'citizen.demo@resqswarm.local', 'Ramesh Kumar (DEMO DATA)', 'Village A - Flood Zone', 'te', TRUE),
  ('11111111-1111-1111-1111-111111111102', 'volunteer.demo@resqswarm.local', 'Ananya Reddy (DEMO DATA)', 'Khammam Relief Hub', 'te', TRUE),
  ('11111111-1111-1111-1111-111111111103', 'supplierA.demo@resqswarm.local', 'Godavari Essentials Owner (DEMO DATA)', 'Regional Hub A', 'en', TRUE),
  ('11111111-1111-1111-1111-111111111104', 'official.demo@resqswarm.local', 'District Emergency Coordinator (DEMO DATA)', 'District EOC', 'en', TRUE),
  ('11111111-1111-1111-1111-111111111105', 'driver.demo@resqswarm.local', 'Suresh Babu (DEMO DATA)', 'Fleet Depot 1', 'te', TRUE)
ON CONFLICT (id) DO NOTHING;

-- Demo Roles
INSERT INTO user_roles (user_id, role, is_primary) VALUES
  ('11111111-1111-1111-1111-111111111101', 'citizen', TRUE),
  ('11111111-1111-1111-1111-111111111102', 'volunteer', TRUE),
  ('11111111-1111-1111-1111-111111111103', 'supplier', TRUE),
  ('11111111-1111-1111-1111-111111111104', 'official', TRUE),
  ('11111111-1111-1111-1111-111111111105', 'driver', TRUE)
ON CONFLICT DO NOTHING;

-- Demo Flood Incidents (Villages A, B, C)
INSERT INTO emergency_incidents (
  id, reporter_id, title, description, original_language, category, status,
  affected_people_count, water_requirement_units, food_requirement_units, medical_requirement_units,
  location_label, location, is_demo
) VALUES
  ('22222222-2222-2222-2222-222222222201', '11111111-1111-1111-1111-111111111101',
   '[DEMO DATA] Village A Severe Flood & Drinking Water Shortage',
   'Floodwaters entered low-lying homes in Village A. 1,200 residents need drinking water, food packets, and medical kits.',
   'en', 'flood', 'verified', 1200, 500, 300, 50,
   'Village A (DEMO DATA)', ST_SetSRID(ST_MakePoint(80.1514, 17.2473), 4326)::geography, TRUE),
  ('22222222-2222-2222-2222-222222222202', '11111111-1111-1111-1111-111111111101',
   '[DEMO DATA] Village B Flooded Access & Supply Request',
   'Village B cut off by rising river water. 800 residents require water, food packets, and medical supplies.',
   'en', 'flood', 'verified', 800, 300, 200, 30,
   'Village B (DEMO DATA)', ST_SetSRID(ST_MakePoint(80.2100, 17.2900), 4326)::geography, TRUE),
  ('22222222-2222-2222-2222-222222222203', '11111111-1111-1111-1111-111111111101',
   '[DEMO DATA] Village C Flood Relief Request',
   '600 residents in Village C shelter require drinking water, food packets, and first-aid medical kits.',
   'en', 'flood', 'verified', 600, 400, 250, 20,
   'Village C (DEMO DATA)', ST_SetSRID(ST_MakePoint(80.2650, 17.2100), 4326)::geography, TRUE)
ON CONFLICT (id) DO NOTHING;

-- Demo Suppliers A, B, C
INSERT INTO suppliers (id, owner_id, business_name, category, verified, location_label, location, operating_status, delivery_capable, service_radius_km, is_demo) VALUES
  ('33333333-3333-3333-3333-333333333301', '11111111-1111-1111-1111-111111111103', 'Supplier A - Godavari Relief Depot (DEMO DATA)', 'Relief materials', TRUE, 'Depot A (DEMO DATA)', ST_SetSRID(ST_MakePoint(80.1100, 17.2200), 4326)::geography, 'open', TRUE, 50, TRUE),
  ('33333333-3333-3333-3333-333333333302', '11111111-1111-1111-1111-111111111103', 'Supplier B - Krishna Valley Stores (DEMO DATA)', 'Grocery', TRUE, 'Depot B (DEMO DATA)', ST_SetSRID(ST_MakePoint(80.1800, 17.3200), 4326)::geography, 'open', TRUE, 45, TRUE),
  ('33333333-3333-3333-3333-333333333303', '11111111-1111-1111-1111-111111111103', 'Supplier C - Regional Medical & Water Hub (DEMO DATA)', 'Medical supplies', TRUE, 'Depot C (DEMO DATA)', ST_SetSRID(ST_MakePoint(80.2900, 17.2600), 4326)::geography, 'open', TRUE, 60, TRUE)
ON CONFLICT (id) DO NOTHING;

-- Demo Supplier Products (Exact Section 30 Quantities)
INSERT INTO supplier_products (id, supplier_id, name, category, description, available_quantity, reserved_quantity, unit, trust_level, status, is_demo) VALUES
  ('44444444-4444-4444-4444-444444444401', '33333333-3333-3333-3333-333333333301', 'Drinking Water Cans (DEMO DATA)', 'water', '20L sealed drinking water units', 500, 0, 'units', 'verified', 'available', TRUE),
  ('44444444-4444-4444-4444-444444444402', '33333333-3333-3333-3333-333333333301', 'Emergency Food Packets (DEMO DATA)', 'food', 'Ready-to-eat meal packets', 200, 0, 'packets', 'verified', 'available', TRUE),
  ('44444444-4444-4444-4444-444444444403', '33333333-3333-3333-3333-333333333301', 'First-Aid Medical Kits (DEMO DATA)', 'medical', 'Standard flood relief medical kits', 30, 0, 'kits', 'verified', 'available', TRUE),

  ('44444444-4444-4444-4444-444444444404', '33333333-3333-3333-3333-333333333302', 'Drinking Water Cans (DEMO DATA)', 'water', '20L sealed drinking water units', 400, 0, 'units', 'verified', 'available', TRUE),
  ('44444444-4444-4444-4444-444444444405', '33333333-3333-3333-3333-333333333302', 'Emergency Food Packets (DEMO DATA)', 'food', 'Ready-to-eat meal packets', 300, 0, 'packets', 'verified', 'available', TRUE),
  ('44444444-4444-4444-4444-444444444406', '33333333-3333-3333-3333-333333333302', 'First-Aid Medical Kits (DEMO DATA)', 'medical', 'Standard flood relief medical kits', 50, 0, 'kits', 'verified', 'available', TRUE),

  ('44444444-4444-4444-4444-444444444407', '33333333-3333-3333-3333-333333333303', 'Drinking Water Cans (DEMO DATA)', 'water', '20L sealed drinking water units', 500, 0, 'units', 'verified', 'available', TRUE),
  ('44444444-4444-4444-4444-444444444408', '33333333-3333-3333-3333-333333333303', 'Emergency Food Packets (DEMO DATA)', 'food', 'Ready-to-eat meal packets', 400, 0, 'packets', 'verified', 'available', TRUE),
  ('44444444-4444-4444-4444-444444444409', '33333333-3333-3333-3333-333333333303', 'First-Aid Medical Kits (DEMO DATA)', 'medical', 'Standard flood relief medical kits', 50, 0, 'kits', 'verified', 'available', TRUE)
ON CONFLICT (id) DO NOTHING;

-- Demo Road Conditions (Route A closed due to flood; Route B open/unknown)
INSERT INTO road_conditions (id, segment_name, status, verified, hazard_type, location, is_demo) VALUES
  ('55555555-5555-5555-5555-555555555501', 'NH-365A Bridge Approach (Route A)', 'closed', TRUE, 'flood_submersion', ST_SetSRID(ST_MakePoint(80.1320, 17.2350), 4326)::geography, TRUE),
  ('55555555-5555-5555-5555-555555555502', 'Bypass Ring Road (Route B)', 'unknown', FALSE, NULL, ST_SetSRID(ST_MakePoint(80.1450, 17.2650), 4326)::geography, TRUE)
ON CONFLICT (id) DO NOTHING;

-- Demo Vehicles
INSERT INTO vehicles (id, registration_id, vehicle_type, capacity_units, max_weight_kg, status, location_simulated, is_demo) VALUES
  ('66666666-6666-6666-6666-666666666601', 'TS-04-DEMO-101', 'truck', 600, 5000, 'available', TRUE, TRUE),
  ('66666666-6666-6666-6666-666666666602', 'TS-04-DEMO-202', 'van', 250, 1800, 'available', TRUE, TRUE),
  ('66666666-6666-6666-6666-666666666603', 'TS-04-DEMO-303', 'boat', 150, 1200, 'available', TRUE, TRUE)
ON CONFLICT (id) DO NOTHING;
