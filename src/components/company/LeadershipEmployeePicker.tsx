import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Search, UserRound } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useAsync } from '@/hooks/useAsync'
import { getLeadershipEmployees } from '@/services/companyService'
import type { LeadershipEmployeeChoice } from '@/types/company'

export function LeadershipEmployeePicker({ value, onChange, disabled, error }: { value: LeadershipEmployeeChoice | null; onChange: (employee: LeadershipEmployeeChoice) => void; disabled?: boolean; error?: string }) {
  const [open, setOpen] = useState(false)
  const [term, setTerm] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const triggerRef = useRef<HTMLButtonElement>(null)
  useEffect(() => { const timer = setTimeout(() => { setQuery(term.trim()); setPage(1) }, 250); return () => clearTimeout(timer) }, [term])
  const employees = useAsync(() => getLeadershipEmployees(query, page), [query, page])
  const busy = employees.loading || term.trim() !== query
  const select = (employee: LeadershipEmployeeChoice) => { onChange(employee); setOpen(false) }
  return <>
    <button ref={triggerRef} id="directory_entry_id" type="button" disabled={disabled} aria-haspopup="dialog" aria-expanded={open} aria-invalid={Boolean(error)} aria-describedby={`directory_entry_id-hint${error ? ' directory_entry_id-error' : ''}`} onClick={() => setOpen(true)} className="flex min-h-14 w-full items-center gap-3 rounded-md border border-input bg-white px-4 py-3 text-left shadow-xs outline-none hover:bg-muted/20 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
      <UserRound className="size-5 shrink-0 text-primary" aria-hidden="true" /><span className="min-w-0 flex-1">{value ? <><span className="block truncate text-sm font-semibold text-primary">{value.display_name}</span><span className="mt-0.5 block truncate text-xs text-muted-foreground">{value.employee_id} · {value.job_title || 'Position not recorded'}</span></> : <span className="text-sm text-muted-foreground">Choose an employee from the directory</span>}</span><ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </button>
    <input aria-label="Employee selection validation" className="sr-only" tabIndex={-1} value={value ? String(value.id) : ''} onChange={() => undefined} required disabled={disabled} onInvalid={(event) => { event.preventDefault(); setOpen(true) }} />
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-xl" onCloseAutoFocus={(event) => { event.preventDefault(); triggerRef.current?.focus() }}>
        <DialogHeader><DialogTitle>Select an employee</DialogTitle><DialogDescription>Choose an active employee from the directory. Their name, position, and department will fill automatically.</DialogDescription></DialogHeader>
        <div className="relative"><Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" /><Input type="search" aria-label="Search employee directory" value={term} maxLength={100} onChange={(event) => setTerm(event.target.value)} placeholder="Search by name, employee ID, or position" className="h-10 bg-white pl-10" /></div>
        <div aria-busy={busy} className="max-h-80 min-h-24 overflow-y-auto rounded-md border">
          {employees.error ? <div role="alert" className="p-4 text-sm"><p>Unable to load the employee directory.</p><Button type="button" variant="outline" size="sm" className="mt-2 bg-white" onClick={employees.retry}>Try again</Button></div> : !employees.data && busy ? <p role="status" className="p-4 text-sm text-muted-foreground">Loading employees...</p> : employees.data?.data.length === 0 ? <p role="status" className="p-4 text-sm text-muted-foreground">No employees found. Try another name or employee ID.</p> : <ul className={`divide-y ${busy ? 'opacity-50' : ''}`}>{employees.data?.data.map((employee) => <li key={employee.id}><button type="button" disabled={busy} onClick={() => select(employee)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-primary/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:cursor-wait"><span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-primary">{employee.display_name}<span className="ml-2 font-mono text-xs font-normal text-muted-foreground">{employee.employee_id}</span></span><span className="mt-1 block text-xs text-muted-foreground">{employee.job_title || 'Position not recorded'}{employee.department ? ` · ${employee.department}` : ''}</span></span>{employee.id === value?.id && <Check className="size-4 text-primary" aria-label="Selected" />}</button></li>)}</ul>}
        </div>
        {employees.data && <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground"><span>{employees.data.meta.total} employees · Page {employees.data.meta.current_page} of {employees.data.meta.last_page}</span><div className="flex gap-2"><Button type="button" size="sm" variant="outline" disabled={busy || page <= 1} onClick={() => setPage((previous) => previous - 1)}>Previous</Button><Button type="button" size="sm" variant="outline" disabled={busy || page >= employees.data.meta.last_page} onClick={() => setPage((previous) => previous + 1)}>Next</Button></div></div>}
      </DialogContent>
    </Dialog>
  </>
}
