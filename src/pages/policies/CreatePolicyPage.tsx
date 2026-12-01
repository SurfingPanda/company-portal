import { lazy, Suspense, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Building2, CalendarDays, CheckCircle2, FileText, Save, Send, ShieldCheck, Users } from 'lucide-react'
import { PageContainer } from '@/components/layout/PageContainer'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useAsync } from '@/hooks/useAsync'
import { useMutation } from '@/hooks/useMutation'
import { createPolicy, getPolicyDepartments, type PolicyInput } from '@/services/policyService'
import type { PolicyAudience } from '@/types/policy'

const RichTextEditor = lazy(() => import('@/components/common/RichTextEditor').then((module) => ({ default: module.RichTextEditor })))
const selectClass = 'h-11 w-full rounded-md border border-input bg-white px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40'
const audiences: { value: PolicyAudience; label: string; description: string }[] = [
  { value: 'all', label: 'All employees', description: 'Everyone in the employee portal.' },
  { value: 'managers', label: 'Managers', description: 'Employees with the Manager role.' },
  { value: 'departments', label: 'Selected departments', description: 'Employees in the departments you choose.' },
]

function Field({ id, label, required, hint, error, children }: { id: string; label: string; required?: boolean; hint?: string; error?: string; children: ReactNode }) {
  return <div><label htmlFor={id} className="mb-2 block text-sm font-semibold text-primary">{label}{required && <span aria-hidden="true" className="ml-1 text-destructive">*</span>}</label>{children}{hint && <p id={`${id}-hint`} className="mt-2 text-xs leading-relaxed text-muted-foreground">{hint}</p>}{error && <p id={`${id}-error`} className="mt-2 text-sm text-destructive">{error}</p>}</div>
}

