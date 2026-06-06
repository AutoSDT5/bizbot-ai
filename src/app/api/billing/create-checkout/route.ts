// POST /api/billing/create-checkout
// Creates a Stripe Checkout session or generates PayFast form.

import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase/admin'
import { createCheckoutSession } from '@/lib/billing/stripe'
import { generatePayFastForm } from '@/lib/billing/payfast'
import { createClient } from '@/lib/supabase/server'
import { getAuthUserId } from '@/lib/middleware/require-plan'
import type { CreateCheckoutRequest } from '@/lib/types/billing'

export async function POST(req: NextRequest) {
  try {
    const body: CreateCheckoutRequest = await req.json()
    const { priceId, businessId, provider = 'stripe', successUrl, cancelUrl } = body

    if (!priceId) {
      return NextResponse.json({ error: 'Missing required field: priceId' }, { status: 400 })
    }
    if (!businessId) {
      return NextResponse.json({ error: 'Missing required field: businessId' }, { status: 400 })
    }

    const userId = await getAuthUserId()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized — authentication required' }, { status: 401 })
    }

    if (provider === 'payfast') {
      const plan = mapPriceIdToPlan(priceId)
      const formData = generatePayFastForm(plan, businessId, userId)
      return NextResponse.json({
        url: null,
        formFields: formData.fields,
        provider: 'payfast',
      })
    }

    // Stripe Checkout
    const supabase = await createClient()
    const { data: user } = await supabase
      .from('users')
      .select('email')
      .eq('id', userId)
      .single()

    const session = await createCheckoutSession({
      priceId,
      businessId,
      userId,
      userEmail: user?.email || undefined,
      successUrl,
      cancelUrl,
    })

    return NextResponse.json({
      url: session.url,
      sessionId: session.sessionId,
      provider: 'stripe',
    })
  } catch (error) {
    console.error('Create checkout error:', error)
    const message = error instanceof Error ? error.message : 'Internal server error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

function mapPriceIdToPlan(priceId: string): 'basic' | 'pro' | 'business' {
  const lower = priceId.toLowerCase()
  if (lower.includes('business')) return 'business'
  if (lower.includes('pro')) return 'pro'
  return 'basic'
}