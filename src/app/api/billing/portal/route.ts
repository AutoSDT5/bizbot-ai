// POST /api/billing/portal
// Creates Stripe Customer Portal session for subscription management.

import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase/admin'
import { createPortalSession } from '@/lib/billing/stripe'
import { getAuthUserId } from '@/lib/middleware/require-plan'
import type { BillingPortalRequest } from '@/lib/types/billing'

export async function POST(req: NextRequest) {
  try {
    const body: BillingPortalRequest = await req.json()
    const { businessId, returnUrl } = body

    if (!businessId) {
      return NextResponse.json({ error: 'Missing required field: businessId' }, { status: 400 })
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
      .select('stripe_customer_id')
      .eq('business_id', businessId)
      .in('status', ['active', 'past_due', 'trialing'])
      .maybeSingle()

    if (!subscription?.stripe_customer_id) {
      return NextResponse.json({ error: 'No subscription found for this business' }, { status: 404 })
    }

    const portal = await createPortalSession({
      customerId: subscription.stripe_customer_id,
      returnUrl,
    })

    return NextResponse.json({ url: portal.url })
  } catch (error) {
    console.error('Portal session error:', error)
    const message = error instanceof Error ? error.message : 'Internal server error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}