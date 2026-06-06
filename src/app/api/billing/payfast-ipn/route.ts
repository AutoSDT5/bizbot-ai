// POST /api/billing/payfast-ipn
// PayFast Instant Payment Notification handler.

import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase/admin'
import {
  verifyPayFastIPN,
  extractPlanFromPayFastData,
  extractBusinessIdFromPayFastData,
  extractUserIdFromPayFastData,
} from '@/lib/billing/payfast'

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData()
    const data: Record<string, string> = {}
    for (const [key, value] of formData.entries()) {
      data[key] = String(value)
    }

    console.log('PayFast IPN received:', {
      m_payment_id: data['m_payment_id'],
      payment_status: data['payment_status'],
      amount_gross: data['amount_gross'],
    })

    const isValid = await verifyPayFastIPN(data)
    if (!isValid) {
      console.error('PayFast IPN verification failed')
      return new NextResponse('INVALID IPN', { status: 403 })
    }

    if (data['payment_status'] !== 'COMPLETE') {
      return new NextResponse('OK', { status: 200 })
    }

    const plan = extractPlanFromPayFastData(data)
    const businessId = extractBusinessIdFromPayFastData(data)
    const userId = extractUserIdFromPayFastData(data)

    if (!plan || !businessId || !userId) {
      console.error('PayFast IPN: missing custom fields', { plan, businessId, userId })
      return new NextResponse('OK', { status: 200 })
    }

    const supabase = getSupabaseAdmin()

    const { data: existingSubscription } = await supabase
      .from('subscriptions')
      .select('id')
      .eq('business_id', businessId)
      .in('status', ['active', 'trialing'])
      .maybeSingle()

    const periodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()

    if (existingSubscription) {
      await supabase.from('subscriptions').update({
        plan,
        status: 'active',
        current_period_start: new Date().toISOString(),
        current_period_end: periodEnd,
      }).eq('id', existingSubscription.id)
    } else {
      await supabase.from('subscriptions').insert({
        user_id: userId,
        business_id: businessId,
        plan,
        status: 'active',
        current_period_start: new Date().toISOString(),
        current_period_end: periodEnd,
      })
    }

    await supabase.from('businesses').update({ chatbot_enabled: true }).eq('id', businessId)

    return new NextResponse('OK', { status: 200 })
  } catch (error) {
    console.error('PayFast IPN error:', error)
    return new NextResponse('OK', { status: 200 })
  }
}