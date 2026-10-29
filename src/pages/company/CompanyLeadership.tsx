import { CompanyContent } from '@/components/company/CompanyContent'
import { CompanyPageShell } from '@/components/company/CompanyPageShell'
import { hasPlaceholder } from '@/components/company/ContentStatus'
import { LeadershipPreview } from '@/components/company/LeadershipPreview'
import { useAsync } from '@/hooks/useAsync'
import { getLeadership } from '@/services/companyService'
import { useAuthorization } from '@/auth/useAuthorization'
import { Button } from '@/components/ui/button'
import { Link } from 'react-router-dom'
import { Plus, Settings2 } from 'lucide-react'

export default function CompanyLeadership() {
  const { hasPermission } = useAuthorization()
  const canEdit = hasPermission('hr.company.manage')
  const { data, error, retry } = useAsync(getLeadership, [])

  return (
    <CompanyPageShell
      title="Leadership"
      description="Meet the people responsible for guiding Eljin Corporation."
      section="Leadership"
      showPlaceholderNotice={data ? hasPlaceholder(data) : false}
      actions={canEdit && <div className="flex flex-wrap gap-2"><Button asChild variant="outline" className="bg-white"><Link to="/company/leadership/manage"><Settings2 aria-hidden="true" />Manage Leadership</Link></Button><Button asChild><Link to="/company/leadership/manage/create"><Plus aria-hidden="true" />Add Leader</Link></Button></div>}
    >
      <CompanyContent data={data} error={error} onRetry={retry}>
        {(members) => members.length ? <LeadershipPreview members={members} showBiography editable={canEdit} /> : <p role="status" className="rounded-lg border border-dashed bg-white p-6 text-sm text-muted-foreground">Leadership information has not been published yet.</p>}
      </CompanyContent>
    </CompanyPageShell>
  )
}
