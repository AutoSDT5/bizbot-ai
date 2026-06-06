'use client'

import { useState, useEffect, useCallback } from 'react'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { createClient } from '@/lib/supabase/client'
import type { AdminStats, AdminUser } from '@/lib/types/billing'
import { Loader2, Users, CreditCard, TrendingUp, Building2, Search } from 'lucide-react'

export default function AdminPage() {
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [users, setUsers] = useState<AdminUser[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [adminChecked, setAdminChecked] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [usersPage, setUsersPage] = useState(1)
  const [usersTotal, setUsersTotal] = useState(0)

  const fetchAdminData = useCallback(async (page: number, search: string) => {
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        setError('Please sign in to access the admin panel.')
        setLoading(false)
        return
      }

      // Check admin role
      const { data: profile } = await supabase
        .from('users')
        .select('role')
        .eq('id', user.id)
        .single()

      if (!profile || profile.role !== 'admin') {
        setError('You do not have admin access.')
        setAdminChecked(true)
        setLoading(false)
        return
      }

      setAdminChecked(true)

      // Fetch stats and users in parallel
      const params = new URLSearchParams({ page: page.toString(), per_page: '10' })
      if (search) params.set('search', search)

      const [statsRes, usersRes] = await Promise.all([
        fetch('/api/admin/stats'),
        fetch(`/api/admin/users?${params}`),
      ])

      if (statsRes.ok) setStats(await statsRes.json())
      if (usersRes.ok) {
        const usersData = await usersRes.json()
        setUsers(usersData.users)
        setUsersTotal(usersData.total)
      }
    } catch (err) {
      console.error('Admin data fetch error:', err)
      setError('Failed to load admin data.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchAdminData(usersPage, searchTerm) }, [fetchAdminData, usersPage, searchTerm])

  const handleSearch = useCallback((e: React.FormEvent) => {
    e.preventDefault()
    setUsersPage(1)
    fetchAdminData(1, searchTerm)
  }, [searchTerm, fetchAdminData])

  if (loading && !adminChecked) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="max-w-2xl mx-auto mt-16 bg-red-50 border border-red-200 rounded-lg p-6">
        <p className="text-red-700 font-medium">{error}</p>
      </div>
    )
  }

  if (!adminChecked) return null

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Admin Dashboard</h1>
        <p className="text-gray-500 mt-1">System overview and user management.</p>
      </div>

      {/* System Overview Cards */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <AdminCard
            icon={<Users className="h-5 w-5 text-blue-600" />}
            label="Total Users"
            value={stats.users.total.toLocaleString()}
            sub={`${stats.users.active_today} active today`}
            bgColor="bg-blue-50"
          />
          <AdminCard
            icon={<CreditCard className="h-5 w-5 text-green-600" />}
            label="Active Subscriptions"
            value={stats.subscriptions.total_active.toLocaleString()}
            sub={`B:${stats.subscriptions.by_plan.basic} P:${stats.subscriptions.by_plan.pro} Biz:${stats.subscriptions.by_plan.business}`}
            bgColor="bg-green-50"
          />
          <AdminCard
            icon={<TrendingUp className="h-5 w-5 text-amber-600" />}
            label="Monthly Revenue"
            value={`R${stats.revenue.mrr.toLocaleString()}`}
            sub={`ARR: R${stats.revenue.arr.toLocaleString()}`}
            bgColor="bg-amber-50"
          />
          <AdminCard
            icon={<Building2 className="h-5 w-5 text-purple-600" />}
            label="Total Businesses"
            value={stats.system.total_businesses.toLocaleString()}
            sub={`${stats.system.total_messages.toLocaleString()} messages`}
            bgColor="bg-purple-50"
          />
        </div>
      )}

      {/* Revenue Chart */}
      {stats && (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h3 className="text-lg font-semibold mb-4">Revenue Overview</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={[
                  { month: 'Current', revenue: stats.revenue.this_month },
                  { month: 'Projected (ARR)', revenue: stats.revenue.arr / 12 },
                ]}
              >
                <defs>
                  <linearGradient id="revGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.1} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `R${v}`} />
                <Tooltip formatter={(v: number) => `R${v.toLocaleString()}`} />
                <Area type="monotone" dataKey="revenue" stroke="#10b981" fill="url(#revGradient)" strokeWidth={2} name="Revenue (ZAR)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* User Management Table */}
      <div className="bg-white rounded-xl border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <h3 className="text-lg font-semibold">Users</h3>
          <form onSubmit={handleSearch} className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search users..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 pr-3 py-1.5 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </form>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                <th className="text-left px-6 py-3 font-medium text-gray-500">Name</th>
                <th className="text-left px-6 py-3 font-medium text-gray-500">Email</th>
                <th className="text-center px-6 py-3 font-medium text-gray-500">Role</th>
                <th className="text-center px-6 py-3 font-medium text-gray-500">Plan</th>
                <th className="text-center px-6 py-3 font-medium text-gray-500">Status</th>
                <th className="text-center px-6 py-3 font-medium text-gray-500">Businesses</th>
                <th className="text-right px-6 py-3 font-medium text-gray-500">Joined</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u, i) => (
                <tr key={u.id} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}>
                  <td className="px-6 py-3 font-medium text-gray-900">{u.name}</td>
                  <td className="px-6 py-3 text-gray-500">{u.email}</td>
                  <td className="px-6 py-3 text-center">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${u.role === 'admin' ? 'bg-purple-100 text-purple-700' : 'bg-gray-100 text-gray-600'}`}>
                      {u.role}
                    </span>
                  </td>
                  <td className="px-6 py-3 text-center">
                    {u.subscription ? (
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium capitalize ${
                        u.subscription.plan === 'business' ? 'bg-amber-100 text-amber-700' :
                        u.subscription.plan === 'pro' ? 'bg-blue-100 text-blue-700' :
                        'bg-gray-100 text-gray-600'
                      }`}>
                        {u.subscription.plan}
                      </span>
                    ) : (
                      <span className="text-gray-400 text-xs">None</span>
                    )}
                  </td>
                  <td className="px-6 py-3 text-center">
                    {u.subscription ? (
                      <span className={`text-xs font-medium capitalize ${u.subscription.status === 'active' ? 'text-green-600' : 'text-red-500'}`}>
                        {u.subscription.status}
                      </span>
                    ) : (
                      <span className="text-gray-400 text-xs">—</span>
                    )}
                  </td>
                  <td className="px-6 py-3 text-center text-gray-500">{u.businesses_count}</td>
                  <td className="px-6 py-3 text-right text-gray-400 text-xs">
                    {new Date(u.created_at).toLocaleDateString()}
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-gray-400">No users found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {usersTotal > 10 && (
          <div className="px-6 py-3 border-t border-gray-200 flex items-center justify-between">
            <p className="text-sm text-gray-500">{usersTotal} total users</p>
            <div className="flex gap-2">
              <button
                onClick={() => setUsersPage(p => Math.max(1, p - 1))}
                disabled={usersPage === 1}
                className="px-3 py-1 text-sm border border-gray-200 rounded-md disabled:opacity-50 hover:bg-gray-50"
              >
                Previous
              </button>
              <button
                onClick={() => setUsersPage(p => p + 1)}
                disabled={usersPage * 10 >= usersTotal}
                className="px-3 py-1 text-sm border border-gray-200 rounded-md disabled:opacity-50 hover:bg-gray-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function AdminCard({ icon, label, value, sub, bgColor }: { icon: React.ReactNode; label: string; value: string; sub: string; bgColor: string }) {
  return (
    <div className={`${bgColor} rounded-xl border border-gray-200 p-4`}>
      <div className="flex items-center gap-2 mb-2">
        {icon}
        <span className="text-sm text-gray-600">{label}</span>
      </div>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      <p className="text-xs text-gray-500 mt-1">{sub}</p>
    </div>
  )
}