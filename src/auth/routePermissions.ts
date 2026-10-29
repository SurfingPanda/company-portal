import type { Permission } from '@/auth/permissions'

/**
 * Central route authorization. Each entry protects a path and everything beneath it; the most specific entry wins.
 * Routes that are not listed (e.g. /unauthorized and unknown paths) need sign-in only.
 * This keeps authorization out of individual pages. It is a UI convenience: the backend must reject unauthorized
 * requests itself, because hiding or blocking a page in React protects nothing.
 */
const routePermissions: { path: string; permission: Permission | readonly Permission[] }[] = [
  { path: '/', permission: 'portal.view' },
  { path: '/company', permission: 'portal.view' },
  { path: '/company/edit', permission: 'hr.company.manage' },
  { path: '/company/leadership/manage', permission: 'hr.company.manage' },
  { path: '/directory', permission: 'directory.view' },
  { path: '/policies', permission: 'policies.view' },
  { path: '/policies/create', permission: 'policies.manage' },
  { path: '/documents', permission: 'documents.view' },
  { path: '/documents/create', permission: ['documents.manage', 'documents.hr-manage', 'documents.it-manage'] },
  { path: '/calendar', permission: 'calendar.view' },
  { path: '/forms', permission: 'forms.view' },
  { path: '/requests', permission: 'requests.view-own' },
  { path: '/notifications', permission: 'portal.view' },
  { path: '/profile', permission: 'profile.view' },
  { path: '/profile/edit', permission: 'profile.edit' },
  { path: '/profile/personal', permission: 'profile.edit' },
  { path: '/account', permission: 'portal.view' },
  { path: '/announcements', permission: 'announcements.view' },
  { path: '/announcements/create', permission: ['announcements.manage', 'announcements.hr-manage'] },
  { path: '/helpdesk', permission: 'helpdesk.view' },
  { path: '/helpdesk/new', permission: 'helpdesk.create' },
  { path: '/hr', permission: 'hr.view' },
  { path: '/recruitment', permission: 'recruitment.view' },
  { path: '/recruitment/apply', permission: 'recruitment.apply' },
  { path: '/recruitment/referral', permission: 'recruitment.apply' },
  { path: '/benefits', permission: 'benefits.view' },
  { path: '/resources', permission: 'resources.view' },
  { path: '/search', permission: 'portal.view' },
  { path: '/user-administration', permission: 'users.manage' },

]

const sorted = [...routePermissions].sort((a, b) => b.path.length - a.path.length)

/** The permission(s) required for a pathname (any one suffices), or undefined when only sign-in is needed. */
export function getRoutePermission(pathname: string): Permission | readonly Permission[] | undefined {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  return sorted.find(({ path }) => (path === '/' ? clean === '/' : clean === path || clean.startsWith(`${path}/`)))?.permission
}
