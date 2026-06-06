'use client'

import { useState, useEffect, useCallback } from 'react'
import { useSubscription } from '@/hooks/useSubscription'
import { PLANS, type PlanTier } from '@/lib/types/billing'
import { createClient } from '@/lib/supabase/client'
import { Check, X, ArrowRight, Loader2 } from 'lucide-react'

const ALL_FEATURES = [
  { key: 'chatbot', label: 'AI Chatbot', description: '24/7 automated customer responses' },
  { key: 'faq_upload', label: 'FAQ Upload & Training', description: 'Upload and train on your FAQs' },
  { key: 'whatsapp_integration', label: 'WhatsApp Integration', description: 'Connect your WhatsApp Business' },
  { key: 'lead_capture', label: 'Lead Capture', description: 'Capture leads from conversations' },
  { key: 'appointment_booking', label: 'Appointment Booking', description: 'Let customers book appointments' },
  { key: 'analytics_dashboard', label: 'Analytics Dashboard', description: 'View chat and lead metrics' },
  { key: 'admin_dashboard', label: 'Admin Dashboard', description: 'Full system administration' },
  { key: 'multi_agent', label: 'Multi-Agent Support', description: 'Multiple AI agents per account' },
  { key: 'priority_support', label: 'Priority Support', description: 'Dedicated support channel' },
]

export default function BillingPage() {
  const { subscription, loading } = useSubscription()
  const [checkoutLoading, setCheckoutLoading] = useState<PlanTier | null>(null)
  const [portalLoading, setPortalLoading] = useState(false)

  const currentPlan = subscription?.plan as PlanTier | undefined
  const isActive = subscription?.status === 'active' || subscription?.status === 'trialing'

  const handleSubscribe = useCallback(async (plan: PlanTier) => {
    setCheckoutLoading(plan)
    try {
      // For existing subscribers, go straight to upgrade
      if (isActive && currentPlan) {
        const res = await fetch('/api/billing/upgrade', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ businessId: subscription?.business_id, newPlan: plan }),
        })
        const data = await res.json()
        if (data.success) {
          window.location.reload()
        } else {
          alert(data.error || 'Upgrade failed')
        }
        return
      }

      // New subscriber — create checkout
      const res = await fetch('/api/billing/create-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          priceId: PLANS[plan].price.toString(),
          businessId: subscription?.business_id || 'default',
        }),
      })

      const data = await res.json()
      if (data.url) {
        window.location.href = data.url
      } else {
        alert('Failed to create checkout session')
      }
    } catch (err) {
      console.error('Subscribe error:', err)
      alert('Something went wrong. Please try again.')
    } finally {
      setCheckoutLoading(null)
    }
  }, [isActive, currentPlan, subscription])

  const handleManageBilling = useCallback(async () => {
    setPortalLoading(true)
    try {
      const res = await fetch('/api/billing/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId: subscription?.business_id }),
      })
      const data = await res.json()
      if (data.url) {
        window.location.href = data.url
      }
    } catch (err) {
      console.error('Portal error:', err)
    } finally {
      setPortalLoading(false)
    }
  }, [subscription])

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Billing & Plans</h1>
        <p className="text-gray-500 mt-2">Choose the plan that fits your business needs.</p>
      </div>

      {/* Current Plan Status */}
      {subscription && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-blue-600 font-medium">Current Plan</p>
              <p className="text-lg font-semibold text-blue-900">
                {PLANS[currentPlan || 'basic']?.name || 'Unknown'} — {PLANS[currentPlan || 'basic']?.priceLabel}
              </p>
              {subscription.current_period_end && (
                <p className="text-sm text-blue-500">
                  Renews {new Date(subscription.current_period_end).toLocaleDateString()}
                </p>
              )}
            </div>
            <button
              onClick={handleManageBilling}
              disabled={portalLoading}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 text-sm font-medium"
            >
              {portalLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Manage Billing
            </button>
          </div>
        </div>
      )}

      {/* Pricing Cards */}
      <div className="grid md:grid-cols-3 gap-6">
        {(Object.values(PLANS) as Array<typeof PLANS[keyof typeof PLANS]>).map((plan) => {
          const isCurrentPlan = currentPlan === plan.id
          return (
            <div
              key={plan.id}
              className={`relative rounded-xl border ${isCurrentPlan ? 'border-blue-300 ring-2 ring-blue-200' : 'border-gray-200'} bg-white p-6 shadow-sm hover:shadow-md transition-shadow`}
            >
              {isCurrentPlan && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <span className="bg-blue-600 text-white text-xs font-semibold px-3 py-1 rounded-full">
                    Current Plan
                  </span>
                </div>
              )}
              <div className="text-center">
                <h3 className="text-xl font-bold">{plan.name}</h3>
                <p className="mt-4">
                  <span className="text-4xl font-extrabold">R{plan.monthlyPrice}</span>
                  <span className="text-gray-500 ml-1">/mo</span>
                </p>
              </div>

              <ul className="mt-6 space-y-3">
                {ALL_FEATURES.map((feature) => {
                  const included = plan.features.includes(feature.key)
                  return (
                    <li key={feature.key} className="flex items-start gap-2">
                      {included ? (
                        <Check className="h-5 w-5 text-green-500 flex-shrink-0 mt-0.5" />
                      ) : (
                        <X className="h-5 w-5 text-gray-300 flex-shrink-0 mt-0.5" />
                      )}
                      <div>
                        <span className={`text-sm ${included ? 'text-gray-900' : 'text-gray-400'}`}>
                          {feature.label}
                        </span>
                      </div>
                    </li>
                  )
                })}
              </ul>

              <button
                onClick={() => handleSubscribe(plan.id)}
                disabled={checkoutLoading === plan.id || isCurrentPlan}
                className={`mt-6 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors ${isCurrentPlan ? 'bg-gray-100 text-gray-400 cursor-not-allowed' : 'bg-gray-900 text-white hover:bg-gray-800 disabled:opacity-50'}`}
              >
                {checkoutLoading === plan.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : isCurrentPlan ? (
                  'Current Plan'
                ) : (
                  <><span>Choose {plan.name}</span><ArrowRight className="h-4 w-4" /></>
                )}
              </button>
            </div>
          )
        })}
      </div>

      {/* Feature Comparison Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold">Detailed Feature Comparison</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                <th className="text-left px-6 py-3 font-medium text-gray-500">Feature</th>
                <th className="text-center px-6 py-3 font-medium text-gray-900">Basic</th>
                <th className="text-center px-6 py-3 font-medium text-gray-900">Pro</th>
                <th className="text-center px-6 py-3 font-medium text-gray-900">Business</th>
              </tr>
            </thead>
            <tbody>
              {ALL_FEATURES.map((feature, i) => (
                <tr key={feature.key} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}>
                  <td className="px-6 py-3 text-gray-900">{feature.label}</td>
                  {(Object.values(PLANS) as Array<typeof PLANS[keyof typeof PLANS]>).map((plan) => {
                    const included = plan.features.includes(feature.key)
                    return (
                      <td key={plan.id} className="text-center px-6 py-3">
                        {included ? (
                          <Check className="h-5 w-5 text-green-500 mx-auto" />
                        ) : (
                          <X className="h-5 w-5 text-gray-300 mx-auto" />
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}