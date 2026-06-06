// ============================================================
// BizBot Ai — Plan-Based Access Control Middleware
// ============================================================
// Source of truth: platform-architecture.md §3
// ============================================================

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getSupabaseAdmin } from '@/lib/supabase/admin'
import { PLAN_HIERARCHY, type PlanTier } from '@/lib/types/billing'

// === Result Types ===

export interface PlanCheckSuccess {
  allowed: true
  plan: PlanTier
  subscriptionId: string
}

export interface PlanCheckFailure {
  allowed: false
  status: 'no_subscription' | 'inactive_subscription' | 'insufficient_plan'
  currentPlan: PlanTier | null
  requiredPlan: PlanTier
  response: NextResponse
}

export type PlanCheckResult = PlanCheckSuccess | PlanCheckFailure

// === Error Responses ===

function unauthorizedResponse(): NextResponse {
  return NextResponse.json(
    { error: 'Unauthorized — authentication required' },
    { status: 401 }
  )
}

function paymentRequiredResponse(): NextResponse {
  return NextResponse.json(
    { error: 'No active subscription', plan: 'none', upgradeUrl: '/pricing' },
    { status: 402 }
  )
}

function insufficientPlanResponse(
  currentPlan: PlanTier | null,
  requiredPlan: PlanTier
): NextResponse {
  return NextResponse.json(
    {
      error: 'Plan upgrade required',
      currentPlan,
      requiredPlan,
      upgradeUrl: '/dashboard/billing',
    },
    { status: 403 }
  )
}

// === Main Check Function ===

export async function requirePlan(
  userId: string,
  businessId: string,
  minimumPlan: PlanTier
): Promise<PlanCheckResult> {
  if (!userId) {
    return {
      allowed: false,
      status: 'no_subscription',
      currentPlan: null,
      requiredPlan: minimumPlan,
      response: unauthorizedResponse(),
    }
  }

  const supabase = getSupabaseAdmin()

  const { data: subscription, error } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('business_id', businessId)
    .in('status', ['active', 'trialing'])
    .maybeSingle()

  if (error) {
    console.error('Error fetching subscription:', error)
    return {
      allowed: false,
      status: 'no_subscription',
      currentPlan: null,
      requiredPlan: minimumPlan,
      response: NextResponse.json(
        { error: 'Internal server error checking subscription' },
        { status: 500 }
      ),
    }
  }

  if (!subscription) {
    return {
      allowed: false,
      status: 'no_subscription',
      currentPlan: null,
      requiredPlan: minimumPlan,
      response: paymentRequiredResponse(),
    }
  }

  if (subscription.status !== 'active' && subscription.status !== 'trialing') {
    return {
      allowed: false,
      status: 'inactive_subscription',
      currentPlan: subscription.plan as PlanTier,
      requiredPlan: minimumPlan,
      response: paymentRequiredResponse(),
    }
  }

  const currentLevel = PLAN_HIERARCHY[subscription.plan as PlanTier] || 0
  const requiredLevel = PLAN_HIERARCHY[minimumPlan]

  if (currentLevel < requiredLevel) {
    return {
      allowed: false,
      status: 'insufficient_plan',
      currentPlan: subscription.plan as PlanTier,
      requiredPlan: minimumPlan,
      response: insufficientPlanResponse(
        subscription.plan as PlanTier,
        minimumPlan
      ),
    }
  }

  return {
    allowed: true,
    plan: subscription.plan as PlanTier,
    subscriptionId: subscription.id,
  }
}

// === Auth Helper for Route Handlers ===

/**
 * Get the authenticated user ID from the request by reading the Supabase session.
 */
export async function getAuthUserId(): Promise<string | null> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    return user?.id || null
  } catch {
    return null
  }
}