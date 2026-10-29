import type { Employee } from '@/types/employee'

export const getFullName = (employee: Pick<Employee, 'firstName' | 'lastName'>) =>
  `${employee.firstName} ${employee.lastName}`

/**
 * How an employee ID is shown to colleagues in the directory: the first and last digits stay, the middle is
 * hidden ("9499" becomes "9**9", "0025" becomes "0**5"). The full ID is still what the portal uses internally and
 * what HR and the person themselves see.
 */
export function maskEmployeeId(id: string): string {
  const dash = id.lastIndexOf('-')
  const prefix = dash >= 0 ? id.slice(0, dash + 1) : ''
  const rest = id.slice(dash + 1)
  if (rest.length <= 2) return `${prefix}${rest.slice(0, 1)}${'*'.repeat(Math.max(rest.length - 1, 1))}`
  return `${prefix}${rest[0]}${'*'.repeat(rest.length - 2)}${rest[rest.length - 1]}`
}