export default function CreatePolicyPage() {
  const navigate = useNavigate()
  const formRef = useRef<HTMLFormElement>(null)
  const errorRef = useRef<HTMLDivElement>(null)
  const audienceRef = useRef<HTMLFieldSetElement>(null)
  const [audienceError, setAudienceError] = useState('')
  const [values, setValues] = useState<PolicyInput>({ title: '', summary: '', body: '', audience: 'all', department_ids: [], effective_date: '', due_date: '', status: 'draft' })
  const departments = useAsync(getPolicyDepartments, [])
  const save = useMutation(createPolicy)
  const errors = save.fieldErrors
  const audience = audiences.find((item) => item.value === values.audience)!
  const update = <K extends keyof PolicyInput>(key: K, value: PolicyInput[K]) => setValues((previous) => ({ ...previous, [key]: value }))
  const control = (name: string, hint = false) => ({ id: name, disabled: save.submitting, 'aria-invalid': Boolean(errors[name]), 'aria-describedby': [hint ? `${name}-hint` : '', errors[name] ? `${name}-error` : ''].filter(Boolean).join(' ') || undefined })
  const changeAudience = (value: PolicyAudience) => { update('audience', value); setAudienceError('') }
  const toggleDepartment = (id: number) => {
    setAudienceError('')
    setValues((previous) => ({ ...previous, department_ids: previous.department_ids.includes(id) ? previous.department_ids.filter((item) => item !== id) : [...previous.department_ids, id] }))
  }
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!formRef.current?.reportValidity()) return
    if (values.audience === 'departments' && !values.department_ids.length) { setAudienceError('Choose at least one department.'); audienceRef.current?.focus(); return }
    const result = await save.mutate({ ...values, title: values.title.trim(), summary: values.summary?.trim() || null, effective_date: values.effective_date || null, due_date: values.due_date || null, department_ids: values.audience === 'departments' ? values.department_ids : [] })
    if (result) navigate('/policies', { state: { saved: result.title } })
    else requestAnimationFrame(() => errorRef.current?.focus())
  }

  return (
    <PageContainer className="pb-16">
      <div className="mx-auto max-w-[1440px]">
        <PageHeader title="Create policy" description="Set clear expectations and keep a record of who has read them." breadcrumbs={[{ label: 'Policies', href: '/policies' }, { label: 'Create policy' }]}
          actions={<Button asChild variant="ghost" className="text-muted-foreground"><Link to="/policies"><ArrowLeft aria-hidden="true" />Back to policies</Link></Button>} />
        <form ref={formRef} onSubmit={submit} aria-label="Create policy" className="mt-7">
          {save.error && <div ref={errorRef} role="alert" tabIndex={-1} className="mb-6 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{Object.keys(errors).length ? 'Check the highlighted fields and try again.' : save.error}</div>}
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_360px] xl:gap-8">
            <div className="min-w-0 space-y-6">
              <section aria-labelledby="policy-details" className="rounded-lg border bg-white shadow-sm">
                <header className="flex items-center gap-3 border-b px-6 py-5 sm:px-8"><span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/5 text-primary"><FileText className="size-5" aria-hidden="true" /></span><div><h2 id="policy-details" className="font-serif text-xl font-semibold text-primary">Policy details</h2><p className="mt-0.5 text-sm text-muted-foreground">Explain the policy, its requirements, and what employees need to do.</p></div></header>
                <div className="space-y-7 p-6 sm:p-8">
                  <Field id="title" label="Policy title" required error={errors.title}><Input {...control('title')} required maxLength={255} value={values.title} onChange={(event) => update('title', event.target.value)} placeholder="e.g. Workplace Code of Conduct" className="h-12 bg-white px-4 text-base md:text-base" /></Field>
                  <Field id="summary" label="Short summary" hint="Optional. One or two sentences shown in the policy list." error={errors.summary}><Textarea {...control('summary', true)} maxLength={1000} value={values.summary ?? ''} onChange={(event) => update('summary', event.target.value)} placeholder="Briefly explain what this policy covers and why it matters." className="min-h-24 resize-y bg-white px-4 py-3 leading-relaxed" /><p className="mt-1.5 text-right text-xs tabular-nums text-muted-foreground">{values.summary?.length ?? 0} / 1,000</p></Field>
                  <Field id="body" label="Policy text" required hint="Include the purpose, who it applies to, responsibilities, and any required actions." error={errors.body}>
                    <Suspense fallback={<div role="status" aria-busy="true" className="min-h-80 rounded-md border bg-muted/20 p-4 text-sm text-muted-foreground">Loading editor...</div>}>
                      <RichTextEditor id="body" label="Policy text" value={values.body} onChange={(value) => update('body', value)} placeholder="Write the full policy here. Use headings and lists to make it easy to read..." maxLength={60000} disabled={save.submitting} error={Boolean(errors.body)} describedBy={`body-hint${errors.body ? ' body-error' : ''}`} />
                    </Suspense>
                  </Field>
                </div>
              </section>

              <section aria-labelledby="policy-audience" className="rounded-lg border bg-white shadow-sm">
                <header className="flex items-center gap-3 border-b px-6 py-5 sm:px-8"><span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/5 text-primary"><Users className="size-5" aria-hidden="true" /></span><div><h2 id="policy-audience" className="font-serif text-xl font-semibold text-primary">Who must read this?</h2><p className="mt-0.5 text-sm text-muted-foreground">Choose the employees who need to read and confirm this policy.</p></div></header>
                <div className="p-6 sm:p-8">
                  <fieldset ref={audienceRef} tabIndex={-1} aria-describedby={audienceError || errors.department_ids ? 'audience-error' : undefined}>
                    <legend className="sr-only">Policy audience</legend>
                    <div className="grid gap-3 sm:grid-cols-3">{audiences.map((choice) => <label key={choice.value} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 ${values.audience === choice.value ? 'border-primary bg-primary/5' : 'border-input hover:bg-muted/30'}`}><input type="radio" name="audience" checked={values.audience === choice.value} disabled={save.submitting} onChange={() => changeAudience(choice.value)} className="mt-1 size-4 shrink-0 accent-primary" /><span><span className="block text-sm font-semibold text-primary">{choice.label}</span><span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{choice.description}</span></span></label>)}</div>
                    {values.audience === 'departments' && <div className="mt-5 rounded-md border bg-muted/15 p-4"><div className="mb-3 flex items-center gap-2"><Building2 className="size-4 text-primary" aria-hidden="true" /><h3 className="text-sm font-semibold text-primary">Select departments</h3><span className="ml-auto text-xs tabular-nums text-muted-foreground">{values.department_ids.length} selected</span></div>
                      {departments.loading && !departments.data ? <p role="status" className="text-sm text-muted-foreground">Loading departments...</p> : departments.error ? <p role="alert" className="text-sm text-destructive">Unable to load departments. <button type="button" className="underline" onClick={departments.retry}>Try again</button></p> : departments.data?.length ? <div className="grid max-h-64 gap-2 overflow-y-auto sm:grid-cols-2">{departments.data.map((department) => <label key={department.id} className="flex items-center gap-2 rounded border bg-white px-3 py-2.5 text-sm"><input type="checkbox" checked={values.department_ids.includes(department.id)} disabled={save.submitting} onChange={() => toggleDepartment(department.id)} className="size-4 accent-primary" />{department.name}</label>)}</div> : <p role="status" className="text-sm text-muted-foreground">No departments are available. Ask a portal administrator to add one.</p>}
                    </div>}
                    {(audienceError || errors.department_ids || errors.audience) && <p id="audience-error" role="alert" className="mt-3 text-sm text-destructive">{audienceError || errors.department_ids || errors.audience}</p>}
                  </fieldset>
                </div>
              </section>
              <p className="text-xs text-muted-foreground"><span className="text-destructive">*</span> Required fields</p>
            </div>

            <aside className="space-y-5 lg:sticky lg:top-24" aria-label="Policy publishing settings">
              <section aria-labelledby="policy-publishing" className="overflow-hidden rounded-lg border bg-white shadow-sm">
                <div className="space-y-5 p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-2"><h2 id="policy-publishing" className="font-serif text-lg font-semibold text-primary">Publishing</h2><span className="rounded border bg-muted/40 px-2 py-1 text-xs font-medium text-muted-foreground">Version 1</span></div>
                  <Field id="status" label="Status" error={errors.status}><select {...control('status')} value={values.status} onChange={(event) => update('status', event.target.value as 'draft' | 'published')} className={selectClass}><option value="draft">Draft</option><option value="published">Published</option></select></Field>
                  <div className="space-y-5 border-t pt-5">
                    <div className="flex items-center gap-2 text-sm font-semibold text-primary"><CalendarDays className="size-4" aria-hidden="true" />Important dates</div>
                    <Field id="effective_date" label="Effective from" hint="Optional. The date this policy takes effect; it does not schedule publication." error={errors.effective_date}><Input {...control('effective_date', true)} type="date" value={values.effective_date ?? ''} onChange={(event) => update('effective_date', event.target.value)} className="h-11 min-w-0 bg-white" /></Field>
                    <Field id="due_date" label="Read and confirm by" hint="Optional. The deadline for employees to confirm they have read the policy." error={errors.due_date}><Input {...control('due_date', true)} type="date" value={values.due_date ?? ''} onChange={(event) => update('due_date', event.target.value)} className="h-11 min-w-0 bg-white" /></Field>
                  </div>
                  <dl className="space-y-2 border-t pt-4 text-xs"><div className="flex items-start justify-between gap-3"><dt className="text-muted-foreground">Audience</dt><dd className="text-right font-medium text-primary">{audience.label}{values.audience === 'departments' ? ` (${values.department_ids.length})` : ''}</dd></div><div className="flex items-start justify-between gap-3"><dt className="text-muted-foreground">Read confirmation</dt><dd className="flex items-center gap-1 font-medium text-primary"><CheckCircle2 className="size-3.5" aria-hidden="true" />Required</dd></div></dl>
                </div>
                <div className="space-y-3 border-t bg-muted/25 p-5 sm:p-6">
                  <p className="text-xs leading-relaxed text-muted-foreground">{values.status === 'draft' ? 'Drafts stay hidden from employees. No publication email is sent until published.' : 'Publishing emails all registered employees. Only the selected audience receives policy details and must confirm they have read it.'}</p>
                  <Button type="submit" disabled={save.submitting || (values.audience === 'departments' && (departments.loading || Boolean(departments.error) || !departments.data?.length))} className="min-h-11 w-full">{values.status === 'draft' ? <Save aria-hidden="true" /> : <Send aria-hidden="true" />}{save.submitting ? 'Saving...' : values.status === 'draft' ? 'Save draft' : 'Publish policy'}</Button>
                  <Button asChild variant="outline" className="min-h-10 w-full bg-white"><Link to="/policies">Cancel</Link></Button>
                </div>
              </section>
              <section aria-labelledby="confirmation-info" className="rounded-lg border bg-primary/5 p-5"><div className="flex items-start gap-3"><ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" /><div><h2 id="confirmation-info" className="text-sm font-semibold text-primary">Read confirmation is tracked</h2><p className="mt-2 text-xs leading-relaxed text-muted-foreground">Employees in the selected audience must confirm they have read the policy. Their confirmation and the date are recorded against this version.</p></div></div></section>
            </aside>
          </div>
        </form>
      </div>
    </PageContainer>
  )
}
