import Link from 'next/link'
import {
  LayoutDashboard,
  MessageSquare,
  Bot,
  BookOpen,
  Phone,
  Users,
  Calendar,
  BarChart3,
  CreditCard,
  Settings,
  Shield,
} from 'lucide-react'

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/chatbot', label: 'Chatbot Test', icon: Bot },
  { href: '/training', label: 'AI Training', icon: BookOpen },
  { href: '/settings', label: 'WhatsApp Setup', icon: Phone },
  { href: '/leads', label: 'Leads', icon: Users },
  { href: '/appointments', label: 'Appointments', icon: Calendar },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/billing', label: 'Billing', icon: CreditCard },
  { href: '/admin', label: 'Admin', icon: Shield },
]

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className="flex w-64 flex-col border-r bg-white">
        <div className="flex h-14 items-center border-b px-6">
          <Link href="/dashboard" className="text-xl font-bold text-blue-600">
            BizBot Ai
          </Link>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-4">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 hover:text-gray-900"
              >
                <Icon className="h-5 w-5" />
                {item.label}
              </Link>
            )
          })}
        </nav>
        <div className="border-t p-4">
          <form
            action={async () => {
              'use server'
              const { createClient } = await import('@/lib/supabase/server')
              const supabase = await createClient()
              await supabase.auth.signOut()
              const { redirect } = await import('next/navigation')
              redirect('/login')
            }}
          >
            <button
              type="submit"
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
            >
              <Settings className="h-5 w-5" />
              Sign out
            </button>
          </form>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-auto">
        <div className="p-8">{children}</div>
      </main>
    </div>
  )
}