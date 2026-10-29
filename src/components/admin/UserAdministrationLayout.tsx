import { NavLink, Outlet } from 'react-router-dom'
import { PageContainer } from '@/components/layout/PageContainer'

const sections = [
  { label: 'Users', to: '/user-administration', end: true },
  { label: 'Module access', to: '/user-administration/access', end: true },
  { label: 'Access templates', to: '/user-administration/access/templates' },
]

export function UserAdministrationLayout() {
  return (
    <PageContainer className="pt-6 pb-16">
      <nav aria-label="User administration" className="mb-6 flex flex-wrap gap-1 border-b">
        {sections.map(({ label, to, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `-mb-px border-b-2 px-4 py-3 text-sm font-medium ${isActive ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-primary'}`}>
            {label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </PageContainer>
  )
}
