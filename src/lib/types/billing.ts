// ============================================================
// BizBot Ai — Billing & Subscription Types
// ============================================================
// Extends database.ts types with billing-specific interfaces.
// ============================================================

export type PlanTier = 'basic' | 'pro' | 'business'

export type SubscriptionStatus =
  | 'active'
  | 'cancelled'
  | 'past_due'
  | 'incomplete'
  | 'trialing'

// === Billing API Types ===

export interface CreateCheckoutRequest {
  priceId: string
  businessId: string
  provider?: 'stripe' | 'payfast'
  successUrl?: string
  cancelUrl?: string
}

export interface CreateCheckoutResponse {
  url: string | null
  sessionId?: string
  formFields?: Record<string, string>
  provider: 'stripe' | 'payfast'
}

export interface BillingPortalRequest {
  businessId: string
  returnUrl?: string
}

export interface BillingPortalResponse {
  url: string
}

export interface UpgradePlanRequest {
  businessId: string
  newPlan: PlanTier
}

export interface UpgradePlanResponse {
  success: boolean
  subscription: {
    plan: PlanTier
    status: SubscriptionStatus
    current_period_end: string
  }
}

// === Admin Types ===

export interface AdminUser {
  id: string
  email: string
  name: string
  role: 'user' | 'admin'
  created_at: string
  businesses_count: number
  subscription: {
    plan: PlanTier
    status: SubscriptionStatus
    current_period_end: string
  } | null
}

export interface AdminStats {
  users: {
    total: number
    active_today: number
    new_this_month: number
  }
  subscriptions: {
    total_active: number
    by_plan: Record<PlanTier, number>
    churned_this_month: number
  }
  revenue: {
    mrr: number
    arr: number
    this_month: number
    last_month: number
  }
  system: {
    total_businesses: number
    total_messages: number
    total_leads: number
    total_appointments: number
    chatbot_uptime: number
    last_webhook_received: string
  }
}

export interface AdminUsersQuery {
  page?: number
  per_page?: number
  search?: string
  status?: SubscriptionStatus
  plan?: PlanTier
}

// === Analytics Types ===

export interface DailyMetric {
  date: string
  total_messages: number
  active_sessions: number
  unique_customers: number
}

export interface DailyLeadMetric {
  date: string
  leads_captured: number
  converted: number
  conversion_rate: number
}

export interface DailyAppointmentMetric {
  date: string
  total_bookings: number
  confirmed: number
  cancelled: number
}

export interface HourlyActivity {
  hour: number
  message_count: number
}

export interface IntentDistribution {
  intent: string
  count: number
}

export interface AnalyticsResponse {
  period: '7d' | '30d' | '90d'
  summary: {
    total_messages: number
    total_leads: number
    total_bookings: number
    avg_conversion_rate: number
  }
  daily_messages: DailyMetric[]
  daily_leads: DailyLeadMetric[]
  daily_appointments: DailyAppointmentMetric[]
  hourly_activity: HourlyActivity[]
  intent_distribution: IntentDistribution[]
}

// === Plan Gate & Config ===

export interface PlanGateProps {
  minimumPlan: PlanTier
  fallback?: React.ReactNode
  children: React.ReactNode
}

export const PLAN_HIERARCHY: Record<PlanTier, number> = {
  basic: 1,
  pro: 2,
  business: 3,
}

export interface PlanConfig {
  id: PlanTier
  name: string
  price: number // cents for Stripe
  priceLabel: string
  monthlyPrice: number // ZAR
  features: string[]
  featureLabels: string[]
}

export const PLANS: Record<PlanTier, PlanConfig> = {
  basic: {
    id: 'basic',
    name: 'Basic',
    price: 19900,
    priceLabel: 'R199/mo',
    monthlyPrice: 199,
    features: ['chatbot', 'faq_upload', 'whatsapp_integration', 'lead_capture'],
    featureLabels: [
      'AI Chatbot',
      'FAQ Upload & Training',
      'WhatsApp Integration',
      'Lead Capture',
    ],
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    price: 49900,
    priceLabel: 'R499/mo',
    monthlyPrice: 499,
    features: [
      'chatbot',
      'faq_upload',
      'whatsapp_integration',
      'lead_capture',
      'appointment_booking',
      'analytics_dashboard',
    ],
    featureLabels: [
      'AI Chatbot',
      'FAQ Upload & Training',
      'WhatsApp Integration',
      'Lead Capture',
      'Appointment Booking',
      'Analytics Dashboard',
    ],
  },
  business: {
    id: 'business',
    name: 'Business',
    price: 99900,
    priceLabel: 'R999/mo',
    monthlyPrice: 999,
    features: [
      'chatbot',
      'faq_upload',
      'whatsapp_integration',
      'lead_capture',
      'appointment_booking',
      'analytics_dashboard',
      'admin_dashboard',
      'multi_agent',
      'priority_support',
    ],
    featureLabels: [
      'AI Chatbot',
      'FAQ Upload & Training',
      'WhatsApp Integration',
      'Lead Capture',
      'Appointment Booking',
      'Analytics Dashboard',
      'Admin Dashboard',
      'Multi-Agent Support',
      'Priority Support',
    ],
  },
}