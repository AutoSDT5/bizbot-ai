// ============================================================
// BizBot Ai — Stripe Billing Helpers
// ============================================================
// Source of truth: platform-architecture.md
// ============================================================

import Stripe from 'stripe'
import { PLAN_HIERARCHY, type PlanTier } from '@/lib/types/billing'

// === Initialization ===

let stripeInstance: Stripe | null = null

export function getStripe(): Stripe {
  if (!stripeInstance) {
    const secretKey = process.env.STRIPE_SECRET_KEY
    if (!secretKey) {
      throw new Error('STRIPE_SECRET_KEY environment variable is not set')
    }
    stripeInstance = new Stripe(secretKey, {
      apiVersion: '2025-02-24.acacia',
      typescript: true,
    })
  }
  return stripeInstance
}

// === Plan-to-Price Mapping ===

export const PRICE_TO_PLAN: Record<string, PlanTier> = {
  [process.env.STRIPE_PRICE_BASIC || 'price_basic_monthly']: 'basic',
  [process.env.STRIPE_PRICE_PRO || 'price_pro_monthly']: 'pro',
  [process.env.STRIPE_PRICE_BUSINESS || 'price_business_monthly']: 'business',
}

export const PLAN_TO_PRICE: Record<PlanTier, string> = {
  basic: process.env.STRIPE_PRICE_BASIC || 'price_basic_monthly',
  pro: process.env.STRIPE_PRICE_PRO || 'price_pro_monthly',
  business: process.env.STRIPE_PRICE_BUSINESS || 'price_business_monthly',
}

export function mapPriceToPlan(priceId: string): PlanTier {
  return PRICE_TO_PLAN[priceId] || 'basic'
}

export function mapPlanToPrice(plan: PlanTier): string {
  return PLAN_TO_PRICE[plan]
}

// === Checkout Session ===

export interface CreateCheckoutParams {
  priceId: string
  businessId: string
  userId: string
  userEmail?: string
  successUrl?: string
  cancelUrl?: string
}

export async function createCheckoutSession(
  params: CreateCheckoutParams
): Promise<{ url: string; sessionId: string }> {
  const stripe = getStripe()

  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    line_items: [{ price: params.priceId, quantity: 1 }],
    client_reference_id: params.businessId,
    customer_creation: 'always',
    customer_email: params.userEmail,
    metadata: {
      business_id: params.businessId,
      user_id: params.userId,
    },
    success_url:
      params.successUrl ||
      `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/dashboard/billing?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url:
      params.cancelUrl ||
      `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/pricing`,
  })

  if (!session.url) {
    throw new Error('Failed to create Stripe Checkout session — no URL returned')
  }

  return { url: session.url, sessionId: session.id }
}

// === Customer Portal ===

export interface CreatePortalParams {
  customerId: string
  returnUrl?: string
}

export async function createPortalSession(
  params: CreatePortalParams
): Promise<{ url: string }> {
  const stripe = getStripe()

  const session = await stripe.billingPortal.sessions.create({
    customer: params.customerId,
    return_url:
      params.returnUrl ||
      `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/dashboard/billing`,
  })

  return { url: session.url }
}

// === Webhook Signature Verification ===

export function constructWebhookEvent(
  body: string | Buffer,
  signature: string
): Stripe.Event {
  const stripe = getStripe()
  return stripe.webhooks.constructEvent(
    body,
    signature,
    process.env.STRIPE_WEBHOOK_SECRET!
  )
}

// === Subscription Updates ===

export interface UpdateSubscriptionParams {
  subscriptionId: string
  newPriceId: string
}

export async function updateSubscriptionPrice(
  params: UpdateSubscriptionParams
): Promise<Stripe.Subscription> {
  const stripe = getStripe()
  const subscription = await stripe.subscriptions.retrieve(params.subscriptionId)

  return await stripe.subscriptions.update(params.subscriptionId, {
    items: [{ id: subscription.items.data[0].id, price: params.newPriceId }],
    proration_behavior: 'create_prorations',
  })
}

// === Cancel / Reactivate ===

export async function cancelSubscriptionAtPeriodEnd(
  subscriptionId: string
): Promise<Stripe.Subscription> {
  const stripe = getStripe()
  return await stripe.subscriptions.update(subscriptionId, {
    cancel_at_period_end: true,
  })
}

export async function reactivateSubscription(
  subscriptionId: string
): Promise<Stripe.Subscription> {
  const stripe = getStripe()
  return await stripe.subscriptions.update(subscriptionId, {
    cancel_at_period_end: false,
  })
}