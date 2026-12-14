/** Fee and attendance rules. Pure functions, no UI, so they are easy to test. */

export const TERMS = 4

export type Student = { id: string; name: string; father: string; mobile: string; cls: number; roll: number }
export type Payment = { id: string; studentId: string; amount: number; date: string; mode: 'Cash' | 'UPI' | 'Card'; receiptNo: number }
export type Attendance = Record<string, Record<string, 'P' | 'A'>> // date -> studentId -> mark
export type TermBar = { term: number; due: number; paid: number; fill: number }

export const CLASSES = [1, 2, 3, 4, 5]
export const className = (cls: number) => ['', '1st', '2nd', '3rd', '4th', '5th'][cls] ?? String(cls)

/** Fee for ONE term, by class (made-up amounts). */
export const TERM_FEE: Record<number, number> = { 1: 3000, 2: 3200, 3: 3400, 4: 3600, 5: 3800 }

export const annualFee = (cls: number) => (TERM_FEE[cls] ?? 0) * TERMS

/**
 * Parents here do not pay "term by term": they pay whatever they can (2000, then 1000, then 500...).
 * So we do not match payments to terms. We pour the TOTAL paid into Term 1, then Term 2, and so on.
 */
export function termBars(termFee: number, totalPaid: number): TermBar[] {
  let left = Math.max(0, totalPaid)
  return Array.from({ length: TERMS }, (_, i) => {
    const paid = Math.min(termFee, left)
    left -= paid
    return { term: i + 1, due: termFee, paid, fill: termFee > 0 ? paid / termFee : 0 }
  })
}

export const totalPaid = (payments: Payment[], studentId: string) =>
  payments.filter((p) => p.studentId === studentId).reduce((s, p) => s + p.amount, 0)

export const pendingDue = (cls: number, paid: number) => Math.max(0, annualFee(cls) - paid)
export const advancePaid = (cls: number, paid: number) => Math.max(0, paid - annualFee(cls))

/** Receipt numbers go up by one and are never reused. */
export const nextReceiptNo = (payments: Payment[]) => payments.reduce((m, p) => Math.max(m, p.receiptNo), 1000) + 1

/** Returns an error message, or null when the amount is fine to record. */
export function checkAmount(raw: string): string | null {
  if (raw.trim() === '') return 'Enter an amount.'
  const n = Number(raw)
  if (!Number.isFinite(n) || !Number.isInteger(n)) return 'Use a whole number of rupees.'
  if (n <= 0) return 'The amount must be more than 0.'
  if (n > 100000) return 'That is more than \u20b91,00,000. Please check the amount.'
  return null
}

/** Share of recorded days the student was present, 0..100, or null if no day is recorded for them. */
export function attendancePct(att: Attendance, studentId: string): number | null {
  const marks = Object.values(att).map((d) => d[studentId]).filter(Boolean)
  if (!marks.length) return null
  return Math.round((marks.filter((m) => m === 'P').length / marks.length) * 100)
}

/** Local calendar date as YYYY-MM-DD. (toISOString() would give the UTC date, which is the wrong day in India early in the morning.) */
export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const rupees = (n: number) => '\u20b9' + n.toLocaleString('en-IN')
