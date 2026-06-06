import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { MessageSquare, Users, Calendar, TrendingUp } from 'lucide-react'

export default function DashboardPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
        <p className="mt-2 text-gray-600">
          Welcome to BizBot Ai — your AI-powered WhatsApp chatbot manager.
        </p>
      </div>

      {/* Stats cards */}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">Chats Today</CardTitle>
            <MessageSquare className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0</div>
            <p className="text-xs text-gray-500">No conversations yet</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">New Leads</CardTitle>
            <Users className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0</div>
            <p className="text-xs text-gray-500">This week</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">Appointments</CardTitle>
            <Calendar className="h-4 w-4 text-purple-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0</div>
            <p className="text-xs text-gray-500">Upcoming</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">Chatbot Status</CardTitle>
            <TrendingUp className="h-4 w-4 text-orange-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">Offline</div>
            <p className="text-xs text-gray-500">Configure in WhatsApp Setup</p>
          </CardContent>
        </Card>
      </div>

      {/* Quick actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-3">
            <a
              href="/training"
              className="rounded-lg border border-gray-200 p-4 text-center hover:border-blue-300 hover:bg-blue-50"
            >
              <p className="font-medium text-gray-900">Upload FAQs</p>
              <p className="text-sm text-gray-500">Train your chatbot</p>
            </a>
            <a
              href="/settings"
              className="rounded-lg border border-gray-200 p-4 text-center hover:border-blue-300 hover:bg-blue-50"
            >
              <p className="font-medium text-gray-900">Connect WhatsApp</p>
              <p className="text-sm text-gray-500">Set up integration</p>
            </a>
            <a
              href="/leads"
              className="rounded-lg border border-gray-200 p-4 text-center hover:border-blue-300 hover:bg-blue-50"
            >
              <p className="font-medium text-gray-900">View Leads</p>
              <p className="text-sm text-gray-500">Check new inquiries</p>
            </a>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}