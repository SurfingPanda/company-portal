import { lazy, Suspense, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, FileText, Info, Save, Send, ShieldCheck } from 'lucide-react'
import { PageContainer } from '@/components/layout/PageContainer'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAsync } from '@/hooks/useAsync'
import { useMutation } from '@/hooks/useMutation'
import { createDocument, getDocumentCreationCategories } from '@/services/documentService'
import type { CreateDocumentInput, DocumentAccessLevel, DocumentFileType } from '@/types/document'

const RichTextEditor = lazy(() => import('@/components/common/RichTextEditor').then((module) => ({ default: module.RichTextEditor })))
const selectClass = 'h-11 w-full rounded-md border border-input bg-white px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40'
const fileTypes: DocumentFileType[] = ['PDF', 'DOC', 'DOCX', 'XLS', 'XLSX', 'PPT', 'PPTX']
const accessChoices: { value: DocumentAccessLevel; label: string; hint: string }[] = [
  { value: 'all', label: 'All employees', hint: 'Every signed-in employee can access this document record.' },
  { value: 'department', label: 'Owning department', hint: 'Only employees in the owning department can access this record.' },
  { value: 'manager', label: 'Managers and administrators', hint: 'Access is limited to managers and portal administrators.' },
  { value: 'restricted', label: 'Document managers only', hint: 'Access is limited to users with document-management permission.' },
]

function Field({ id, label, required, hint, error, children }: { id: string; label: string; required?: boolean; hint?: string; error?: string; children: ReactNode }) {
  return <div><label htmlFor={id} className="mb-2 block text-sm font-semibold text-primary">{label}{required && <span aria-hidden="true" className="ml-1 text-destructive">*</span>}</label>{children}{hint && <p id={`${id}-hint`} className="mt-2 text-xs leading-relaxed text-muted-foreground">{hint}</p>}{error && <p id={`${id}-error`} className="mt-2 text-sm text-destructive">{error}</p>}</div>
}

