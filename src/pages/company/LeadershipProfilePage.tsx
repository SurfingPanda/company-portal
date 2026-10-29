import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Info, Save, UserRound } from 'lucide-react'
import { useAuthorization } from '@/auth/useAuthorization'
import { ConfirmDialog } from '@/components/admin/ConfirmDialog'
import { PageContainer } from '@/components/layout/PageContainer'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import { LeadershipEmployeePicker } from '@/components/company/LeadershipEmployeePicker'
import { useAsync } from '@/hooks/useAsync'
import { useMutation } from '@/hooks/useMutation'
import { createLeadershipProfile, getLeadershipProfile, updateLeadershipProfile } from '@/services/companyService'
import type { LeadershipEmployeeChoice, LeadershipProfileInput, LeadershipProfileRecord } from '@/types/company'

const selectClass = 'h-11 w-full rounded-md border border-input bg-white px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/40'
function Field({ id, label, required, hint, error, children }: { id: string; label: string; required?: boolean; hint?: string; error?: string; children: ReactNode }) {
  return <div><label htmlFor={id} className="mb-2 block text-sm font-semibold text-primary">{label}{required && <span aria-hidden="true" className="ml-1 text-destructive">*</span>}</label>{children}{hint && <p id={`${id}-hint`} className="mt-2 text-xs leading-relaxed text-muted-foreground">{hint}</p>}{error && <p id={`${id}-error`} className="mt-2 text-sm text-destructive">{error}</p>}</div>
}
function LeadershipForm({ initial }: { initial: LeadershipProfileRecord | null }) {
  const navigate = useNavigate()
  const { hasPermission } = useAuthorization()
  const canPublish = hasPermission('hr.company.publish')
  const formRef = useRef<HTMLFormElement>(null)
  const errorRef = useRef<HTMLDivElement>(null)
  const [confirm, setConfirm] = useState(false)
  const [employee, setEmployee] = useState<LeadershipEmployeeChoice | null>(initial?.directory_entry ?? null)
  const [values, setValues] = useState({ name: initial?.directory_entry?.display_name ?? initial?.name ?? '', title: initial?.directory_entry?.job_title ?? initial?.title ?? '', area: initial?.directory_entry?.department ?? initial?.area ?? '', biography: initial?.biography ?? '', sort_order: String(initial?.sort_order ?? 0), status: initial?.status ?? 'draft' })
  const update = <K extends keyof typeof values>(key: K, value: typeof values[K]) => setValues((previous) => ({ ...previous, [key]: value }))
  const save = useMutation((input: LeadershipProfileInput) => initial ? updateLeadershipProfile(initial.id, input) : createLeadershipProfile(input))
  const errors = save.fieldErrors
  const disabled = save.submitting || (!canPublish && initial?.status === 'published')
  const control = (name: string, hint = false) => ({ id: name, disabled, 'aria-invalid': Boolean(errors[name]), 'aria-describedby': [hint ? `${name}-hint` : '', errors[name] ? `${name}-error` : ''].filter(Boolean).join(' ') || undefined })
  const persist = async () => {
    if (!employee?.job_title?.trim()) return
    const input: LeadershipProfileInput = { directory_entry_id: employee.id, name: employee.display_name, title: employee.job_title, area: employee.department, biography: values.biography.trim() || null, sort_order: Number(values.sort_order || 0), ...(canPublish ? { status: values.status } : {}) }
    if (await save.mutate(input)) navigate('/company/leadership/manage', { state: { saved: true } })
    else requestAnimationFrame(() => errorRef.current?.focus())
  }
  const submit = (event: FormEvent) => { event.preventDefault(); if (!formRef.current?.reportValidity()) return; if (initial?.status === 'published' && values.status !== 'published') setConfirm(true); else void persist() }
  return <>
    <form ref={formRef} onSubmit={submit} aria-label="Leadership profile" className="mt-7">
      {save.error && <div role="alert" tabIndex={-1} ref={errorRef} className="mb-6 rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{Object.keys(errors).length ? 'Check the highlighted fields and try again.' : save.error}</div>}
      {disabled && !save.submitting && <p role="note" className="mb-6 rounded-md border p-4 text-sm text-muted-foreground">Updating a published profile requires company publish access. Ask an HR department user or portal administrator.</p>}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_360px] xl:gap-8">
        <section aria-labelledby="profile-details" className="min-w-0 rounded-lg border bg-white shadow-sm">
          <header className="flex items-center gap-3 border-b px-6 py-5 sm:px-8"><span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/5 text-primary"><UserRound className="size-5" aria-hidden="true" /></span><div><h2 id="profile-details" className="font-serif text-xl font-semibold text-primary">Leadership profile</h2><p className="mt-0.5 text-sm text-muted-foreground">Introduce the person and their role in the company.</p></div></header>
          <div className="space-y-6 p-6 sm:p-8">
            <Field id="directory_entry_id" label="Employee from directory" required hint="Full name, position, and department come from the selected employee record." error={errors.directory_entry_id}>
              <LeadershipEmployeePicker value={employee} disabled={disabled} error={errors.directory_entry_id} onChange={(selected) => { setEmployee(selected); setValues((previous) => ({ ...previous, name: selected.display_name, title: selected.job_title ?? '', area: selected.department ?? '' })) }} />
            </Field>
            {initial && !employee && <p role="note" className="rounded-md border bg-muted/20 p-3 text-xs text-muted-foreground">Select an employee to link this existing profile. Its biography and publishing settings will be kept.</p>}
            <div className="grid gap-6 sm:grid-cols-2"><Field id="name" label="Full name" error={errors.name}><Input {...control('name')} readOnly value={values.name} placeholder="Filled from the employee directory" className="h-11 bg-muted/20" /></Field><Field id="title" label="Position / official title" error={errors.title}><Input {...control('title')} readOnly value={values.title} placeholder={employee ? 'Position not recorded' : 'Filled from the employee directory'} className="h-11 bg-muted/20" /></Field></div>
            {employee && !employee.job_title?.trim() && <p role="alert" className="text-sm text-destructive">This employee has no position in the directory. Update their employee record before saving this profile.</p>}
            <Field id="area" label="Department" hint="To change these details, update the employee directory record." error={errors.area}><Input {...control('area', true)} readOnly value={values.area} placeholder={employee ? 'No department recorded' : 'Filled from the employee directory'} className="h-11 bg-muted/20" /></Field>
            <Field id="biography" label="Biography" hint="Optional. Share their responsibilities, professional background, and contribution to the company." error={errors.biography}><Textarea {...control('biography', true)} maxLength={3000} value={values.biography} onChange={(event) => update('biography', event.target.value)} placeholder="Write a short introduction to this leader..." className="min-h-56 resize-y bg-white px-4 py-3 text-[0.9375rem] leading-7 md:text-[0.9375rem]" /><p className="mt-1.5 text-right text-xs tabular-nums text-muted-foreground">{values.biography.length} / 3,000</p></Field>
            <p className="border-t pt-4 text-xs text-muted-foreground"><span className="text-destructive">*</span> Required fields</p>
          </div>
        </section>
        <aside className="space-y-5 lg:sticky lg:top-24" aria-label="Leadership profile settings">
          <section aria-labelledby="profile-publishing" className="overflow-hidden rounded-lg border bg-white shadow-sm"><div className="space-y-5 p-5 sm:p-6"><h2 id="profile-publishing" className="font-serif text-lg font-semibold text-primary">Publishing & placement</h2>
            <Field id="status" label="Publication status" error={errors.status}><select {...control('status')} disabled={disabled || !canPublish} value={values.status} onChange={(event) => update('status', event.target.value as typeof values.status)} className={selectClass}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select></Field>
            <Field id="sort_order" label="Display order" hint="Lower numbers appear first. Use 0 to 1,000 to arrange the leadership list." error={errors.sort_order}><Input {...control('sort_order', true)} type="number" min={0} max={1000} step={1} value={values.sort_order} onChange={(event) => update('sort_order', event.target.value)} className="h-11 bg-white" /></Field>
            <p className="rounded-md border border-primary/10 bg-primary/5 p-3 text-xs leading-relaxed text-primary">{values.status === 'published' ? 'Saving makes this profile visible on the Leadership page and company overview.' : values.status === 'archived' ? 'Archived profiles are hidden from employees and can be published again later.' : 'Draft profiles stay hidden from employees until published.'}</p>
            {!canPublish && <p className="text-xs text-muted-foreground">You can save drafts. Publishing needs company publish access.</p>}
          </div><div className="space-y-3 border-t bg-muted/25 p-5 sm:p-6"><Button type="submit" disabled={disabled || !employee?.job_title?.trim()} className="min-h-11 w-full"><Save aria-hidden="true" />{save.submitting ? 'Saving...' : values.status === 'draft' ? 'Save draft' : initial ? 'Save changes' : 'Publish profile'}</Button><Button asChild variant="outline" className="min-h-10 w-full bg-white"><Link to="/company/leadership/manage">Cancel</Link></Button></div></section>
          <div className="flex items-start gap-3 rounded-lg border bg-muted/20 p-5"><Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" /><p className="text-xs leading-relaxed text-muted-foreground">Use approved names, positions, and biographies. Profile photo uploads are not available yet.</p></div>
        </aside>
      </div>
    </form>
    <ConfirmDialog open={confirm} title="Hide this leadership profile?" reversible confirmLabel="Save and hide profile" busy={save.submitting} error={save.error} onCancel={() => setConfirm(false)} onConfirm={() => void persist()}><p>{initial?.name} will be hidden from the employee-facing leadership list. The profile is kept and can be published again.</p></ConfirmDialog>
  </>
}
export default function LeadershipProfilePage() {
  const { leaderId } = useParams()
  const profile = useAsync(() => leaderId ? getLeadershipProfile(leaderId) : Promise.resolve(null), [leaderId])
  return <PageContainer className="pb-16"><div className="mx-auto max-w-[1440px]">
    <PageHeader title={leaderId ? 'Edit leadership profile' : 'Add leadership profile'} description="Keep the company leadership information accurate and up to date." breadcrumbs={[{ label: 'Company', href: '/company' }, { label: 'Leadership', href: '/company/leadership' }, { label: 'Manage', href: '/company/leadership/manage' }, { label: leaderId ? 'Edit profile' : 'Add profile' }]} actions={<Button asChild variant="ghost" className="text-muted-foreground"><Link to="/company/leadership/manage"><ArrowLeft aria-hidden="true" />Back to leadership management</Link></Button>} />
    {profile.error ? <div role="alert" className="mt-7 rounded-md border border-destructive/30 p-5 text-sm"><p>Unable to load this leadership profile.</p><Button type="button" variant="outline" onClick={profile.retry} className="mt-3 bg-white">Try again</Button></div> : profile.loading && profile.data === undefined ? <Skeleton className="mt-7 h-96" /> : <LeadershipForm key={leaderId ?? 'new'} initial={profile.data ?? null} />}
  </div></PageContainer>
}
