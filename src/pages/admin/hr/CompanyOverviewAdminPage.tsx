import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Building2, Check, Eye, Info, Plus, Save, ShieldCheck, Target, Trash2, HeartHandshake } from 'lucide-react'
import { useAuthorization } from '@/auth/useAuthorization'
import { ConfirmDialog } from '@/components/admin/ConfirmDialog'
import { StatusBadge } from '@/components/admin/StatusBadge'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { useAsync } from '@/hooks/useAsync'
import { useMutation } from '@/hooks/useMutation'
import { getCompanyInformation, saveCompanyInformation } from '@/services/companyService'
import type { CompanyInformationUpdate, EditableCompanyInformation } from '@/types/company'

interface FormValues {
  display_name: string
  introduction_title: string
  introduction: string
  mission: string
  vision: string
  status: EditableCompanyInformation['status']
  core_values: { key: string; title: string; description: string }[]
}
const toForm = (data: EditableCompanyInformation): FormValues => ({
  display_name: data.display_name ?? '', introduction_title: data.introduction_title ?? '', introduction: data.introduction ?? '', mission: data.mission ?? '', vision: data.vision ?? '', status: data.status,
  core_values: (data.core_values ?? []).map((value) => ({ key: crypto.randomUUID(), title: value.title, description: value.description ?? '' })),
})
const toBody = (values: FormValues, canPublish: boolean): CompanyInformationUpdate => ({
  display_name: values.display_name.trim() || null, introduction_title: values.introduction_title.trim() || null,
  introduction: values.introduction.trim() || null, mission: values.mission.trim() || null, vision: values.vision.trim() || null,
  core_values: values.core_values.map((value) => ({ title: value.title.trim(), description: value.description.trim() || null })),
  ...(canPublish ? { status: values.status } : {}),
})

function Section({ id, title, description, icon, children }: { id: string; title: string; description: string; icon: ReactNode; children: ReactNode }) {
  return <section id={id} aria-labelledby={`${id}-heading`} className="scroll-mt-28 rounded-lg border bg-white shadow-sm"><header className="flex items-center gap-3 border-b px-6 py-5 sm:px-8"><span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/5 text-primary">{icon}</span><div><h2 id={`${id}-heading`} className="font-serif text-xl font-semibold text-primary">{title}</h2><p className="mt-0.5 text-sm text-muted-foreground">{description}</p></div></header><div className="p-6 sm:p-8">{children}</div></section>
}
function Field({ id, label, hint, error, children, required }: { id: string; label: string; hint?: string; error?: string; children: ReactNode; required?: boolean }) {
  return <div><label htmlFor={id} className="mb-2 block text-sm font-semibold text-primary">{label}{required && <span className="ml-1 text-destructive" aria-hidden="true">*</span>}</label>{children}{hint && <p id={`${id}-hint`} className="mt-2 text-xs leading-relaxed text-muted-foreground">{hint}</p>}{error && <p id={`${id}-error`} className="mt-2 text-sm text-destructive">{error}</p>}</div>
}