export default function CreateDocumentPage() {
  const navigate = useNavigate()
  const formRef = useRef<HTMLFormElement>(null)
  const errorRef = useRef<HTMLDivElement>(null)
  const categories = useAsync(getDocumentCreationCategories, [])
  const [values, setValues] = useState({ title: '', description: '', category: '', department: '', fileType: 'PDF' as DocumentFileType, version: '1.0', owner: '', access: 'all' as DocumentAccessLevel, status: 'draft' as 'draft' | 'published' })
  const update = <K extends keyof typeof values>(name: K, value: typeof values[K]) => setValues((previous) => ({ ...previous, [name]: value }))
  const save = useMutation(createDocument)
  const errors = save.fieldErrors
  const access = accessChoices.find((choice) => choice.value === values.access)!
  const control = (name: string, hint = false) => ({ id: name, disabled: save.submitting, 'aria-invalid': Boolean(errors[name]), 'aria-describedby': [hint ? `${name}-hint` : '', errors[name] ? `${name}-error` : ''].filter(Boolean).join(' ') || undefined })
  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!formRef.current?.reportValidity()) return
    const input: CreateDocumentInput = {
      title: values.title.trim(), description: values.description || null,
      document_category_id: Number(values.category), department: values.department.trim() || null,
      file_type: values.fileType, version: values.version.trim() || null, owner: values.owner.trim() || null,
      access_level: values.access, status: values.status,
    }
    const result = await save.mutate(input)
    if (result) navigate('/documents', { state: { saved: true } })
    else requestAnimationFrame(() => errorRef.current?.focus())
  }

  return (
    <PageContainer className="pb-16">
      <div className="mx-auto max-w-[1440px]">
        <PageHeader title="Create document" description="Organize a resource and choose who can access it." breadcrumbs={[{ label: 'Documents', href: '/documents' }, { label: 'Create document' }]}
          actions={<Button asChild variant="ghost" className="text-muted-foreground"><Link to="/documents"><ArrowLeft aria-hidden="true" />Back to documents</Link></Button>} />
        <form ref={formRef} onSubmit={onSubmit} aria-label="Create document" className="mt-7">
          {save.error && <div ref={errorRef} tabIndex={-1} role="alert" className="mb-6 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{Object.keys(errors).length ? 'Check the highlighted fields and try again.' : save.error}</div>}
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_360px] xl:gap-8">
            <div className="min-w-0 space-y-6">
              <section aria-labelledby="document-details" className="rounded-lg border bg-white shadow-sm">
                <header className="flex items-center gap-3 border-b px-6 py-5 sm:px-8"><span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/5 text-primary"><FileText className="size-5" aria-hidden="true" /></span><div><h2 id="document-details" className="font-serif text-xl font-semibold text-primary">Document details</h2><p className="mt-0.5 text-sm text-muted-foreground">Give this resource a clear name and useful context.</p></div></header>
                <div className="space-y-7 p-6 sm:p-8">
                  <Field id="title" label="Document title" required error={errors.title}><Input {...control('title')} required maxLength={255} value={values.title} onChange={(event) => update('title', event.target.value)} placeholder="e.g. Employee Handbook" className="h-12 bg-white px-4 text-base md:text-base" /></Field>
                  <section aria-labelledby="document-information" className="border-y py-7">
                    <h3 id="document-information" className="mb-5 font-serif text-lg font-semibold text-primary">Document information</h3>
                    <div className="grid gap-6 sm:grid-cols-2">
                      <div className="sm:col-span-2"><Field id="document_category_id" label="Category" required error={errors.document_category_id}>
                        <select {...control('document_category_id')} required disabled={save.submitting || categories.loading || Boolean(categories.error)} value={values.category} onChange={(event) => update('category', event.target.value)} className={selectClass}><option value="">{categories.loading ? 'Loading categories...' : 'Choose a category'}</option>{categories.data?.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select>
                      </Field>{categories.error && <p role="alert" className="mt-2 text-sm text-destructive">Unable to load categories. <button type="button" className="underline" onClick={categories.retry}>Try again</button></p>}{categories.data?.length === 0 && <p role="status" className="mt-2 text-sm text-muted-foreground">No document categories are available. Ask a portal administrator to add one.</p>}</div>
                      <Field id="department" label="Owning department" required={values.access === 'department'} hint="Use the department name from employee records." error={errors.department}><Input {...control('department', true)} required={values.access === 'department'} maxLength={80} value={values.department} onChange={(event) => update('department', event.target.value)} placeholder="e.g. Human Resources" className="h-11 bg-white" /></Field>
                      <Field id="owner" label="Document owner" hint="The department or office responsible for keeping it current." error={errors.owner}><Input {...control('owner', true)} maxLength={255} value={values.owner} onChange={(event) => update('owner', event.target.value)} placeholder="e.g. HR Department" className="h-11 bg-white" /></Field>
                      <Field id="file_type" label="File type" error={errors.file_type}><select {...control('file_type')} value={values.fileType} onChange={(event) => update('fileType', event.target.value as DocumentFileType)} className={selectClass}>{fileTypes.map((type) => <option key={type}>{type}</option>)}</select></Field>
                      <Field id="version" label="Version" error={errors.version}><Input {...control('version')} maxLength={20} value={values.version} onChange={(event) => update('version', event.target.value)} placeholder="e.g. 1.0" className="h-11 bg-white" /></Field>
                    </div>
                  </section>
                  <Field id="description" label="Description" hint="Explain what this resource contains and when employees should use it." error={errors.description}>
                    <Suspense fallback={<div role="status" aria-busy="true" className="min-h-80 rounded-md border bg-muted/20 p-4 text-sm text-muted-foreground">Loading editor...</div>}>
                      <RichTextEditor id="description" label="Description" placeholder="Describe the document, its purpose, and any important instructions..." value={values.description} onChange={(value) => update('description', value)} required={false} maxLength={2000} disabled={save.submitting} error={Boolean(errors.description)} describedBy={`description-hint${errors.description ? ' description-error' : ''}`} />
                    </Suspense>
                  </Field>
                </div>
              </section>
              <p className="text-xs text-muted-foreground"><span className="text-destructive">*</span> Required fields</p>
            </div>
            <aside className="space-y-5 lg:sticky lg:top-24" aria-label="Publishing and access settings">
              <section aria-labelledby="publish-document" className="overflow-hidden rounded-lg border bg-white shadow-sm">
                <div className="space-y-5 p-5 sm:p-6">
                  <h2 id="publish-document" className="font-serif text-lg font-semibold text-primary">Publishing & access</h2>
                  <Field id="status" label="Status" error={errors.status}><select {...control('status')} value={values.status} onChange={(event) => update('status', event.target.value as 'draft' | 'published')} className={selectClass}><option value="draft">Draft</option><option value="published">Published</option></select></Field>
                  <Field id="access_level" label="Who can access this?" hint={access.hint} error={errors.access_level}><select {...control('access_level', true)} value={values.access} onChange={(event) => update('access', event.target.value as DocumentAccessLevel)} className={selectClass}>{accessChoices.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}</select></Field>
                  <div className="flex items-start gap-2 rounded-md border border-primary/10 bg-primary/5 p-3 text-xs leading-relaxed text-primary"><ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" /><p>{values.status === 'draft' ? 'This record stays hidden from employees until it is published.' : 'This record will be visible to employees with access as soon as you publish it.'}</p></div>
                </div>
                <div className="space-y-3 border-t bg-muted/25 p-5 sm:p-6">
                  <Button type="submit" disabled={save.submitting || categories.loading || Boolean(categories.error) || !categories.data?.length} className="min-h-11 w-full">{values.status === 'draft' ? <Save aria-hidden="true" /> : <Send aria-hidden="true" />}{save.submitting ? 'Saving...' : values.status === 'draft' ? 'Save draft' : 'Publish document'}</Button>
                  <Button asChild variant="outline" className="min-h-10 w-full bg-white"><Link to="/documents">Cancel</Link></Button>
                </div>
              </section>
              <section aria-label="About document records" className="rounded-lg border bg-muted/20 p-5"><div className="flex items-start gap-3"><Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" /><div><h2 className="text-sm font-semibold text-primary">Document record</h2><p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">Add the title, description, and resource details here. File uploads and downloads are not available yet.</p></div></div></section>
            </aside>
          </div>
        </form>
      </div>
    </PageContainer>
  )
}
