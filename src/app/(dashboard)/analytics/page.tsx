'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts'
import { createClient } from '@/lib/supabase/client'
import type { AnalyticsResponse } from '@/lib/types/billing'
import { Loader2, MessageSquare, Users, CalendarCheck, TrendingUp } from 'lucide-react'

type Period = '7d' | '30d' | '90d'

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899']

export default function AnalyticsPage() {
  const [period, setPeriod] = useState<Period>('30d')
  const [data, setData] = useState<AnalyticsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchAnalytics = useCallback(async (p: Period) => {
    setLoading(true)
    setError(null)
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setLoading(false); return }

      const { data: businesses } = await supabase
        .from('businesses')
        .select('id')
        .eq('user_id', user.id)
        .limit(1)

      if (!businesses?.length) {
        setError('No businesses found. Create a business first.')
        setLoading(false)
        return
      }

      const res = await fetch(`/api/business/${businesses[0].id}/analytics?period=${p}`)
      if (!res.ok) {
        if (res.status === 403) {
          setError('Analytics requires the Pro plan or higher.')
        } else {
          setError('Failed to load analytics data.')
        }
        setLoading(false)
        return
      }

      const json = await res.json()
      setData(json)
    } catch (err) {
      console.error('Analytics fetch error:', err)
      setError('Failed to load analytics.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchAnalytics(period) }, [period, fetchAnalytics])

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6">
        <p className="text-red-700">{error}</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Analytics</h1>
          <p className="text-gray-500 mt-1">Track your chatbot performance and customer engagement.</p>
        </div>
        <div className="flex gap-1 bg-gray-100 rounded-lg p-1">
          {(['7d', '30d', '90d'] as Period[]).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${period === p ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Summary Cards */}
      {data && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <SummaryCard
            icon={<MessageSquare className="h-5 w-5 text-blue-600" />}
            label="Total Messages"
            value={data.summary.total_messages.toLocaleString()}
            bgColor="bg-blue-50"
          />
          <SummaryCard
            icon={<Users className="h-5 w-5 text-green-600" />}
            label="Leads Captured"
            value={data.summary.total_leads.toLocaleString()}
            bgColor="bg-green-50"
          />
          <SummaryCard
            icon={<CalendarCheck className="h-5 w-5 text-amber-600" />}
            label="Bookings"
            value={data.summary.total_bookings.toLocaleString()}
            bgColor="bg-amber-50"
          />
          <SummaryCard
            icon={<TrendingUp className="h-5 w-5 text-purple-600" />}
            label="Conversion Rate"
            value={`${data.summary.avg_conversion_rate}%`}
            bgColor="bg-purple-50"
          />
        </div>
      )}

      {/* Charts */}
      {data && (
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Message Volume Chart */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h3 className="text-lg font-semibold mb-4">Message Volume</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.daily_messages}>
                  <defs>
                    <linearGradient id="msgGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.1} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} tickFormatter={(v) => v.slice(5)} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="total_messages" stroke="#3b82f6" fill="url(#msgGradient)" strokeWidth={2} name="Messages" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Lead Conversion Chart */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h3 className="text-lg font-semibold mb-4">Lead Conversion</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.daily_leads}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} tickFormatter={(v) => v.slice(5)} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="leads_captured" fill="#3b82f6" name="Captured" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="converted" fill="#10b981" name="Converted" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Intent Distribution */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h3 className="text-lg font-semibold mb-4">Intent Distribution</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.intent_distribution}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={3}
                    dataKey="count"
                    nameKey="intent"
                    label={({ intent, percent }) => `${intent} (${(percent * 100).toFixed(0)}%)`}
                  >
                    {data.intent_distribution.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Hourly Activity */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h3 className="text-lg font-semibold mb-4">Hourly Activity (Last 7 Days)</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.hourly_activity}>
                  <defs>
                    <linearGradient id="hourGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.1} />
                      <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="hour" tick={{ fontSize: 12 }} tickFormatter={(v) => `${v}:00`} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="message_count" stroke="#8b5cf6" fill="url(#hourGradient)" strokeWidth={2} name="Messages" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function SummaryCard({ icon, label, value, bgColor }: { icon: React.ReactNode; label: string; value: string; bgColor: string }) {
  return (
    <div className={`${bgColor} rounded-xl border border-gray-200 p-4`}>
      <div className="flex items-center gap-2 mb-2">
        {icon}
        <span className="text-sm text-gray-600">{label}</span>
      </div>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
    </div>
  )
}