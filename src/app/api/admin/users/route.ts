// GET /api/admin/users
// Admin-only — returns paginated user list.

import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase/admin'
import type { AdminUser, AdminUsersQuery } from '@/lib/types/billing'
import { getAuthUserId } from '@/lib/middleware/require-plan'

export async function GET(req: NextRequest) {
  try {
    const userId = await getAuthUserId()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const supabase = getSupabaseAdmin()
    const { data: currentUser } = await supabase
      .from('users')
      .select('role')
      .eq('id', userId)
      .single()

    if (!currentUser || currentUser.role !== 'admin') {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    const url = req.nextUrl
    const query: AdminUsersQuery = {
      page: Math.max(1, parseInt(url.searchParams.get('page') || '1')),
      per_page: Math.min(100, Math.max(1, parseInt(url.searchParams.get('per_page') || '20'))),
      search: url.searchParams.get('search') || undefined,
      status: url.searchParams.get('status') as AdminUsersQuery['status'],
      plan: url.searchParams.get('plan') as AdminUsersQuery['plan'],
    }

    const from = (query.page! - 1) * query.per_page!
    const to = from + query.per_page! - 1

    let dbQuery = supabase.from('users').select('id, email, name, role, created_at', { count: 'exact' })
    if (query.search) {
      dbQuery = dbQuery.or(`email.ilike.%${query.search}%,name.ilike.%${query.search}%`)
    }

    const { data: users, count: total } = await dbQuery.order('created_at', { ascending: false }).range(from, to)

    if (!users) {
      return NextResponse.json({ users: [], total: 0, page: query.page, per_page: query.per_page, total_pages: 0 })
    }

    const userIds = users.map(u => u.id)
    const { data: subscriptions } = await supabase
      .from('subscriptions')
      .select('user_id, plan, status, current_period_end')
      .in('user_id', userIds)
      .in('status', ['active', 'trialing', 'past_due'])

    const subMap = new Map((subscriptions || []).map(s => [s.user_id, s]))

    const { data: businessCounts } = await supabase
      .from('businesses')
      .select('user_id')
      .in('user_id', userIds)

    const businessCountMap = new Map<string, number>()
    for (const b of businessCounts || []) {
      businessCountMap.set(b.user_id, (businessCountMap.get(b.user_id) || 0) + 1)
    }

    let adminUsers: AdminUser[] = users.map(u => {
      const sub = subMap.get(u.id)
      return {
        id: u.id,
        email: u.email,
        name: u.name,
        role: u.role as 'user' | 'admin',
        created_at: u.created_at,
        businesses_count: businessCountMap.get(u.id) || 0,
        subscription: sub ? { plan: sub.plan as 'basic' | 'pro' | 'business', status: sub.status as AdminUser['subscription']['status'], current_period_end: sub.current_period_end } : null,
      }
    })

    if (query.plan) adminUsers = adminUsers.filter(u => u.subscription?.plan === query.plan)
    if (query.status) adminUsers = adminUsers.filter(u => u.subscription?.status === query.status)

    return NextResponse.json({
      users: adminUsers,
      total: total || 0,
      page: query.page,
      per_page: query.per_page,
      total_pages: Math.ceil((total || 0) / query.per_page!),
    })
  } catch (error) {
    console.error('Admin users error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}