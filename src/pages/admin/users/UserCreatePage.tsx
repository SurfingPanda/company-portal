import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, BriefcaseBusiness, CheckCircle2, Info, Mail, ShieldCheck, UserPlus, Users } from 'lucide-react'
import { useAuthorization } from '@/auth/useAuthorization'
import { roleChoices, type UserRole } from '@/auth/roles'
import { permissionsForDepartment } from '@/auth/permissions'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAsync } from '@/hooks/useAsync'
import { useMutation } from '@/hooks/useMutation'
import { findRegistrationEmployee, getRegistrationOptions, registerEmployee, type EmployeeRegistrationInput } from '@/services/admin/adminApi'
import type { AccountStatus } from '@/types/admin'

const selectClass = 'h-11 w-full rounded-md border border-input bg-white px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/40'
const employmentTypes = [{ value: 'regular', label: 'Regular' }, { value: 'probationary', label: 'Probationary' }, { value: 'contractual', label: 'Contractual' }, { value: 'part_time', label: 'Part-time' }]
const statuses: { value: AccountStatus; label: string; description: string }[] = [
  { value: 'pending', label: 'Pending activation (recommended)', description: 'An activation email lets the employee choose their own password. They can sign in after activating the account.' },
  { value: 'active', label: 'Active', description: 'A password setup email is sent. The employee must choose a password before they can sign in.' },
  { value: 'inactive', label: 'Inactive', description: 'Portal access is disabled. No password email is sent.' },
  { value: 'suspended', label: 'Suspended', description: 'Portal access is temporarily blocked. No password email is sent.' },
]
function Section({ id, title, description, icon, children }: { id: string; title: string; description: string; icon: ReactNode; children: ReactNode }) {
  return <section aria-labelledby={id} className="rounded-lg border bg-white shadow-sm"><header className="flex items-center gap-3 border-b px-6 py-5 sm:px-8"><span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/5 text-primary">{icon}</span><div><h2 id={id} className="font-serif text-xl font-semibold text-primary">{title}</h2><p className="mt-0.5 text-sm text-muted-foreground">{description}</p></div></header><div className="p-6 sm:p-8">{children}</div></section>
}
function Field({ id, label, required, hint, error, children }: { id: string; label: string; required?: boolean; hint?: string; error?: string; children: ReactNode }) {
  return <div><label htmlFor={id} className="mb-2 block text-sm font-semibold text-primary">{label}{required && <span aria-hidden="true" className="ml-1 text-destructive">*</span>}</label>{children}{hint && <p id={`${id}-hint`} className="mt-2 text-xs leading-relaxed text-muted-foreground">{hint}</p>}{error && <p id={`${id}-error`} className="mt-2 text-sm text-destructive">{error}</p>}</div>
}

