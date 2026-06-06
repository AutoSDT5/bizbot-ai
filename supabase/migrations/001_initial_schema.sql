-- =============================================================
-- BizBot Ai — Initial Schema Migration
-- Version: 001 (2025-05-26)
-- =============================================================
-- Run this in Supabase SQL Editor to create all tables,
-- indexes, and Row-Level Security policies.
-- =============================================================

-- ---------------------------
-- 1. Users
-- ---------------------------
CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  name text NOT NULL,
  phone text,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------
-- 2. Businesses
-- ---------------------------
CREATE TABLE businesses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  industry text,
  contact_email text,
  contact_phone text,
  address text,
  logo_url text,
  chatbot_enabled boolean NOT NULL DEFAULT false,
  whatsapp_phone_number_id text,
  whatsapp_api_key text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------
-- 3. FAQs
-- ---------------------------
CREATE TABLE faqs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  question text NOT NULL,
  answer text NOT NULL,
  category text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------
-- 4. Products
-- ---------------------------
CREATE TABLE products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  price numeric(10,2),
  category text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------
-- 5. Services
-- ---------------------------
CREATE TABLE services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  duration_minutes integer,
  price numeric(10,2),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------
-- 6. Leads
-- ---------------------------
CREATE TABLE leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  customer_name text,
  customer_phone text,
  email text,
  source text NOT NULL DEFAULT 'chat' CHECK (source IN ('chat', 'whatsapp')),
  message text,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'converted', 'lost')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------
-- 7. Appointments
-- ---------------------------
CREATE TABLE appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  customer_name text NOT NULL,
  customer_phone text,
  email text,
  service text NOT NULL,
  service_id uuid REFERENCES services(id) ON DELETE SET NULL,
  date date NOT NULL,
  time_slot time NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'cancelled', 'completed')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------
-- 8. Chat Logs
-- ---------------------------
CREATE TABLE chat_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  customer_phone text,
  session_id text,
  message text NOT NULL,
  response text NOT NULL,
  source text NOT NULL DEFAULT 'dashboard' CHECK (source IN ('dashboard', 'whatsapp')),
  intent text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------
-- 9. Subscriptions
-- ---------------------------
CREATE TABLE subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  plan text NOT NULL CHECK (plan IN ('basic', 'pro', 'business')),
  stripe_subscription_id text UNIQUE,
  stripe_customer_id text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled', 'past_due', 'incomplete', 'trialing')),
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- =============================================================
-- Indexes
-- =============================================================
CREATE INDEX idx_businesses_user_id ON businesses(user_id);
CREATE INDEX idx_faqs_business_id ON faqs(business_id);
CREATE INDEX idx_products_business_id ON products(business_id);
CREATE INDEX idx_services_business_id ON services(business_id);
CREATE INDEX idx_leads_business_id ON leads(business_id);
CREATE INDEX idx_appointments_business_id ON appointments(business_id);
CREATE INDEX idx_chat_logs_business_id ON chat_logs(business_id);
CREATE INDEX idx_subscriptions_user_id ON subscriptions(user_id);
CREATE INDEX idx_subscriptions_business_id ON subscriptions(business_id);

CREATE INDEX idx_leads_status ON leads(status);
CREATE INDEX idx_leads_created_at ON leads(created_at DESC);
CREATE INDEX idx_appointments_date ON appointments(date);
CREATE INDEX idx_appointments_status ON appointments(status);
CREATE INDEX idx_appointments_date_status ON appointments(date, status);
CREATE INDEX idx_chat_logs_created_at ON chat_logs(created_at DESC);
CREATE INDEX idx_chat_logs_session_id ON chat_logs(session_id);
CREATE INDEX idx_subscriptions_status ON subscriptions(status);
CREATE INDEX idx_subscriptions_plan ON subscriptions(plan);

-- Full-text search indexes
CREATE INDEX idx_faqs_question ON faqs USING gin(to_tsvector('english', question));
CREATE INDEX idx_products_name ON products USING gin(to_tsvector('english', name));
CREATE INDEX idx_services_name ON services USING gin(to_tsvector('english', name));

-- Unique active subscription per business
CREATE UNIQUE INDEX idx_subscriptions_active_per_business
  ON subscriptions(business_id)
  WHERE status = 'active';

