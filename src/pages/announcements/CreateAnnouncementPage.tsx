import { lazy, Suspense, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, CalendarClock, FileText, Pin, Send } from 'lucide-react'
import { PageContainer } from '@/components/layout/PageContainer'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { announcementCategories, priorityLabels } from '@/data/announcementCategories'
import { useMutation } from '@/hooks/useMutation'
import { createAnnouncement } from '@/services/announcementService'
import type { AnnouncementCategory, AnnouncementPriority, CreateAnnouncementInput } from '@/types/announcement'

const selectClass = 'h-11 w-full rounded-md border border-input bg-white px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40'
const AnnouncementEditor = lazy(() => import('@/components/common/RichTextEditor').then((module) => ({ default: module.RichTextEditor })))

function Field({ id, label, required, hint, error, children }: { id: string; label: string; required?: boolean; hint?: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-semibold text-primary">{label}{required && <span className="ml-1 text-destructive" aria-hidden="true">*</span>}</label>
      {children}
      {hint && <p id={`${id}-hint`} className="mt-2 text-xs leading-relaxed text-muted-foreground">{hint}</p>}
      {error && <p id={`${id}-error`} className="mt-2 text-sm text-destructive">{error}</p>}
    </div>
  )
}

export default function CreateAnnouncementPage() {
  const navigate = useNavigate()
  const formRef = useRef<HTMLFormElement>(null)
  const errorRef = useRef<HTMLDivElement>(null)
  const [title, setTitle] = useState('')
  const [summary, setSummary] = useState('')
  const [content, setContent] = useState('')
  const [category, setCategory] = useState<AnnouncementCategory>('company-news')
  const [priority, setPriority] = useState<AnnouncementPriority>('normal')
  const [status, setStatus] = useState<'published' | 'draft'>('published')
  const [scheduled, setScheduled] = useState(false)
  const [publishedAt, setPublishedAt] = useState('')
  const [hasExpiry, setHasExpiry] = useState(false)
  const [expiresAt, setExpiresAt] = useState('')
  const [pinned, setPinned] = useState(false)
  const save = useMutation(createAnnouncement)
  const errors = save.fieldErrors
  const actionLabel = status === 'draft' ? 'Save draft' : scheduled ? 'Schedule announcement' : 'Publish announcement'

  const control = (name: string, hint = false) => ({
    id: name, disabled: save.submitting, 'aria-invalid': Boolean(errors[name]),
    'aria-describedby': [hint ? `${name}-hint` : '', errors[name] ? `${name}-error` : ''].filter(Boolean).join(' ') || undefined,
  })

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!formRef.current?.reportValidity()) return
    const input: CreateAnnouncementInput = {
      title: title.trim(), summary: summary.trim(), content: content.trim(), category, priority,
      status, is_pinned: pinned,
      published_at: status === 'published' && scheduled && publishedAt ? new Date(publishedAt).toISOString() : null,
      expires_at: hasExpiry && expiresAt ? new Date(expiresAt).toISOString() : null,
    }
    const result = await save.mutate(input)
    if (result) navigate('/announcements', { state: { saved: true } })
    else requestAnimationFrame(() => errorRef.current?.focus())
  }

  return (
    <PageContainer className="pb-16">
      <div className="mx-auto max-w-[1440px]">
        <PageHeader title="Create announcement" description="Keep your team informed with a clear, timely update." breadcrumbs={[{ label: 'Announcements', href: '/announcements' }, { label: 'Create announcement' }]}
          actions={<Button asChild variant="ghost" className="text-muted-foreground"><Link to="/announcements"><ArrowLeft aria-hidden="true" />Back to announcements</Link></Button>} />
        <form ref={formRef} onSubmit={onSubmit} className="mt-7" aria-label="Create announcement">
          {save.error && <div ref={errorRef} tabIndex={-1} role="alert" className="mb-6 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"><p className="font-semibold">{Object.keys(errors).length ? 'Check the highlighted fields and try again.' : save.error}</p></div>}
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_360px] xl:gap-8">
            <section aria-labelledby="details-heading" className="min-w-0 rounded-lg border bg-white shadow-sm">
              <header className="flex items-center gap-3 border-b px-6 py-5 sm:px-8">
                <span className="flex size-10 items-center justify-center rounded-lg bg-primary/5 text-primary"><FileText className="size-5" aria-hidden="true" /></span>
                <div><h2 id="details-heading" className="font-serif text-xl font-semibold text-primary">Announcement details</h2><p className="mt-0.5 text-sm text-muted-foreground">Start with the key message, then add the details.</p></div>
              </header>
              <div className="space-y-7 p-6 sm:p-8">
                <Field id="title" label="Title" required error={errors.title}>
                  <Input {...control('title')} required maxLength={255} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Give your announcement a clear title" className="h-12 bg-white px-4 text-base md:text-base" />
                </Field>
                <Field id="summary" label="Short summary" required hint="A brief introduction shown in the announcement list." error={errors.summary}>
                  <Textarea {...control('summary', true)} required maxLength={500} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="What do employees need to know at a glance?" className="min-h-28 resize-y bg-white px-4 py-3 leading-relaxed" />
                  <p className="mt-1.5 text-right text-xs tabular-nums text-muted-foreground">{summary.length} / 500</p>
                </Field>
                <Field id="content" label="Full announcement" required error={errors.content}>
                  <Suspense fallback={<div role="status" aria-busy="true" className="min-h-80 rounded-md border bg-muted/20 p-4 text-sm text-muted-foreground">Loading editor...</div>}>
                    <AnnouncementEditor id="content" value={content} onChange={setContent} disabled={save.submitting} error={Boolean(errors.content)} describedBy={errors.content ? 'content-error' : undefined} />
                  </Suspense>
                </Field>
                <p className="border-t pt-4 text-xs text-muted-foreground"><span className="text-destructive">*</span> Required fields</p>
              </div>
            </section>
            <aside className="space-y-5" aria-label="Announcement settings">
              <section aria-labelledby="organize-heading" className="rounded-lg border bg-white p-5 shadow-sm sm:p-6">
                <h2 id="organize-heading" className="mb-5 font-serif text-lg font-semibold text-primary">Organization</h2>
                <div className="space-y-5">
                  <Field id="category" label="Category" error={errors.category}><select {...control('category')} value={category} onChange={(e) => setCategory(e.target.value as AnnouncementCategory)} className={selectClass}>{announcementCategories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></Field>
                  <Field id="priority" label="Priority" error={errors.priority}><select {...control('priority')} value={priority} onChange={(e) => setPriority(e.target.value as AnnouncementPriority)} className={selectClass}>{Object.entries(priorityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
                  <div className="border-t pt-4"><label htmlFor="is_pinned" className="flex items-start gap-3 text-sm"><input {...control('is_pinned')} type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-primary" /><span><span className="flex items-center gap-1.5 font-medium">Pin announcement <Pin className="size-3.5 text-muted-foreground" aria-hidden="true" /></span><span className="mt-1 block text-xs leading-relaxed text-muted-foreground">Keep this update at the top of the list.</span></span></label>{errors.is_pinned && <p id="is_pinned-error" className="mt-2 text-sm text-destructive">{errors.is_pinned}</p>}</div>
                </div>
              </section>
              <section aria-labelledby="publishing-heading" className="overflow-hidden rounded-lg border bg-white shadow-sm">
                <div className="space-y-5 p-5 sm:p-6">
                  <h2 id="publishing-heading" className="font-serif text-lg font-semibold text-primary">Publishing</h2>
                  <Field id="status" label="Status" error={errors.status}><select {...control('status')} value={status} onChange={(e) => setStatus(e.target.value as 'published' | 'draft')} className={selectClass}><option value="published">Publish announcement</option><option value="draft">Save as draft</option></select></Field>
                  {status === 'published' && <fieldset><legend className="mb-2 text-sm font-semibold text-primary">When to publish</legend><div className="grid grid-cols-2 gap-2">{[{ value: false, label: 'Immediately' }, { value: true, label: 'Schedule' }].map((choice) => <label key={choice.label} className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-3 text-sm ${scheduled === choice.value ? 'border-primary bg-primary/5 font-medium text-primary' : 'border-input text-muted-foreground'}`}><input type="radio" name="publication-time" checked={scheduled === choice.value} disabled={save.submitting} onChange={() => setScheduled(choice.value)} className="accent-primary" />{choice.label}</label>)}</div></fieldset>}
                  {status === 'published' && scheduled && <Field id="published_at" label="Publish date and time" required error={errors.published_at}><Input {...control('published_at')} type="datetime-local" required value={publishedAt} onChange={(e) => setPublishedAt(e.target.value)} className="h-11 min-w-0 bg-white" /></Field>}
                  <div className="border-t pt-4"><label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={hasExpiry} disabled={save.submitting} onChange={(e) => setHasExpiry(e.target.checked)} className="size-4 accent-primary" />Set an expiry date</label><p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">Automatically hide the announcement after this date.</p></div>
                  {hasExpiry && <Field id="expires_at" label="Expiry date and time" required error={errors.expires_at}><Input {...control('expires_at')} type="datetime-local" required min={status === 'published' && scheduled && publishedAt ? publishedAt : undefined} value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className="h-11 min-w-0 bg-white" /></Field>}
                </div>
                <div className="space-y-3 border-t bg-muted/25 p-5 sm:p-6">
                  <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">{status === 'draft' ? <FileText className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> : scheduled ? <CalendarClock className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> : <Send className="mt-0.5 size-4 shrink-0" aria-hidden="true" />}<span>{status === 'draft' ? 'Drafts are hidden from employees until published.' : scheduled ? 'Employees will see this update from the selected publication date.' : 'This announcement will be visible to employees immediately.'}</span></p>
                  <p className="text-xs leading-relaxed text-muted-foreground">All registered employees receive an email when this announcement goes live. Saving a draft does not send an email.</p>
                  <Button type="submit" disabled={save.submitting} className="min-h-11 w-full">{status === 'draft' ? <FileText aria-hidden="true" /> : scheduled ? <CalendarClock aria-hidden="true" /> : <Send aria-hidden="true" />}{save.submitting ? 'Saving...' : actionLabel}</Button>
                  <Button asChild variant="outline" className="min-h-10 w-full bg-white"><Link to="/announcements">Cancel</Link></Button>
                </div>
              </section>
            </aside>
          </div>
        </form>
      </div>
    </PageContainer>
  )
}
