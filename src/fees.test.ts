import { describe, expect, it } from 'vitest'
import { ymd, advancePaid, annualFee, attendancePct, checkAmount, nextReceiptNo, pendingDue, termBars, totalPaid, TERM_FEE } from './fees'
import type { Attendance, Payment } from './fees'
import { seedAttendance, seedPayments, seedStudents } from './data'

const pay = (studentId: string, amount: number, receiptNo: number): Payment => ({ id: 'p' + receiptNo, studentId, amount, date: '2026-01-01', mode: 'Cash', receiptNo })

describe('term bars fill in order from the total paid', () => {
  it('shows nothing filled when nothing is paid', () => {
    expect(termBars(3000, 0).map((t) => t.fill)).toEqual([0, 0, 0, 0])
  })
  it('handles small part-payments (Rs 1000 of a Rs 3000 term)', () => {
    expect(termBars(3000, 1000).map((t) => t.fill.toFixed(2))).toEqual(['0.33', '0.00', '0.00', '0.00'])
  })
  it('spills over into the next term', () => {
    expect(termBars(3000, 4500).map((t) => t.fill)).toEqual([1, 0.5, 0, 0])
  })
  it('fills everything when the whole year is paid, and never goes past full', () => {
    expect(termBars(3000, 12000).map((t) => t.fill)).toEqual([1, 1, 1, 1])
    expect(termBars(3000, 20000).map((t) => t.fill)).toEqual([1, 1, 1, 1])
  })
  it('paid amounts add back up to the money paid (up to the yearly fee)', () => {
    const bars = termBars(3400, 7777)
    expect(bars.reduce((s, b) => s + b.paid, 0)).toBe(7777)
  })
  it('ignores a negative total', () => {
    expect(termBars(3000, -50).every((t) => t.paid === 0)).toBe(true)
  })
})

describe('dues', () => {
  it('computes yearly fee, pending and advance', () => {
    expect(annualFee(1)).toBe(TERM_FEE[1] * 4)
    expect(pendingDue(1, 5000)).toBe(12000 - 5000)
    expect(pendingDue(1, 99999)).toBe(0)
    expect(advancePaid(1, 13500)).toBe(1500)
    expect(advancePaid(1, 5000)).toBe(0)
  })
  it('sums only the payments of that student', () => {
    const list = [pay('a', 1000, 1), pay('b', 500, 2), pay('a', 2000, 3)]
    expect(totalPaid(list, 'a')).toBe(3000)
    expect(totalPaid(list, 'zzz')).toBe(0)
  })
})

describe('receipts and input checks', () => {
  it('numbers receipts one after another', () => {
    expect(nextReceiptNo([])).toBe(1001)
    expect(nextReceiptNo([pay('a', 1, 1050), pay('a', 1, 1020)])).toBe(1051)
  })
  it('rejects bad amounts and accepts good ones', () => {
    for (const bad of ['', '  ', 'abc', '12.5', '0', '-10', '100001']) expect(checkAmount(bad)).not.toBeNull()
    for (const ok of ['1', '1000', '100000']) expect(checkAmount(ok)).toBeNull()
  })
})

describe('attendance', () => {
  const att: Attendance = { '2026-01-01': { a: 'P', b: 'A' }, '2026-01-02': { a: 'P', b: 'P' }, '2026-01-03': { a: 'A' } }
  it('works out the share of days present', () => {
    expect(attendancePct(att, 'a')).toBe(67)
    expect(attendancePct(att, 'b')).toBe(50)
  })
  it('gives null for a student with no recorded days', () => {
    expect(attendancePct(att, 'nobody')).toBeNull()
  })
})

describe('demo data is consistent', () => {
  const students = seedStudents()
  const payments = seedPayments(students)
  it('has 30 students with unique ids', () => {
    expect(students).toHaveLength(30)
    expect(new Set(students.map((s) => s.id)).size).toBe(30)
  })
  it('only has payments for real students, with unique receipt numbers', () => {
    const ids = new Set(students.map((s) => s.id))
    expect(payments.every((p) => ids.has(p.studentId))).toBe(true)
    expect(new Set(payments.map((p) => p.receiptNo)).size).toBe(payments.length)
  })
  it('covers every situation: unpaid, part-paid, fully paid and paid in advance', () => {
    const paid = students.map((s) => totalPaid(payments, s.id))
    expect(paid.some((p, i) => p === 0 && i >= 0)).toBe(true)
    expect(students.some((s, i) => pendingDue(s.cls, paid[i]) === 0 && advancePaid(s.cls, paid[i]) === 0)).toBe(true)
    expect(students.some((s, i) => advancePaid(s.cls, paid[i]) > 0)).toBe(true)
    expect(students.some((s, i) => pendingDue(s.cls, paid[i]) > 0 && paid[i] > 0)).toBe(true)
  })
  it('has 5 school days of attendance, all on weekdays', () => {
    const days = Object.keys(seedAttendance(students))
    expect(days).toHaveLength(5)
    expect(days.every((d) => { const w = new Date(d + 'T12:00:00').getDay(); return w >= 1 && w <= 5 })).toBe(true)
  })
})

describe('dates use the local day, not the UTC day', () => {
  it('ymd formats the local calendar date', () => {
    expect(ymd(new Date(2026, 0, 5, 1, 30))).toBe('2026-01-05') // 1:30 AM local must stay on the 5th
    expect(ymd(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31')
  })
  it('seeded school days are always weekdays, even at 1:30 AM local time in any timezone', () => {
    const students = seedStudents()
    for (const tz of ['Asia/Kolkata', 'Pacific/Kiritimati', 'America/Los_Angeles']) {
      process.env.TZ = tz
      for (let day = 1; day <= 14; day++) {
        const now = new Date(2026, 0, day, 1, 30) // 1:30 AM local, on each day of two weeks
        const days = Object.keys(seedAttendance(students, now))
        expect(days).toHaveLength(5)
        for (const d of days) {
          const [y, m, dd] = d.split('-').map(Number)
          const wd = new Date(y, m - 1, dd).getDay()
          expect(wd >= 1 && wd <= 5, `${tz} now=${ymd(now)} got ${d}`).toBe(true)
          expect(d < ymd(now), `${d} should be before ${ymd(now)}`).toBe(true)
        }
      }
    }
  })
})
