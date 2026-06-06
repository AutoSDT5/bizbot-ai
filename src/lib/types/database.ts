// ============================================================
// BizBot Ai — Database TypeScript Types
// Auto-generated from schema-design.md
// ============================================================

export interface User {
  id: string
  email: string
  name: string
  phone: string | null
  role: 'user' | 'admin'
  created_at: string
}

export interface Business {
  id: string
  user_id: string
  name: string
  description: string | null
  industry: string | null
  contact_email: string | null
  contact_phone: string | null
  address: string | null
  logo_url: string | null
  chatbot_enabled: boolean
  whatsapp_phone_number_id: string | null
  whatsapp_api_key: string | null
  created_at: string
}

export interface Faq {
  id: string
  business_id: string
  question: string
  answer: string
  category: string | null
  created_at: string
}

export interface Product {
  id: string
  business_id: string
  name: string
  description: string | null
  price: number | null
  category: string | null
  created_at: string
}

export interface Service {
  id: string
  business_id: string
  name: string
  description: string | null
  duration_minutes: number | null
  price: number | null
  created_at: string
}

export interface Lead {
  id: string
  business_id: string
  customer_name: string | null
  customer_phone: string | null
  email: string | null
  source: 'chat' | 'whatsapp'
  message: string | null
  status: 'new' | 'contacted' | 'converted' | 'lost'
  notes: string | null
  created_at: string
}

export interface Appointment {
  id: string
  business_id: string
  customer_name: string
  customer_phone: string | null
  email: string | null
  service: string
  service_id: string | null
  date: string
  time_slot: string
  status: 'pending' | 'confirmed' | 'cancelled' | 'completed'
  notes: string | null
  created_at: string
}

export interface ChatLog {
  id: string
  business_id: string
  customer_phone: string | null
  session_id: string | null
  message: string
  response: string
  source: 'dashboard' | 'whatsapp'
  intent: string | null
  created_at: string
}

export interface Subscription {
  id: string
  user_id: string
  business_id: string
  plan: 'basic' | 'pro' | 'business'
  stripe_subscription_id: string | null
  stripe_customer_id: string | null
  status: 'active' | 'cancelled' | 'past_due' | 'incomplete' | 'trialing'
  current_period_start: string | null
  current_period_end: string | null
  cancel_at_period_end: boolean
  created_at: string
}

// ============================================================
// Database type map for Supabase client
// ============================================================
export type Database = {
  public: {
    Tables: {
      users: {
        Row: User
        Insert: Omit<User, 'id' | 'created_at'>
        Update: Partial<Omit<User, 'id'>>
      }
      businesses: {
        Row: Business
        Insert: Omit<Business, 'id' | 'created_at'>
        Update: Partial<Omit<Business, 'id'>>
      }
      faqs: {
        Row: Faq
        Insert: Omit<Faq, 'id' | 'created_at'>
        Update: Partial<Omit<Faq, 'id'>>
      }
      products: {
        Row: Product
        Insert: Omit<Product, 'id' | 'created_at'>
        Update: Partial<Omit<Product, 'id'>>
      }
      services: {
        Row: Service
        Insert: Omit<Service, 'id' | 'created_at'>
        Update: Partial<Omit<Service, 'id'>>
      }
      leads: {
        Row: Lead
        Insert: Omit<Lead, 'id' | 'created_at'>
        Update: Partial<Omit<Lead, 'id'>>
      }
      appointments: {
        Row: Appointment
        Insert: Omit<Appointment, 'id' | 'created_at'>
        Update: Partial<Omit<Appointment, 'id'>>
      }
      chat_logs: {
        Row: ChatLog
        Insert: Omit<ChatLog, 'id' | 'created_at'>
        Update: Partial<Omit<ChatLog, 'id'>>
      }
      subscriptions: {
        Row: Subscription
        Insert: Omit<Subscription, 'id' | 'created_at'>
        Update: Partial<Omit<Subscription, 'id'>>
      }
    }
    Views: Record<string, never>
    Functions: Record<string, unknown>
    Enums: Record<string, unknown>
  }
}
