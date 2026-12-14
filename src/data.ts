import type { Attendance, Payment, Student } from './fees'
import { TERM_FEE, ymd } from './fees'

// Everything here is invented. No real student, parent or school is used.
const FIRST = ['Aarav', 'Zoya', 'Kabir', 'Meher', 'Rohan', 'Inaya', 'Vivaan', 'Anaya', 'Ishaan', 'Sara', 'Arjun', 'Dua', 'Reyansh', 'Mahira', 'Aditya', 'Hana', 'Krish', 'Noor', 'Yash', 'Tara', 'Dev', 'Sana', 'Veer', 'Alina']
const LAST = ['Sharma', 'Khan', 'Patel', 'Mehta', 'Joshi', 'Ansari', 'Verma', 'Qureshi']
const FATHER = ['Rakesh', 'Imran', 'Suresh', 'Farhan', 'Mahesh', 'Salim', 'Dinesh', 'Yusuf']

export function seedStudents(): Student[] {
  const out: Student[] = []
  for (let cls = 1; cls <= 5; cls++) {
    for (let i = 0; i < 6; i++) {
      const k = (cls - 1) * 6 + i
      const last = LAST[(k * 3 + cls) % LAST.length]
      out.push({
        id: `s${cls}-${i + 1}`, cls, roll: i + 1,
        name: `${FIRST[k % FIRST.length]} ${last}`,
        father: `${FATHER[(k + 2) % FATHER.length]} ${last}`,
        mobile: `90000${String(10000 + k * 37).slice(-5)}`,
      })
    }
  }
  return out
}

/** A spread of situations: nothing paid, small part-payments, mid-year, fully paid, paid in advance. */
export function seedPayments(students: Student[]): Payment[] {
  const out: Payment[] = []
  let no = 1001
  students.forEach((s, k) => {
    const term = TERM_FEE[s.cls]
    const plans: number[][] = [[], [1000], [2000, 1000], [term, 500], [term, term, 700], [term * 4], [term * 4 + 1500], [term * 2]]
    const plan = plans[k % plans.length]
    plan.forEach((amount, j) => {
      out.push({ id: `p${no}`, studentId: s.id, amount, date: dayOffset(-(40 - j * 9 - (k % 5))), mode: (['Cash', 'UPI', 'Card'] as const)[(k + j) % 3], receiptNo: no++ })
    })
  })
  return out
}

/** Last 5 school days (Mon-Fri) before today, with a few absences. */
export function seedAttendance(students: Student[], now: Date = new Date()): Attendance {
  const att: Attendance = {}
  let back = 1
  let found = 0
  while (found < 5) {
    const d = new Date(now); d.setDate(d.getDate() - back); back++
    if (d.getDay() === 0 || d.getDay() === 6) continue
    const key = ymd(d)
    att[key] = {}
    students.forEach((s, k) => { att[key][s.id] = (k * 7 + found * 3) % 11 === 0 ? 'A' : 'P' })
    found++
  }
  return att
}

export function dayOffset(days: number) {
  const d = new Date(); d.setDate(d.getDate() + days)
  return ymd(d)
}