-- =============================================================
-- Auth Trigger: Auto-create user profile on signup
-- =============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.users (id, email, name, phone)
  VALUES (
    new.id,
    new.email,
    COALESCE(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'phone'
  );
  RETURN new;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- =============================================================
-- Row-Level Security
-- =============================================================

-- Helper functions
CREATE OR REPLACE FUNCTION auth.user_owns_business(target_business_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM businesses
    WHERE id = target_business_id AND user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION auth.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM users
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- Enable RLS
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE services ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;

-- Users
CREATE POLICY "Users can view own profile" ON users FOR SELECT
  USING (id = auth.uid() OR auth.is_admin());
CREATE POLICY "Users can update own profile" ON users FOR UPDATE
  USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- Businesses
CREATE POLICY "Users can view own businesses" ON businesses FOR SELECT
  USING (user_id = auth.uid() OR auth.is_admin());
CREATE POLICY "Users can insert own businesses" ON businesses FOR INSERT
  WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users can update own businesses" ON businesses FOR UPDATE
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users can delete own businesses" ON businesses FOR DELETE
  USING (user_id = auth.uid());

-- FAQs
CREATE POLICY "Users can view own business faqs" ON faqs FOR SELECT
  USING (auth.user_owns_business(business_id) OR auth.is_admin());
CREATE POLICY "Users can insert own business faqs" ON faqs FOR INSERT
  WITH CHECK (auth.user_owns_business(business_id));
CREATE POLICY "Users can update own business faqs" ON faqs FOR UPDATE
  USING (auth.user_owns_business(business_id)) WITH CHECK (auth.user_owns_business(business_id));
CREATE POLICY "Users can delete own business faqs" ON faqs FOR DELETE
  USING (auth.user_owns_business(business_id));

-- Products
CREATE POLICY "Users can view own business products" ON products FOR SELECT
  USING (auth.user_owns_business(business_id) OR auth.is_admin());
CREATE POLICY "Users can insert own business products" ON products FOR INSERT
  WITH CHECK (auth.user_owns_business(business_id));
CREATE POLICY "Users can update own business products" ON products FOR UPDATE
  USING (auth.user_owns_business(business_id)) WITH CHECK (auth.user_owns_business(business_id));
CREATE POLICY "Users can delete own business products" ON products FOR DELETE
  USING (auth.user_owns_business(business_id));

-- Services
CREATE POLICY "Users can view own business services" ON services FOR SELECT
  USING (auth.user_owns_business(business_id) OR auth.is_admin());
CREATE POLICY "Users can insert own business services" ON services FOR INSERT
  WITH CHECK (auth.user_owns_business(business_id));
CREATE POLICY "Users can update own business services" ON services FOR UPDATE
  USING (auth.user_owns_business(business_id)) WITH CHECK (auth.user_owns_business(business_id));
CREATE POLICY "Users can delete own business services" ON services FOR DELETE
  USING (auth.user_owns_business(business_id));

-- Leads
CREATE POLICY "Users can view own business leads" ON leads FOR SELECT
  USING (auth.user_owns_business(business_id) OR auth.is_admin());
CREATE POLICY "Users can insert own business leads" ON leads FOR INSERT
  WITH CHECK (auth.user_owns_business(business_id));
CREATE POLICY "Users can update own business leads" ON leads FOR UPDATE
  USING (auth.user_owns_business(business_id)) WITH CHECK (auth.user_owns_business(business_id));

-- Appointments
CREATE POLICY "Users can view own business appointments" ON appointments FOR SELECT
  USING (auth.user_owns_business(business_id) OR auth.is_admin());
CREATE POLICY "Users can insert own business appointments" ON appointments FOR INSERT
  WITH CHECK (auth.user_owns_business(business_id));
CREATE POLICY "Users can update own business appointments" ON appointments FOR UPDATE
  USING (auth.user_owns_business(business_id)) WITH CHECK (auth.user_owns_business(business_id));
CREATE POLICY "Users can delete own business appointments" ON appointments FOR DELETE
  USING (auth.user_owns_business(business_id));

-- Chat logs
CREATE POLICY "Users can view own business chat logs" ON chat_logs FOR SELECT
  USING (auth.user_owns_business(business_id) OR auth.is_admin());
CREATE POLICY "Users can insert own business chat logs" ON chat_logs FOR INSERT
  WITH CHECK (auth.user_owns_business(business_id) OR auth.is_admin());

-- Subscriptions
CREATE POLICY "Users can view own subscriptions" ON subscriptions FOR SELECT
  USING (user_id = auth.uid() OR auth.is_admin());
CREATE POLICY "Admins can insert subscriptions" ON subscriptions FOR INSERT
  WITH CHECK (auth.is_admin());
CREATE POLICY "Admins can update subscriptions" ON subscriptions FOR UPDATE
  USING (auth.is_admin()) WITH CHECK (auth.is_admin());