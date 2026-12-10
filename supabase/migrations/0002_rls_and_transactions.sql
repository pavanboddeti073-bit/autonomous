-- ResQSwarm Row Level Security Policies & Transactional Stock Reservation

-- Enable RLS on all sensitive tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE emergency_incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE volunteers ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversation_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE supplier_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE supply_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE approval_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Helper function to check if current auth user has an official/admin role
CREATE OR REPLACE FUNCTION is_official_or_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1
    FROM profiles p
    JOIN user_roles ur ON ur.user_id = p.id
    WHERE p.auth_user_id = auth.uid()
      AND ur.role IN ('official', 'emergency_coordinator', 'admin')
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Profiles: users can view/update own profile; officials/admins can view all
CREATE POLICY profiles_self_select ON profiles
  FOR SELECT USING (auth_user_id = auth.uid() OR is_official_or_admin());

CREATE POLICY profiles_self_update ON profiles
  FOR UPDATE USING (auth_user_id = auth.uid());

-- Community posts: public read, authenticated write, author or admin delete
CREATE POLICY posts_public_read ON community_posts
  FOR SELECT USING (TRUE);

CREATE POLICY posts_author_write ON community_posts
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = author_id AND p.auth_user_id = auth.uid())
  );

-- Emergency incidents: reporter can read own; officials/coordinators can read all
CREATE POLICY incidents_reporter_or_official_read ON emergency_incidents
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = reporter_id AND p.auth_user_id = auth.uid())
    OR is_official_or_admin()
  );

-- Conversations & Messages: strictly restricted to conversation members
CREATE POLICY messages_member_only_read ON messages
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM conversation_members cm
      JOIN profiles p ON p.id = cm.user_id
      WHERE cm.conversation_id = messages.conversation_id
        AND p.auth_user_id = auth.uid()
    )
  );

CREATE POLICY messages_member_only_insert ON messages
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM conversation_members cm
      JOIN profiles p ON p.id = cm.user_id
      WHERE cm.conversation_id = messages.conversation_id
        AND p.auth_user_id = auth.uid()
        AND p.id = messages.sender_id
    )
  );

-- Suppliers & Inventory: public read of verified supplier products, owner write
CREATE POLICY products_read_all ON supplier_products
  FOR SELECT USING (TRUE);

CREATE POLICY products_owner_modify ON supplier_products
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM suppliers s
      JOIN profiles p ON p.id = s.owner_id
      WHERE s.id = supplier_products.supplier_id
        AND p.auth_user_id = auth.uid()
    )
    OR is_official_or_admin()
  );

-- Notifications: strictly own notifications
CREATE POLICY notifications_own_read ON notifications
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = notifications.user_id AND p.auth_user_id = auth.uid())
  );

-- Audit logs: admin/official read only
CREATE POLICY audit_logs_official_read ON audit_logs
  FOR SELECT USING (is_official_or_admin());

-- Atomic transactional stock reservation function (prevents concurrent double-booking)
CREATE OR REPLACE FUNCTION reserve_supplier_stock(
  p_product_id UUID,
  p_supply_request_id UUID,
  p_quantity INT,
  p_reserved_by UUID
)
RETURNS UUID AS $$
DECLARE
  v_available INT;
  v_reservation_id UUID;
BEGIN
  IF p_quantity <= 0 THEN
    RAISE EXCEPTION 'Reservation quantity must be positive';
  END IF;

  -- Lock row for update inside transaction
  SELECT available_quantity INTO v_available
  FROM supplier_products
  WHERE id = p_product_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product % not found', p_product_id;
  END IF;

  IF v_available < p_quantity THEN
    RAISE EXCEPTION 'Insufficient stock: requested %, available %', p_quantity, v_available;
  END IF;

  UPDATE supplier_products
  SET
    available_quantity = available_quantity - p_quantity,
    reserved_quantity = reserved_quantity + p_quantity,
    status = CASE
      WHEN (available_quantity - p_quantity) = 0 THEN 'out_of_stock'
      WHEN (available_quantity - p_quantity) < 25 THEN 'low_stock'
      ELSE 'available'
    END,
    updated_at = NOW()
  WHERE id = p_product_id;

  INSERT INTO stock_reservations (product_id, supply_request_id, quantity, status, reserved_by)
  VALUES (p_product_id, p_supply_request_id, p_quantity, 'reserved', p_reserved_by)
  RETURNING id INTO v_reservation_id;

  INSERT INTO inventory_movements (product_id, movement_type, quantity, actor_id, reference_id, note)
  VALUES (p_product_id, 'reserve', p_quantity, p_reserved_by, v_reservation_id, 'Atomic stock reservation');

  RETURN v_reservation_id;
END;
$$ LANGUAGE plpgsql;
