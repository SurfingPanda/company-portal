import { Link, useLocation } from 'react-router-dom'
import { ArrowLeft, Plus } from 'lucide-react'
import { PageContainer } from '@/components/layout/PageContainer'
import { PageHeader } from '@/components/layout/PageHeader'
import { AdminTable, type AdminColumn } from '@/components/admin/AdminTable'
import { AdminFilters } from '@/components/admin/AdminFilters'
import { StatusBadge } from '@/components/admin/StatusBadge'
import { Button } from '@/components/ui/button'
import { useAdminList } from '@/hooks/useAdminList'
import { getLeadershipProfiles } from '@/services/companyService'
import type { LeadershipProfileRecord } from '@/types/company'

export default function ManageLeadershipPage() {
  const list = useAdminList<LeadershipProfileRecord>(getLeadershipProfiles, ['status'], { sort: 'sort_order', direction: 'asc' })
  const location = useLocation()
  const columns: AdminColumn<LeadershipProfileRecord>[] = [
    { key: 'name', header: 'Name', sortKey: 'name', render: (profile) => <Link to={`/company/leadership/manage/${profile.id}/edit`} className="font-semibold text-primary underline-offset-2 hover:underline">{profile.name}</Link> },
    { key: 'title', header: 'Position', render: (profile) => profile.title },
    { key: 'area', header: 'Department / area', render: (profile) => profile.area || 'Not specified' },
    { key: 'order', header: 'Display order', sortKey: 'sort_order', render: (profile) => profile.sort_order },
    { key: 'status', header: 'Status', sortKey: 'status', render: (profile) => <StatusBadge value={profile.status} /> },
    { key: 'actions', header: 'Actions', className: 'text-right', render: (profile) => <Button asChild variant="outline" size="sm" className="bg-white"><Link to={`/company/leadership/manage/${profile.id}/edit`} aria-label={`Edit ${profile.name}`}>Edit profile</Link></Button> },
  ]
  return <PageContainer className="pb-16"><div className="mx-auto max-w-[1440px]">
    <PageHeader title="Manage leadership" description="Add approved profiles, update biographies, and choose the order employees see." breadcrumbs={[{ label: 'Company', href: '/company' }, { label: 'Leadership', href: '/company/leadership' }, { label: 'Manage' }]} actions={<div className="flex flex-wrap gap-2"><Button asChild variant="ghost"><Link to="/company/leadership"><ArrowLeft aria-hidden="true" />Back to leadership</Link></Button><Button asChild><Link to="/company/leadership/manage/create"><Plus aria-hidden="true" />Add Leader</Link></Button></div>} />
    <div className="mt-7 space-y-5">
      {(location.state as { saved?: boolean } | null)?.saved && <p role="status" className="rounded-md border border-emerald-700/30 bg-emerald-50 p-4 text-sm text-emerald-900">Leadership profile saved. Published profiles are visible on the Leadership page.</p>}
      <AdminFilters search={list.search} searchLabel="Search by name, position, or department" filters={[{ key: 'status', label: 'Status', options: [{ value: 'draft', label: 'Draft' }, { value: 'published', label: 'Published' }, { value: 'archived', label: 'Archived' }] }]} values={list.params} onChange={list.update} />
      <AdminTable caption="Leadership profiles" columns={columns} page={list.data} loading={list.loading} error={list.error} onRetry={list.retry} rowKey={(profile) => profile.id} sort={String(list.params.sort ?? '')} direction={list.params.direction as 'asc' | 'desc'} onSort={(key) => list.update({ sort: key, direction: list.params.sort === key && list.params.direction === 'asc' ? 'desc' : 'asc' })} onPage={(page) => list.update({ page: String(page) })} emptyTitle="No leadership profiles found" emptyHint="Add a profile or change the search and filters." />
    </div>
  </div></PageContainer>
}
