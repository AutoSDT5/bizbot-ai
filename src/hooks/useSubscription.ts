'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Subscription } from '@/lib/types/database'

interface UseSubscriptionResult {
  subscription: Subscription | null
  loading: boolean
  error: string | null
}

/**
 * Hook to fetch the current user's active subscription.
 * Used by PlanGate and billing pages.
 */
export function useSubscription(businessId?: string): UseSubscriptionResult {
  const [subscription, setSubscription] = useState<Subscription | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let mounted = true

    async function load() {
      try {
        setLoading(true)
        setError(null)
        const supabase = createClient()

        const { data: { user } } = await supabase.auth.getUser()
        if (!user) {
          if (mounted) {
            setSubscription(null)
            setLoading(false)
          }
          return
        }

        let query = supabase
          .from('subscriptions')
          .select('*')
          .eq('user_id', user.id)
          .in('status', ['active', 'trialing', 'past_due'])
          .order('created_at', { ascending: false })
          .limit(1)

        // If a specific business is targeted, filter by it
        if (businessId) {
          query = query.eq('business_id', businessId) as typeof query
        }

        const { data, error: fetchError } = await query.single()

        if (fetchError && fetchError.code !== 'PGRST116') {
          // PGRST116 = no rows returned (expected for free users)
          console.error('Subscription fetch error:', fetchError)
        }

        if (mounted) {
          setSubscription(data || null)
        }
      } catch (err) {
        console.error('useSubscription error:', err)
        if (mounted) setError('Failed to load subscription')
      } finally {
        if (mounted) setLoading(false)
      }
    }

    load()

    return () => {
      mounted = false
    }
  }, [businessId])

  return { subscription, loading, error }
}

/**
 * Simplified hook — returns just the plan name for quick checks.
 */
export function usePlan(): { plan: string | null; loading: boolean } {
  const { subscription, loading } = useSubscription()
  return {
    plan: subscription?.plan || null,
    loading,
  }
}