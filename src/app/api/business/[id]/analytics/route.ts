// GET /api/business/[id]/analytics
// Returns aggregated analytics for a business. Requires Pro+ plan.

import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase/admin'
import { requirePlan, getAuthUserId } from '@/lib/middleware/require-plan'
import type { AnalyticsResponse, DailyMetric, DailyLeadMetric, DailyAppointmentMetric, HourlyActivity, IntentDistribution } from '@/lib/types/billing'

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const businessId = params.id
    const period = (req.nextUrl.searchParams.get('period') || '30d') as '7d' | '30d' | '90d'

    if (!businessId) {
      return NextResponse.json({ error: 'Missing business ID' }, { status: 400 })
    }

    const userId = await getAuthUserId()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const planCheck = await requirePlan(userId, businessId, 'pro')
    if (!planCheck.allowed) return planCheck.response

    const days = period === '7d' ? 7 : period === '90d' ? 90 : 30
    const since = new Date()
    since.setDate(since.getDate() - days)

    const supabase = getSupabaseAdmin()

    const [dailyMessages, dailyLeads, dailyAppointments, hourlyActivity, intentDistribution] =
      await Promise.all([
        getDailyMessageCount(supabase, businessId, since),
        getDailyLeadStats(supabase, businessId, since),
        getDailyAppointmentStats(supabase, businessId, since),
        getHourlyActivity(supabase, businessId),
        getIntentDistribution(supabase, businessId, since),
      ])

    const totalMessages = dailyMessages.reduce((s, d) => s + d.total_messages, 0)
    const totalLeads = dailyLeads.reduce((s, d) => s + d.leads_captured, 0)
    const totalBookings = dailyAppointments.reduce((s, d) => s + d.total_bookings, 0)
    const totalConverted = dailyLeads.reduce((s, d) => s + d.converted, 0)
    const avgConversionRate = totalLeads > 0 ? Math.round((totalConverted / totalLeads) * 1000) / 10 : 0

    const response: AnalyticsResponse = {
      period,
      summary: { total_messages: totalMessages, total_leads: totalLeads, total_bookings: totalBookings, avg_conversion_rate: avgConversionRate },
      daily_messages: dailyMessages,
      daily_leads: dailyLeads,
      daily_appointments: dailyAppointments,
      hourly_activity: hourlyActivity,
      intent_distribution: intentDistribution,
    }

    return NextResponse.json(response, {
      headers: { 'Cache-Control': 'private, max-age=300, stale-while-revalidate=600' },
    })
  } catch (error) {
    console.error('Analytics error:', error)
    const message = error instanceof Error ? error.message : 'Internal server error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

async function getDailyMessageCount(supabase: ReturnType<typeof getSupabaseAdmin>, businessId: string, since: Date): Promise<DailyMetric[]> {
  const { data: rows } = await supabase
    .from('chat_logs')
    .select('created_at, session_id, customer_phone')
    .eq('business_id', businessId)
    .gte('created_at', since.toISOString())

  if (!rows) return []

  const grouped: Record<string, DailyMetric> = {}
  for (const row of rows) {
    const date = row.created_at.slice(0, 10)
    if (!grouped[date]) grouped[date] = { date, total_messages: 0, active_sessions: 0, unique_customers: 0 }
    grouped[date].total_messages++
  }
  return Object.values(grouped).sort((a, b) => a.date.localeCompare(b.date))
}

async function getDailyLeadStats(supabase: ReturnType<typeof getSupabaseAdmin>, businessId: string, since: Date): Promise<DailyLeadMetric[]> {
  const { data: rows } = await supabase
    .from('leads')
    .select('created_at, status')
    .eq('business_id', businessId)
    .gte('created_at', since.toISOString())

  if (!rows) return []

  const grouped: Record<string, DailyLeadMetric> = {}
  for (const row of rows) {
    const date = row.created_at.slice(0, 10)
    if (!grouped[date]) grouped[date] = { date, leads_captured: 0, converted: 0, conversion_rate: 0 }
    grouped[date].leads_captured++
    if (row.status === 'converted') grouped[date].converted++
  }
  return Object.values(grouped).map(g => ({ ...g, conversion_rate: g.leads_captured > 0 ? Math.round((g.converted / g.leads_captured) * 1000) / 10 : 0 })).sort((a, b) => a.date.localeCompare(b.date))
}

async function getDailyAppointmentStats(supabase: ReturnType<typeof getSupabaseAdmin>, businessId: string, since: Date): Promise<DailyAppointmentMetric[]> {
  const { data: rows } = await supabase
    .from('appointments')
    .select('created_at, status')
    .eq('business_id', businessId)
    .gte('created_at', since.toISOString())

  if (!rows) return []

  const grouped: Record<string, DailyAppointmentMetric> = {}
  for (const row of rows) {
    const date = row.created_at.slice(0, 10)
    if (!grouped[date]) grouped[date] = { date, total_bookings: 0, confirmed: 0, cancelled: 0 }
    grouped[date].total_bookings++
    if (row.status === 'confirmed') grouped[date].confirmed++
    if (row.status === 'cancelled') grouped[date].cancelled++
  }
  return Object.values(grouped).sort((a, b) => a.date.localeCompare(b.date))
}

async function getHourlyActivity(supabase: ReturnType<typeof getSupabaseAdmin>, businessId: string): Promise<HourlyActivity[]> {
  const { data: rows } = await supabase
    .from('chat_logs')
    .select('created_at')
    .eq('business_id', businessId)
    .gte('created_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString())

  if (!rows) return Array.from({ length: 24 }, (_, i) => ({ hour: i, message_count: 0 }))

  const hourly: Record<number, number> = {}
  for (let i = 0; i < 24; i++) hourly[i] = 0
  for (const row of rows) {
    const hour = new Date(row.created_at).getHours()
    hourly[hour] = (hourly[hour] || 0) + 1
  }
  return Object.entries(hourly).map(([hour, count]) => ({ hour: parseInt(hour), message_count: count }))
}

async function getIntentDistribution(supabase: ReturnType<typeof getSupabaseAdmin>, businessId: string, since: Date): Promise<IntentDistribution[]> {
  const { data: rows } = await supabase
    .from('chat_logs')
    .select('intent')
    .eq('business_id', businessId)
    .gte('created_at', since.toISOString())
    .not('intent', 'is', null)

  if (!rows) return []

  const counts: Record<string, number> = {}
  for (const row of rows) {
    const intent = row.intent || 'unknown'
    counts[intent] = (counts[intent] || 0) + 1
  }
  return Object.entries(counts).map(([intent, count]) => ({ intent, count })).sort((a, b) => b.count - a.count)
}