// POST /api/billing/upgrade
// Upgrades or downgrades a subscription plan.

import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase/admin'
import { updateSubscriptionPrice, mapPlanToPrice } from '@/lib/billing/stripe'
import { PLAN_HIERARCHY, type PlanTier, type UpgradePlanRequest } from '@/lib/types/billing'
import { getAuthUserId } from '@/lib/middleware/require-plan'

export async function POST(req: NextRequest) {
  try {
    const body: UpgradePlanRequest = await req.json()
    const { businessId, newPlan } = body

    if (!businessId) {
      return NextResponse.json({ error: 'Missing required field: businessId' }, { status: 400 })
    }
    if (!newPlan || !PLAN_HIERARCHY[newPlan]) {
      return NextResponse.json({ error: 'Invalid plan tier', validPlans: ['basic', 'pro', 'business'] }, { status: 400 })
    }

    const userId = await getAuthUserId()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const supabase = getSupabaseAdmin()

    const { data: business } = await supabase
      .from('businesses')
      .select('id')
      .eq('id', businessId)
      .eq('user_id', userId)
      .single()

    if (!business) {
      return NextResponse.json({ error: 'Business not found or access denied' }, { status: 404 })
    }

    const { data: subscription } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('business_id', businessId)
      .in('status', ['active', 'trialing'])
      .maybeSingle()

    if (!subscription?.stripe_subscription_id) {
      return NextResponse.json({ error: 'No active Stripe subscription found' }, { status: 404 })
    }

    const newPriceId = mapPlanToPrice(newPlan)
    const updatedStripeSub = await updateSubscriptionPrice({
      subscriptionId: subscription.stripe_subscription_id,
      newPriceId,
    })

    await supabase
      .from('subscriptions')
      .update({
        plan: newPlan,
        current_period_start: new Date(updatedStripeSub.current_period_start * 1000).toISOString(),
        current_period_end: new Date(updatedStripeSub.current_period_end * 1000).toISOString(),
      })
      .eq('id', subscription.id)

    return NextResponse.json({
      success: true,
      subscription: {
        plan: newPlan,
        status: updatedStripeSub.status,
        current_period_end: new Date(updatedStripeSub.current_period_end * 1000).toISOString(),
      },
    })
  } catch (error) {
    console.error('Upgrade error:', error)
    const message = error instanceof Error ? error.message : 'Internal server error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}