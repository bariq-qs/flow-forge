import { NavLink } from 'react-router-dom'
import { RiDashboardLine, RiFlowChart, RiLogoutBoxLine } from 'react-icons/ri'
import { useAuthStore } from '../../store/auth.store'
import { signOut } from '../../services/api/auth.api'
import { cn } from '@/lib/utils'

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: RiDashboardLine },
  { to: '/workflows', label: 'Workflows', icon: RiFlowChart },
]

export function Sidebar() {
  const { user, logout } = useAuthStore()

  async function handleLogout() {
    try { await signOut() } catch { /* ignore */ }
    logout()
  }

  return (
    <aside className="w-56 shrink-0 border-r bg-white flex flex-col h-screen sticky top-0">
      <div className="p-5 border-b">
        <h1 className="text-lg font-bold tracking-tight text-gray-900">FlowForge</h1>
        <p className="text-xs text-muted-foreground mt-0.5 truncate">{user?.email}</p>
      </div>

      <nav className="flex-1 p-3 space-y-1">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )
            }
          >
            <Icon size={18} />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="p-3 border-t">
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
        >
          <RiLogoutBoxLine size={18} />
          Sign out
        </button>
      </div>
    </aside>
  )
}
