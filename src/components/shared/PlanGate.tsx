'use client'

import React from 'react'
import { PLAN_HIERARCHY, PLANS, type PlanTier } from '@/lib/types/billing'
import type { Subscription } from '@/lib/types/database'

export interface PlanGateProps {
  minimumPlan: PlanTier
  fallback?: React.ReactNode
  children: React.ReactNode
  subscription?: Subscription | null
  loading?: boolean
}

export function PlanGate({ minimumPlan, fallback, children, subscription, loading = false }: PlanGateProps) {
  if (loading) {
    return (
      <div className="animate-pulse p-4 bg-gray-50 rounded-lg">
        <div className="h-4 bg-gray-200 rounded w-3/4 mb-2" />
        <div className="h-4 bg-gray-200 rounded w-1/2" />
      </div>
    )
  }

  const hasAccess = hasPlanAccess(subscription, minimumPlan)

  if (!hasAccess) {
    return <>{fallback || <DefaultUpgradePrompt minimumPlan={minimumPlan} />}</>
  }

  return <>{children}</>
}

export function hasPlanAccess(subscription: Subscription | null | undefined, minimumPlan: PlanTier): boolean {
  if (!subscription) return false
  const isActive = subscription.status === 'active' || subscription.status === 'trialing'
  if (!isActive) return false
  return (PLAN_HIERARCHY[subscription.plan] || 0) >= PLAN_HIERARCHY[minimumPlan]
}

function DefaultUpgradePrompt({ minimumPlan }: { minimumPlan: PlanTier }) {
  const planName = PLANS[minimumPlan]?.name || minimumPlan

  return (
    <div className="p-6 bg-amber-50 border border-amber-200 rounded-lg">
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0">
          <svg className="h-6 w-6 text-amber-500" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
          </svg>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-amber-800">Upgrade Required</h3>
          <p className="mt-1 text-sm text-amber-700">
            This feature requires the <span className="font-medium">{planName}</span> plan or higher.
          </p>
          <a href="/pricing" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-500">
            View pricing & upgrade
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
            </svg>
          </a>
        </div>
      </div>
    </div>
  )
}