export default function UserCreatePage() {
  const navigate = useNavigate()
  const { hasPermission } = useAuthorization()
  const options = useAsync(getRegistrationOptions, [])
  const [values, setValues] = useState({ employee_id: '', email: '', display_name: '', job_title: '', department_id: '', location_id: '', phone: '', employment_type: '', date_joined: '', is_visible: false, role: 'employee' as UserRole, status: 'pending' as AccountStatus })
  const formRef = useRef<HTMLFormElement>(null)
  const errorRef = useRef<HTMLDivElement>(null)
  const lookup = useAsync(() => /^\d{4}$/.test(values.employee_id) ? findRegistrationEmployee(values.employee_id) : Promise.resolve(null), [values.employee_id])
  const existing = lookup.data?.employee_id === values.employee_id ? lookup.data : null
  const hasId = /^\d{4}$/.test(values.employee_id)
  const lookupPending = hasId && (lookup.loading || (lookup.data !== null && lookup.data?.employee_id !== values.employee_id))
  const save = useMutation(registerEmployee)
  const errors = save.fieldErrors
  const update = <K extends keyof typeof values>(name: K, value: typeof values[K]) => setValues((previous) => ({ ...previous, [name]: value }))
  const control = (name: string, hint = false) => ({ id: name, disabled: save.submitting, 'aria-invalid': Boolean(errors[name]), 'aria-describedby': [hint ? `${name}-hint` : '', errors[name] ? `${name}-error` : ''].filter(Boolean).join(' ') || undefined })
  const displayName = existing?.display_name ?? values.display_name
  const jobTitle = existing ? existing.job_title ?? '' : values.job_title
  const departmentId = existing ? String(existing.department_id ?? '') : values.department_id
  const locationId = existing ? String(existing.location_id ?? '') : values.location_id
  const workEmail = existing?.company_email ?? values.email
  const phone = existing ? existing.phone ?? '' : values.phone
  const employmentType = existing ? existing.employment_type ?? '' : values.employment_type
  const joined = existing ? existing.date_joined ?? '' : values.date_joined
  const isVisible = existing ? existing.is_visible : values.is_visible
  const role = roleChoices.find((choice) => choice.value === values.role)!
  const selectedDepartment = options.data?.departments.find((department) => String(department.id) === departmentId)
  const hrDepartment = selectedDepartment && permissionsForDepartment(selectedDepartment.name, selectedDepartment.code ?? '').length > 0
  const status = statuses.find((choice) => choice.value === values.status)!
  const unavailable = Boolean(existing?.account_id || existing?.employment_status === 'inactive')
  const blocked = save.submitting || options.loading || Boolean(options.error) || lookupPending || (hasId && Boolean(lookup.error)) || unavailable
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (blocked || !formRef.current?.reportValidity()) return
    const input: EmployeeRegistrationInput = {
      employee_id: values.employee_id, email: workEmail.trim(), role: values.role, status: values.status,
      ...(existing ? { directory_entry_id: existing.id } : { employee: { display_name: values.display_name.trim(), job_title: values.job_title.trim() || null, department_id: values.department_id ? Number(values.department_id) : null, location_id: values.location_id ? Number(values.location_id) : null, phone: values.phone.trim() || null, employment_type: values.employment_type || null, date_joined: values.date_joined || null, is_visible: hasPermission('hr.directory.visibility') && values.is_visible } }),
    }
    const created = await save.mutate(input)
    if (created) navigate(`/user-administration/${created.id}`, { state: { created: true } })
    else requestAnimationFrame(() => errorRef.current?.focus())
  }
  const [today] = useState(() => { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` })

  return <div className="mx-auto max-w-[1440px]">
    <PageHeader title="Register an employee" description="Create a portal account and connect it to the employee's work information." breadcrumbs={[{ label: 'User Administration', href: '/user-administration' }, { label: 'Register employee' }]} actions={<Button asChild variant="ghost" className="text-muted-foreground"><Link to="/user-administration"><ArrowLeft aria-hidden="true" />Back to users</Link></Button>} />
    <form ref={formRef} onSubmit={submit} aria-label="Register employee" className="mt-7">
      {save.error && <div ref={errorRef} tabIndex={-1} role="alert" className="mb-6 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{Object.keys(errors).length ? 'Check the highlighted fields and try again.' : save.error}</div>}
      {options.error && <p role="alert" className="mb-6 rounded-md border p-4 text-sm">Unable to load departments and work locations. <button type="button" className="text-primary underline" onClick={options.retry}>Try again</button></p>}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_360px] xl:gap-8">
        <div className="min-w-0 space-y-6">
          <Section id="account-identity" title="Portal account" description="Start with the employee ID and company email used to sign in." icon={<UserPlus className="size-5" aria-hidden="true" />}>
            <div className="grid gap-6 sm:grid-cols-2">
              <Field id="employee_id" label="Employee ID" required hint="Exactly 4 digits, including leading zeros. This cannot be changed after registration." error={errors.employee_id}><Input {...control('employee_id', true)} required inputMode="numeric" pattern="[0-9]{4}" minLength={4} maxLength={4} value={values.employee_id} onChange={(event) => update('employee_id', event.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="e.g. 0052" className="h-11 bg-white font-mono" /></Field>
              <Field id="email" label="Company email" required hint="Activation and password setup messages go to this address." error={errors.email}><Input {...control('email', true)} type="email" autoComplete="off" required maxLength={255} readOnly={Boolean(existing?.company_email)} value={workEmail} onChange={(event) => update('email', event.target.value)} placeholder="employee@company.com" className="h-11 bg-white" /></Field>
            </div>
            {lookupPending && <p role="status" className="mt-4 text-xs text-muted-foreground">Checking for an existing employee record...</p>}
            {hasId && lookup.error && <p role="alert" className="mt-4 text-sm text-destructive">Unable to check this employee ID. <button type="button" className="underline" onClick={lookup.retry}>Try again</button></p>}
            {existing && <div role="status" className={`mt-5 flex items-start gap-2 rounded-md border p-4 text-sm ${unavailable ? 'border-destructive/30 bg-destructive/5' : 'border-primary/15 bg-primary/5'}`}><Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" /><div>{existing.account_id ? <><p className="font-semibold">This employee already has a portal account.</p><Link to={`/user-administration/${existing.account_id}`} className="mt-1 inline-block text-primary underline">Open existing account</Link></> : existing.employment_status === 'inactive' ? <p>HR must reactivate this employee record before a login can be created.</p> : <><p className="font-semibold">Existing employee record found: {existing.display_name}</p><p className="mt-1 text-xs leading-relaxed text-muted-foreground">This account will be linked to the existing record. Its work details are shown below and will be preserved.</p></>}</div></div>}
          </Section>
          <Section id="employee-information" title="Employee information" description="Business details for their profile and the employee directory." icon={<Users className="size-5" aria-hidden="true" />}>
            <div className="grid gap-6 sm:grid-cols-2">
              <Field id="employee.display_name" label="Full name / display name" required error={errors['employee.display_name']}><Input {...control('employee.display_name')} required maxLength={120} readOnly={Boolean(existing)} value={displayName} onChange={(event) => update('display_name', event.target.value)} placeholder="e.g. Ana Cruz" className="h-11 bg-white" /></Field>
              <Field id="employee.job_title" label="Position / job title" hint="Optional. The employee's official position." error={errors['employee.job_title']}><Input {...control('employee.job_title', true)} maxLength={120} readOnly={Boolean(existing)} value={jobTitle} onChange={(event) => update('job_title', event.target.value)} placeholder="e.g. Operations Supervisor" className="h-11 bg-white" /></Field>
              <Field id="employee.department_id" label="Department" hint={hrDepartment ? 'HR department employees inherit access to edit and publish company information.' : undefined} error={errors['employee.department_id']}><select {...control('employee.department_id', Boolean(hrDepartment))} disabled={save.submitting || Boolean(existing) || options.loading} value={departmentId} onChange={(event) => update('department_id', event.target.value)} className={selectClass}><option value="">Not assigned</option>{options.data?.departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></Field>
              <Field id="employee.location_id" label="Work location" error={errors['employee.location_id']}><select {...control('employee.location_id')} disabled={save.submitting || Boolean(existing) || options.loading} value={locationId} onChange={(event) => update('location_id', event.target.value)} className={selectClass}><option value="">Not assigned</option>{options.data?.locations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}</select></Field>
              <div className="sm:col-span-2"><Field id="employee.phone" label="Work phone or extension" hint="Optional. Use a business contact number only." error={errors['employee.phone']}><Input {...control('employee.phone', true)} type="tel" maxLength={40} readOnly={Boolean(existing)} value={phone} onChange={(event) => update('phone', event.target.value)} placeholder="e.g. +63 2 8000 0101 ext. 204" className="h-11 bg-white" /></Field></div>
            </div>
          </Section>
          <Section id="work-details" title="Work details" description="Optional employment information maintained by HR." icon={<BriefcaseBusiness className="size-5" aria-hidden="true" />}>
            <div className="grid gap-6 sm:grid-cols-2">
              <Field id="employee.employment_type" label="Employment type" error={errors['employee.employment_type']}><select {...control('employee.employment_type')} disabled={save.submitting || Boolean(existing)} value={employmentType} onChange={(event) => update('employment_type', event.target.value)} className={selectClass}><option value="">Not specified</option>{employmentTypes.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}</select></Field>
              <Field id="employee.date_joined" label="Start date" hint="Optional. The employee's recorded date of joining." error={errors['employee.date_joined']}><Input {...control('employee.date_joined', true)} type="date" max={today} readOnly={Boolean(existing)} value={joined} onChange={(event) => update('date_joined', event.target.value)} className="h-11 min-w-0 bg-white" /></Field>
            </div>
            <div className="mt-6 border-t pt-5"><label className="flex items-start gap-3 text-sm"><input id="employee.is_visible" type="checkbox" checked={isVisible} disabled={save.submitting || Boolean(existing) || !hasPermission('hr.directory.visibility')} onChange={(event) => update('is_visible', event.target.checked)} className="mt-0.5 size-4 shrink-0 accent-primary" /><span><span className="font-medium text-primary">Show in the employee directory</span><span className="mt-1 block text-xs leading-relaxed text-muted-foreground">Make their business name, position, department, and work contact details visible to colleagues.</span></span></label>{errors['employee.is_visible'] && <p role="alert" className="mt-2 text-sm text-destructive">{errors['employee.is_visible']}</p>}</div>
          </Section>
          <p className="text-xs text-muted-foreground"><span className="text-destructive">*</span> Required fields</p>
        </div>
        <aside aria-label="Account access and registration" className="space-y-5 lg:sticky lg:top-24">
          <section aria-labelledby="registration-access" className="overflow-hidden rounded-lg border bg-white shadow-sm"><div className="space-y-5 p-5 sm:p-6">
            <h2 id="registration-access" className="font-serif text-lg font-semibold text-primary">Access & activation</h2>
            <Field id="role" label="Portal role" required error={errors.role}><select {...control('role')} required value={values.role} onChange={(event) => update('role', event.target.value as UserRole)} className={selectClass}>{roleChoices.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}</select></Field>
            <p className="rounded-md border border-primary/10 bg-primary/5 p-3 text-xs leading-relaxed text-primary">{role.description}</p>
            <Field id="status" label="Account status" required error={errors.status}><select {...control('status')} value={values.status} onChange={(event) => update('status', event.target.value as AccountStatus)} className={selectClass}>{statuses.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}</select></Field>
            <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground"><Mail className="mt-0.5 size-4 shrink-0" aria-hidden="true" /><span>{status.description}</span></p>
          </div><div className="space-y-3 border-t bg-muted/25 p-5 sm:p-6"><Button type="submit" disabled={blocked} className="min-h-11 w-full"><UserPlus aria-hidden="true" />{save.submitting ? 'Registering...' : existing ? 'Create portal account' : 'Register employee'}</Button><Button asChild variant="outline" className="min-h-10 w-full bg-white"><Link to="/user-administration">Cancel</Link></Button></div></section>
          <section aria-labelledby="registration-next" className="rounded-lg border bg-white p-5 sm:p-6"><h2 id="registration-next" className="mb-4 text-sm font-semibold text-primary">What happens next</h2><ol className="space-y-3 text-xs leading-relaxed text-muted-foreground"><li className="flex gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" /><span>The portal account is linked to the employee record.</span></li><li className="flex gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" /><span>The employee sets their own password using the email link when the account is Pending or Active.</span></li><li className="flex gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" /><span>Open Module access on their account page to adjust permissions beyond the selected role.</span></li></ol></section>
          <section className="rounded-lg border bg-muted/20 p-5" aria-label="Information collected"><div className="flex items-start gap-3"><ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" /><div><h2 className="text-sm font-semibold text-primary">Business information only</h2><p className="mt-2 text-xs leading-relaxed text-muted-foreground">This form collects work identity and contact details. Salary, bank details, government IDs, medical records, and home addresses are not collected.</p></div></div></section>
        </aside>
      </div>
    </form>
  </div>
}