function CompanyEditor({ initial }: { initial: EditableCompanyInformation }) {
  const { hasPermission } = useAuthorization()
  const canPublish = hasPermission('hr.company.publish')
  const [baseline, setBaseline] = useState(() => toForm(initial))
  const [values, setValues] = useState(baseline)
  const [saved, setSaved] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)
  const errorRef = useRef<HTMLDivElement>(null)
  const save = useMutation(saveCompanyInformation)
  const errors = save.fieldErrors
  const dirty = JSON.stringify(toBody(values, canPublish)) !== JSON.stringify(toBody(baseline, canPublish))
  const canEdit = canPublish || baseline.status !== 'published'
  const disabled = save.submitting || !canEdit
  const update = <K extends keyof FormValues>(name: K, value: FormValues[K]) => { setSaved(false); setValues((previous) => ({ ...previous, [name]: value })) }
  const updateValue = (key: string, field: 'title' | 'description', text: string) => { setSaved(false); setValues((previous) => ({ ...previous, core_values: previous.core_values.map((value) => value.key === key ? { ...value, [field]: text } : value) })) }
  const control = (name: string, hint = false) => ({ id: name, disabled, 'aria-invalid': Boolean(errors[name]), 'aria-describedby': [hint ? `${name}-hint` : '', errors[name] ? `${name}-error` : ''].filter(Boolean).join(' ') || undefined })
  const label = values.status === 'draft' ? 'Save draft' : values.status === 'archived' ? 'Save and archive' : baseline.status === 'published' ? 'Save changes' : 'Publish company information'
  const persist = async () => {
    setSaved(false)
    const result = await save.mutate(toBody(values, canPublish))
    if (result) { const next = toForm(result); setBaseline(next); setValues(next); setSaved(true); setConfirm(false) }
    else requestAnimationFrame(() => errorRef.current?.focus())
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!formRef.current?.reportValidity()) return
    if (baseline.status === 'published' && values.status !== 'published') setConfirm(true)
    else void persist()
  }

  return (
    <>
      <form ref={formRef} onSubmit={submit} aria-label="Company information" className="mt-7">
        {saved && <p role="status" className="mb-6 flex flex-wrap items-center gap-2 rounded-lg border border-emerald-700/30 bg-emerald-50 p-4 text-sm text-emerald-900"><Check className="size-4" aria-hidden="true" />Company information saved.<Link to="/company" className="ml-auto font-medium underline underline-offset-2">View company page</Link></p>}
        {save.error && <div ref={errorRef} role="alert" tabIndex={-1} className="mb-6 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{Object.keys(errors).length ? 'Check the highlighted fields and try again.' : save.error}</div>}
        {!canEdit && <p role="note" className="mb-6 rounded-lg border bg-white p-4 text-sm text-muted-foreground">Editing published company information requires company publish access. Ask an HR department user or portal administrator to update this page.</p>}
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_360px] xl:gap-8">
          <div className="min-w-0 space-y-6">
            <Section id="company-overview" title="Company overview" description="Introduce the company and the work you do." icon={<Building2 className="size-5" aria-hidden="true" />}>
              <div className="space-y-6">
                <div className="grid gap-6 sm:grid-cols-2">
                  <Field id="display_name" label="Company name" hint="The name shown throughout the company information section." error={errors.display_name}><Input {...control('display_name', true)} value={values.display_name} maxLength={160} onChange={(event) => update('display_name', event.target.value)} placeholder="e.g. Eljin Corporation" className="h-11 bg-white" /></Field>
                  <Field id="introduction_title" label="Introduction heading" hint="The heading above the company introduction." error={errors.introduction_title}><Input {...control('introduction_title', true)} value={values.introduction_title} maxLength={160} onChange={(event) => update('introduction_title', event.target.value)} placeholder="e.g. About Eljin Corporation" className="h-11 bg-white" /></Field>
                </div>
                <Field id="introduction" label="Company introduction" hint="Describe who you are, what the company does, and the people or customers you serve." error={errors.introduction}><Textarea {...control('introduction', true)} value={values.introduction} maxLength={5000} onChange={(event) => update('introduction', event.target.value)} placeholder="Write a welcoming introduction to the company..." className="min-h-48 resize-y bg-white px-4 py-3 text-[0.9375rem] leading-7 md:text-[0.9375rem]" /><p className="mt-1.5 text-right text-xs tabular-nums text-muted-foreground">{values.introduction.length} / 5,000</p></Field>
              </div>
            </Section>
            <Section id="mission-vision" title="Mission & vision" description="Share the purpose you work toward and the future you aim to build." icon={<Target className="size-5" aria-hidden="true" />}>
              <div className="grid gap-6 md:grid-cols-2">
                <Field id="mission" label="Our mission" hint="What the company does, who it serves, and why it exists. Use the approved mission statement." error={errors.mission}><Textarea {...control('mission', true)} value={values.mission} maxLength={3000} onChange={(event) => update('mission', event.target.value)} placeholder="Enter the company's mission statement..." className="min-h-44 resize-y bg-white px-4 py-3 leading-relaxed" /><p className="mt-1.5 text-right text-xs tabular-nums text-muted-foreground">{values.mission.length} / 3,000</p></Field>
                <Field id="vision" label="Our vision" hint="The future the company aspires to create. Use the approved vision statement." error={errors.vision}><Textarea {...control('vision', true)} value={values.vision} maxLength={3000} onChange={(event) => update('vision', event.target.value)} placeholder="Enter the company's vision statement..." className="min-h-44 resize-y bg-white px-4 py-3 leading-relaxed" /><p className="mt-1.5 text-right text-xs tabular-nums text-muted-foreground">{values.vision.length} / 3,000</p></Field>
              </div>
            </Section>
            <Section id="company-values" title="Core values" description="Define the principles that guide how your people work together." icon={<HeartHandshake className="size-5" aria-hidden="true" />}>
              <div className="space-y-4">
                {values.core_values.length === 0 && <p className="rounded-md border border-dashed p-5 text-sm text-muted-foreground">No core values have been added. Add a value and an optional explanation below.</p>}
                {values.core_values.map((value, index) => <div key={value.key} className="rounded-lg border bg-muted/15 p-4 sm:p-5">
                  <div className="mb-4 flex items-center justify-between"><h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Value {index + 1}</h3><Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove value ${index + 1}`} title="Remove value" disabled={disabled} onClick={() => update('core_values', values.core_values.filter((item) => item.key !== value.key))}><Trash2 className="size-4" aria-hidden="true" /></Button></div>
                  <div className="space-y-4"><Field id={`core_values.${index}.title`} label="Value name" required error={errors[`core_values.${index}.title`]}><Input {...control(`core_values.${index}.title`)} required maxLength={120} value={value.title} onChange={(event) => updateValue(value.key, 'title', event.target.value)} placeholder="e.g. Integrity" className="h-11 bg-white" /></Field><Field id={`core_values.${index}.description`} label="What it means" error={errors[`core_values.${index}.description`]}><Textarea {...control(`core_values.${index}.description`)} maxLength={500} value={value.description} onChange={(event) => updateValue(value.key, 'description', event.target.value)} placeholder="Optional. Explain how this value shows up in everyday work." className="min-h-20 resize-y bg-white px-3 py-2.5 leading-relaxed" /></Field></div>
                </div>)}
                {errors.core_values && <p role="alert" className="text-sm text-destructive">{errors.core_values}</p>}
                <div className="flex flex-wrap items-center justify-between gap-3"><Button type="button" variant="outline" className="bg-white" disabled={disabled || values.core_values.length >= 20} onClick={() => update('core_values', [...values.core_values, { key: crypto.randomUUID(), title: '', description: '' }])}><Plus aria-hidden="true" />Add core value</Button><span className="text-xs tabular-nums text-muted-foreground">{values.core_values.length} / 20 values</span></div>
              </div>
            </Section>
          </div>
          <aside className="space-y-5 lg:sticky lg:top-24" aria-label="Company page settings">
            <section aria-labelledby="company-publishing" className="overflow-hidden rounded-lg border bg-white shadow-sm">
              <div className="space-y-5 p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3"><h2 id="company-publishing" className="font-serif text-lg font-semibold text-primary">Publishing</h2><StatusBadge value={baseline.status} /></div>
                <p className="flex items-center gap-2 text-xs text-muted-foreground"><span className={`size-1.5 rounded-full ${dirty ? 'bg-amber-600' : 'bg-emerald-600'}`} aria-hidden="true" />{save.submitting ? 'Saving your changes...' : dirty ? 'You have unsaved changes' : saved ? 'All changes saved' : 'No unsaved changes'}</p>
                <Field id="status" label="Publication status" error={errors.status}><select {...control('status')} disabled={!canPublish || save.submitting} value={values.status} onChange={(event) => update('status', event.target.value as FormValues['status'])} className="h-11 w-full rounded-md border border-input bg-white px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/40"><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select></Field>
                <div className="flex items-start gap-2 rounded-md border border-primary/10 bg-primary/5 p-3 text-xs leading-relaxed text-primary"><Eye className="mt-0.5 size-4 shrink-0" aria-hidden="true" /><p>{values.status === 'published' ? 'Saving updates the live company overview immediately. Employees will see the latest information.' : values.status === 'draft' ? 'Draft content is hidden from employees. Saving a published overview as a draft removes it from the company page.' : 'Archived content is hidden from employees and kept so you can publish it again later.'}</p></div>
                {!canPublish && <p className="text-xs leading-relaxed text-muted-foreground">Your access allows draft edits. Publishing requires company publish access.</p>}
              </div>
              <div className="space-y-3 border-t bg-muted/25 p-5 sm:p-6">
                <Button type="submit" className="min-h-11 w-full" disabled={disabled || !dirty}><Save aria-hidden="true" />{save.submitting ? 'Saving...' : label}</Button>
                <Button type="button" variant="outline" className="min-h-10 w-full bg-white" disabled={save.submitting || !dirty} onClick={() => { setValues(baseline); setSaved(false); save.reset() }}>Discard changes</Button>
                <Button asChild variant="ghost" className="w-full text-muted-foreground"><Link to="/company">Back to company</Link></Button>
              </div>
            </section>
            <nav aria-label="Company information sections" className="rounded-lg border bg-white p-5 sm:p-6"><h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">On this page</h2><ol className="space-y-1">{[{ id: 'company-overview', label: 'Company overview' }, { id: 'mission-vision', label: 'Mission & vision' }, { id: 'company-values', label: 'Core values' }].map((section, index) => <li key={section.id}><a href={`#${section.id}`} className="flex items-center gap-3 rounded-md px-2 py-2.5 text-sm text-primary hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring"><span className="text-xs tabular-nums text-muted-foreground">0{index + 1}</span>{section.label}</a></li>)}</ol></nav>
            <section className="rounded-lg border bg-muted/20 p-5" aria-label="Editing guidance"><div className="flex items-start gap-3"><ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" /><div><h2 className="text-sm font-semibold text-primary">Keep company information accurate</h2><p className="mt-2 text-xs leading-relaxed text-muted-foreground">Use approved company statements and keep language clear. Leave a statement empty if it has not been confirmed.</p></div></div></section>
          </aside>
        </div>
      </form>
      <ConfirmDialog open={confirm} title="Hide the company overview?" reversible confirmLabel="Save and hide overview" busy={save.submitting} error={save.error} onCancel={() => setConfirm(false)} onConfirm={() => void persist()}><p>Saving as {values.status} removes the overview from the employee-facing company page. The information is kept and can be published again.</p></ConfirmDialog>
    </>
  )
}

export default function CompanyOverviewAdminPage() {
  const { data, error, loading, retry } = useAsync(getCompanyInformation, [])
  return <div className="mx-auto max-w-[1440px]">
    <PageHeader title="Edit company information" description="Keep your company story, purpose, and values up to date." breadcrumbs={[{ label: 'Company', href: '/company' }, { label: 'Edit company information' }]} actions={<Button asChild variant="ghost" className="text-muted-foreground"><Link to="/company"><ArrowLeft aria-hidden="true" />Back to company</Link></Button>} />
    {error ? <div role="alert" className="mt-7 rounded-lg border border-destructive/30 bg-destructive/5 p-5 text-sm"><div className="flex items-start gap-2"><Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" /><p>Unable to load company information.</p></div><Button type="button" variant="outline" className="mt-3 bg-white" onClick={retry}>Try again</Button></div> : !data && loading ? <div role="status" aria-label="Loading company information" className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]"><Skeleton className="h-96" /><Skeleton className="h-80" /></div> : data ? <CompanyEditor initial={data} /> : null}
  </div>
}
