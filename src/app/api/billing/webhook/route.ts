// POST /api/billing/webhook
// Stripe webhook handler — subscription lifecycle events.

import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase/admin'
import { constructWebhookEvent, mapPriceToPlan, getStripe } from '@/lib/billing/stripe'
import type Stripe from 'stripe'

type SubStatus = 'active' | 'cancelled' | 'past_due' | 'incomplete' | 'trialing'

function extractSubData(subscription: Stripe.Subscription) {
  const priceId = subscription.items.data[0]?.price?.id || ''
  return {
    plan: mapPriceToPlan(priceId),
    status: subscription.status as SubStatus,
    current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
    current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
    cancel_at_period_end: subscription.cancel_at_period_end,
  }
}

async function upsertSubscription(params: {
  userId: string
  businessId: string
  stripeSubscriptionId: string
  stripeCustomerId: string
  plan: string
  status: SubStatus
  currentPeriodStart: string
  currentPeriodEnd: string
  cancelAtPeriodEnd: boolean
}) {
  const supabase = getSupabaseAdmin()

  const { data: existing } = await supabase
    .from('subscriptions')
    .select('id')
    .eq('stripe_subscription_id', params.stripeSubscriptionId)
    .maybeSingle()

  const record = {
    user_id: params.userId,
    business_id: params.businessId,
    plan: params.plan,
    stripe_subscription_id: params.stripeSubscriptionId,
    stripe_customer_id: params.stripeCustomerId,
    status: params.status,
    current_period_start: params.currentPeriodStart,
    current_period_end: params.currentPeriodEnd,
    cancel_at_period_end: params.cancelAtPeriodEnd,
  }

  if (existing) {
    const { error } = await supabase.from('subscriptions').update(record).eq('id', existing.id)
    if (error) throw error
  } else {
    const { error } = await supabase.from('subscriptions').insert(record)
    if (error) throw error
  }
}

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text()
    const signature = req.headers.get('stripe-signature')

    if (!signature) {
      return NextResponse.json({ error: 'Missing stripe-signature header' }, { status: 400 })
    }

    const event = constructWebhookEvent(rawBody, signature)

    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session
        if (session.mode !== 'subscription') break

        const subscriptionId = session.subscription as string
        const customerId = session.customer as string
        const businessId = session.client_reference_id || session.metadata?.business_id
        const userId = session.metadata?.user_id || ''

        if (!businessId || !userId) {
          console.error('Missing business_id or user_id in checkout session')
          break
        }

        const stripe = getStripe()
        const subscription = await stripe.subscriptions.retrieve(subscriptionId)
        const subData = extractSubData(subscription)

        await upsertSubscription({
          userId,
          businessId,
          stripeSubscriptionId: subscriptionId,
          stripeCustomerId: customerId,
          plan: subData.plan,
          status: subData.status,
          currentPeriodStart: subData.current_period_start,
          currentPeriodEnd: subData.current_period_end,
          cancelAtPeriodEnd: subData.cancel_at_period_end,
        })

        const supabase = getSupabaseAdmin()
        await supabase.from('businesses').update({ chatbot_enabled: true }).eq('id', businessId)
        break
      }

      case 'invoice.paid': {
        const invoice = event.data.object as Stripe.Invoice
        const subId = invoice.subscription as string
        if (!subId) break

        const supabase = getSupabaseAdmin()
        if (invoice.period_start && invoice.period_end) {
          await supabase
            .from('subscriptions')
            .update({
              status: 'active',
              current_period_start: new Date(invoice.period_start * 1000).toISOString(),
              current_period_end: new Date(invoice.period_end * 1000).toISOString(),
              stripe_customer_id: invoice.customer as string,
            })
            .eq('stripe_subscription_id', subId)
        }
        break
      }

      case 'invoice.payment_failed': {
        const failedInvoice = event.data.object as Stripe.Invoice
        const failedSubId = failedInvoice.subscription as string
        if (!failedSubId) break

        const supabase = getSupabaseAdmin()
        await supabase
          .from('subscriptions')
          .update({ status: 'past_due' })
          .eq('stripe_subscription_id', failedSubId)
        break
      }

      case 'customer.subscription.updated': {
        const updatedSub = event.data.object as Stripe.Subscription
        const subData = extractSubData(updatedSub)
        const supabase = getSupabaseAdmin()
        await supabase
          .from('subscriptions')
          .update({
            plan: subData.plan,
            status: subData.status,
            current_period_start: subData.current_period_start,
            current_period_end: subData.current_period_end,
            cancel_at_period_end: subData.cancel_at_period_end,
          })
          .eq('stripe_subscription_id', updatedSub.id)
        break
      }

      case 'customer.subscription.deleted': {
        const deletedSub = event.data.object as Stripe.Subscription
        const supabase = getSupabaseAdmin()
        await supabase
          .from('subscriptions')
          .update({ status: 'cancelled', cancel_at_period_end: false })
          .eq('stripe_subscription_id', deletedSub.id)
        break
      }

      default:
        console.log(`Unhandled webhook event type: ${event.type}`)
    }

    return NextResponse.json({ received: true })
  } catch (error) {
    console.error('Webhook error:', error)
    const message = error instanceof Error ? error.message : 'Webhook processing failed'
    return NextResponse.json({ error: message }, { status: 400 })
  }
}